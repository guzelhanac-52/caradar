/* Caradar — OSM haritası üzerinde kişisel radar/tehlike uyarıları. Şeritgöz mantığından türetildi. */
"use strict";
{
/* ---------- yardımcılar ---------- */
const $ = id => document.getElementById(id);
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtD = d => d < 1000 ? `${Math.max(0, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1).replace(".", ",")} km`;
const adiff = (a, b) => ((b - a + 540) % 360) - 180;
function dist(a, b, c, d) { const k = Math.cos(((a + c) / 2) * D2R); const x = (d - b) * k * 111320, y = (c - a) * 110540; return Math.hypot(x, y); }
function brg(a, b, c, d) { const k = Math.cos(((a + c) / 2) * D2R); return (Math.atan2((d - b) * k, c - a) * R2D + 360) % 360; }
const store = {
  get(k, def) { try { const v = localStorage.getItem("yr." + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem("yr." + k, JSON.stringify(v)); } catch (e) { toast("Kaydedilemedi: telefonun depolama alanı dolu olabilir."); } }
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => { const d = new Date(); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };

/* ---------- ikonlar ve uyarı türleri ---------- */
const tri = inner => `<svg viewBox="0 0 40 40"><path d="M20 3.5 37.5 35h-35z" fill="#fff" stroke="#d92d2f" stroke-width="3.6" stroke-linejoin="round"/>${inner}</svg>`;
const S = 'fill="none" stroke="#111" stroke-linecap="round" stroke-linejoin="round"';
const IC = {
  radar: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#ef4d4f"/><rect x="7.5" y="14" width="17.5" height="12" rx="2.5" fill="#fff"/><path d="M25 18l7.5-3.6v11.2L25 22z" fill="#fff"/><circle cx="16.2" cy="20" r="3.6" fill="#ef4d4f"/></svg>',
  polis: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#1d5bb8"/><path d="M20 7.5l10 4v7.5c0 6.5-4.4 11-10 13-5.6-2-10-6.5-10-13v-7.5z" fill="#fff"/><path d="M20 13.2l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#1d5bb8"/></svg>',
  kasis: tri(`<path d="M9 29h6.5q4.5-9 9 0H31" ${S} stroke-width="2.8"/>`),
  cukur: tri(`<path d="M9 25h22" ${S} stroke-width="2.4"/><path d="M14.5 25q5.5 7 11 0" fill="#111"/>`),
  viraj: tri(`<path d="M17 31v-5c0-4.5 6-5 6-9.5V13" ${S} stroke-width="2.8"/><path d="M19.6 15.8 23 12.4l3.4 3.4" ${S} stroke-width="2.8"/>`),
  okul: tri(`<circle cx="16" cy="16.5" r="2.2" fill="#111"/><path d="M16 19.5v5.5l-2.6 5M16 25l2.6 5M12.8 21.8H19" ${S} stroke-width="2.2"/><circle cx="24.6" cy="19" r="1.9" fill="#111"/><path d="M24.6 21.5v4.5l-2.1 4M24.6 26l2.1 4M22 23.3h5.2" ${S} stroke-width="2"/>`),
  kaza: tri('<path d="M20 14v9.5" stroke="#111" stroke-width="3.4" stroke-linecap="round"/><circle cx="20" cy="28.8" r="2.1" fill="#111"/>'),
  avg: '<svg viewBox="0 0 40 40"><rect x="1.5" y="8" width="37" height="24" rx="5" fill="#f3b13a"/><path d="M7 26l7-9 6 5 6-8 7 11" stroke="#111" stroke-width="2.8" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  avgEnd: '<svg viewBox="0 0 40 40"><rect x="1.5" y="8" width="37" height="24" rx="5" fill="#f3b13a"/><text x="20" y="25.5" font-size="12" font-weight="700" font-family="Arial" text-anchor="middle" fill="#111">SON</text></svg>',
  isik: '<svg viewBox="0 0 40 40"><rect x="12" y="2" width="16" height="36" rx="5" fill="#2b2f33" stroke="#666"/><circle cx="20" cy="10" r="4.2" fill="#ef4d4f"/><circle cx="20" cy="20" r="4.2" fill="#f3b13a"/><circle cx="20" cy="30" r="4.2" fill="#3fbf7f"/></svg>'
};
const T = {
  radar: { ad: "Radar", ic: IC.radar, range: 900, say: [600, 250], hot: 400, lim: true, cam: 1 },
  polis: { ad: "Polis noktası", kisa: "Polis", ic: IC.polis, range: 900, say: [600, 250], hot: 400 },
  kasis: { ad: "Kasis", ic: IC.kasis, range: 300, say: [200], hot: 150 },
  cukur: { ad: "Çukur / bozuk yol", kisa: "Çukur", ic: IC.cukur, range: 300, say: [200], hot: 150 },
  viraj: { ad: "Tehlikeli viraj", kisa: "Viraj", ic: IC.viraj, range: 450, say: [300], hot: 200, lim: true },
  okul: { ad: "Okul geçidi", kisa: "Okul", ic: IC.okul, range: 450, say: [300], hot: 200, lim: true },
  kaza: { ad: "Tehlike", ic: IC.kaza, range: 450, say: [300], hot: 200 },
  avg: { ad: "Ortalama hız koridoru", kisa: "Koridor", ic: IC.avg, range: 900, say: [600], hot: 400, lim: true, two: 1, cam: 1 },
  // OSM kaynaklı (yalnız okunur)
  osmcam: { ad: "Radar (OSM)", ic: IC.radar, range: 900, say: [600, 250], hot: 400, cam: 1 },
  osmbump: { ad: "Kasis (OSM)", ic: IC.kasis, range: 250, say: [150], hot: 120 },
  isik: { ad: "Trafik ışığı", ic: IC.isik, range: 250, say: [], hot: 150 }
};
const USER_TYPES = ["radar", "polis", "kasis", "cukur", "viraj", "okul", "kaza", "avg"];
const QUICK = ["radar", "polis", "kasis", "cukur", "kaza"];

/* ---------- durum ---------- */
const DEF_SET = { theme: "auto", tol: 6, osm: true, sig: true, bump: true, lanes: true, sound: false, simV: 50, up: "hdg", tilt: true };
let set = Object.assign({}, DEF_SET, store.get("set", {}));
let points = store.get("points", []);
if (!Array.isArray(points)) points = [];
let osmNodes = store.get("osmNodes", []); // [id, lat, lon, kind, maxspeed|null, dir|null]
if (!Array.isArray(osmNodes)) osmNodes = [];
let resumeAsked = false, pos = null, posView = null, prevFix = null, follow = true, manualZoom = null, progMove = false;
let simRun = null; // test sürüşü
const spoken = new Map();
let lastBeep = 0, wakeLock = null, audio = null;

/* ---------- harita ---------- */
const last = store.get("last", [39.92, 32.85, 13]);
const map = L.map("map", { rotate: true, bearing: 0, rotateControl: false, touchRotate: false, shiftKeyRotate: false, pitchDrag: false, zoomControl: false, attributionControl: true, zoomSnap: 0.25, tap: true }).setView([last[0], last[1]], last[2] || 13);
map.attributionControl.setPrefix(false);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
const lyUser = L.layerGroup().addTo(map), lyOsm = L.layerGroup().addTo(map), lySim = L.layerGroup().addTo(map);
const meIcon = L.divIcon({ className: "me", iconSize: [44, 44], iconAnchor: [22, 22], html: '<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" fill="#1d5bb8" fill-opacity=".18"/><path d="M22 6 33 36l-11-6-11 6z" fill="#1d5bb8" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg>' });
let meMk = null, accC = null;
const pinIcon = (ic, cls) => L.divIcon({ className: "pin " + (cls || ""), iconSize: cls ? [22, 22] : [30, 30], iconAnchor: cls ? [11, 11] : [15, 15], html: ic });

function applyTheme() {
  const h = new Date().getHours();
  const night = set.theme === "night" || (set.theme === "auto" && (h < 7 || h >= 19));
  document.body.classList.toggle("night", night);
}
applyTheme(); setInterval(applyTheme, 5 * 60 * 1000);

/* ---------- kullanıcı uyarıları ---------- */
function savePoints() { store.set("points", points); drawUser(); }
function ptLabel(p) { const t = T[p.t]; return t.ad + (p.lim ? ` · ${p.lim}` : ""); }
const fresh = new Set(); // bu oturumda eklenenler rota dışında da görünsün
function drawUser() {
  lyUser.clearLayers();
  for (const p of points) {
    if (!T[p.t]) continue;
    if (nav && !fresh.has(p.id) && !onRoute(p.lat, p.lon) && !(p.lat2 != null && onRoute(p.lat2, p.lon2))) continue;
    const mk = L.marker([p.lat, p.lon], { icon: pinIcon(T[p.t].ic), keyboard: false }).addTo(lyUser);
    mk.bindPopup(() => popupFor(p));
    if (p.t === "avg" && p.lat2 != null) {
      L.polyline([[p.lat, p.lon], [p.lat2, p.lon2]], { color: "#f3b13a", weight: 4, dashArray: "8 8", opacity: .9 }).addTo(lyUser);
      L.marker([p.lat2, p.lon2], { icon: pinIcon(IC.avgEnd), keyboard: false }).addTo(lyUser).bindPopup(() => popupFor(p));
    }
  }
}
function popupFor(p) {
  const el = document.createElement("div");
  el.innerHTML = `<b>${esc(ptLabel(p))}</b>${p.note ? `<div>${esc(p.note)}</div>` : ""}<small>${p.dir != null ? "Tek yönde uyarır · " : ""}${esc(p.at || "")}</small><br>`;
  const b1 = document.createElement("button"); b1.textContent = "Düzenle"; b1.onclick = () => { map.closePopup(); openAdd({ edit: p }); };
  const b2 = document.createElement("button"); b2.textContent = "Sil"; b2.style.marginLeft = "6px"; b2.onclick = () => { map.closePopup(); removePoint(p.id); };
  el.append(b1, b2); return el;
}
function removePoint(id) {
  const i = points.findIndex(p => p.id === id); if (i < 0) return;
  const [p] = points.splice(i, 1); savePoints();
  toast(`${T[p.t].kisa || T[p.t].ad} silindi.`, "Geri al", () => { points.push(p); savePoints(); });
}
function quickAdd(t) {
  if (!pos) { toast("Önce konum gelmeli. Haritadan eklemek için “Uyarı ekle”ye bas."); return; }
  if (T[t].two) { const q = posView || pos; openAdd({ lat: q.lat, lon: q.lon, t }); return; }
  const q = posView || pos;
  const p = { id: uid(), t, lat: +q.lat.toFixed(6), lon: +q.lon.toFixed(6), at: today() };
  if (q.hdg != null && q.spd > 3) p.dir = Math.round(q.hdg);
  fresh.add(p.id); points.push(p); savePoints();
  toast(`${T[t].kisa || T[t].ad} eklendi${p.dir != null ? " (bu yön için)" : ""}.`, "Geri al", () => { points = points.filter(x => x.id !== p.id); savePoints(); }, "Düzenle", () => openAdd({ edit: p }));
}

/* ---------- ekleme / düzenleme sayfası ---------- */
let addCtx = null;
function openAdd(ctx) {
  addCtx = ctx; const ed = ctx.edit;
  let sel = ed ? ed.t : (ctx.t || "radar");
  $("hAdd").textContent = ed ? "Uyarıyı düzenle" : "Uyarı ekle";
  const types = $("types");
  types.innerHTML = USER_TYPES.map(t => `<button type="button" class="tp" data-t="${t}" aria-pressed="${t === sel}">${T[t].ic}${esc(T[t].kisa || T[t].ad)}</button>`).join("");
  types.onclick = e => { const b = e.target.closest(".tp"); if (!b) return; sel = b.dataset.t; for (const x of types.children) x.setAttribute("aria-pressed", x === b); upd(); };
  $("iLimit").value = ed && ed.lim ? ed.lim : "";
  $("iNote").value = ed ? ed.note || "" : "";
  const canDir = ed ? ed.dir != null || (pos && pos.hdg != null) : (pos && pos.hdg != null && pos.spd > 3 && dist(pos.lat, pos.lon, ctx.lat, ctx.lon) < 80);
  $("rDir").hidden = !canDir;
  $("iDir").checked = ed ? ed.dir != null : !!canDir;
  $("dirTxt").textContent = ed && ed.dir != null ? "Sadece kaydedildiği yönde uyar" : "Sadece şu anki gidiş yönümde uyar";
  $("aDel").hidden = !ed;
  const upd = () => { $("rLimit").hidden = !T[sel].lim; $("aSave").textContent = T[sel].two && !ed ? "Devam: koridor sonunu seç" : "Kaydet"; };
  upd();
  addCtx.sel = () => sel;
  $("sAdd").hidden = false;
}
$("fAdd").onsubmit = e => {
  e.preventDefault(); const ctx = addCtx; if (!ctx) return;
  const t = ctx.sel(); const lim = parseInt($("iLimit").value, 10); const note = $("iNote").value.trim();
  const p = ctx.edit || { id: uid(), lat: +ctx.lat.toFixed(6), lon: +ctx.lon.toFixed(6), at: today() };
  p.t = t; if (T[t].lim && lim > 0) p.lim = Math.min(200, lim); else delete p.lim;
  if (note) p.note = note; else delete p.note;
  if ($("iDir").checked && !$("rDir").hidden) { if (p.dir == null && pos && pos.hdg != null) p.dir = Math.round(pos.hdg); } else delete p.dir;
  $("sAdd").hidden = true;
  if (T[t].two && p.lat2 == null) {
    startPick("Koridorun bittiği yere artı işaretini getir.", ll => {
      p.lat2 = +ll.lat.toFixed(6); p.lon2 = +ll.lng.toFixed(6);
      if (!ctx.edit) points.push(p); savePoints(); toast("Ortalama hız koridoru eklendi.");
    });
    return;
  }
  if (!T[t].two) { delete p.lat2; delete p.lon2; }
  if (!ctx.edit) { fresh.add(p.id); points.push(p); }
  savePoints(); toast(ctx.edit ? "Güncellendi." : `${T[t].kisa || T[t].ad} eklendi.`);
};
$("aCancel").onclick = () => { $("sAdd").hidden = true; };
$("aDel").onclick = () => { $("sAdd").hidden = true; if (addCtx && addCtx.edit) removePoint(addCtx.edit.id); };

/* ---------- haritada yer seçme ---------- */
let pickCb = null;
function startPick(txt, cb) {
  setFollow(false); applyTilt(false); pickCb = cb; $("pickTxt").textContent = txt;
  $("cross").hidden = false; $("pickbar").hidden = false; $("hud").hidden = true; $("dock").hidden = true;
}
function endPick() { pickCb = null; $("cross").hidden = true; $("pickbar").hidden = true; $("hud").hidden = false; $("dock").hidden = false; }
$("pickOk").onclick = () => { const cb = pickCb; const c = map.getCenter(); endPick(); if (cb) cb(c); };
$("pickCancel").onclick = () => { if (simDraw) { cancelSimDraw(); return; } endPick(); };
map.on("contextmenu", e => { if (pickCb || simDraw) return; openAct(e.latlng); });

/* ---------- OSM verisi (Overpass) ---------- */
const OVP = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
let ways = [], grid = new Map(), wayCenter = null, loading = false, lastTry = 0, ovpIdx = 0, osmState = "";
const CELL = 0.0012; // ~100-130 m
function bbox(lat, lon, m) { const dy = m / 110540, dx = m / (111320 * Math.cos(lat * D2R)); return `${(lat - dy).toFixed(5)},${(lon - dx).toFixed(5)},${(lat + dy).toFixed(5)},${(lon + dx).toFixed(5)}`; }
async function loadArea(lat, lon, force) {
  if (loading || (!force && Date.now() - lastTry < 45000)) return;
  loading = true; lastTry = Date.now(); setOsmState("Yol verisi indiriliyor…");
  const bN = bbox(lat, lon, 8000), bW = bbox(lat, lon, 2500);
  const q = `[out:json][timeout:40];(node["highway"="speed_camera"](${bN});node["highway"="traffic_signals"](${bN});node["traffic_calming"~"^(bump|hump|table|cushion|yes)$"](${bN}););out body;way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](${bW});out body geom;`;
  for (let k = 0; k < OVP.length; k++) {
    const url = OVP[(ovpIdx + k) % OVP.length];
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 45000);
      const r = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ctl.signal });
      clearTimeout(tm);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      ovpIdx = (ovpIdx + k) % OVP.length;
      ingest(j, lat, lon);
      loading = false; return;
    } catch (e) { console.warn("overpass", url, e); }
  }
  loading = false;
  setOsmState(ways.length ? "Yol verisi yenilenemedi; eldeki veri kullanılıyor." : "Yol verisi indirilemedi (internet?). Kendi uyarıların yine çalışır.", true);
}
function ingest(j, lat, lon) {
  const byId = new Map(osmNodes.map(n => [n[0], n]));
  const nw = [];
  for (const e of j.elements || []) {
    if (e.type === "node") {
      const t = e.tags || {}; let kind = null;
      if (t.highway === "speed_camera") kind = "K"; else if (t.highway === "traffic_signals") kind = "S"; else if (t.traffic_calming) kind = "B";
      if (!kind) continue;
      const dir = /^\d+(\.\d+)?$/.test(t.direction || "") ? +t.direction : ({ N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 }[t.direction] ?? null);
      byId.set(e.id, [e.id, +e.lat.toFixed(6), +e.lon.toFixed(6), kind, parseMax(t.maxspeed), dir]);
    } else if (e.type === "way" && e.geometry) {
      nw.push({ id: e.id, t: e.tags || {}, n: e.nodes || [], g: e.geometry.map(p => [p.lat, p.lon]) });
    }
  }
  osmNodes = [...byId.values()];
  if (osmNodes.length > 25000) { osmNodes.sort((a, b) => dist(lat, lon, a[1], a[2]) - dist(lat, lon, b[1], b[2])); osmNodes.length = 25000; }
  store.set("osmNodes", osmNodes);
  ways = nw; wayCenter = [lat, lon]; buildGrid();
  const cams = osmNodes.filter(n => n[3] === "K" && dist(lat, lon, n[1], n[2]) < 8000).length;
  setOsmState("");
  $("osmInfo").textContent = `Çevrendeki OSM verisi: ${ways.length} yol parçası, 8 km içinde ${cams} radar. Son güncelleme ${new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}.`;
  drawOsm(true);
}
let nodeWays = new Map();
function buildGrid() {
  grid = new Map(); nodeWays = new Map(); curMatch = null; pend = 0;
  ways.forEach((w, wi) => { for (const id of w.n) { let a = nodeWays.get(id); if (!a) nodeWays.set(id, a = []); a.push(wi); } });
  ways.forEach((w, wi) => {
    for (let j = 0; j < w.g.length - 1; j++) {
      const a = w.g[j], b = w.g[j + 1];
      const x0 = Math.floor(Math.min(a[1], b[1]) / CELL), x1 = Math.floor(Math.max(a[1], b[1]) / CELL);
      const y0 = Math.floor(Math.min(a[0], b[0]) / CELL), y1 = Math.floor(Math.max(a[0], b[0]) / CELL);
      for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const k = gx + ":" + gy; let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(wi, j); }
    }
  });
}
function setOsmState(t, bad) { osmState = t; osmBad = !!bad; renderStatus(); }
let osmBad = false;

/* ---------- yol eşleme, hız sınırı, şerit ---------- */
function parseMax(v) {
  if (!v) return null; v = String(v).trim();
  if (/^\d+$/.test(v)) return +v;
  let m = v.match(/^(\d+)\s*mph$/); if (m) return Math.round(+m[1] * 1.609);
  const z = { "TR:urban": 50, "TR:rural": 90, "TR:motorway": 120, "TR:trunk": 110, "TR:living_street": 20, "TR:zone30": 30 };
  if (z[v]) return z[v];
  m = v.match(/(\d+)/); return m ? +m[1] : null;
}
const DEF = { motorway: 120, trunk: 90, primary: 50, secondary: 50, tertiary: 50, unclassified: 50, residential: 30, living_street: 20, motorway_link: 70, trunk_link: 50, primary_link: 50, secondary_link: 50, tertiary_link: 50 };
let curMatch = null, pend = 0;
// İki yol ortak bir düğümde birleşiyor mu? (kavşaktan geçiş mümkün mü)
function connected(a, b) { if (a === b) return true; for (const id of ways[a].n) { const l = nodeWays.get(id); if (l && l.includes(b)) return true; } return false; }
// Konumu yola "mıknatısla": en yakın uygun yol parçasına dik izdüşüm. Bağlantısız bir yola sıçramak için 3 ardışık ölçüm gerekir.
function matchRoad(lat, lon, hdg) {
  if (!ways.length) return null;
  const gx = Math.floor(lon / CELL), gy = Math.floor(lat / CELL); const k = Math.cos(lat * D2R);
  let best = null, bs = 1e9, bestCur = null, bc = 1e9; const seen = new Set();
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const c = grid.get((gx + dx) + ":" + (gy + dy)); if (!c) continue;
    for (let i = 0; i < c.length; i += 2) {
      const wi = c[i], j = c[i + 1], key = wi * 10000 + j; if (seen.has(key)) continue; seen.add(key);
      const w = ways[wi], a = w.g[j], b = w.g[j + 1];
      const ax = (a[1] - lon) * k * 111320, ay = (a[0] - lat) * 110540, bx = (b[1] - lon) * k * 111320, by = (b[0] - lat) * 110540;
      const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L2));
      const d = Math.hypot(ax + t * vx, ay + t * vy); if (d > 35) continue;
      const sb = (Math.atan2(vx, vy) * R2D + 360) % 360; const ow = w.t.oneway === "yes" || w.t.oneway === "1" || w.t.junction === "roundabout" || w.t.highway === "motorway";
      for (const dir of [1, -1]) {
        if (dir < 0 && ow) continue; if (dir > 0 && w.t.oneway === "-1") continue;
        const bb = dir > 0 ? sb : (sb + 180) % 360;
        const ad = hdg == null ? 0 : Math.abs(adiff(hdg, bb)); if (hdg != null && ad > 60) continue;
        let s = d + ad * 0.3;
        const isCur = curMatch && curMatch.wi === wi && curMatch.dir === dir;
        if (isCur) s -= 6; else if (curMatch && !connected(curMatch.wi, wi)) s += 8;
        const m = { wi, dir, d, bb, lat: a[0] + (b[0] - a[0]) * t, lon: a[1] + (b[1] - a[1]) * t };
        if (s < bs) { bs = s; best = m; }
        if (isCur && s < bc) { bc = s; bestCur = m; }
      }
    }
  }
  if (best && bestCur && best.wi !== bestCur.wi && !connected(best.wi, bestCur.wi)) {
    if (++pend < 3) return bestCur;
  }
  pend = 0;
  return best;
}
function roadInfo(m) {
  const w = ways[m.wi], t = w.t, side = m.dir > 0 ? "forward" : "backward";
  let lim = parseMax(t["maxspeed:" + side]) ?? parseMax(t.maxspeed) ?? parseMax(t["zone:maxspeed"]) ?? parseMax(t["maxspeed:type"]);
  let est = false;
  if (lim == null) { est = true; lim = DEF[t.highway] ?? 50; if (t.highway === "trunk" && (t.oneway === "yes")) lim = 110; }
  const tl = t["turn:lanes:" + side] || (t.oneway === "yes" ? t["turn:lanes"] : null) || null;
  const lanes = +(t["lanes:" + side] || (t.oneway === "yes" ? t.lanes : 0) || 0) || (tl ? tl.split("|").length : 0);
  return { lim, est, name: t.name || "", ref: t.ref || "", tl, lanes, total: +t.lanes || 0, ow: t.oneway === "yes", hw: t.highway, tunnel: !!t.tunnel && t.tunnel !== "no", bridge: !!t.bridge && t.bridge !== "no" };
}

/* ---------- uyarı motoru ---------- */
function candidates() {
  const out = [];
  for (const p of points) {
    if (!T[p.t]) continue;
    out.push({ key: p.id, t: p.t, lat: p.lat, lon: p.lon, lim: p.lim, note: p.note, dir: p.dir, p });
  }
  for (const n of osmNodes) {
    const kind = n[3];
    if (kind === "K" && set.osm) out.push({ key: "o" + n[0], t: "osmcam", lat: n[1], lon: n[2], lim: n[4], dir: n[5] });
    else if (kind === "S" && set.sig) out.push({ key: "o" + n[0], t: "isik", lat: n[1], lon: n[2] });
    else if (kind === "B" && set.bump) out.push({ key: "o" + n[0], t: "osmbump", lat: n[1], lon: n[2] });
  }
  return out;
}
function aheadList(f) {
  if (nav && nav.offN === 0 && nav.off < 45) return routeAhead(f);
  const list = []; const moving = f.hdg != null && f.spd > 1.5;
  for (const c of candidates()) {
    const ty = T[c.t]; if (Math.abs(c.lat - f.lat) > 0.012 || Math.abs(c.lon - f.lon) > 0.016) continue;
    const d = dist(f.lat, f.lon, c.lat, c.lon); if (d > ty.range) continue;
    if (moving) {
      const rel = Math.abs(adiff(f.hdg, brg(f.lat, f.lon, c.lat, c.lon)));
      if (d > 30 && rel > (d < 150 ? 55 : 32)) continue;
      if (c.dir != null && Math.abs(adiff(f.hdg, c.dir)) > 65) continue;
    } else if (d > 350) continue;
    list.push({ c, d, ty });
  }
  list.sort((a, b) => a.d - b.d);
  return list;
}
function speakFor(items, f, roadLim) {
  if (!(f.hdg != null && f.spd > 2)) return;
  for (const it of items) {
    const ty = it.ty;
    ty.say.forEach((th, si) => {
      if (it.d > th) return;
      const key = it.c.key + ":" + si; if (spoken.has(key)) return;
      if (si < ty.say.length - 1 && it.d < ty.say[si + 1]) { spoken.set(key, Date.now()); return; } // sonraki eşiği zaten geçtik
      spoken.set(key, Date.now());
      const r = it.d > 120 ? `${Math.round(it.d / 50) * 50} metre sonra ` : "";
      let s = r + (ty.cam || it.c.t === "polis" ? ty.ad.replace(" (OSM)", "") : ty.ad).toLowerCase();
      if (it.c.lim) s += `, sınır ${it.c.lim}`;
      const lim = it.c.lim || roadLim; if (ty.cam && lim && f.spd * 3.6 > lim + set.tol) s += ". Yavaşla";
      say(s.charAt(0).toUpperCase() + s.slice(1) + ".");
    });
  }
  const now = Date.now(); for (const [k, t] of spoken) if (now - t > 4 * 60 * 1000) spoken.delete(k);
}

/* ---------- ortalama hız koridoru ---------- */
let corr = null, corrDone = null, odo = 0, odoT = 0;
function corridor(f) {
  for (const p of points) {
    if (p.t !== "avg" || p.lat2 == null) continue;
    const L = dist(p.lat, p.lon, p.lat2, p.lon2) * 1.08;
    if (!corr && dist(f.lat, f.lon, p.lat, p.lon) < 40 && (f.hdg == null || Math.abs(adiff(f.hdg, brg(p.lat, p.lon, p.lat2, p.lon2))) < 75) && !(corrDone && corrDone.p === p && odoT - corrDone.at < 120)) {
      corr = { p, L, o0: odo, t0: odoT }; corrDone = null; say(`Ortalama hız koridoru başladı${p.lim ? ", sınır " + p.lim : ""}.`);
    }
    if (corr && corr.p === p) {
      const done = odo - corr.o0;
      if (dist(f.lat, f.lon, p.lat2, p.lon2) < 45 && done > L * 0.5) {
        const avg = done / Math.max(1, odoT - corr.t0) * 3.6; corrDone = { p, avg, at: odoT }; corr = null;
        say(`Koridor bitti. Ortalaman ${Math.round(avg)}.`);
      } else if (done > L * 2.5 || odoT - corr.t0 > 3600) corr = null;
    }
  }
}
function renderAvg() {
  let el = $("avg");
  if (!corr && !(corrDone && odoT - corrDone.at < 25)) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "avg"; el.className = "card"; }
  $("next").appendChild(el);
  if (corr) {
    const p = corr.p, el2 = Math.max(1, odoT - corr.t0), dd = odo - corr.o0, avg = dd / el2 * 3.6;
    const lim = p.lim || 0, remD = Math.max(0, corr.L - dd);
    let rec = "–";
    if (lim) { const remT = corr.L / (lim / 3.6) - el2; rec = remT <= 0 ? "aşıldı" : Math.round(Math.min(lim, remD / remT * 3.6)); }
    el.innerHTML = `<div class="h">Ortalama hız koridoru${lim ? " · sınır " + lim : ""}</div><div><div class="k">Ortalaman</div><div class="v ${lim && avg > lim ? "bad" : "ok"}">${Math.round(avg)}</div></div><div><div class="k">Kalan</div><div class="v">${fmtD(remD)}</div></div><div><div class="k">Önerilen</div><div class="v ${rec === "aşıldı" ? "bad" : ""}">${rec}</div></div>`;
  } else {
    const ok = !corrDone.p.lim || corrDone.avg <= corrDone.p.lim;
    el.innerHTML = `<div class="h">Koridor tamamlandı</div><div><div class="k">Ortalaman</div><div class="v ${ok ? "ok" : "bad"}">${Math.round(corrDone.avg)}</div></div><div><div class="k">Sınır</div><div class="v">${corrDone.p.lim || "–"}</div></div><div><div class="k">Sonuç</div><div class="v ${ok ? "ok" : "bad"}">${ok ? "Uygun" : "Aşım"}</div></div>`;
  }
}

/* ---------- ses ---------- */
function say(text) {
  if (!set.sound || !("speechSynthesis" in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text); u.lang = "tr-TR"; u.rate = 1.05;
    const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith("tr")); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { }
}
function beep() {
  if (!set.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
    const t = audio.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .3);
    o.start(t); o.stop(t + .35);
  } catch (e) { }
}
function unlockAudio() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { }
  try { if ("speechSynthesis" in window) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { }
}

/* ---------- konum akışı ---------- */
function onFix(f) {
  if (prevFix) {
    const dd = dist(prevFix.lat, prevFix.lon, f.lat, f.lon), dt = (f.ts - prevFix.ts) / 1000;
    if (f.hdg == null && dd > 5) f.hdg = brg(prevFix.lat, prevFix.lon, f.lat, f.lon);
    if (f.hdg == null && pos && f.spd > 1) f.hdg = pos.hdg;
    if (f.spd == null && dt > 0) f.spd = dd / dt;
    if (dt > 0 && dt < 30 && dd < 2000) { odo += dd; odoT += dt; }
  }
  if (f.spd == null) f.spd = 0;
  prevFix = { lat: f.lat, lon: f.lon, ts: f.ts }; pos = f;
  if (!resumeAsked) { resumeAsked = true; const d = store.get("dest", null); if (d && !nav && !simRun) toast("Yarım kalan rotaya devam edilsin mi?", "Devam", () => routeTo(d), "Hayır", () => store.set("dest", null)); }

  if (!wayCenter || dist(f.lat, f.lon, wayCenter[0], wayCenter[1]) > 1500) loadArea(f.lat, f.lon);
  curMatch = matchRoad(f.lat, f.lon, f.spd > 2 ? f.hdg : null);
  const R = curMatch ? roadInfo(curMatch) : null;
  // Ekranda ve uyarılarda yola yapıştırılmış konum kullanılır; yol yoksa ham GPS.
  const v = curMatch ? Object.assign({}, f, { lat: curMatch.lat, lon: curMatch.lon, hdg: f.spd > 2 || f.hdg == null ? curMatch.bb : f.hdg, snap: true }) : f;
  posView = v;

  const ll = [v.lat, v.lon];
  if (!meMk) { meMk = L.marker(ll, { icon: meIcon, interactive: false, zIndexOffset: 1000 }).addTo(map); accC = L.circle(ll, { radius: f.acc || 10, stroke: false, fillColor: "#1d5bb8", fillOpacity: .12, interactive: false }).addTo(map); }
  meMk.setLatLng(ll); accC.setLatLng([f.lat, f.lon]).setRadius(Math.min(f.acc || 10, 200));
  if (v.hdg != null) meHdg = v.hdg;
  navUpdate(v);
  if (follow) followTo(v);
  turnMe();

  corridor(v);
  const items = aheadList(v);
  renderHud(v, R, items);
  speakFor(items, v, R && !R.est ? R.lim : null);
  renderAvg();
  if (Math.random() < 0.05) store.set("last", [+f.lat.toFixed(5), +f.lon.toFixed(5), Math.round(map.getZoom())]);
}
let meHdg = null;
// Ok ekranda (gidiş yönü + harita dönüşü) kadar döner; gidiş yönü modunda hep yukarı bakar
function turnMe() { const svg = meMk && meMk.getElement() && meMk.getElement().querySelector("svg"); if (svg && meHdg != null) svg.style.transform = `rotate(${meHdg + (map.getBearing ? map.getBearing() : 0)}deg)`; }
map.on("rotate", turnMe);
function applyUp() { if (set.up === "north" && map.getBearing() !== 0) map.setBearing(0); }
// Yakınlık: hızlıyken uzak, yavaşken yakın; rotada dönüşe yaklaşınca yakınlaş, dönüşten çıkınca geri uzaklaş
function autoZoom(f) {
  const k = f.spd * 3.6;
  let z = k > 90 ? 15.5 : k > 60 ? 16 : k > 30 ? 16.5 : 17;
  if (nav && nav.offN === 0) {
    const nx = nav.next, near = nx && nx.type !== "arrive" && nx.s - nav.s < Math.max(220, f.spd * 13);
    const prev = nav.steps.filter(st => st.s <= nav.s && !silentStep(st)).pop();
    const just = prev && prev.type !== "depart" && nav.s - prev.s < 60;
    if (near || just) z = Math.max(z, 17.5);
  }
  return z;
}
const TILT = 50;
function applyTilt(on) { if (!map.setPitch) return; const want = on && set.tilt ? TILT : 0; if (Math.abs(map.getPitch() - want) > 1) map.setPitch(want, { animate: true, duration: 0.6 }); }
function followTo(f) {
  const z = manualZoom ?? autoZoom(f);
  const moving = f.hdg != null && f.spd > 2;
  applyTilt(true);
  // gidiş yönü yukarı: harita, gidiş yönünün tersi kadar döner (küçük titremeler yumuşatılır)
  if (set.up === "hdg" && moving) {
    const cur = map.getBearing(), want = -f.hdg, dd = adiff(cur, want);
    if (Math.abs(dd) > 3) map.setBearing(cur + dd * (Math.abs(dd) > 60 ? 1 : 0.6));
  } else applyUp();
  let c = L.latLng(f.lat, f.lon);
  if (moving) {
    // aracın önünü daha çok göster: merkez, gidiş yönünde ekranın ~%22'si kadar ileride
    const sz = map.getSize(), mpp = 156543.03 * Math.cos(f.lat * D2R) / Math.pow(2, z), off = Math.min(sz.x, sz.y) * (map.getPitch && map.getPitch() > 5 ? 0.26 : 0.22) * mpp;
    c = L.latLng(f.lat + Math.cos(f.hdg * D2R) * off / 110540, f.lon + Math.sin(f.hdg * D2R) * off / (111320 * Math.cos(f.lat * D2R)));
  }
  progMove = true; map.setView(c, z, { animate: true, duration: 0.6 });
}
map.on("moveend", () => { progMove = false; drawOsm(); });
map.on("dragstart", () => { if (!pickCb && !simDraw) setFollow(false); });
// Elle yakınlaştırma yalnız gerçek dokunuş/tekerlek/çift tıklamadan anlaşılır (programın dönüş ve eğme hareketleri sayılmaz)
let userZoomAt = 0;
{ const el = map.getContainer(); el.addEventListener("wheel", () => userZoomAt = Date.now(), { passive: true }); el.addEventListener("dblclick", () => userZoomAt = Date.now()); el.addEventListener("touchstart", e => { if (e.touches.length > 1) userZoomAt = Date.now(); }, { passive: true }); }
map.on("zoomend", () => { if (follow && Date.now() - userZoomAt < 2000) manualZoom = map.getZoom(); });
function setFollow(v) { follow = v; $("bFollow").setAttribute("aria-pressed", v); if (v) { manualZoom = null; if (pos) followTo(pos); } }

/* ---------- HUD ---------- */
function renderHud(f, R, items) {
  const kmh = Math.round(f.spd * 3.6);
  $("cur").textContent = kmh;
  // radar 300 m içinde ve kendi sınırı varsa onu göster
  const camNear = items.find(i => i.ty.cam && i.c.lim && i.d < 300);
  const lim = camNear ? camNear.c.lim : R ? R.lim : null, est = !camNear && R && R.est;
  const le = $("limit"); le.textContent = lim ?? "–"; le.classList.toggle("est", !!est); le.classList.toggle("none", lim == null);
  $("limNote").hidden = !est;
  const over = lim != null && !est && kmh > lim + set.tol;
  $("curBox").classList.toggle("over", over);
  if (over && Date.now() - lastBeep > 8000) { lastBeep = Date.now(); beep(); }

  if (R) {
    $("road").innerHTML = (R.ref ? `<b class="ref${/^O-/.test(R.ref) ? " o" : ""}">${esc(R.ref.split(";")[0])}</b>` : "") + esc(R.name || (R.hw && R.hw.endsWith("_link") ? "Bağlantı yolu" : "İsimsiz yol"));
    $("roadSub").textContent = [R.lanes ? R.lanes + " şerit" : R.total ? R.total + " şerit" : "", R.ow ? "tek yön" : "", R.tunnel ? "tünel" : "", R.bridge ? "köprü" : ""].filter(Boolean).join(" · ");
  } else { $("road").textContent = ways.length ? "Yol eşleşmedi" : "Konum alındı"; $("roadSub").textContent = ""; }

  let top = items.filter(i => i.c.t !== "isik" || i.d < 200);
  // yaklaşılan ilk tabela/uyarı büyür
  let html = navCard();
  const bg = top[0] && top[0].ty.hot && top[0].d < top[0].ty.hot ? top[0] : null;
  if (bg) {
    const sub = [bg.c.note || "", bg.c.t === "osmcam" ? "OpenStreetMap" : "", bg.c.t === "avg" ? "Koridor başlangıcı" : ""].filter(Boolean).join(" · ");
    html += `<div class="card big${bg.ty.cam ? " cam" : ""}${bg.c.t === "isik" ? " calm" : ""}"><div class="big-ic">${bg.ty.ic}</div>${bg.c.lim ? `<div class="big-lim">${bg.c.lim}</div>` : ""}<div class="big-tx"><div class="big-d">${fmtD(bg.d)}</div><b>${esc(bg.ty.ad.replace(" (OSM)", ""))}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div></div>`;
    top = top.slice(1, nav ? 2 : 3).map(x => Object.assign({}, x, { small: 1 }));
  } else top = top.slice(0, nav ? 2 : 3);
  html += top.map((it, i) => { if (it.small) i = 1;
    const hot = it.ty.hot && it.d < it.ty.hot;
    const sub = [it.c.lim ? `Sınır ${it.c.lim}` : "", it.c.note || "", it.c.t === "osmcam" ? "OpenStreetMap" : "", it.c.t === "avg" ? "Koridor başlangıcı" : ""].filter(Boolean).join(" · ");
    return `<div class="card nx${i ? " sm" : ""}${hot ? " hot" : ""}${it.ty.cam ? " cam" : ""}"><div class="ic">${it.ty.ic}</div><div><b>${esc(it.ty.ad)}</b>${sub && !i ? `<small>${esc(sub)}</small>` : ""}</div><div class="d">${fmtD(it.d)}</div></div>`;
  }).join("");
  if (set.lanes && R && R.tl) html += `<div class="card lanes" aria-label="Şeritler">${R.tl.split("|").slice(0, 7).map(t => `<div class="lane">${arrow(t)}</div>`).join("")}</div>`;
  const av = $("avg"); $("next").innerHTML = html; if (av) $("next").appendChild(av);
}
const AR = { through: "M12 22V4M6 10l6-6 6 6", right: "M9 22v-9q0-5 5-5h6M16 4l4 4-4 4", slight_right: "M9 22v-7l8-8M12 6h5.5v5.5", sharp_right: "M8 22V8l9 10M17 12v6h-6", reverse: "M16 22V10q0-6-5-6t-5 6v5M3 12l3 3 3-3", merge_to_left: "M15 22v-6l-6-6V5M5 9l4-4 4 4" };
const MIR = { left: "right", slight_left: "slight_right", sharp_left: "sharp_right", merge_to_right: "merge_to_left" };
function arrow(tok) {
  const ps = [];
  for (let t of (tok || "through").split(";")) {
    t = t.trim() || "through"; if (t === "none") t = "through";
    if (AR[t]) ps.push(`<path d="${AR[t]}"/>`); else if (MIR[t]) ps.push(`<path d="${AR[MIR[t]]}" transform="translate(24 0) scale(-1 1)"/>`);
  }
  if (!ps.length) ps.push(`<path d="${AR.through}"/>`);
  return `<svg viewBox="0 0 24 24">${ps.join("")}</svg>`;
}

/* ---------- OSM işaretleri (görünür alanda) ---------- */
let osmDrawAt = 0, osmDrawT = null;
function drawOsm(force) {
  clearTimeout(osmDrawT);
  if (!force && Date.now() - osmDrawAt < 600) { osmDrawT = setTimeout(() => drawOsm(true), 650); return; }
  osmDrawAt = Date.now();
  lyOsm.clearLayers(); if (map.getZoom() < 13) return;
  const b = map.getBounds().pad(0.2); let n = 0;
  for (const o of osmNodes) {
    const k = o[3];
    if (k === "K" ? !set.osm : k === "S" ? (!set.sig || map.getZoom() < 15) : (!set.bump || map.getZoom() < 15)) continue;
    if (!b.contains([o[1], o[2]])) continue;
    if (nav && !onRoute(o[1], o[2])) continue;
    if (++n > 400) break;
    const ic = k === "K" ? IC.radar : k === "S" ? IC.isik : IC.kasis;
    const mk = L.marker([o[1], o[2]], { icon: pinIcon(ic, "osm"), keyboard: false }).addTo(lyOsm);
    mk.bindPopup(() => { const el = document.createElement("div"); el.innerHTML = `<b>${k === "K" ? "Radar" : k === "S" ? "Trafik ışığı" : "Kasis"} (OpenStreetMap)</b>${o[4] ? `<div>Sınır ${o[4]}</div>` : ""}<small>Bu nokta OSM'den geliyor; düzenlemek için kendi uyarını ekleyebilirsin.</small>`; return el; });
  }
}

/* ---------- yol tarifi (OSRM) ---------- */
const OSRM = "https://router.project-osrm.org/route/v1/driving/";
const lyRoute = L.layerGroup().addTo(map);
let nav = null, navBusy = false;
const flagIc = '<svg viewBox="0 0 40 40"><path d="M10 37V4" stroke="#111" stroke-width="3" stroke-linecap="round"/><path d="M11 5h22l-5 7 5 7H11z" fill="#3fbf7f" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>';
const roundIc = '<svg viewBox="0 0 24 24"><circle cx="12" cy="10" r="5"/><path d="M12 22v-7M17 10h4M18.5 7.5 21 10l-2.5 2.5"/></svg>';
const MODTOK = { left: "left", right: "right", "slight left": "slight_left", "slight right": "slight_right", "sharp left": "sharp_left", "sharp right": "sharp_right", uturn: "reverse", straight: "through" };
const MODTXT = { left: "sola", right: "sağa", "slight left": "hafif sola", "slight right": "hafif sağa", "sharp left": "keskin sola", "sharp right": "keskin sağa" };
const lcf = s => /^U /.test(s) ? s : s.charAt(0).toLocaleLowerCase("tr") + s.slice(1);
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
function stepText(st) {
  const m = st.mod || "", d = MODTXT[m] || "", left = /left/.test(m);
  switch (st.type) {
    case "arrive": return "Hedefe vardın";
    case "roundabout": case "rotary": return st.exit ? `Döner kavşakta ${st.exit}. çıkıştan çık` : "Döner kavşağa gir";
    case "exit roundabout": case "exit rotary": return "Döner kavşaktan çık";
    case "on ramp": return left ? "Soldaki bağlantı yoluna gir" : "Sağdaki bağlantı yoluna gir";
    case "off ramp": return left ? "Soldan çıkışa gir" : "Sağdan çıkışa gir";
    case "fork": return left ? "Çatalda soldan devam et" : "Çatalda sağdan devam et";
    case "merge": return "Yola katıl";
    case "continue": case "new name": return d ? cap(d) + " devam et" : m === "uturn" ? "U dönüşü yap" : "Düz devam et";
    default: return m === "uturn" ? "U dönüşü yap" : m === "straight" || !d ? "Düz devam et" : cap(d) + " dön";
  }
}
const stepIcon = st => st.type === "arrive" ? flagIc : /roundabout|rotary/.test(st.type) && !/exit/.test(st.type) ? roundIc : arrow(MODTOK[st.mod] || "through");
const silentStep = st => st.type === "depart" || ((st.type === "new name" || st.type === "continue") && (!st.mod || st.mod === "straight"));

async function routeTo(dest, opt = {}) {
  const f = posView || pos;
  if (!f) { toast("Rota için konum gerekli. Uygulamayı “Sürüşe başla” ile açıp konuma izin ver."); return; }
  if (navBusy) return; navBusy = true; if (!opt.quiet) toast("Rota hesaplanıyor…");
  let url = `${OSRM}${f.lon.toFixed(6)},${f.lat.toFixed(6)};${dest[1].toFixed(6)},${dest[0].toFixed(6)}?overview=full&geometries=geojson&steps=true`;
  if (f.hdg != null && f.spd > 2) url += `&bearings=${Math.round(f.hdg)},60;`;
  try {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 20000);
    const r = await fetch(url, { signal: ctl.signal }); clearTimeout(tm);
    const j = await r.json();
    if (j.code !== "Ok" || !j.routes || !j.routes.length) throw new Error(j.message || j.code || "rota yok");
    buildNav(j.routes[0], dest);
    if (!opt.quiet) say(`Rota hazır. ${navKm(nav.total)}, ${navMin(nav.dur)}.`); else say("Rota yeniden hesaplandı.");
    store.set("dest", dest);
    if (!opt.quiet) { toast(`Rota: ${fmtD(nav.total)}, ${navMin(nav.dur)}.`); setFollow(true); }
  } catch (e) {
    console.warn("osrm", e);
    toast(opt.quiet ? "Rota yeniden hesaplanamadı; internet bağlantısını kontrol et." : "Rota alınamadı: " + (e.name === "AbortError" ? "servis yanıt vermedi" : e.message));
  } finally { navBusy = false; if (nav) nav.lastReq = Date.now(); }
}
function buildNav(rt, dest) {
  const coords = rt.geometry.coordinates.map(c => [c[1], c[0]]);
  const cum = [0]; for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + dist(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]));
  const total = cum[cum.length - 1] || 1, k = total / (rt.distance || total);
  const steps = []; let acc = 0;
  for (const leg of rt.legs) for (const st of leg.steps) {
    const mv = st.maneuver || {};
    steps.push({ s: acc * k, type: mv.type, mod: mv.modifier, exit: mv.exit, name: st.name || "", ref: st.ref || "" });
    acc += st.distance;
  }
  if (steps.length) steps[steps.length - 1].s = total;
  nav = { dest, coords, cum, total, dur: rt.duration, steps, idx: 0, s: 0, off: 0, offN: 0, lastReq: Date.now(), start: Date.now(), near: new Map() };
  lyRoute.clearLayers();
  const lnPass = L.polyline([], { color: "#8a96a3", weight: 7, opacity: .85, interactive: false }).addTo(lyRoute);
  const lnCase = L.polyline(coords, { color: "#0b3d7a", weight: 10, opacity: .55, interactive: false }).addTo(lyRoute);
  const lnAhead = L.polyline(coords, { color: "#3d8bf2", weight: 6, opacity: .95, interactive: false }).addTo(lyRoute);
  L.marker(dest, { icon: pinIcon(flagIc), keyboard: false }).addTo(lyRoute).bindPopup(() => { const el = document.createElement("div"); el.innerHTML = "<b>Hedef</b>"; const b = document.createElement("button"); b.textContent = "Rotayı bitir"; b.onclick = () => { map.closePopup(); endNav(); }; el.appendChild(b); return el; });
  nav.ln = { lnPass, lnCase, lnAhead };
  $("navRow").hidden = false; $("simRoute").hidden = false;
  drawUser(); drawOsm(true);
  if (posView) navUpdate(posView);
}
const navKm = m => m < 1000 ? `${Math.round(m / 10) * 10} metre` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace(".", ",")} kilometre`;
const navMin = s => s < 3600 ? `${Math.max(1, Math.round(s / 60))} dakika` : `${Math.floor(s / 3600)} saat ${Math.round(s % 3600 / 60)} dakika`;
function endNav(silent) {
  nav = null; lyRoute.clearLayers(); store.set("dest", null); drawUser(); drawOsm(true);
  $("navRow").hidden = true; $("simRoute").hidden = true;
  for (const k of [...spoken.keys()]) if (k.startsWith("nav:")) spoken.delete(k);
  if (!silent) toast("Rota bitirildi.");
}
// Rotaya izdüşüm: yalnız mevcut konumun etrafındaki pencerede arar (ileri geri sıçramasın)
function projRoute(lat, lon, from, to) {
  const k = Math.cos(lat * D2R); let best = null;
  for (let i = Math.max(0, from); i < Math.min(nav.coords.length - 1, to); i++) {
    const a = nav.coords[i], b = nav.coords[i + 1];
    const ax = (a[1] - lon) * k * 111320, ay = (a[0] - lat) * 110540, bx = (b[1] - lon) * k * 111320, by = (b[0] - lat) * 110540;
    const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L2)), d = Math.hypot(ax + t * vx, ay + t * vy);
    if (!best || d < best.d) best = { i, d, s: nav.cum[i] + t * Math.sqrt(L2), bb: (Math.atan2(vx, vy) * R2D + 360) % 360 };
  }
  return best;
}
// Geçilen kısım gri, önümüzdeki kısım mavi
function splitRoute() {
  const c = nav.coords, i = nav.idx, a = c[i], b = c[i + 1] || a, L0 = (nav.cum[i + 1] ?? nav.cum[i]) - nav.cum[i] || 1, t = Math.max(0, Math.min(1, (nav.s - nav.cum[i]) / L0));
  const m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const pass = c.slice(0, i + 1); pass.push(m); const ahead = [m].concat(c.slice(i + 1));
  nav.ln.lnPass.setLatLngs(pass); nav.ln.lnCase.setLatLngs(ahead); nav.ln.lnAhead.setLatLngs(ahead);
}
// Nokta rotaya 30 m'den yakın mı (sonuç önbellekte)
function onRoute(lat, lon) {
  if (!nav) return true; const k = lat.toFixed(5) + "," + lon.toFixed(5);
  let v = nav.near.get(k); if (v == null) { const p = projRoute(lat, lon, 0, nav.coords.length); v = !!p && p.d <= 30; nav.near.set(k, v); }
  return v;
}
function segAt(s) { let lo = 0, hi = nav.cum.length - 1; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (nav.cum[m] <= s) lo = m; else hi = m; } return lo; }
function navUpdate(f) {
  if (!nav) return;
  // yalnız bulunduğun yerin biraz gerisi ile 400 m ilerisi aranır: rota kendine yakın geçse bile ileri sıçramaz
  let p = projRoute(f.lat, f.lon, segAt(Math.max(0, nav.s - 60)), segAt(nav.s + 400) + 2);
  if (!p) return;
  nav.off = p.d;
  if (p.d > 45 && (f.acc || 0) < 60) nav.offN++; else { nav.offN = 0; if (p.s >= nav.s - 30) { nav.s = p.s; nav.idx = p.i; splitRoute(); } }
  if (nav.offN >= 3 && !navBusy && Date.now() - nav.lastReq > 12000) { say("Rotadan çıktın."); routeTo(nav.dest, { quiet: true }); return; }
  const rem = Math.max(0, nav.total - nav.s);
  if (rem < 30 && nav.offN === 0) { say("Hedefe vardın."); toast("Hedefe vardın."); endNav(true); return; }
  // sıradaki manevra
  let ni = nav.steps.findIndex(st => st.s > nav.s + 3 && !silentStep(st));
  const st = ni >= 0 ? nav.steps[ni] : null;
  if (st && nav.offN === 0 && f.spd > 1) {
    const d = st.s - nav.s, far = Math.max(300, f.spd * 16), near = Math.max(70, f.spd * 5);
    const nx = nav.steps.slice(ni + 1).find(x => !silentStep(x));
    const road = st.name || st.ref;
    const arr = st.type === "arrive";
    if (d <= far && d > near * 1.6 && !spoken.has("nav:f" + ni)) { spoken.set("nav:f" + ni, Date.now()); say(`${navKm(Math.round(d / 50) * 50)} sonra ${arr ? "hedefe varacaksın" : lcf(stepText(st))}${road && !arr ? ", " + road : ""}.`); }
    if (d <= near && !arr && !spoken.has("nav:n" + ni)) { spoken.set("nav:n" + ni, Date.now()); spoken.set("nav:f" + ni, Date.now()); say(stepText(st) + (nx && nx.type !== "arrive" && nx.s - st.s < 120 ? `, ardından ${lcf(stepText(nx))}` : "") + "."); }
  }
  nav.next = st;
  const left = nav.dur * rem / nav.total, eta = new Date(Date.now() + left * 1000);
  $("navTxt").textContent = `${fmtD(rem)} · ${navMin(left).replace(" dakika", " dk").replace(" saat ", " sa ")} · varış ${eta.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`;
}
function navCard() {
  if (!nav) return "";
  if (nav.offN > 0 && nav.off > 45) return `<div class="card man"><div class="man-ic">${IC.kaza}</div><div><div class="man-d">Rota dışı</div><div class="man-t">${navBusy ? "Yeni rota hesaplanıyor…" : "Rotaya dönülüyor…"}</div></div></div>`;
  const st = nav.next; if (!st) return "";
  const d = st.s - nav.s, road = st.type === "arrive" ? "" : (st.ref && st.name ? st.ref + " · " + st.name : st.name || st.ref);
  return `<div class="card man"><div class="man-ic">${stepIcon(st)}</div><div><div class="man-d">${fmtD(d)}</div><div class="man-t">${esc(st.type === "arrive" ? "Hedefe varış" : stepText(st))}${road ? `<small>${esc(road)}</small>` : ""}</div></div></div>`;
}
// Rotadayken uyarılar rota üzerinden ölçülür: rotaya 25 m'den yakın ve önümüzde olanlar
function routeAhead(f) {
  const list = [], s0 = nav.s, i0 = nav.idx;
  for (const c of candidates()) {
    const ty = T[c.t]; if (Math.abs(c.lat - f.lat) > 0.012 || Math.abs(c.lon - f.lon) > 0.016) continue;
    if (dist(f.lat, f.lon, c.lat, c.lon) > ty.range + 50) continue;
    const p = projRoute(c.lat, c.lon, i0, segAt(s0 + ty.range) + 2);
    if (!p || p.d > 25) continue;
    const d = p.s - s0; if (d < -5 || d > ty.range) continue;
    if (c.dir != null && Math.abs(adiff(p.bb, c.dir)) > 65) continue;
    list.push({ c, d: Math.max(0, d), ty });
  }
  return list.sort((a, b) => a.d - b.d);
}
function openAct(ll) {
  actLL = ll; $("actGo").textContent = nav ? "Yeni hedef: buraya git" : "Buraya git"; $("sAct").hidden = false;
}
let actLL = null;
$("actGo").onclick = () => { $("sAct").hidden = true; routeTo([actLL.lat, actLL.lng]); };
$("actAdd").onclick = () => { $("sAct").hidden = true; openAdd({ lat: actLL.lat, lon: actLL.lng }); };
$("actClose").onclick = () => { $("sAct").hidden = true; };
$("navEnd").onclick = () => endNav();
$("simRoute").onclick = () => { if (!nav) return; $("sMenu").hidden = true; startSim(nav.coords.slice(nav.idx)); };

/* ---------- GPS ---------- */
let watchId = null, gpsErr = "", gpsAcc = null;
function startGps() {
  if (!("geolocation" in navigator)) { gpsErr = "Bu tarayıcı konum vermiyor."; renderStatus(); return; }
  if (watchId != null) return;
  watchId = navigator.geolocation.watchPosition(p => {
    gpsErr = ""; gpsAcc = p.coords.accuracy; if (simRun) return;
    const c = p.coords;
    onFix({ lat: c.latitude, lon: c.longitude, spd: c.speed != null && !isNaN(c.speed) ? c.speed : null, hdg: c.heading != null && !isNaN(c.heading) && (c.speed || 0) > 1 ? c.heading : null, acc: c.accuracy, ts: p.timestamp || Date.now() });
    renderStatus();
  }, e => { gpsErr = e.code === 1 ? "Konum izni verilmedi. Tarayıcı ayarlarından bu siteye konum izni ver." : "Konum alınamıyor: " + e.message; renderStatus(); },
  { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
function renderStatus() {
  const s = $("status"); let t = "", bad = false;
  if (simRun) t = `Test sürüşü · ${simRun.v} km/s`;
  else if (gpsErr) { t = gpsErr; bad = true; }
  else if (watchId != null && !pos) t = "GPS bekleniyor…";
  else if (gpsAcc != null && gpsAcc > 60) t = `GPS zayıf (±${Math.round(gpsAcc)} m)`;
  if (osmState) { t = t ? t + " · " + osmState : osmState; bad = bad || osmBad; }
  s.textContent = t; s.classList.toggle("bad", bad);
}
async function keepAwake() { try { if ("wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } } catch (e) { } }
document.addEventListener("visibilitychange", () => { if (!document.hidden && watchId != null) keepAwake(); });

/* ---------- test sürüşü ---------- */
let simDraw = null;
function beginSimDraw() {
  simDraw = []; lySim.clearLayers(); setFollow(false); applyTilt(false);
  $("pickTxt").textContent = "Haritaya dokunarak test yolunu çiz (en az 2 nokta), sonra Başlat.";
  $("pickOk").textContent = "Başlat"; $("pickbar").hidden = false; $("hud").hidden = true; $("dock").hidden = true;
}
function cancelSimDraw() { simDraw = null; lySim.clearLayers(); $("pickOk").textContent = "Burası"; endPick(); }
map.on("click", e => {
  if (!simDraw) return;
  simDraw.push([e.latlng.lat, e.latlng.lng]); lySim.clearLayers();
  L.polyline(simDraw, { color: "#1d5bb8", weight: 5, opacity: .7 }).addTo(lySim);
  simDraw.forEach(p => L.circleMarker(p, { radius: 5, color: "#fff", fillColor: "#1d5bb8", fillOpacity: 1, weight: 2 }).addTo(lySim));
});
const origOk = $("pickOk").onclick;
$("pickOk").onclick = () => {
  if (!simDraw) return origOk();
  if (simDraw.length < 2) { toast("En az iki nokta koy."); return; }
  const path = simDraw; simDraw = null; $("pickOk").textContent = "Burası"; endPick(); startSim(path);
};
function startSim(path) {
  const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + dist(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]));
  stopSim(true);
  simRun = { path, cum, s: 0, v: set.simV, timer: null };
  prevFix = null; pos = null; spoken.clear(); corr = null;
  $("simStop").hidden = false; setFollow(true); renderStatus();
  const tick = () => {
    const r = simRun; if (!r) return;
    r.s += r.v / 3.6 * 0.5;
    const tot = r.cum[r.cum.length - 1];
    if (r.s >= tot) { toast("Test sürüşü bitti."); stopSim(); return; }
    let i = 1; while (r.cum[i] < r.s) i++;
    const a = r.path[i - 1], b = r.path[i], t = (r.s - r.cum[i - 1]) / (r.cum[i] - r.cum[i - 1] || 1);
    onFix({ lat: a[0] + (b[0] - a[0]) * t, lon: a[1] + (b[1] - a[1]) * t, spd: r.v / 3.6, hdg: brg(a[0], a[1], b[0], b[1]), acc: 5, ts: Date.now() });
  };
  simRun.timer = setInterval(tick, 500); tick();
}
function stopSim(silent) {
  if (simRun) { clearInterval(simRun.timer); simRun = null; }
  lySim.clearLayers(); $("simStop").hidden = true; prevFix = null; renderStatus();
  if (!silent && watchId == null) toast("GPS kapalı. Sürüş için uygulamayı yeniden aç ve “Sürüşe başla”ya bas.");
}

/* ---------- liste, yedek ---------- */
function openList() {
  const ref = pos ? [pos.lat, pos.lon] : [map.getCenter().lat, map.getCenter().lng];
  const arr = points.filter(p => T[p.t]).map(p => ({ p, d: dist(ref[0], ref[1], p.lat, p.lon) })).sort((a, b) => a.d - b.d);
  $("listSum").textContent = arr.length ? `${arr.length} uyarı · ${pos ? "konumuna" : "harita merkezine"} yakından uzağa` : "";
  $("list").innerHTML = arr.length ? arr.map(({ p, d }) => `<div class="it" data-id="${esc(p.id)}">${T[p.t].ic}<div><b>${esc(ptLabel(p))}</b><small>${esc([fmtD(d), p.note, p.dir != null ? "tek yön" : "", p.at].filter(Boolean).join(" · "))}</small></div><button data-a="go" aria-label="Haritada göster"><svg class="i" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></button><button data-a="del" aria-label="Sil"><svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button></div>`).join("")
    : '<div class="empty">Henüz uyarı eklemedin. Haritada bir yere uzun bas ya da sürerken alttaki “Radar”, “Kasis” gibi düğmelere dokun.</div>';
  $("sList").hidden = false;
}
$("list").onclick = e => {
  const row = e.target.closest(".it"); if (!row) return; const p = points.find(x => x.id === row.dataset.id); if (!p) return;
  const a = e.target.closest("button") && e.target.closest("button").dataset.a;
  if (a === "del") { removePoint(p.id); openList(); return; }
  $("sList").hidden = true;
  if (a === "go") { setFollow(false); map.setView([p.lat, p.lon], 17); return; }
  openAdd({ edit: p });
};
const backup = () => JSON.stringify({ app: "caradar", v: 1, saved: new Date().toISOString(), points }, null, 1);
$("exCopy").onclick = async () => { try { await navigator.clipboard.writeText(backup()); toast("Yedek panoya kopyalandı."); } catch (e) { $("imTxt").value = backup(); $("imTxt").select(); toast("Kopyalanamadı; metni kutudan elle kopyala."); } };
$("exFile").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([backup()], { type: "application/json" })); a.download = `caradar-${new Date().toLocaleDateString("tr-TR").replace(/\./g, "-")}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
function importText(txt) {
  let j; try { j = JSON.parse(txt); } catch (e) { toast("Bu metin bir Caradar yedeği değil."); return; }
  const arr = Array.isArray(j) ? j : j.points; if (!Array.isArray(arr)) { toast("Yedekte uyarı bulunamadı."); return; }
  const have = new Set(points.map(p => p.id)); let n = 0;
  for (const p of arr) { if (!p || !T[p.t] || typeof p.lat !== "number" || typeof p.lon !== "number" || have.has(p.id)) continue; points.push(Object.assign({}, p, { id: p.id || uid() })); n++; }
  savePoints(); toast(`${n} uyarı eklendi.`); openList();
}
$("imFile").onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(importText); e.target.value = ""; };
$("imGo").onclick = () => importText($("imTxt").value);
$("lClose").onclick = () => { $("sList").hidden = true; };

/* ---------- ayarlar ---------- */
function saveSet() { store.set("set", set); }
function openMenu() {
  for (const b of $("segTheme").children) b.setAttribute("aria-pressed", b.dataset.v === set.theme);
  for (const b of $("segSim").children) b.setAttribute("aria-pressed", +b.dataset.v === set.simV);
  for (const b of $("segUp").children) b.setAttribute("aria-pressed", b.dataset.v === set.up);
  $("iTol").value = set.tol; $("oTilt").checked = set.tilt; $("oOsm").checked = set.osm; $("oSig").checked = set.sig; $("oBump").checked = set.bump; $("oLanes").checked = set.lanes;
  if (!$("osmInfo").textContent) $("osmInfo").textContent = osmNodes.length ? `Kayıtlı OSM noktası: ${osmNodes.length}. Yol verisi konum gelince indirilir.` : "OSM verisi konum gelince indirilir.";
  $("sMenu").hidden = false;
}
$("segTheme").onclick = e => { const b = e.target.closest("button"); if (!b) return; set.theme = b.dataset.v; saveSet(); applyTheme(); openMenu(); };
$("segSim").onclick = e => { const b = e.target.closest("button"); if (!b) return; set.simV = +b.dataset.v; saveSet(); if (simRun) { simRun.v = set.simV; renderStatus(); } openMenu(); };
$("segUp").onclick = e => { const b = e.target.closest("button"); if (!b) return; set.up = b.dataset.v; saveSet(); applyUp(); if (follow && posView) followTo(posView); openMenu(); };
$("iTol").onchange = e => { set.tol = Math.max(0, Math.min(30, +e.target.value || 0)); saveSet(); };
$("oTilt").onchange = e => { set.tilt = e.target.checked; saveSet(); applyTilt(follow); };
for (const [id, k] of [["oOsm", "osm"], ["oSig", "sig"], ["oBump", "bump"], ["oLanes", "lanes"]]) $(id).onchange = e => { set[k] = e.target.checked; saveSet(); drawOsm(true); };
$("simGo").onclick = () => { $("sMenu").hidden = true; beginSimDraw(); };
$("simStop").onclick = () => { $("sMenu").hidden = true; stopSim(); };
$("osmReload").onclick = () => { const c = pos ? [pos.lat, pos.lon] : [map.getCenter().lat, map.getCenter().lng]; loadArea(c[0], c[1], true); $("sMenu").hidden = true; };
$("mClose").onclick = () => { $("sMenu").hidden = true; };
for (const s of document.querySelectorAll(".sheet")) s.addEventListener("click", e => { if (e.target === s) s.hidden = true; });

/* ---------- alt çubuk ---------- */
$("quick").innerHTML = QUICK.map(t => `<button data-t="${t}">${T[t].ic}${esc(T[t].kisa || T[t].ad)}</button>`).join("");
$("quick").onclick = e => { const b = e.target.closest("button"); if (b) quickAdd(b.dataset.t); };
$("bFollow").onclick = () => setFollow(true);
$("bAdd").onclick = () => startPick("Haritayı kaydır, artı işaretini uyarının yerine getir. (Haritada uzun basmak da olur.)", c => openAdd({ lat: c.lat, lon: c.lng }));
$("bList").onclick = openList;
$("bMenu").onclick = openMenu;
function setSound(v) { set.sound = v; saveSet(); $("bSound").setAttribute("aria-pressed", v); }
$("bSound").onclick = () => { unlockAudio(); setSound(!set.sound); if (set.sound) say("Sesli uyarılar açık."); };
setSound(set.sound);

/* ---------- bildirim ---------- */
let toastEl = null, toastT = null;
function toast(msg, a1, f1, a2, f2) {
  if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "card"; toastEl.setAttribute("role", "status"); Object.assign(toastEl.style, { position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(var(--dock-h,150px) + 16px)", zIndex: 850, padding: "10px 12px", display: "flex", gap: "10px", alignItems: "center", maxWidth: "92vw", fontSize: "15px" }); document.body.appendChild(toastEl); }
  toastEl.innerHTML = `<span style="flex:1">${esc(msg)}</span>`;
  for (const [a, f] of [[a1, f1], [a2, f2]]) if (a) { const b = document.createElement("button"); b.className = "btn"; b.textContent = a; b.onclick = () => { toastEl.hidden = true; f(); }; toastEl.appendChild(b); }
  toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, a1 ? 6000 : 3500);
}
new ResizeObserver(() => document.documentElement.style.setProperty("--dock-h", $("dock").offsetHeight + "px")).observe($("dock"));

/* ---------- başlangıç ---------- */
drawUser(); drawOsm(true);
$("goGps").onclick = () => { unlockAudio(); $("start").hidden = true; startGps(); keepAwake(); renderStatus(); };
$("goSim").onclick = () => { unlockAudio(); $("start").hidden = true; setFollow(false); renderStatus(); };
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => { });
window.YR = { get zp() { return [map.getZoom(), map.getPitch(), Math.round(map.getBearing())]; }, onFix, ingest, routeTo, get nav() { return nav; }, get points() { return points; }, get view() { return posView; }, get match() { return curMatch; } }; // test için
}
