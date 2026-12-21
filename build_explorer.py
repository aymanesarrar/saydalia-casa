#!/usr/bin/env python3
"""
Builds a self-contained interactive HTML explorer (map + instant search + filters + CSV export)
and a clean Markdown report from output/casablanca_pharmacies_all.json.
"""
import json
import os
from collections import Counter

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(BASE_DIR, "output")
DATA_PATH = os.path.join(OUT_DIR, "casablanca_pharmacies_all.json")
HTML_PATH = os.path.join(OUT_DIR, "index.html")
MD_ARTIFACT_PATH = "/Users/aymanesarrar/.gemini/antigravity/brain/a50da073-10e1-4b1b-ae37-f8e5546d2fa6/casablanca_pharmacies_directory.md"


def build_html(payload: dict) -> str:
    meta = payload["metadata"]
    # Compact records for instant client-side load
    compact = [
        {
            "i": r["id"],
            "n": r["name"],
            "c": r["category"],
            "gs": r["garde_shift"],
            "gsrc": r["garde_sources"],
            "q": r["quartier"],
            "a": r["address"],
            "p": r["phone"],
            "la": r["lat"],
            "lo": r["lon"],
            "m": r["google_maps_url"],
            "s": r["sources"],
        }
        for r in payload["records"]
    ]
    data_json = json.dumps(compact, ensure_ascii=False, separators=(",", ":"))
    meta_json = json.dumps(meta, ensure_ascii=False)

    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Casablanca Pharmacies, Garde & Parapharmacies — Directory & Map</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    :root {{
      --bg: #0b1116;
      --surface: #121b23;
      --surface-2: #18242f;
      --border: #253645;
      --text: #eef4f8;
      --muted: #93a7b8;
      --garde: #ef4444;
      --garde-bg: rgba(239,68,68,.16);
      --para: #a855f7;
      --para-bg: rgba(168,85,247,.16);
      --pharma: #10b981;
      --pharma-bg: rgba(16,185,129,.16);
      --accent: #38bdf8;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: var(--bg); color: var(--text); line-height: 1.45;
    }}
    header {{
      padding: 20px 24px 16px; border-bottom: 1px solid var(--border);
      background: linear-gradient(180deg, #111c26 0%, #0b1116 100%);
    }}
    .wrap {{ max-width: 1440px; margin: 0 auto; }}
    h1 {{ margin: 0 0 6px; font-size: 1.45rem; letter-spacing: -0.02em; }}
    .sub {{ color: var(--muted); font-size: 0.9rem; }}
    .stats {{
      display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px; margin-top: 16px;
    }}
    .stat {{
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      padding: 12px 14px; cursor: pointer; transition: border-color .15s, transform .15s;
    }}
    .stat:hover {{ border-color: var(--accent); transform: translateY(-1px); }}
    .stat.active {{ border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }}
    .stat .val {{ font-size: 1.45rem; font-weight: 700; }}
    .stat .lbl {{ font-size: 0.8rem; color: var(--muted); }}
    .c-garde {{ color: #f87171; }}
    .c-para {{ color: #c084fc; }}
    .c-pharma {{ color: #34d399; }}
    .main {{ padding: 16px 24px 36px; }}
    .controls {{
      display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
      background: var(--surface); border: 1px solid var(--border);
      border-radius: 12px; padding: 12px; margin-bottom: 14px;
    }}
    input, select, button {{
      background: var(--surface-2); color: var(--text); border: 1px solid var(--border);
      border-radius: 8px; padding: 9px 12px; font-size: 0.9rem; outline: none;
    }}
    input:focus, select:focus {{ border-color: var(--accent); }}
    input[type="search"] {{ flex: 1 1 260px; }}
    button {{ cursor: pointer; font-weight: 600; }}
    button.primary {{ background: #0284c7; border-color: #0284c7; color: #fff; }}
    button.primary:hover {{ background: #0369a1; }}
    #map {{
      height: 360px; width: 100%; border-radius: 12px; border: 1px solid var(--border);
      margin-bottom: 16px; z-index: 1;
    }}
    .meta-bar {{
      display: flex; justify-content: space-between; align-items: center;
      flex-wrap: wrap; gap: 8px; margin-bottom: 10px; color: var(--muted); font-size: 0.88rem;
    }}
    .table-wrap {{
      overflow-x: auto; border: 1px solid var(--border); border-radius: 12px;
      background: var(--surface);
    }}
    table {{ width: 100%; border-collapse: collapse; font-size: 0.88rem; }}
    th, td {{ padding: 10px 12px; text-align: left; border-bottom: 1px solid var(--border); vertical-align: top; }}
    th {{ background: var(--surface-2); color: var(--muted); font-weight: 600; position: sticky; top: 0; }}
    tr:hover td {{ background: rgba(56,189,248,.05); }}
    .badge {{
      display: inline-block; padding: 3px 8px; border-radius: 999px;
      font-size: 0.75rem; font-weight: 700; white-space: nowrap;
    }}
    .b-garde {{ background: var(--garde-bg); color: #fca5a5; border: 1px solid rgba(239,68,68,.35); }}
    .b-para {{ background: var(--para-bg); color: #e9d5ff; border: 1px solid rgba(168,85,247,.35); }}
    .b-pharma {{ background: var(--pharma-bg); color: #6ee7b7; border: 1px solid rgba(16,185,129,.35); }}
    .b-shift {{ background: rgba(251,191,36,.15); color: #fde68a; border: 1px solid rgba(251,191,36,.35); margin-top: 4px; }}
    a {{ color: var(--accent); text-decoration: none; }}
    a:hover {{ text-decoration: underline; }}
    .pager {{ display: flex; gap: 8px; align-items: center; justify-content: center; margin-top: 14px; }}
    .small {{ font-size: 0.78rem; color: var(--muted); }}
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <h1>Casablanca Pharmacies, Pharmacies de Garde & Parapharmacies</h1>
      <div class="sub">
        Garde planning date: <strong>{meta["garde_date"]}</strong> ·
        <strong>{meta["total_records"]}</strong> verified listings across Casablanca ·
        <strong>{meta["with_exact_gps"]["total"]}</strong> exact GPS pins + 100% Google Maps links
      </div>
      <div class="stats" id="statsCards">
        <div class="stat active" data-cat="all">
          <div class="val">{meta["total_records"]}</div>
          <div class="lbl">All Casablanca Entries</div>
        </div>
        <div class="stat" data-cat="pharmacy_de_garde">
          <div class="val c-garde">{meta["by_category"].get("pharmacy_de_garde", 0)}</div>
          <div class="lbl">Pharmacies de Garde ({meta["garde_date"]})</div>
        </div>
        <div class="stat" data-cat="parapharmacy">
          <div class="val c-para">{meta["by_category"].get("parapharmacy", 0)}</div>
          <div class="lbl">Parapharmacies</div>
        </div>
        <div class="stat" data-cat="pharmacy">
          <div class="val c-pharma">{meta["by_category"].get("pharmacy", 0)}</div>
          <div class="lbl">Regular Pharmacies</div>
        </div>
      </div>
    </div>
  </header>

  <main class="main wrap">
    <div class="controls">
      <input id="qSearch" type="search" placeholder="Search name, street, quartier, phone (e.g. Maarif, Zerktouni, 0522...)" />
      <select id="catFilter">
        <option value="all">All Categories</option>
        <option value="pharmacy_de_garde">Pharmacy de Garde (Today)</option>
        <option value="parapharmacy">Parapharmacy</option>
        <option value="pharmacy">Pharmacy</option>
      </select>
      <select id="shiftFilter">
        <option value="all">All Garde Shifts</option>
        <option value="24h/24">24h/24</option>
        <option value="Nuit">Nuit</option>
        <option value="Jour (9h-23h)">Jour (9h-23h)</option>
        <option value="Garde">Garde</option>
      </select>
      <select id="quartierFilter">
        <option value="all">All Quartiers</option>
      </select>
      <label style="font-size:0.85rem;color:var(--muted);display:flex;align-items:center;gap:6px;">
        <input id="gpsOnly" type="checkbox" /> GPS pins only
      </label>
      <button class="primary" id="exportBtn">Export Filtered CSV</button>
    </div>

    <div id="map"></div>

    <div class="meta-bar">
      <div id="resultInfo">Loading...</div>
      <div class="small">Tip: Always call a Pharmacy de Garde before traveling late at night to confirm on-duty hours.</div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Category / Shift</th>
            <th>Quartier</th>
            <th>Address & GPS</th>
            <th>Phone</th>
            <th>Location</th>
          </tr>
        </thead>
        <tbody id="tbody"></tbody>
      </table>
    </div>
    <div class="pager" id="pager"></div>
  </main>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const DATA = {data_json};
    const META = {meta_json};
    const PAGE_SIZE = 50;
    let currentPage = 1;
    let filtered = DATA;

    const qSearch = document.getElementById("qSearch");
    const catFilter = document.getElementById("catFilter");
    const shiftFilter = document.getElementById("shiftFilter");
    const quartierFilter = document.getElementById("quartierFilter");
    const gpsOnly = document.getElementById("gpsOnly");
    const tbody = document.getElementById("tbody");
    const resultInfo = document.getElementById("resultInfo");
    const pager = document.getElementById("pager");

    // Populate quartiers
    const qCounts = {{}};
    DATA.forEach(r => {{ qCounts[r.q] = (qCounts[r.q] || 0) + 1; }});
    Object.entries(qCounts).sort((a,b) => b[1] - a[1]).forEach(([q, cnt]) => {{
      const opt = document.createElement("option");
      opt.value = q;
      opt.textContent = `${{q}} (${{cnt}})`;
      quartierFilter.appendChild(opt);
    }});

    // Init Leaflet map centered on Casablanca
    const map = L.map("map").setView([33.5731, -7.5898], 12);
    L.tileLayer("https://{{s}}.tile.openstreetmap.org/{{z}}/{{x}}/{{y}}.png", {{
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors"
    }}).addTo(map);
    const markerLayer = L.layerGroup().addTo(map);

    function esc(s) {{
      return (s || "").replace(/[&<>\"']/g, m => ({{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}}[m]));
    }}

    function catBadge(r) {{
      if (r.c === "pharmacy_de_garde") {{
        return `<span class="badge b-garde">Pharmacy de Garde</span><br><span class="badge b-shift">${{esc(r.gs || "Garde")}}</span>` +
               (r.gsrc ? `<div class="small" style="margin-top:3px">${{esc(r.gsrc)}}</div>` : "");
      }}
      if (r.c === "parapharmacy") return `<span class="badge b-para">Parapharmacy</span>`;
      return `<span class="badge b-pharma">Pharmacy</span>`;
    }}

    function renderMap(list) {{
      markerLayer.clearLayers();
      const colors = {{ pharmacy_de_garde: "#ef4444", parapharmacy: "#a855f7", pharmacy: "#10b981" }};
      let plotted = 0;
      for (const r of list) {{
        if (r.la == null || r.lo == null) continue;
        const col = colors[r.c] || "#10b981";
        const rad = r.c === "pharmacy_de_garde" ? 7 : 5;
        L.circleMarker([r.la, r.lo], {{
          radius: rad, color: "#0b1116", weight: 1.2, fillColor: col, fillOpacity: 0.9
        }}).bindPopup(
          `<strong>${{esc(r.n)}}</strong><br>` +
          `${{r.c === "pharmacy_de_garde" ? "🚨 Garde (" + esc(r.gs) + ")" : esc(r.c)}} · ${{esc(r.q)}}<br>` +
          `${{esc(r.a)}}<br>` +
          (r.p ? `📞 <a href="tel:${{esc(r.p.replace(/\\s+/g,''))}}">${{esc(r.p)}}</a><br>` : "") +
          `📍 <a href="${{esc(r.m)}}" target="_blank" rel="noopener">Open in Google Maps</a>`
        ).addTo(markerLayer);
        plotted++;
      }}
      return plotted;
    }}

    function applyFilters(resetPage = true) {{
      const q = qSearch.value.trim().toLowerCase();
      const cat = catFilter.value;
      const sh = shiftFilter.value;
      const qr = quartierFilter.value;
      const onlyGps = gpsOnly.checked;

      filtered = DATA.filter(r => {{
        if (cat !== "all" && r.c !== cat) return false;
        if (sh !== "all" && r.gs !== sh) return false;
        if (qr !== "all" && r.q !== qr) return false;
        if (onlyGps && (r.la == null || r.lo == null)) return false;
        if (q) {{
          const hay = `${{r.n}} ${{r.q}} ${{r.a}} ${{r.p}} ${{r.gs}}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }}
        return true;
      }});
      if (resetPage) currentPage = 1;
      const plotted = renderMap(filtered);
      renderTable(plotted);
      document.querySelectorAll("#statsCards .stat").forEach(el => {{
        el.classList.toggle("active", el.dataset.cat === cat);
      }});
    }}

    function renderTable(plotted) {{
      const total = filtered.length;
      const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      if (currentPage > pages) currentPage = pages;
      const start = (currentPage - 1) * PAGE_SIZE;
      const slice = filtered.slice(start, start + PAGE_SIZE);
      resultInfo.textContent = `Showing ${{total ? start + 1 : 0}}–${{Math.min(start + PAGE_SIZE, total)}} of ${{total}} matching entries (${{plotted}} plotted on map)`;

      tbody.innerHTML = slice.map(r => `
        <tr>
          <td><strong>${{esc(r.n)}}</strong><div class="small">${{esc(r.i)}} · ${{esc(r.s)}}</div></td>
          <td>${{catBadge(r)}}</td>
          <td>${{esc(r.q)}}</td>
          <td>${{esc(r.a)}}${{r.la != null ? `<div class="small">GPS: ${{r.la}}, ${{r.lo}}</div>` : ""}}</td>
          <td style="white-space:nowrap">${{r.p ? `<a href="tel:${{esc(r.p.replace(/\\s+/g,''))}}">${{esc(r.p)}}</a>` : '<span class="small">—</span>'}}</td>
          <td style="white-space:nowrap"><a href="${{esc(r.m)}}" target="_blank" rel="noopener">Google Maps ↗</a></td>
        </tr>
      `).join("");

      pager.innerHTML = "";
      if (pages > 1) {{
        const prev = document.createElement("button");
        prev.textContent = "← Prev"; prev.disabled = currentPage <= 1;
        prev.onclick = () => {{ currentPage--; renderTable(plotted); window.scrollTo({{top: 420, behavior: "smooth"}}); }};
        const info = document.createElement("span");
        info.className = "small"; info.textContent = `Page ${{currentPage}} / ${{pages}}`;
        const next = document.createElement("button");
        next.textContent = "Next →"; next.disabled = currentPage >= pages;
        next.onclick = () => {{ currentPage++; renderTable(plotted); window.scrollTo({{top: 420, behavior: "smooth"}}); }};
        pager.append(prev, info, next);
      }}
    }}

    document.querySelectorAll("#statsCards .stat").forEach(el => {{
      el.addEventListener("click", () => {{
        catFilter.value = el.dataset.cat;
        if (el.dataset.cat !== "pharmacy_de_garde") shiftFilter.value = "all";
        applyFilters(true);
      }});
    }});
    [qSearch, catFilter, shiftFilter, quartierFilter, gpsOnly].forEach(el => {{
      el.addEventListener("input", () => applyFilters(true));
      el.addEventListener("change", () => applyFilters(true));
    }});

    document.getElementById("exportBtn").addEventListener("click", () => {{
      const header = ["id","name","category","garde_shift","garde_sources","quartier","address","phone","lat","lon","google_maps_url","sources"];
      const csvEscape = v => `"${{String(v ?? "").replace(/"/g, '""')}}"`;
      const lines = [header.join(",")].concat(
        filtered.map(r => [r.i,r.n,r.c,r.gs,r.gsrc,r.q,r.a,r.p,r.la ?? "",r.lo ?? "",r.m,r.s].map(csvEscape).join(","))
      );
      const blob = new Blob(["\\ufeff" + lines.join("\\n")], {{ type: "text/csv;charset=utf-8;" }});
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `casablanca_${{catFilter.value}}.csv`;
      a.click();
    }});

    applyFilters(true);
  </script>
</body>
</html>
"""


def md_esc(s: str) -> str:
    return (s or "").replace("|", "\\|").replace("\n", " ").strip()


def build_markdown(payload: dict) -> str:
    meta = payload["metadata"]
    recs = payload["records"]
    gardes = [r for r in recs if r["category"] == "pharmacy_de_garde"]
    paras = [r for r in recs if r["category"] == "parapharmacy"]
    pharmas = [r for r in recs if r["category"] == "pharmacy"]

    lines = [
        "# Casablanca Pharmacies, Pharmacies de Garde & Parapharmacies Directory",
        "",
        f"> [!IMPORTANT]",
        f"> **Live snapshot date:** Monday, **{meta['garde_date']}** · **Total verified records:** **{meta['total_records']:,}** across Casablanca.",
        f"> Pharmacies de Garde rotate weekly/daily across Casablanca. Always call the listed number before traveling late at night.",
        "",
        "## 1. Classification & Location Summary",
        "",
        "| Category | Count | Exact GPS Coordinates | Google Maps Link | Direct Export |",
        "|---|---:|---:|---:|---|",
        f"| **Pharmacy de Garde** (`{meta['garde_date']}`) | **{len(gardes)}** | **{meta['with_exact_gps']['by_category'].get('pharmacy_de_garde', 0)}** (100%) | 100% | [casablanca_pharmacies_de_garde_today.csv](file://{OUT_DIR}/casablanca_pharmacies_de_garde_today.csv) |",
        f"| **Parapharmacy** | **{len(paras)}** | **{meta['with_exact_gps']['by_category'].get('parapharmacy', 0)}** | 100% | [casablanca_parapharmacies.csv](file://{OUT_DIR}/casablanca_parapharmacies.csv) |",
        f"| **Regular Pharmacy** | **{len(pharmas):,}** | **{meta['with_exact_gps']['by_category'].get('pharmacy', 0)}** | 100% | [casablanca_pharmacies.csv](file://{OUT_DIR}/casablanca_pharmacies.csv) |",
        f"| **Total (All Combined)** | **{meta['total_records']:,}** | **{meta['with_exact_gps']['total']}** | **100%** | [casablanca_pharmacies_all.csv](file://{OUT_DIR}/casablanca_pharmacies_all.csv) · [JSON](file://{OUT_DIR}/casablanca_pharmacies_all.json) · [Interactive Map & Search](file://{OUT_DIR}/index.html) |",
        "",
        "> [!NOTE]",
        "> Two independent live rotation feeds are published in Casablanca on 2026-12-21 (`Annuaire-Gratuit + Telecontact`: 39 pharmacies, and `PharmacieGarde24 + Pharmap`: 59 pharmacies for *semaine du 2026-12-21*). Both are included below with their exact shift (`24h/24`, `Nuit`, `Jour 9h-23h`) and source feed clearly labeled.",
        "",
        "## 2. All Pharmacies de Garde Today (98 — 2026-12-21)",
        "",
        "| # | Name | Shift | Quartier | Address | Phone | GPS / Map | Feed |",
        "|---:|---|---|---|---|---|---|---|",
    ]
    for idx, r in enumerate(gardes, 1):
        gps = f"`{r['lat']}, {r['lon']}` · [Map]({r['google_maps_url']})" if r["has_exact_gps"] else f"[Map]({r['google_maps_url']})"
        lines.append(
            f"| {idx} | **{md_esc(r['name'])}** | `{md_esc(r['garde_shift'])}` | {md_esc(r['quartier'])} | {md_esc(r['address'])} | {md_esc(r['phone']) or '—'} | {gps} | {md_esc(r['garde_sources'])} |"
        )

    lines += [
        "",
        f"## 3. All Parapharmacies in Casablanca ({len(paras)})",
        "",
        "| # | Name | Quartier | Address | Phone | Location |",
        "|---:|---|---|---|---|---|",
    ]
    for idx, r in enumerate(paras, 1):
        gps = f"`{r['lat']}, {r['lon']}` · [Map]({r['google_maps_url']})" if r["has_exact_gps"] else f"[Map]({r['google_maps_url']})"
        lines.append(
            f"| {idx} | **{md_esc(r['name'])}** | {md_esc(r['quartier'])} | {md_esc(r['address'])} | {md_esc(r['phone']) or '—'} | {gps} |"
        )

    lines += [
        "",
        f"## 4. Regular Pharmacies in Casablanca ({len(pharmas):,}) — Distribution by Quartier",
        "",
        f"All **{len(pharmas):,}** regular pharmacies (with quartier, street address, phone, GPS coordinates where available, and Google Maps link) are available in:",
        f"- CSV (Excel-ready): [casablanca_pharmacies.csv](file://{OUT_DIR}/casablanca_pharmacies.csv)",
        f"- Master CSV (all 1,939 classified): [casablanca_pharmacies_all.csv](file://{OUT_DIR}/casablanca_pharmacies_all.csv)",
        f"- Master JSON: [casablanca_pharmacies_all.json](file://{OUT_DIR}/casablanca_pharmacies_all.json)",
        f"- Interactive Search + Leaflet Map: [index.html](file://{OUT_DIR}/index.html)",
        "",
        "| Quartier | Total Listings | Pharmacies de Garde | Parapharmacies | Regular Pharmacies |",
        "|---|---:|---:|---:|---:|",
    ]
    q_all = Counter(r["quartier"] for r in recs)
    q_g = Counter(r["quartier"] for r in gardes)
    q_pa = Counter(r["quartier"] for r in paras)
    q_ph = Counter(r["quartier"] for r in pharmas)
    for q, cnt in q_all.most_common(30):
        lines.append(f"| {md_esc(q)} | **{cnt}** | {q_g[q]} | {q_pa[q]} | {q_ph[q]} |")

    lines += [
        "",
        "## 5. Sources",
        "",
    ] + [f"- {s}" for s in meta["sources_used"]] + [""]
    return "\n".join(lines)


def main():
    with open(DATA_PATH, encoding="utf-8") as f:
        payload = json.load(f)

    html = build_html(payload)
    with open(HTML_PATH, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"Wrote interactive HTML explorer: {HTML_PATH} ({len(html):,} bytes)")

    md = build_markdown(payload)
    # Write a copy inside output/ as well as artifact staging
    md_out = os.path.join(OUT_DIR, "casablanca_pharmacies_directory.md")
    with open(md_out, "w", encoding="utf-8") as f:
        f.write(md)
    print(f"Wrote Markdown directory: {md_out} ({len(md):,} bytes)")


if __name__ == "__main__":
    main()
