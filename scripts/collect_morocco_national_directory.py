#!/usr/bin/env python3
"""
Mission #3 National Collector for Pharmacie24.ma:
1. Collects verified neighborhood (quartier) pharmacy directories for Morocco's
   Top 6 expansion cities (Rabat, Marrakech, Tanger, Fès, Agadir, Salé) from
   Annuaire-Gratuit with polite concurrency.
2. Collects & deduplicates National Parapharmacies across all 15 non-Casablanca
   cities from Annuaire-Gratuit, MarocAnnuaire, and OpenStreetMap (shop=chemist).
3. Cleans mojibake in existing public/data/morocco_cities_garde.json (e.g. Mekn?s).

Outputs:
  - public/data/morocco_national_quartiers.json
  - public/data/morocco_parapharmacies.json
"""
import concurrent.futures
import html as html_mod
import json
import math
import os
import re
import ssl
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from difflib import SequenceMatcher

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUARTIERS_OUT = os.path.join(ROOT, "public", "data", "morocco_national_quartiers.json")
PARAS_OUT = os.path.join(ROOT, "public", "data", "morocco_parapharmacies.json")
GARDE_PATH = os.path.join(ROOT, "public", "data", "morocco_cities_garde.json")

CTX = ssl.create_default_context()
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "fr-MA,fr;q=0.9,en;q=0.8",
}

ALL_15_CITIES = [
    {"slug": "rabat", "name_fr": "Rabat", "name_ar": "الرباط", "center": [34.0209, -6.8416], "expand_quartiers": True, "pharma_pages": 15, "sante_pages": 6},
    {"slug": "marrakech", "name_fr": "Marrakech", "name_ar": "مراكش", "center": [31.6295, -7.9811], "expand_quartiers": True, "pharma_pages": 12, "sante_pages": 6},
    {"slug": "tanger", "name_fr": "Tanger", "name_ar": "طنجة", "center": [35.7595, -5.8340], "expand_quartiers": True, "pharma_pages": 20, "sante_pages": 5},
    {"slug": "fes", "name_fr": "Fès", "name_ar": "فاس", "center": [34.0181, -5.0078], "expand_quartiers": True, "pharma_pages": 15, "sante_pages": 5},
    {"slug": "agadir", "name_fr": "Agadir", "name_ar": "أكادير", "center": [30.4278, -9.5981], "expand_quartiers": True, "pharma_pages": 15, "sante_pages": 5},
    {"slug": "sale", "name_fr": "Salé", "name_ar": "سلا", "center": [34.0531, -6.7985], "expand_quartiers": True, "pharma_pages": 12, "sante_pages": 4},
    {"slug": "meknes", "name_fr": "Meknès", "name_ar": "مكناس", "center": [33.8935, -5.5473], "expand_quartiers": True, "pharma_pages": 10, "sante_pages": 3},
    {"slug": "oujda", "name_fr": "Oujda", "name_ar": "وجدة", "center": [34.6814, -1.9086], "expand_quartiers": True, "pharma_pages": 10, "sante_pages": 3},
    {"slug": "kenitra", "name_fr": "Kénitra", "name_ar": "القنيطرة", "center": [34.2610, -6.5802], "expand_quartiers": True, "pharma_pages": 10, "sante_pages": 3},
    {"slug": "tetouan", "name_fr": "Tétouan", "name_ar": "تطوان", "center": [35.5889, -5.3626], "expand_quartiers": True, "pharma_pages": 10, "sante_pages": 2},
    {"slug": "mohammedia", "name_fr": "Mohammedia", "name_ar": "المحمدية", "center": [33.6866, -7.3830], "expand_quartiers": True, "pharma_pages": 10, "sante_pages": 3},
    {"slug": "el-jadida", "name_fr": "El Jadida", "name_ar": "الجديدة", "center": [33.2316, -8.5007], "expand_quartiers": True, "pharma_pages": 8, "sante_pages": 2},
    {"slug": "beni-mellal", "name_fr": "Beni Mellal", "name_ar": "بني ملال", "center": [32.3373, -6.3498], "expand_quartiers": True, "pharma_pages": 8, "sante_pages": 2},
    {"slug": "safi", "name_fr": "Safi", "name_ar": "آسفي", "center": [32.2994, -9.2372], "expand_quartiers": True, "pharma_pages": 8, "sante_pages": 2},
    {"slug": "nador", "name_fr": "Nador", "name_ar": "الناظور", "center": [35.1681, -2.9335], "expand_quartiers": True, "pharma_pages": 8, "sante_pages": 2},
]

CITY_BY_SLUG = {c["slug"]: c for c in ALL_15_CITIES}

# Verified Arabic translations for major Moroccan urban neighborhoods
QUARTIER_AR_MAP = {
    # Rabat
    "Agdal": "أكدال",
    "Hay Riad": "حي الرياض",
    "Hassan": "حسان",
    "Souissi": "السويسي",
    "Océan": "المحيط",
    "L'Océan": "المحيط",
    "Akkari": "العكاري",
    "Yacoub El Mansour": "يعقوب المنصور",
    "Takaddoum": "التقدم",
    "Youssoufia": "اليوسفية",
    "Aviation": "الطيران",
    "Diour Jamaa": "ديور الجامع",
    "Médina": "المدينة القديمة",
    "Centre-Ville": "وسط المدينة",
    "Hay El Fath": "حي الفتح",
    "Hay Nahda": "حي النهضة",
    "Les Orangers": "البرتقال",
    "Kebibat": "الكبيبات",
    "Kamra": "القمرة",
    "CYM": "يعقوب المنصور",
    "Hay El Menzeh": "حي المنزه",
    "Mabella": "مابيلا",
    "Guich Oudaya": "كيش الأوداية",
    # Marrakech
    "Guéliz": "جيليز",
    "Hivernage": "هيفرناج",
    "Daoudiate": "الداوديات",
    "M'Hamid": "المحاميد",
    "Massira": "المسيرة",
    "Massira 1": "المسيرة 1",
    "Massira 2": "المسيرة 2",
    "Massira 3": "المسيرة 3",
    "Semlalia": "السملالية",
    "Amerchich": "أمرشيش",
    "Hay Hassani": "الحي الحسني",
    "Targa": "تاركة",
    "Sidi Ghanem": "سيدي غانم",
    "Aïn Itti": "عين إيطي",
    "Palmeraie": "النخيل",
    "Sidi Youssef Ben Ali": "سيدي يوسف بن علي",
    "Izdihar": "الازدهار",
    "Hay Al Izdihar": "حي الازدهار",
    "Azli": "أزلي",
    "Issil": "إيسيل",
    "Sidi Abbad": "سيدي عباد",
    "Majorelle": "ماجوريل",
    "Bab Doukkala": "باب دكالة",
    "M'hamid": "المحاميد",
    # Tanger
    "Malabata": "مالاباطا",
    "Iberia": "إيبيريا",
    "Marshan": "مرشان",
    "Branes": "البرانس",
    "Mghogha": "مغوغة",
    "Bni Makada": "بني مكادة",
    "Beni Makada": "بني مكادة",
    "Boukhalef": "بوخالف",
    "Californie": "كاليفورنيا",
    "Dradeb": "درادب",
    "Mesnana": "مسنانة",
    "Val Fleuri": "فال فلوري",
    "Tanja Balia": "طنجة البالية",
    "Castilla": "كاستيلا",
    "Souani": "السواني",
    "Aouama": "العوامة",
    "Jirari": "الجيراري",
    "M'Sallah": "المصلى",
    "Casabarata": "كاساباراطا",
    "Sidi Driss": "سيدي إدريس",
    "Moujahidine": "المجاهدين",
    "Rmilat": "الرميلات",
    "Gzenaya": "كزناية",
    "Sania": "السانية",
    # Fès
    "Ville Nouvelle": "المدينة الجديدة",
    "Narjiss": "النرجس",
    "Saïss": "سايس",
    "Zouagha": "زواغة",
    "Aïn Chkef": "عين الشقف",
    "Les Mérinides": "المرينيين",
    "Route d'Imouzzer": "طريق إيموزار",
    "Route Imouzzer": "طريق إيموزار",
    "Route de Sefrou": "طريق صفرو",
    "Mont Fleuri": "مون فلوري",
    "Bensouda": "بنسودة",
    "Oued Fès": "واد فاس",
    "Atlas": "الأطلس",
    "Hay Al Adarissa": "حي الأدارسة",
    "Jnan El Ward": "جنان الورد",
    "Dokkarat": "الدكارات",
    "Sidi Brahim": "سيدي إبراهيم",
    "Hay Tarik": "حي طارق",
    "Aïn Kadous": "عين قادوس",
    "Champs de Course": "شان دو كورس",
    # Agadir
    "Talborjt": "تالبرجت",
    "Founty": "فونتي",
    "Sonaba": "سونابا",
    "Hay Mohammadi": "الحي المحمدي",
    "Hay Salam": "حي السلام",
    "Dakhla": "الداخلة",
    "Bensergao": "بن سركاو",
    "Al Houda": "الهدى",
    "Tikiouine": "تيكيوين",
    "Charaf": "شرف",
    "Anza": "أنزا",
    "Amsernat": "أمسرنات",
    "Les Amicales": "الوداديات",
    "Cité Suisse": "الحي السويسري",
    "Tilila": "تليلا",
    "Jet Sakane": "جيت سكن",
    "Riad Salam": "رياض السلام",
    "Illigh": "إيليغ",
    "Nahda": "النهضة",
    "Boutchakat": "بوتشاكات",
    "Al Qods": "القدس",
    "Al Wifaq": "الوفاق",
    # Salé
    "Bettana": "بطانة",
    "Tabriquet": "تابريكت",
    "Hay Rahma": "حي الرحمة",
    "Sala Al Jadida": "سلا الجديدة",
    "Saïd Hajji": "سعيد حجي",
    "Sidi Moussa": "سيدي موسى",
    "Hay Karima": "حي كريمة",
    "Hay Inbiat": "حي الانبعاث",
    "Hay Chmaâou": "حي شماعو",
    "Kariat Oulad Moussa": "قرية أولاد موسى",
    "Laayayda": "العيايدة",
    "Bab Lamrissa": "باب المريسة",
    "Moulay Ismail": "مولاي إسماعيل",
    # Tanger extra
    "Aouama": "العوامة",
    "Charf": "الشرف",
    "Marchane": "مرشان",
    "Ziaten": "زياتن",
    "Beni Touzine": "بني توزين",
    "Bir Chifa": "بئر الشفاء",
    "Ghandouri": "الغندوري",
    "M'nar": "المنار",
    "Mojamaa El Hassani": "المجمع الحسني",
    "Plaza Toro": "بلازا طورو",
    # Meknès
    "Hamria": "حمرية",
    "Marjane": "مرجان",
    "Ouislane": "ويسلان",
    "Zitoune": "الزيتون",
    "Sidi Baba": "سيدي بابا",
    "Belle Vue": "بيل فو",
    "Bassatine": "البساتين",
    "Sidi Bouzekri": "سيدي بوزكري",
    "Sbata": "سباتة",
    "Al Mansour": "المنصور",
    "Plaisance": "بليزانس",
    "Toulal": "تولال",
    "Borj Moulay Omar": "برج مولاي عمر",
    "Riad Toulal": "رياض تولال",
    "El Hedim": "الهديم",
    "Beni M'Hamed": "بني محمد",
    # Oujda
    "Lazaret": "لازاري",
    "Al Qods": "القدس",
    "Hay Al Qods": "حي القدس",
    "Sidi Yahya": "سيدي يحيى",
    "Sidi Maâfa": "سيدي معافة",
    "Angad": "أنجاد",
    "El Fath": "الفتح",
    "Hay El Fath": "حي الفتح",
    "Hay Al Irfane": "حي العرفان",
    "Village Touba": "قرية طوبة",
    "Boudir": "بودير",
    "Hay El Amal": "حي الأمل",
    "Bouknadel": "بوكنادل",
    "Oued Nachef": "واد الناشف",
    # Kénitra
    "Bir Rami": "بئر الرامي",
    "Mimosa": "ميموزا",
    "Maâmora": "المعمورة",
    "Saknia": "الساكنية",
    "Ouled Oujih": "أولاد أوجيه",
    "La Ville Haute": "المدينة العليا",
    "Ville Haute": "المدينة العليا",
    "Val Fleuri": "فال فلوري",
    "Mehdia": "المهدية",
    "Pam": "بام",
    "Haddada": "حدادة",
    "Khabbazat": "الخبازات",
    "Diour Sniak": "ديور السنيك",
    # Tétouan
    "Touilaa": "طويلعة",
    "Sania de Ramel": "سانية الرمل",
    "Saniat Rmel": "سانية الرمل",
    "Martil": "مرتيل",
    "M'diq": "المضيق",
    "Coelma": "كويلما",
    "Bouanan": "بوعنان",
    "Ensanche": "الإنسانشي",
    "Mhannech": "المحنش",
    "Dersa": "درسة",
    "Tamsna": "تامسنا",
    "Bario": "باريو",
    "Safir": "السفير",
    # Mohammedia
    "Alia": "العالية",
    "El Alia": "العالية",
    "Monica": "مونيكا",
    "La Siesta": "لا سييستا",
    "Kasbah": "القصبة",
    "Parc": "البارك",
    "El Houria": "الحرية",
    "Hay El Houria": "حي الحرية",
    "Rachidia": "الرشيدية",
    "Hassania": "الحسنية",
    "Yasmina": "ياسمينة",
    "Riad": "رياض",
    "Beni Yakhlef": "بني يخلف",
    # El Jadida
    "Sidi Bouzid": "سيدي بوزيد",
    "Plateau": "البلاتو",
    "Saâda": "السعادة",
    "Hay Essalam": "حي السلام",
    "Al Matar": "المطار",
    "Hay Al Matar": "حي المطار",
    "Kouddia": "الكدية",
    "Laâyoune": "العيون",
    "Najd": "نجد",
    "Nassim": "النسيم",
    "Cité Portugaise": "الحي البرتغالي",
    "Lalla Zahra": "لالة زهرة",
    # Beni Mellal
    "Ouled Hamdane": "أولاد حمدان",
    "Aïn Asserdoun": "عين أسردون",
    "Riad Salam": "رياض السلام",
    "Charaf": "شرف",
    "Taqaddoum": "التقدم",
    "Mghila": "مغيلة",
    "Hay El Atlas": "حي الأطلس",
    "Hay El Massira": "حي المسيرة",
    "Somaa": "الصومعة",
    "Sidi Aïssa": "سيدي عيسى",
    # Safi
    "Sidi Bouzid": "سيدي بوزيد",
    "Biada": "بياضة",
    "Kaouki": "كاوكي",
    "Plateau": "البلاتو",
    "Sidi Ouassel": "سيدي واصل",
    "Lalla Hnia Hamria": "لالة هنية حمرية",
    "Miftah El Kheir": "مفتاح الخير",
    "Azib Derai": "عزيب الدرعي",
    "Jrifat": "الجريفات",
    "Korsa": "كورسة",
    # Nador
    "Al Aaroui": "العروي",
    "Beni Ansar": "بني أنصار",
    "Selouane": "سلوان",
    "Laâri Cheikh": "لعري الشيخ",
    "Ouled Mimoun": "أولاد ميمون",
    "Hay El Matar": "حي المطار",
    "Tirakaa": "تيرقاع",
    "Pablos": "بابلو",
    "Bouyzazaren": "بويزارزارن",
    # Exact AG quartier spellings verified from live scrape
    "Salam": "حي السلام",
    "Hay Chmaou": "حي شماعو",
    "Wislane": "ويسلان",
    "Sidi Saïd": "سيدي سعيد",
    "Touabel": "طوابل",
    "M'Hannech": "المحنش",
    "Mouilha": "المويلحة",
    "Marchan": "مرشان",
    "Al Andalous": "الأندلس",
}

PARA_RE = re.compile(
    r"\b(parapharmacie|para[\s-]?pharma|para[\s-]?sant[eé]|dermo[\s-]?cosm[eé]tique|mapara|parastore|parashop|parachezvous|parafendri|univers\s*para|expresspara|para\s+[a-z]{3,})\b",
    re.I,
)
PHARMA_EXCLUDE_RE = re.compile(r"^(pharmacie\b|ph\.\s|officine\b)", re.I)


def clean_text(s: str) -> str:
    if not s:
        return ""
    s = re.sub(r"<[^>]+>", " ", s)
    s = html_mod.unescape(s).replace("\xa0", " ")
    s = re.sub(r"\b([ldLD])\s*039\s*", r"\1'", s)
    s = re.sub(r"\s*039\s*", "'", s)
    for bad, good in (
        ("caf?", "café"),
        ("Mekn?s", "Meknès"),
        ("F?s", "Fès"),
        ("K?nitra", "Kénitra"),
        ("T?touan", "Tétouan"),
        ("Sal?", "Salé"),
        ("A?n ", "Aïn "),
        ("Sa?d", "Saïd"),
        ("Ma?rif", "Maârif"),
    ):
        s = s.replace(bad, good)
    return re.sub(r"\s+", " ", s).strip()


def norm_key(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii").lower()
    s = re.sub(r"\b(pharmacie|parapharmacie|para|pharma|ph|de|du|des|la|le|les|al|el|l|d)\b", " ", s)
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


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


def haversine_km(lat1, lon1, lat2, lon2) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def fetch_url(url: str, data: bytes | None = None, timeout: int = 12, retries: int = 2) -> str:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, data=data, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
                return r.read().decode("utf-8", errors="ignore")
        except Exception:
            if attempt + 1 == retries:
                return ""
            time.sleep(0.4 * (attempt + 1))
    return ""


def parse_ag_cards(page_html: str, city_name: str, source_tag: str) -> list[dict]:
    records = []
    for art in re.findall(r"<article[^>]*ag_listing_card[^>]*>.*?</article>", page_html, re.S):
        name_m = re.search(r'<h3[^>]*itemprop=["\']name["\'][^>]*>(.*?)</h3>', art, re.S)
        url_m = re.search(r'<meta[^>]*itemprop=["\']url["\'][^>]*content=["\']([^"\']+)["\']', art)
        if not url_m:
            url_m = re.search(r'<h3[^>]*>.*?href=["\']([^"\']+)["\']', art, re.S)
        street_m = re.search(r'<span[^>]*itemprop=["\']streetAddress["\'][^>]*>(.*?)</span>', art, re.S)
        quartier_m = re.search(r'<span[^>]*class=["\'][^"\']*ag_listing_quarter[^"\']*["\'][^>]*>(.*?)</span>', art, re.S)
        phone_m = re.search(r'itemprop=["\']telephone["\'][^>]*>(.*?)</a>', art, re.S)
        if not phone_m:
            phone_m = re.search(r'href=["\']tel:([^"\']+)["\']', art)
        desc_m = re.search(r'itemprop=["\']description["\'][^>]*>(.*?)</p>', art, re.S)
        name = clean_text(name_m.group(1)) if name_m else ""
        if not name or name.lower() in ("pharmacie", "parapharmacie"):
            continue
        rel_url = url_m.group(1) if url_m else ""
        full_url = ("https://www.annuaire-gratuit.ma" + rel_url) if rel_url.startswith("/") else rel_url
        records.append({
            "source": source_tag,
            "name": name,
            "address": clean_text(street_m.group(1)) if street_m else "",
            "quartier": clean_text(quartier_m.group(1)) if quartier_m else "",
            "phone": fmt_phone(clean_text(phone_m.group(1)) if phone_m else ""),
            "description": clean_text(desc_m.group(1)) if desc_m else "",
            "lat": None,
            "lon": None,
            "url": full_url,
            "city": city_name,
        })
    return records


def is_parapharmacy(rec: dict) -> bool:
    name = rec.get("name", "")
    desc = rec.get("description", "")
    src = rec.get("source", "")
    if src in ("marocannuaire_parapharmacie", "osm_chemist"):
        return not PHARMA_EXCLUDE_RE.search(name)
    if PARA_RE.search(name):
        return True
    if src == "ag_sante_beaute" and re.search(r"parapharm", f"{name} {desc}", re.I):
        return True
    return False


def collect_ag_city(city: dict) -> tuple[str, list[dict], list[dict]]:
    slug = city["slug"]
    city_name = city["name_fr"]
    pharmas = []
    paras = []

    # 1. /pharmacies/_<slug>
    for pg in range(1, city["pharma_pages"] + 1):
        url = f"https://www.annuaire-gratuit.ma/pharmacies/_{slug}" if pg == 1 else f"https://www.annuaire-gratuit.ma/pharmacies/_{slug}-pg{pg}"
        html_txt = fetch_url(url, timeout=10, retries=2)
        if not html_txt:
            break
        cards = parse_ag_cards(html_txt, city_name, "ag_pharmacies")
        if not cards:
            break
        for c in cards:
            if is_parapharmacy(c):
                paras.append(c)
            else:
                pharmas.append(c)
        if f"-pg{pg + 1}" not in html_txt:
            break
        time.sleep(0.12)

    # 2. /sante-et-beaute/_<slug> (harvest parapharmacies only)
    for pg in range(1, city["sante_pages"] + 1):
        url = f"https://www.annuaire-gratuit.ma/sante-et-beaute/_{slug}" if pg == 1 else f"https://www.annuaire-gratuit.ma/sante-et-beaute/_{slug}-pg{pg}"
        html_txt = fetch_url(url, timeout=10, retries=2)
        if not html_txt:
            break
        cards = parse_ag_cards(html_txt, city_name, "ag_sante_beaute")
        if not cards:
            break
        for c in cards:
            if is_parapharmacy(c):
                paras.append(c)
        if f"-pg{pg + 1}" not in html_txt:
            break
        time.sleep(0.12)

    return slug, pharmas, paras


def collect_marocannuaire_national_paras() -> list[dict]:
    out = []
    seen = set()
    ville_to_slug = {
        "RABAT": "rabat", "RABAT SALE": "rabat", "SALE": "sale", "SALÉ": "sale",
        "MARRAKECH": "marrakech", "TANGER": "tanger", "FES": "fes", "FÈS": "fes",
        "AGADIR": "agadir", "MEKNES": "meknes", "MEKNÈS": "meknes", "OUJDA": "oujda",
        "KENITRA": "kenitra", "KÉNITRA": "kenitra", "TETOUAN": "tetouan", "TÉTOUAN": "tetouan",
        "MOHAMMEDIA": "mohammedia", "EL JADIDA": "el-jadida", "BENI MELLAL": "beni-mellal",
        "SAFI": "safi", "NADOR": "nador",
    }
    for pg in range(1, 6):
        url = (
            "https://www.marocannuaire.org/Annuaire/Activite.php?activite=Parapharmacie"
            if pg == 1
            else f"https://www.marocannuaire.org/Annuaire/Activite.php?activite=Parapharmacie&page={pg}"
        )
        text = fetch_url(url, timeout=12, retries=2)
        if not text:
            break
        blocks = re.split(r'(?=<div[^>]*class=["\'][^"\']*post-category-leading)', text)
        new_in_pg = 0
        for b in blocks[1:]:
            link_m = re.search(r'href=["\'](Details_infos\.php\?[^"\']+)["\']', b)
            if not link_m:
                continue
            href = html_mod.unescape(link_m.group(1))
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
            rid = qs.get("id", [href])[0]
            if rid in seen:
                continue
            seen.add(rid)
            new_in_pg += 1
            ville = clean_text(qs.get("ville", [""])[0]).upper()
            if "CASABLANCA" in ville:
                continue
            city_slug = ville_to_slug.get(ville)
            if not city_slug:
                for k, v in ville_to_slug.items():
                    if k in ville:
                        city_slug = v
                        break
            if not city_slug:
                continue
            name = clean_text(qs.get("e", [""])[0])
            if not name:
                continue
            addr_m = re.search(r'(?:Adresse|fa-map-marker|lnr-map-marker)[^<]*</[^>]+>\s*([^<]{5,180})', b, re.I)
            phone_m = re.search(r'(?:\+212|0[5678])[\d\s.\-]{8,14}', b)
            out.append({
                "source": "marocannuaire_parapharmacie",
                "city_slug": city_slug,
                "city": CITY_BY_SLUG[city_slug]["name_fr"],
                "name": name,
                "address": clean_text(addr_m.group(1)) if addr_m else CITY_BY_SLUG[city_slug]["name_fr"],
                "quartier": "",
                "phone": fmt_phone(phone_m.group(0)) if phone_m else "",
                "lat": None,
                "lon": None,
                "url": "https://www.marocannuaire.org/Annuaire/" + href,
            })
        if new_in_pg == 0:
            break
    print(f"[marocannuaire_national_paras] collected={len(out)}")
    return out


def collect_osm_national_chemists() -> list[dict]:
    q = '[out:json][timeout:8];(node["shop"="chemist"](29.5,-10.5,36.0,-1.5);way["shop"="chemist"](29.5,-10.5,36.0,-1.5););out center tags;'
    body = fetch_url(
        "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
        data=urllib.parse.urlencode({"data": q}).encode("utf-8"),
        timeout=8,
        retries=1,
    )
    if not body or not body.lstrip().startswith("{"):
        print("[osm_national_chemists] skipped (mirror timeout)")
        return []
    try:
        els = json.loads(body).get("elements", [])
    except Exception:
        print("[osm_national_chemists] skipped (invalid json)")
        return []
    casa_center = (33.5731, -7.5898)
    out = []
    for e in els:
        t = e.get("tags") or {}
        name = clean_text(t.get("name") or t.get("name:fr") or t.get("brand") or "")
        if not name or PHARMA_EXCLUDE_RE.search(name):
            continue
        lat = e.get("lat") or (e.get("center") or {}).get("lat")
        lon = e.get("lon") or (e.get("center") or {}).get("lon")
        if lat is None or lon is None:
            continue
        lat, lon = float(lat), float(lon)
        # Skip Casablanca (already in casablanca_pharmacies.json)
        if haversine_km(lat, lon, casa_center[0], casa_center[1]) < 20.0:
            continue
        # Match nearest of our 15 national cities within 22 km
        best_city = None
        best_d = 999.0
        for c in ALL_15_CITIES:
            d = haversine_km(lat, lon, c["center"][0], c["center"][1])
            if d < best_d:
                best_d = d
                best_city = c
        if not best_city or best_d > 22.0:
            continue
        addr_parts = [t.get("addr:housenumber", ""), t.get("addr:street", ""), t.get("addr:suburb", ""), t.get("addr:neighbourhood", "")]
        addr = ", ".join(p.strip() for p in addr_parts if p and p.strip())
        out.append({
            "source": "osm_chemist",
            "city_slug": best_city["slug"],
            "city": best_city["name_fr"],
            "name": name,
            "address": clean_text(addr) or best_city["name_fr"],
            "quartier": clean_text(t.get("addr:suburb") or t.get("addr:neighbourhood") or ""),
            "phone": fmt_phone(t.get("phone") or t.get("contact:phone") or t.get("mobile") or ""),
            "website": clean_text(t.get("website") or t.get("contact:website") or ""),
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            "url": f"https://www.openstreetmap.org/{e.get('type')}/{e.get('id')}",
        })
    print(f"[osm_national_chemists] matched_outside_casa={len(out)} (raw={len(els)})")
    return out


def dedupe_records(records: list[dict], city_name: str) -> list[dict]:
    clusters = []
    for r in records:
        name = clean_text(r.get("name", ""))
        if not name or len(name) < 3:
            continue
        nk = norm_key(name)
        if not nk or len(nk) < 2:
            continue
        ph = norm_phone(r.get("phone", ""))
        found = None
        for c in clusters:
            if (ph and c["_ph"] and ph == c["_ph"]) or nk == c["_nk"] or SequenceMatcher(None, nk, c["_nk"]).ratio() >= 0.85:
                found = c
                break
        if found is None:
            found = {
                "_nk": nk,
                "_ph": ph,
                "name": name,
                "quartier": clean_text(r.get("quartier", "")),
                "address": clean_text(r.get("address", "")) or city_name,
                "phone": fmt_phone(r.get("phone", "")),
                "website": clean_text(r.get("website", "")),
                "lat": r.get("lat"),
                "lon": r.get("lon"),
                "url": r.get("url", ""),
                "_sources": {r.get("source", "")},
            }
            clusters.append(found)
        else:
            if len(r.get("address", "")) > len(found["address"]):
                found["address"] = clean_text(r["address"])
            if not found["quartier"] and r.get("quartier"):
                found["quartier"] = clean_text(r["quartier"])
            if not found["phone"] and ph:
                found["phone"] = fmt_phone(r["phone"])
                found["_ph"] = ph
            if found["lat"] is None and r.get("lat") is not None:
                found["lat"], found["lon"] = r["lat"], r["lon"]
            if not found["website"] and r.get("website"):
                found["website"] = clean_text(r["website"])
            found["_sources"].add(r.get("source", ""))

    out = []
    for c in clusters:
        gmaps = (
            f"https://www.google.com/maps/search/?api=1&query={c['lat']:.6f},{c['lon']:.6f}"
            if c["lat"] is not None and c["lon"] is not None
            else "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote_plus(f"{c['name']}, {c['address']}, {city_name}, Morocco")
        )
        out.append({
            "name": c["name"],
            "quartier": c["quartier"],
            "address": c["address"],
            "phone": c["phone"],
            "website": c["website"],
            "lat": c["lat"],
            "lon": c["lon"],
            "google_maps_url": gmaps,
            "sources": " + ".join(sorted(s for s in c["_sources"] if s)),
        })
    out.sort(key=lambda x: (0 if x["phone"] else 1, x["name"].lower()))
    return out


def clean_existing_garde_json():
    """Normalize Mekn?s mojibake and quartier casing in morocco_cities_garde.json without re-scraping."""
    if not os.path.exists(GARDE_PATH):
        return
    data = json.load(open(GARDE_PATH, encoding="utf-8"))
    aliases = {
        "grand gueliz": "Guéliz", "gueliz": "Guéliz", "daoudiat": "Daoudiate",
        "hay hassani": "Hay Hassani", "ain itti": "Aïn Itti", "aïn itti": "Aïn Itti",
        "m'hamid": "M'Hamid", "les merinides": "Les Mérinides", "ain chkef": "Aïn Chkef",
        "centre ville": "Centre-Ville", "agdal": "Agdal", "hay riad": "Hay Riad",
    }
    fixed = 0
    for city in data.get("cities", []):
        cname = city["name_fr"]
        for g in city.get("gardes", []):
            q = clean_text(g.get("quartier", ""))
            if "?" in q or not q:
                g["quartier"] = cname
                fixed += 1
            else:
                low = q.lower()
                if low in aliases:
                    if g["quartier"] != aliases[low]:
                        g["quartier"] = aliases[low]
                        fixed += 1
                elif q.isupper() and len(q) > 4:
                    g["quartier"] = q.title()
                    fixed += 1
            if "039" in g.get("name", "") or "&#" in g.get("name", ""):
                g["name"] = clean_text(g["name"])
                fixed += 1
    with open(GARDE_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"[clean_existing_garde_json] normalized_fields={fixed}")


def main():
    t0 = time.time()
    clean_existing_garde_json()

    # Collect AG cities with polite concurrency (max_workers=4)
    ag_pharmas_by_city = {}
    ag_paras_by_city = defaultdict(list)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for slug, phs, pas in ex.map(collect_ag_city, ALL_15_CITIES):
            ag_pharmas_by_city[slug] = phs
            ag_paras_by_city[slug].extend(pas)
            print(f"  [AG {slug:11s}] pharmas={len(phs):3d} paras={len(pas):2d}")

    # Collect MarocAnnuaire + OSM national parapharmacies
    for rec in collect_marocannuaire_national_paras():
        ag_paras_by_city[rec["city_slug"]].append(rec)
    for rec in collect_osm_national_chemists():
        ag_paras_by_city[rec["city_slug"]].append(rec)

    # Build public/data/morocco_parapharmacies.json
    para_cities_out = []
    total_national_paras = 0
    for c in ALL_15_CITIES:
        slug = c["slug"]
        deduped = dedupe_records(ag_paras_by_city[slug], c["name_fr"])
        if not deduped:
            continue
        for idx, p in enumerate(deduped, 1):
            p["id"] = f"PARA-{slug.upper()}-{idx:03d}"
            p["city_slug"] = slug
            p["city_fr"] = c["name_fr"]
            p["city_ar"] = c["name_ar"]
            p["quartier"] = p["quartier"] or c["name_fr"]
        para_cities_out.append({
            "slug": slug,
            "name_fr": c["name_fr"],
            "name_ar": c["name_ar"],
            "center": c["center"],
            "count": len(deduped),
            "parapharmacies": deduped,
        })
        total_national_paras += len(deduped)

    para_payload = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "cities_count": len(para_cities_out),
        "total_parapharmacies_outside_casablanca": total_national_paras,
        "cities": para_cities_out,
    }
    with open(PARAS_OUT, "w", encoding="utf-8") as f:
        json.dump(para_payload, f, ensure_ascii=False, indent=2)

    # Build public/data/morocco_national_quartiers.json for all 15 expansion cities
    TOP_6_SLUGS = {"rabat", "marrakech", "tanger", "fes", "agadir", "sale"}
    quartier_cities_out = []
    total_quartiers = 0
    for c in ALL_15_CITIES:
        if not c["expand_quartiers"]:
            continue
        slug = c["slug"]
        min_items = 4 if slug in TOP_6_SLUGS else 3
        deduped_ph = dedupe_records(ag_pharmas_by_city.get(slug, []), c["name_fr"])
        by_q = defaultdict(list)
        for rec in deduped_ph:
            q = clean_text(rec.get("quartier", ""))
            if not q or norm_key(q) == norm_key(c["name_fr"]) or slugify(q) == slug or len(q) < 3 or "?" in q:
                continue
            by_q[q].append(rec)

        # Keep top major quartiers (>= 4 for Top 6, >= 3 for Cities 8-16; max 14 per city -> zero thin pages!)
        ranked_qs = sorted(by_q.items(), key=lambda kv: (-len(kv[1]), kv[0]))
        chosen_qs = []
        seen_q_slugs = set()
        for q_name, items in ranked_qs:
            if len(items) < min_items:
                continue
            qs = slugify(q_name)
            if not qs or qs in seen_q_slugs or qs == slug:
                continue
            seen_q_slugs.add(qs)
            chosen_qs.append({
                "slug": qs,
                "name_fr": q_name,
                "name_ar": QUARTIER_AR_MAP.get(q_name, q_name),
                "pharmacy_count": len(items),
                "pharmacies": items[:24],  # Cap HTML payload size cleanly
            })
            if len(chosen_qs) >= 14:
                break

        total_quartiers += len(chosen_qs)
        quartier_cities_out.append({
            "slug": slug,
            "name_fr": c["name_fr"],
            "name_ar": c["name_ar"],
            "center": c["center"],
            "quartiers_count": len(chosen_qs),
            "quartiers": chosen_qs,
        })

    q_payload = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "cities_count": len(quartier_cities_out),
        "total_quartiers": total_quartiers,
        "cities": quartier_cities_out,
    }
    with open(QUARTIERS_OUT, "w", encoding="utf-8") as f:
        json.dump(q_payload, f, ensure_ascii=False, indent=2)

    elapsed = time.time() - t0
    print(
        f"\n[MISSION 3 COLLECTOR OK] elapsed={elapsed:.1f}s | "
        f"national_quartiers={total_quartiers} across {len(quartier_cities_out)} cities | "
        f"national_paras_outside_casa={total_national_paras} across {len(para_cities_out)} cities"
    )
    for qc in quartier_cities_out:
        print(f"  QUARTIERS {qc['name_fr']:10s}: {qc['quartiers_count']:2d} -> {[q['name_fr'] for q in qc['quartiers'][:8]]}")
    for pc in para_cities_out:
        print(f"  PARAS     {pc['name_fr']:10s}: {pc['count']:2d}")


if __name__ == "__main__":
    main()
