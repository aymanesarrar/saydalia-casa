#!/usr/bin/env python3
"""
Deterministic classification, deduplication, GPS enrichment, and verification
pipeline for Casablanca Pharmacies, Pharmacies de Garde, and Parapharmacies.
"""
import csv
import json
import math
import os
import re
import unicodedata
import urllib.parse
from collections import Counter, defaultdict
from datetime import datetime, timezone
from difflib import SequenceMatcher

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(BASE_DIR, "raw")
OUT_DIR = os.path.join(BASE_DIR, "output")
os.makedirs(OUT_DIR, exist_ok=True)

GARDE_DATE = "2026-12-21"

# Strict Greater Casablanca geographic bounding box for GPS validation
CASA_LAT_MIN, CASA_LAT_MAX = 33.38, 33.68
CASA_LON_MIN, CASA_LON_MAX = -7.82, -7.38

# Canonical Casablanca quartier lookup (pattern -> canonical name)
QUARTIER_PATTERNS = [
    (r"\bma[aâ]rif\b|\bles\s*princesses\b|\btwin\s*center\b", "Maârif"),
    (r"\bain\s*ch[oe]c?k\b|\ba[iï]n\s*ch[oe]c?k\b", "Aïn Chock"),
    (r"\bain\s*seb[aâ]{1,2}\b|\ba[iï]n\s*seb[aâ]{1,2}\b", "Aïn Sebaâ"),
    (r"\bain\s*diab\b|\ba[iï]n\s*diab\b|\bcorniche\b|\bmorocco\s*mall\b", "Aïn Diab"),
    (r"\bain\s*borja\b|\ba[iï]n\s*borja\b", "Aïn Borja"),
    (r"\boulfa\b|\bal\s*oulfa\b|\bel\s*oulfa\b|\boued\s*ziz\b|\bhaj\s*fateh\b", "Oulfa"),
    (r"\bhay\s*hassani\b|\bh\.?\s*hassani\b|\b20220\b", "Hay Hassani"),
    (r"\bhay\s*mohamm[ae]di\b|\bh\.?\s*mohamm[ae]di\b|\bgrande\s*ceinture\b", "Hay Mohammadi"),
    (r"\bsidi\s*bernoussi\b|\bbernoussi\b", "Sidi Bernoussi"),
    (r"\bsidi\s*ma[aâ]rouf\b|\bmandarona\b|\b20520\b", "Sidi Maârouf"),
    (r"\bsidi\s*moumen\b", "Sidi Moumen"),
    (r"\bsidi\s*othman[e]?\b", "Sidi Othmane"),
    (r"\bsidi\s*belyout\b", "Sidi Belyout"),
    (r"\bmoulay\s*rachid\b|\bmly\s*rachid\b", "Moulay Rachid"),
    (r"\bben\s*m[\'\s]?sic?k\b|\bbenmsic?k\b", "Ben M'Sick"),
    (r"\bsbata\b", "Sbata"),
    (r"\bbourgogne\b|\b20050\b", "Bourgogne"),
    (r"\banfa\b", "Anfa"),
    (r"\bracine\b|\b20100\b", "Racine"),
    (r"\bgauthier\b|\bjean\s*jaur[eè]s\b|\bmoulay\s*youssef\b|\b20060\b", "Gauthier"),
    (r"\bmers\s*sultan\b|\bouled\s*ziane\b|\b20120\b|\b20130\b", "Mers Sultan"),
    (r"\bderb\s*sultan\b", "Derb Sultan"),
    (r"\bel\s*fida\b|\bal\s*fida\b", "Al Fida"),
    (r"\bbelv[eé]d[eè]re\b|\bemile\s*zola\b|\b[eé]mile\s*zola\b|\btach[ei]fine\b|\b20300\b", "Belvédère"),
    (r"\broches\s*noires\b|\bass?oukhour\s*assawda\b|\bchefchaouni\b|\b20290\b", "Roches Noires"),
    (r"\bcalifornie\b|\bpanoramique\b|\b20490\b", "Californie"),
    (r"\boasis\b|\b20410\b", "Oasis"),
    (r"\bbeaus[eé]jour\b|\bgandhi\b", "Beauséjour"),
    (r"\bval\s*fleuri\b|\b20390\b", "Val Fleuri"),
    (r"\bc\.?i\.?l\.?\b", "CIL"),
    (r"\blissasfa\b", "Lissasfa"),
    (r"\bbouskoura\b", "Bouskoura"),
    (r"\bdar\s*bouazza\b", "Dar Bouazza"),
    (r"\btamaris\b", "Tamaris"),
    (r"\berrahma\b|\brahma\b", "Errahma"),
    (r"\banassi\b", "Anassi"),
    (r"\bal\s*azhar\b|\bazhar\b", "Al Azhar"),
    (r"\bhabous\b|\bhabbous\b", "Habous"),
    (r"\b2\s*mars\b|\bdeux\s*mars\b", "2 Mars"),
    (r"\bpolo\b|\bmodibo\s*keita\b", "Polo"),
    (r"\bderb\s*ghallef\b|\bghallef\b", "Derb Ghallef"),
    (r"\bderb\s*omar\b", "Derb Omar"),
    (r"\bcentre\s*ville\b|\bcentre-ville\b|\brue\s*de?\s*la?\s*libert[eé]\b|\bprince\s*moulay\s*abdellah\b|\bplace\s*mohammed\s*v\b", "Centre-Ville"),
    (r"\bm[eé]dina\b|\bancienne\s*m[eé]dina\b", "Ancienne Médina"),
    (r"\bpalmier\b|\b20340\b", "Palmier"),
    (r"\bh[oô]pitaux\b|\babdelmoumen\b|\b20360\b|\b20370\b", "Quartier des Hôpitaux"),
    (r"\bfranceville\b", "Franceville"),
    (r"\briviera\b", "Riviera"),
    (r"\bferme\s*bretonne\b", "Ferme Bretonne"),
    (r"\bfloride\b", "Floride"),
    (r"\blalla\s*meryem\b", "Lalla Meryem"),
    (r"\bmabrouka\b", "Mabrouka"),
    (r"\bjamila\b|\bcit[eé]\s*djemaa\b|\bjemaa\b", "Cité Djemaa / Jamila"),
    (r"\bben\s*e?jdia\b|\bbenjdia\b", "Benjdia"),
    (r"\bsalmiya\b|\bsalmia\b", "Salmia"),
    (r"\bhay\s*el\s*farah\b|\bhay\s*farah\b", "Hay Farah"),
    (r"\bhay\s*moulay\s*abdellah\b", "Hay Moulay Abdellah"),
    (r"\bderb\s*el\s*kabir\b|\bderb\s*kabir\b", "Derb El Kabir"),
    (r"\btit\s*mellil\b", "Tit Mellil"),
    (r"\bmediouna\b|\bm[eé]diouna\b", "Médiouna"),
    (r"\bnouaceur\b", "Nouaceur"),
    (r"\bzerktouni\b|\bmassira\b|\broudani\b|\bbir\s*anzarane\b", "Maârif"),
    (r"\bel\s*qods\b|\bal\s*qods\b", "Aïn Chock"),
    (r"\bhassan\s*ii\b|\bmohammed\s*v\b", "Centre-Ville"),
]

# Reference coordinates for Casablanca quartiers (used to enrich GPS-only OSM entries)
QUARTIER_CENTROIDS = [
    ("Aïn Diab", 33.5880, -7.6780),
    ("Anfa", 33.5895, -7.6510),
    ("Bourgogne", 33.5970, -7.6380),
    ("Racine", 33.5885, -7.6380),
    ("Gauthier", 33.5880, -7.6285),
    ("Maârif", 33.5795, -7.6335),
    ("Palmier", 33.5750, -7.6265),
    ("Quartier des Hôpitaux", 33.5720, -7.6200),
    ("Derb Ghallef", 33.5725, -7.6330),
    ("Beauséjour", 33.5690, -7.6480),
    ("CIL", 33.5685, -7.6600),
    ("Val Fleuri", 33.5695, -7.6410),
    ("Riviera", 33.5625, -7.6375),
    ("Oasis", 33.5570, -7.6320),
    ("Californie", 33.5380, -7.6220),
    ("Polo", 33.5495, -7.6140),
    ("2 Mars", 33.5645, -7.6135),
    ("Mers Sultan", 33.5785, -7.6120),
    ("Habous", 33.5765, -7.6035),
    ("Centre-Ville", 33.5920, -7.6160),
    ("Ancienne Médina", 33.6005, -7.6185),
    ("Sidi Belyout", 33.5945, -7.6095),
    ("Derb Omar", 33.5890, -7.6095),
    ("Al Fida", 33.5665, -7.5960),
    ("Derb Sultan", 33.5715, -7.5990),
    ("Belvédère", 33.5905, -7.5955),
    ("Roches Noires", 33.5975, -7.5845),
    ("Aïn Borja", 33.5885, -7.5825),
    ("Hay Mohammadi", 33.5840, -7.5620),
    ("Aïn Sebaâ", 33.6115, -7.5350),
    ("Sidi Bernoussi", 33.6145, -7.5035),
    ("Anassi", 33.5925, -7.4995),
    ("Al Azhar", 33.6045, -7.4935),
    ("Sidi Moumen", 33.5885, -7.5290),
    ("Sidi Othmane", 33.5640, -7.5520),
    ("Moulay Rachid", 33.5535, -7.5425),
    ("Ben M'Sick", 33.5585, -7.5715),
    ("Sbata", 33.5485, -7.5700),
    ("Aïn Chock", 33.5390, -7.5945),
    ("Sidi Maârouf", 33.5290, -7.6425),
    ("Lissasfa", 33.5245, -7.6695),
    ("Oulfa", 33.5525, -7.6745),
    ("Hay Hassani", 33.5605, -7.6645),
    ("Errahma", 33.5345, -7.7040),
    ("Dar Bouazza", 33.5280, -7.7950),
    ("Bouskoura", 33.4520, -7.6480),
]

# Non-pharmacy noise patterns (firms mistakenly listed in pharmacy/beauty directories)
NOISE_EXACT_OR_PATTERNS = [
    r"\bfournitures\s+et\s+mat[eé]riel\s+dentaires?\b",
    r"\bunivers\s+rangement\b",
    r"\beasy\s+company\b",
    r"\bagplus\b",
    r"\blaboratoires?\s+jouvence\b",
    r"\bla\s+principale\s+s\.?a\.?r\.?l\.?\b",
    r"\bbio\s+bio\s+products\b",
    r"\binnovation\s+sant[eé]\b",
    r"\bgt\s+plast\b",
    r"\bparadisio\b",
    r"\bdroguerie\b",
    r"\bmedecin\b|\bm[eé]decin\b",
    r"\bles\s+jardins\s+de\s+l.?ocean\b",
    r"^[a-z]\d{6,}$",
    r"\bsoci[eé]t[eé]\s+de\s+distribution\b",
    r"\bmat[eé]riel\s+m[eé]dical\b(?!.*parapharm)",
    r"\bgrossiste\b(?!.*parapharm)",
    r"\bclinique\b",
    r"\boptique\b|\bopticien\b",
    r"\bdentiste\b|\bdentaire\b",
    r"\bcoiffure\b|\besthetique\b|\besth[eé]tique\b|\bhammam\b|\bspa\b",
]


def load_raw(filename: str) -> list[dict]:
    path = os.path.join(RAW_DIR, filename)
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def fix_name(s: str) -> str:
    if not s:
        return ""
    s = s.strip()
    # Fix broken HTML numeric entity artifacts like "De L 039 Etoile" -> "De L'Etoile"
    s = re.sub(r"\b([ldLD])\s*039\s*", r"\1'", s)
    s = re.sub(r"\s*039\s*", "'", s)
    s = re.sub(r"\s+", " ", s).strip(" -|:,")
    # Avoid ALL CAPS screaming where reasonable while keeping acronyms
    if len(s) > 6 and s.isupper():
        s = s.title()
        # Restore common French/Arabic particles
        s = re.sub(r"\b(De|Du|Des|La|Le|Les|Et|En|Sur|Au|Aux)\b", lambda m: m.group(1).lower(), s)
        s = s[0].upper() + s[1:]
    return s


def strip_accents(s: str) -> str:
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii")


def norm_name(s: str, strip_para: bool = False) -> str:
    s = strip_accents(fix_name(s)).lower()
    # Strip trailing Arabic if French/Latin prefix exists
    if re.search(r"[a-z]{3,}", s):
        s = re.sub(r"[^\x00-\x7f]+", " ", s)
    s = re.sub(r"['’`\-_.,/()\[\]:]+", " ", s)
    if strip_para:
        s = re.sub(r"\b(parapharmacie|parapharmacy|parapharma|para|en|ligne|maroc|casablanca|shop|store|sarl|ste)\b", " ", s)
    else:
        s = re.sub(r"\b(pharmacie|pharmacy|pharma|ph|officine|et|parapharmacie|de|du|des|la|le|les|al|el|l|d|ste|sarl)\b", " ", s)
    # Normalize common Moroccan spelling variants
    s = re.sub(r"\bmly\b", "moulay", s)
    s = re.sub(r"\bboulevard\b|\bbd\b", "bd", s)
    s = re.sub(r"\bchok\b", "chock", s)
    s = re.sub(r"\bseba+\b", "sebaa", s)
    s = re.sub(r"\bma+rouf\b", "maarouf", s)
    s = re.sub(r"\bmsik\b", "msick", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def norm_phone(p: str) -> str:
    if not p:
        return ""
    digits = re.sub(r"\D", "", p)
    if digits.startswith("212") and len(digits) >= 12:
        digits = digits[3:]
    elif digits.startswith("00212") and len(digits) >= 14:
        digits = digits[5:]
    if digits.startswith("0") and len(digits) == 10:
        digits = digits[1:]
    if len(digits) == 9 and digits[0] in ("5", "6", "7", "8"):
        return digits
    return ""


def format_phone(p: str) -> str:
    np = norm_phone(p)
    if not np:
        return ""
    return f"0{np[0]} {np[1:3]} {np[3:5]} {np[5:7]} {np[7:9]}"


def canonical_quartier(q: str, address: str = "", desc: str = "") -> str:
    # Prefer the specific quartier named in streetAddress over broad directory sectors
    for text in (address, q, desc):
        if not text:
            continue
        low = strip_accents(text).lower()
        for pat, canon in QUARTIER_PATTERNS:
            if re.search(pat, low, re.I):
                return canon
    if q:
        q_clean = re.sub(r"\s+", " ", q).strip(" /-–,")
        if q_clean.lower() not in ("casablanca", "maroc", "morocco", "ville", "grand casablanca"):
            return q_clean
    return ""


def valid_casa_coords(lat, lon) -> bool:
    if lat is None or lon is None:
        return False
    try:
        lat_f, lon_f = float(lat), float(lon)
    except (TypeError, ValueError):
        return False
    return CASA_LAT_MIN <= lat_f <= CASA_LAT_MAX and CASA_LON_MIN <= lon_f <= CASA_LON_MAX


def haversine_m(lat1, lon1, lat2, lon2) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def is_noise(name: str, desc: str = "") -> bool:
    txt = f"{name} {desc}".lower()
    if not name or len(name.strip()) < 2:
        return True
    # Drop pure generic unnamed placeholders
    low_name = strip_accents(name).lower().strip()
    if low_name in ("pharmacie", "pharmacy", "parapharmacie", "para pharmacie", "para & pharmacie", "pharmacie para", "صيدلية"):
        return True
    for pat in NOISE_EXACT_OR_PATTERNS:
        if re.search(pat, txt, re.I):
            # Keep if explicitly named Pharmacie X or Parapharmacie X
            if not re.match(r"^(pharmacie|parapharmacie)\s+\w+", low_name):
                return True
    return False


def infer_quartier_from_gps(lat, lon) -> str:
    if not valid_casa_coords(lat, lon):
        return ""
    lat_f, lon_f = float(lat), float(lon)
    best_q, best_d = "", 1e9
    for q_name, q_lat, q_lon in QUARTIER_CENTROIDS:
        d = haversine_m(lat_f, lon_f, q_lat, q_lon)
        if d < best_d:
            best_d = d
            best_q = q_name
    return best_q if best_d <= 4500 else ""


def clean_address(addr: str) -> str:
    if not addr:
        return ""
    # Strip leaked email / pure phone lines from directory blocks
    addr = re.sub(r"\S+@\S+\.\S+", "", addr)
    addr = re.sub(r"(?:\+212|00212|0[5678])[\d\s.\-]{8,15}", "", addr)
    addr = re.sub(r"\s+", " ", addr).strip(" ,;-|")
    return addr


def is_parapharmacy_record(rec: dict) -> bool:
    src = rec.get("source", "")
    if src in ("telecontact_parapharmacie", "marocannuaire_parapharmacie"):
        return True
    name = fix_name(rec.get("name", ""))
    low = strip_accents(name).lower()
    desc = strip_accents(rec.get("description", "")).lower()

    # In Morocco, "Pharmacie et Parapharmacie X" is a licensed officine (pharmacy)
    if re.match(r"^pharmacie\b", low) and "en ligne" not in low:
        return False

    if src == "annuaire_gratuit_sante_beaute":
        # Strict filter for Santé & Beauté directory so salons/spas never leak in
        return bool(
            re.search(r"parapharm|mapara|opti.?para|\bpara\s+(vitalia|sante|bio|shop|beaute|med|care|plus|pro)", low)
            or "parapharmacie" in desc
        )

    if rec.get("osm_shop") == "chemist" and not re.match(r"^pharmacie\b", low):
        return True

    if re.search(r"parapharm|parapharam|parahealth|paramedical|para[\s\-&]+(?:shop|store|bio|med|sante|beaute|plus|care|mall|city|club|net|life|skin|derm|pharma|vitalia)|^para\b|\bpara$|mapara|cot[eé]\s*para|dr\.?\s*para|nalicare", low):
        return True

    return False


def make_google_maps_url(name: str, address: str, quartier: str, lat, lon) -> str:
    if valid_casa_coords(lat, lon):
        return f"https://www.google.com/maps/search/?api=1&query={float(lat):.6f},{float(lon):.6f}"
    parts = [name]
    if address:
        parts.append(address)
    elif quartier:
        parts.append(quartier)
    parts.append("Casablanca, Morocco")
    return "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote_plus(", ".join(parts))


def shift_rank(shift: str) -> int:
    return {"24h/24": 1, "Nuit": 2, "Jour (9h-23h)": 3, "Garde": 4}.get(shift, 5)


def format_garde_shift(raw_shifts: set[str]) -> str:
    if "garde_24h" in raw_shifts or ("garde_jour" in raw_shifts and "garde_nuit" in raw_shifts):
        return "24h/24"
    if "garde_nuit" in raw_shifts:
        return "Nuit"
    if "garde_jour" in raw_shifts:
        return "Jour (9h-23h)"
    return "Garde"


def main():
    # ------------------------------------------------------------------
    # 1. Consolidate Live Pharmacies de Garde (2026-12-21) from 4 feeds
    # ------------------------------------------------------------------
    garde_raw = (
        load_raw("ag_garde.json")
        + load_raw("tc_garde.json")
        + load_raw("pg24_garde.json")
        + load_raw("pharmap_garde.json")
    )

    garde_clusters: list[dict] = []
    for r in garde_raw:
        name = fix_name(r.get("name", ""))
        if not name:
            continue
        nk = norm_name(name)
        ph = norm_phone(r.get("phone", ""))
        lat = r.get("lat") if valid_casa_coords(r.get("lat"), r.get("lon")) else None
        lon = r.get("lon") if valid_casa_coords(r.get("lat"), r.get("lon")) else None
        q = canonical_quartier(r.get("quartier", ""), r.get("address", ""))

        # Find matching garde cluster
        matched = None
        for c in garde_clusters:
            if ph and c["_phone"] and ph == c["_phone"]:
                matched = c
                break
            if nk == c["_nk"]:
                # Check compatible location if both have coords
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
                "address": r.get("address", "").strip(),
                "quartier": q,
                "phone": format_phone(r.get("phone", "")),
                "lat": lat,
                "lon": lon,
                "_shifts": set(),
                "_sources": set(),
                "status": r.get("status", ""),
                "url": r.get("url", ""),
            }
            garde_clusters.append(matched)
        else:
            # Prefer richer fields
            if len(r.get("address", "").strip()) > len(matched["address"]):
                matched["address"] = r.get("address", "").strip()
            if not matched["quartier"] and q:
                matched["quartier"] = q
            if not matched["phone"] and ph:
                matched["phone"] = format_phone(r.get("phone", ""))
                matched["_phone"] = ph
            if matched["lat"] is None and lat is not None:
                matched["lat"], matched["lon"] = lat, lon
            if not matched["status"] and r.get("status"):
                matched["status"] = r["status"]

        if r.get("garde_shift"):
            matched["_shifts"].add(r["garde_shift"])
        src_pretty = {
            "annuaire_gratuit_garde": "Annuaire-Gratuit",
            "telecontact_garde": "Telecontact",
            "pharmaciegarde24_garde": "PharmacieGarde24",
            "pharmap_garde": "Pharmap",
        }.get(r.get("source", ""), r.get("source", ""))
        matched["_sources"].add(src_pretty)

    print(f"[STEP 1] Consolidated live Pharmacies de Garde: {len(garde_clusters)}")

    # ------------------------------------------------------------------
    # 2. Load & Clean Regular Pharmacies + Parapharmacies
    # ------------------------------------------------------------------
    all_raw_entries = []

    # Annuaire-Gratuit pharmacies (2,692)
    for r in load_raw("ag_pharmacies_all.json"):
        name = fix_name(r.get("name", ""))
        if is_noise(name, r.get("description", "")):
            continue
        all_raw_entries.append({**r, "name": name})

    # Annuaire-Gratuit Santé & Beauté (ONLY strict parapharmacies!)
    sb_kept = 0
    for r in load_raw("ag_sante_beaute_all.json"):
        name = fix_name(r.get("name", ""))
        if is_noise(name, r.get("description", "")):
            continue
        if is_parapharmacy_record({**r, "name": name}):
            all_raw_entries.append({**r, "name": name})
            sb_kept += 1
    print(f"[STEP 2] Kept {sb_kept} strict parapharmacies from Annuaire-Gratuit Santé & Beauté")

    # Telecontact parapharmacies (98)
    for r in load_raw("tc_parapharmacies.json"):
        name = fix_name(r.get("name", ""))
        if is_noise(name):
            continue
        all_raw_entries.append({**r, "name": name})

    # MarocAnnuaire parapharmacies (5)
    for r in load_raw("marocannuaire_parapharmacies.json"):
        name = fix_name(r.get("name", ""))
        if is_noise(name):
            continue
        all_raw_entries.append({**r, "name": name})

    # PharmacieGarde24 full directory (857)
    for r in load_raw("pg24_all.json"):
        name = fix_name(r.get("name", ""))
        if is_noise(name):
            continue
        all_raw_entries.append({**r, "name": name})

    # OSM Overpass (560 geolocated POIs -> keep named POIs inside Casablanca bounds)
    osm_kept = 0
    for r in load_raw("osm_overpass.json"):
        name = fix_name(r.get("name", ""))
        if not name or is_noise(name):
            continue
        if not valid_casa_coords(r.get("lat"), r.get("lon")):
            continue
        all_raw_entries.append({**r, "name": name})
        osm_kept += 1
    print(f"[STEP 2] Kept {osm_kept} named, valid-GPS POIs from OSM Overpass")

    # ------------------------------------------------------------------
    # 3. Deterministic Deduplication per Class (Parapharmacy vs Pharmacy)
    # ------------------------------------------------------------------
    def merge_into_pool(pool: list[dict], rec: dict, is_para: bool):
        nk = norm_name(rec["name"], strip_para=is_para)
        if not nk:
            return
        ph = norm_phone(rec.get("phone", ""))
        q = canonical_quartier(rec.get("quartier", ""), rec.get("address", ""), rec.get("description", ""))
        lat = rec.get("lat") if valid_casa_coords(rec.get("lat"), rec.get("lon")) else None
        lon = rec.get("lon") if valid_casa_coords(rec.get("lat"), rec.get("lon")) else None
        addr = (rec.get("address") or "").strip()

        # Fast lookup indexes attached to pool object via external dicts
        return nk, ph, q, lat, lon, addr

    def deduplicate_records(records: list[dict], is_para: bool) -> list[dict]:
        merged: list[dict] = []
        by_nk: dict[str, list[int]] = defaultdict(list)
        by_phone: dict[str, list[int]] = defaultdict(list)

        for r in records:
            info = merge_into_pool(merged, r, is_para)
            if not info:
                continue
            nk, ph, q, lat, lon, addr = info

            match_idx = None
            # Rule 1: Same phone + compatible name
            if ph and ph in by_phone:
                for idx in by_phone[ph]:
                    cand = merged[idx]
                    sim = SequenceMatcher(None, nk, cand["_nk"]).ratio()
                    if nk == cand["_nk"] or sim >= 0.65:
                        match_idx = idx
                        break

            # Rule 2: Same normalized name
            if match_idx is None and nk in by_nk:
                for idx in by_nk[nk]:
                    cand = merged[idx]
                    # If both have coords and are > 300m apart, distinct branches!
                    if lat and cand["lat"] and haversine_m(lat, lon, cand["lat"], cand["lon"]) > 300:
                        continue
                    # Exact same normalized name + same quartier -> always merge unless GPS proves > 300m apart
                    if q and cand["quartier"] and q == cand["quartier"]:
                        match_idx = idx
                        break
                    # If incoming record has NO street address (e.g. PG24 index) and name already exists, merge into existing
                    if not addr and cand["address"]:
                        match_idx = idx
                        break
                    # If both have quartiers and they differ -> distinct pharmacies unless same phone!
                    if q and cand["quartier"] and q != cand["quartier"]:
                        if ph and cand["_phone"] and ph == cand["_phone"]:
                            match_idx = idx
                            break
                        continue
                    # One lacks quartier -> merge!
                    if not q or not cand["quartier"] or (lat and cand["lat"] and haversine_m(lat, lon, cand["lat"], cand["lon"]) <= 300):
                        match_idx = idx
                        break

            if match_idx is None:
                idx = len(merged)
                entry = {
                    "_nk": nk,
                    "_phone": ph,
                    "name": r["name"],
                    "name_ar": r.get("name_ar", ""),
                    "category": "parapharmacy" if is_para else "pharmacy",
                    "garde_shift": "",
                    "garde_date": "",
                    "garde_sources": "",
                    "quartier": q,
                    "address": addr,
                    "city": "Casablanca",
                    "phone": format_phone(r.get("phone", "")),
                    "lat": lat,
                    "lon": lon,
                    "opening_hours": r.get("opening_hours", ""),
                    "_sources": {r.get("source", "")},
                    "url": r.get("url", ""),
                }
                merged.append(entry)
                by_nk[nk].append(idx)
                if ph:
                    by_phone[ph].append(idx)
            else:
                cand = merged[match_idx]
                # Prefer clean Pharmacy/Parapharmacie title with longest street address
                if len(addr) > len(cand["address"]):
                    cand["address"] = addr
                if not cand["quartier"] and q:
                    cand["quartier"] = q
                if not cand["phone"] and ph:
                    cand["phone"] = format_phone(r.get("phone", ""))
                    cand["_phone"] = ph
                    by_phone[ph].append(match_idx)
                if cand["lat"] is None and lat is not None:
                    cand["lat"], cand["lon"] = lat, lon
                if not cand["name_ar"] and r.get("name_ar"):
                    cand["name_ar"] = r["name_ar"]
                if not cand["opening_hours"] and r.get("opening_hours"):
                    cand["opening_hours"] = r["opening_hours"]
                cand["_sources"].add(r.get("source", ""))

        return merged

    para_raw = [r for r in all_raw_entries if is_parapharmacy_record(r)]
    pharma_raw = [r for r in all_raw_entries if not is_parapharmacy_record(r)]

    # Order sources so richest directory (AG, TC) seeds clean names first, then PG24 & OSM enrich GPS/new POIs
    src_priority = {
        "annuaire_gratuit_pharmacies": 1,
        "telecontact_parapharmacie": 1,
        "annuaire_gratuit_sante_beaute": 2,
        "marocannuaire_parapharmacie": 3,
        "osm_overpass": 4,
        "pharmaciegarde24_all": 5,
    }
    para_raw.sort(key=lambda x: src_priority.get(x.get("source", ""), 9))
    pharma_raw.sort(key=lambda x: src_priority.get(x.get("source", ""), 9))

    parapharmacies = deduplicate_records(para_raw, is_para=True)
    pharmacies = deduplicate_records(pharma_raw, is_para=False)
    print(f"[STEP 3] Deduplicated: pharmacies={len(pharmacies)}, parapharmacies={len(parapharmacies)}")

    # ------------------------------------------------------------------
    # 4. Upgrade Matching Pharmacies -> pharmacy_de_garde (or insert new)
    # ------------------------------------------------------------------
    pharma_by_phone = defaultdict(list)
    pharma_by_nk = defaultdict(list)
    for idx, p in enumerate(pharmacies):
        if p["_phone"]:
            pharma_by_phone[p["_phone"]].append(idx)
        pharma_by_nk[p["_nk"]].append(idx)

    upgraded_indices = set()
    garde_records = []

    for g in garde_clusters:
        nk = g["_nk"]
        ph = g["_phone"]
        q = g["quartier"]
        match_idx = None

        if ph and ph in pharma_by_phone:
            for idx in pharma_by_phone[ph]:
                if idx not in upgraded_indices:
                    match_idx = idx
                    break
        if match_idx is None and nk in pharma_by_nk:
            cands = [i for i in pharma_by_nk[nk] if i not in upgraded_indices]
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
            base = dict(pharmacies[match_idx])
            # Enrich with authoritative live garde info
            base["category"] = "pharmacy_de_garde"
            base["garde_shift"] = shift_str
            base["garde_date"] = GARDE_DATE
            base["garde_sources"] = sources_str
            if g["lat"] is not None:
                base["lat"], base["lon"] = g["lat"], g["lon"]
            if len(g["address"]) > len(base["address"]):
                base["address"] = g["address"]
            refined_q = canonical_quartier(g["quartier"] or base["quartier"], base["address"])
            if refined_q:
                base["quartier"] = refined_q
            if not base["phone"] and g["phone"]:
                base["phone"] = g["phone"]
            base["_sources"] = set(base["_sources"]) | g["_sources"]
            garde_records.append(base)
        else:
            garde_records.append({
                "_nk": nk,
                "_phone": ph,
                "name": g["name"],
                "name_ar": "",
                "category": "pharmacy_de_garde",
                "garde_shift": shift_str,
                "garde_date": GARDE_DATE,
                "garde_sources": sources_str,
                "quartier": g["quartier"],
                "address": g["address"],
                "city": "Casablanca",
                "phone": g["phone"],
                "lat": g["lat"],
                "lon": g["lon"],
                "opening_hours": g.get("status", ""),
                "_sources": set(g["_sources"]),
                "url": g.get("url", ""),
            })

    regular_pharmacies = [p for idx, p in enumerate(pharmacies) if idx not in upgraded_indices]
    print(
        f"[STEP 4] Matched {len(upgraded_indices)}/{len(garde_clusters)} garde entries into main directory "
        f"-> garde={len(garde_records)}, regular_pharmacy={len(regular_pharmacies)}, parapharmacy={len(parapharmacies)}"
    )

    # ------------------------------------------------------------------
    # 5. Finalize Records, Location Links, IDs, Sorting & Verification
    # ------------------------------------------------------------------
    garde_records.sort(key=lambda x: (shift_rank(x["garde_shift"]), x["quartier"] or "ZZZ", x["name"].lower()))
    parapharmacies.sort(key=lambda x: (x["quartier"] or "ZZZ", x["name"].lower()))
    regular_pharmacies.sort(key=lambda x: (x["quartier"] or "ZZZ", x["name"].lower()))

    combined = garde_records + parapharmacies + regular_pharmacies

    final_records = []
    for r in combined:
        lat = round(float(r["lat"]), 6) if valid_casa_coords(r.get("lat"), r.get("lon")) else None
        lon = round(float(r["lon"]), 6) if valid_casa_coords(r.get("lat"), r.get("lon")) else None
        raw_addr = clean_address(r["address"])
        quartier = r["quartier"] or canonical_quartier("", raw_addr, "")
        if not quartier and lat is not None and lon is not None:
            quartier = infer_quartier_from_gps(lat, lon)
        quartier = quartier or "Casablanca"
        if raw_addr:
            address = raw_addr
        elif lat is not None and lon is not None:
            address = f"Quartier {quartier}, Casablanca (GPS: {lat:.5f}, {lon:.5f})"
        elif quartier != "Casablanca":
            address = f"Quartier {quartier}, Casablanca"
        else:
            address = "Casablanca"
        gmaps = make_google_maps_url(r["name"], raw_addr, quartier, lat, lon)
        clean_sources = sorted(
            {
                {
                    "annuaire_gratuit_pharmacies": "Annuaire-Gratuit",
                    "annuaire_gratuit_sante_beaute": "Annuaire-Gratuit",
                    "telecontact_parapharmacie": "Telecontact",
                    "marocannuaire_parapharmacie": "MarocAnnuaire",
                    "pharmaciegarde24_all": "PharmacieGarde24",
                    "osm_overpass": "OpenStreetMap",
                }.get(s, s)
                for s in r.get("_sources", set())
                if s
            }
        )
        final_records.append({
            "id": "",
            "name": r["name"],
            "name_ar": r.get("name_ar", ""),
            "category": r["category"],
            "garde_shift": r["garde_shift"],
            "garde_date": r["garde_date"],
            "garde_sources": r["garde_sources"],
            "quartier": quartier,
            "address": address,
            "city": "Casablanca",
            "phone": r["phone"],
            "lat": lat,
            "lon": lon,
            "has_exact_gps": lat is not None and lon is not None,
            "google_maps_url": gmaps,
            "sources": ", ".join(clean_sources),
            "source_url": r.get("url", ""),
        })

    cat_order = {"pharmacy_de_garde": 0, "parapharmacy": 1, "pharmacy": 2}
    final_records.sort(
        key=lambda x: (
            cat_order[x["category"]],
            shift_rank(x["garde_shift"]) if x["category"] == "pharmacy_de_garde" else 0,
            "ZZZ" if x["quartier"] == "Casablanca" else x["quartier"].lower(),
            x["name"].lower(),
        )
    )
    for i, rec in enumerate(final_records, 1):
        rec["id"] = f"CASA-{i:04d}"

    # ------------------------------------------------------------------
    # 6. Automated Zero-Trust Verification Gates
    # ------------------------------------------------------------------
    valid_cats = {"pharmacy", "pharmacy_de_garde", "parapharmacy"}
    ids = [r["id"] for r in final_records]
    assert len(ids) == len(set(ids)), "Duplicate IDs detected!"
    assert all(r["name"] for r in final_records), "Empty name detected!"
    assert all(r["category"] in valid_cats for r in final_records), "Invalid category detected!"
    assert all(r["google_maps_url"].startswith("https://www.google.com/maps/") for r in final_records), "Missing Maps URL!"
    assert all(
        (not r["has_exact_gps"]) or (CASA_LAT_MIN <= r["lat"] <= CASA_LAT_MAX and CASA_LON_MIN <= r["lon"] <= CASA_LON_MAX)
        for r in final_records
    ), "Out-of-bounds GPS coordinate detected!"

    cat_counts = Counter(r["category"] for r in final_records)
    garde_shifts = Counter(r["garde_shift"] for r in final_records if r["category"] == "pharmacy_de_garde")
    gps_counts = Counter(r["category"] for r in final_records if r["has_exact_gps"])
    quartier_top = Counter(r["quartier"] for r in final_records).most_common(20)
    phone_coverage = sum(1 for r in final_records if r["phone"])
    addr_coverage = sum(1 for r in final_records if r["address"] and r["address"] != "Casablanca")

    summary = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "garde_date": GARDE_DATE,
        "city": "Casablanca, Morocco",
        "total_records": len(final_records),
        "by_category": dict(cat_counts),
        "garde_shifts_today": dict(garde_shifts),
        "with_exact_gps": {
            "total": sum(gps_counts.values()),
            "by_category": dict(gps_counts),
        },
        "with_phone": phone_coverage,
        "with_street_or_quartier_address": addr_coverage,
        "with_google_maps_url": len(final_records),
        "top_20_quartiers": [{"quartier": q, "count": c} for q, c in quartier_top],
        "sources_used": [
            "Annuaire-Gratuit.ma (Casablanca Pharmacies, Garde Jour/Nuit/24h, Santé & Beauté)",
            "Telecontact.ma (Casablanca Pharmacies de Garde & Parapharmacies)",
            "PharmacieGarde24.ma (Casablanca Garde Semaine du 2026-12-21 & Annuaire)",
            "Pharmap.ma (Casablanca Garde Jour/Nuit/24h)",
            "OpenStreetMap Overpass API (Casablanca Geolocated POIs)",
            "MarocAnnuaire.org (Casablanca Parapharmacies)",
        ],
    }

    # ------------------------------------------------------------------
    # 7. Export CSVs + JSON + Verification Report
    # ------------------------------------------------------------------
    csv_fields = [
        "id", "name", "name_ar", "category", "garde_shift", "garde_date",
        "garde_sources", "quartier", "address", "city", "phone",
        "lat", "lon", "google_maps_url", "sources", "source_url",
    ]

    def write_csv(filename: str, rows: list[dict]):
        path = os.path.join(OUT_DIR, filename)
        with open(path, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=csv_fields, extrasaction="ignore")
            w.writeheader()
            w.writerows(rows)

    write_csv("casablanca_pharmacies_all.csv", final_records)
    write_csv("casablanca_pharmacies_de_garde_today.csv", [r for r in final_records if r["category"] == "pharmacy_de_garde"])
    write_csv("casablanca_parapharmacies.csv", [r for r in final_records if r["category"] == "parapharmacy"])
    write_csv("casablanca_pharmacies.csv", [r for r in final_records if r["category"] == "pharmacy"])

    with open(os.path.join(OUT_DIR, "casablanca_pharmacies_all.json"), "w", encoding="utf-8") as f:
        json.dump({"metadata": summary, "records": final_records}, f, ensure_ascii=False, indent=2)

    with open(os.path.join(OUT_DIR, "verify_report.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)

    print("\n=== VERIFICATION SUMMARY ===")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
