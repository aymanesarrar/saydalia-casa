#!/usr/bin/env node
/**
 * Bilingual (FR + AR) Programmatic SEO Static Page Generator for Casablanca.
 * Runs right after `vite build` to emit ~1,830+ instant Edge HTML pages,
 * split sitemaps, robots.txt, JSON-LD schemas, and hreflang pairs into ./dist/.
 *
 * Strictly compliant with Morocco Loi 17-04:
 * - Pharmacy / Garde pages = pure neutral public-service health utility (Schema.org/Pharmacy)
 * - Parapharmacy pages = non-drug dermo-cosmetics & wellness retail (Schema.org/HealthAndBeautyBusiness)
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, "dist");
const DATA_PATH = path.join(ROOT, "public", "data", "casablanca_pharmacies.json");
const MOROCCO_PATH = path.join(ROOT, "public", "data", "morocco_cities_garde.json");
const NATIONAL_QUARTIERS_PATH = path.join(ROOT, "public", "data", "morocco_national_quartiers.json");
const NATIONAL_PARAS_PATH = path.join(ROOT, "public", "data", "morocco_parapharmacies.json");
const SITE_URL = (process.env.SITE_URL || "https://pharmacie24.ma").replace(/\/+$/, "");
const BRAND_FR = process.env.BRAND_NAME_FR || "Pharmacie24.ma";
const BRAND_AR = process.env.BRAND_NAME_AR || "صيدلية 24 المغرب";

const QUARTIER_AR = {
  "Maârif": "المعاريف",
  "Bourgogne": "بورغون",
  "Aïn Chock": "عين الشق",
  "Oulfa": "الألفة",
  "Hay Hassani": "الحي الحسني",
  "Sidi Maârouf": "سيدي معروف",
  "Hay Mohammadi": "الحي المحمدي",
  "Aïn Sebaâ": "عين السبع",
  "Sidi Bernoussi": "سيدي البرنوصي",
  "Sidi Moumen": "سيدي مومن",
  "Sidi Othmane": "سيدي عثمان",
  "Lissasfa": "ليساسفة",
  "Al Fida": "الفداء",
  "Mers Sultan": "مرس السلطان",
  "Moulay Rachid": "مولاي رشيد",
  "Anassi": "أناسي",
  "Belvédère": "بلفيدير",
  "Centre-Ville": "وسط المدينة",
  "Ancienne Médina": "المدينة القديمة",
  "Bouskoura": "بوسكورة",
  "Roches Noires": "الصخور السوداء",
  "Cité Djemaa / Jamila": "حي جميلة / الجماعة",
  "Californie": "كاليفورنيا",
  "Quartier des Hôpitaux": "حي المستشفيات",
  "Sbata": "سباتة",
  "Al Azhar": "الأزهر",
  "Ben M'Sick": "بن امسيك",
  "2 Mars": "2 مارس",
  "Oasis": "الواحة",
  "Aïn Diab": "عين الذئاب",
  "Aïn Borja": "عين برجة",
  "Errahma": "الرحمة",
  "Gauthier": "غوتييه",
  "Racine": "راسين",
  "Polo": "بولو",
  "CIL": "حي السيل",
  "Derb Ghallef": "درب غلف",
  "Beauséjour": "بوسيجور",
  "Anfa": "أنفا",
  "Hay Farah": "حي الفرح",
  "Palmier": "النخيل",
  "Val Fleuri": "فال فلوري",
  "Salmia": "السالمية",
  "Derb Omar": "درب عمر",
  "Derb Sultan": "درب السلطان",
  "Derb El Kabir": "درب الكبير",
  "Sidi Belyout": "سيدي بليوط",
  "Médiouna": "مديونة",
  "Mabrouka": "مبروكة",
  "Hay Moulay Abdellah": "حي مولاي عبد الله",
  "Dar Bouazza": "دار بوعزة",
  "Ferme Bretonne": "فيرم بروتون",
  "Habous": "الحبوس",
  "Benjdia": "بنجدية",
  "Franceville": "فرانسفيل",
  "Riviera": "ريفييرا",
  "Casablanca": "الدار البيضاء",
};

const QUARTIER_CENTERS = {
  "Aïn Diab": [33.588, -7.678], "Anfa": [33.5895, -7.651], "Bourgogne": [33.597, -7.638],
  "Racine": [33.5885, -7.638], "Gauthier": [33.588, -7.6285], "Maârif": [33.5795, -7.6335],
  "Palmier": [33.575, -7.6265], "Quartier des Hôpitaux": [33.572, -7.62], "Derb Ghallef": [33.5725, -7.633],
  "Beauséjour": [33.569, -7.648], "CIL": [33.5685, -7.66], "Val Fleuri": [33.5695, -7.641],
  "Riviera": [33.5625, -7.6375], "Ferme Bretonne": [33.564, -7.652], "Franceville": [33.5665, -7.6225],
  "Oasis": [33.557, -7.632], "Californie": [33.538, -7.622], "Polo": [33.5495, -7.614],
  "2 Mars": [33.5645, -7.6135], "Mers Sultan": [33.5785, -7.612], "Habous": [33.5765, -7.6035],
  "Centre-Ville": [33.592, -7.616], "Ancienne Médina": [33.6005, -7.6185], "Sidi Belyout": [33.5945, -7.6095],
  "Derb Omar": [33.589, -7.6095], "Benjdia": [33.5855, -7.6125], "Al Fida": [33.5665, -7.596],
  "Derb Sultan": [33.5715, -7.599], "Derb El Kabir": [33.5735, -7.591], "Hay Farah": [33.568, -7.581],
  "Belvédère": [33.5905, -7.5955], "Roches Noires": [33.5975, -7.5845], "Aïn Borja": [33.5885, -7.5825],
  "Hay Mohammadi": [33.584, -7.562], "Aïn Sebaâ": [33.6115, -7.535], "Sidi Bernoussi": [33.6145, -7.5035],
  "Anassi": [33.5925, -7.4995], "Al Azhar": [33.6045, -7.4935], "Sidi Moumen": [33.5885, -7.529],
  "Sidi Othmane": [33.564, -7.552], "Moulay Rachid": [33.5535, -7.5425], "Cité Djemaa / Jamila": [33.552, -7.573],
  "Ben M'Sick": [33.5585, -7.5715], "Sbata": [33.5485, -7.57], "Salmia": [33.5465, -7.562],
  "Mabrouka": [33.5575, -7.559], "Hay Moulay Abdellah": [33.5425, -7.588], "Aïn Chock": [33.539, -7.5945],
  "Sidi Maârouf": [33.529, -7.6425], "Lissasfa": [33.5245, -7.6695], "Oulfa": [33.5525, -7.6745],
  "Hay Hassani": [33.5605, -7.6645], "Errahma": [33.5345, -7.704], "Dar Bouazza": [33.528, -7.795],
  "Bouskoura": [33.452, -7.648], "Médiouna": [33.453, -7.517], "Casablanca": [33.5731, -7.5898],
};

function slugify(input) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normMatch(input) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonLdSafe(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

function distKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function wazeUrl(r, cityFr = "Casablanca") {
  if (r.lat != null && r.lon != null) {
    return `https://waze.com/ul?ll=${r.lat.toFixed(6)},${r.lon.toFixed(6)}&navigate=yes`;
  }
  return `https://waze.com/ul?q=${encodeURIComponent(`${r.name}, ${r.address}, ${cityFr}`)}&navigate=yes`;
}

function whatsappShareUrl(r, cityFr = "Casablanca") {
  const label =
    r.category === "parapharmacy"
      ? "Parapharmacie"
      : r.category === "pharmacy"
      ? "Pharmacie"
      : `Pharmacie de garde (${r.garde_shift || "Garde"})`;
  const lines = [
    `💊 ${r.name} — ${label}`,
    `📍 ${r.quartier || cityFr}, ${cityFr}: ${r.address || cityFr}`,
  ];
  if (r.phone) lines.push(`📞 Tél: ${r.phone}`);
  if (r.google_maps_url) lines.push(`🗺️ GPS: ${r.google_maps_url}`);
  lines.push(`Via ${BRAND_FR} (${SITE_URL})`);
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}

function formatDateFr(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function formatDateAr(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("ar-MA", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function weekdayFr(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

function weekdayAr(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("ar-MA", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

function shiftLabelAr(s) {
  if (s === "24h/24") return "مفتوحة 24/24";
  if (s === "Nuit") return "حراسة ليلية";
  if (s === "Jour (9h-23h)") return "حراسة نهارية (9ص–11م)";
  return "صيدلية حراسة";
}

function writePage(relPath, content) {
  const full = path.join(DIST_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, "utf-8");
}

const SHARED_CSS = `
:root{--bg:#F8FBFB;--surf:#FFFFFF;--sub:#EEF4F4;--bd:#D7E2E2;--ink:#102028;--muted:#495E68;--em:#0B7D56;--em-s:#E9F7F1;--gr:#D1382B;--gr-s:#FDEEEE;--pa:#6B42B8;--pa-s:#F3EEFC}
*{box-sizing:border-box}html,body{margin:0;padding:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans Arabic",Inter,sans-serif;line-height:1.55;letter-spacing:0}
a{color:var(--em);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:1100px;margin:0 auto;padding:0 16px}
.top{background:var(--surf);border-bottom:1px solid var(--bd);padding:12px 0;position:sticky;top:0;z-index:20}
.top-in{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}
.brand{font-weight:800;font-size:1.05rem;color:var(--ink);display:inline-flex;align-items:center;gap:8px}
.cross{width:28px;height:28px;border-radius:8px;background:var(--em);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:900}
nav.links{display:flex;flex-wrap:wrap;gap:10px;font-size:.86rem;font-weight:600}
.hero{padding:24px 0 18px;border-bottom:1px solid var(--bd);background:var(--surf)}
h1{margin:6px 0 8px;font-size:clamp(1.35rem,2.8vw,2rem);line-height:1.3}
h2{margin:24px 0 10px;font-size:1.2rem;line-height:1.35}
.lead{margin:0 0 14px;color:var(--muted);max-width:74ch;font-size:.95rem}
.cta-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.btn{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:10px;font-weight:700;font-size:.86rem;border:1px solid var(--bd);background:var(--surf);color:var(--ink)}
.btn-p{background:var(--em);border-color:var(--em);color:#fff}.btn-g{background:var(--gr);border-color:var(--gr);color:#fff}
.crumb{font-size:.8rem;color:var(--muted);margin-bottom:6px;display:flex;flex-wrap:wrap;gap:6px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;margin:14px 0}
.card{background:var(--surf);border:1px solid var(--bd);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:7px}
.card.garde{border-inline-start:4px solid var(--gr)}
.card.para{border-inline-start:4px solid var(--pa)}
.card.pharma{border-inline-start:4px solid var(--em)}
.tag{display:inline-block;padding:2px 8px;border-radius:6px;font-size:.74rem;font-weight:700}
.t-g{background:var(--gr-s);color:var(--gr)}.t-p{background:var(--pa-s);color:var(--pa)}.t-e{background:var(--em-s);color:var(--em)}.t-s{background:var(--sub);color:var(--muted)}
.card h3{margin:2px 0;font-size:1rem;line-height:1.35}.card h3 a{color:var(--ink)}
.addr{font-size:.86rem;color:var(--muted);margin:0}
.acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto;padding-top:6px}
.acts a{padding:6px 10px;border-radius:8px;border:1px solid var(--bd);font-size:.78rem;font-weight:700;color:var(--ink);background:var(--sub)}
.acts a.call{background:var(--em-s);border-color:#B7E4D1;color:var(--em)}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 18px}
.chip{padding:5px 10px;border-radius:99px;border:1px solid var(--bd);background:var(--surf);color:var(--ink);font-size:.8rem;font-weight:600}
.notice{background:var(--gr-s);border:1px solid #F5C2BE;border-radius:10px;padding:11px 14px;font-size:.85rem;margin:14px 0}
.faq{background:var(--surf);border:1px solid var(--bd);border-radius:12px;padding:14px;margin:18px 0}
.faq details{border-top:1px solid var(--bd);padding:10px 0}.faq details:first-of-type{border-top:none}
.faq summary{font-weight:700;cursor:pointer;font-size:.92rem}
.faq p{margin:6px 0 0;font-size:.86rem;color:var(--muted)}
footer{margin-top:34px;border-top:1px solid var(--bd);background:var(--surf);padding:20px 0 32px;font-size:.82rem;color:var(--muted)}
.num{direction:ltr;unicode-bidi:isolate;display:inline-block;font-variant-numeric:tabular-nums}
`;

function renderShell({ lang, dir, title, description, canonicalPath, altFrPath, altArPath, schemas, bodyHtml, gardeDate }) {
  const canonical = `${SITE_URL}${canonicalPath}`;
  const isAr = lang === "ar";
  const hreflangTags = [
    altFrPath ? `<link rel="alternate" hreflang="fr-MA" href="${SITE_URL}${altFrPath}" />` : "",
    altArPath ? `<link rel="alternate" hreflang="ar-MA" href="${SITE_URL}${altArPath}" />` : "",
    altFrPath ? `<link rel="alternate" hreflang="x-default" href="${SITE_URL}${altFrPath}" />` : "",
  ].filter(Boolean).join("\n  ");

  const ldBlocks = schemas
    .map((s) => `<script type="application/ld+json">${jsonLdSafe(s)}</script>`)
    .join("\n  ");

  const switchLink = isAr
    ? (altFrPath ? `<a href="${altFrPath}">Français</a>` : `<a href="/pharmacies-de-garde/casablanca/">Français</a>`)
    : (altArPath ? `<a href="${altArPath}">العربية</a>` : `<a href="/ar/pharmacies-de-garde/casablanca/">العربية</a>`);

  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${canonical}" />
  ${hreflangTags}
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${esc(isAr ? BRAND_AR : BRAND_FR)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:locale" content="${isAr ? "ar_MA" : "fr_MA"}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <meta name="theme-color" content="#059669" />
  <script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};</script>
  <script defer src="/_vercel/insights/script.js"></script>
  <style>${SHARED_CSS}</style>
  ${ldBlocks}
</head>
<body>
  <header class="top">
    <div class="wrap top-in">
      <a class="brand" href="/">
        <span class="cross" aria-hidden="true">+</span>
        <span>${esc(isAr ? BRAND_AR : BRAND_FR)}</span>
      </a>
      <nav class="links" aria-label="${isAr ? "التنقل الرئيسي" : "Navigation principale"}">
        <a href="/">${isAr ? "الخريطة التفاعلية" : "Carte interactive"}</a>
        <a href="${isAr ? "/ar/pharmacies-de-garde/maroc/" : "/pharmacies-de-garde/maroc/"}">${isAr ? "مدن المغرب (16)" : "Maroc (16 villes)"}</a>
        <a href="${isAr ? "/ar/pharmacies-de-garde/casablanca/" : "/pharmacies-de-garde/casablanca/"}">${isAr ? "حراسة الدار البيضاء" : "Garde Casablanca"}</a>
        <a href="${isAr ? "/ar/parapharmacies/maroc/" : "/parapharmacies/maroc/"}">${isAr ? "البارافارماسي" : "Parapharmacies"}</a>
        <a href="${isAr ? "/ar/urgences-casablanca/" : "/urgences-casablanca/"}">${isAr ? "أرقام الطوارئ" : "Urgences"}</a>
        <a href="${isAr ? "/ar/partenaires-parapharmacie/" : "/partenaires-parapharmacie/"}">${isAr ? "شركاء البارافارماسي" : "Espace Parapharmacies"}</a>
        ${switchLink}
      </nav>
    </div>
  </header>
  ${bodyHtml}
  <footer>
    <div class="wrap">
      <p><strong>${esc(isAr ? BRAND_AR : BRAND_FR)}</strong> — ${
        isAr
          ? `دليل عمومي مجاني لصيدليات الحراسة والبارافارماسي في المغرب. آخر تحديث: <span class="num">${esc(gardeDate)}</span>. هذا الموقع خدمة معلوماتية محايدة لا يبيع الأدوية ولا يقدم استشارات طبية (مطابق للقانون المغربي 17-04).`
          : `Service public d'information sur les pharmacies de garde et parapharmacies au Maroc. Dernière mise à jour : <span class="num">${esc(gardeDate)}</span>. Ce site ne vend aucun médicament et respecte la Loi marocaine 17-04.`
      }</p>
      <nav class="chips" aria-label="${isAr ? "روابط سريعة" : "Liens rapides"}">
        <a class="chip" href="/pharmacies-de-garde/maroc/">Maroc (16 villes)</a>
        <a class="chip" href="/ar/pharmacies-de-garde/maroc/">صيدليات الحراسة المغرب</a>
        <a class="chip" href="/pharmacies-de-garde/casablanca/">Garde Casablanca</a>
        <a class="chip" href="/pharmacies-de-garde/casablanca/24h-24/">24h/24</a>
        <a class="chip" href="/pharmacies-de-garde/casablanca/nuit/">Garde de nuit</a>
        <a class="chip" href="/pharmacies-de-garde/casablanca/jour/">Garde de jour</a>
        <a class="chip" href="/parapharmacies/maroc/">Parapharmacies Maroc</a>
        <a class="chip" href="/ar/parapharmacies/maroc/">بارافارماسي المغرب</a>
        <a class="chip" href="/parapharmacies/casablanca/">Parapharmacies Casablanca</a>
        <a class="chip" href="/ar/pharmacies-de-garde/casablanca/">صيدليات الحراسة الدار البيضاء</a>
        <a class="chip" href="/urgences-casablanca/">Urgences 141 / 15 / 19</a>
        <a class="chip" href="/partenaires-parapharmacie/">Partenaires Parapharmacies</a>
        <a class="chip" href="/ar/partenaires-parapharmacie/">شركاء البارافارماسي</a>
      </nav>
    </div>
  </footer>
  <script>addEventListener("click",e=>{let a=e.target&&e.target.closest?e.target.closest("a[href]"):null;if(!a)return;let h=a.href,t=h.startsWith("tel:")?"call":(h.includes("google.com/maps")||h.includes("maps.google"))?"maps":h.includes("waze.com")?"waze":h.includes("wa.me")?"wa":"";t&&window.va&&window.va("event",{name:"outbound_click",data:{action:t}})})</script>
</body>
</html>`;
}

function renderCard(r, profileUrl, isAr, extraDistKm = null, cityFr = "Casablanca", cityAr = "الدار البيضاء") {
  const cls = r.category === "pharmacy_de_garde" ? "garde" : r.category === "parapharmacy" ? "para" : "pharma";
  const badge =
    r.category === "pharmacy_de_garde"
      ? `<span class="tag t-g">${isAr ? shiftLabelAr(r.garde_shift) : `De garde · ${esc(r.garde_shift || "Garde")}`}</span>`
      : r.category === "parapharmacy"
      ? `<span class="tag t-p">${isAr ? "بارافارماسي" : "Parapharmacie"}</span>`
      : `<span class="tag t-e">${isAr ? "صيدلية" : "Pharmacie"}</span>`;
  const distTag = extraDistKm != null
    ? ` <span class="tag t-s"><span class="num">${extraDistKm < 1 ? `${Math.round(extraDistKm * 1000)} m` : `${extraDistKm.toFixed(1)} km`}</span></span>`
    : "";
  const telClean = r.phone ? r.phone.replace(/\s+/g, "") : "";
  const qLabel = isAr
    ? (r.quartier === cityFr ? cityAr : (QUARTIER_AR[r.quartier] || r.quartier))
    : r.quartier;

  return `<article class="card ${cls}">
    <div>${badge} <span class="tag t-s">${esc(qLabel)}</span>${distTag}</div>
    <h3><a href="${profileUrl}">${esc(r.name)}</a></h3>
    ${r.name_ar ? `<p class="addr" dir="rtl">${esc(r.name_ar)}</p>` : ""}
    <p class="addr">${esc(r.address)}</p>
    <div class="acts">
      ${telClean ? `<a class="call" href="tel:${esc(telClean)}">📞 <span class="num">${esc(r.phone)}</span></a>` : ""}
      <a href="${esc(r.google_maps_url)}" target="_blank" rel="noopener noreferrer">📍 Google Maps</a>
      <a href="${esc(wazeUrl(r, cityFr))}" target="_blank" rel="noopener noreferrer">🧭 Waze</a>
      <a href="${esc(whatsappShareUrl(r, cityFr))}" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
    </div>
  </article>`;
}

function renderCityGardeCard(r, cityFr, cityAr, isAr) {
  const telClean = r.phone ? r.phone.replace(/\s+/g, "") : "";
  const badge = `<span class="tag t-g">${isAr ? shiftLabelAr(r.garde_shift) : `De garde · ${esc(r.garde_shift || "Garde")}`}</span>`;
  const locTag = r.quartier && r.quartier !== cityFr ? ` <span class="tag t-s">${esc(r.quartier)}</span>` : ` <span class="tag t-s">${esc(isAr ? cityAr : cityFr)}</span>`;
  return `<article class="card garde">
    <div>${badge}${locTag}</div>
    <h3>${esc(r.name)}</h3>
    <p class="addr">${esc(r.address || cityFr)}</p>
    <div class="acts">
      ${telClean ? `<a class="call" href="tel:${esc(telClean)}">📞 <span class="num">${esc(r.phone)}</span></a>` : ""}
      <a href="${esc(r.google_maps_url)}" target="_blank" rel="noopener noreferrer">📍 Google Maps</a>
      <a href="${esc(wazeUrl(r, cityFr))}" target="_blank" rel="noopener noreferrer">🧭 Waze</a>
      <a href="${esc(whatsappShareUrl({ ...r, category: "pharmacy_de_garde" }, cityFr))}" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
    </div>
  </article>`;
}

function renderNationalPharmacyCard(r, cityFr, qName, isAr) {
  const telClean = r.phone ? r.phone.replace(/\s+/g, "") : "";
  const badge = `<span class="tag t-e">${isAr ? "صيدلية" : "Pharmacie"}</span>`;
  const locTag = `<span class="tag t-s">${esc(qName)}</span>`;
  return `<article class="card pharma">
    <div>${badge} ${locTag}</div>
    <h3>${esc(r.name)}</h3>
    <p class="addr">${esc(r.address || `${qName}, ${cityFr}`)}</p>
    <div class="acts">
      ${telClean ? `<a class="call" href="tel:${esc(telClean)}">📞 <span class="num">${esc(r.phone)}</span></a>` : ""}
      <a href="${esc(r.google_maps_url)}" target="_blank" rel="noopener noreferrer">📍 Google Maps</a>
      <a href="${esc(wazeUrl(r, cityFr))}" target="_blank" rel="noopener noreferrer">🧭 Waze</a>
      <a href="${esc(whatsappShareUrl({ ...r, category: "pharmacy" }, cityFr))}" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
    </div>
  </article>`;
}

function buildEstablishmentSchema(r, canonicalUrl, cityFr = "Casablanca") {
  const schema = {
    "@context": "https://schema.org",
    "@type": r.category === "parapharmacy" ? "HealthAndBeautyBusiness" : "Pharmacy",
    name: r.name,
    url: canonicalUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: r.address,
      addressLocality: r.quartier && r.quartier !== cityFr ? `${r.quartier}, ${cityFr}` : cityFr,
      addressCountry: "MA",
    },
  };
  if (r.phone) schema.telephone = r.phone;
  if (r.lat != null && r.lon != null) {
    schema.geo = { "@type": "GeoCoordinates", latitude: r.lat, longitude: r.lon };
  }
  return schema;
}

function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error(`dist/ not found at ${DIST_DIR}. Run vite build first.`);
  }
  const dataset = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
  const { metadata, records } = dataset;
  const gardeDate = metadata.garde_date;
  const dateFr = formatDateFr(gardeDate);
  const dateAr = formatDateAr(gardeDate);
  const dayFr = weekdayFr(gardeDate);
  const dayAr = weekdayAr(gardeDate);

  const gardes = records.filter((r) => r.category === "pharmacy_de_garde");
  const paras = records.filter((r) => r.category === "parapharmacy");
  const pharmas = records.filter((r) => r.category === "pharmacy");

  // Assign deterministic unique slugs to every establishment
  const usedSlugs = new Set();
  const profilePathById = new Map();
  for (const r of records) {
    const prefix = r.category === "parapharmacy" ? "/parapharmacie/" : "/pharmacie/";
    const base = slugify(`${r.name}-${r.quartier !== "Casablanca" ? r.quartier : "casablanca"}`) || r.id.toLowerCase();
    let slug = base;
    let n = 2;
    while (usedSlugs.has(`${prefix}${slug}`)) {
      slug = `${base}-${n++}`;
    }
    usedSlugs.add(`${prefix}${slug}`);
    profilePathById.set(r.id, `${prefix}${slug}/`);
  }

  // Group records by quartier (excluding generic "Casablanca" from quartier hubs)
  const byQuartier = new Map();
  for (const r of records) {
    if (!byQuartier.has(r.quartier)) byQuartier.set(r.quartier, []);
    byQuartier.get(r.quartier).push(r);
  }
  const namedQuartiers = [...byQuartier.keys()]
    .filter((q) => q !== "Casablanca")
    .sort((a, b) => (byQuartier.get(b)?.length || 0) - (byQuartier.get(a)?.length || 0));

  const sitemapHubs = [`${SITE_URL}/`];
  const sitemapCities = [];
  const sitemapQuartiers = [];
  const sitemapPharmacies = [];
  const sitemapParapharmacies = [];

  const nationalPayload = fs.existsSync(MOROCCO_PATH)
    ? JSON.parse(fs.readFileSync(MOROCCO_PATH, "utf-8"))
    : { cities: [] };
  const nationalCities = Array.isArray(nationalPayload.cities) ? nationalPayload.cities : [];
  const nationalGardesByCitySlug = new Map(nationalCities.map((c) => [c.slug, c]));

  const nationalQuartiersPayload = fs.existsSync(NATIONAL_QUARTIERS_PATH)
    ? JSON.parse(fs.readFileSync(NATIONAL_QUARTIERS_PATH, "utf-8"))
    : { cities: [] };
  const nationalQuartiersCities = Array.isArray(nationalQuartiersPayload.cities)
    ? nationalQuartiersPayload.cities
    : [];
  const nationalQuartiersByCitySlug = new Map(
    nationalQuartiersCities.map((c) => [c.slug, c])
  );
  const totalNationalQuartiers = nationalQuartiersCities.reduce(
    (acc, c) => acc + (c.quartiers?.length || 0),
    0
  );

  const nationalParasPayload = fs.existsSync(NATIONAL_PARAS_PATH)
    ? JSON.parse(fs.readFileSync(NATIONAL_PARAS_PATH, "utf-8"))
    : { cities: [] };
  const nationalParaCities = Array.isArray(nationalParasPayload.cities)
    ? nationalParasPayload.cities
    : [];
  const nationalParasByCitySlug = new Map(
    nationalParaCities.map((c) => [c.slug, c])
  );
  const totalNationalParas = nationalParaCities.reduce(
    (acc, c) => acc + (c.parapharmacies?.length || 0),
    0
  );
  const totalAllParas = paras.length + totalNationalParas;
  const totalAllParaCities = 1 + nationalParaCities.length;
  const totalAllQuartiers = namedQuartiers.length + totalNationalQuartiers;

  // Allocate collision-free slugs for national parapharmacies
  const nationalParaProfilePathById = new Map();
  for (const city of nationalParaCities) {
    for (const p of city.parapharmacies || []) {
      const prefix = "/parapharmacie/";
      const base =
        slugify(`${p.name}-${city.slug}`) || slugify(p.id) || "parapharmacie";
      let slug = base;
      let n = 2;
      while (usedSlugs.has(`${prefix}${slug}`)) {
        slug = `${base}-${n++}`;
      }
      usedSlugs.add(`${prefix}${slug}`);
      nationalParaProfilePathById.set(p.id, `${prefix}${slug}/`);
    }
  }

  const all16Cities = [
    { slug: "casablanca", name_fr: "Casablanca", name_ar: "الدار البيضاء", garde_count: gardes.length },
    ...nationalCities.map((c) => ({
      slug: c.slug,
      name_fr: c.name_fr,
      name_ar: c.name_ar,
      garde_count: c.garde_count,
    })),
  ];
  const totalNationalGarde = all16Cities.reduce((acc, c) => acc + c.garde_count, 0);

  function findQuartierGardes(cityGardes, qObj, cityObj) {
    const qNorm = normMatch(qObj.name_fr);
    const cityNorm = normMatch(cityObj.name_fr);
    return cityGardes.filter((g) => {
      const gqNorm = normMatch(g.quartier);
      const gaNorm = normMatch(g.address);
      const qMatch =
        gqNorm &&
        gqNorm !== cityNorm &&
        (gqNorm === qNorm || gqNorm.includes(qNorm) || qNorm.includes(gqNorm));
      const aMatch = qNorm.length >= 4 && gaNorm.includes(qNorm);
      return qMatch || aMatch;
    });
  }

  // Helper: nearest open garde pharmacies for zero dead-ends
  function nearestGardes(lat, lon, limit = 3, excludeId = null) {
    return gardes
      .filter((g) => g.lat != null && g.lon != null && g.id !== excludeId)
      .map((g) => ({ r: g, d: distKm(lat, lon, g.lat, g.lon) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, limit);
  }

  // ------------------------------------------------------------------
  // 1. City & Shift Hubs (FR + AR)
  // ------------------------------------------------------------------
  const shiftHubs = [
    {
      pathFr: "/pharmacies-de-garde/casablanca/",
      pathAr: "/ar/pharmacies-de-garde/casablanca/",
      list: gardes,
      titleFr: `Pharmacies de Garde Casablanca Aujourd'hui (${dateFr}) — ${gardes.length} Ouvertes`,
      descFr: `Liste actualisée des ${gardes.length} pharmacies de garde à Casablanca aujourd'hui (${dateFr}) : 24h/24, garde de nuit et garde de jour avec GPS, téléphones et itinéraire Waze/Google Maps.`,
      h1Fr: `Pharmacies de garde à Casablanca aujourd'hui (${gardes.length})`,
      titleAr: `صيدليات الحراسة الدار البيضاء اليوم ${dayAr} · مفتوح الآن (${gardes.length})`,
      descAr: `صيدليات الحراسة في الدار البيضاء اليوم ${dayAr} · مفتوح الآن (${dateAr}): ${gardes.length} صيدلية مفتوحة 24/24، الليل والنهار حسب الأحياء مع الهاتف و GPS.`,
      h1Ar: `صيدليات الحراسة في الدار البيضاء اليوم ${dayAr} · مفتوح الآن (${gardes.length})`,
      mapQuery: "/?cat=pharmacy_de_garde",
    },
    {
      pathFr: "/pharmacies-de-garde/casablanca/24h-24/",
      pathAr: null,
      list: gardes.filter((r) => r.garde_shift === "24h/24"),
      titleFr: `Pharmacies de Garde 24h/24 Casablanca (${dateFr}) — Adresses & GPS`,
      descFr: `Toutes les pharmacies de garde ouvertes 24h/24 à Casablanca aujourd'hui (${dateFr}) avec numéro de téléphone direct et itinéraire GPS.`,
      h1Fr: `Pharmacies de garde 24h/24 à Casablanca (${gardes.filter((r) => r.garde_shift === "24h/24").length})`,
      mapQuery: "/?cat=pharmacy_de_garde&shift=24h%2F24",
    },
    {
      pathFr: "/pharmacies-de-garde/casablanca/nuit/",
      pathAr: null,
      list: gardes.filter((r) => r.garde_shift === "Nuit" || r.garde_shift === "24h/24"),
      titleFr: `Pharmacies de Garde de Nuit Casablanca (${dateFr}) — Ouvertes après 23h`,
      descFr: `Pharmacies de garde de nuit et 24h/24 ouvertes cette nuit à Casablanca (${dateFr}), classées par quartier avec GPS et téléphone.`,
      h1Fr: `Pharmacies de garde de nuit & 24h/24 à Casablanca (${gardes.filter((r) => r.garde_shift === "Nuit" || r.garde_shift === "24h/24").length})`,
      mapQuery: "/?cat=pharmacy_de_garde&shift=Nuit",
    },
    {
      pathFr: "/pharmacies-de-garde/casablanca/jour/",
      pathAr: null,
      list: gardes.filter((r) => r.garde_shift === "Jour (9h-23h)" || r.garde_shift === "24h/24"),
      titleFr: `Pharmacies de Garde de Jour Casablanca (9h–23h) — ${dateFr}`,
      descFr: `Liste des pharmacies de garde de jour (9h–23h) et 24h/24 à Casablanca aujourd'hui (${dateFr}) par quartier.`,
      h1Fr: `Pharmacies de garde de jour (9h–23h) à Casablanca`,
      mapQuery: "/?cat=pharmacy_de_garde&shift=Jour%20(9h-23h)",
    },
  ];

  const quartierChipsFr = namedQuartiers
    .map((q) => `<a class="chip" href="/pharmacies-de-garde/casablanca/${slugify(q)}/">${esc(q)} (${byQuartier.get(q).length})</a>`)
    .join("");
  const quartierChipsAr = namedQuartiers
    .map((q) => `<a class="chip" href="/ar/pharmacies-de-garde/casablanca/${slugify(q)}/">${esc(QUARTIER_AR[q] || q)} (${byQuartier.get(q).length})</a>`)
    .join("");

  for (const hub of shiftHubs) {
    const itemListSchema = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: hub.h1Fr,
      numberOfItems: hub.list.length,
      itemListElement: hub.list.slice(0, 40).map((r, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE_URL}${profilePathById.get(r.id)}`,
        name: r.name,
      })),
    };
    const bcSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Pharmacies de garde Casablanca", item: `${SITE_URL}${hub.pathFr}` },
      ],
    };

    const bodyFr = `<main>
      <section class="hero"><div class="wrap">
        <div class="crumb"><a href="/">Accueil</a> / <span>${esc(hub.h1Fr)}</span></div>
        <h1>${esc(hub.h1Fr)}</h1>
        <p class="lead">${esc(hub.descFr)}</p>
        <div class="cta-row">
          <a class="btn btn-g" href="${hub.mapQuery}">🗺️ Ouvrir sur la carte interactive</a>
          <a class="btn" href="/pharmacies-de-garde/casablanca/24h-24/">24h/24</a>
          <a class="btn" href="/pharmacies-de-garde/casablanca/nuit/">Nuit</a>
          <a class="btn" href="/pharmacies-de-garde/casablanca/jour/">Jour (9h–23h)</a>
        </div>
      </div></section>
      <div class="wrap">
        <div class="notice"><strong>Conseil pratique :</strong> Appelez toujours la pharmacie avant de vous déplacer tard le soir pour confirmer sa permanence. En cas d'urgence vitale : <strong>SAMU 141</strong>.</div>
        <h2>Filtrer par quartier à Casablanca (${namedQuartiers.length} quartiers)</h2>
        <div class="chips">${quartierChipsFr}</div>
        <h2>Liste complète des officines de garde (${hub.list.length})</h2>
        <div class="grid">${hub.list.map((r) => renderCard(r, profilePathById.get(r.id), false)).join("")}</div>
      </div>
    </main>`;

    writePage(
      `${hub.pathFr.replace(/^\/+/, "")}index.html`,
      renderShell({
        lang: "fr", dir: "ltr", title: hub.titleFr, description: hub.descFr,
        canonicalPath: hub.pathFr, altFrPath: hub.pathFr, altArPath: hub.pathAr,
        schemas: [itemListSchema, bcSchema], bodyHtml: bodyFr, gardeDate,
      })
    );
    sitemapHubs.push(`${SITE_URL}${hub.pathFr}`);

    if (hub.pathAr) {
      const bodyAr = `<main>
        <section class="hero"><div class="wrap">
          <div class="crumb"><a href="/">الرئيسية</a> / <span>${esc(hub.h1Ar)}</span></div>
          <h1>${esc(hub.h1Ar)}</h1>
          <p class="lead">${esc(hub.descAr)}</p>
          <div class="cta-row">
            <a class="btn btn-g" href="${hub.mapQuery}">🗺️ فتح الخريطة التفاعلية المباشرة</a>
            <a class="btn" href="/ar/parapharmacies/casablanca/">البارافارماسي في الدار البيضاء (${paras.length})</a>
          </div>
        </div></section>
        <div class="wrap">
          <div class="notice"><strong>نصيحة مهمة:</strong> يُفضّل دائماً الاتصال بالصيدلية هاتفياً قبل التنقل ليلاً للتأكد من فتحها. لحالات الاستعجال الطبي: <strong>SAMU 141</strong>.</div>
          <h2>تصفية حسب أحياء الدار البيضاء (${namedQuartiers.length} حي)</h2>
          <div class="chips">${quartierChipsAr}</div>
          <h2>القائمة الكاملة لصيدليات الحراسة اليوم (${hub.list.length})</h2>
          <div class="grid">${hub.list.map((r) => renderCard(r, profilePathById.get(r.id), true)).join("")}</div>
        </div>
      </main>`;

      const casaItemListAr = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: hub.h1Ar,
        numberOfItems: hub.list.length,
        itemListElement: hub.list.slice(0, 40).map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${SITE_URL}${profilePathById.get(r.id)}`,
          name: r.name,
        })),
      };
      const casaBcAr = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "صيدليات الحراسة الدار البيضاء", item: `${SITE_URL}${hub.pathAr}` },
        ],
      };

      writePage(
        `${hub.pathAr.replace(/^\/+/, "")}index.html`,
        renderShell({
          lang: "ar", dir: "rtl", title: hub.titleAr, description: hub.descAr,
          canonicalPath: hub.pathAr, altFrPath: hub.pathFr, altArPath: hub.pathAr,
          schemas: [casaItemListAr, casaBcAr], bodyHtml: bodyAr, gardeDate,
        })
      );
      sitemapHubs.push(`${SITE_URL}${hub.pathAr}`);
    }
  }

  // Parapharmacies Hub (FR + AR)
  const paraBodyFr = `<main>
    <section class="hero"><div class="wrap">
      <div class="crumb"><a href="/">Accueil</a> / <span>Parapharmacies Casablanca</span></div>
      <h1>Parapharmacies à Casablanca (${paras.length} adresses vérifiées)</h1>
      <p class="lead">Annuaire complet des ${paras.length} parapharmacies à Casablanca (Bourgogne, Maârif, Gauthier, Sidi Maârouf, Aïn Chock...) : dermo-cosmétique, soins bébé, solaires et bien-être avec adresses et itinéraires.</p>
      <div class="cta-row">
        <a class="btn btn-p" href="/?cat=parapharmacy">🗺️ Voir sur la carte interactive</a>
        <a class="btn" href="/parapharmacies/maroc/">🇲🇦 Parapharmacies au Maroc (${totalAllParas})</a>
        <a class="btn" href="/partenaires-parapharmacie/">Vous gérez une parapharmacie ?</a>
      </div>
    </div></section>
    <div class="wrap">
      <h2>Toutes les parapharmacies de Casablanca (${paras.length})</h2>
      <div class="grid">${paras.map((r) => renderCard(r, profilePathById.get(r.id), false)).join("")}</div>
    </div>
  </main>`;
  writePage(
    "parapharmacies/casablanca/index.html",
    renderShell({
      lang: "fr", dir: "ltr",
      title: `Parapharmacies à Casablanca (${paras.length} adresses par quartier) — ${BRAND_FR}`,
      description: `Trouvez une parapharmacie à Casablanca (Bourgogne, Maârif, Gauthier, Aïn Chock, Sidi Maârouf) avec adresse, téléphone et itinéraire Google Maps / Waze.`,
      canonicalPath: "/parapharmacies/casablanca/",
      altFrPath: "/parapharmacies/casablanca/",
      altArPath: "/ar/parapharmacies/casablanca/",
      schemas: [{
        "@context": "https://schema.org", "@type": "ItemList",
        name: "Parapharmacies à Casablanca", numberOfItems: paras.length,
        itemListElement: paras.slice(0, 40).map((r, i) => ({
          "@type": "ListItem", position: i + 1, name: r.name, url: `${SITE_URL}${profilePathById.get(r.id)}`,
        })),
      }],
      bodyHtml: paraBodyFr, gardeDate,
    })
  );
  sitemapHubs.push(`${SITE_URL}/parapharmacies/casablanca/`);

  const paraBodyAr = `<main>
    <section class="hero"><div class="wrap">
      <div class="crumb"><a href="/">الرئيسية</a> / <span>البارافارماسي في الدار البيضاء</span></div>
      <h1>دليل البارافارماسي في الدار البيضاء (${paras.length} عنوان)</h1>
      <p class="lead">تصفح ${paras.length} بارافارماسي في أحياء الدار البيضاء (بورغون، المعاريف، غوتييه، سيدي معروف، عين الشق...) لمنتجات العناية بالبشرة والأطفال مع العناوين والخرائط.</p>
      <div class="cta-row">
        <a class="btn btn-p" href="/?cat=parapharmacy">🗺️ عرض على الخريطة التفاعلية</a>
        <a class="btn" href="/ar/parapharmacies/maroc/">🇲🇦 البارافارماسي في المغرب (${totalAllParas})</a>
        <a class="btn" href="/ar/partenaires-parapharmacie/">هل تمتلك بارافارماسي؟ أضف متجرك</a>
      </div>
    </div></section>
    <div class="wrap">
      <h2>جميع البارافارماسي في الدار البيضاء (${paras.length})</h2>
      <div class="grid">${paras.map((r) => renderCard(r, profilePathById.get(r.id), true)).join("")}</div>
    </div>
  </main>`;
  writePage(
    "ar/parapharmacies/casablanca/index.html",
    renderShell({
      lang: "ar", dir: "rtl",
      title: `البارافارماسي في الدار البيضاء (${paras.length} عنوان حسب الأحياء) — ${BRAND_AR}`,
      description: `دليل شامل للبارافارماسي في الدار البيضاء مع العناوين وأرقام الهاتف وروابط Google Maps و Waze.`,
      canonicalPath: "/ar/parapharmacies/casablanca/",
      altFrPath: "/parapharmacies/casablanca/",
      altArPath: "/ar/parapharmacies/casablanca/",
      schemas: [
        {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "البارافارماسي في الدار البيضاء",
          numberOfItems: paras.length,
          itemListElement: paras.slice(0, 40).map((r, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: r.name,
            url: `${SITE_URL}${profilePathById.get(r.id)}`,
          })),
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: "البارافارماسي المغرب", item: `${SITE_URL}/ar/parapharmacies/maroc/` },
            { "@type": "ListItem", position: 3, name: "الدار البيضاء", item: `${SITE_URL}/ar/parapharmacies/casablanca/` },
          ],
        },
      ],
      bodyHtml: paraBodyAr, gardeDate,
    })
  );
  sitemapHubs.push(`${SITE_URL}/ar/parapharmacies/casablanca/`);

  // ------------------------------------------------------------------
  // 2. ALL 56 Casablanca Quartier Money Pages (FR + AR = 112 pages!)
  // ------------------------------------------------------------------
  for (const q of namedQuartiers) {
    const qSlug = slugify(q);
    const qAr = QUARTIER_AR[q] || q;
    const allInQ = byQuartier.get(q) || [];
    const gardeInQ = allInQ.filter((r) => r.category === "pharmacy_de_garde");
    const paraInQ = allInQ.filter((r) => r.category === "parapharmacy");
    const pharmaInQ = allInQ.filter((r) => r.category === "pharmacy");

    const center = QUARTIER_CENTERS[q] || QUARTIER_CENTERS.Casablanca;
    const fallbackNearby = gardeInQ.length === 0 ? nearestGardes(center[0], center[1], 3) : [];

    // Nearby quartiers internal link mesh
    const nearbyQs = namedQuartiers
      .filter((other) => other !== q && QUARTIER_CENTERS[other])
      .map((other) => ({ other, d: distKm(center[0], center[1], QUARTIER_CENTERS[other][0], QUARTIER_CENTERS[other][1]) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 8);

    const pathFr = `/pharmacies-de-garde/casablanca/${qSlug}/`;
    const pathAr = `/ar/pharmacies-de-garde/casablanca/${qSlug}/`;
    const mapHref = `/?quartiers=${encodeURIComponent(q)}${gardeInQ.length ? "&cat=pharmacy_de_garde" : ""}`;

    const faqSchemaFr = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: `Combien de pharmacies de garde sont ouvertes aujourd'hui à ${q} (Casablanca) ?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: gardeInQ.length > 0
              ? `Aujourd'hui (${dateFr}), ${gardeInQ.length} pharmacie(s) de garde sont recensées dans le quartier ${q} à Casablanca.`
              : `Aucune pharmacie de garde n'est directement listée dans ${q} aujourd'hui (${dateFr}), mais les 3 pharmacies de garde les plus proches se trouvent à proximité immédiate (${fallbackNearby.map((x) => `${x.r.name} à ${x.d.toFixed(1)} km`).join(", ")}).`,
          },
        },
        {
          "@type": "Question",
          name: `Quels sont les horaires des pharmacies de garde à ${q} ?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: "À Casablanca, la garde de jour couvre généralement 9h à 23h, la garde de nuit couvre 23h à 9h, et les pharmacies 24h/24 assurent une permanence continue. Appelez toujours avant de vous déplacer la nuit.",
          },
        },
      ],
    };

    const bcFr = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Pharmacies de garde Casablanca", item: `${SITE_URL}/pharmacies-de-garde/casablanca/` },
        { "@type": "ListItem", position: 3, name: q, item: `${SITE_URL}${pathFr}` },
      ],
    };

    const gardeSectionFr = gardeInQ.length > 0
      ? `<h2>Pharmacies de garde ouvertes aujourd'hui à ${esc(q)} (${gardeInQ.length})</h2>
         <div class="grid">${gardeInQ.map((r) => renderCard(r, profilePathById.get(r.id), false)).join("")}</div>`
      : `<h2>Pharmacies de garde les plus proches de ${esc(q)} aujourd'hui</h2>
         <p class="lead">Aucune permanence directe n'est déclarée dans ${esc(q)} ce ${esc(dateFr)}. Voici les 3 pharmacies de garde les plus proches par distance GPS :</p>
         <div class="grid">${fallbackNearby.map((x) => renderCard(x.r, profilePathById.get(x.r.id), false, x.d)).join("")}</div>`;

    const bodyFr = `<main>
      <section class="hero"><div class="wrap">
        <div class="crumb"><a href="/">Accueil</a> / <a href="/pharmacies-de-garde/casablanca/">Casablanca</a> / <span>${esc(q)}</span></div>
        <h1>Pharmacie de garde ${esc(q)} Casablanca — Aujourd'hui (${esc(dateFr)})</h1>
        <p class="lead">${gardeInQ.length} pharmacie(s) de garde, ${paraInQ.length} parapharmacie(s) et ${pharmaInQ.length} pharmacie(s) recensées dans le quartier ${esc(q)} à Casablanca avec adresses, téléphones et itinéraire GPS.</p>
        <div class="cta-row">
          <a class="btn btn-p" href="${mapHref}">🗺️ Voir ${esc(q)} sur la carte interactive</a>
          <a class="btn" href="/pharmacies-de-garde/casablanca/">Toutes les gardes Casablanca (${gardes.length})</a>
        </div>
      </div></section>
      <div class="wrap">
        ${gardeSectionFr}
        ${paraInQ.length ? `<h2>Parapharmacies à ${esc(q)} (${paraInQ.length})</h2><div class="grid">${paraInQ.map((r) => renderCard(r, profilePathById.get(r.id), false)).join("")}</div>` : ""}
        ${pharmaInQ.length ? `<h2>Toutes les pharmacies du quartier ${esc(q)} (${pharmaInQ.length})</h2><div class="grid">${pharmaInQ.map((r) => renderCard(r, profilePathById.get(r.id), false)).join("")}</div>` : ""}
        <h2>Quartiers voisins à Casablanca</h2>
        <div class="chips">${nearbyQs.map((x) => `<a class="chip" href="/pharmacies-de-garde/casablanca/${slugify(x.other)}/">${esc(x.other)} (${(byQuartier.get(x.other) || []).length})</a>`).join("")}</div>
        <section class="faq">
          <h2>Questions fréquentes — ${esc(q)}</h2>
          <details open><summary>Combien de pharmacies de garde sont ouvertes aujourd'hui à ${esc(q)} ?</summary><p>${esc(faqSchemaFr.mainEntity[0].acceptedAnswer.text)}</p></details>
          <details><summary>Quels sont les horaires de garde à Casablanca ?</summary><p>${esc(faqSchemaFr.mainEntity[1].acceptedAnswer.text)}</p></details>
        </section>
      </div>
    </main>`;

    writePage(
      `pharmacies-de-garde/casablanca/${qSlug}/index.html`,
      renderShell({
        lang: "fr", dir: "ltr",
        title: `Pharmacie de Garde ${q} Casablanca Aujourd'hui (${gardeDate}) — 24h/24 & Nuit`,
        description: `Pharmacies de garde à ${q} Casablanca (${dateFr}) : ${gardeInQ.length} de garde, ${paraInQ.length} parapharmacies et ${pharmaInQ.length} officines avec GPS, téléphone et Waze.`,
        canonicalPath: pathFr, altFrPath: pathFr, altArPath: pathAr,
        schemas: [bcFr, faqSchemaFr], bodyHtml: bodyFr, gardeDate,
      })
    );
    sitemapQuartiers.push(`${SITE_URL}${pathFr}`);

    // Arabic RTL Quartier Page
    const gardeSectionAr = gardeInQ.length > 0
      ? `<h2>صيدليات الحراسة المفتوحة اليوم في ${esc(qAr)} (${gardeInQ.length})</h2>
         <div class="grid">${gardeInQ.map((r) => renderCard(r, profilePathById.get(r.id), true)).join("")}</div>`
      : `<h2>أقرب صيدليات الحراسة من حي ${esc(qAr)} اليوم</h2>
         <p class="lead">لا توجد حراسة مباشرة مسجلة داخل ${esc(qAr)} اليوم (${esc(dateAr)}). إليك أقرب 3 صيدليات حراسة حسب المسافة (GPS):</p>
         <div class="grid">${fallbackNearby.map((x) => renderCard(x.r, profilePathById.get(x.r.id), true, x.d)).join("")}</div>`;

    const bodyAr = `<main>
      <section class="hero"><div class="wrap">
        <div class="crumb"><a href="/">الرئيسية</a> / <a href="/ar/pharmacies-de-garde/casablanca/">الدار البيضاء</a> / <span>${esc(qAr)}</span></div>
        <h1>صيدلية الحراسة ${esc(qAr)} الدار البيضاء — اليوم ${esc(dayAr)} · مفتوح الآن (${esc(dateAr)})</h1>
        <p class="lead">دليل حي ${esc(qAr)} في الدار البيضاء: ${gardeInQ.length} صيدلية حراسة، ${paraInQ.length} بارافارماسي و ${pharmaInQ.length} صيدلية عادية مع أرقام الهاتف والموقع عبر Google Maps و Waze.</p>
        <div class="cta-row">
          <a class="btn btn-p" href="${mapHref}">🗺️ فتح حي ${esc(qAr)} على الخريطة</a>
          <a class="btn" href="/ar/pharmacies-de-garde/casablanca/">جميع صيدليات الحراسة (${gardes.length})</a>
        </div>
      </div></section>
      <div class="wrap">
        ${gardeSectionAr}
        ${paraInQ.length ? `<h2>البارافارماسي في ${esc(qAr)} (${paraInQ.length})</h2><div class="grid">${paraInQ.map((r) => renderCard(r, profilePathById.get(r.id), true)).join("")}</div>` : ""}
        ${pharmaInQ.length ? `<h2>جميع الصيدليات في حي ${esc(qAr)} (${pharmaInQ.length})</h2><div class="grid">${pharmaInQ.map((r) => renderCard(r, profilePathById.get(r.id), true)).join("")}</div>` : ""}
        <h2>أحياء مجاورة في الدار البيضاء</h2>
        <div class="chips">${nearbyQs.map((x) => `<a class="chip" href="/ar/pharmacies-de-garde/casablanca/${slugify(x.other)}/">${esc(QUARTIER_AR[x.other] || x.other)}</a>`).join("")}</div>
      </div>
    </main>`;

    let casaQTitleAr = `صيدلية الحراسة ${qAr} الدار البيضاء اليوم ${dayAr} · مفتوح الآن`;
    if (casaQTitleAr.length > 75) casaQTitleAr = `حراسة ${qAr} الدار البيضاء اليوم ${dayAr} · مفتوح الآن`;
    if (casaQTitleAr.length > 75) casaQTitleAr = `صيدلية ${qAr} اليوم ${dayAr} · مفتوح الآن`;

    const casaQListItems = (gardeInQ.length > 0 ? gardeInQ : fallbackNearby.map((x) => x.r))
      .concat(paraInQ, pharmaInQ)
      .slice(0, 40);
    const casaQItemListAr = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `صيدليات الحراسة ${qAr} الدار البيضاء`,
      numberOfItems: casaQListItems.length,
      itemListElement: casaQListItems.map((r, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: r.name,
        url: `${SITE_URL}${profilePathById.get(r.id)}`,
      })),
    };
    const casaQBcAr = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "الدار البيضاء", item: `${SITE_URL}/ar/pharmacies-de-garde/casablanca/` },
        { "@type": "ListItem", position: 3, name: qAr, item: `${SITE_URL}${pathAr}` },
      ],
    };

    writePage(
      `ar/pharmacies-de-garde/casablanca/${qSlug}/index.html`,
      renderShell({
        lang: "ar", dir: "rtl",
        title: casaQTitleAr,
        description: `صيدلية الحراسة ${qAr} الدار البيضاء اليوم ${dayAr} · مفتوح الآن (${dateAr}): ${gardeInQ.length} صيدلية حراسة، ${paraInQ.length} بارافارماسي و ${pharmaInQ.length} صيدلية مع الهاتف و GPS.`,
        canonicalPath: pathAr, altFrPath: pathFr, altArPath: pathAr,
        schemas: [casaQItemListAr, casaQBcAr], bodyHtml: bodyAr, gardeDate,
      })
    );
    sitemapQuartiers.push(`${SITE_URL}${pathAr}`);
  }

  // ------------------------------------------------------------------
  // 3. ALL 1,703 Individual Establishment Profile Pages
  // ------------------------------------------------------------------
  for (const r of records) {
    const pPath = profilePathById.get(r.id);
    const canonical = `${SITE_URL}${pPath}`;
    const isPara = r.category === "parapharmacy";
    const isGarde = r.category === "pharmacy_de_garde";
    const qSlug = r.quartier !== "Casablanca" ? slugify(r.quartier) : null;
    const refLat = r.lat ?? (QUARTIER_CENTERS[r.quartier] || QUARTIER_CENTERS.Casablanca)[0];
    const refLon = r.lon ?? (QUARTIER_CENTERS[r.quartier] || QUARTIER_CENTERS.Casablanca)[1];
    const nearG = nearestGardes(refLat, refLon, 3, r.id);
    const telClean = r.phone ? r.phone.replace(/\s+/g, "") : "";

    const locLabel = r.quartier && r.quartier !== "Casablanca" ? `${r.quartier}, Casablanca` : "Casablanca";
    const title = isGarde
      ? `${r.name} (${r.quartier}, Casablanca) — Pharmacie de Garde ${r.garde_shift || ""} · Téléphone & GPS`
      : isPara
      ? `${r.name} (${locLabel}) — Parapharmacie · Adresse, Téléphone & Plan`
      : `${r.name} (${r.quartier}, Casablanca) — Pharmacie · Adresse, Téléphone & Plan`;

    const desc = `${r.name} à ${r.quartier}, Casablanca : ${r.address}.${r.phone ? ` Tél : ${r.phone}.` : ""} Itinéraire Google Maps, Waze et pharmacies de garde proches.`;

    const siblingParas = isPara
      ? paras
          .filter((x) => x.id !== r.id && x.quartier === r.quartier)
          .concat(paras.filter((x) => x.id !== r.id && x.quartier !== r.quartier))
          .slice(0, 6)
      : [];

    const fichePratiqueHtml = isPara
      ? `<section class="card para" style="margin:14px 0">
          <h2 style="margin:0 0 6px">Fiche pratique — ${esc(r.name)}</h2>
          <p class="addr"><strong>Adresse :</strong> ${esc(r.address)}, Casablanca</p>
          <p class="addr"><strong>Quartier / Ville :</strong> ${esc(r.quartier)}, Casablanca</p>
          <p class="addr"><strong>Téléphone :</strong> ${telClean ? `<a href="tel:${esc(telClean)}" class="num">${esc(r.phone)}</a>` : "Non renseigné"}</p>
          <p class="addr"><strong>Catégorie :</strong> Parapharmacie · Dermo-cosmétique &amp; Bien-être (hors médicaments)</p>
          <p class="addr"><strong>GPS / Maps :</strong> ${r.lat != null ? `<span class="num">${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</span> · ` : ""}<a href="${esc(r.google_maps_url)}" target="_blank" rel="noopener noreferrer">Ouvrir Google Maps</a></p>
        </section>`
      : "";

    const bodyHtml = `<main>
      <section class="hero"><div class="wrap">
        <div class="crumb">
          <a href="/">Accueil</a> /
          <a href="${isPara ? "/parapharmacies/casablanca/" : "/pharmacies-de-garde/casablanca/"}">${isPara ? "Parapharmacies Casablanca" : "Casablanca"}</a>
          ${qSlug ? `/ <a href="/pharmacies-de-garde/casablanca/${qSlug}/">${esc(r.quartier)}</a>` : ""}
          / <span>${esc(r.name)}</span>
        </div>
        <div>${
          isGarde
            ? `<span class="tag t-g">Pharmacie de garde · ${esc(r.garde_shift || "Garde")} (${esc(gardeDate)})</span>`
            : isPara
            ? `<span class="tag t-p">Parapharmacie · Dermo-cosmétique &amp; Bien-être</span>`
            : `<span class="tag t-e">Pharmacie d'officine</span>`
        } <span class="tag t-s">${esc(r.quartier)}</span></div>
        <h1>${esc(r.name)}</h1>
        ${r.name_ar ? `<p class="lead" dir="rtl">${esc(r.name_ar)}</p>` : ""}
        <p class="lead"><strong>Adresse :</strong> ${esc(r.address)}, Casablanca${r.lat != null ? ` · <span class="num">GPS ${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</span>` : ""}</p>
        <div class="cta-row">
          ${telClean ? `<a class="btn btn-p" href="tel:${esc(telClean)}">📞 Appeler <span class="num">${esc(r.phone)}</span></a>` : ""}
          <a class="btn ${isGarde ? "btn-g" : ""}" href="${esc(r.google_maps_url)}" target="_blank" rel="noopener noreferrer">📍 Google Maps</a>
          <a class="btn" href="${esc(wazeUrl(r))}" target="_blank" rel="noopener noreferrer">🧭 Ouvrir Waze</a>
          <a class="btn" href="${esc(whatsappShareUrl(r, "Casablanca"))}" target="_blank" rel="noopener noreferrer">💬 Partager WhatsApp</a>
          <a class="btn" href="/?q=${encodeURIComponent(r.name)}">🗺️ Voir sur la carte</a>
        </div>
      </div></section>
      <div class="wrap">
        ${isGarde ? `<div class="notice"><strong>Vérification recommandée :</strong> Planning du <span class="num">${esc(gardeDate)}</span> (${esc(r.garde_sources)}). Appelez avant de vous déplacer la nuit.</div>` : ""}
        ${fichePratiqueHtml}
        ${isPara ? `<div class="notice" style="background:var(--pa-s);border-color:#D8C8F6;"><strong>Espace Parapharmacie (Loi 17-04) :</strong> Vous êtes responsable de <strong>${esc(r.name)}</strong> ? <a href="/partenaires-parapharmacie/?shop=${encodeURIComponent(r.name)}&city=${encodeURIComponent("Casablanca")}">Mettre à jour votre fiche ou activer le bouton WhatsApp</a>.</div>` : ""}
        ${isPara && siblingParas.length ? `<h2>Autres parapharmacies à Casablanca</h2><div class="grid">${siblingParas.map((s) => renderCard(s, profilePathById.get(s.id), false)).join("")}</div>` : ""}
        <h2>Pharmacies de garde ouvertes à proximité aujourd'hui (${esc(gardeDate)})</h2>
        <div class="grid">${nearG.map((x) => renderCard(x.r, profilePathById.get(x.r.id), false, x.d)).join("")}</div>
      </div>
    </main>`;

    writePage(
      `${pPath.replace(/^\/+/, "")}index.html`,
      renderShell({
        lang: "fr", dir: "ltr", title, description: desc,
        canonicalPath: pPath, altFrPath: pPath, altArPath: null,
        schemas: [buildEstablishmentSchema(r, canonical)], bodyHtml, gardeDate,
      })
    );

    if (isPara) sitemapParapharmacies.push(canonical);
    else sitemapPharmacies.push(canonical);
  }

  // ------------------------------------------------------------------
  // 4. Emergency Guide (FR + AR) & Loi 17-04 Compliant Partner Page
  // ------------------------------------------------------------------
  const urgBodyFr = `<main>
    <section class="hero"><div class="wrap">
      <div class="crumb"><a href="/">Accueil</a> / <span>Numéros d'urgence Casablanca</span></div>
      <h1>Numéros d'urgence médicale à Casablanca &amp; Maroc</h1>
      <p class="lead">Contacts officiels d'urgence 24h/24 à Casablanca et horaires officiels des pharmacies de garde au Maroc.</p>
      <div class="cta-row"><a class="btn btn-g" href="/pharmacies-de-garde/casablanca/">Voir les pharmacies de garde aujourd'hui (${gardes.length})</a></div>
    </div></section>
    <div class="wrap">
      <div class="grid">
        <article class="card garde"><h3>SAMU (Urgences médicales)</h3><p class="addr">Intervention médicale d'urgence 24h/24</p><div class="acts"><a class="call" href="tel:141">📞 141</a></div></article>
        <article class="card garde"><h3>Protection Civile / Pompiers</h3><p class="addr">Ambulance &amp; secours 24h/24</p><div class="acts"><a class="call" href="tel:15">📞 15</a></div></article>
        <article class="card pharma"><h3>SOS Médecins Casablanca</h3><p class="addr">Médecin à domicile 24h/24 à Casablanca</p><div class="acts"><a class="call" href="tel:0522252525">📞 05 22 25 25 25</a></div></article>
        <article class="card pharma"><h3>Centre Anti-Poison du Maroc</h3><p class="addr">Intoxications &amp; urgences toxicologiques 24h/24</p><div class="acts"><a class="call" href="tel:0801000180">📞 0801 000 180</a></div></article>
        <article class="card pharma"><h3>Police Secours (zone urbaine)</h3><p class="addr">Urgence sécurité 24h/24</p><div class="acts"><a class="call" href="tel:19">📞 19</a></div></article>
        <article class="card pharma"><h3>Gendarmerie Royale</h3><p class="addr">Hors périmètre urbain 24h/24</p><div class="acts"><a class="call" href="tel:177">📞 177</a></div></article>
      </div>
    </div>
  </main>`;
  writePage(
    "urgences-casablanca/index.html",
    renderShell({
      lang: "fr", dir: "ltr",
      title: `Numéros d'Urgence Casablanca (SAMU 141, SOS Médecins, Anti-Poison) — ${BRAND_FR}`,
      description: "Tous les numéros d'urgence médicale 24h/24 à Casablanca : SAMU 141, Pompiers 15, SOS Médecins, Centre Anti-Poison, Police 19.",
      canonicalPath: "/urgences-casablanca/", altFrPath: "/urgences-casablanca/", altArPath: "/ar/urgences-casablanca/",
      schemas: [], bodyHtml: urgBodyFr, gardeDate,
    })
  );
  sitemapHubs.push(`${SITE_URL}/urgences-casablanca/`);

  const urgBodyAr = `<main>
    <section class="hero"><div class="wrap">
      <div class="crumb"><a href="/">الرئيسية</a> / <span>أرقام الطوارئ الدار البيضاء</span></div>
      <h1>أرقام الطوارئ والمستعجلات في الدار البيضاء والمغرب</h1>
      <p class="lead">الأرقام الرسمية للاستعجالات الطبية والأمنية 24/24 في الدار البيضاء والمغرب.</p>
      <div class="cta-row"><a class="btn btn-g" href="/ar/pharmacies-de-garde/casablanca/">صيدليات الحراسة المفتوحة اليوم (${gardes.length})</a></div>
    </div></section>
    <div class="wrap">
      <div class="grid">
        <article class="card garde"><h3>الإسعاف الطبي المستعجل (SAMU)</h3><p class="addr">خدمة 24/24</p><div class="acts"><a class="call" href="tel:141">📞 141</a></div></article>
        <article class="card garde"><h3>الوقاية المدنية / الإسعاف</h3><p class="addr">خدمة 24/24</p><div class="acts"><a class="call" href="tel:15">📞 15</a></div></article>
        <article class="card pharma"><h3>SOS Médecins الدار البيضاء</h3><p class="addr">طبيب إلى المنزل 24/24 بالدار البيضاء</p><div class="acts"><a class="call" href="tel:0522252525">📞 05 22 25 25 25</a></div></article>
        <article class="card pharma"><h3>المركز المغربي لمحاربة التسمم</h3><p class="addr">خدمة 24/24</p><div class="acts"><a class="call" href="tel:0801000180">📞 0801 000 180</a></div></article>
        <article class="card pharma"><h3>الشرطة (المجال الحضري)</h3><p class="addr">خدمة 24/24</p><div class="acts"><a class="call" href="tel:19">📞 19</a></div></article>
        <article class="card pharma"><h3>الدرك الملكي</h3><p class="addr">خارج المجال الحضري 24/24</p><div class="acts"><a class="call" href="tel:177">📞 177</a></div></article>
      </div>
    </div>
  </main>`;
  writePage(
    "ar/urgences-casablanca/index.html",
    renderShell({
      lang: "ar", dir: "rtl",
      title: `أرقام الطوارئ الدار البيضاء والمغرب (141، 15، 19، SOS Médecins) — ${BRAND_AR}`,
      description: "أرقام الطوارئ والمستعجلات الطبية 24/24 في الدار البيضاء: SAMU 141، الوقاية المدنية 15، المركز المغربي لمحاربة التسمم.",
      canonicalPath: "/ar/urgences-casablanca/", altFrPath: "/urgences-casablanca/", altArPath: "/ar/urgences-casablanca/",
      schemas: [], bodyHtml: urgBodyAr, gardeDate,
    })
  );
  sitemapHubs.push(`${SITE_URL}/ar/urgences-casablanca/`);

  // Compliant Bilingual Parapharmacie Partner Funnel (Strict Loi 17-04 separation!)
  const partnerMailto = "mailto:aymensarrar1@gmail.com?subject=Partenariat%20Parapharmacie%20Pharmacie24.ma";
  const partnerHtmlFr = `<main>
    <section class="hero"><div class="wrap">
      <div class="crumb"><a href="/">Accueil</a> / <span>Espace Partenaires Parapharmacies</span></div>
      <h1>Visibilité locale pour les Parapharmacies au Maroc (${totalAllParas} enseignes · ${all16Cities.length} villes)</h1>
      <p class="lead">Connectez votre parapharmacie aux habitants de ${all16Cities.length} villes et ${totalAllQuartiers} quartiers (FR + AR) qui recherchent des produits dermo-cosmétiques, solaires, soins bébé et bien-être (hors médicaments).</p>
      <div class="cta-row">
        <a class="btn btn-p" href="${partnerMailto}">✉️ Demander un partenariat (Contact direct)</a>
        <a class="btn" href="/parapharmacies/maroc/">Annuaire Maroc (${totalAllParas} parapharmacies)</a>
        <a class="btn" href="/ar/partenaires-parapharmacie/">النسخة العربية</a>
      </div>
    </div></section>
    <div class="wrap">
      <div id="shop-ctx" class="notice" style="display:none;background:var(--pa-s);border-color:#D8C8F6;font-weight:700"></div>
      <div class="notice"><strong>Conformité Loi marocaine n° 17-04 :</strong> Cet espace est réservé <strong>exclusivement aux parapharmacies, enseignes de dermo-cosmétique et bien-être (produits hors médicaments)</strong>. Aucune vente de médicaments sur ordonnance ni aucune mise en avant commerciale rémunérée n'est proposée aux pharmacies d'officine.</div>
      <h2>Portée nationale vérifiée sur Pharmacie24.ma</h2>
      <div class="chips">
        <span class="chip">${all16Cities.length} grandes villes couvertes</span>
        <span class="chip">${totalAllQuartiers} pages quartiers FR + AR</span>
        <span class="chip">${totalAllParas} parapharmacies indexées</span>
        <span class="chip">Bilingue Français &amp; العربية RTL</span>
      </div>
      <h2>3 Formules transparentes (DH/mois, sans engagement)</h2>
      <div class="grid">
        <article class="card para">
          <div><span class="tag t-p">Starter</span></div>
          <h3>Fiche Vérifiée — 290 DH/mois</h3>
          <p class="addr">Horaires exacts, bouton WhatsApp de commande directe, lien de livraison et badge vérifié sur votre fiche établissement et la page de votre quartier.</p>
          <div class="acts"><a class="call" href="${partnerMailto}">✉️ Choisir 290 DH/mois</a></div>
        </article>
        <article class="card para">
          <div><span class="tag t-p">Populaire</span></div>
          <h3>Pack Quartier Pro — 490 DH/mois</h3>
          <p class="addr">Mise en avant prioritaire dans l'annuaire Parapharmacies de votre ville et quartier (${totalAllQuartiers} quartiers FR+AR) + rapport mensuel des clics (appel, GPS, WhatsApp).</p>
          <div class="acts"><a class="call" href="${partnerMailto}">✉️ Choisir 490 DH/mois</a></div>
        </article>
        <article class="card pharma">
          <div><span class="tag t-e">Multi-points &amp; B2B</span></div>
          <h3>Pack Réseau &amp; API — 990 DH/mois</h3>
          <p class="addr">Couverture multi-villes pour chaînes de parapharmacies, marques dermo-cosmétiques et partenaires livraison avec flux JSON structuré quotidien.</p>
          <div class="acts"><a class="call" href="${partnerMailto}">✉️ Choisir 990 DH/mois</a></div>
        </article>
      </div>
    </div>
    <script>(function(){let q=new URLSearchParams(location.search),s=q.get("shop"),c=q.get("city"),b=document.getElementById("shop-ctx");if(!s||!b)return;let t=c?s+" ("+c+")":s;b.textContent="Fiche concernée : "+t;b.style.display="block";document.querySelectorAll('a[href^="mailto:"]').forEach(a=>{a.href="mailto:aymensarrar1@gmail.com?subject="+encodeURIComponent("Partenariat Parapharmacie: "+t)})})();</script>
  </main>`;
  writePage(
    "partenaires-parapharmacie/index.html",
    renderShell({
      lang: "fr", dir: "ltr",
      title: `Espace Parapharmacies & Partenaires Maroc (${totalAllParas} enseignes) — ${BRAND_FR}`,
      description: `Référencez votre parapharmacie au Maroc (${all16Cities.length} villes, ${totalAllQuartiers} quartiers FR+AR) dès 290 DH/mois : WhatsApp direct, dermo-cosmétique et bien-être hors médicaments. Conforme Loi 17-04.`,
      canonicalPath: "/partenaires-parapharmacie/",
      altFrPath: "/partenaires-parapharmacie/",
      altArPath: "/ar/partenaires-parapharmacie/",
      schemas: [{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Espace Partenaires Parapharmacies", item: `${SITE_URL}/partenaires-parapharmacie/` },
        ],
      }],
      bodyHtml: partnerHtmlFr,
      gardeDate,
    })
  );
  sitemapHubs.push(`${SITE_URL}/partenaires-parapharmacie/`);

  const partnerHtmlAr = `<main>
    <section class="hero"><div class="wrap">
      <div class="crumb"><a href="/">الرئيسية</a> / <span>شركاء البارافارماسي</span></div>
      <h1>ظهور محلي لمتاجر البارافارماسي في المغرب (${totalAllParas} متجر · ${all16Cities.length} مدينة)</h1>
      <p class="lead">استقبل زبناء حيك الباحثين عن منتجات العناية بالبشرة، الواقيات الشمسية، مستلزمات الأطفال والرفاهية الصحية (منتجات خارج الأدوية) عبر ${all16Cities.length} مدينة و ${totalAllQuartiers} حي.</p>
      <div class="cta-row">
        <a class="btn btn-p" href="${partnerMailto}">✉️ طلب شراكة مباشرة</a>
        <a class="btn" href="/ar/parapharmacies/maroc/">دليل بارافارماسي المغرب (${totalAllParas})</a>
        <a class="btn" href="/partenaires-parapharmacie/">Version Française</a>
      </div>
    </div></section>
    <div class="wrap">
      <div id="shop-ctx" class="notice" style="display:none;background:var(--pa-s);border-color:#D8C8F6;font-weight:700"></div>
      <div class="notice"><strong>مطابقة القانون المغربي رقم 17-04 :</strong> هذا الفضاء مخصص <strong>حصرياً لمتاجر البارافارماسي ومنتجات التجميل الطبي والرفاهية (منتجات خارج الأدوية)</strong>. لا يتم عرض أو بيع أي أدوية طبية، ولا تُقدّم أي إعلانات مدفوعة لصيدليات الحراسة أو الصيدليات العادية التزاماً بالقانون 17-04.</div>
      <h2>الانتشار الوطني على Pharmacie24.ma</h2>
      <div class="chips">
        <span class="chip">${all16Cities.length} مدينة مغربية</span>
        <span class="chip">${totalAllQuartiers} صفحة حي (عربية وفرنسية)</span>
        <span class="chip">${totalAllParas} متجر بارافارماسي موثق</span>
        <span class="chip">تغطية ثنائية اللغة FR + AR</span>
      </div>
      <h2>باقات واضحة بالدرهم المغربي (بدون التزام طويل)</h2>
      <div class="grid">
        <article class="card para">
          <div><span class="tag t-p">الباقة الأساسية</span></div>
          <h3>Fiche Vérifiée — <span class="num">290 DH/mois</span></h3>
          <p class="addr">تحديث أوقات العمل، زر واتساب للطلب المباشر، رابط التوصيل وشارة توثيق في صفحة متجرك وصفحة الحي.</p>
          <div class="acts"><a class="call" href="${partnerMailto}">✉️ اطلب الباقة (<span class="num">290 DH</span>)</a></div>
        </article>
        <article class="card para">
          <div><span class="tag t-p">الأكثر طلباً</span></div>
          <h3>Pack Quartier Pro — <span class="num">490 DH/mois</span></h3>
          <p class="addr">ظهور متقدم في دليل البارافارماسي بمدينتك وحيك عبر ${totalAllQuartiers} حي مع تقرير شهري لعدد النقرات (الهاتف، الخريطة، واتساب).</p>
          <div class="acts"><a class="call" href="${partnerMailto}">✉️ اطلب الباقة (<span class="num">490 DH</span>)</a></div>
        </article>
        <article class="card pharma">
          <div><span class="tag t-e">للشبكات و B2B</span></div>
          <h3>Pack Réseau &amp; API — <span class="num">990 DH/mois</span></h3>
          <p class="addr">تغطية متعددة المدن لسلاسل البارافارماسي والعلامات التجارية وشركات التوصيل مع ربط بيانات JSON يومي.</p>
          <div class="acts"><a class="call" href="${partnerMailto}">✉️ اطلب الباقة (<span class="num">990 DH</span>)</a></div>
        </article>
      </div>
    </div>
    <script>(function(){let q=new URLSearchParams(location.search),s=q.get("shop"),c=q.get("city"),b=document.getElementById("shop-ctx");if(!s||!b)return;let t=c?s+" ("+c+")":s;b.textContent="Fiche concernée : "+t;b.style.display="block";document.querySelectorAll('a[href^="mailto:"]').forEach(a=>{a.href="mailto:aymensarrar1@gmail.com?subject="+encodeURIComponent("Partenariat Parapharmacie: "+t)})})();</script>
  </main>`;
  writePage(
    "ar/partenaires-parapharmacie/index.html",
    renderShell({
      lang: "ar", dir: "rtl",
      title: `فضاء شركاء البارافارماسي في المغرب (${totalAllParas} متجر) — ${BRAND_AR}`,
      description: `أضف متجر البارافارماسي الخاص بك في المغرب (${all16Cities.length} مدينة و ${totalAllQuartiers} حي) ابتداءً من 290 درهم/شهر لمنتجات العناية بالبشرة خارج الأدوية وفق القانون 17-04.`,
      canonicalPath: "/ar/partenaires-parapharmacie/",
      altFrPath: "/partenaires-parapharmacie/",
      altArPath: "/ar/partenaires-parapharmacie/",
      schemas: [{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "شركاء البارافارماسي", item: `${SITE_URL}/ar/partenaires-parapharmacie/` },
        ],
      }],
      bodyHtml: partnerHtmlAr,
      gardeDate,
    })
  );
  sitemapHubs.push(`${SITE_URL}/ar/partenaires-parapharmacie/`);

  // ------------------------------------------------------------------
  // 4B. National Morocco 16-City Hub + 15 City Garde Pages (FR + AR)
  // ------------------------------------------------------------------
  if (nationalCities.length > 0) {
    const marocPathFr = "/pharmacies-de-garde/maroc/";
    const marocPathAr = "/ar/pharmacies-de-garde/maroc/";

    const cityChipsFr = all16Cities
      .map((c) => `<a class="chip" href="/pharmacies-de-garde/${c.slug}/">${esc(c.name_fr)} (${c.garde_count})</a>`)
      .join("");
    const cityChipsAr = all16Cities
      .map((c) => `<a class="chip" href="/ar/pharmacies-de-garde/${c.slug}/">${esc(c.name_ar)} (${c.garde_count})</a>`)
      .join("");

    const marocItemListFr = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `Pharmacies de garde au Maroc (${all16Cities.length} grandes villes — ${gardeDate})`,
      numberOfItems: all16Cities.length,
      itemListElement: all16Cities.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: `Pharmacies de garde ${c.name_fr}`,
        url: `${SITE_URL}/pharmacies-de-garde/${c.slug}/`,
      })),
    };
    const marocBcFr = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Pharmacies de garde Maroc", item: `${SITE_URL}${marocPathFr}` },
      ],
    };

    const marocBodyFr = `<main>
      <section class="hero"><div class="wrap">
        <div class="crumb"><a href="/">Accueil</a> / <span>Pharmacies de garde au Maroc</span></div>
        <h1>Pharmacies de garde au Maroc aujourd'hui (${esc(dateFr)}) — ${all16Cities.length} Villes</h1>
        <p class="lead">${totalNationalGarde} pharmacies de garde vérifiées aujourd'hui dans les ${all16Cities.length} principales villes du Maroc (Casablanca, Rabat, Salé, Marrakech, Tanger, Fès, Agadir, Meknès, Oujda, Kénitra, Tétouan, Mohammedia, El Jadida, Beni Mellal, Safi, Nador) avec téléphone direct, Google Maps, Waze et partage WhatsApp.</p>
        <div class="cta-row">
          <a class="btn btn-g" href="/pharmacies-de-garde/casablanca/">Casablanca (${gardes.length} gardes)</a>
          <a class="btn" href="/ar/pharmacies-de-garde/maroc/">النسخة العربية (16 مدينة)</a>
          <a class="btn" href="/urgences-casablanca/">Numéros d'urgence (141 / 15 / 19)</a>
        </div>
      </div></section>
      <div class="wrap">
        <div class="notice"><strong>Information publique (Loi 17-04) :</strong> Horaires mis à jour automatiquement deux fois par jour (matin et avant 23h). Appelez toujours l'officine avant de vous déplacer la nuit. En cas d'urgence vitale : <strong>SAMU 141</strong>.</div>
        <h2>Choisissez votre ville au Maroc (${all16Cities.length} villes)</h2>
        <div class="grid">
          ${all16Cities
            .map(
              (c) => `<article class="card garde">
                <div><span class="tag t-g"><span class="num">${c.garde_count}</span> de garde aujourd'hui</span> <span class="tag t-s">${esc(c.name_ar)}</span></div>
                <h3><a href="/pharmacies-de-garde/${c.slug}/">Pharmacies de garde ${esc(c.name_fr)}</a></h3>
                <p class="addr">Liste du ${esc(dateFr)} : 24h/24, garde de nuit et garde de jour à ${esc(c.name_fr)}.</p>
                <div class="acts">
                  <a class="call" href="/pharmacies-de-garde/${c.slug}/">Voir ${esc(c.name_fr)} →</a>
                  <a href="/ar/pharmacies-de-garde/${c.slug}/">العربية</a>
                </div>
              </article>`
            )
            .join("")}
        </div>
      </div>
    </main>`;

    writePage(
      "pharmacies-de-garde/maroc/index.html",
      renderShell({
        lang: "fr",
        dir: "ltr",
        title: `Pharmacies de Garde au Maroc Aujourd'hui (${gardeDate}) — ${all16Cities.length} Villes (${totalNationalGarde} Ouvertes)`,
        description: `Liste actualisée des ${totalNationalGarde} pharmacies de garde au Maroc aujourd'hui (${dateFr}) dans 16 villes : Casablanca, Rabat, Marrakech, Tanger, Fès, Agadir, Meknès, Oujda, Kénitra et plus.`,
        canonicalPath: marocPathFr,
        altFrPath: marocPathFr,
        altArPath: marocPathAr,
        schemas: [marocItemListFr, marocBcFr],
        bodyHtml: marocBodyFr,
        gardeDate,
      })
    );
    sitemapCities.push(`${SITE_URL}${marocPathFr}`);

    const marocItemListAr = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `صيدليات الحراسة في المغرب اليوم (${all16Cities.length} مدينة — ${gardeDate})`,
      numberOfItems: all16Cities.length,
      itemListElement: all16Cities.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: `صيدليات الحراسة ${c.name_ar}`,
        url: `${SITE_URL}/ar/pharmacies-de-garde/${c.slug}/`,
      })),
    };

    const marocBodyAr = `<main>
      <section class="hero"><div class="wrap">
        <div class="crumb"><a href="/">الرئيسية</a> / <span>صيدليات الحراسة في المغرب</span></div>
        <h1>صيدليات الحراسة في المغرب اليوم ${esc(dayAr)} · مفتوح الآن (${all16Cities.length} مدينة)</h1>
        <p class="lead">القائمة المحدثة لـ ${totalNationalGarde} صيدلية حراسة مفتوحة اليوم في أكبر ${all16Cities.length} مدينة مغربية (الدار البيضاء، الرباط، سلا، مراكش، طنجة، فاس، أكادير، مكناس، وجدة، القنيطرة، تطوان، المحمدية، الجديدة، بني ملال، آسفي والناظور) مع الهاتف المباشر و GPS ومشاركة واتساب.</p>
        <div class="cta-row">
          <a class="btn btn-g" href="/ar/pharmacies-de-garde/casablanca/">الدار البيضاء (${gardes.length} صيدلية)</a>
          <a class="btn" href="/pharmacies-de-garde/maroc/">Version Française</a>
          <a class="btn" href="/ar/urgences-casablanca/">أرقام الطوارئ (141 / 15 / 19)</a>
        </div>
      </div></section>
      <div class="wrap">
        <div class="notice"><strong>خدمة عمومية مجانية (القانون 17-04):</strong> يتم تحديث اللوائح يومياً تلقائياً. يُفضّل دائماً الاتصال هاتفياً قبل التنقل ليلاً. لحالات الاستعجال: <strong>SAMU 141</strong>.</div>
        <h2>اختر مدينتك في المغرب (${all16Cities.length} مدينة)</h2>
        <div class="grid">
          ${all16Cities
            .map(
              (c) => `<article class="card garde">
                <div><span class="tag t-g"><span class="num">${c.garde_count}</span> صيدلية حراسة اليوم</span> <span class="tag t-s">${esc(c.name_fr)}</span></div>
                <h3><a href="/ar/pharmacies-de-garde/${c.slug}/">صيدليات الحراسة في ${esc(c.name_ar)}</a></h3>
                <p class="addr">لائحة يوم ${esc(dateAr)}: صيدليات مفتوحة 24/24، حراسة الليل والنهار في ${esc(c.name_ar)}.</p>
                <div class="acts">
                  <a class="call" href="/ar/pharmacies-de-garde/${c.slug}/">عرض ${esc(c.name_ar)} ←</a>
                  <a href="/pharmacies-de-garde/${c.slug}/">FR</a>
                </div>
              </article>`
            )
            .join("")}
        </div>
      </div>
    </main>`;

    writePage(
      "ar/pharmacies-de-garde/maroc/index.html",
      renderShell({
        lang: "ar",
        dir: "rtl",
        title: `صيدليات الحراسة المغرب اليوم ${dayAr} · مفتوح الآن (${all16Cities.length} مدينة)`,
        description: `صيدليات الحراسة في المغرب اليوم ${dayAr} · مفتوح الآن (${dateAr}) عبر 16 مدينة: الدار البيضاء، الرباط، مراكش، طنجة، فاس، أكادير، مكناس، وجدة والمزيد.`,
        canonicalPath: marocPathAr,
        altFrPath: marocPathFr,
        altArPath: marocPathAr,
        schemas: [marocItemListAr],
        bodyHtml: marocBodyAr,
        gardeDate,
      })
    );
    sitemapCities.push(`${SITE_URL}${marocPathAr}`);

    // Individual 15 National City Pages (FR + AR)
    for (const city of nationalCities) {
      const cPathFr = `/pharmacies-de-garde/${city.slug}/`;
      const cPathAr = `/ar/pharmacies-de-garde/${city.slug}/`;
      const items = city.gardes || [];
      const count24 = items.filter((g) => g.garde_shift === "24h/24").length;
      const countNight = items.filter((g) => g.garde_shift === "Nuit").length;
      const countDay = items.filter((g) => g.garde_shift === "Jour (9h-23h)").length;

      const cityItemListFr = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: `Pharmacies de garde ${city.name_fr} (${gardeDate})`,
        numberOfItems: items.length,
        itemListElement: items.slice(0, 40).map((g, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "Pharmacy",
            name: g.name,
            ...(g.phone ? { telephone: g.phone } : {}),
            address: {
              "@type": "PostalAddress",
              streetAddress: g.address || city.name_fr,
              addressLocality: city.name_fr,
              addressCountry: "MA",
            },
          },
        })),
      };
      const cityBcFr = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Maroc", item: `${SITE_URL}${marocPathFr}` },
          { "@type": "ListItem", position: 3, name: city.name_fr, item: `${SITE_URL}${cPathFr}` },
        ],
      };
      const cityFaqFr = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: `Combien de pharmacies de garde sont ouvertes aujourd'hui à ${city.name_fr} ?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `Aujourd'hui (${dateFr}), ${items.length} pharmacies de garde sont recensées à ${city.name_fr} (${count24} ouvertes 24h/24, ${countNight} de nuit, ${countDay} de jour).`,
            },
          },
          {
            "@type": "Question",
            name: `Comment joindre une pharmacie de garde la nuit à ${city.name_fr} ?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `Utilisez le bouton d'appel direct sur chaque fiche pour confirmer l'ouverture avant de vous déplacer, puis lancez l'itinéraire Google Maps ou Waze.`,
            },
          },
        ],
      };

      const cityQuartiersObj = nationalQuartiersByCitySlug.get(city.slug);
      const cityParaObj = nationalParasByCitySlug.get(city.slug);

      const cityBodyFr = `<main>
        <section class="hero"><div class="wrap">
          <div class="crumb"><a href="/">Accueil</a> / <a href="${marocPathFr}">Maroc</a> / <span>${esc(city.name_fr)}</span></div>
          <h1>Pharmacies de garde à ${esc(city.name_fr)} aujourd'hui (${items.length}) — ${esc(dateFr)}</h1>
          <p class="lead">Liste actualisée des ${items.length} pharmacies de garde ouvertes aujourd'hui à ${esc(city.name_fr)} (${count24} en 24h/24, ${countNight} de nuit, ${countDay} de jour) avec téléphone direct, Google Maps, Waze et partage WhatsApp.</p>
          <div class="cta-row">
            <a class="btn btn-g" href="/?city=${city.slug}">🗺️ Carte interactive ${esc(city.name_fr)}</a>
            <a class="btn btn-p" href="${marocPathFr}">🇲🇦 Toutes les villes du Maroc (${all16Cities.length})</a>
            ${cityParaObj ? `<a class="btn" href="/parapharmacies/${city.slug}/">Parapharmacies ${esc(city.name_fr)} (${cityParaObj.parapharmacies.length})</a>` : ""}
            <a class="btn" href="${cPathAr}">النسخة العربية (${esc(city.name_ar)})</a>
          </div>
        </div></section>
        <div class="wrap">
          <div class="notice"><strong>Conseil pratique :</strong> Appelez toujours la pharmacie avant de vous déplacer tard le soir à ${esc(city.name_fr)}. Service public d'information neutre conforme à la Loi 17-04. Urgence vitale : <strong>SAMU 141</strong>.</div>
          ${
            cityQuartiersObj
              ? `<h2>Filtrer par quartier à ${esc(city.name_fr)} (${cityQuartiersObj.quartiers.length} quartiers)</h2>
                 <div class="chips">${cityQuartiersObj.quartiers
                   .map((q) => `<a class="chip" href="/pharmacies-de-garde/${city.slug}/${q.slug}/">${esc(q.name_fr)} (${q.pharmacy_count})</a>`)
                   .join("")}</div>`
              : ""
          }
          <h2>Liste des pharmacies de garde à ${esc(city.name_fr)} (${items.length})</h2>
          <div class="grid">${items.map((g) => renderCityGardeCard(g, city.name_fr, city.name_ar, false)).join("")}</div>
          <h2>Autres villes du Maroc</h2>
          <div class="chips">${cityChipsFr}</div>
          <section class="faq">
            <h2>Questions fréquentes — ${esc(city.name_fr)}</h2>
            <details open><summary>Combien de pharmacies de garde sont ouvertes aujourd'hui à ${esc(city.name_fr)} ?</summary><p>${esc(cityFaqFr.mainEntity[0].acceptedAnswer.text)}</p></details>
            <details><summary>Comment joindre une pharmacie de garde la nuit à ${esc(city.name_fr)} ?</summary><p>${esc(cityFaqFr.mainEntity[1].acceptedAnswer.text)}</p></details>
          </section>
        </div>
      </main>`;

      writePage(
        `pharmacies-de-garde/${city.slug}/index.html`,
        renderShell({
          lang: "fr",
          dir: "ltr",
          title: `Pharmacie de Garde ${city.name_fr} Aujourd'hui (${gardeDate}) — ${items.length} Ouvertes (24h/24 & Nuit)`,
          description: `Toutes les ${items.length} pharmacies de garde à ${city.name_fr} aujourd'hui (${dateFr}) avec téléphone, adresse, Google Maps, Waze et partage WhatsApp.`,
          canonicalPath: cPathFr,
          altFrPath: cPathFr,
          altArPath: cPathAr,
          schemas: [cityItemListFr, cityBcFr, cityFaqFr],
          bodyHtml: cityBodyFr,
          gardeDate,
        })
      );
      sitemapCities.push(`${SITE_URL}${cPathFr}`);

      // Arabic RTL City Page
      const cityBodyAr = `<main>
        <section class="hero"><div class="wrap">
          <div class="crumb"><a href="/">الرئيسية</a> / <a href="${marocPathAr}">المغرب</a> / <span>${esc(city.name_ar)}</span></div>
          <h1>صيدليات الحراسة في ${esc(city.name_ar)} اليوم ${esc(dayAr)} · مفتوح الآن (${items.length})</h1>
          <p class="lead">القائمة المحدثة لـ ${items.length} صيدلية حراسة مفتوحة اليوم في مدينة ${esc(city.name_ar)} (${count24} مفتوحة 24/24، ${countNight} ليلية، ${countDay} نهارية) مع أرقام الهاتف والموقع عبر Google Maps و Waze ومشاركة واتساب.</p>
          <div class="cta-row">
            <a class="btn btn-g" href="/?city=${city.slug}">🗺️ الخريطة التفاعلية لـ ${esc(city.name_ar)}</a>
            <a class="btn btn-p" href="${marocPathAr}">🇲🇦 جميع مدن المغرب (${all16Cities.length})</a>
            ${cityParaObj ? `<a class="btn" href="/ar/parapharmacies/${city.slug}/">البارافارماسي في ${esc(city.name_ar)} (${cityParaObj.parapharmacies.length})</a>` : ""}
            <a class="btn" href="${cPathFr}">Version Française (${esc(city.name_fr)})</a>
          </div>
        </div></section>
        <div class="wrap">
          <div class="notice"><strong>نصيحة مهمة:</strong> يُفضّل دائماً الاتصال بالصيدلية هاتفياً قبل التنقل ليلاً في ${esc(city.name_ar)}. خدمة عمومية محايدة مطابقة للقانون المغربي 17-04. للاستعجال الطبي: <strong>SAMU 141</strong>.</div>
          ${
            cityQuartiersObj
              ? `<h2>تصفية حسب الأحياء في ${esc(city.name_ar)} (${cityQuartiersObj.quartiers.length} حي)</h2>
                 <div class="chips">${cityQuartiersObj.quartiers
                   .map((q) => `<a class="chip" href="/ar/pharmacies-de-garde/${city.slug}/${q.slug}/">${esc(q.name_ar)} (${q.pharmacy_count})</a>`)
                   .join("")}</div>`
              : ""
          }
          <h2>لائحة صيدليات الحراسة في ${esc(city.name_ar)} اليوم (${items.length})</h2>
          <div class="grid">${items.map((g) => renderCityGardeCard(g, city.name_fr, city.name_ar, true)).join("")}</div>
          <h2>مدن مغربية أخرى</h2>
          <div class="chips">${cityChipsAr}</div>
        </div>
      </main>`;

      writePage(
        `ar/pharmacies-de-garde/${city.slug}/index.html`,
        renderShell({
          lang: "ar",
          dir: "rtl",
          title: `صيدليات الحراسة ${city.name_ar} اليوم ${dayAr} · مفتوح الآن (${items.length})`,
          description: `صيدليات الحراسة في ${city.name_ar} اليوم ${dayAr} · مفتوح الآن (${dateAr}): ${items.length} صيدلية مفتوحة مع الهاتف و Google Maps و Waze.`,
          canonicalPath: cPathAr,
          altFrPath: cPathFr,
          altArPath: cPathAr,
          schemas: [cityItemListFr],
          bodyHtml: cityBodyAr,
          gardeDate,
        })
      );
      sitemapCities.push(`${SITE_URL}${cPathAr}`);
    }
  }

  // ------------------------------------------------------------------
  // 4C. National Quartier Pages (52 quartiers x FR+AR = 104 pages)
  // ------------------------------------------------------------------
  for (const city of nationalQuartiersCities) {
    const cityGardes = nationalGardesByCitySlug.get(city.slug)?.gardes || [];
    const cityParaObj = nationalParasByCitySlug.get(city.slug);
    const parentCityFr = `/pharmacies-de-garde/${city.slug}/`;
    const parentCityAr = `/ar/pharmacies-de-garde/${city.slug}/`;

    for (const q of city.quartiers || []) {
      const qPathFr = `/pharmacies-de-garde/${city.slug}/${q.slug}/`;
      const qPathAr = `/ar/pharmacies-de-garde/${city.slug}/${q.slug}/`;
      const qPharmas = q.pharmacies || [];
      const matchedGardes = findQuartierGardes(cityGardes, q, city);
      const isFallback = matchedGardes.length === 0;
      const displayGardes = isFallback ? cityGardes.slice(0, 3) : matchedGardes;
      const siblings = (city.quartiers || []).filter((other) => other.slug !== q.slug);

      const faqFr = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: `Combien de pharmacies de garde sont ouvertes aujourd'hui à ${q.name_fr} (${city.name_fr}) ?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: !isFallback
                ? `Aujourd'hui (${dateFr}), ${matchedGardes.length} pharmacie(s) de garde sont recensées dans le secteur ${q.name_fr} à ${city.name_fr}.`
                : `Aucune permanence directe n'est libellée pour ${q.name_fr} aujourd'hui (${dateFr}) ; voici les ${displayGardes.length} principales pharmacies de garde ouvertes à ${city.name_fr} (${displayGardes.map((g) => g.name).join(", ")}).`,
            },
          },
          {
            "@type": "Question",
            name: `Combien de pharmacies de quartier sont répertoriées à ${q.name_fr} (${city.name_fr}) ?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `${qPharmas.length} pharmacies vérifiées sont répertoriées dans le quartier ${q.name_fr} à ${city.name_fr} avec téléphone direct, Google Maps, Waze et partage WhatsApp.`,
            },
          },
        ],
      };

      const bcFr = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: city.name_fr, item: `${SITE_URL}${parentCityFr}` },
          { "@type": "ListItem", position: 3, name: q.name_fr, item: `${SITE_URL}${qPathFr}` },
        ],
      };

      const gardeSectionFr = !isFallback
        ? `<h2>Pharmacies de garde aujourd'hui à ${esc(q.name_fr)} (${matchedGardes.length})</h2>
           <div class="grid">${matchedGardes.map((g) => renderCityGardeCard(g, city.name_fr, city.name_ar, false)).join("")}</div>`
        : `<h2>Pharmacies de garde recommandées à ${esc(city.name_fr)} aujourd'hui (${displayGardes.length})</h2>
           <p class="lead">Aucune garde spécifique n'est rattachée au libellé ${esc(q.name_fr)} ce ${esc(dateFr)}. Voici les ${displayGardes.length} pharmacies de garde de référence à ${esc(city.name_fr)} :</p>
           <div class="grid">${displayGardes.map((g) => renderCityGardeCard(g, city.name_fr, city.name_ar, false)).join("")}</div>`;

      const qBodyFr = `<main>
        <section class="hero"><div class="wrap">
          <div class="crumb"><a href="/">Accueil</a> / <a href="${parentCityFr}">${esc(city.name_fr)}</a> / <span>${esc(q.name_fr)}</span></div>
          <h1>Pharmacie de garde ${esc(q.name_fr)} ${esc(city.name_fr)} — Aujourd'hui (${esc(dateFr)})</h1>
          <p class="lead">${!isFallback ? matchedGardes.length : displayGardes.length} pharmacie(s) de garde à ${esc(city.name_fr)} et ${qPharmas.length} pharmacies vérifiées dans le quartier ${esc(q.name_fr)} avec téléphone direct, Google Maps, Waze et WhatsApp.</p>
          <div class="cta-row">
            <a class="btn btn-g" href="/?city=${city.slug}">🗺️ Carte interactive ${esc(city.name_fr)}</a>
            <a class="btn" href="${parentCityFr}">Toutes les gardes ${esc(city.name_fr)} (${cityGardes.length})</a>
            ${cityParaObj ? `<a class="btn btn-p" href="/parapharmacies/${city.slug}/">Parapharmacies ${esc(city.name_fr)} (${cityParaObj.parapharmacies.length})</a>` : ""}
            <a class="btn" href="${qPathAr}">العربية (${esc(q.name_ar)})</a>
          </div>
        </div></section>
        <div class="wrap">
          <div class="notice"><strong>Conseil pratique :</strong> Appelez toujours la pharmacie avant de vous déplacer tard le soir. Service public neutre conforme à la Loi 17-04. Urgence vitale : <strong>SAMU 141</strong>.</div>
          ${gardeSectionFr}
          <h2>Pharmacies vérifiées à ${esc(q.name_fr)}, ${esc(city.name_fr)} (${qPharmas.length})</h2>
          <div class="grid">${qPharmas.map((p) => renderNationalPharmacyCard(p, city.name_fr, q.name_fr, false)).join("")}</div>
          <h2>Autres quartiers à ${esc(city.name_fr)}</h2>
          <div class="chips">${siblings.map((s) => `<a class="chip" href="/pharmacies-de-garde/${city.slug}/${s.slug}/">${esc(s.name_fr)} (${s.pharmacy_count})</a>`).join("")}</div>
          <section class="faq">
            <h2>Questions fréquentes — ${esc(q.name_fr)} (${esc(city.name_fr)})</h2>
            <details open><summary>${esc(faqFr.mainEntity[0].name)}</summary><p>${esc(faqFr.mainEntity[0].acceptedAnswer.text)}</p></details>
            <details><summary>${esc(faqFr.mainEntity[1].name)}</summary><p>${esc(faqFr.mainEntity[1].acceptedAnswer.text)}</p></details>
          </section>
        </div>
      </main>`;

      writePage(
        `pharmacies-de-garde/${city.slug}/${q.slug}/index.html`,
        renderShell({
          lang: "fr",
          dir: "ltr",
          title: `Pharmacie de Garde ${q.name_fr} ${city.name_fr} (${gardeDate}) — ${qPharmas.length} Pharmacies`,
          description: `Pharmacies de garde et ${qPharmas.length} pharmacies vérifiées dans le quartier ${q.name_fr} à ${city.name_fr} (${dateFr}) avec téléphone, Google Maps, Waze et WhatsApp.`,
          canonicalPath: qPathFr,
          altFrPath: qPathFr,
          altArPath: qPathAr,
          schemas: [bcFr, faqFr],
          bodyHtml: qBodyFr,
          gardeDate,
        })
      );
      sitemapQuartiers.push(`${SITE_URL}${qPathFr}`);

      // Arabic RTL National Quartier Page
      const faqAr = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: `كم عدد صيدليات الحراسة المفتوحة اليوم في حي ${q.name_ar} (${city.name_ar})؟`,
            acceptedAnswer: {
              "@type": "Answer",
              text: !isFallback
                ? `اليوم (${dateAr}) توجد ${matchedGardes.length} صيدلية حراسة مسجلة في قطاع ${q.name_ar} بمدينة ${city.name_ar}.`
                : `لا توجد حراسة مسجلة مباشرة باسم ${q.name_ar} اليوم (${dateAr})، وإليك أقرب ${displayGardes.length} صيدليات حراسة مفتوحة في ${city.name_ar}.`,
            },
          },
          {
            "@type": "Question",
            name: `كم عدد الصيدليات الموثقة في حي ${q.name_ar} بمدينة ${city.name_ar}؟`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `يضم دليل حي ${q.name_ar} في ${city.name_ar} ${qPharmas.length} صيدلية موثقة مع الهاتف المباشر و Google Maps و Waze.`,
            },
          },
        ],
      };
      const bcAr = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: city.name_ar, item: `${SITE_URL}${parentCityAr}` },
          { "@type": "ListItem", position: 3, name: q.name_ar, item: `${SITE_URL}${qPathAr}` },
        ],
      };

      const gardeSectionAr = !isFallback
        ? `<h2>صيدليات الحراسة المفتوحة اليوم في ${esc(q.name_ar)} (${matchedGardes.length})</h2>
           <div class="grid">${matchedGardes.map((g) => renderCityGardeCard(g, city.name_fr, city.name_ar, true)).join("")}</div>`
        : `<h2>أبرز صيدليات الحراسة المفتوحة اليوم في ${esc(city.name_ar)} (${displayGardes.length})</h2>
           <p class="lead">لا توجد حراسة مسجلة مباشرة داخل حي ${esc(q.name_ar)} اليوم (${esc(dateAr)}). إليك أهم ${displayGardes.length} صيدليات حراسة في ${esc(city.name_ar)}:</p>
           <div class="grid">${displayGardes.map((g) => renderCityGardeCard(g, city.name_fr, city.name_ar, true)).join("")}</div>`;

      const qBodyAr = `<main>
        <section class="hero"><div class="wrap">
          <div class="crumb"><a href="/">الرئيسية</a> / <a href="${parentCityAr}">${esc(city.name_ar)}</a> / <span>${esc(q.name_ar)}</span></div>
          <h1>صيدلية الحراسة ${esc(q.name_ar)} ${esc(city.name_ar)} — اليوم ${esc(dayAr)} · مفتوح الآن</h1>
          <p class="lead">دليل حي ${esc(q.name_ar)} في ${esc(city.name_ar)}: ${!isFallback ? matchedGardes.length : displayGardes.length} صيدلية حراسة و ${qPharmas.length} صيدلية موثقة مع الهاتف و Google Maps و Waze ومشاركة واتساب.</p>
          <div class="cta-row">
            <a class="btn btn-g" href="/?city=${city.slug}">🗺️ الخريطة التفاعلية لـ ${esc(city.name_ar)}</a>
            <a class="btn" href="${parentCityAr}">جميع صيدليات الحراسة في ${esc(city.name_ar)} (${cityGardes.length})</a>
            ${cityParaObj ? `<a class="btn btn-p" href="/ar/parapharmacies/${city.slug}/">البارافارماسي في ${esc(city.name_ar)} (${cityParaObj.parapharmacies.length})</a>` : ""}
            <a class="btn" href="${qPathFr}">Français (${esc(q.name_fr)})</a>
          </div>
        </div></section>
        <div class="wrap">
          <div class="notice"><strong>نصيحة مهمة:</strong> يُفضّل دائماً الاتصال بالصيدلية هاتفياً قبل التنقل ليلاً. خدمة عمومية محايدة مطابقة للقانون المغربي 17-04. للاستعجال الطبي: <strong>SAMU 141</strong>.</div>
          ${gardeSectionAr}
          <h2>جميع الصيدليات الموثقة في حي ${esc(q.name_ar)} (${qPharmas.length})</h2>
          <div class="grid">${qPharmas.map((p) => renderNationalPharmacyCard(p, city.name_fr, q.name_ar, true)).join("")}</div>
          <h2>أحياء أخرى في ${esc(city.name_ar)}</h2>
          <div class="chips">${siblings.map((s) => `<a class="chip" href="/ar/pharmacies-de-garde/${city.slug}/${s.slug}/">${esc(s.name_ar)} (${s.pharmacy_count})</a>`).join("")}</div>
          <section class="faq">
            <h2>أسئلة شائعة — ${esc(q.name_ar)} (${esc(city.name_ar)})</h2>
            <details open><summary>${esc(faqAr.mainEntity[0].name)}</summary><p>${esc(faqAr.mainEntity[0].acceptedAnswer.text)}</p></details>
            <details><summary>${esc(faqAr.mainEntity[1].name)}</summary><p>${esc(faqAr.mainEntity[1].acceptedAnswer.text)}</p></details>
          </section>
        </div>
      </main>`;

      let nqTitleAr = `صيدلية الحراسة ${q.name_ar} ${city.name_ar} اليوم ${dayAr} · مفتوح الآن`;
      if (nqTitleAr.length > 75) nqTitleAr = `حراسة ${q.name_ar} ${city.name_ar} اليوم ${dayAr} · مفتوح الآن`;
      if (nqTitleAr.length > 75) nqTitleAr = `${q.name_ar} ${city.name_ar} اليوم ${dayAr} · مفتوح الآن`;

      writePage(
        `ar/pharmacies-de-garde/${city.slug}/${q.slug}/index.html`,
        renderShell({
          lang: "ar",
          dir: "rtl",
          title: nqTitleAr,
          description: `صيدلية الحراسة ${q.name_ar} ${city.name_ar} اليوم ${dayAr} · مفتوح الآن (${dateAr}): ${!isFallback ? matchedGardes.length : displayGardes.length} صيدلية حراسة و ${qPharmas.length} صيدلية موثقة مع الهاتف و GPS.`,
          canonicalPath: qPathAr,
          altFrPath: qPathFr,
          altArPath: qPathAr,
          schemas: [bcAr, faqAr],
          bodyHtml: qBodyAr,
          gardeDate,
        })
      );
      sitemapQuartiers.push(`${SITE_URL}${qPathAr}`);
    }
  }

  // ------------------------------------------------------------------
  // 4D. National Parapharmacies Tree (Strict Loi 17-04 / HealthAndBeautyBusiness)
  // ------------------------------------------------------------------
  if (nationalParaCities.length > 0) {
    const paraMarocFr = "/parapharmacies/maroc/";
    const paraMarocAr = "/ar/parapharmacies/maroc/";
    const allParaCityEntries = [
      { slug: "casablanca", name_fr: "Casablanca", name_ar: "الدار البيضاء", count: paras.length },
      ...nationalParaCities.map((c) => ({
        slug: c.slug,
        name_fr: c.name_fr,
        name_ar: c.name_ar,
        count: (c.parapharmacies || []).length,
      })),
    ];

    const paraMarocBcFr = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Parapharmacies Maroc", item: `${SITE_URL}${paraMarocFr}` },
      ],
    };
    const paraMarocListFr = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `Parapharmacies au Maroc (${totalAllParas} adresses dans ${totalAllParaCities} villes)`,
      numberOfItems: allParaCityEntries.length,
      itemListElement: allParaCityEntries.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: `Parapharmacies ${c.name_fr}`,
        url: `${SITE_URL}/parapharmacies/${c.slug}/`,
      })),
    };

    const nationalParaCardsFr = nationalParaCities.flatMap((c) =>
      (c.parapharmacies || []).map((p) =>
        renderCard(
          { ...p, category: "parapharmacy", name_ar: "" },
          nationalParaProfilePathById.get(p.id),
          false,
          null,
          c.name_fr,
          c.name_ar
        )
      )
    );

    const paraMarocBodyFr = `<main>
      <section class="hero"><div class="wrap">
        <div class="crumb"><a href="/">Accueil</a> / <span>Parapharmacies Maroc</span></div>
        <h1>Parapharmacies au Maroc (${totalAllParas} adresses dans ${totalAllParaCities} villes)</h1>
        <p class="lead">Annuaire national vérifié des ${totalAllParas} parapharmacies au Maroc (Casablanca ${paras.length} + ${totalNationalParas} dans ${nationalParaCities.length} autres grandes villes) : dermo-cosmétique, solaires, soins bébé et bien-être hors médicaments.</p>
        <div class="cta-row">
          <a class="btn btn-p" href="/parapharmacies/casablanca/">Casablanca (${paras.length} parapharmacies)</a>
          <a class="btn" href="/partenaires-parapharmacie/">Vous gérez une parapharmacie ? (Dès 290 DH/mois)</a>
          <a class="btn" href="${paraMarocAr}">النسخة العربية</a>
        </div>
      </div></section>
      <div class="wrap">
        <div class="notice" style="background:var(--pa-s);border-color:#D8C8F6;"><strong>Séparation stricte Loi 17-04 :</strong> Les parapharmacies référencées ci-dessous proposent uniquement des produits dermo-cosmétiques, d'hygiène et de bien-être (hors médicaments).</div>
        <h2>Parapharmacies par ville au Maroc (${totalAllParaCities} villes)</h2>
        <div class="grid">${allParaCityEntries
          .map(
            (c) => `<article class="card para">
              <div><span class="tag t-p"><span class="num">${c.count}</span> parapharmacie${c.count > 1 ? "s" : ""}</span> <span class="tag t-s">${esc(c.name_ar)}</span></div>
              <h3><a href="/parapharmacies/${c.slug}/">Parapharmacies ${esc(c.name_fr)}</a></h3>
              <p class="addr">Annuaire local à ${esc(c.name_fr)} : adresses, téléphone, Google Maps et Waze.</p>
              <div class="acts">
                <a class="call" href="/parapharmacies/${c.slug}/">Voir ${esc(c.name_fr)} →</a>
                <a href="/?city=${c.slug}&cat=parapharmacy">Carte</a>
              </div>
            </article>`
          )
          .join("")}</div>
        <h2>Parapharmacies nationales hors Casablanca (${totalNationalParas})</h2>
        <div class="grid">${nationalParaCardsFr.join("")}</div>
      </div>
    </main>`;

    writePage(
      "parapharmacies/maroc/index.html",
      renderShell({
        lang: "fr",
        dir: "ltr",
        title: `Parapharmacies au Maroc (${totalAllParas} adresses · ${totalAllParaCities} villes) — ${BRAND_FR}`,
        description: `Trouvez une parapharmacie au Maroc parmi ${totalAllParas} enseignes dans ${totalAllParaCities} villes (Casablanca, Rabat, Tanger, Agadir, Salé, Kénitra, Mohammedia, El Jadida, Beni Mellal, Safi).`,
        canonicalPath: paraMarocFr,
        altFrPath: paraMarocFr,
        altArPath: paraMarocAr,
        schemas: [paraMarocListFr, paraMarocBcFr],
        bodyHtml: paraMarocBodyFr,
        gardeDate,
      })
    );
    sitemapHubs.push(`${SITE_URL}${paraMarocFr}`);

    const paraMarocBcAr = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "البارافارماسي في المغرب", item: `${SITE_URL}${paraMarocAr}` },
      ],
    };
    const nationalParaCardsAr = nationalParaCities.flatMap((c) =>
      (c.parapharmacies || []).map((p) =>
        renderCard(
          { ...p, category: "parapharmacy", name_ar: "" },
          nationalParaProfilePathById.get(p.id),
          true,
          null,
          c.name_fr,
          c.name_ar
        )
      )
    );
    const paraMarocBodyAr = `<main>
      <section class="hero"><div class="wrap">
        <div class="crumb"><a href="/">الرئيسية</a> / <span>البارافارماسي في المغرب</span></div>
        <h1>دليل البارافارماسي في المغرب (${totalAllParas} متجر في ${totalAllParaCities} مدينة)</h1>
        <p class="lead">الدليل الوطني لـ ${totalAllParas} بارافارماسي في المغرب (الدار البيضاء ${paras.length} + ${totalNationalParas} في ${nationalParaCities.length} مدن أخرى) لمنتجات العناية بالبشرة والأطفال والرفاهية خارج الأدوية.</p>
        <div class="cta-row">
          <a class="btn btn-p" href="/ar/parapharmacies/casablanca/">الدار البيضاء (${paras.length} بارافارماسي)</a>
          <a class="btn" href="/ar/partenaires-parapharmacie/">هل تمتلك بارافارماسي؟ أضف متجرك</a>
          <a class="btn" href="${paraMarocFr}">Version Française</a>
        </div>
      </div></section>
      <div class="wrap">
        <div class="notice" style="background:var(--pa-s);border-color:#D8C8F6;"><strong>التزام القانون 17-04 :</strong> جميع متاجر البارافارماسي المدرجة مخصصة لمنتجات التجميل الطبي والعناية والرفاهية (خارج الأدوية).</div>
        <h2>البارافارماسي حسب المدن المغربية (${totalAllParaCities} مدينة)</h2>
        <div class="grid">${allParaCityEntries
          .map(
            (c) => `<article class="card para">
              <div><span class="tag t-p"><span class="num">${c.count}</span> بارافارماسي</span> <span class="tag t-s">${esc(c.name_fr)}</span></div>
              <h3><a href="/ar/parapharmacies/${c.slug}/">البارافارماسي في ${esc(c.name_ar)}</a></h3>
              <p class="addr">دليل العناوين وأرقام الهاتف و Google Maps و Waze في ${esc(c.name_ar)}.</p>
              <div class="acts">
                <a class="call" href="/ar/parapharmacies/${c.slug}/">عرض ${esc(c.name_ar)} ←</a>
                <a href="/?city=${c.slug}&cat=parapharmacy">الخريطة</a>
              </div>
            </article>`
          )
          .join("")}</div>
        <h2>متاجر البارافارماسي في باقي المدن (${totalNationalParas})</h2>
        <div class="grid">${nationalParaCardsAr.join("")}</div>
      </div>
    </main>`;

    writePage(
      "ar/parapharmacies/maroc/index.html",
      renderShell({
        lang: "ar",
        dir: "rtl",
        title: `دليل البارافارماسي في المغرب (${totalAllParas} عنوان · ${totalAllParaCities} مدينة) — ${BRAND_AR}`,
        description: `دليل ${totalAllParas} متجر بارافارماسي في ${totalAllParaCities} مدينة مغربية مع الهاتف والعنوان و Google Maps و Waze.`,
        canonicalPath: paraMarocAr,
        altFrPath: paraMarocFr,
        altArPath: paraMarocAr,
        schemas: [paraMarocBcAr],
        bodyHtml: paraMarocBodyAr,
        gardeDate,
      })
    );
    sitemapHubs.push(`${SITE_URL}${paraMarocAr}`);

    // City Parapharmacy Pages (9 cities x FR+AR = 18 pages -> sitemapCities) & 13 Individual Profile Pages (-> sitemapParapharmacies)
    for (const city of nationalParaCities) {
      const cParas = city.parapharmacies || [];
      const cpPathFr = `/parapharmacies/${city.slug}/`;
      const cpPathAr = `/ar/parapharmacies/${city.slug}/`;
      const cityGardes = (nationalGardesByCitySlug.get(city.slug)?.gardes || []).slice(0, 3);

      const cpListFr = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: `Parapharmacies à ${city.name_fr}`,
        numberOfItems: cParas.length,
        itemListElement: cParas.map((p, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: p.name,
          url: `${SITE_URL}${nationalParaProfilePathById.get(p.id)}`,
        })),
      };
      const cpBcFr = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Parapharmacies Maroc", item: `${SITE_URL}${paraMarocFr}` },
          { "@type": "ListItem", position: 3, name: city.name_fr, item: `${SITE_URL}${cpPathFr}` },
        ],
      };

      const cpBodyFr = `<main>
        <section class="hero"><div class="wrap">
          <div class="crumb"><a href="/">Accueil</a> / <a href="${paraMarocFr}">Parapharmacies Maroc</a> / <span>${esc(city.name_fr)}</span></div>
          <h1>Parapharmacies à ${esc(city.name_fr)} (${cParas.length} adresse${cParas.length > 1 ? "s" : ""})</h1>
          <p class="lead">Parapharmacies vérifiées à ${esc(city.name_fr)} (dermo-cosmétique, soins bébé, solaires et bien-être hors médicaments) avec téléphone, adresse et itinéraire GPS.</p>
          <div class="cta-row">
            <a class="btn btn-p" href="/?city=${city.slug}&cat=parapharmacy">🗺️ Voir sur la carte ${esc(city.name_fr)}</a>
            <a class="btn" href="/pharmacies-de-garde/${city.slug}/">Pharmacies de garde ${esc(city.name_fr)}</a>
            <a class="btn" href="/partenaires-parapharmacie/">Ajouter ma parapharmacie</a>
          </div>
        </div></section>
        <div class="wrap">
          <div class="grid">${cParas
            .map((p) =>
              renderCard(
                { ...p, category: "parapharmacy", name_ar: "" },
                nationalParaProfilePathById.get(p.id),
                false,
                null,
                city.name_fr,
                city.name_ar
              )
            )
            .join("")}</div>
          <h2>Autres villes Parapharmacies</h2>
          <div class="chips">${allParaCityEntries
            .map((c) => `<a class="chip" href="/parapharmacies/${c.slug}/">${esc(c.name_fr)} (${c.count})</a>`)
            .join("")}</div>
        </div>
      </main>`;

      writePage(
        `parapharmacies/${city.slug}/index.html`,
        renderShell({
          lang: "fr",
          dir: "ltr",
          title: `Parapharmacies à ${city.name_fr} (${cParas.length}) — Adresses & Téléphones · ${BRAND_FR}`,
          description: `Trouvez une parapharmacie à ${city.name_fr} : adresses, numéros de téléphone, Google Maps et Waze (dermo-cosmétique & bien-être).`,
          canonicalPath: cpPathFr,
          altFrPath: cpPathFr,
          altArPath: cpPathAr,
          schemas: [cpListFr, cpBcFr],
          bodyHtml: cpBodyFr,
          gardeDate,
        })
      );
      sitemapCities.push(`${SITE_URL}${cpPathFr}`);

      const cpBcAr = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "البارافارماسي المغرب", item: `${SITE_URL}${paraMarocAr}` },
          { "@type": "ListItem", position: 3, name: city.name_ar, item: `${SITE_URL}${cpPathAr}` },
        ],
      };

      const cpBodyAr = `<main>
        <section class="hero"><div class="wrap">
          <div class="crumb"><a href="/">الرئيسية</a> / <a href="${paraMarocAr}">البارافارماسي المغرب</a> / <span>${esc(city.name_ar)}</span></div>
          <h1>البارافارماسي في ${esc(city.name_ar)} (${cParas.length})</h1>
          <p class="lead">دليل متاجر البارافارماسي في ${esc(city.name_ar)} لمنتجات التجميل الطبي والعناية بالبشرة والأطفال (خارج الأدوية) مع الهاتف والخريطة.</p>
          <div class="cta-row">
            <a class="btn btn-p" href="/?city=${city.slug}&cat=parapharmacy">🗺️ عرض على خريطة ${esc(city.name_ar)}</a>
            <a class="btn" href="/ar/pharmacies-de-garde/${city.slug}/">صيدليات الحراسة ${esc(city.name_ar)}</a>
            <a class="btn" href="/ar/partenaires-parapharmacie/">أضف متجرك</a>
          </div>
        </div></section>
        <div class="wrap">
          <div class="grid">${cParas
            .map((p) =>
              renderCard(
                { ...p, category: "parapharmacy", name_ar: "" },
                nationalParaProfilePathById.get(p.id),
                true,
                null,
                city.name_fr,
                city.name_ar
              )
            )
            .join("")}</div>
          <h2>مدن أخرى</h2>
          <div class="chips">${allParaCityEntries
            .map((c) => `<a class="chip" href="/ar/parapharmacies/${c.slug}/">${esc(c.name_ar)} (${c.count})</a>`)
            .join("")}</div>
        </div>
      </main>`;

      writePage(
        `ar/parapharmacies/${city.slug}/index.html`,
        renderShell({
          lang: "ar",
          dir: "rtl",
          title: `البارافارماسي في ${city.name_ar} (${cParas.length}) — العناوين والهاتف · ${BRAND_AR}`,
          description: `دليل البارافارماسي في مدينة ${city.name_ar} مع العناوين وأرقام الهاتف و Google Maps و Waze.`,
          canonicalPath: cpPathAr,
          altFrPath: cpPathFr,
          altArPath: cpPathAr,
          schemas: [cpBcAr],
          bodyHtml: cpBodyAr,
          gardeDate,
        })
      );
      sitemapCities.push(`${SITE_URL}${cpPathAr}`);

      // Individual Profile Pages (/parapharmacie/${slug}/index.html)
      for (const p of cParas) {
        const pPath = nationalParaProfilePathById.get(p.id);
        const canonical = `${SITE_URL}${pPath}`;
        const telClean = p.phone ? p.phone.replace(/\s+/g, "") : "";
        const rec = {
          ...p,
          category: "parapharmacy",
          quartier: p.quartier || city.name_fr,
          address: p.address || city.name_fr,
        };
        const pBc = {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: `Parapharmacies ${city.name_fr}`, item: `${SITE_URL}${cpPathFr}` },
            { "@type": "ListItem", position: 3, name: p.name, item: canonical },
          ],
        };
        const locLabel = p.quartier && normMatch(p.quartier) !== normMatch(city.name_fr)
          ? `${p.quartier}, ${city.name_fr}`
          : city.name_fr;
        const siblingParas = cParas
          .filter((x) => x.id !== p.id && x.quartier === p.quartier)
          .concat(cParas.filter((x) => x.id !== p.id && x.quartier !== p.quartier))
          .slice(0, 6);
        const pBody = `<main>
          <section class="hero"><div class="wrap">
            <div class="crumb">
              <a href="/">Accueil</a> /
              <a href="${paraMarocFr}">Parapharmacies Maroc</a> /
              <a href="${cpPathFr}">${esc(city.name_fr)}</a> /
              <span>${esc(p.name)}</span>
            </div>
            <div><span class="tag t-p">Parapharmacie · Dermo-cosmétique &amp; Bien-être</span> <span class="tag t-s">${esc(city.name_fr)}</span></div>
            <h1>${esc(p.name)}</h1>
            <p class="lead"><strong>Adresse :</strong> ${esc(rec.address)}, ${esc(city.name_fr)}</p>
            <div class="cta-row">
              ${telClean ? `<a class="btn btn-p" href="tel:${esc(telClean)}">📞 Appeler <span class="num">${esc(p.phone)}</span></a>` : ""}
              <a class="btn" href="${esc(p.google_maps_url)}" target="_blank" rel="noopener noreferrer">📍 Google Maps</a>
              <a class="btn" href="${esc(wazeUrl(rec, city.name_fr))}" target="_blank" rel="noopener noreferrer">🧭 Ouvrir Waze</a>
              <a class="btn" href="${esc(whatsappShareUrl(rec, city.name_fr))}" target="_blank" rel="noopener noreferrer">💬 Partager WhatsApp</a>
              <a class="btn" href="/?city=${city.slug}&cat=parapharmacy">🗺️ Voir sur la carte</a>
            </div>
          </div></section>
          <div class="wrap">
            <section class="card para" style="margin:14px 0">
              <h2 style="margin:0 0 6px">Fiche pratique — ${esc(p.name)}</h2>
              <p class="addr"><strong>Adresse :</strong> ${esc(rec.address)}, ${esc(city.name_fr)}</p>
              <p class="addr"><strong>Quartier / Ville :</strong> ${esc(locLabel)}</p>
              <p class="addr"><strong>Téléphone :</strong> ${telClean ? `<a href="tel:${esc(telClean)}" class="num">${esc(p.phone)}</a>` : "Non renseigné"}</p>
              <p class="addr"><strong>Catégorie :</strong> Parapharmacie · Dermo-cosmétique &amp; Bien-être (hors médicaments)</p>
              <p class="addr"><strong>GPS / Maps :</strong> ${p.lat != null ? `<span class="num">${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</span> · ` : ""}<a href="${esc(p.google_maps_url)}" target="_blank" rel="noopener noreferrer">Ouvrir Google Maps</a></p>
            </section>
            <div class="notice" style="background:var(--pa-s);border-color:#D8C8F6;"><strong>Espace Parapharmacie (Loi 17-04) :</strong> Vous gérez <strong>${esc(p.name)}</strong> ? <a href="/partenaires-parapharmacie/?shop=${encodeURIComponent(p.name)}&city=${encodeURIComponent(city.name_fr)}">Activez votre fiche vérifiée et bouton WhatsApp dès 290 DH/mois</a>.</div>
            ${siblingParas.length ? `<h2>Autres parapharmacies à ${esc(city.name_fr)}</h2><div class="grid">${siblingParas.map((s) => renderCard({ ...s, category: "parapharmacy", name_ar: "" }, nationalParaProfilePathById.get(s.id), false, null, city.name_fr, city.name_ar)).join("")}</div>` : ""}
            ${cityGardes.length ? `<h2>Pharmacies de garde à ${esc(city.name_fr)} aujourd'hui (${esc(gardeDate)})</h2><div class="grid">${cityGardes.map((g) => renderCityGardeCard(g, city.name_fr, city.name_ar, false)).join("")}</div>` : ""}
          </div>
        </main>`;

        writePage(
          `${pPath.replace(/^\/+/, "")}index.html`,
          renderShell({
            lang: "fr",
            dir: "ltr",
            title: `${p.name} (${locLabel}) — Parapharmacie · Adresse, Téléphone & Plan`,
            description: `${p.name} à ${locLabel} : ${rec.address}.${p.phone ? ` Tél : ${p.phone}.` : ""} Itinéraire Google Maps et Waze.`,
            canonicalPath: pPath,
            altFrPath: pPath,
            altArPath: null,
            schemas: [buildEstablishmentSchema(rec, canonical, city.name_fr), pBc],
            bodyHtml: pBody,
            gardeDate,
          })
        );
        sitemapParapharmacies.push(canonical);
      }
    }
  }

  // ------------------------------------------------------------------
  // 5. Upgrade Root dist/index.html (Canonical, OG, hreflang, JSON-LD, <noscript> SEO graph)
  // ------------------------------------------------------------------
  const rootPath = path.join(DIST_DIR, "index.html");
  let rootHtml = fs.readFileSync(rootPath, "utf-8");
  const rootSeoHead = `  <link rel="canonical" href="${SITE_URL}/" />
  <link rel="alternate" hreflang="fr-MA" href="${SITE_URL}/" />
  <link rel="alternate" hreflang="ar-MA" href="${SITE_URL}/ar/pharmacies-de-garde/casablanca/" />
  <link rel="alternate" hreflang="x-default" href="${SITE_URL}/" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${esc(BRAND_FR)}" />
  <meta property="og:title" content="${esc(BRAND_FR)} · Pharmacies de Garde (${gardes.length}) &amp; Parapharmacies à Casablanca" />
  <meta property="og:description" content="Carte interactive et annuaire vérifié des ${gardes.length} pharmacies de garde (${dateFr}), ${paras.length} parapharmacies et ${pharmas.length} officines à Casablanca par quartier." />
  <meta property="og:url" content="${SITE_URL}/" />
  <meta property="og:locale" content="fr_MA" />
  <meta name="twitter:card" content="summary" />
  <script type="application/ld+json">${jsonLdSafe({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: BRAND_FR,
    alternateName: BRAND_AR,
    url: `${SITE_URL}/`,
    inLanguage: ["fr-MA", "ar-MA"],
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  })}</script>
  <script type="application/ld+json">${jsonLdSafe({
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Pharmacies de garde Casablanca (${gardeDate})`,
    numberOfItems: gardes.length,
    itemListElement: gardes.slice(0, 20).map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: r.name,
      url: `${SITE_URL}${profilePathById.get(r.id)}`,
    })),
  })}</script>`;

  const noscriptBlock = `<noscript>
    <main style="max-width:960px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif">
      <h1>Pharmacies de garde et parapharmacies à Casablanca &amp; au Maroc (${esc(dateFr)})</h1>
      <p>${gardes.length} pharmacies de garde à Casablanca (${totalNationalGarde} dans 16 villes du Maroc), ${paras.length} parapharmacies et ${pharmas.length} pharmacies.</p>
      <nav aria-label="Villes du Maroc et quartiers de Casablanca">
        <h2>Accès direct Maroc &amp; Casablanca</h2>
        <p><a href="/pharmacies-de-garde/maroc/">Pharmacies de garde Maroc (16 villes)</a> · <a href="/ar/pharmacies-de-garde/maroc/">صيدليات الحراسة المغرب</a> · <a href="/pharmacies-de-garde/casablanca/">Pharmacies de garde Casablanca</a> · <a href="/ar/pharmacies-de-garde/casablanca/">صيدليات الحراسة الدار البيضاء</a> · <a href="/parapharmacies/maroc/">Parapharmacies Maroc (${totalAllParas})</a> · <a href="/ar/parapharmacies/maroc/">بارافارماسي المغرب</a> · <a href="/parapharmacies/casablanca/">Parapharmacies Casablanca</a> · <a href="/urgences-casablanca/">Urgences 141</a> · <a href="/partenaires-parapharmacie/">Partenaires Parapharmacies</a> · <a href="/ar/partenaires-parapharmacie/">شركاء البارافارماسي</a></p>
        <ul>${nationalCities.map((c) => `<li><a href="/pharmacies-de-garde/${c.slug}/">Pharmacies de garde ${esc(c.name_fr)} (${c.garde_count})</a> (<a href="/ar/pharmacies-de-garde/${c.slug}/">${esc(c.name_ar)}</a>)</li>`).join("")}</ul>
        <ul>${namedQuartiers.map((q) => `<li><a href="/pharmacies-de-garde/casablanca/${slugify(q)}/">Pharmacie de garde ${esc(q)} Casablanca</a> (<a href="/ar/pharmacies-de-garde/casablanca/${slugify(q)}/">${esc(QUARTIER_AR[q] || q)}</a>)</li>`).join("")}</ul>
      </nav>
    </main>
  </noscript>`;

  if (!rootHtml.includes('rel="canonical"')) {
    rootHtml = rootHtml.replace("</head>", `${rootSeoHead}\n</head>`);
  }
  if (!rootHtml.includes("<noscript>")) {
    rootHtml = rootHtml.replace('<div id="root"></div>', `<div id="root"></div>\n  ${noscriptBlock}`);
  }
  fs.writeFileSync(rootPath, rootHtml, "utf-8");

  // ------------------------------------------------------------------
  // 6. Generate Split Sitemaps + robots.txt
  // ------------------------------------------------------------------
  function buildUrlset(urls, priority, changefreq) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${esc(u)}</loc><lastmod>${gardeDate}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`)
      .join("\n")}\n</urlset>\n`;
  }

  writePage("sitemaps/sitemap-hubs.xml", buildUrlset(sitemapHubs, "1.0", "daily"));
  writePage("sitemaps/sitemap-cities.xml", buildUrlset(sitemapCities, "0.95", "daily"));
  writePage("sitemaps/sitemap-quartiers.xml", buildUrlset(sitemapQuartiers, "0.9", "daily"));
  writePage("sitemaps/sitemap-parapharmacies.xml", buildUrlset(sitemapParapharmacies, "0.7", "weekly"));
  writePage("sitemaps/sitemap-pharmacies.xml", buildUrlset(sitemapPharmacies, "0.6", "weekly"));

  const sitemapIndex = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
    "sitemaps/sitemap-hubs.xml",
    "sitemaps/sitemap-cities.xml",
    "sitemaps/sitemap-quartiers.xml",
    "sitemaps/sitemap-parapharmacies.xml",
    "sitemaps/sitemap-pharmacies.xml",
  ]
    .map((p) => `  <sitemap><loc>${SITE_URL}/${p}</loc><lastmod>${gardeDate}</lastmod></sitemap>`)
    .join("\n")}\n</sitemapindex>\n`;
  writePage("sitemap.xml", sitemapIndex);

  const robotsTxt = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
  writePage("robots.txt", robotsTxt);

  const totalUrls =
    sitemapHubs.length +
    sitemapCities.length +
    sitemapQuartiers.length +
    sitemapParapharmacies.length +
    sitemapPharmacies.length;
  console.log(
    `[SEO BUILD OK] site=${SITE_URL} garde_date=${gardeDate} | hubs=${sitemapHubs.length} cities_fr_ar=${sitemapCities.length} quartiers_fr_ar=${sitemapQuartiers.length} paras=${sitemapParapharmacies.length} pharmas=${sitemapPharmacies.length} TOTAL_URLS=${totalUrls}`
  );
}

main();
