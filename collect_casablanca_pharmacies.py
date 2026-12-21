#!/usr/bin/env python3
"""
Deterministic multi-source collector for Casablanca Pharmacies, Pharmacies de Garde,
and Parapharmacies. Saves raw parsed records per source into ./raw/ for offline
reproducible deduplication, classification, and verification.
"""
import concurrent.futures
import html as html_mod
import json
import os
import re
import ssl
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(BASE_DIR, "raw")
os.makedirs(RAW_DIR, exist_ok=True)

CTX = ssl.create_default_context()
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "fr-MA,fr;q=0.9,en;q=0.8",
}


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = re.sub(r"<[^>]+>", " ", s)
    s = html_mod.unescape(s)
    s = s.replace("\xa0", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def fetch_url(url: str, data: bytes | None = None, timeout: int = 25, retries: int = 3) -> str:
    last_err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, data=data, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout, context=CTX) as resp:
                return resp.read().decode("utf-8", errors="ignore")
        except Exception as exc:
            last_err = exc
            time.sleep(0.6 * (attempt + 1))
    raise RuntimeError(f"Failed to fetch {url}: {last_err}")


def parse_ag_listing_page(page_html: str, source_tag: str) -> list[dict]:
    records = []
    articles = re.findall(r"<article[^>]*ag_listing_card[^>]*>.*?</article>", page_html, re.S)
    for art in articles:
        name_m = re.search(r'<h3[^>]*itemprop=["\']name["\'][^>]*>(.*?)</h3>', art, re.S)
        url_m = re.search(r'<meta[^>]*itemprop=["\']url["\'][^>]*content=["\']([^"\']+)["\']', art)
        if not url_m:
            url_m = re.search(r'<h3[^>]*>.*?href=["\']([^"\']+)["\']', art, re.S)
        street_m = re.search(r'<span[^>]*itemprop=["\']streetAddress["\'][^>]*>(.*?)</span>', art, re.S)
        city_m = re.search(r'<span[^>]*itemprop=["\']addressLocality["\'][^>]*>(.*?)</span>', art, re.S)
        quartier_m = re.search(r'<span[^>]*class=["\'][^"\']*ag_listing_quarter[^"\']*["\'][^>]*>(.*?)</span>', art, re.S)
        phone_m = re.search(r'itemprop=["\']telephone["\'][^>]*>(.*?)</a>', art, re.S)
        if not phone_m:
            phone_m = re.search(r'href=["\']tel:([^"\']+)["\']', art)
        desc_m = re.search(r'itemprop=["\']description["\'][^>]*>(.*?)</p>', art, re.S)
        id_m = re.search(r'data-ag-fav=["\'](\d+)["\']', art)

        name = clean_text(name_m.group(1)) if name_m else ""
        if not name:
            continue
        rel_url = url_m.group(1) if url_m else ""
        full_url = ("https://www.annuaire-gratuit.ma" + rel_url) if rel_url.startswith("/") else rel_url
        records.append({
            "source": source_tag,
            "source_id": id_m.group(1) if id_m else rel_url,
            "name": name,
            "address": clean_text(street_m.group(1)) if street_m else "",
            "city": clean_text(city_m.group(1)) if city_m else "Casablanca",
            "quartier": clean_text(quartier_m.group(1)) if quartier_m else "",
            "phone": clean_text(phone_m.group(1)) if phone_m else "",
            "description": clean_text(desc_m.group(1)) if desc_m else "",
            "lat": None,
            "lon": None,
            "url": full_url,
        })
    return records


def collect_ag_paginated(base_url: str, max_pages: int, source_tag: str) -> list[dict]:
    all_records = []
    errors = []

    def fetch_page(pg: int):
        url = base_url if pg == 1 else f"{base_url}-pg{pg}"
        text = fetch_url(url, timeout=20, retries=3)
        return pg, parse_ag_listing_page(text, source_tag)

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        futs = [ex.submit(fetch_page, p) for p in range(1, max_pages + 1)]
        pages_data = {}
        for f in concurrent.futures.as_completed(futs):
            try:
                pg, recs = f.result()
                pages_data[pg] = recs
            except Exception as e:
                errors.append(str(e))

    for pg in sorted(pages_data):
        all_records.extend(pages_data[pg])

    print(f"[{source_tag}] pages={len(pages_data)}/{max_pages} records={len(all_records)} errors={len(errors)}")
    return all_records


def collect_ag_garde() -> list[dict]:
    endpoints = [
        ("garde_jour", "https://www.annuaire-gratuit.ma/pharmacie-garde-casablanca/garde-jour.html"),
        ("garde_nuit", "https://www.annuaire-gratuit.ma/pharmacie-garde-casablanca/garde-nuit.html"),
        ("garde_24h", "https://www.annuaire-gratuit.ma/pharmacie-garde-casablanca/garde-24h.html"),
    ]
    out = []
    for shift, url in endpoints:
        text = fetch_url(url, timeout=20)
        cards = re.findall(r"<li[^>]*ag_pharmacy_card[^>]*>.*?</li>", text, re.S)
        for c in cards:
            name_m = re.search(r'data-name=["\']([^"\']+)["\']', c)
            lat_m = re.search(r'data-lat=["\']([^"\']+)["\']', c)
            lng_m = re.search(r'data-lng=["\']([^"\']+)["\']', c)
            url_m = re.search(r'data-url=["\']([^"\']+)["\']', c)
            id_m = re.search(r'data-pharmacy-id=["\']([^"\']+)["\']', c)
            street_m = re.search(r'<span[^>]*itemprop=["\']streetAddress["\'][^>]*>(.*?)</span>', c, re.S)
            quartier_m = re.search(r'href=["\']/pharmacie-garde-casablanca/quartier-[^"\']+["\'][^>]*>(.*?)</a>', c, re.S)
            status_m = re.search(r'class=["\'][^"\']*ag_ph_status[^"\']*["\'][^>]*>(.*?)</span>', c, re.S)
            garde_lbl_m = re.search(r'class=["\'][^"\']*ag-phc-garde[^"\']*["\'][^>]*>(.*?)</span>', c, re.S)
            phone_m = re.search(r'class=["\'][^"\']*ag-phc-call[^"\']*["\'][^>]*>.*?<small[^>]*>(.*?)</small>', c, re.S)
            if not phone_m:
                phone_m = re.search(r'tel:([+\d\s-]+)', c)

            lat = float(lat_m.group(1)) if lat_m and lat_m.group(1) else None
            lon = float(lng_m.group(1)) if lng_m and lng_m.group(1) else None
            rel_url = url_m.group(1) if url_m else ""
            out.append({
                "source": "annuaire_gratuit_garde",
                "source_id": id_m.group(1) if id_m else rel_url,
                "name": clean_text(name_m.group(1)) if name_m else "",
                "address": clean_text(street_m.group(1)) if street_m else "",
                "city": "Casablanca",
                "quartier": clean_text(quartier_m.group(1)) if quartier_m else "",
                "phone": clean_text(phone_m.group(1)) if phone_m else "",
                "lat": lat,
                "lon": lon,
                "garde_shift": shift,
                "garde_label": clean_text(garde_lbl_m.group(1)) if garde_lbl_m else shift,
                "status": clean_text(status_m.group(1)) if status_m else "",
                "url": ("https://www.annuaire-gratuit.ma" + rel_url) if rel_url.startswith("/") else rel_url,
            })
        print(f"[annuaire_gratuit_garde:{shift}] cards={len(cards)}")
    return out


def collect_tc_garde() -> list[dict]:
    url = "https://www.telecontact.ma/services/pharmacies-de-garde/casablanca-Maroc"
    text = fetch_url(url, timeout=20)
    out = []
    # Parse JSON-LD ItemList
    lds = re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', text, re.S | re.I)
    for ld in lds:
        try:
            obj = json.loads(ld)
        except Exception:
            continue
        if isinstance(obj, dict) and obj.get("@type") == "ItemList":
            for el in obj.get("itemListElement", []):
                item = el.get("item", {})
                addr = item.get("address", {}) or {}
                geo = item.get("geo", {}) or {}
                lat = float(geo["latitude"]) if geo.get("latitude") else None
                lon = float(geo["longitude"]) if geo.get("longitude") else None
                out.append({
                    "source": "telecontact_garde",
                    "source_id": item.get("name", ""),
                    "name": clean_text(item.get("name", "")),
                    "address": clean_text(addr.get("streetAddress", "")),
                    "city": clean_text(addr.get("addressLocality", "Casablanca")),
                    "quartier": "",
                    "phone": clean_text(item.get("telephone", "")),
                    "lat": lat,
                    "lon": lon,
                    "garde_shift": "garde_today",
                    "url": url,
                })
    print(f"[telecontact_garde] records={len(out)}")
    return out


def collect_pg24_garde() -> list[dict]:
    url = "https://www.pharmaciegarde24.ma/casablanca/"
    text = fetch_url(url, timeout=20)
    out = []
    lds = re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', text, re.S | re.I)
    # Also try to detect shift labels (jour/nuit/24h) per slug in HTML
    shift_by_slug = {}
    for m in re.finditer(r'href=["\'](/casablanca/[^"\']+)["\'](.{0,900})', text, re.S):
        slug = m.group(1)
        snippet = m.group(2).lower()
        if "24h" in snippet or "24/24" in snippet:
            shift_by_slug[slug] = "garde_24h"
        elif "nuit" in snippet:
            shift_by_slug[slug] = "garde_nuit"
        elif "jour" in snippet:
            shift_by_slug[slug] = "garde_jour"

    for ld in lds:
        try:
            obj = json.loads(ld)
        except Exception:
            continue
        graph = obj.get("@graph", []) if isinstance(obj, dict) else []
        for node in graph:
            if node.get("@type") == "Pharmacy":
                addr = node.get("address", {}) or {}
                geo = node.get("geo", {}) or {}
                u = node.get("url", "")
                slug = urllib.parse.urlparse(u).path
                out.append({
                    "source": "pharmaciegarde24_garde",
                    "source_id": slug,
                    "name": clean_text(node.get("name", "")),
                    "address": clean_text(addr.get("streetAddress", "")),
                    "city": "Casablanca",
                    "quartier": clean_text(addr.get("addressLocality", "")),
                    "phone": clean_text(node.get("telephone", "")),
                    "lat": float(geo["latitude"]) if geo.get("latitude") else None,
                    "lon": float(geo["longitude"]) if geo.get("longitude") else None,
                    "garde_shift": shift_by_slug.get(slug, "garde_today"),
                    "url": u,
                })
    print(f"[pharmaciegarde24_garde] records={len(out)}")
    return out


def collect_pg24_all() -> list[dict]:
    url = "https://pharmaciegarde24.ma/casablanca/pharmacies"
    text = fetch_url(url, timeout=25)
    lis = re.findall(r'<li[^>]*><a href="(/casablanca/[^"]+)"[^>]*>(.*?)</a></li>', text, re.S)
    out = []
    for slug, inner in lis:
        h2 = re.search(r"<h2[^>]*>(.*?)</h2>", inner, re.S)
        p = re.search(r"<p[^>]*>(.*?)</p>", inner, re.S)
        name = clean_text(h2.group(1)) if h2 else ""
        quartier = clean_text(p.group(1)) if p else ""
        if name:
            out.append({
                "source": "pharmaciegarde24_all",
                "source_id": slug,
                "name": name,
                "address": "",
                "city": "Casablanca",
                "quartier": quartier,
                "phone": "",
                "lat": None,
                "lon": None,
                "url": "https://pharmaciegarde24.ma" + slug,
            })
    print(f"[pharmaciegarde24_all] records={len(out)}")
    return out


def collect_pharmap_garde() -> list[dict]:
    url = "https://pharmap.ma/casablanca"
    text = fetch_url(url, timeout=25)
    out = []
    lds = re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', text, re.S | re.I)
    for ld in lds:
        try:
            obj = json.loads(ld)
        except Exception:
            continue
        graph = obj.get("@graph", []) if isinstance(obj, dict) else []
        for node in graph:
            if node.get("@type") == "ItemList":
                for el in node.get("itemListElement", []):
                    it = el.get("item", {}) or {}
                    addr = it.get("address", {}) or {}
                    geo = it.get("geo", {}) or {}
                    if it.get("name"):
                        out.append({
                            "source": "pharmap_garde",
                            "source_id": it.get("url", it.get("name", "")),
                            "name": clean_text(it.get("name", "")),
                            "address": clean_text(addr.get("streetAddress", "")),
                            "city": "Casablanca",
                            "quartier": clean_text(addr.get("addressLocality", "")),
                            "phone": clean_text(it.get("telephone", "")),
                            "lat": float(geo["latitude"]) if geo.get("latitude") else None,
                            "lon": float(geo["longitude"]) if geo.get("longitude") else None,
                            "garde_shift": "garde_today",
                            "url": it.get("url", url),
                        })
            elif node.get("@type") == "Pharmacy":
                addr = node.get("address", {}) or {}
                geo = node.get("geo", {}) or {}
                out.append({
                    "source": "pharmap_garde",
                    "source_id": node.get("url", node.get("name", "")),
                    "name": clean_text(node.get("name", "")),
                    "address": clean_text(addr.get("streetAddress", "")),
                    "city": "Casablanca",
                    "quartier": clean_text(addr.get("addressLocality", "")),
                    "phone": clean_text(node.get("telephone", "")),
                    "lat": float(geo["latitude"]) if geo.get("latitude") else None,
                    "lon": float(geo["longitude"]) if geo.get("longitude") else None,
                    "garde_shift": "garde_today",
                    "url": node.get("url", url),
                })
    print(f"[pharmap_garde] records={len(out)}")
    return out


def collect_tc_parapharmacies() -> list[dict]:
    out = []
    seen = set()
    for pg in range(1, 6):
        url = (
            "https://www.telecontact.ma/liens/parapharmacies/casablanca.php"
            if pg == 1
            else f"https://www.telecontact.ma/liens/parapharmacies/casablanca.php&page={pg}"
        )
        text = fetch_url(url, timeout=20)
        # Split by data-code-firme occurrences
        matches = list(re.finditer(r'data-code-firme=["\'](\d+)["\']', text))
        for i, m in enumerate(matches):
            code = m.group(1)
            if code in seen:
                continue
            start = text.rfind("<div", 0, m.start())
            end = text.rfind("<div", 0, matches[i + 1].start()) if i + 1 < len(matches) else m.start() + 3000
            block = text[start:end]
            rub_m = re.search(r'data-lib-rubrique\s*=\s*["\']([^"\']*)["\']', block)
            rubs_m = re.search(r'data-rubriques\s*=\s*["\']([^"\']*)["\']', block)
            rub = (rub_m.group(1) if rub_m else "") or (rubs_m.group(1) if rubs_m else "")
            if rub and "parapharm" not in rub.lower():
                continue
            name_m = re.search(r'data-rs-comp=["\']([^"\']+)["\']', block)
            addr_m = re.search(r'itemprop=["\']streetAddress["\'][^>]*>(.*?)</p>', block, re.S)
            href_m = re.search(r'href=["\'](/annonceur/[^"\']+)["\']', block)
            phone_m = re.search(r'tel:([+\d\s-]+)', block)
            name = clean_text(name_m.group(1)) if name_m else ""
            if not name:
                continue
            seen.add(code)
            raw_addr = clean_text(addr_m.group(1)) if addr_m else ""
            raw_addr = re.sub(r"\s*Maroc\s*$", "", raw_addr, flags=re.I).strip()
            raw_addr = re.sub(r"\s*Casablanca\s*$", "", raw_addr, flags=re.I).strip()
            out.append({
                "source": "telecontact_parapharmacie",
                "source_id": code,
                "name": name,
                "address": raw_addr,
                "city": "Casablanca",
                "quartier": "",
                "phone": clean_text(phone_m.group(1)) if phone_m else "",
                "lat": None,
                "lon": None,
                "url": ("https://www.telecontact.ma" + href_m.group(1).strip()) if href_m else url,
            })
    print(f"[telecontact_parapharmacie] records={len(out)}")
    return out


def collect_marocannuaire_para() -> list[dict]:
    url = "https://www.marocannuaire.org/Annuaire/Activite.php?activite=Parapharmacie&ville=CASABLANCA"
    text = fetch_url(url, timeout=20)
    out = []
    seen = set()
    # Split on item-category-home
    blocks = re.split(r'(?=<div[^>]*class=["\'][^"\']*post-category-leading)', text)
    for b in blocks[1:]:
        link_m = re.search(r'href=["\'](Details_infos\.php\?[^"\']+)["\']', b)
        if not link_m:
            continue
        href = html_mod.unescape(link_m.group(1))
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
        ville = (qs.get("ville", [""])[0]).upper()
        if "CASABLANCA" not in ville:
            continue
        rec_id = qs.get("id", [href])[0]
        if rec_id in seen:
            continue
        seen.add(rec_id)
        name = clean_text(qs.get("e", [""])[0])
        # Extract address / description / phone from block text
        addr_m = re.search(r'(?:Adresse|fa-map-marker|lnr-map-marker)[^<]*</[^>]+>\s*([^<]{5,180})', b, re.I)
        p_texts = [clean_text(x) for x in re.findall(r"<p[^>]*>(.*?)</p>", b, re.S)]
        p_texts = [x for x in p_texts if len(x) > 5]
        phone_m = re.search(r'(?:\+212|0[5678])[\d\s.\-]{8,14}', b)
        out.append({
            "source": "marocannuaire_parapharmacie",
            "source_id": rec_id,
            "name": name,
            "address": clean_text(addr_m.group(1)) if addr_m else (p_texts[0][:180] if p_texts else ""),
            "city": "Casablanca",
            "quartier": "",
            "phone": clean_text(phone_m.group(0)) if phone_m else "",
            "lat": None,
            "lon": None,
            "url": "https://www.marocannuaire.org/Annuaire/" + href,
        })
    print(f"[marocannuaire_parapharmacie] records={len(out)}")
    return out


def collect_osm_overpass() -> list[dict]:
    # Casablanca & immediate Grand Casablanca bounding box
    query = """[out:json][timeout:45];
(
  nwr["amenity"="pharmacy"](33.46,-7.77,33.68,-7.43);
  nwr["healthcare"="pharmacy"](33.46,-7.77,33.68,-7.43);
  nwr["shop"="chemist"](33.46,-7.77,33.68,-7.43);
  nwr["name"~"parapharma|para-pharma|para pharma",i](33.46,-7.77,33.68,-7.43);
);
out center tags;"""
    endpoints = [
        "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
        "https://overpass-api.de/api/interpreter",
        "https://overpass.private.coffee/api/interpreter",
    ]
    data_bytes = urllib.parse.urlencode({"data": query}).encode("utf-8")
    raw_json = None
    for ep in endpoints:
        try:
            body = fetch_url(ep, data=data_bytes, timeout=50, retries=2)
            if body.lstrip().startswith("{"):
                raw_json = json.loads(body)
                print(f"[osm_overpass] fetched from {ep}, elements={len(raw_json.get('elements', []))}")
                break
        except Exception as e:
            print(f"[osm_overpass] mirror {ep} failed: {e}")
    if not raw_json:
        print("[osm_overpass] WARNING: all mirrors failed!")
        return []

    out = []
    for el in raw_json.get("elements", []):
        tags = el.get("tags") or {}
        lat = el.get("lat") or (el.get("center") or {}).get("lat")
        lon = el.get("lon") or (el.get("center") or {}).get("lon")
        name = tags.get("name") or tags.get("name:fr") or tags.get("name:ar") or tags.get("brand") or ""
        addr_parts = [
            tags.get("addr:housenumber", ""),
            tags.get("addr:street", ""),
            tags.get("addr:full", ""),
            tags.get("addr:suburb", ""),
            tags.get("addr:neighbourhood", ""),
        ]
        addr = ", ".join([p.strip() for p in addr_parts if p and p.strip()])
        quartier = tags.get("addr:suburb") or tags.get("addr:neighbourhood") or tags.get("addr:district") or ""
        phone = tags.get("phone") or tags.get("contact:phone") or tags.get("mobile") or ""
        out.append({
            "source": "osm_overpass",
            "source_id": f"{el.get('type')}/{el.get('id')}",
            "name": clean_text(name),
            "name_ar": clean_text(tags.get("name:ar", "")),
            "address": clean_text(addr),
            "city": clean_text(tags.get("addr:city", "Casablanca")),
            "quartier": clean_text(quartier),
            "phone": clean_text(phone),
            "opening_hours": clean_text(tags.get("opening_hours", "")),
            "osm_amenity": tags.get("amenity", ""),
            "osm_shop": tags.get("shop", ""),
            "osm_healthcare": tags.get("healthcare", ""),
            "lat": float(lat) if lat is not None else None,
            "lon": float(lon) if lon is not None else None,
            "url": f"https://www.openstreetmap.org/{el.get('type')}/{el.get('id')}",
        })
    return out


def save_json(name: str, data) -> None:
    path = os.path.join(RAW_DIR, name)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def main():
    t0 = time.time()
    print(f"Starting Casablanca Pharmacy & Parapharmacy collection at {datetime.now(timezone.utc).isoformat()}")

    # Run independent source groups in parallel!
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        fut_ag_garde = ex.submit(collect_ag_garde)
        fut_tc_garde = ex.submit(collect_tc_garde)
        fut_pg24_garde = ex.submit(collect_pg24_garde)
        fut_pg24_all = ex.submit(collect_pg24_all)
        fut_pharmap = ex.submit(collect_pharmap_garde)
        fut_tc_para = ex.submit(collect_tc_parapharmacies)
        fut_ma_para = ex.submit(collect_marocannuaire_para)
        fut_osm = ex.submit(collect_osm_overpass)

        save_json("ag_garde.json", fut_ag_garde.result())
        save_json("tc_garde.json", fut_tc_garde.result())
        save_json("pg24_garde.json", fut_pg24_garde.result())
        save_json("pg24_all.json", fut_pg24_all.result())
        save_json("pharmap_garde.json", fut_pharmap.result())
        save_json("tc_parapharmacies.json", fut_tc_para.result())
        save_json("marocannuaire_parapharmacies.json", fut_ma_para.result())
        save_json("osm_overpass.json", fut_osm.result())

    # Now fetch paginated Annuaire-Gratuit Casablanca directories cleanly
    ag_pharma = collect_ag_paginated(
        "https://www.annuaire-gratuit.ma/pharmacies/_casablanca", 135, "annuaire_gratuit_pharmacies"
    )
    save_json("ag_pharmacies_all.json", ag_pharma)

    ag_sante = collect_ag_paginated(
        "https://www.annuaire-gratuit.ma/sante-et-beaute/_casablanca", 25, "annuaire_gratuit_sante_beaute"
    )
    save_json("ag_sante_beaute_all.json", ag_sante)

    elapsed = time.time() - t0
    print(f"Collection complete in {elapsed:.1f}s -> saved raw JSONs to {RAW_DIR}")


if __name__ == "__main__":
    main()
