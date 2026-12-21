#!/usr/bin/env python3
"""
Fast daily refresher for Casablanca Pharmacies de Garde (~3-5 seconds).

Instead of re-scraping 160+ directory pages every day, this script:
1. Loads the existing committed catalog from `public/data/casablanca_pharmacies.json`.
2. Fetches ONLY today's 4 live Pharmacies de Garde feeds in parallel
   (Annuaire-Gratuit, Telecontact, PharmacieGarde24, Pharmap) with per-source fault isolation.
3. Fails safely without touching committed files if fewer than MIN_GARDE_RECORDS are retrieved.
4. Resets yesterday's `pharmacy_de_garde` flags cleanly back to `pharmacy`, applies today's
   garde schedule (date computed in `Africa/Casablanca`), validates invariants, and writes
   updated JSON & CSV outputs atomically.
"""
import argparse
import concurrent.futures
import csv
import html as html_mod
import json
import os
import re
import ssl
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timezone
from difflib import SequenceMatcher
from zoneinfo import ZoneInfo

from build_dataset import (
    CASA_LAT_MAX,
    CASA_LAT_MIN,
    CASA_LON_MAX,
    CASA_LON_MIN,
    canonical_quartier,
    clean_address,
    fix_name,
    format_garde_shift,
    format_phone,
    haversine_m,
    infer_quartier_from_gps,
    make_google_maps_url,
    norm_name,
    norm_phone,
    shift_rank,
    valid_casa_coords,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_JSON = os.path.join(BASE_DIR, "public", "data", "casablanca_pharmacies.json")
OUT_DIR = os.path.join(BASE_DIR, "output")
os.makedirs(OUT_DIR, exist_ok=True)

MIN_GARDE_RECORDS = 15
CTX = ssl.create_default_context()
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "fr-MA,fr;q=0.9,en;q=0.8",
}


def clean_html(s: str) -> str:
    if not s:
        return ""
    s = re.sub(r"<[^>]+>", " ", s)
    s = html_mod.unescape(s).replace("\xa0", " ")
    return re.sub(r"\s+", " ", s).strip()


def fetch_url(url: str, timeout: int = 20, retries: int = 3) -> str:
    last_err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout, context=CTX) as resp:
                return resp.read().decode("utf-8", errors="ignore")
        except Exception as exc:
            last_err = exc
            time.sleep(0.7 * (attempt + 1))
    raise RuntimeError(f"Failed {url}: {last_err}")


def fetch_ag_garde() -> list[dict]:
    endpoints = [
        ("garde_jour", "https://www.annuaire-gratuit.ma/pharmacie-garde-casablanca/garde-jour.html"),
        ("garde_nuit", "https://www.annuaire-gratuit.ma/pharmacie-garde-casablanca/garde-nuit.html"),
        ("garde_24h", "https://www.annuaire-gratuit.ma/pharmacie-garde-casablanca/garde-24h.html"),
    ]
    out = []
    for shift, url in endpoints:
        text = fetch_url(url)
        cards = re.findall(r"<li[^>]*ag_pharmacy_card[^>]*>.*?</li>", text, re.S)
        for c in cards:
            name_m = re.search(r'data-name=["\']([^"\']+)["\']', c)
            lat_m = re.search(r'data-lat=["\']([^"\']+)["\']', c)
            lng_m = re.search(r'data-lng=["\']([^"\']+)["\']', c)
            url_m = re.search(r'data-url=["\']([^"\']+)["\']', c)
            street_m = re.search(r'<span[^>]*itemprop=["\']streetAddress["\'][^>]*>(.*?)</span>', c, re.S)
            quartier_m = re.search(r'href=["\']/pharmacie-garde-casablanca/quartier-[^"\']+["\'][^>]*>(.*?)</a>', c, re.S)
            phone_m = re.search(r'class=["\'][^"\']*ag-phc-call[^"\']*["\'][^>]*>.*?<small[^>]*>(.*?)</small>', c, re.S)
            if not phone_m:
                phone_m = re.search(r'tel:([+\d\s-]+)', c)
            rel_url = url_m.group(1) if url_m else ""
            out.append({
                "source": "Annuaire-Gratuit",
                "name": clean_html(name_m.group(1)) if name_m else "",
                "address": clean_html(street_m.group(1)) if street_m else "",
                "quartier": clean_html(quartier_m.group(1)) if quartier_m else "",
                "phone": clean_html(phone_m.group(1)) if phone_m else "",
                "lat": float(lat_m.group(1)) if lat_m and lat_m.group(1) else None,
                "lon": float(lng_m.group(1)) if lng_m and lng_m.group(1) else None,
                "garde_shift": shift,
                "url": ("https://www.annuaire-gratuit.ma" + rel_url) if rel_url.startswith("/") else rel_url,
            })
    return out


def fetch_tc_garde() -> list[dict]:
    url = "https://www.telecontact.ma/services/pharmacies-de-garde/casablanca-Maroc"
    text = fetch_url(url)
    out = []
    for ld in re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', text, re.S | re.I):
        try:
            obj = json.loads(ld)
        except Exception:
            continue
        if isinstance(obj, dict) and obj.get("@type") == "ItemList":
            for el in obj.get("itemListElement", []):
                item = el.get("item", {}) or {}
                addr = item.get("address", {}) or {}
                geo = item.get("geo", {}) or {}
                out.append({
                    "source": "Telecontact",
                    "name": clean_html(item.get("name", "")),
                    "address": clean_html(addr.get("streetAddress", "")),
                    "quartier": "",
                    "phone": clean_html(item.get("telephone", "")),
                    "lat": float(geo["latitude"]) if geo.get("latitude") else None,
                    "lon": float(geo["longitude"]) if geo.get("longitude") else None,
                    "garde_shift": "garde_today",
                    "url": url,
                })
    return out


def fetch_pg24_garde() -> list[dict]:
    url = "https://www.pharmaciegarde24.ma/casablanca/"
    text = fetch_url(url)
    shift_by_slug = {}
    for m in re.finditer(r'href=["\'](/casablanca/[a-z0-9-]+)["\'](.{0,1600})', text, re.S):
        slug, body = m.group(1), m.group(2)
        nxt = body.find('href="/casablanca/')
        if nxt != -1:
            body = body[:nxt]
        txt = clean_html(body).lower()
        if "24h/24" in txt or "24h" in txt:
            shift_by_slug[slug] = "garde_24h"
        elif "nuit" in txt:
            shift_by_slug[slug] = "garde_nuit"
        elif "jour" in txt or "9h - 23h" in txt or "9h et 23h" in txt:
            shift_by_slug[slug] = "garde_jour"

    out = []
    for ld in re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', text, re.S | re.I):
        try:
            obj = json.loads(ld)
        except Exception:
            continue
        for node in obj.get("@graph", []) if isinstance(obj, dict) else []:
            if node.get("@type") == "Pharmacy":
                addr = node.get("address", {}) or {}
                geo = node.get("geo", {}) or {}
                u = node.get("url", "")
                slug = urllib.parse.urlparse(u).path
                out.append({
                    "source": "PharmacieGarde24",
                    "name": clean_html(node.get("name", "")),
                    "address": clean_html(addr.get("streetAddress", "")),
                    "quartier": clean_html(addr.get("addressLocality", "")),
                    "phone": clean_html(node.get("telephone", "")),
                    "lat": float(geo["latitude"]) if geo.get("latitude") else None,
                    "lon": float(geo["longitude"]) if geo.get("longitude") else None,
                    "garde_shift": shift_by_slug.get(slug, "garde_today"),
                    "url": u,
                })
    return out


def fetch_pharmap_garde() -> list[dict]:
    url = "https://pharmap.ma/casablanca"
    text = fetch_url(url)
    shift_map = {}
    for m in re.finditer(
        r'data-state=["\']([^"\']*)["\'][^>]*data-shift=["\']([^"\']*)["\'][^>]*data-pharmacy-id=["\'](\d+)["\'](.{0,1200})',
        text,
        re.S,
    ):
        shift, body = m.group(2), m.group(4)
        hm = re.search(r'href=["\'](/pharmacie/[^"\']+)["\']', body)
        if hm:
            shift_map["https://pharmap.ma" + hm.group(1)] = {
                "day": "garde_jour",
                "night": "garde_nuit",
                "24h": "garde_24h",
            }.get(shift, "garde_today")

    out = []
    for ld in re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', text, re.S | re.I):
        try:
            obj = json.loads(ld)
        except Exception:
            continue
        for node in obj.get("@graph", []) if isinstance(obj, dict) else []:
            items = []
            if node.get("@type") == "ItemList":
                items = [el.get("item", {}) or {} for el in node.get("itemListElement", [])]
            elif node.get("@type") == "Pharmacy":
                items = [node]
            for it in items:
                if not it.get("name"):
                    continue
                addr = it.get("address", {}) or {}
                geo = it.get("geo", {}) or {}
                u = it.get("url", url)
                out.append({
                    "source": "Pharmap",
                    "name": clean_html(it.get("name", "")),
                    "address": clean_html(addr.get("streetAddress", "")),
                    "quartier": clean_html(addr.get("addressLocality", "")),
                    "phone": clean_html(it.get("telephone", "")),
                    "lat": float(geo["latitude"]) if geo.get("latitude") else None,
                    "lon": float(geo["longitude"]) if geo.get("longitude") else None,
                    "garde_shift": shift_map.get(u, "garde_today"),
                    "url": u,
                })
    return out


def consolidate_garde(raw_records: list[dict]) -> list[dict]:
    clusters: list[dict] = []
    for r in raw_records:
        name = fix_name(r.get("name", ""))
        if not name:
            continue
        nk = norm_name(name)
        ph = norm_phone(r.get("phone", ""))
        lat = r.get("lat") if valid_casa_coords(r.get("lat"), r.get("lon")) else None
        lon = r.get("lon") if valid_casa_coords(r.get("lat"), r.get("lon")) else None
        q = canonical_quartier(r.get("quartier", ""), r.get("address", ""))

        matched = None
        for c in clusters:
            if ph and c["_phone"] and ph == c["_phone"]:
                matched = c
                break
            if nk == c["_nk"]:
                if lat and c["lat"] and haversine_m(lat, lon, c["lat"], c["lon"]) > 1500:
                    continue
                matched = c
                break
            if lat and c["lat"] and haversine_m(lat, lon, c["lat"], c["lon"]) < 120:
                if SequenceMatcher(None, nk, c["_nk"]).ratio() >= 0.6:
                    matched = c
                    break

        if matched is None:
            matched = {
                "_nk": nk,
                "_phone": ph,
                "name": name,
                "address": (r.get("address") or "").strip(),
                "quartier": q,
                "phone": format_phone(r.get("phone", "")),
                "lat": lat,
                "lon": lon,
                "_shifts": set(),
                "_sources": set(),
                "url": r.get("url", ""),
            }
            clusters.append(matched)
        else:
            if len((r.get("address") or "").strip()) > len(matched["address"]):
                matched["address"] = (r.get("address") or "").strip()
            if not matched["quartier"] and q:
                matched["quartier"] = q
            if not matched["phone"] and ph:
                matched["phone"] = format_phone(r.get("phone", ""))
                matched["_phone"] = ph
            if matched["lat"] is None and lat is not None:
                matched["lat"], matched["lon"] = lat, lon

        if r.get("garde_shift"):
            matched["_shifts"].add(r["garde_shift"])
        if r.get("source"):
            matched["_sources"].add(r["source"])

    return clusters


def main() -> int:
    parser = argparse.ArgumentParser(description="Fast daily Casablanca Pharmacies de Garde refresher")
    parser.add_argument("--dry-run", action="store_true", help="Fetch and validate without writing output files")
    args = parser.parse_args()

    t0 = time.time()
    today_casa = datetime.now(ZoneInfo("Africa/Casablanca")).strftime("%Y-%m-%d")
    print(f"[refresh_garde] Casablanca local date: {today_casa}")

    if not os.path.exists(PUBLIC_JSON):
        print(f"ERROR: Base catalog missing at {PUBLIC_JSON}", file=sys.stderr)
        return 1

    with open(PUBLIC_JSON, encoding="utf-8") as f:
        existing = json.load(f)

    base_records = existing["records"]

    # Fetch all 4 live garde feeds concurrently with per-source fault tolerance
    fetchers = {
        "Annuaire-Gratuit": fetch_ag_garde,
        "Telecontact": fetch_tc_garde,
        "PharmacieGarde24": fetch_pg24_garde,
        "Pharmap": fetch_pharmap_garde,
    }
    raw_garde: list[dict] = []
    succeeded_sources: list[str] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(fn): name for name, fn in fetchers.items()}
        for fut in concurrent.futures.as_completed(futs):
            name = futs[fut]
            try:
                rows = fut.result()
                print(f"  [{name}] fetched {len(rows)} rows")
                if rows:
                    raw_garde.extend(rows)
                    succeeded_sources.append(name)
            except Exception as exc:
                print(f"  [{name}] WARNING: failed ({exc})", file=sys.stderr)

    garde_clusters = consolidate_garde(raw_garde)
    print(f"[refresh_garde] Consolidated {len(garde_clusters)} unique garde pharmacies from {sorted(succeeded_sources)}")

    if len(garde_clusters) < MIN_GARDE_RECORDS:
        print(
            f"ERROR: Only {len(garde_clusters)} garde pharmacies retrieved (< {MIN_GARDE_RECORDS}). "
            "Aborting safely to protect existing production data.",
            file=sys.stderr,
        )
        return 2

    # Reset yesterday's pharmacy_de_garde flags cleanly back to regular pharmacy
    parapharmacies = []
    pharmacies = []
    for r in base_records:
        rec = dict(r)
        if rec["category"] == "parapharmacy":
            parapharmacies.append(rec)
        else:
            rec["category"] = "pharmacy"
            rec["garde_shift"] = ""
            rec["garde_date"] = ""
            rec["garde_sources"] = ""
            pharmacies.append(rec)

    # Index pharmacies for fast deterministic matching
    by_phone = defaultdict(list)
    by_nk = defaultdict(list)
    for idx, p in enumerate(pharmacies):
        ph = norm_phone(p.get("phone", ""))
        if ph:
            by_phone[ph].append(idx)
        by_nk[norm_name(p["name"])].append(idx)

    upgraded_indices = set()
    garde_records = []

    for g in garde_clusters:
        nk = g["_nk"]
        ph = g["_phone"]
        q = g["quartier"]
        match_idx = None

        if ph and ph in by_phone:
            for idx in by_phone[ph]:
                if idx not in upgraded_indices:
                    match_idx = idx
                    break
        if match_idx is None and nk in by_nk:
            cands = [i for i in by_nk[nk] if i not in upgraded_indices]
            if len(cands) == 1:
                match_idx = cands[0]
            elif len(cands) > 1 and q:
                for i in cands:
                    if pharmacies[i]["quartier"] == q:
                        match_idx = i
                        break
                if match_idx is None:
                    match_idx = cands[0]

        shift_str = format_garde_shift(g["_shifts"])
        sources_str = " + ".join(sorted(g["_sources"]))

        if match_idx is not None:
            upgraded_indices.add(match_idx)
            rec = dict(pharmacies[match_idx])
            rec["category"] = "pharmacy_de_garde"
            rec["garde_shift"] = shift_str
            rec["garde_date"] = today_casa
            rec["garde_sources"] = sources_str
            if g["lat"] is not None and g["lon"] is not None:
                rec["lat"] = round(float(g["lat"]), 6)
                rec["lon"] = round(float(g["lon"]), 6)
                rec["has_exact_gps"] = True
            raw_addr = clean_address(g["address"])
            if len(raw_addr) > len(rec.get("address", "")):
                rec["address"] = raw_addr
            refined_q = canonical_quartier(g["quartier"] or rec["quartier"], rec["address"])
            if refined_q:
                rec["quartier"] = refined_q
            if not rec.get("phone") and g["phone"]:
                rec["phone"] = g["phone"]
            rec["google_maps_url"] = make_google_maps_url(
                rec["name"], rec["address"], rec["quartier"], rec["lat"], rec["lon"]
            )
            garde_records.append(rec)
        else:
            lat = round(float(g["lat"]), 6) if valid_casa_coords(g["lat"], g["lon"]) else None
            lon = round(float(g["lon"]), 6) if valid_casa_coords(g["lat"], g["lon"]) else None
            raw_addr = clean_address(g["address"])
            quartier = g["quartier"] or canonical_quartier("", raw_addr)
            if not quartier and lat is not None and lon is not None:
                quartier = infer_quartier_from_gps(lat, lon)
            quartier = quartier or "Casablanca"
            address = raw_addr or (
                f"Quartier {quartier}, Casablanca (GPS: {lat:.5f}, {lon:.5f})"
                if lat is not None and lon is not None
                else f"Quartier {quartier}, Casablanca"
            )
            garde_records.append({
                "id": "",
                "name": g["name"],
                "name_ar": "",
                "category": "pharmacy_de_garde",
                "garde_shift": shift_str,
                "garde_date": today_casa,
                "garde_sources": sources_str,
                "quartier": quartier,
                "address": address,
                "city": "Casablanca",
                "phone": g["phone"],
                "lat": lat,
                "lon": lon,
                "has_exact_gps": lat is not None and lon is not None,
                "google_maps_url": make_google_maps_url(g["name"], raw_addr, quartier, lat, lon),
                "sources": ", ".join(sorted(g["_sources"])),
                "source_url": g.get("url", ""),
            })

    regular_pharmacies = [p for idx, p in enumerate(pharmacies) if idx not in upgraded_indices]
    combined = garde_records + parapharmacies + regular_pharmacies

    cat_order = {"pharmacy_de_garde": 0, "parapharmacy": 1, "pharmacy": 2}
    combined.sort(
        key=lambda x: (
            cat_order[x["category"]],
            shift_rank(x["garde_shift"]) if x["category"] == "pharmacy_de_garde" else 0,
            "ZZZ" if x["quartier"] == "Casablanca" else x["quartier"].lower(),
            x["name"].lower(),
        )
    )
    for i, rec in enumerate(combined, 1):
        rec["id"] = f"CASA-{i:04d}"

    # Zero-trust verification gates
    valid_cats = {"pharmacy", "pharmacy_de_garde", "parapharmacy"}
    assert len(combined) >= 1500, f"Unexpectedly low catalog size: {len(combined)}"
    assert all(r["name"] and r["category"] in valid_cats for r in combined), "Invalid record!"
    assert all(r["google_maps_url"].startswith("https://www.google.com/maps/") for r in combined), "Missing Maps URL!"
    assert all(
        (not r["has_exact_gps"])
        or (CASA_LAT_MIN <= r["lat"] <= CASA_LAT_MAX and CASA_LON_MIN <= r["lon"] <= CASA_LON_MAX)
        for r in combined
    ), "Out-of-bounds GPS coordinate!"

    # Check if actual schedule or data changed (ignore volatile timestamp)
    old_sig = [
        (r["name"], r["category"], r["garde_shift"], r["garde_date"], r["quartier"], r["phone"])
        for r in base_records
    ]
    new_sig = [
        (r["name"], r["category"], r["garde_shift"], r["garde_date"], r["quartier"], r["phone"])
        for r in combined
    ]
    changed = old_sig != new_sig or existing["metadata"].get("garde_date") != today_casa

    cat_counts = Counter(r["category"] for r in combined)
    garde_shifts = Counter(r["garde_shift"] for r in combined if r["category"] == "pharmacy_de_garde")
    gps_counts = Counter(r["category"] for r in combined if r["has_exact_gps"])

    metadata = {
        **existing["metadata"],
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "garde_date": today_casa,
        "total_records": len(combined),
        "by_category": dict(cat_counts),
        "garde_shifts_today": dict(garde_shifts),
        "with_exact_gps": {
            "total": sum(gps_counts.values()),
            "by_category": dict(gps_counts),
        },
        "with_phone": sum(1 for r in combined if r["phone"]),
        "with_street_or_quartier_address": sum(
            1 for r in combined if r["address"] and r["address"] != "Casablanca"
        ),
        "with_google_maps_url": len(combined),
        "top_20_quartiers": [
            {"quartier": q, "count": c}
            for q, c in Counter(r["quartier"] for r in combined).most_common(20)
        ],
    }

    elapsed = time.time() - t0
    print(
        f"[refresh_garde] Done in {elapsed:.1f}s | changed={changed} | "
        f"total={len(combined)} garde={cat_counts['pharmacy_de_garde']} "
        f"para={cat_counts['parapharmacy']} pharma={cat_counts['pharmacy']}"
    )

    if args.dry_run:
        print("[refresh_garde] --dry-run enabled; no files modified.")
        return 0

    if not changed:
        print("[refresh_garde] No schedule changes detected; leaving files untouched.")
        return 0

    payload = {"metadata": metadata, "records": combined}
    for target_path in (PUBLIC_JSON, os.path.join(OUT_DIR, "casablanca_pharmacies_all.json")):
        os.makedirs(os.path.dirname(target_path), exist_ok=True)
        with open(target_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)

    with open(os.path.join(OUT_DIR, "verify_report.json"), "w", encoding="utf-8") as f:
        json.dump(metadata, f, ensure_ascii=False, indent=2)

    csv_fields = [
        "id", "name", "name_ar", "category", "garde_shift", "garde_date",
        "garde_sources", "quartier", "address", "city", "phone",
        "lat", "lon", "google_maps_url", "sources", "source_url",
    ]
    for fn, subset in (
        ("casablanca_pharmacies_all.csv", combined),
        ("casablanca_pharmacies_de_garde_today.csv", [r for r in combined if r["category"] == "pharmacy_de_garde"]),
        ("casablanca_parapharmacies.csv", [r for r in combined if r["category"] == "parapharmacy"]),
        ("casablanca_pharmacies.csv", [r for r in combined if r["category"] == "pharmacy"]),
    ):
        with open(os.path.join(OUT_DIR, fn), "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=csv_fields, extrasaction="ignore")
            w.writeheader()
            w.writerows(subset)

    print("[refresh_garde] Updated public/data/casablanca_pharmacies.json and output CSVs.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
