#!/usr/bin/env python3
"""
Multi-City Morocco Live Pharmacies de Garde Collector (Top 16 Moroccan Cities).
Pulls today's live schedules in parallel from Annuaire-Gratuit, PharmacieGarde24,
Pharmap, and Telecontact with per-source fault isolation, deduplication, and
Morocco GPS validation. Outputs `public/data/morocco_cities_garde.json`.
"""
import concurrent.futures
import html as html_mod
import json
import os
import re
import ssl
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from difflib import SequenceMatcher
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "public", "data", "morocco_cities_garde.json")

CTX = ssl.create_default_context()
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "fr-MA,fr;q=0.9,en;q=0.8",
}

# Morocco's Top 15 additional major cities (Casablanca comes from casablanca_pharmacies.json)
CITIES = [
    {"slug": "rabat", "name_fr": "Rabat", "name_ar": "الرباط", "ag": "rabat", "pg24": "rabat", "pm": "rabat", "tc": "rabat-Maroc", "center": [34.0209, -6.8416]},
    {"slug": "sale", "name_fr": "Salé", "name_ar": "سلا", "ag": "sale", "pg24": "sale", "pm": "sale", "tc": "sale-Maroc", "center": [34.0531, -6.7985]},
    {"slug": "marrakech", "name_fr": "Marrakech", "name_ar": "مراكش", "ag": "marrakech", "pg24": "marrakech", "pm": "marrakech", "tc": "marrakech-Maroc", "center": [31.6295, -7.9811]},
    {"slug": "tanger", "name_fr": "Tanger", "name_ar": "طنجة", "ag": "tanger", "pg24": "tanger", "pm": "tanger", "tc": "tanger-Maroc", "center": [35.7595, -5.8340]},
    {"slug": "fes", "name_fr": "Fès", "name_ar": "فاس", "ag": "fes", "pg24": "fes", "pm": "fes", "tc": "fes-Maroc", "center": [34.0181, -5.0078]},
    {"slug": "agadir", "name_fr": "Agadir", "name_ar": "أكادير", "ag": "agadir", "pg24": "agadir", "pm": "agadir", "tc": "agadir-Maroc", "center": [30.4278, -9.5981]},
    {"slug": "meknes", "name_fr": "Meknès", "name_ar": "مكناس", "ag": "meknes", "pg24": "meknes", "pm": "meknes", "tc": "meknes-Maroc", "center": [33.8935, -5.5473]},
    {"slug": "oujda", "name_fr": "Oujda", "name_ar": "وجدة", "ag": "oujda", "pg24": "oujda", "pm": "oujda", "tc": "oujda-Maroc", "center": [34.6814, -1.9086]},
    {"slug": "kenitra", "name_fr": "Kénitra", "name_ar": "القنيطرة", "ag": "kenitra", "pg24": "kenitra", "pm": "kenitra", "tc": "kenitra-Maroc", "center": [34.2610, -6.5802]},
    {"slug": "tetouan", "name_fr": "Tétouan", "name_ar": "تطوان", "ag": "tetouan", "pg24": "tetouan", "pm": "tetouan", "tc": "tetouan-Maroc", "center": [35.5889, -5.3626]},
    {"slug": "mohammedia", "name_fr": "Mohammedia", "name_ar": "المحمدية", "ag": "mohammedia", "pg24": "mohammedia", "pm": "mohammedia", "tc": "mohammedia-Maroc", "center": [33.6866, -7.3830]},
    {"slug": "el-jadida", "name_fr": "El Jadida", "name_ar": "الجديدة", "ag": "el-jadida", "pg24": "el-jadida", "pm": "el-jadida", "tc": "el-jadida-Maroc", "center": [33.2316, -8.5007]},
    {"slug": "beni-mellal", "name_fr": "Beni Mellal", "name_ar": "بني ملال", "ag": "beni-mellal", "pg24": "beni-mellal", "pm": "beni-mellal", "tc": "beni-mellal-Maroc", "center": [32.3373, -6.3498]},
    {"slug": "safi", "name_fr": "Safi", "name_ar": "آسفي", "ag": "safi", "pg24": "safi", "pm": "safi", "tc": "safi-Maroc", "center": [32.2994, -9.2372]},
    {"slug": "nador", "name_fr": "Nador", "name_ar": "الناظور", "ag": "nador", "pg24": "nador", "pm": "nador", "tc": "nador-Maroc", "center": [35.1681, -2.9335]},
]


def clean_quartier(q: str, city_name: str) -> str:
    q = clean_html(q)
    if not q or "?" in q:
        return ""
    low = q.lower().strip()
    if low == city_name.lower().strip():
        return ""
    aliases = {
        "grand gueliz": "Guéliz",
        "gueliz": "Guéliz",
        "daoudiat": "Daoudiate",
        "daoudiate": "Daoudiate",
        "hay hassani": "Hay Hassani",
        "ain itti": "Aïn Itti",
        "aïn itti": "Aïn Itti",
        "hay al izdihaar": "Hay Al Izdihar",
        "hay al izdihâr": "Hay Al Izdihar",
        "m'hamid": "M'Hamid",
        "mhamid": "M'Hamid",
        "les merinides": "Les Mérinides",
        "ain chkef": "Aïn Chkef",
        "centre ville": "Centre-Ville",
        "agdal": "Agdal",
        "hay riad": "Hay Riad",
    }
    if low in aliases:
        return aliases[low]
    if q.isupper() and len(q) > 4:
        return q.title()
    return q


def clean_html(s: str) -> str:
    if not s:
        return ""
    s = re.sub(r"<[^>]+>", " ", s)
    s = html_mod.unescape(s).replace("\xa0", " ")
    s = re.sub(r"\b([ldLD])\s*039\s*", r"\1'", s)
    s = re.sub(r"\s*039\s*", "'", s)
    return re.sub(r"\s+", " ", s).strip()


def norm_name(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii").lower()
    s = re.sub(r"\b(pharmacie|pharma|ph|de|du|des|la|le|les|al|el|l|d)\b", " ", s)
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def norm_phone(p: str) -> str:
    d = re.sub(r"\D", "", p or "")
    if d.startswith("212") and len(d) >= 12:
        d = d[3:]
    elif d.startswith("00212") and len(d) >= 14:
        d = d[5:]
    if d.startswith("0") and len(d) == 10:
        d = d[1:]
    return d if len(d) == 9 and d[0] in ("5", "6", "7", "8") else ""


def fmt_phone(p: str) -> str:
    np = norm_phone(p)
    return f"0{np[0]} {np[1:3]} {np[3:5]} {np[5:7]} {np[7:9]}" if np else ""


def valid_morocco_coords(lat, lon) -> bool:
    if lat is None or lon is None:
        return False
    try:
        la, lo = float(lat), float(lon)
    except (TypeError, ValueError):
        return False
    return 21.0 <= la <= 36.2 and -17.5 <= lo <= -0.8


def fetch(url: str, timeout: int = 12) -> str:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
        return r.read().decode("utf-8", errors="ignore")


def parse_ag_city(city: dict) -> list[dict]:
    out = []
    for shift, suffix in [("garde_24h", "garde-24h.html"), ("garde_nuit", "garde-nuit.html"), ("garde_jour", "garde-jour.html")]:
        url = f"https://www.annuaire-gratuit.ma/pharmacie-garde-{city['ag']}/{suffix}"
        try:
            text = fetch(url, timeout=10)
        except Exception:
            continue
        for c in re.findall(r"<li[^>]*ag_pharmacy_card[^>]*>.*?</li>", text, re.S):
            nm = re.search(r'data-name=["\']([^"\']+)["\']', c)
            la = re.search(r'data-lat=["\']([^"\']+)["\']', c)
            lo = re.search(r'data-lng=["\']([^"\']+)["\']', c)
            st = re.search(r'<span[^>]*itemprop=["\']streetAddress["\'][^>]*>(.*?)</span>', c, re.S)
            ph = re.search(r'class=["\'][^"\']*ag-phc-call[^"\']*["\'][^>]*>.*?<small[^>]*>(.*?)</small>', c, re.S)
            if not ph:
                ph = re.search(r'tel:([+\d\s-]+)', c)
            name = clean_html(nm.group(1)) if nm else ""
            if not name:
                continue
            out.append({
                "source": "Annuaire-Gratuit",
                "name": name,
                "address": clean_html(st.group(1)) if st else "",
                "quartier": "",
                "phone": clean_html(ph.group(1)) if ph else "",
                "lat": float(la.group(1)) if la and la.group(1) else None,
                "lon": float(lo.group(1)) if lo and lo.group(1) else None,
                "shift": shift,
            })
    return out


def parse_pg24_city(city: dict) -> list[dict]:
    url = f"https://www.pharmaciegarde24.ma/{city['pg24']}/"
    try:
        text = fetch(url, timeout=12)
    except Exception:
        return []
    shift_by_slug = {}
    for m in re.finditer(rf'href=["\'](/{city["pg24"]}/[a-z0-9-]+)["\'](.{{0,1400}})', text, re.S):
        slug, body = m.group(1), m.group(2)
        nxt = body.find(f'href="/{city["pg24"]}/')
        if nxt != -1:
            body = body[:nxt]
        low = clean_html(body).lower()
        if "24h" in low:
            shift_by_slug[slug] = "garde_24h"
        elif "nuit" in low:
            shift_by_slug[slug] = "garde_nuit"
        elif "jour" in low or "9h" in low:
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
                slug = urllib.parse.urlparse(node.get("url", "")).path
                out.append({
                    "source": "PharmacieGarde24",
                    "name": clean_html(node.get("name", "")),
                    "address": clean_html(addr.get("streetAddress", "")),
                    "quartier": clean_html(addr.get("addressLocality", "")),
                    "phone": clean_html(node.get("telephone", "")),
                    "lat": float(geo["latitude"]) if geo.get("latitude") else None,
                    "lon": float(geo["longitude"]) if geo.get("longitude") else None,
                    "shift": shift_by_slug.get(slug, "garde_today"),
                })
    return out


def parse_pharmap_city(city: dict) -> list[dict]:
    url = f"https://pharmap.ma/{city['pm']}"
    try:
        text = fetch(url, timeout=12)
    except Exception:
        return []
    shift_map = {}
    for m in re.finditer(r'data-shift=["\']([^"\']*)["\'][^>]*data-pharmacy-id=["\'](\d+)["\'](.{0,1000})', text, re.S):
        sh, body = m.group(1), m.group(3)
        hm = re.search(r'href=["\'](/pharmacie/[^"\']+)["\']', body)
        if hm:
            shift_map["https://pharmap.ma" + hm.group(1)] = {"day": "garde_jour", "night": "garde_nuit", "24h": "garde_24h"}.get(sh, "garde_today")
    out = []
    for ld in re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', text, re.S | re.I):
        try:
            obj = json.loads(ld)
        except Exception:
            continue
        for node in obj.get("@graph", []) if isinstance(obj, dict) else []:
            items = [el.get("item", {}) or {} for el in node.get("itemListElement", [])] if node.get("@type") == "ItemList" else ([node] if node.get("@type") == "Pharmacy" else [])
            for it in items:
                if not it.get("name"):
                    continue
                addr = it.get("address", {}) or {}
                geo = it.get("geo", {}) or {}
                u = it.get("url", "")
                out.append({
                    "source": "Pharmap",
                    "name": clean_html(it.get("name", "")),
                    "address": clean_html(addr.get("streetAddress", "")),
                    "quartier": clean_html(addr.get("addressLocality", "")),
                    "phone": clean_html(it.get("telephone", "")),
                    "lat": float(geo["latitude"]) if geo.get("latitude") else None,
                    "lon": float(geo["longitude"]) if geo.get("longitude") else None,
                    "shift": shift_map.get(u, "garde_today"),
                })
    return out


def parse_tc_city(city: dict) -> list[dict]:
    url = f"https://www.telecontact.ma/services/pharmacies-de-garde/{city['tc']}"
    try:
        text = fetch(url, timeout=10)
    except Exception:
        return []
    out = []
    for ld in re.findall(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', text, re.S | re.I):
        try:
            obj = json.loads(ld)
        except Exception:
            continue
        if isinstance(obj, dict) and obj.get("@type") == "ItemList":
            for el in obj.get("itemListElement", []):
                it = el.get("item", {}) or {}
                addr = it.get("address", {}) or {}
                geo = it.get("geo", {}) or {}
                out.append({
                    "source": "Telecontact",
                    "name": clean_html(it.get("name", "")),
                    "address": clean_html(addr.get("streetAddress", "")),
                    "quartier": "",
                    "phone": clean_html(it.get("telephone", "")),
                    "lat": float(geo["latitude"]) if geo.get("latitude") else None,
                    "lon": float(geo["longitude"]) if geo.get("longitude") else None,
                    "shift": "garde_today",
                })
    return out


def format_shift(shifts: set[str]) -> str:
    if "garde_24h" in shifts or ("garde_jour" in shifts and "garde_nuit" in shifts):
        return "24h/24"
    if "garde_nuit" in shifts:
        return "Nuit"
    if "garde_jour" in shifts:
        return "Jour (9h-23h)"
    return "Garde"


def collect_city(city: dict) -> dict:
    raw = []
    for fn in (parse_ag_city, parse_pg24_city, parse_pharmap_city, parse_tc_city):
        try:
            raw.extend(fn(city))
        except Exception:
            pass

    clusters = []
    for r in raw:
        name = r["name"]
        if not name:
            continue
        nk = norm_name(name)
        if not nk or len(nk) < 2:
            continue
        ph = norm_phone(r["phone"])
        la = round(float(r["lat"]), 6) if valid_morocco_coords(r["lat"], r["lon"]) else None
        lo = round(float(r["lon"]), 6) if valid_morocco_coords(r["lat"], r["lon"]) else None

        found = None
        for c in clusters:
            if (ph and c["_ph"] and ph == c["_ph"]) or nk == c["_nk"] or (SequenceMatcher(None, nk, c["_nk"]).ratio() >= 0.82):
                found = c
                break
        if found is None:
            found = {
                "_nk": nk, "_ph": ph,
                "name": name,
                "address": r["address"],
                "quartier": clean_quartier(r["quartier"], city["name_fr"]),
                "phone": fmt_phone(r["phone"]),
                "lat": la, "lon": lo,
                "_shifts": set(), "_sources": set(),
            }
            clusters.append(found)
        else:
            if len(r["address"]) > len(found["address"]):
                found["address"] = r["address"]
            cq = clean_quartier(r["quartier"], city["name_fr"])
            if not found["quartier"] and cq:
                found["quartier"] = cq
            if not found["phone"] and ph:
                found["phone"] = fmt_phone(r["phone"])
                found["_ph"] = ph
            if found["lat"] is None and la is not None:
                found["lat"], found["lon"] = la, lo
        if r["shift"]:
            found["_shifts"].add(r["shift"])
        found["_sources"].add(r["source"])

    rank_s = {"24h/24": 1, "Nuit": 2, "Jour (9h-23h)": 3, "Garde": 4}
    items = []
    for c in clusters:
        sh = format_shift(c["_shifts"])
        gmaps = (
            f"https://www.google.com/maps/search/?api=1&query={c['lat']:.6f},{c['lon']:.6f}"
            if c["lat"] is not None and c["lon"] is not None
            else "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote_plus(f"{c['name']}, {c['address'] or city['name_fr']}, Morocco")
        )
        items.append({
            "name": c["name"],
            "garde_shift": sh,
            "garde_sources": " + ".join(sorted(c["_sources"])),
            "quartier": c["quartier"] or city["name_fr"],
            "address": c["address"] or city["name_fr"],
            "phone": c["phone"],
            "lat": c["lat"],
            "lon": c["lon"],
            "google_maps_url": gmaps,
        })
    items.sort(key=lambda x: (rank_s.get(x["garde_shift"], 9), x["name"].lower()))
    return {
        "slug": city["slug"],
        "name_fr": city["name_fr"],
        "name_ar": city["name_ar"],
        "center": city["center"],
        "garde_count": len(items),
        "gardes": items,
    }


def main():
    t0 = time.time()
    today_ma = datetime.now(ZoneInfo("Africa/Casablanca")).strftime("%Y-%m-%d")
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        city_results = list(ex.map(collect_city, CITIES))

    total_g = sum(c["garde_count"] for c in city_results)
    payload = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "garde_date": today_ma,
        "cities_count": len(city_results),
        "total_garde_outside_casablanca": total_g,
        "cities": city_results,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    elapsed = time.time() - t0
    print(f"[morocco_garde] date={today_ma} elapsed={elapsed:.1f}s cities={len(city_results)} total_garde={total_g}")
    for c in city_results:
        print(f"  {c['name_fr']:14s} ({c['name_ar']}): {c['garde_count']:3d} gardes")


if __name__ == "__main__":
    main()
