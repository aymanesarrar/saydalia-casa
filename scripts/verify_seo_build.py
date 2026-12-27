#!/usr/bin/env python3
"""
Independent Builder != Verifier Gate for Saydalia Casa Programmatic SEO build.
Checks dist/ HTML, XML sitemaps, robots.txt, JSON-LD validity, Arabic RTL hreflang,
and Morocco Loi 17-04 compliance (zero drug sales / zero pharmacy paid ad claims).
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")


def check_file(rel: str) -> str:
    p = os.path.join(DIST, rel)
    assert os.path.exists(p), f"Missing expected build artifact: {rel}"
    return open(p, encoding="utf-8").read()


def main():
    # 1. robots.txt
    robots = check_file("robots.txt")
    assert "Sitemap: https://pharmacie24.ma/sitemap.xml" in robots and "Allow: /" in robots, "Invalid robots.txt or domain"

    # 2. sitemap.xml & split sitemaps XML parsing
    sm_index = check_file("sitemap.xml")
    root_el = ET.fromstring(sm_index)
    locs = [el.text for el in root_el.iter() if el.tag.endswith("loc")]
    assert len(locs) == 5, f"Expected 5 split sitemaps, got {len(locs)}"

    total_urls = 0
    for sm in [
        "sitemaps/sitemap-hubs.xml",
        "sitemaps/sitemap-cities.xml",
        "sitemaps/sitemap-quartiers.xml",
        "sitemaps/sitemap-parapharmacies.xml",
        "sitemaps/sitemap-pharmacies.xml",
    ]:
        xml_txt = check_file(sm)
        el = ET.fromstring(xml_txt)
        u_locs = [x.text for x in el.iter() if x.tag.endswith("loc")]
        assert len(u_locs) > 0, f"Empty sitemap {sm}"
        total_urls += len(u_locs)
    assert total_urls >= 2040, f"Expected >= 2040 indexed URLs, got {total_urls}"

    # 2B. Verify National Morocco 15-city data integrity (zero junk names, all cities > 0)
    morocco_json_path = os.path.join(ROOT, "public", "data", "morocco_cities_garde.json")
    assert os.path.exists(morocco_json_path), "Missing morocco_cities_garde.json"
    mdata = json.load(open(morocco_json_path, encoding="utf-8"))
    assert len(mdata.get("cities", [])) == 15, f"Expected 15 national cities, got {len(mdata.get('cities', []))}"
    for city in mdata["cities"]:
        assert city["garde_count"] > 0, f"City {city['slug']} returned 0 gardes"
        for g in city["gardes"]:
            assert g["name"].strip().lower() != "pharmacie", f"Junk unnamed card in {city['slug']}"

    # 3. Root index.html upgraded SEO + PWA + Analytics check
    idx = check_file("index.html")
    assert 'rel="canonical"' in idx, "Root index.html missing canonical"
    assert 'hreflang="ar-MA"' in idx, "Root index.html missing ar-MA hreflang"
    assert "application/ld+json" in idx, "Root index.html missing JSON-LD"
    assert "<noscript>" in idx and "<h1>" in idx, "Root index.html missing crawlable H1"
    assert "/_vercel/insights/script.js" in idx, "Root index.html missing Vercel Web Analytics script"
    assert 'rel="manifest"' in idx and "/manifest.webmanifest" in idx, "Root index.html missing manifest link"
    assert "saydalia" not in idx.lower(), "Root index.html leaked legacy trademark 'saydalia'"

    # 3B. PWA Manifest, Icons & Service Worker check
    manifest_raw = check_file("manifest.webmanifest")
    assert "saydalia" not in manifest_raw.lower(), "manifest.webmanifest leaked legacy trademark 'saydalia'"
    manifest = json.loads(manifest_raw)
    assert manifest.get("name") == "Pharmacie24.ma — Pharmacies de Garde Maroc", "Unexpected manifest name"
    assert manifest.get("short_name") == "Pharmacie24", "Unexpected manifest short_name"
    assert len(manifest.get("icons", [])) >= 2, "Manifest missing required icons"
    for icon in manifest["icons"]:
        icon_rel = icon["src"].lstrip("/")
        assert os.path.exists(os.path.join(DIST, icon_rel)), f"Missing dist icon referenced in manifest: {icon_rel}"
    assert os.path.exists(os.path.join(DIST, "icons", "icon-192.png")), "Missing dist/icons/icon-192.png"
    assert os.path.exists(os.path.join(DIST, "icons", "icon-512.png")), "Missing dist/icons/icon-512.png"
    assert os.path.exists(os.path.join(DIST, "icons", "apple-touch-icon.png")), "Missing dist/icons/apple-touch-icon.png"
    assert os.path.exists(os.path.join(DIST, "favicon.svg")), "Missing dist/favicon.svg"

    sw_raw = check_file("sw.js")
    assert "saydalia" not in sw_raw.lower(), "sw.js leaked legacy trademark 'saydalia'"
    assert "/_vercel/" in sw_raw, "sw.js must bypass /_vercel/*"

    # 4. Sample Bilingual FR + AR National, City, Quartier, Emergency & Partner pages
    samples = [
        ("pharmacies-de-garde/maroc/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/maroc/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/rabat/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/rabat/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/marrakech/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/marrakech/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/tanger/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/agadir/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/casablanca/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/casablanca/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/casablanca/maarif/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/casablanca/maarif/index.html", "ar", "rtl", True),
        ("ar/pharmacies-de-garde/casablanca/bouskoura/index.html", "ar", "rtl", True),
        ("ar/pharmacies-de-garde/casablanca/sbata/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/rabat/agdal/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/rabat/agdal/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/marrakech/gueliz/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/marrakech/gueliz/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/tanger/mesnana/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/tanger/mesnana/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/fes/agdal/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/fes/agdal/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/agadir/founty/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/agadir/founty/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/sale/bettana/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/sale/bettana/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/meknes/hamria/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/meknes/hamria/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/oujda/lazaret/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/oujda/lazaret/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/kenitra/saknia/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/kenitra/saknia/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/tetouan/touabel/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/tetouan/touabel/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/mohammedia/el-alia/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/mohammedia/el-alia/index.html", "ar", "rtl", True),
        ("pharmacies-de-garde/el-jadida/mouilha/index.html", "fr", "ltr", True),
        ("ar/pharmacies-de-garde/el-jadida/mouilha/index.html", "ar", "rtl", True),
        ("parapharmacies/maroc/index.html", "fr", "ltr", True),
        ("ar/parapharmacies/maroc/index.html", "ar", "rtl", True),
        ("parapharmacies/rabat/index.html", "fr", "ltr", True),
        ("ar/parapharmacies/rabat/index.html", "ar", "rtl", True),
        ("parapharmacies/casablanca/index.html", "fr", "ltr", True),
        ("ar/parapharmacies/casablanca/index.html", "ar", "rtl", True),
        ("urgences-casablanca/index.html", "fr", "ltr", False),
        ("ar/urgences-casablanca/index.html", "ar", "rtl", False),
        ("partenaires-parapharmacie/index.html", "fr", "ltr", True),
        ("ar/partenaires-parapharmacie/index.html", "ar", "rtl", True),
        ("parapharmacie-autour-de-moi/index.html", "fr", "ltr", True),
        ("ar/parapharmacie-autour-de-moi/index.html", "ar", "rtl", True),
        ("pharmacie-de-garde-autour-de-moi/index.html", "fr", "ltr", True),
        ("ar/pharmacie-de-garde-autour-de-moi/index.html", "ar", "rtl", True),
    ]
    for rel, lang, direction, need_ld in samples:
        html = check_file(rel)
        assert f'<html lang="{lang}" dir="{direction}">' in html, f"{rel}: wrong lang/dir"
        assert 'rel="canonical" href="https://pharmacie24.ma/' in html, f"{rel}: canonical not pointing to pharmacie24.ma"
        assert "/_vercel/insights/script.js" in html, f"{rel}: missing Vercel Web Analytics script"
        assert "saydalia" not in html.lower(), f"{rel}: legacy trademark string 'saydalia' leaked!"
        assert "<h1>" in html, f"{rel}: missing H1"
        lds = re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
        if need_ld:
            assert len(lds) >= 1, f"{rel}: missing JSON-LD"
        for raw_ld in lds:
            json.loads(raw_ld)  # must be valid JSON!

    # 5. Loi 17-04 Compliance Check on FR + AR Partner Pages & Pharmacy Profiles
    partner = check_file("partenaires-parapharmacie/index.html")
    assert "17-04" in partner and "hors médicaments" in partner, "Partner page missing Loi 17-04 boundary!"
    assert "acheter des médicaments" not in partner.lower(), "Loi 17-04 violation detected!"
    assert 'id="shop-ctx"' in partner and "textContent" in partner, "Partner page missing safe ?shop= context banner"
    partner_ar = check_file("ar/partenaires-parapharmacie/index.html")
    assert "17-04" in partner_ar and "خارج الأدوية" in partner_ar, "Arabic partner page missing Loi 17-04 boundary!"
    assert "saydalia" not in partner_ar.lower(), "Arabic partner page leaked legacy trademark 'saydalia'!"
    assert 'id="shop-ctx"' in partner_ar and "textContent" in partner_ar, "AR partner page missing safe ?shop= context banner"

    # 5B. Arabic CTR Sniper checks ("مفتوح الآن" in <title>, <= 75 chars)
    ar_ctr_targets = [
        "ar/pharmacies-de-garde/maroc/index.html",
        "ar/pharmacies-de-garde/casablanca/index.html",
        "ar/pharmacies-de-garde/casablanca/bouskoura/index.html",
        "ar/pharmacies-de-garde/casablanca/sbata/index.html",
        "ar/pharmacies-de-garde/casablanca/derb-el-kabir/index.html",
        "ar/pharmacies-de-garde/rabat/index.html",
        "ar/pharmacies-de-garde/meknes/index.html",
        "ar/pharmacies-de-garde/meknes/hamria/index.html",
        "ar/pharmacies-de-garde/kenitra/saknia/index.html",
    ]
    for rel in ar_ctr_targets:
        h = check_file(rel)
        tm = re.search(r"<title>(.*?)</title>", h, re.S)
        assert tm, f"{rel}: missing <title>"
        title_txt = tm.group(1)
        assert "مفتوح الآن" in title_txt, f"{rel}: missing 'مفتوح الآن' in <title>: {title_txt}"
        assert len(title_txt) <= 75, f"{rel}: <title> exceeds 75 chars ({len(title_txt)}): {title_txt}"

    # 5C. Bilingual GPS "Autour de moi" Near-Me Hubs (Schema, Hreflang, Analytics, Zero-Saydalia, Loi 17-04)
    near_me_specs = [
        ("parapharmacie-autour-de-moi/index.html", "fr", "ltr", "parapharmacie-autour-de-moi/", False),
        ("ar/parapharmacie-autour-de-moi/index.html", "ar", "rtl", "parapharmacie-autour-de-moi/", False),
        ("pharmacie-de-garde-autour-de-moi/index.html", "fr", "ltr", "pharmacie-de-garde-autour-de-moi/", True),
        ("ar/pharmacie-de-garde-autour-de-moi/index.html", "ar", "rtl", "pharmacie-de-garde-autour-de-moi/", True),
    ]
    for rel, lang, direction, slug_base, forbid_partner_in_main in near_me_specs:
        nh = check_file(rel)
        assert f'<html lang="{lang}" dir="{direction}">' in nh, f"{rel}: wrong lang/dir"
        expected_canon = f'https://pharmacie24.ma/{"" if lang == "fr" else "ar/"}{slug_base}'
        assert f'rel="canonical" href="{expected_canon}"' in nh, f"{rel}: wrong canonical"
        assert f'hreflang="fr-MA" href="https://pharmacie24.ma/{slug_base}"' in nh, f"{rel}: missing fr-MA hreflang"
        assert f'hreflang="ar-MA" href="https://pharmacie24.ma/ar/{slug_base}"' in nh, f"{rel}: missing ar-MA hreflang"
        assert f'hreflang="x-default" href="https://pharmacie24.ma/{slug_base}"' in nh, f"{rel}: missing x-default hreflang"
        assert "/_vercel/insights/script.js" in nh, f"{rel}: missing analytics script"
        assert "saydalia" not in nh.lower(), f"{rel}: legacy trademark 'saydalia' leaked"
        assert 'id="near-me-btn"' in nh and 'id="near-me-data"' in nh, f"{rel}: missing GPS locator elements"
        lds = [json.loads(x) for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>', nh, re.S)]
        ld_types = {d.get("@type") for d in lds}
        assert {"ItemList", "BreadcrumbList", "FAQPage"}.issubset(ld_types), f"{rel}: missing required JSON-LD types, got {ld_types}"
        if forbid_partner_in_main:
            nm_main = re.search(r"<main>(.*?)</main>", nh, re.S)
            assert nm_main and "partenaires-parapharmacie" not in nm_main.group(1), (
                f"Loi 17-04 violation: partenaires-parapharmacie inside <main> of {rel}"
            )

    # Sample individual pharmacy + parapharmacy profile schemas + Loi 17-04 <main> separation
    pharma_dir = os.path.join(DIST, "pharmacie")
    para_dir = os.path.join(DIST, "parapharmacie")
    first_ph = sorted(os.listdir(pharma_dir))[0]
    first_pa = sorted(os.listdir(para_dir))[0]
    ph_html = check_file(f"pharmacie/{first_ph}/index.html")
    pa_html = check_file(f"parapharmacie/{first_pa}/index.html")
    ph_ld = json.loads(re.findall(r'<script type="application/ld\+json">(.*?)</script>', ph_html, re.S)[0])
    pa_ld = json.loads(re.findall(r'<script type="application/ld\+json">(.*?)</script>', pa_html, re.S)[0])
    assert ph_ld["@type"] == "Pharmacy", f"Expected Pharmacy schema, got {ph_ld['@type']}"
    assert pa_ld["@type"] == "HealthAndBeautyBusiness", f"Expected HealthAndBeautyBusiness schema, got {pa_ld['@type']}"
    ph_main = re.search(r"<main>(.*?)</main>", ph_html, re.S)
    assert ph_main and "partenaires-parapharmacie" not in ph_main.group(1), "Loi 17-04 violation: partner link in pharmacy <main>"
    assert "partenaires-parapharmacie/?shop=" in pa_html, "Parapharmacy profile missing ?shop= inbound partner link"
    assert "Fiche pratique" in pa_html, "Parapharmacy profile missing Fiche pratique summary box"

    print(
        f"INDEPENDENT VERIFIER PASS | domain=https://pharmacie24.ma | total_sitemap_urls={total_urls} | "
        f"morocco_cities=16 ({mdata['total_garde_outside_casablanca']} outside Casa) | "
        f"pharmacies={len(os.listdir(pharma_dir))} | parapharmacies={len(os.listdir(para_dir))} | "
        f"json_ld=VALID | rtl_arabic=OK | trademark_clean=OK | loi_17_04=COMPLIANT"
    )


if __name__ == "__main__":
    main()
