/* Caradar — OSM haritası üzerinde kişisel radar/tehlike uyarıları. Şeritgöz mantığından türetildi. */
"use strict";
{
/* ---------- yardımcılar ---------- */
const $ = id => document.getElementById(id);
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const WSTEP = [10, 20, 30, 40, 50, 100, 200];
const fmtW = d => d <= 200 ? `${WSTEP.find(x => x >= d) || 200} m` : d < 1000 ? `${Math.ceil(d / 100) * 100} m` : fmtD(d);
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
const blueSq = inner => `<svg viewBox="0 0 40 40"><rect x="1.5" y="1.5" width="37" height="37" rx="5" fill="#1d5bb8" stroke="#fff" stroke-width="2"/>${inner}</svg>`;
const TX = (y, t, sz, fill) => `<text x="20" y="${y}" font-size="${sz}" font-weight="700" font-family="Arial,Helvetica,sans-serif" text-anchor="middle" fill="${fill || "#fff"}">${t}</text>`;
const CAM = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="0" y="0" width="16" height="11" rx="2" fill="#fff"/><path d="M16 3.5l6-3v10l-6-3z" fill="#fff"/><circle cx="7" cy="5.5" r="3" fill="#1d5bb8"/></g>`;
// 🚦 gibi trafik ışığı (sarı gövde, siyah ön yüz, kırmızı-sarı-yeşil lambalar); 21x38 birimlik
const LIGHT = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="0" y="0" width="21" height="38" rx="5" fill="#f5b800" stroke="#7a5a00" stroke-width="1"/><rect x="3" y="2.5" width="15" height="33" rx="3.5" fill="#1b1b1b"/><circle cx="10.5" cy="9" r="4.3" fill="#ff3b30"/><circle cx="10.5" cy="19" r="4.3" fill="#ffcc00"/><circle cx="10.5" cy="29" r="4.3" fill="#34c759"/></g>`;
const IC = {
  radar: blueSq(CAM(8, 7, 1) + TX(33, "EDS", 9)),
  seyyar: blueSq(CAM(8, 5, 1) + '<path d="M15 16.5 10 33M15 16.5l5 16.5M15 16.5V33" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' + TX(31, "", 8)),
  edsRed: blueSq(LIGHT(4, 4, 0.62) + CAM(19.5, 9, 0.78) + TX(34, "EDS", 8.5)),
  avgA: "", avgB: "",
  polis: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#1d5bb8"/><path d="M20 7.5l10 4v7.5c0 6.5-4.4 11-10 13-5.6-2-10-6.5-10-13v-7.5z" fill="#fff"/><path d="M20 13.2l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#1d5bb8"/></svg>',
  isikU: `<svg viewBox="0 0 40 40">${LIGHT(9.5, 1, 1)}</svg>`,
  yaya: blueSq('<path d="M20 5.5 35 33H5z" fill="#fff"/><circle cx="21.5" cy="14" r="2.3" fill="#111"/><path d="M21 17.2l-2.2 6 3 2.2-.9 4.6M21 17.2l3 3.8 3.2 1M18.8 23.2l-3.3 5" stroke="#111" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 31.5h22" stroke="#111" stroke-width="2" stroke-dasharray="3 2"/>'),
  kasis: tri(`<path d="M9 29h6.5q4.5-9 9 0H31" ${S} stroke-width="2.8"/>`),
  cukur: tri(`<path d="M9 25h22" ${S} stroke-width="2.4"/><path d="M14.5 25q5.5 7 11 0" fill="#111"/>`),
  viraj: tri(`<path d="M17 31v-5c0-4.5 6-5 6-9.5V13" ${S} stroke-width="2.8"/><path d="M19.6 15.8 23 12.4l3.4 3.4" ${S} stroke-width="2.8"/>`),
  okul: tri(`<circle cx="16" cy="16.5" r="2.2" fill="#111"/><path d="M16 19.5v5.5l-2.6 5M16 25l2.6 5M12.8 21.8H19" ${S} stroke-width="2.2"/><circle cx="24.6" cy="19" r="1.9" fill="#111"/><path d="M24.6 21.5v4.5l-2.1 4M24.6 26l2.1 4M22 23.3h5.2" ${S} stroke-width="2"/>`),
  kaza: tri('<path d="M20 14v9.5" stroke="#111" stroke-width="3.4" stroke-linecap="round"/><circle cx="20" cy="28.8" r="2.1" fill="#111"/>'),
  osmRadar: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#ef4d4f"/><rect x="7.5" y="14" width="17.5" height="12" rx="2.5" fill="#fff"/><path d="M25 18l7.5-3.6v11.2L25 22z" fill="#fff"/><circle cx="16.2" cy="20" r="3.6" fill="#ef4d4f"/></svg>',
  isik: `<svg viewBox="0 0 40 40">${LIGHT(9.5, 1, 1)}</svg>`,
  // plaka takip sistemi ve bariyer: harita editöründeki simgelerin aynısı
  pts: blueSq(CAM(9, 4, 0.95) + '<rect x="6" y="18" width="28" height="9" rx="1.5" fill="#fff" stroke="#111" stroke-width=".8"/><rect x="6" y="18" width="4" height="9" rx="1" fill="#1d5bb8"/><text x="22" y="25" font-size="6.6" font-weight="700" font-family="Arial,Helvetica,sans-serif" text-anchor="middle" fill="#111">06 ABC</text>' + TX(36, "PTS", 8)),
  bariyer: '<svg viewBox="0 0 40 40"><rect x="1.5" y="1.5" width="37" height="37" rx="5" fill="#fff" stroke="#d92d2f" stroke-width="2.5"/><rect x="6" y="15" width="5" height="19" rx="1" fill="#555"/><circle cx="8.5" cy="17.5" r="3.2" fill="#d92d2f"/><g transform="rotate(-8 8.5 17.5)"><rect x="9" y="14.5" width="26" height="6" rx="1.5" fill="#fff" stroke="#d92d2f" stroke-width="1.2"/><path d="M13 14.5h4l-3 6h-4zM21 14.5h4l-3 6h-4zM29 14.5h4l-3 6h-4z" fill="#d92d2f"/></g></svg>'
};
// Kendi türlerin için hazır tabela şekilleri (içine en çok 4 harf)
// Ortalama hız tespiti levhası: iki kamera ve ortada senin aracının sınırı. Sonu: kırmızı çizik.
const lvCam = (x, y) => `<g transform="translate(${x} ${y})"><rect width="9" height="9" rx="1.5" fill="#fff"/><rect x="1.6" y="2.6" width="4.6" height="3.6" rx=".8" fill="#111"/><path d="M6.2 3.6l2-1v3.8l-2-1z" fill="#111"/></g>`;
const limCirc = (cy, r, lim) => { const n = String(lim); return `<circle cx="20" cy="${cy}" r="${r}" fill="#fff" stroke="#d92d2f" stroke-width="${(r * 0.27).toFixed(1)}"/><text x="20" y="${cy + r * (n.length > 2 ? 0.33 : 0.38)}" font-size="${r * (n.length > 2 ? 0.92 : 1.12)}" font-weight="700" font-family="Arial,Helvetica,sans-serif" text-anchor="middle" fill="#111">${n}</text>`; };
// Hız sınırı levhası: kırmızı çerçeveli beyaz yuvarlak
let limIcon = lim => `<svg viewBox="0 0 40 40">${limCirc(20, 17, lim)}</svg>`;
// Sabit radar levhası: iki kamera, ortada senin aracının sınırı (sınır yoksa EDS levhası)
let radarIcon = lim => lim ? blueSq(lvCam(3.5, 4) + lvCam(27.5, 4) + limCirc(23.5, 12, lim)) : IC.radar;
function avgIcon(lim, end) {
  const cam = x => `<g transform="translate(${x} 16)"><rect width="9" height="9" rx="1.5" fill="#fff"/><rect x="1.6" y="2.6" width="4.6" height="3.6" rx=".8" fill="#111"/><path d="M6.2 3.6l2-1v3.8l-2-1z" fill="#111"/></g>`;
  const n = lim ? String(lim) : "";
  const mid = n ? `<text x="20" y="${n.length > 2 ? 28.6 : 29.2}" font-size="${n.length > 2 ? 8.6 : 10.5}" font-weight="700" font-family="Arial,Helvetica,sans-serif" text-anchor="middle" fill="#111">${n}</text>`
    : '<path d="M14.5 28.5h11l-1.6-3.2h-7.8z" fill="#111"/>';
  return blueSq(TX(11, "ORT. HIZ", 7.6) + cam(2.5) + cam(28.5) + `<circle cx="20" cy="25.5" r="9.6" fill="#fff" stroke="#d92d2f" stroke-width="2.6"/>` + mid
    + (end ? '<path d="M5 35 35 5" stroke="#d92d2f" stroke-width="4" stroke-linecap="round"/>' : ""));
}
IC.avgA = avgIcon(null); IC.avgB = avgIcon(null, true);
const SHAPES = {
  tri: { ad: "Uyarı üçgeni", mk: t => tri(TX(30, t, t.length > 2 ? 8 : 11, "#111")) },
  blue: { ad: "Mavi kare", mk: t => blueSq(TX(t.length > 2 ? 24 : 26, t, t.length > 2 ? 11 : 16)) },
  red: { ad: "Yasak dairesi", mk: t => `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#fff" stroke="#d92d2f" stroke-width="5"/>${TX(t.length > 2 ? 24 : 26, t, t.length > 2 ? 10 : 15, "#111")}</svg>` },
  yellow: { ad: "Sarı kare", mk: t => `<svg viewBox="0 0 40 40"><rect x="2" y="2" width="36" height="36" rx="5" fill="#f3b13a" stroke="#111" stroke-width="2"/>${TX(t.length > 2 ? 24 : 26, t, t.length > 2 ? 11 : 16, "#111")}</svg>` },
  green: { ad: "Yeşil levha", mk: t => `<svg viewBox="0 0 40 40"><rect x="1.5" y="6" width="37" height="28" rx="4" fill="#0f7a46" stroke="#fff" stroke-width="2"/>${TX(t.length > 2 ? 24 : 26, t, t.length > 2 ? 11 : 15)}</svg>` }
};
// Gerçek tabela resimleri (icons/signs/*.png). Listeye eklenen tür bu resmi kullanır.
const SIGN_FILES = ["yaya", "kasis"];
const fileIcon = n => `<svg viewBox="0 0 40 40"><image href="icons/signs/${n}.png" x="0" y="0" width="40" height="40" preserveAspectRatio="xMidYMid meet"/></svg>`;
for (const n of SIGN_FILES) IC[n] = fileIcon(n);
/* Yön tabelası: yeşil (otoyol), mavi (şehirlerarası), beyaz (şehir içi); her satır: yer adı + ok */
const SGCOL = { g: { bg: "#0f7a46", fg: "#fff", ad: "Yeşil (otoyol)" }, b: { bg: "#1d5bb8", fg: "#fff", ad: "Mavi (şehirlerarası)" }, w: { bg: "#fff", fg: "#111", ad: "Beyaz (şehir içi)" } };
const SGARR = { u: { ad: "Düz", sa: "düz", r: 0 }, ul: { ad: "Sol çapraz", sa: "sol çapraz", r: -45 }, l: { ad: "Sola", sa: "sola", r: -90 }, ur: { ad: "Sağ çapraz", sa: "sağ çapraz", r: 45 }, r: { ad: "Sağa", sa: "sağa", r: 90 }, d: { ad: "Aşağı (bu şerit)", sa: "bu şeritten", r: 180 } };
let sgArrow = (a, x, y, sz, col) => `<g transform="translate(${x} ${y}) rotate(${(SGARR[a] || SGARR.u).r}) scale(${sz / 24})"><path d="M0-11 9-1H3.5V11h-7V-1H-9z" fill="${col}"/></g>`;
function signSvg(sg, wMin) {
  const c = SGCOL[sg.c] || SGCOL.g, rows = (sg.r || []).filter(r => r && r.t).slice(0, 4);
  if (!rows.length) rows.push({ t: "?", a: "u" });
  const H = 40, w = Math.max(wMin || 220, 70 + Math.max(...rows.map(r => r.t.length)) * 15), h = rows.length * H + 12;
  const body = rows.map((r, i) => { const y = 6 + i * H + H / 2, right = r.a === "r" || r.a === "ur";
    return (i ? `<path d="M10 ${6 + i * H}H${w - 10}" stroke="${c.fg}" stroke-opacity=".5" stroke-width="1.5"/>` : "")
      + sgArrow(r.a, right ? w - 28 : 28, y, 26, c.fg)
      + `<text x="${right ? 16 : 52}" y="${y + 8}" font-size="23" font-weight="700" font-family="Arial,Helvetica,sans-serif" fill="${c.fg}">${esc(r.t)}</text>`; }).join("");
  return `<svg viewBox="0 0 ${w} ${h}" class="sign-sv"><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="8" fill="${c.bg}" stroke="${sg.c === "w" ? "#111" : "#fff"}" stroke-width="3"/>${body}</svg>`;
}
let signMini = sg => { const c = SGCOL[(sg && sg.c) || "g"] || SGCOL.g, r = (sg && sg.r && sg.r[0]) || { a: "u" };
  return `<svg viewBox="0 0 40 40"><rect x="1.5" y="5" width="37" height="30" rx="4" fill="${c.bg}" stroke="${sg && sg.c === "w" ? "#111" : "#fff"}" stroke-width="2"/>${sgArrow(r.a, 11, 20, 15, c.fg)}<path d="M20 15.5h13M20 20h11M20 24.5h13" stroke="${c.fg}" stroke-width="2.4" stroke-linecap="round"/></svg>`; };
const signSpeech = sg => { const rows = (sg.r || []).filter(r => r && r.t); if (!rows.length) return "";
  const a = rows[0].a || "u"; if (rows.every(r => (r.a || "u") === a)) return `${rows.map(r => r.t).join(", ")}: ${(SGARR[a] || SGARR.u).sa}`;
  return rows.map(r => `${r.t} ${(SGARR[r.a] || SGARR.u).sa}`).join(", "); };
IC.yon = signMini({ c: "g", r: [{ a: "r" }] });

const IMG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const imgIcon = u => IMG_RE.test(u || "") ? `<svg viewBox="0 0 40 40"><image href="${u}" x="0" y="0" width="40" height="40" preserveAspectRatio="xMidYMid meet"/></svg>` : IC.kaza;
// Yerleşik türler. say: sesli uyarı mesafeleri (range'den türetilir), hot: tabelanın büyüdüğü mesafe
const BT = {
  radar: { ad: "EDS sabit radar", kisa: "Radar", ses: "radar", ic: IC.radar, range: 900, lim: true, cam: 1 },
  seyyar: { ad: "Sık kurulan seyyar radar noktası", kisa: "Seyyar radar", ses: "seyyar radar", ic: IC.seyyar, range: 900, lim: true, cam: 1 },
  edsRed: { ad: "Kırmızı ışık ihlal kamerası", kisa: "Kırmızı ışık EDS", ses: "kırmızı ışık kamerası", ic: IC.edsRed, range: 500, cam: 1 },
  avgA: { ad: "Ortalama hız tespit başlangıcı", kisa: "Ort. hız başı", ses: "ortalama hız denetimi", ic: IC.avgA, range: 900, lim: true, cam: 1 },
  avgB: { ad: "Ortalama hız tespit sonu", kisa: "Ort. hız sonu", ses: "ortalama hız denetimi sonu", ic: IC.avgB, range: 600 },
  polis: { ad: "Polis kontrol noktası", kisa: "Polis kontrol noktası", ses: "polis kontrol noktası", ic: IC.polis, range: 900, cam: 1 },
  isikU: { ad: "Kırmızı ışık", kisa: "Kırmızı ışık", ic: IC.isikU, range: 200 },
  yaya: { ad: "Yaya geçidi", ic: IC.yaya, range: 200 },
  kasis: { ad: "Kasis", ic: IC.kasis, range: 200 },
  okul: { ad: "Okul geçidi", kisa: "Okul geçidi", ic: IC.okul, range: 450, lim: true },
  yon: { ad: "Yön tabelası", ses: "yön tabelası", ic: IC.yon, range: 500 },
  kazab: { ad: "Sık kaza yapılan bölge", kisa: "Kaza bölgesi", ses: "sık kaza yapılan bölge", ic: IC.kaza, range: 600 },
  hizsin: { ad: "Hız sınırı levhası", kisa: "Hız sınırı", ses: "hız sınırı", ic: limIcon("?"), range: 200, lim: true }
};
// Yalnız haritadan (Caradar ME) gelen türler: Caradar'da elle eklenmez
const HT = {
  pts: { ad: "Plaka takip sistemi", kisa: "PTS", ses: "plaka takip sistemi", ic: IC.pts, range: 500, cam: 1 },
  bariyer: { ad: "Bariyer", ses: "bariyer", ic: IC.bariyer, range: 300 },
  cukur: { ad: "Çukur", ses: "çukur", ic: IC.cukur, range: 200 },
  viraj: { ad: "Tehlikeli viraj", ses: "tehlikeli viraj", ic: IC.viraj, range: 400 },
  kaza: { ad: "Kaza", ses: "kaza", ic: IC.kaza, range: 600 }
};
const OSMT = {
  osmcam: { ad: "Radar", ses: "radar", ic: IC.osmRadar, range: 900, say: [600, 250], hot: 400, cam: 1 },
  osmbump: { ad: "Kasis", ses: "kasis", ic: IC.kasis, range: 200, say: [150], hot: 120 },
  isik: { ad: "Trafik ışığı", ic: IC.isik, range: 200, say: [], hot: 150 },
  limsg: { ad: "Hız sınırı", ses: "hız sınırı", ic: IC.kaza, range: 200, say: [40], hot: 120 }
};
// hız aşımı payı: 82 ve altı sınırlarda +5, üstünde +10
const tolFor = lim => lim <= 82 ? 5 : 10;
const T = {}; var setReady = false;
let ctypes = store.get("types", []), typeOv = store.get("typeOv", {});
if (!Array.isArray(ctypes)) ctypes = []; if (!typeOv || typeof typeOv !== "object") typeOv = {};
const sayFor = (range, cam) => cam ? [Math.round(range * 0.67 / 50) * 50, Math.round(range * 0.28 / 50) * 50] : [Math.round(range * 0.67 / 50) * 50];
// Editörün tür kataloğu (meta.json → uyariTurleri): Caradar'ın tanımadığı yeni türler buradan öğrenilir (simge, ad, ses, menzil)
let hKat = (store.get("hMeta", null) || {}).uyariTurleri || [];
// editörden gelen simge resim olarak gösterilir (içindeki kod çalışmaz)
const katIc = svg => `<svg viewBox="0 0 40 40"><image href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(svg || "").replace(/^<svg(?![^>]*xmlns=)/, '<svg xmlns="http://www.w3.org/2000/svg"'))}" x="0" y="0" width="40" height="40"/></svg>`;
function buildTypes() {
  for (const k of Object.keys(T)) delete T[k];
  for (const [id, b] of Object.entries(BT)) {
    const o = typeOv[id] || {}, range = o.range || b.range, voice = o.voice ?? true;
    T[id] = Object.assign({}, b, { id, range, voice, ic: o.img ? imgIcon(o.img) : b.ic, say: voice ? (id === "hizsin" ? [40] : sayFor(range, b.cam)) : [], hot: Math.round(range * 0.45), builtin: 1, custom: !!o.img });
  }
  for (const c of ctypes) {
    if (!c || !c.id || !c.ad) continue;
    const range = c.range || 400, voice = c.voice ?? true;
    T[c.id] = { id: c.id, ad: c.ad, ses: c.ad.toLocaleLowerCase("tr"), ic: c.img ? imgIcon(c.img) : (SHAPES[c.shape] || SHAPES.tri).mk(esc(c.txt || "!")), range, voice, say: voice ? sayFor(range, false) : [], hot: Math.round(range * 0.45), lim: !!c.lim, user: 1 };
  }
  for (const [id, b] of Object.entries(HT)) T[id] = Object.assign({}, b, { id, voice: true, say: sayFor(b.range, b.cam), hot: Math.round(b.range * 0.45), map: 1 });
  for (const k of Array.isArray(hKat) ? hKat : []) {
    if (!k || typeof k.id !== "string" || !/^[\w-]{1,30}$/.test(k.id) || T[k.id] || OSMT[k.id]) continue;
    const range = Math.max(50, Math.min(3000, +k.menzil || 400)), cam = k.kamera ? 1 : 0, ad = String(k.ad || k.id).slice(0, 60);
    T[k.id] = { id: k.id, ad, ses: String(k.ses || ad).toLocaleLowerCase("tr").slice(0, 60), ic: k.svg ? katIc(k.svg) : IC.kaza, range, cam, lim: !!k.lim, voice: true, say: sayFor(range, cam), hot: Math.round(range * 0.45), map: 1, kat: 1 };
  }
  // Haritadaki (Caradar ME) adlar: iki uygulamada da aynı ad görünsün
  for (const k of Array.isArray(hKat) ? hKat : []) if (k && T[k.id] && !T[k.id].kat && !T[k.id].custom && typeof k.ad === "string" && k.ad) T[k.id].ad = k.ad.slice(0, 60);
  Object.assign(T, OSMT);
  if (typeof applySigV === "function" && setReady) applySigV();
}
buildTypes();
/* Tek kaynak: simgeler Caradar ME'nin kendi simge dosyasından (js/ikonlar.js) gelir.
   Editörde bir simge değişince Caradar da aynısını gösterir. Dosya gelmezse Caradar'ın kendi kopyası kalır. */
const ED_IKON = new URL("../caradar-harita/js/ikonlar.js", document.currentScript ? document.currentScript.src : location.href).href;
let edIk = null;
function edIkUygula(m) {
  if (!m || !m.IC || typeof m.IC !== "object") return;
  edIk = m;
  for (const [k, v] of Object.entries(m.IC)) if (typeof v === "string" && v.startsWith("<svg")) IC[k] = v;
  if (typeof m.limIcon === "function") limIcon = m.limIcon;
  if (typeof m.radarIcon === "function") radarIcon = m.radarIcon;
  if (typeof m.avgIcon === "function") avgIcon = m.avgIcon;
  if (typeof m.sgArrow === "function") sgArrow = m.sgArrow;
  if (typeof m.signSvg === "function") signSvg = m.signSvg;
  if (typeof m.signMini === "function") signMini = m.signMini;
  if (m.SGCOL) { for (const k of Object.keys(SGCOL)) delete SGCOL[k]; Object.assign(SGCOL, m.SGCOL); }
  if (m.SGARR) Object.assign(SGARR, m.SGARR);
  IC.yon = signMini({ c: "g", r: [{ a: "r" }] });
  const ad = { osmcam: "osmRadar", osmbump: "kasis" };
  for (const t of [BT, HT, OSMT]) for (const id of Object.keys(t)) { const k = ad[id] || id; if (IC[k] && t[id].ic !== undefined && id !== "hizsin" && id !== "limsg") t[id].ic = IC[k]; }
  BT.hizsin.ic = limIcon("?");
  buildTypes();
  if (typeof sgColUi === "function") sgColUi();
  try { drawUser(); for (const mk of osmMk.values()) lyOsm.removeLayer(mk); osmMk.clear(); drawOsm(true); } catch (e) { }
}
/* Tek harita: Caradar haritayı editörün kendi çizim koduyla (js/harita.js, veri.js) çizer.
   Editörde çizim nasıl değişirse Caradar'da da öyle görünür. Dosyalar gelmezse Caradar'ın eski çizimi kalır. */
const ED_JS = f => new URL(f, ED_IKON).href;
let ED = null, HV = null;
const HVR = new Map(); // varlık id -> kaç karoda var (karo bellekten atılınca son kopyası silinir)
function edMotorYukle() {
  return Promise.all([import(ED_JS("harita.js")), import(ED_JS("veri.js")), import(ED_JS("nesneler.js"))]).then(([h, v, n]) => {
    if (typeof h.Harita !== "function" || typeof v.Veri !== "function") return;
    ED = { Harita: h.Harita, Veri: v.Veri, NESNE: n.NESNE || {}, KATEGORI: n.KATEGORI || {} }; hvYeni();
    try { hLayer.redraw(); drawOsm(true); } catch (e) { }
  }).catch(e => console.warn("editör çizimi yüklenemedi", e));
}
function hvYeni() { if (!ED) return; HV = new ED.Veri(); HVR.clear(); HV.meta = HB.meta; hvStil(); for (const t of HB.tiles.values()) { t.hv = 0; hvEkle(t); } }
function hvStil() { if (HV) { HV.meta = HB.meta; HV._set({ id: -1, k: "s", renk: Object.assign({}, (HB.meta && HB.meta.alanRenk) || {}) }); } }
function hvIds(j) { const o = []; for (const n of j.n || []) if (Array.isArray(n)) o.push(n[0]); for (const k of ["y", "u", "l", "o", "r", "a"]) for (const x of j[k] || []) if (x && x.id != null) o.push(x.id); return o; }
function hvEkle(t) {
  if (!HV || !t || !t.j || t.hv) return; t.hv = 1;
  try {
    HV.loadTile(t.j);
    for (const y of t.j.y || []) { const w = y && HV.e.get(y.id); if (w && w.k === "y") HV._idxWay(w); }
  } catch (e) { console.warn("karo okunamadı", e); }
  for (const id of hvIds(t.j)) HVR.set(id, (HVR.get(id) || 0) + 1);
}
function hvSil(t) {
  if (!HV || !t || !t.hv) return; t.hv = 0;
  for (const id of hvIds(t.j).reverse()) { const c = (HVR.get(id) || 0) - 1; if (c > 0) HVR.set(id, c); else { HVR.delete(id); try { HV._del(id); } catch (e) { } } }
}
function edIkYukle(yeni) { return import(ED_IKON + (yeni ? "?v=" + Date.now().toString(36) : "")).then(edIkUygula).catch(() => { }); }
// Noktaya özel simge: ortalama hız levhaları kendi sınırını gösterir
function limOf(c) {
  if (c.lim) return c.lim;
  if (c.t !== "avgB") return null;
  const pp = c.p || c;
  if (pp.hb && pp.a != null) { const s = HB.al.find(x => x.t === "avgA" && x.hid === pp.a); if (s) return s.lim || null; }
  let best = null, bd = 60000;
  for (const p of allPts()) if (p.t === "avgA" && p.lim) { const d = dist(c.lat, c.lon, p.lat, p.lon); if (d < bd) { bd = d; best = p.lim; } }
  return best;
}
function icOf(c) {
  const ty = T[c.t]; if (!ty) return IC.kaza;
  if ((c.t === "avgA" || c.t === "avgB") && !ty.custom) return avgIcon(limOf(c), c.t === "avgB");
  if ((c.t === "radar" || c.t === "seyyar") && !ty.custom && c.lim) return radarIcon(c.lim);
  if (c.t === "limsg" || (c.t === "hizsin" && !ty.custom && limOf(c))) return limIcon(c.t === "limsg" ? c.lim : limOf(c));
  const sg = c.sign || (c.p && c.p.sign); if (c.t === "yon" && !ty.custom && sg) return signMini(sg);
  return ty.ic;
}
const userTypes = () => Object.keys(BT).filter(t => t !== "hizsin").concat(ctypes.filter(c => c && T[c.id]).map(c => c.id));

/* ---------- durum ---------- */
const DEF_SET = { poi: true, vmode: "rec", voice: "", rate: 1.02, limsg: true, theme: "auto", tol: 6, osm: true, sig: true, sigV: true, sinyal: true, vsess: "solo", bump: true, lanes: true, prov: true, sound: false, simV: 100, up: "hdg", tilt: false };
let set = Object.assign({}, DEF_SET, store.get("set", {}));
// haritadaki trafik ışıkları: ayar açıksa 150 m kala sesli
function applySigV() { T.isik = Object.assign({}, OSMT.isik, { say: set.sigV ? [150] : [] }); }
setReady = true; applySigV();
// Eğik görünüm iPhone'da haritayla rota çizgisini kaydırıyor ve altta siyah boşluk bırakıyordu: bir kereliğine kapatılır
if (!store.get("tiltOff1", false)) { set.tilt = false; store.set("set", set); store.set("tiltOff1", true); }
// test sürüşü hızı bir kereliğine 100 km/s yapılır
if (!store.get("sim100", false)) { set.simV = 100; store.set("set", set); store.set("sim100", true); }
// ses bir kereliğine telefonunuzda çalıştığı bilinen moda alınır (müzik durabilir ama uyarılar her zaman duyulur)
if (!store.get("solo1", false)) { set.vsess = "solo"; store.set("set", set); store.set("solo1", true); }
let points = store.get("points", []);
if (!Array.isArray(points)) points = [];
// eski iki noktalı "koridor" kayıtları → başlangıç + son tabelası
if (points.some(p => p && p.t === "avg")) {
  const out = [];
  for (const p of points) {
    if (!p || p.t !== "avg") { out.push(p); continue; }
    out.push(Object.assign({}, p, { t: "avgA", lat2: undefined, lon2: undefined }));
    if (p.lat2 != null) out.push({ id: p.id + "b", t: "avgB", lat: p.lat2, lon: p.lon2, at: p.at });
  }
  points = out.map(p => JSON.parse(JSON.stringify(p))); store.set("points", points);
}
// Caradar ME haritası (harita/ klasörü): meta, bellekteki karolar, şu anki çevrenin uyarıları
const HB = { meta: store.get("hMeta", null), tiles: new Map(), pend: new Map(), bina: new Map(), bpend: new Map(), blist: store.get("hBina", null), src: store.get("hSrc", null), P: new Map(), on: false, al: [], ver: "", fail: 0, mt: 0 };
// Kullanıcının kendi noktaları + haritadan gelen uyarılar (ortalama hız gibi bütün noktalara bakan işler için)
// harita doğrudan editörün deposundan; src: { sha: son kayıt, blobs: { dosya yolu: içerik kimliği } }
const HREPO = "guzelhanac-52/caradar-harita", HCACHE = "cr-harita-v1";
const allPts = () => HB.on ? points.concat(HB.al) : points;
let osmNodes = store.get("osmNodes", []); // [id, lat, lon, kind, maxspeed|null, dir|null]
if (!Array.isArray(osmNodes)) osmNodes = [];
let resumeAsked = false, pos = null, posView = null, prevFix = null, follow = true, manualZoom = null, progMove = false;
let simRun = null; // test sürüşü
const spoken = new Map();
let lastBeep = 0, wakeLock = null, audio = null;

/* ---------- harita ---------- */
const last = store.get("last", [39.92, 32.85, 13]);
/* Harita döndürme: eklenti yerine haritanın kutusu CSS ile döndürülür. Kutu, ekranın köşegeni kadar büyük bir kare
   ve ekranın ortasında durur; böylece hangi açıda dönerse dönsün ekranda boşluk kalmaz. Leaflet içeride hep
   "kuzey yukarı" çalışır (iPhone'da sorunsuz olan mod); dokunma ve sürükleme dönüş açısına göre çevrilir. */
const mapEl = $("map");
function iosGap() {
  const st = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const g = st && innerHeight > innerWidth ? screen.height - innerHeight : 0;
  return g > 0 && g <= 120 ? g : 0;
}
function sizeMap() {
  const W = innerWidth, H = innerHeight + iosGap(), D = Math.ceil(Math.hypot(W, H)) + 8;
  Object.assign(mapEl.style, { width: D + "px", height: D + "px", left: (W - D) / 2 + "px", top: (H - D) / 2 + "px" });
}
sizeMap();
const map = L.map("map", { zoomControl: false, attributionControl: false, zoomSnap: 0.25, tap: true }).setView([last[0], last[1]], last[2] || 13);
let brgDeg = 0;
map.getBearing = () => brgDeg;
map.setBearing = b => { brgDeg = ((b % 360) + 540) % 360 - 180; mapEl.style.transform = brgDeg ? `rotate(${brgDeg}deg)` : ""; mapEl.style.setProperty("--unrot", -brgDeg + "deg"); turnMe(); };
map.getPitch = () => 0;
// ekrandaki dokunma noktası → haritanın (dönmemiş) iç koordinatı
map.mouseEventToContainerPoint = e => {
  const r = mapEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, t = -brgDeg * D2R;
  const dx = e.clientX - cx, dy = e.clientY - cy;
  return L.point(mapEl.offsetWidth / 2 + dx * Math.cos(t) - dy * Math.sin(t), mapEl.offsetHeight / 2 + dx * Math.sin(t) + dy * Math.cos(t));
};
// harita sürüklenirken parmağın hareketi de dönüş açısına göre çevrilir
{
  const dr = map.dragging._draggable;
  dr._onMove = function (e) {
    if (!this._enabled) return;
    if (e.touches && e.touches.length > 1) { this._moved = true; return; }
    const first = e.touches && e.touches.length === 1 ? e.touches[0] : e;
    const ox = first.clientX - this._startPoint.x, oy = first.clientY - this._startPoint.y;
    if (!ox && !oy) return;
    if (Math.abs(ox) + Math.abs(oy) < this.options.clickTolerance) return;
    const t = -brgDeg * D2R, offset = L.point(ox * Math.cos(t) - oy * Math.sin(t), ox * Math.sin(t) + oy * Math.cos(t));
    L.DomEvent.preventDefault(e);
    if (!this._moved) { this.fire("dragstart"); this._moved = true; L.DomUtil.addClass(document.body, "leaflet-dragging"); this._lastTarget = e.target || e.srcElement; if (this._lastTarget && this._lastTarget.classList) L.DomUtil.addClass(this._lastTarget, "leaflet-drag-target"); }
    this._newPos = this._startPos.add(offset); this._moving = true; this._lastEvent = e; this._updatePosition();
  };
}
addEventListener("resize", () => setTimeout(() => { sizeMap(); map.invalidateSize(); }, 120));

const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, crossOrigin: true, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);

/* ---------- Caradar haritasının çizimi (klasik stil, harita editöründeki gibi) ----------
   Kutunun içinde ve yakınlık 13 ve üstünde OSM karosunun üstüne kendi karomuz çizilir: zemin, alanlar, yollar, kavşak alanları,
   tek yön okları, yol adları. Renkler editörün TUR / ALAN tablolarından. Dışarıda OSM karosu görünür. */
const HTS = {
  yaya: { renk: "#fa8072", kenar: "#ffffff", gen: 3, sira: 1, min: 16, kesik: [5, 4] },
  ozelicyol: { renk: "#b8b8b8", kenar: "#555555", gen: 5, sira: 2, min: 15, kesik: [8, 5] },
  toprak: { renk: "#b07a3c", kenar: "#ffffff", gen: 4, sira: 3, min: 14, kesik: [9, 5] },
  icyol: { renk: "#ffffff", kenar: "#666666", gen: 5, sira: 4, min: 15 },
  otoparkyolu: { renk: "#cfe0ff", kenar: "#1d5bb8", gen: 5, sira: 4.5, min: 15 },
  sokak: { renk: "#ffffff", kenar: "#444444", gen: 7, sira: 5, min: 14 },
  cadde: { renk: "#f3f312", kenar: "#70372f", gen: 9, sira: 6, min: 12 },
  anacadde: { renk: "#f99806", kenar: "#70372f", gen: 10, sira: 7, min: 10 },
  sehirlerarasi: { renk: "#dd2f22", kenar: "#70372f", gen: 10, sira: 8, min: 10 },
  otoyol: { renk: "#cf2081", kenar: "#70372f", gen: 11, sira: 9, min: 9 }
};
const HALAN = { tarla: ["#cdebb0", 1], orman: ["#add19e", 2], sanayi: ["#ebdbe8", 3], ticari: ["#f2dad9", 3], askeri: ["#f0c8c0", 3], egitim: ["#fff4c2", 4], saglik: ["#ffe0e6", 4], mezarlik: ["#aacbaf", 5], park: ["#c8facc", 6], spor: ["#aae0cb", 7], su: ["#aad3df", 8] };
const HZEMIN = "#f2efe9", HMINZ = 13;
// editörün yol ve alan türleri (renk, kalınlık, sıra): katalog kendi tablomuzun üstüne yazılır, yeni tür de eklenir
const HTUR = { otoyol: "motorway", sehirlerarasi: "trunk", anacadde: "primary", cadde: "secondary", sokak: "residential" };
const HKAT_YOL = new Set();
function hKatUygula(m) {
  if (!m) return;
  for (const t of Array.isArray(m.yolTurleri) ? m.yolTurleri : []) {
    if (!t || typeof t.id !== "string") continue;
    const o = HTS[t.id] || {};
    HTS[t.id] = { renk: t.renk || o.renk || "#ffffff", kenar: t.kenar || o.kenar || "#444444", gen: +t.gen || o.gen || 6, sira: +t.sira || o.sira || 5, min: +t.min || o.min || 14, kesik: Array.isArray(t.kesik) ? t.kesik : o.kesik };
    if (t.arac && !HTUR[t.id]) HKAT_YOL.add(t.id);
  }
  for (const t of Array.isArray(m.alanTurleri) ? m.alanTurleri : []) if (t && typeof t.id === "string" && t.renk) HALAN[t.id] = [t.renk, +t.sira || (HALAN[t.id] || [0, 5])[1]];
}
hKatUygula(store.get("hMeta", null));
const hMx = lon => (lon + 180) / 360, hMy = lat => { const s = Math.sin(lat * D2R); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
const hLon = x => x * 360 - 180, hLat = y => R2D * Math.atan(Math.sinh(Math.PI * (1 - 2 * y)));
const hWf = z => z >= 19 ? 1.6 : z >= 18 ? 1.3 : z >= 17 ? 1 : z >= 16 ? 0.75 : z >= 15 ? 0.55 : z >= 14 ? 0.42 : 0.32;
function hBox(o, P) { // yolun / alanın sınır kutusu (noktalarının hepsi bellekteyse saklanır)
  if (o.bb) return o.bb;
  let a = 90, b = 180, c = -90, d = -180, all = true;
  if (o.p) for (const q of o.p) { a = Math.min(a, q[0]); c = Math.max(c, q[0]); b = Math.min(b, q[1]); d = Math.max(d, q[1]); }
  else for (const id of o.n) { const q = P.get(id); if (!q) { all = false; continue; } a = Math.min(a, q[0]); c = Math.max(c, q[0]); b = Math.min(b, q[1]); d = Math.max(d, q[1]); }
  const bb = [a, b, c, d]; if (all) o.bb = bb; return bb;
}
// binalar: harita/bina/{k}.json → { b: [[id, enlem0, boylam0, Δenlem, Δboylam, ...]] } (milyonda bir derece, tam sayı)
function hBina(k) {
  if (HB.bina.has(k)) return Promise.resolve();
  if (HB.bpend.has(k)) return HB.bpend.get(k);
  const pr = hGet("harita/bina/" + k + ".json")
    .then(j => { const L = [];
      for (const q of j.b || []) { if (!Array.isArray(q) || q.length < 7) continue; const p = []; let la = 0, lo = 0;
        for (let i = 1; i + 1 < q.length; i += 2) { la += q[i]; lo += q[i + 1]; p.push([la / 1e6, lo / 1e6]); }
        L.push({ p, bb: null }); }
      HB.bina.set(k, L); if (HB.bina.size > 40) for (const x of HB.bina.keys()) { if (HB.bina.size <= 40) break; if (x !== k) HB.bina.delete(x); } })
    .finally(() => HB.bpend.delete(k));
  HB.bpend.set(k, pr); return pr;
}
async function hDrawTile(cv, co) {
  // kendi çizimimiz binalar haritaya girince açılır (bina/liste.json); o zamana kadar OSM resmi (evler görünsün)
  const m = HB.meta, bl = HB.blist; if (!m || !bl || !bl.length || co.z < HMINZ) return false;
  const z = co.z, n = 1 << z, la1 = hLat(co.y / n), la0 = hLat((co.y + 1) / n), lo0 = hLon(co.x / n), lo1 = hLon((co.x + 1) / n), K = m.kutu;
  const kutuda = !(la1 < K[0] || la0 > K[2] || lo1 < K[1] || lo0 > K[3]), icinde = la0 >= K[0] && la1 <= K[2] && lo0 >= K[1] && lo1 <= K[3];
  const serit = !icinde && hSeritKaro(la0, lo0, la1, lo1), ilce = icinde ? [] : hIlceKaro(la0, lo0, la1, lo1); if (!kutuda && !serit && !ilce.length) return false;
  const need = hNeed(la0, lo0, la1, lo1).filter(k => m.karolar.includes(k));
  const bneed = z >= 15 ? hNeedB(la0, lo0, la1, lo1).filter(k => bl.includes(k)) : [];
  await Promise.allSettled(need.map(hTile).concat(bneed.map(hBina)));
  if (HB.meta !== m) return false;
  hTrim(new Set(need));
  if (ED && HV) { for (const k of need) hvEkle(HB.tiles.get(k)); return hCiz(cv, co, bneed, serit, ilce); }
  if (!kutuda) return false;
  const P = HB.P, f = hWf(z), r = cv.width / 256, c = cv.getContext("2d");
  const S = 256 * n, ox = co.x * 256, oy = co.y * 256, X = lon => hMx(lon) * S - ox, Y = lat => hMy(lat) * S - oy;
  const mg = 30 / S * 360; // kenardan taşan çizgiler için pay (derece)
  const hit = bb => !(bb[2] < la0 - mg || bb[0] > la1 + mg || bb[3] < lo0 - mg || bb[1] > lo1 + mg);
  c.setTransform(r, 0, 0, r, 0, 0);
  // kutunun dışı boş kalsın (orada OSM görünür)
  c.save(); c.beginPath(); const bx0 = Math.max(0, X(K[1])), bx1 = Math.min(256, X(K[3])), by0 = Math.max(0, Y(K[2])), by1 = Math.min(256, Y(K[0])); c.rect(bx0, by0, bx1 - bx0, by1 - by0); c.clip();
  c.fillStyle = HZEMIN; c.fillRect(0, 0, 256, 256);
  const ways = [], areas = [], kav = [];
  for (const k of need) { const t = HB.tiles.get(k); if (!t) continue;
    for (const w of t.r) { if (z < (HTS[w.tur] || HTS.sokak).min) continue; if (hit(hBox(w, P))) ways.push(w); }
    for (const a of t.a) if (hit(hBox(a, P))) (a.t === "kavsak" ? kav : areas).push(a); }
  // zemin alanları: küçük sıradan büyüğe, aynı sırada büyük önce
  const ar = a => (a.bb[2] - a.bb[0]) * (a.bb[3] - a.bb[1]), renk = m.alanRenk || {};
  areas.sort((p, q) => ((HALAN[p.t] || [0, 0])[1] - (HALAN[q.t] || [0, 0])[1]) || ar(q) - ar(p));
  for (const a of areas) {
    if (!HALAN[a.t] && !renk[a.t]) continue;
    const w = (a.bb[3] - a.bb[1]) / 360 * S, h = (hMy(a.bb[0]) - hMy(a.bb[2])) * S; if (w < 2 && h < 2) continue;
    c.beginPath(); a.p.forEach((q, i) => i ? c.lineTo(X(q[1]), Y(q[0])) : c.moveTo(X(q[1]), Y(q[0]))); c.closePath();
    c.fillStyle = renk[a.t] || HALAN[a.t][0]; c.fill();
  }
  // binalar (OSM'den bir kez alındı, sonra editörde düzenlenir)
  if (bneed.length) {
    c.beginPath();
    for (const k of bneed) for (const b of HB.bina.get(k) || []) {
      if (!hit(hBox(b, P))) continue;
      b.p.forEach((q, i) => i ? c.lineTo(X(q[1]), Y(q[0])) : c.moveTo(X(q[1]), Y(q[0]))); c.closePath();
    }
    c.fillStyle = "#d9d0c9"; c.fill(); c.lineWidth = 0.7; c.strokeStyle = "#c4b5aa"; c.stroke();
  }
  // yollar türlerine göre: önce kenar, sonra dolgu (köprüler en üstte)
  c.lineCap = "round"; c.lineJoin = "round";
  const groups = new Map(), sira = new Map();
  for (const w of ways) {
    const key = w.tur + (w.bag ? "|b" : "") + (w.kopru ? "|k" : "") + (w.tunel ? "|t" : "") + (w.izin ? "|i" : "");
    let g = groups.get(key); if (!g) groups.set(key, g = { tur: w.tur, bag: w.bag, kopru: w.kopru, tunel: w.tunel, izin: w.izin, p: new Path2D() });
    let first = true;
    for (const id of w.n) { const q = P.get(id); if (!q) { first = true; continue; } const x = X(q[1]), y = Y(q[0]); if (first) { g.p.moveTo(x, y); first = false; } else g.p.lineTo(x, y); }
    if (kav.length && !w.bag) { const sr = (HTS[w.tur] || HTS.sokak).sira; for (const id of w.n) if ((sira.get(id) || 0) < sr) sira.set(id, sr); }
  }
  const order = [...groups.values()].sort((a, b) => ((HTS[a.tur] || HTS.sokak).sira + (a.kopru ? 20 : 0)) - ((HTS[b.tur] || HTS.sokak).sira + (b.kopru ? 20 : 0)));
  for (const g of order) { const T = HTS[g.tur] || HTS.sokak; c.lineWidth = T.gen * f * (g.bag ? 0.7 : 1) + (T.kesik ? 1.5 : z >= 16 ? 3 : 2) + (g.kopru ? 2 : 0); c.strokeStyle = g.kopru ? "#000" : g.izin ? "#2f9e44" : T.kenar; c.setLineDash(g.tunel ? [6, 4] : []); c.stroke(g.p); }
  c.setLineDash([]);
  for (const g of order) { const T = HTS[g.tur] || HTS.sokak; c.lineWidth = T.gen * f * (g.bag ? 0.7 : 1); c.strokeStyle = T.renk; c.globalAlpha = g.tunel ? 0.6 : 1; c.setLineDash(T.kesik ? T.kesik.map(x => x * Math.max(0.6, f)) : []); c.stroke(g.p); }
  c.globalAlpha = 1; c.setLineDash([]);
  // kavşak alanları: kavşaktaki en büyük yolun renginde dolu
  for (const a of kav) {
    let sr = 0; for (const id of a.n || []) sr = Math.max(sr, sira.get(id) || 0);
    const T = Object.values(HTS).find(t => t.sira === sr) || HTS.sokak;
    c.beginPath(); a.p.forEach((q, i) => i ? c.lineTo(X(q[1]), Y(q[0])) : c.moveTo(X(q[1]), Y(q[0]))); c.closePath();
    c.fillStyle = T.renk; c.fill(); c.lineWidth = T.gen * f; c.strokeStyle = T.renk; c.stroke();
  }
  // tek yön okları
  if (z >= 17) {
    c.fillStyle = "rgba(40,40,40,.75)";
    for (const w of ways) {
      if (!w.tek) continue; let acc = 30;
      for (let i = 0; i < w.n.length - 1; i++) {
        const a = P.get(w.n[i]), b = P.get(w.n[i + 1]); if (!a || !b) continue;
        const ax = X(a[1]), ay = Y(a[0]), bx = X(b[1]), by = Y(b[0]), L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax) + (w.tek < 0 ? Math.PI : 0);
        let t = acc;
        while (t < L) { const x = ax + (bx - ax) * t / L, y = ay + (by - ay) * t / L;
          if (x > -10 && y > -10 && x < 266 && y < 266) { c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.moveTo(4, 0); c.lineTo(-3, -3); c.lineTo(-1.5, 0); c.lineTo(-3, 3); c.closePath(); c.fill(); c.restore(); }
          t += 70; }
        acc = t - L;
      }
    }
  }
  // yol adları (karonun içine tam sığanlar)
  if (z >= 16) {
    c.font = "600 12px -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    const boxes = [];
    for (const w of ways.filter(w => w.ad).sort((a, b) => (HTS[b.tur]?.sira || 0) - (HTS[a.tur]?.sira || 0))) {
      let best = null, bl = 0;
      for (let i = 0; i < w.n.length - 1; i++) { const a = P.get(w.n[i]), b = P.get(w.n[i + 1]); if (!a || !b) continue; const s4 = [X(a[1]), Y(a[0]), X(b[1]), Y(b[0])], L = Math.hypot(s4[2] - s4[0], s4[3] - s4[1]); if (L > bl) { bl = L; best = s4; } }
      const tw = c.measureText(w.ad).width; if (!best || bl < tw + 16) continue;
      const x = (best[0] + best[2]) / 2, y = (best[1] + best[3]) / 2;
      let ang = Math.atan2(best[3] - best[1], best[2] - best[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
      const hw = Math.abs(Math.cos(ang)) * tw / 2 + 6, hh = Math.abs(Math.sin(ang)) * tw / 2 + 8, box = [x - hw, y - hh, x + hw, y + hh];
      if (box[0] < 0 || box[1] < 0 || box[2] > 256 || box[3] > 256 || boxes.some(b => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue;
      boxes.push(box); c.save(); c.translate(x, y); c.rotate(ang);
      c.lineWidth = 3; c.strokeStyle = "rgba(255,255,255,.9)"; c.strokeText(w.ad, 0, 0); c.fillStyle = "#222"; c.fillText(w.ad, 0, 0); c.restore();
    }
  }
  c.restore();
  return true;
}
// editörün çizim kodu bu karoya: Harita'nın yöntemleri 256 px'lik karo için kurulmuş bir görünümle çağrılır
function hCiz(cv, co, bneed, serit, ilce) {
  const z = co.z, n = 1 << z, r = cv.width / 256, K = HB.meta.kutu, S = 256 * n;
  const X = lon => hMx(lon) * S - co.x * 256, Y = lat => hMy(lat) * S - co.y * 256;
  const bina = new Map();
  for (const k of bneed) { const L = HB.bina.get(k); if (!L) continue;
    if (!L.m) { for (const b of L) { b.m = b.p.map(q => [hMx(q[1]), hMy(q[0])]); const xs = b.m.map(q => q[0]), ys = b.m.map(q => q[1]); b.b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; } L.m = 1; }
    bina.set(k, L); }
  const V = Object.create(ED.Harita.prototype);
  Object.assign(V, { fg: cv, dpr: r, w: 256, h: 256, z, cx: (co.x + 0.5) / n, cy: (co.y + 0.5) / n, v: HV, st: {}, bina, alanOpak: 1, onizleme: false, tamIcinde: true,
    goster: { yol: true, icyol: true, uyari: false, tabela: false, isik: false, nesne: false, alan: true, ad: true, tel: false },
    redraw() { }, drawVertices() { }, drawPoints() { }, drawOverlay() { } }); // uyarı, tabela ve yerler Caradar'da işaret olarak (dik dursun, dokunulsun)
  const c = cv.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0);
  // kutunun dışı boş kalsın (orada OSM görünür)
  const bx0 = Math.max(0, X(K[1])), bx1 = Math.min(256, X(K[3])), by0 = Math.max(0, Y(K[2])), by1 = Math.min(256, Y(K[0]));
  c.save(); c.beginPath(); c.rect(bx0, by0, bx1 - bx0, by1 - by0); c.clip();
  V.drawFg();
  c.setTransform(r, 0, 0, r, 0, 0); c.globalCompositeOperation = "destination-over"; c.fillStyle = HZEMIN; c.fillRect(0, 0, 256, 256);
  c.restore(); c.globalCompositeOperation = "source-over";
  // kutunun dışındaki şerit: yalnız kendi yollarımız, OSM resminin üstüne (zemini boyanmaz, çevresi kaybolmaz)
  const ilceYol = () => { for (const { p } of ilce) { p.forEach((q, i) => i ? c.lineTo(X(q[1]), Y(q[0])) : c.moveTo(X(q[1]), Y(q[0]))); c.closePath(); } };
  if (ilce.length) { // kutunun dışında tamamı bizim olan ilçe: sınırının içi zeminiyle birlikte kendi çizimimiz
    c.save(); c.beginPath(); ilceYol(); c.clip(); V.drawFg();
    c.setTransform(r, 0, 0, r, 0, 0); c.globalCompositeOperation = "destination-over"; c.fillStyle = HZEMIN; c.fillRect(0, 0, 256, 256); c.restore(); c.globalCompositeOperation = "source-over";
  }
  if (serit) { c.save(); c.beginPath(); c.rect(0, 0, 256, 256); if (bx1 > bx0 && by1 > by0) c.rect(bx0, by0, bx1 - bx0, by1 - by0); ilceYol(); c.clip("evenodd"); V.drawFg(); c.restore(); }
  return true;
}
const HLayer = L.GridLayer.extend({
  createTile(co, done) {
    const cv = document.createElement("canvas"), r = Math.min(2, Math.ceil(window.devicePixelRatio || 1)); cv.width = cv.height = 256 * r;
    hDrawTile(cv, co).catch(e => console.warn("karo çizimi", e)).then(() => done(null, cv));
    return cv;
  }
});
map.on("zoomend", () => $("map").classList.toggle("z17", map.getZoom() >= 17));
const hLayer = new HLayer({ maxZoom: 22, minZoom: HMINZ, updateWhenIdle: true, keepBuffer: 1 }).addTo(map);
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
    if (!T[p.t] || p.t === "hizsin" || p.t === "yon") continue;
    if (nav && !fresh.has(p.id) && !onRoute(p.lat, p.lon, p.dir, ROUTE_TOL_USER)) continue;
    const mk = L.marker([p.lat, p.lon], { icon: pinIcon(icOf(p)), keyboard: false }).addTo(lyUser);
    mk.bindPopup(() => popupFor(p));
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
  const q = posView || pos;
  const p = { id: uid(), t, lat: +q.lat.toFixed(6), lon: +q.lon.toFixed(6), at: today() };
  if (q.hdg != null && q.spd > 3) p.dir = Math.round(q.hdg);
  fresh.add(p.id); points.push(p); savePoints();
  toast(`${T[t].kisa || T[t].ad} eklendi${p.dir != null ? " (bu yön için)" : ""}.`, "Geri al", () => { points = points.filter(x => x.id !== p.id); savePoints(); }, T[t].lim ? "Sınır yaz" : "Düzenle", () => openAdd({ edit: p }));
}

/* ---------- ekleme / düzenleme sayfası ---------- */
let addCtx = null;
function openAdd(ctx) {
  addCtx = ctx; const ed = ctx.edit;
  let sel = ed ? ed.t : (ctx.t || "radar");
  $("hAdd").textContent = ed ? "Uyarıyı düzenle" : "Uyarı ekle";
  const types = $("types");
  types.innerHTML = userTypes().map(t => `<button type="button" class="tp" data-t="${t}" aria-pressed="${t === sel}">${T[t].ic}${esc(T[t].kisa || T[t].ad)}</button>`).join("");
  types.onclick = e => { const b = e.target.closest(".tp"); if (!b) return; sel = b.dataset.t; for (const x of types.children) x.setAttribute("aria-pressed", x === b); upd(); };
  $("iLimit").value = ed && ed.lim ? ed.lim : "";
  $("iNote").value = ed ? ed.note || "" : "";
  const canDir = ed ? ed.dir != null || (pos && pos.hdg != null) : (pos && pos.hdg != null && pos.spd > 3 && dist(pos.lat, pos.lon, ctx.lat, ctx.lon) < 80);
  $("rDir").hidden = !canDir;
  $("iDir").checked = ed ? ed.dir != null : !!canDir;
  $("dirTxt").textContent = ed && ed.dir != null ? "Sadece kaydedildiği yönde uyar" : "Sadece şu anki gidiş yönümde uyar";
  $("aDel").hidden = !ed;
  // yön tabelası düzenleyici
  const sg = (ed && ed.sign) || { c: "g", r: [] };
  sgState = { c: sg.c || "g", dir: ed ? ed.dir ?? null : (canDir ? Math.round(pos.hdg) : null), live: !ed && !!canDir };
  for (const b of $("sgCol").children) b.setAttribute("aria-pressed", b.dataset.v === sgState.c);
  [...$("sgRows").querySelectorAll(".sgrow")].forEach((row, i) => { const r = sg.r[i] || {}; row.querySelector("input").value = r.t || ""; row.querySelector("select").value = r.a || (i ? "r" : "u"); });
  sgDirUi(); sgPrev();
  const upd = () => { $("rLimit").hidden = !T[sel].lim; $("iLimit").placeholder = sel === "avgA" ? "ör. 90" : "km/s"; const y = sel === "yon"; $("rSign").hidden = !y; $("rDir").hidden = y || !canDir; };
  upd();
  addCtx.sel = () => sel;
  $("sAdd").hidden = false;
}
$("fAdd").onsubmit = e => {
  e.preventDefault(); const ctx = addCtx; if (!ctx) return;
  const t = ctx.sel(); const lim = parseInt($("iLimit").value, 10); const note = $("iNote").value.trim();
  const p = ctx.edit || { id: uid(), lat: +ctx.lat.toFixed(6), lon: +ctx.lon.toFixed(6), at: today() };
  p.t = t; if (T[t].lim && lim > 0) p.lim = Math.min(200, lim); else delete p.lim;
  if (t === "yon") {
    const rows = [...$("sgRows").querySelectorAll(".sgrow")].map(r => ({ t: r.querySelector("input").value.trim().slice(0, 24), a: r.querySelector("select").value })).filter(r => r.t);
    if (!rows.length) { toast("Tabelaya en az bir yer adı yaz."); return; }
    p.sign = { c: sgState.c, r: rows };
    if (sgState.dir != null) p.dir = sgState.dir; else delete p.dir;
  } else delete p.sign;
  if (note) p.note = note; else delete p.note;
  if (t === "yon") { /* yön yukarıda ayarlandı */ } else if ($("iDir").checked && !$("rDir").hidden) { if (p.dir == null && pos && pos.hdg != null) p.dir = Math.round(pos.hdg); } else delete p.dir;
  $("sAdd").hidden = true;
  delete p.lat2; delete p.lon2;
  if (!ctx.edit) { fresh.add(p.id); points.push(p); }
  savePoints(); toast(ctx.edit ? "Güncellendi." : `${T[t].kisa || T[t].ad} eklendi.`);
};
$("aCancel").onclick = () => { $("sAdd").hidden = true; };
// Yön tabelası: renk, satırlar ve "hangi yöne giderken görünsün" (ekrandaki oka göre, yola hizalanır)
let sgState = { c: "g", dir: null };
function sgCur() { return { c: sgState.c, r: [...$("sgRows").querySelectorAll(".sgrow")].map(r => ({ t: r.querySelector("input").value.trim(), a: r.querySelector("select").value })).filter(r => r.t) }; }
function sgPrev() { $("sgPrev").innerHTML = signSvg(sgCur(), 200); }
function sgDirUi() {
  const d = sgState.dir, sa = d == null ? null : ((d + map.getBearing()) % 360 + 360) % 360;
  for (const b of $("sgDir").children) { const a = b.dataset.a; b.setAttribute("aria-pressed", a === "x" ? d == null : a === "live" ? !!sgState.live : sa != null && !sgState.live && Math.abs(adiff(sa, +a)) < 45); }
  $("sgDir").querySelector('[data-a="live"]').hidden = !(pos && pos.hdg != null && pos.spd > 3);
}
const sgColUi = () => { $("sgCol").innerHTML = Object.entries(SGCOL).map(([k, v]) => `<button type="button" data-v="${k}"><i style="background:${v.bg}"></i>${esc(v.ad.split(" ")[0])}</button>`).join(""); for (const x of $("sgCol").children) x.setAttribute("aria-pressed", x.dataset.v === sgState.c); };
sgColUi();
$("sgCol").onclick = e => { const b = e.target.closest("button"); if (!b) return; sgState.c = b.dataset.v; for (const x of $("sgCol").children) x.setAttribute("aria-pressed", x === b); sgPrev(); };
$("sgRows").innerHTML = [0, 1, 2].map(i => `<div class="sgrow"><input class="in" maxlength="24" placeholder="${["ör. Ankara", "ör. Konya", "ör. Kızılay"][i]}" aria-label="${i + 1}. satır yer adı"><select class="in" aria-label="${i + 1}. satır ok">${Object.entries(SGARR).map(([k, v]) => `<option value="${k}">${v.ad}</option>`).join("")}</select></div>`).join("");
$("sgRows").oninput = sgPrev; $("sgRows").onchange = sgPrev;
$("sgDir").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; const a = b.dataset.a;
  sgState.live = false;
  if (a === "x") sgState.dir = null;
  else if (a === "live") { sgState.dir = Math.round(pos.hdg); sgState.live = true; }
  else {
    let want = ((+a - map.getBearing()) % 360 + 360) % 360; // ekrandaki ok → pusula yönü
    const c = addCtx && (addCtx.edit || addCtx), m = c && matchRoad(c.lat, c.lon, null);
    if (m && m.bb != null) { const b1 = m.bb, b2 = (m.bb + 180) % 360; want = Math.abs(adiff(b1, want)) <= Math.abs(adiff(b2, want)) ? b1 : b2; if (Math.abs(adiff(want, ((+a - map.getBearing()) % 360 + 360) % 360)) > 60) want = ((+a - map.getBearing()) % 360 + 360) % 360; }
    sgState.dir = Math.round(want);
  }
  sgDirUi();
};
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
  if (loading) return;
  // Harita kutusunun (Ankara) içinde yollar ve uyarılar Caradar ME haritasından gelir; dışında ya da harita yoksa OSM
  loading = true;
  let ok = false; try { ok = await hLoad(lat, lon, force); } catch (e) { console.warn("harita", e); }
  loading = false; if (ok) return;
  if (!force && Date.now() - lastTry < 45000) return;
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
      const dt = t["traffic_signals:direction"] || t["camera:direction"] || t.direction || "";
      const dir = /^\d+(\.\d+)?$/.test(dt) ? +dt : ({ N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 }[dt] ?? null);
      // forward/backward: yolun çizim yönüne göre; yön, yol verisi gelince açıya çevrilir
      const fb = dt === "forward" ? "f" : dt === "backward" ? "b" : null;
      const old = byId.get(e.id);
      byId.set(e.id, [e.id, +e.lat.toFixed(6), +e.lon.toFixed(6), kind, parseMax(t.maxspeed), dir ?? (fb && old && old[6] === fb ? old[5] : null), fb]);
    } else if (e.type === "way" && e.geometry) {
      nw.push({ id: e.id, t: e.tags || {}, n: e.nodes || [], g: e.geometry.map(p => [p.lat, p.lon]) });
    }
  }
  // forward/backward yönlü ışık ve kameraları, üzerinde durdukları yolun yönünden açıya çevir
  const pend = new Map(); for (const n of byId.values()) if (n[6] && n[5] == null) pend.set(n[0], n);
  if (pend.size) for (const w of nw) for (let i = 0; i < w.n.length; i++) {
    const n = pend.get(w.n[i]); if (!n) continue;
    const a = w.g[Math.max(0, i - 1)], b = w.g[Math.min(w.g.length - 1, i + 1)]; if (!a || !b || a === b) continue;
    const bb = brg(a[0], a[1], b[0], b[1]); n[5] = Math.round(n[6] === "f" ? bb : (bb + 180) % 360); pend.delete(n[0]);
  }
  osmNodes = [...byId.values()];
  if (osmNodes.length > 25000) { osmNodes.sort((a, b) => dist(lat, lon, a[1], a[2]) - dist(lat, lon, b[1], b[2])); osmNodes.length = 25000; }
  store.set("osmNodes", osmNodes);
  ways = nw; wayCenter = [lat, lon]; HB.on = false; HB.al = []; HB.ver = ""; buildGrid();
  const cams = osmNodes.filter(n => n[3] === "K" && dist(lat, lon, n[1], n[2]) < 8000).length;
  setOsmState("");
  $("osmInfo").textContent = `Çevrendeki harita verisi: ${ways.length} yol parçası, 8 km içinde ${cams} radar. Son güncelleme ${new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}.`;
  drawOsm(true);
}

/* ---------- Caradar ME haritası (harita/meta.json + harita/karo/{i}_{j}.json) ----------
   Harita editöründe düzenlenip "Caradar'a aktar" ile bu depoya kopyalanır (biçim: harita/BICIM.md).
   Kutunun içindeyken yol eşleme ve uyarılar buradan; karolar telefonda saklanır (sw.js), internetsiz de çalışır. */
const HBICIM = 1; // okuyabildiğimiz en yüksek biçim sürümü
const HR = 0.1, HNEAR = 0.03; // 0,1° çevredeki karolar okunur (uzun yollar için); 0,03° çevredeki yollar kullanılır
/* Harita doğrudan editörün deposundan (caradar-harita) okunur: editörde Kaydet'e basınca 1 dakika içinde Caradar'a gelir.
   Dakikada bir son kayda bakılır (değişmediyse GitHub kısa "aynı" cevabı verir, sınırdan sayılmaz);
   yalnız değişen dosyalar indirilir, hepsi telefonda saklanır (internetsiz de çalışır). */
async function hSync() {
  try {
    const r = await fetch(`https://api.github.com/repos/${HREPO}/commits/main`, { cache: "no-cache", headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) return null;
    const c = await r.json();
    if (HB.src && HB.src.sha === c.sha) return [];
    const t = await (await fetch(`https://api.github.com/repos/${HREPO}/git/trees/${c.commit.tree.sha}?recursive=1`, { headers: { Accept: "application/vnd.github+json" } })).json();
    if (!t || !Array.isArray(t.tree) || t.truncated) return null;
    const blobs = {}; for (const e of t.tree) if (e.type === "blob" && e.path.startsWith("harita/")) blobs[e.path] = e.sha;
    if (!blobs["harita/meta.json"]) return null;
    const old = (HB.src && HB.src.blobs) || {};
    HB.src = { sha: c.sha, blobs }; store.set("hSrc", HB.src);
    return Object.keys(blobs).filter(p => old[p] !== blobs[p]).concat(Object.keys(old).filter(p => !(p in blobs)));
  } catch (e) { return null; }
}
// harita dosyası: telefondaki kopya güncelse o, değilse depodan indirilip saklanır; internet yoksa eldeki
async function hGet(path) {
  const want = HB.src && HB.src.blobs[path], key = new URL("hv/" + path, location.href).href;
  let c = null, hit = null;
  try { c = await caches.open(HCACHE); hit = await c.match(key); } catch (e) { }
  if (hit && (!want || hit.headers.get("x-blob") === want)) return hit.json();
  if (want) {
    try {
      const r = await fetch(`https://raw.githubusercontent.com/${HREPO}/${HB.src.sha}/${path}`);
      if (r.ok) { const txt = await r.text(); const j = JSON.parse(txt); if (c) c.put(key, new Response(txt, { headers: { "content-type": "application/json", "x-blob": want } })).catch(() => { }); return j; }
    } catch (e) { }
  }
  if (hit) return hit.json();
  if (HB.src && !want) { const e = new Error("yok: " + path); e.yok = true; throw e; }
  // GitHub'ın sayaç sınırı dolduysa (saatte 60 soru): deponun son halini doğrudan oku (birkaç dakika gecikmeli olabilir)
  const r = await fetch(`https://raw.githubusercontent.com/${HREPO}/main/${path}`); if (!r.ok) { const e = new Error("HTTP " + r.status); e.yok = r.status === 404; throw e; }
  const txt = await r.text(), j = JSON.parse(txt);
  if (c) c.put(key, new Response(txt, { headers: { "content-type": "application/json", "x-blob": "" } })).catch(() => { });
  return j;
}
async function hMeta(force) {
  if (!force && HB.mt && Date.now() - HB.mt < 60000) return HB.meta;
  HB.mt = Date.now();
  const ch = await hSync();
  let degisti = false;
  if (ch && ch.length) for (const p of ch) {
    let m = p.match(/^harita\/karo\/(.+)\.json$/);
    if (m && HB.tiles.has(m[1])) { hvSil(HB.tiles.get(m[1])); for (const id of HB.tiles.get(m[1]).ids) HB.P.delete(id); HB.tiles.delete(m[1]); degisti = true; }
    if (p === "harita/ara.json") ARA.d = null;
    m = p.match(/^harita\/bina\/(.+)\.json$/);
    if (m && HB.bina.has(m[1])) { HB.bina.delete(m[1]); degisti = true; }
  }
  try {
    const j = await hGet("harita/meta.json");
    // tanımadığımız (daha yeni) biçim: kullanma, eldeki haritayla devam
    if (j && j.bicim === "caradar-harita" && (+j.surum || 1) <= HBICIM && Array.isArray(j.kutu) && Array.isArray(j.karolar)) {
      if (!HB.meta || JSON.stringify(HB.meta) !== JSON.stringify(j)) {
        const katD = !HB.meta || ["uyariTurleri", "yolTurleri", "alanTurleri"].some(k => JSON.stringify(HB.meta[k]) !== JSON.stringify(j[k]));
        degisti = degisti || !!HB.meta; HB.meta = j; store.set("hMeta", j); hvStil();
        if (katD) { hKat = j.uyariTurleri || []; edIkYukle(1); buildTypes(); hKatUygula(j); drawUser(); for (const mk of osmMk.values()) lyOsm.removeLayer(mk); osmMk.clear(); }
      }
    }
  } catch (e) { if (e.yok && HB.meta) { HB.meta = null; hDrop(); store.set("hMeta", null); } }
  // binaların listesi ayrı dosyada (harita/bina/liste.json)
  try {
    let l = null; try { l = await hGet("harita/bina/liste.json"); } catch (e) { if (!e.yok) throw e; }
    const nl = l && (+l.surum || 1) <= 1 && Array.isArray(l.karolar) ? l.karolar : null;
    if (JSON.stringify(nl) !== JSON.stringify(HB.blist)) { HB.blist = nl; HB.bina.clear(); store.set("hBina", nl); degisti = true; }
  } catch (e) { }
  // kutunun dışındaki şeritler (harita/kapsam.json); yoksa yalnız kutu
  try { let j = null; try { j = await hGet("harita/kapsam.json"); } catch (e) { if (!e.yok) throw e; } if (hKapsamKur(j)) degisti = true; } catch (e) { }
  // editörde kaydedilen değişiklik: yollar, uyarılar ve harita resmi yenilenir
  if (degisti) { wayCenter = null; hLayer.redraw(); if (pos) loadArea(pos.lat, pos.lon); }
  return HB.meta;
}
// açıkken dakikada bir, uygulamaya dönünce hemen bak
setInterval(() => { if (!document.hidden) hMeta(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) hMeta(); });
function hDrop() { HB.tiles.clear(); HB.P.clear(); HB.bina.clear(); HB.ver = ""; if (typeof hvYeni === "function") hvYeni(); if (typeof hLayer !== "undefined") hLayer.redraw(); }
const hKutuda = (lat, lon) => { const k = HB.meta && HB.meta.kutu; return !!k && lat >= k[0] && lat <= k[2] && lon >= k[1] && lon <= k[3]; };
/* Kutunun dışında kendi haritamızın geçerli olduğu yerler: harita/kapsam.json → { surum, k: [{ ad, r (metre), p: [[enlem, boylam], …] }], a: [{ ad, p: [köşeler] }] (tamamı bizim olan ilçe) }
   Tek nokta: daire; çok nokta: yolun iki yanında r metrelik şerit. Dosya yoksa yalnız kutu geçerlidir. */
const KG = 0.01; let hKaps = null, hKapsTxt = "";
function hKapsamKur(j) {
  const txt = JSON.stringify(j || null); if (txt === hKapsTxt) return false; hKapsTxt = txt; hKaps = null; hIlce = [];
  if (!j || (+j.surum || 1) > 1 || !Array.isArray(j.k)) return true;
  const G = new Map();
  for (const s of j.k) {
    const P = s && Array.isArray(s.p) ? s.p : [], r = +s.r || 90;
    for (let i = 0; i < Math.max(1, P.length - 1); i++) {
      const a = P[i], b = P[i + 1] || a; if (!a) continue;
      const e = r * 1.7 / 110540, f = e / Math.cos(a[0] * D2R), q = [a[0], a[1], b[0], b[1], r];
      for (let x = Math.floor((Math.min(a[0], b[0]) - e) / KG); x <= Math.floor((Math.max(a[0], b[0]) + e) / KG); x++)
        for (let y = Math.floor((Math.min(a[1], b[1]) - f) / KG); y <= Math.floor((Math.max(a[1], b[1]) + f) / KG); y++) { const c = x + "_" + y; (G.get(c) || G.set(c, []).get(c)).push(q); }
    }
  }
  for (const s of Array.isArray(j.a) ? j.a : []) { // sınırının içi bütünüyle bizim (zemin, alan, bina dahil)
    const p = (s && Array.isArray(s.p) ? s.p : []).filter(q => Array.isArray(q)); if (p.length < 3) continue;
    const e = p.map(q => q[0]), b = p.map(q => q[1]); hIlce.push({ p, bb: [Math.min(...e), Math.min(...b), Math.max(...e), Math.max(...b)] });
  }
  if (G.size || hIlce.length) hKaps = G; return true;
}
let hIlce = [];
function hIlcede(lat, lon, pay) {
  const kx = Math.cos(lat * D2R) * 111320, my = pay / 110540, mx = pay / kx;
  for (const { p, bb } of hIlce) {
    if (lat < bb[0] - my || lat > bb[2] + my || lon < bb[1] - mx || lon > bb[3] + mx) continue;
    let ic = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [a, b] = p[j], [c, d] = p[i]; if ((a > lat) !== (c > lat) && lon < (d - b) * (lat - a) / (c - a) + b) ic = !ic;
      if (pay) { const ax = (b - lon) * kx, ay = (a - lat) * 110540, vx = (d - b) * kx, vy = (c - a) * 110540, L2 = vx * vx + vy * vy, u = L2 ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L2)) : 0; if (Math.hypot(ax + u * vx, ay + u * vy) <= pay) return true; }
    }
    if (ic) return true;
  }
  return false;
}
// bu karoya kutusu değen ilçeler
const hIlceKaro = (la0, lo0, la1, lo1) => hIlce.filter(({ bb }) => !(la1 < bb[0] || la0 > bb[2] || lo1 < bb[1] || lo0 > bb[3]));
// şeridin içinde mi; pay: kenardan bu kadar metre taşmaya izin (çıkarken gidip gelmesin)
function hSeritte(lat, lon, pay = 0) {
  if (hIlce.length && hIlcede(lat, lon, pay)) return true;
  const L = hKaps && hKaps.get(Math.floor(lat / KG) + "_" + Math.floor(lon / KG)); if (!L) return false;
  const kx = Math.cos(lat * D2R) * 111320;
  for (const [a, b, c, d, r] of L) {
    const ax = (b - lon) * kx, ay = (a - lat) * 110540, vx = (d - b) * kx, vy = (c - a) * 110540, L2 = vx * vx + vy * vy, u = L2 ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L2)) : 0;
    if (Math.hypot(ax + u * vx, ay + u * vy) <= r + pay) return true;
  }
  return false;
}
// bu karonun (enlem/boylam kutusu) içinden şerit geçiyor mu
function hSeritKaro(la0, lo0, la1, lo1) {
  if (!hKaps) return false;
  for (let x = Math.floor(la0 / KG); x <= Math.floor(la1 / KG); x++) for (let y = Math.floor(lo0 / KG); y <= Math.floor(lo1 / KG); y++) if (hKaps.has(x + "_" + y)) return true;
  return false;
}
const hIn = (lat, lon) => hKutuda(lat, lon) || (!!HB.meta && hSeritte(lat, lon));
// kutunun dışında şeride girince / şeritten çıkınca harita kaynağı değişsin (kutunun içinde ve hiç şerit yokken eskisi gibi)
const hGecis = (lat, lon) => !!hKaps && !!HB.meta && !hKutuda(lat, lon) && (HB.on ? !hSeritte(lat, lon, 60) : hSeritte(lat, lon));
function hNeed(lat, lon, lat2 = lat, lon2 = lon) {
  const m = HB.meta, s = m.karo || 0.05, have = new Set(m.karolar), out = [];
  for (let i = Math.floor((lat - HR - m.kutu[0]) / s); i <= Math.floor((lat2 + HR - m.kutu[0]) / s); i++)
    for (let j = Math.floor((lon - HR - m.kutu[1]) / s); j <= Math.floor((lon2 + HR - m.kutu[1]) / s); j++)
      if (have.has(i + "_" + j)) out.push(i + "_" + j);
  return out;
}
// editör yolunun etiketleri → yol eşlemenin kullandığı OSM benzeri etiketler (yalnız arabayla girilen yollar)
function hTags(y) {
  let hw = HTUR[y.tur];
  if (!hw && y.tur === "ozelicyol" && y.izin) hw = "service"; // giriş iznim var
  if (y.tur === "otoparkyolu") hw = "service"; // otoparkın içi: rota sonunda buradan gidilebilir
  if (!hw && HKAT_YOL.has(y.tur)) hw = "unclassified"; // editöre sonradan eklenen, arabayla girilen yol türü
  if (!hw) return null;
  if (y.bag && hw !== "residential" && hw !== "service") hw += "_link";
  const t = { highway: hw };
  if (y.hiz) t.maxspeed = String(y.hiz);
  if (y.tek === 1) t.oneway = "yes"; else if (y.tek === -1) t.oneway = "-1";
  if (y.donel) t.junction = "roundabout";
  if (y.ad) t.name = String(y.ad);
  if (y.no) t.ref = String(y.no);
  if (y.serit) t.lanes = String(y.serit);
  if (y.kopru) t.bridge = "yes";
  if (y.tunel) t.tunnel = "yes";
  return t;
}
// binalar ilk köşelerinin karosunda; bir bina birkaç yüz metreden büyük olmaz, komşu karolar yeter
function hNeedB(la0, lo0, la1, lo1) {
  const m = HB.meta, s = m.karo || 0.05, out = [], e = 0.005;
  for (let i = Math.floor((la0 - e - m.kutu[0]) / s); i <= Math.floor((la1 + e - m.kutu[0]) / s); i++)
    for (let j = Math.floor((lo0 - e - m.kutu[1]) / s); j <= Math.floor((lo1 + e - m.kutu[1]) / s); j++) out.push(i + "_" + j);
  return out;
}
// karo bir kez indirilip sadeleştirilir: yalnız gerekli yollar, noktalar ortak tabloya
function hEat(k, j) {
  const ids = [], w = [], u = [], r = [], a = [];
  for (const n of j.n || []) if (Array.isArray(n) && n.length >= 3) { HB.P.set(n[0], [+n[1], +n[2]]); ids.push(n[0]); }
  for (const y of j.y || []) {
    if (!y || !Array.isArray(y.n)) continue;
    const t = hTags(y); if (t) w.push({ id: y.id, t, n: y.n });
    r.push({ n: y.n, tur: HTS[y.tur] ? y.tur : "sokak", bag: !!y.bag, kopru: !!y.kopru, tunel: !!y.tunel, izin: !!y.izin && y.tur === "ozelicyol", tek: y.tek === 1 || y.tek === -1 ? y.tek : 0, ad: y.ad ? String(y.ad) : "" });
  }
  for (const x of j.u || []) if (x && x.t && isFinite(x.lat) && isFinite(x.lon)) u.push(x);
  for (const x of j.a || []) if (x && Array.isArray(x.p) && x.p.length >= 3) a.push(x);
  const l = (j.l || []).filter(x => x && isFinite(x.lat) && isFinite(x.lon) && Array.isArray(x.r));
  const o = (j.o || []).filter(x => x && x.t && isFinite(x.lat) && isFinite(x.lon));
  const t = { ids, w, u, r, a, l, o, j }; HB.tiles.set(k, t); hvEkle(t);
}
function hTile(k) {
  if (HB.tiles.has(k)) return Promise.resolve();
  if (HB.pend.has(k)) return HB.pend.get(k);
  const pr = hGet("harita/karo/" + k + ".json")
    .then(j => { hEat(k, j); if (HB.on) drawOsm(); }).finally(() => HB.pend.delete(k));
  HB.pend.set(k, pr); return pr;
}
// bellekte en çok 80 karo (şu an gerekenler hiç atılmaz)
function hTrim(keep) {
  if (HB.tiles.size <= 80) return;
  for (const [k, t] of HB.tiles) { if (HB.tiles.size <= 80) break; if (!keep.has(k)) { hvSil(t); for (const id of t.ids) HB.P.delete(id); HB.tiles.delete(k); } }
}
async function hLoad(lat, lon, force) {
  const m = await hMeta(force);
  if (!m || !hIn(lat, lon)) return false;
  if (force) hDrop();
  const need = hNeed(lat, lon), miss = need.filter(k => !HB.tiles.has(k));
  if (miss.length) {
    if (!force && Date.now() - HB.fail < 45000) return HB.on;
    setOsmState("Harita yükleniyor…");
    const res = await Promise.allSettled(miss.map(hTile));
    if (res.some(x => x.status === "rejected")) HB.fail = Date.now();
    if (!need.some(k => HB.tiles.has(k))) { setOsmState(""); return false; } // hiç karo yok: OSM
  }
  hTrim(new Set(need));
  hBuild(lat, lon, need);
  if (need.some(k => !HB.tiles.has(k))) wayCenter = null; // eksik karo: biraz sonra yeniden denenir
  setOsmState("");
  return true;
}
const hTabela = g => ({ id: "l" + g.id, t: "yon", lat: g.lat, lon: g.lon, yon: g.yon, sign: { c: g.c, r: g.r }, hl: Array.isArray(g.hl) && g.hl.length === 2 ? g.hl : null });
// haritanın ham uyarıları → Caradar'ın nokta biçimi (ışık + ihlal kamerası birleşir)
function hUyar(al) {
  // uyarılar Caradar'ın nokta biçimine
  const red = new Map(), reds = [];
  for (const a of al) if (a.t === "edsRed") { reds.push(a); if (a.d != null) red.set(a.d, a); }
  const out = [];
  for (const a of al) {
    if (!T[a.t] || T[a.t].user) continue;
    // ışıkta ihlal kamerası varsa tek uyarı: "kırmızı ışık ihlal sistemi" (kameranın yönü yoksa ışığınki);
    // aynı kavşağın öbür ışıkları da (50 m içi) ayrıca söylenmez
    if (a.t === "isik" && a.d != null && red.has(a.d)) { const r = red.get(a.d); if (r.yon == null && a.yon != null) r._yon = a.yon; continue; }
    if (a.t === "isik" && reds.some(r => dist(a.lat, a.lon, r.lat, r.lon) < 50)) continue;
    out.push({ id: "h" + a.id, hid: a.id, t: a.t, lat: +a.lat, lon: +a.lon, lim: +a.hiz || null, dir: a.yon ?? null, note: a.not || "", a: a.a, m: a.m, tm: a.tm, hb: 1, src: a, sign: a.sign, hl: a.hl });
  }
  for (const o of out) if (o.dir == null && o.src._yon != null) o.dir = o.src._yon;
  return out;
}
function hBuild(lat, lon, need) {
  const P = HB.P, la0 = lat - HNEAR, la1 = lat + HNEAR, lo0 = lon - HNEAR * 1.3, lo1 = lon + HNEAR * 1.3;
  const near = q => q && q[0] > la0 && q[0] < la1 && q[1] > lo0 && q[1] < lo1;
  const nw = [], al = [];
  for (const k of need) {
    const T0 = HB.tiles.get(k); if (!T0) continue;
    for (const w of T0.w) {
      if (!w.n.some(id => near(P.get(id)))) continue;
      // bilinmeyen (indirilmemiş) noktada yol parçalara bölünür
      let n = [], g = [];
      const flush = () => { if (g.length >= 2) nw.push({ id: w.id, t: w.t, n, g, h: 1 }); n = []; g = []; };
      for (const id of w.n) { const q = P.get(id); if (q) { n.push(id); g.push(q); } else flush(); }
      flush();
    }
    for (const a of T0.u) if (near([a.lat, a.lon])) al.push(a);
    for (const g of T0.l || []) if (near([g.lat, g.lon])) al.push(hTabela(g));
  }
  const out = hUyar(al);
  HB.al = out; HB.on = true;
  ways = nw; wayCenter = [lat, lon]; buildGrid();
  const cams = out.filter(o => T[o.t] && T[o.t].cam).length;
  const g = HB.meta.guncelleme ? new Date(HB.meta.guncelleme) : null;
  $("osmInfo").textContent = `Caradar haritası (${HB.meta.ad || "Ankara"}): çevrende ${ways.length} yol parçası, ${out.length} uyarı (${cams} kamera).${g && !isNaN(g) ? " Harita güncellemesi " + g.toLocaleString("tr-TR", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) + "." : ""}`;
  drawOsm(true);
}
// Haritanın kapsadığı yerde OSM'nin radar/ışık/kasis noktaları kullanılmaz (tekrar uyarı olmasın)
const osmOff = (lat, lon) => HB.on && hIn(lat, lon);
hMeta();
let nodeWays = new Map();
function buildGrid() {
  grid = new Map(); nodeWays = new Map(); curMatch = null; pend = 0;
  ways.forEach((w, wi) => { for (const id of w.n) { let a = nodeWays.get(id); if (!a) nodeWays.set(id, a = []); a.push(wi); } });
  try { buildLimSigns(); } catch (e) { limSigns = []; }
  ways.forEach((w, wi) => {
    for (let j = 0; j < w.g.length - 1; j++) {
      const a = w.g[j], b = w.g[j + 1];
      const x0 = Math.floor(Math.min(a[1], b[1]) / CELL), x1 = Math.floor(Math.max(a[1], b[1]) / CELL);
      const y0 = Math.floor(Math.min(a[0], b[0]) / CELL), y1 = Math.floor(Math.max(a[0], b[0]) / CELL);
      for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const k = gx + ":" + gy; let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(wi, j); }
    }
  });
}
/* ---------- hız sınırının değiştiği yerler ----------
   Aynı yolun devamı olan iki OSM parçasının (ortak uç düğüm, neredeyse düz devam) etiketli sınırları farklıysa,
   yeni parçaya girişten ~15 m sonra o yöne bakan bir sınır levhası koyar. Yalnız etiketli (tahmin olmayan) sınırlar. */
let limSigns = [];
function wayLim(w, dir) { const t = w.t; return parseMax(t["maxspeed:" + (dir > 0 ? "forward" : "backward")]) ?? parseMax(t.maxspeed); }
function canGo(w, dir) { const t = w.t, ow = t.oneway === "yes" || t.oneway === "1" || t.junction === "roundabout" || t.highway === "motorway"; return dir > 0 ? t.oneway !== "-1" : !ow; }
function alongFrom(g, k, step, m) { // g[k]'den step yönünde m metre ilerideki nokta
  let i = k, left = m;
  while (i + step >= 0 && i + step < g.length) {
    const a = g[i], b = g[i + step], d = dist(a[0], a[1], b[0], b[1]);
    if (d >= left) { const r = left / (d || 1); return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r]; }
    left -= d; i += step;
  }
  return null;
}
function estLim(w, dir) {
  const t = w.t; let l = wayLim(w, dir) ?? parseMax(t["zone:maxspeed"]);
  if (l == null) { l = DEF[t.highway] ?? 50; if (t.highway === "trunk" && t.oneway === "yes") l = 110; }
  return l;
}
// Etiketsiz yol parçasında (kavşak, köprü gibi kısa parçalar) önceki sınır: geriye doğru düz devam eden yollarda
// OSM'de yazılı ilk sınır (en çok ~2,5 km). Böylece 82 → etiketsiz parça → 82 geçişinde tekrar 82 levhası çıkmaz.
function backLim(w, dir, depth = 0, len = 0) {
  const l = wayLim(w, dir); if (l != null) return l;
  if (depth > 8 || len > 2500 || w.g.length < 2) return null;
  const si = dir > 0 ? 0 : w.n.length - 1, nid = w.n[si], p0 = w.g[si], p1 = w.g[si + dir];
  if (!p1) return null;
  const h = brg(p0[0], p0[1], p1[0], p1[1]);
  let wl = 0; for (let i = 1; i < w.g.length; i++) wl += dist(w.g[i - 1][0], w.g[i - 1][1], w.g[i][0], w.g[i][1]);
  for (const vi of nodeWays.get(nid) || []) {
    const V = ways[vi]; if (V === w || !V.t.highway || V.g.length < 2) continue;
    const iv = V.n.indexOf(nid), vDir = iv === V.n.length - 1 ? 1 : iv === 0 ? -1 : 0;
    if (!vDir || !canGo(V, vDir)) continue;
    const pv = V.g[iv - vDir], pn = V.g[iv];
    if (Math.abs(adiff(brg(pv[0], pv[1], pn[0], pn[1]), h)) > 40) continue;
    const r = backLim(V, vDir, depth + 1, len + wl); if (r != null) return r;
  }
  return null;
}
function buildLimSigns() {
  const out = [], seen = new Set();
  for (const [nid, list] of nodeWays) {
    if (list.length < 2 || list.length > 5) continue;
    for (const ai of list) for (const bi of list) {
      if (ai === bi) continue;
      const A = ways[ai], B = ways[bi];
      if (!A.t.highway || !B.t.highway || A.g.length < 2 || B.g.length < 2) continue;
      const ia = A.n.indexOf(nid), ib = B.n.indexOf(nid);
      // A düğümde bitiyor (o yönde gidilerek varılıyor)
      const aDir = ia === A.n.length - 1 ? 1 : ia === 0 ? -1 : 0;
      if (!aDir || !canGo(A, aDir)) continue;
      const pa = A.g[ia - aDir], pn = A.g[ia], inB = brg(pa[0], pa[1], pn[0], pn[1]);
      // B düğümden çıkıyor: ucundan ya da ortasından (bağlantı yolunun otoyola katılması gibi)
      for (const bDir of [1, -1]) {
        if (ib + bDir < 0 || ib + bDir >= B.g.length || !canGo(B, bDir)) continue;
        const lb = wayLim(B, bDir); if (lb == null) continue; // levha yalnız OSM'de yazılı sınır için
        const la = backLim(A, aDir) ?? estLim(A, aDir); if (la === lb) continue;
        const pb = B.g[ib + bDir], outB = brg(pn[0], pn[1], pb[0], pb[1]);
        if (Math.abs(adiff(inB, outB)) > 40) continue; // düz devam / katılma değil: kavşaktan dönüş
        const sp = alongFrom(B.g, ib, bDir, 15); if (!sp) continue;
        const key = "L" + B.id + ":" + nid + (bDir > 0 ? "f" : "b"); if (seen.has(key)) continue; seen.add(key);
        out.push({ key, lat: +sp[0].toFixed(6), lon: +sp[1].toFixed(6), lim: lb, dir: Math.round(outB) });
      }
    }
  }
  limSigns = out;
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
const DEF = { service: 20, motorway: 120, trunk: 90, primary: 50, secondary: 50, tertiary: 50, unclassified: 50, residential: 30, living_street: 20, motorway_link: 70, trunk_link: 50, primary_link: 50, secondary_link: 50, tertiary_link: 50 };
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

/* ---------- kendi hız sınırı levhaların ----------
   Levhanın yanından (bu yönde) geçince, aynı yolda kaldıkça hız sınırı levhadaki olur. */
let userLim = null;
const roadKey = R => R ? (R.ref || R.name || "#" + (curMatch ? ways[curMatch.wi].id : "")) : "";
function applyUserLim(f, R) { return R; } // kendi hız sınırı levhaları kaldırıldı (v0.72): otomatik hız levhaları yeterli

/* ---------- uyarı motoru ---------- */
// Okul geçidi uyarısı gece (19:00–07:00) ve hafta sonu verilmez
function schoolOff() { const n = new Date(), h = n.getHours(), d = n.getDay(); return h >= 19 || h < 7 || d === 0 || d === 6; }
function candidates() {
  const out = [], noSchool = schoolOff();
  for (const p of points) {
    if (!T[p.t] || p.t === "hizsin" || (nav && p.t === "yon")) continue; // yön tabelası navigasyonda dönüş kartında
    if (p.t === "okul" && noSchool) continue;
    out.push({ key: p.id, t: p.t, lat: p.lat, lon: p.lon, lim: p.lim, note: p.note, dir: p.dir, p });
  }
  if (HB.on) for (const a of HB.al) {
    if (a.t === "hizsin" || (nav && a.t === "yon")) continue;
    if ((a.t === "isik" && !set.sig) || (a.t === "kasis" && !set.bump) || (a.t === "okul" && noSchool)) continue;
    if (a.hl && nav && !onRoute(a.hl[0], a.hl[1], null, 25)) continue; // kollu tabela: rota o kola sapmıyorsa gösterme
    out.push({ key: a.id, t: a.t, lat: a.lat, lon: a.lon, lim: a.lim || limOf(a), note: a.note, dir: a.dir, hb: 1, src: a, p: a.sign ? { id: a.id, sign: a.sign } : undefined });
  }
  for (const n of osmNodes) {
    const kind = n[3];
    if (osmOff(n[1], n[2])) continue;
    if (kind === "K" && set.osm) out.push({ key: "o" + n[0], t: "osmcam", lat: n[1], lon: n[2], lim: n[4], dir: n[5] });
    else if (kind === "S" && set.sig) out.push({ key: "o" + n[0], t: "isik", lat: n[1], lon: n[2], dir: n[5] });
    else if (kind === "B" && set.bump) out.push({ key: "o" + n[0], t: "osmbump", lat: n[1], lon: n[2] });
  }
  if (set.limsg) for (const l of limSigns) out.push({ key: l.key, t: "limsg", lat: l.lat, lon: l.lon, lim: l.lim, dir: l.dir });
  return out;
}
/* Peş peşe aynı tür uyarılar (aralarında en çok 200 m): üstte yalnız ilki gösterilir, ses ilkinde hepsini birden söyler.
   Radar/EDS türleri birleştirilmez. Sıradakileri saymak için bu türler biraz daha uzaktan aranır. */
const GROUP_GAP = 200, GROUP_EXT = 800;
const groupKind = c => { const ty = T[c.t]; if (!ty || ty.cam || /^(limsg|hizsin|yon)$/.test(c.t)) return null; return ITEMK[c.t] || c.t; };
function groupItems(list) {
  const last = new Map(), out = [];
  for (const it of list) {
    const k = groupKind(it.c);
    const g = k && last.get(k);
    if (g && it.d - g.lastD <= GROUP_GAP) { g.head.fol.push(it); g.head.gaps.push(it.d - g.lastD); g.lastD = it.d; continue; }
    it.fol = []; it.gaps = [];
    if (k) last.set(k, { head: it, lastD: it.d });
    if (it.d <= it.ty.range) out.push(it);
  }
  return out;
}
function aheadList(f) {
  if (nav && nav.offN === 0 && nav.off < 45) return routeAhead(f);
  const list = []; const moving = f.hdg != null && f.spd > 1.5;
  for (const c of candidates()) {
    const ty = T[c.t]; if (Math.abs(c.lat - f.lat) > 0.02 || Math.abs(c.lon - f.lon) > 0.025) continue;
    const d = dist(f.lat, f.lon, c.lat, c.lon); if (d > ty.range + (groupKind(c) ? GROUP_EXT : 0)) continue;
    if (moving) {
      const rel = Math.abs(adiff(f.hdg, brg(f.lat, f.lon, c.lat, c.lon)));
      if (d > 8 && rel > 100) continue; // geride kaldı
      if (d > 30 && rel > (d < 150 ? 55 : 32)) continue;
      if (c.dir != null && Math.abs(adiff(f.hdg, c.dir)) > 65) continue;
    } else if (d > 350) continue;
    list.push({ c, d, ty });
  }
  list.sort((a, b) => a.d - b.d);
  return groupItems(list);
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
      // hız sınırı: önceden haber verilmez, levhanın yanında yalnız "Yeni hız sınırı 50"
      if ((it.c.t === "limsg" || it.c.t === "hizsin") && !ty.custom) {
        if (it.c.lim) speak(["yeni", limKey(it.c.lim)], `Yeni hız sınırı ${it.c.lim}.`, false, [limKey(it.c.lim)].filter(Boolean));
        return;
      }
      // peş peşe gelenler bu uyarıyla birlikte söylenir; sırası gelince ayrıca söylenmez
      for (const x of it.fol || []) { x.ty.say.forEach((_, j) => spoken.set(x.c.key + ":" + j, Date.now())); spoken.set("dv:" + x.c.key, Date.now()); }
      if (it.fol && it.fol.length && !spoken.has("dv:" + it.c.key)) {
        spoken.set("dv:" + it.c.key, Date.now());
        const n = it.fol.length + 1, gap = gapRound(it.gaps.reduce((a, b) => a + b, 0) / it.gaps.length);
        const nm = (ty.ses || ty.kisa || ty.ad).toLocaleLowerCase("tr");
        const txt = `Dikkat, ${gap} metre arayla ${SAYI[n] || n} ${nm} var.`;
        const k = ITEMK[it.c.t];
        if (k === "kasis") speak(["dikkat", "a" + gap, "kasis" + Math.min(n, 5)], txt, false, ["kasisvar"]);
        else if (k === "isik") speak(["dikkat", "a" + gap, "isik" + Math.min(n, 4)], txt, false, vbuf.isikvar ? ["isikvar"] : [it.d > 60 ? distKey("i", it.d) : null, "isik"].filter(Boolean));
        else speak(k && !ty.custom ? [it.d > 60 ? distKey("i", it.d) : null, k] : [], txt);
        return;
      }
      // "300 metre ileride radar. Hız sınırı 82." — mesafe ekrandaki gibi yuvarlanır
      const r = it.d > 60 ? `${navKm(it.d > 100 ? Math.round(it.d / 50) * 50 : Math.round(it.d / 10) * 10)} ileride ` : "";
      const sg = it.c.t === "yon" && it.c.p && it.c.p.sign;
      const name = it.c.t === "limsg" || it.c.t === "hizsin" ? "hız sınırı değişiyor" : (ty.ses || ty.kisa || ty.ad).toLocaleLowerCase("tr").replace(/ \(osm\)$/, "");
      let s = r + (sg && signSpeech(sg) ? "yön tabelası: " + signSpeech(sg) : name) + ".";
      if (it.c.lim) s += ` Hız sınırı ${it.c.lim}.`;
      // hız aşımı sesli söylenmez (şimdilik)
      const ik = ITEMK[it.c.t];
      // İlk uyarı "Dikkat, ileride … var." biçiminde (kasis, radar, polis, seyyar); sonrakiler mesafeli
      const DV = { kasis: ["kasisvar", "Dikkat, yolda kasis var."], radar: ["radarvar", "Dikkat, ileride sabit radar var."], polis: ["polisvar", "Dikkat, ileride polis kontrol noktası var."], seyyar: ["seyyarvar", "Dikkat, ileride sık uygulanan seyyar radar noktası var."], kazab: ["kazab", "Dikkat, sık kaza yapılan bölge."], isik: ["isikvar", "Dikkat, ileride trafik ışığı var."], edsRed: ["edsRedvar", "Dikkat, ileride kırmızı ışık ihlal sistemi var."], pts: ["ptsvar", "Dikkat, ileride plaka takip sistemi var."], bariyer: ["bariyervar", "Dikkat, ileride bariyer var."] }[ik] || (ty.kat ? [null, `Dikkat, ileride ${ty.ses} var.`] : null);
      if (DV && !spoken.has("dv:" + it.c.key) && !ty.custom && !sg) {
        spoken.set("dv:" + it.c.key, Date.now());
        const lk = it.c.lim ? limKey(it.c.lim) : null;
        speak(DV[0] ? [DV[0], lk] : [], DV[1] + (it.c.lim ? ` Hız sınırı ${it.c.lim}.` : ""), false, ik === "kazab" ? ["kaza"] : ik === "isik" || ik === "edsRed" ? [it.d > 60 ? distKey("i", it.d) : null, ik].filter(Boolean) : null); return;
      }
      speak(ik && !ty.custom ? [it.d > 60 ? distKey("i", it.d) : null, ik, it.c.lim ? limKey(it.c.lim) : null] : [], s.charAt(0).toUpperCase() + s.slice(1));
    });
  }
  const now = Date.now(); for (const [k, t] of spoken) if (now - t > 4 * 60 * 1000) spoken.delete(k);
}

/* ---------- tünel ----------
   Tünel OSM'de yol parçasının "tunnel" etiketiyle bilinir. Girişten önce sesli uyarı, içeride radar varsa ayrıca uyarı;
   içeride harita koyulaşır. GPS kesilince araç son hızıyla (rotadaysa rota boyunca) ilerliyor sayılır. */
const isTun = w => !!w.t.tunnel && w.t.tunnel !== "no" && w.t.tunnel !== "culvert";
// (lat, lon) noktasında, yönü hdg'ye uyan (iki yönde de) en yakın yol parçası
function wayAt(lat, lon, hdg, maxd) {
  const gx = Math.floor(lon / CELL), gy = Math.floor(lat / CELL), k = Math.cos(lat * D2R); let best = null, bd = maxd;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const c = grid.get((gx + dx) + ":" + (gy + dy)); if (!c) continue;
    for (let i = 0; i < c.length; i += 2) {
      const w = ways[c[i]]; if (!w.t.highway) continue;
      const a = w.g[c[i + 1]], b = w.g[c[i + 1] + 1];
      const ax = (a[1] - lon) * k * 111320, ay = (a[0] - lat) * 110540, bx = (b[1] - lon) * k * 111320, by = (b[0] - lat) * 110540;
      const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / (vx * vx + vy * vy || 1)));
      const d = Math.hypot(ax + t * vx, ay + t * vy); if (d >= bd) continue;
      if (hdg != null) { const sb = Math.atan2(vx, vy) * R2D, ad = Math.abs(adiff(hdg, sb)); if (Math.min(ad, 180 - ad) > 35) continue; }
      bd = d; best = w;
    }
  }
  return best;
}
const tunAt = (lat, lon, hdg) => { const w = wayAt(lat, lon, hdg, 12); return w && isTun(w) ? w : null; };
// Önümüzdeki ilk tünel: { d: girişe kalan, len: uzunluk } (rotadaysa rota boyunca, değilse gidiş yönünde düz)
function tunnelAhead(f) {
  if (!ways.length || f.hdg == null) return null;
  const onR = nav && nav.offN === 0 && nav.off < 45;
  const at = x => {
    if (onR) { const p = routePt(Math.min(nav.total, nav.s + x)); return [p.lat, p.lon, p.hdg]; }
    return [f.lat + Math.cos(f.hdg * D2R) * x / 110540, f.lon + Math.sin(f.hdg * D2R) * x / (111320 * Math.cos(f.lat * D2R)), f.hdg];
  };
  const lim = onR ? Math.min(700, nav.total - nav.s) : 500;
  for (let x = 20; x <= lim; x += 20) {
    const tw = tunAt(...at(x)); if (!tw) continue;
    let e = x; while (e < x + 4000 && (!onR || nav.s + e < nav.total) && tunAt(...at(e + 20))) e += 20;
    const p = at(x);
    return { d: x, len: e - x + 20, lat: p[0], lon: p[1], hdg: p[2], at, id: tw.id };
  }
  return null;
}
let inTun = false, tunAhead = null, tunOutN = 0;
function tunnelCheck(f, R) {
  const moving = f.spd > 3 && f.hdg != null;
  tunAhead = moving ? tunnelAhead(f) : null;
  const t = tunAhead;
  if (t && !inTun && t.d > 40 && t.d <= Math.max(250, f.spd * 12)) {
    const key = "tun:" + t.id;
    if (!spoken.has(key)) {
      spoken.set(key, Date.now());
      // tünelin içinde radar var mı?
      const cam = candidates().some(c => {
        if (!T[c.t] || !T[c.t].cam) return false;
        if (dist(f.lat, f.lon, c.lat, c.lon) > t.d + t.len + 60) return false;
        for (let x = t.d; x <= t.d + t.len; x += 20) { const p = t.at(x); if (dist(p[0], p[1], c.lat, c.lon) < 25 && (c.dir == null || Math.abs(adiff(p[2], c.dir)) < 65)) return true; }
        return false;
      });
      speak(["tunel"], "Tünele gireceksiniz.");
      if (cam) speak(["tunelradar"], "Dikkat, tünelde radar var.");
    }
  }
  // içeride harita koyulaşır (çıkışta iki ölçüm sonra eski haline döner)
  const now = !!(R && R.tunnel);
  if (now) { inTun = true; tunOutN = 0; } else if (inTun && ++tunOutN >= 2) inTun = false;
  document.body.classList.toggle("tunnel", inTun);
}
// GPS kesintisinde tahmini konum (yalnız tünelde ya da tünel girişine çok yakınken)
let dr = null, lastReal = 0, lastRealFix = null;
setInterval(() => {
  if (simRun || !lastRealFix) return;
  const now = Date.now();
  if (now - lastReal < 2500) { dr = null; return; }
  const v = dr ? dr.v : (pos && pos.spd) || lastRealFix.spd || 0;
  if (!dr) {
    const ok = v > 3 && (inTun || (tunAhead && tunAhead.d < 200));
    if (!ok) return;
    const maxT = tunAhead ? (tunAhead.d + tunAhead.len) / v * 1.5 + 20 : 120;
    dr = { t0: now, t: lastReal, v, s: nav && nav.offN === 0 ? nav.s : null, lat: (posView || lastRealFix).lat, lon: (posView || lastRealFix).lon, hdg: (posView || lastRealFix).hdg, maxT: Math.min(900, maxT) * 1000 };
  }
  if (now - dr.t0 > dr.maxT) { dr = null; return; }
  const dt = (now - dr.t) / 1000; dr.t = now;
  let p;
  if (dr.s != null && nav) { dr.s = Math.min(nav.total, dr.s + dr.v * dt); p = routePt(dr.s); }
  else {
    const h = posView && posView.hdg != null ? posView.hdg : dr.hdg, m = dr.v * dt;
    p = { lat: dr.lat + Math.cos(h * D2R) * m / 110540, lon: dr.lon + Math.sin(h * D2R) * m / (111320 * Math.cos(dr.lat * D2R)), hdg: h };
  }
  dr.lat = p.lat; dr.lon = p.lon; dr.hdg = p.hdg;
  onFix({ lat: p.lat, lon: p.lon, spd: dr.v, hdg: p.hdg, acc: 20, ts: now, dr: true });
}, 1000);

/* ---------- hava durumu (Open-Meteo, ücretsiz) ----------
   Sıcaklık 3 derecenin altındaysa "Dikkat, gizli buzlanma olabilir" (sürüş sırasında 10 dakikada bir bakılır, en çok saatte bir söylenir).
   Rota başlarken varış yerinin havası söylenir. */
const WMO = c => c === 0 ? "açık" : c <= 2 ? "parçalı bulutlu" : c === 3 ? "kapalı" : c <= 48 ? "sisli" : c <= 57 ? "çiseli" : c <= 67 ? "yağmurlu" : c <= 77 ? "karlı" : c <= 82 ? "sağanak yağışlı" : c <= 86 ? "kar sağanaklı" : "gök gürültülü fırtınalı";
async function weatherAt(lat, lon) {
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 10000);
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,weather_code`, { signal: ctl.signal });
    clearTimeout(tm); const j = await r.json();
    return j && j.current ? { t: j.current.temperature_2m, c: j.current.weather_code } : null;
  } catch (e) { return null; }
}
/* Rota başında tek duyuru: "Nilüfer Hanım, navigasyona hoş geldiniz. Rotanız 12 kilometre. Varış yerinde sıcaklık 5 derece, hava yağmurlu."
   Sayılar kayıtlı parçalardan kurulur: 123 → "yüz" + "yirmi" + "üç". */
const WKEY = { "açık": "w_acik", "parçalı bulutlu": "w_parcali", "kapalı": "w_kapali", "sisli": "w_sisli", "çiseli": "w_ciseli", "yağmurlu": "w_yagmurlu", "karlı": "w_karli", "sağanak yağışlı": "w_saganak", "kar sağanaklı": "w_karsaganak", "gök gürültülü fırtınalı": "w_firtina" };
function numKeys(n) {
  n = Math.round(Math.abs(n)); if (!n) return ["n0"];
  const k = [], t = Math.floor(n / 1000) % 1000, h = Math.floor(n / 100) % 10, d = Math.floor(n / 10) % 10, o = n % 10;
  if (t) { if (t > 1) k.push(...numKeys(t)); k.push("n1000"); }
  if (h) { if (h > 1) k.push("n" + h); k.push("n100"); }
  if (d) k.push("n" + d * 10);
  if (o) k.push("n" + o);
  return k;
}
// Rota başında yalnız karşılama (internet gerektirmez)
// Karşılama: açılışta ilk dokunuşta ya da rota başında; 2 dakika içinde bir kez (üst üste söylenmesin)
let greetAt = 0;
function greet(force) { if (!set.sound && !force) return; if (Date.now() - greetAt < 120000) return; greetAt = Date.now(); speak(["hosgeldin2"], "Nilüfer Hanım, navigasyona hoş geldiniz.", force); }
const degTxt = t => { t = Math.round(t); return (t < 0 ? "eksi " + -t : t) + " derece"; };
let iceAt = 0, iceWarn = 0;
async function iceCheck(f) {
  if (!(f.spd > 5) || Date.now() - iceAt < 10 * 60000) return;
  iceAt = Date.now();
  const w = await weatherAt(f.lat, f.lon);
  if (!w) { iceAt = Date.now() - 8 * 60000; return; } // 2 dk sonra yeniden dene
  if (w.t <= 3 && Date.now() - iceWarn > 60 * 60000) { iceWarn = Date.now(); speak(["buz"], "Dikkat, gizli buzlanma olabilir."); }
}

/* ---------- il sınırı tabelası ---------- */
// Her ~1 km'de Overpass'a "bu nokta hangi ilde" diye sorulur; il değişince mavi il sınırı levhası çıkar.
let prov = store.get("prov", null), provShow = null, provAt = null, provBusy = false;
const trUp = t => t.toLocaleUpperCase("tr");
function provSign(name) {
  const n = trUp(name), w = Math.max(250, n.length * 19 + 40);
  return `<svg viewBox="0 0 ${w} 100" class="prov-sv"><rect x="2" y="2" width="${w - 4}" height="96" rx="10" fill="#1d5bb8"/><rect x="7" y="7" width="${w - 14}" height="86" rx="7" fill="none" stroke="#fff" stroke-width="3"/><text x="${w / 2}" y="45" font-size="27" font-weight="700" font-family="Arial,Helvetica,sans-serif" letter-spacing="3" text-anchor="middle" fill="#fff">${esc(n)}</text><text x="${w / 2}" y="79" font-size="24" font-family="Arial,Helvetica,sans-serif" letter-spacing="1.5" text-anchor="middle" fill="#fff">İl sınırı</text></svg>`;
}
async function provCheck(f) {
  if (!set.prov || provBusy || (provAt && (dist(f.lat, f.lon, provAt.lat, provAt.lon) < 1000 || (f.ts || Date.now()) - provAt.t < 30000))) return;
  provBusy = true; provAt = { lat: f.lat, lon: f.lon, t: f.ts || Date.now() };
  const q = `[out:json][timeout:20];is_in(${f.lat.toFixed(5)},${f.lon.toFixed(5)})->.a;area.a["boundary"="administrative"]["admin_level"="4"];out tags;`;
  try {
    for (let k = 0; k < OVP.length; k++) {
      try {
        const r = await fetch(OVP[(ovpIdx + k) % OVP.length], { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const a = ((await r.json()).elements || [])[0]; if (!a || !a.tags) return;
        const name = (a.tags["name:tr"] || a.tags.name || "").replace(/\s+(İli|ili)$/, "").trim(); if (!name) return;
        if (prov && prov !== name) { provShow = { name, o: odo }; speak(["prov"], `${name} il sınırı.`); }
        prov = name; store.set("prov", prov); return;
      } catch (e) { console.warn("il", e); }
    }
  } finally { provBusy = false; }
}
function provCard() {
  if (!provShow) return "";
  if (odo - provShow.o > 500) { provShow = null; return ""; }
  return `<div class="card prov">${provSign(provShow.name)}</div>`;
}

/* ---------- ortalama hız tespit ---------- */
// "Başlangıç" tabelasından geçince ölçüm başlar, ilk "son" tabelasında biter. Rota varsa kalan mesafe rotadan bulunur.
let corr = null, corrDone = null, odo = 0, odoT = 0;
const dirOk = (p, f) => p.dir == null || f.hdg == null || Math.abs(adiff(f.hdg, p.dir)) < 70;
// Haritadan gelen başlangıcın uzunluğu: tabelada yazan (tm), yoksa bitişin yol boyu mesafesi (m)
function avgLen(p) {
  if (!p.hb) return null;
  if (+p.tm) return +p.tm;
  const b = HB.al.find(x => x.t === "avgB" && x.a === p.hid); return b && +b.m ? +b.m : null;
}
function corridor(f) {
  for (const p of allPts()) {
    if (p.t === "avgA" && !corr && dist(f.lat, f.lon, p.lat, p.lon) < 40 && dirOk(p, f) && !(corrDone && corrDone.id === p.id && odoT - corrDone.at < 120)) {
      corr = { id: p.id, lim: p.lim || 0, o0: odo, t0: odoT }; corrDone = null;
      const ln = avgLen(p), km = ln ? (Math.round(ln / 100) / 10).toString().replace(".", ",") : "";
      speak(["avgstart", p.lim ? limKey(p.lim) : null], `Dikkat, ortalama hız tespit sistemi başlangıcı.${km ? ` ${km} kilometre boyunca${p.lim ? ", hız sınırı " + p.lim : ""}.` : p.lim ? " Hız sınırı " + p.lim + "." : ""}`);
    } else if (p.t === "avgB" && corr && odo - corr.o0 > 200 && dist(f.lat, f.lon, p.lat, p.lon) < 45 && dirOk(p, f)) {
      const avg = (odo - corr.o0) / Math.max(1, odoT - corr.t0) * 3.6;
      corrDone = { id: corr.id, lim: corr.lim, avg, len: odo - corr.o0, at: odoT }; corr = null;
      speak(["avgend"], `Ortalama hız tespit sistemi sonu. Ortalamanız ${Math.round(avg)}.`);
    }
  }
  if (corr && (odo - corr.o0 > 80000 || odoT - corr.t0 > 5400)) corr = null;
}
function corrRemain() {
  if (!nav || nav.offN) return null;
  let best = null;
  for (const p of points) {
    if (p.t !== "avgB") continue;
    const q = projRoute(p.lat, p.lon, nav.idx, nav.coords.length);
    if (q && q.d < 30 && q.s > nav.s && (best == null || q.s - nav.s < best)) best = q.s - nav.s;
  }
  return best;
}
// Ortalama hız: sağ üstte anlık hızın altında. Sınırın üstündeyse kırmızı çerçeve. Bitince 30 sn sonucu gösterir.
function renderAvg() {
  const box = $("avgBox");
  const showDone = !corr && corrDone && odoT - corrDone.at < 30;
  if (!corr && !showDone) { box.hidden = true; return; }
  const avg = corr ? (odo - corr.o0) / Math.max(1, odoT - corr.t0) * 3.6 : corrDone.avg, lim = corr ? corr.lim : corrDone.lim;
  box.hidden = false;
  $("avgV").textContent = Math.round(avg);
  $("avgK").textContent = corr ? "ORT. HIZ" : "SON ORT.";
  box.classList.toggle("over", !!lim && avg > lim + tolFor(lim));
}

/* ---------- ses ---------- */
// Türkçe sesler: seçilen; yoksa "Geliştirilmiş/Enhanced/Premium" olanlar önce
const trVoices = () => ("speechSynthesis" in window ? speechSynthesis.getVoices() : []).filter(v => v.lang && v.lang.toLowerCase().replace("_", "-").startsWith("tr"));
const voiceRank = v => (/premium/i.test(v.name) ? 3 : /enhanced|geli[sş]tiril|geli[sş]mi[sş]/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);
function pickVoice() {
  const vs = trVoices(); if (!vs.length) return null;
  return vs.find(v => v.voiceURI === set.voice || v.name === set.voice) || vs.slice().sort((a, b) => voiceRank(b) - voiceRank(a))[0];
}
function say(text, force) {
  if ((!set.sound && !force) || !("speechSynthesis" in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text); u.lang = "tr-TR"; u.rate = set.rate || 1.02; u.pitch = 1;
    const v = pickVoice(); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { }
}
/* ---------- kayıtlı kadın sesi (voice/*.mp3) ----------
   Sabit cümle parçaları bir kere indirilir (çevrimdışı çalışır) ve art arda çalınır: "300 metre ileride" + "radar" + "hız sınırı 50".
   Kaydı olmayan parçalar (yer/yol adları) söylenmez. */
const VGAP = [10, 20, 30, 40, 50, 100, 150, 200];
const SAYI = { 2: "iki", 3: "üç", 4: "dört", 5: "beş", 6: "altı", 7: "yedi", 8: "sekiz", 9: "dokuz", 10: "on" };
const gapRound = g => VGAP.reduce((a, b) => Math.abs(b - g) < Math.abs(a - g) ? b : a);
const VSUB = { otoyol: "merge" }; // kaydı henüz yoksa yerine çalınacak eski kayıt
const VDIST = [2000, 1000, 800, 600, 500, 400, 350, 300, 250, 200, 150, 100, 50];
const VLIM = [20, 30, 40, 50, 60, 70, 80, 82, 90, 100, 110, 120, 130, 140];
const VKEYS = [...VDIST.map(d => "i" + d), ...VDIST.map(d => "s" + d), ..."radar seyyar edsRed avgA avgB polis isikU yaya kasis kasisvar radarvar polisvar seyyarvar cukur viraj okul kaza kazab yon isik limsg dikkat kasis2 kasis3 kasis4 kasis5 tunel tunelradar soundoff isikvar isik2 isik3 isik4 otoyol yeni buz hosgeldin2 rotaniz kilometre metre virgul varissicaklik derecehava eksi".split(" "), ...Object.values(WKEY), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 1000].map(n => "n" + n), ...VGAP.map(g => "a" + g), ...VLIM.map(n => "l" + n), ..."left right slight_left slight_right sharp_left sharp_right straight uturn rb rb1 rb2 rb3 rb4 rbx onr onl offr offl forkr forkl merge arrsoon then ready arrived soundon avgstart avgend prov".split(" ")];
const vbuf = {}; let vloading = null, vqueue = Promise.resolve(), vEnd = 0;
function loadVoice() {
  if (vloading) return vloading;
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return Promise.resolve(); }
  vloading = Promise.all(VKEYS.map(k => fetch("voice/" + k + ".mp3").then(r => r.ok ? r.arrayBuffer() : null)
    .then(b => b && new Promise(res => audio.decodeAudioData(b, x => { vbuf[k] = x; res(); }, () => res()))).catch(() => { })));
  return vloading;
}
const distKey = (pre, d) => pre + VDIST.reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a);
const limKey = n => VLIM.includes(+n) ? "l" + n : null;
const ITEMK = { radar: "radar", osmcam: "radar", seyyar: "seyyar", edsRed: "edsRed", avgA: "avgA", avgB: "avgB", polis: "polis", isikU: "isikU", yaya: "yaya", kasis: "kasis", osmbump: "kasis", cukur: "cukur", viraj: "viraj", okul: "okul", kaza: "kaza", kazab: "kazab", yon: "yon", isik: "isik", limsg: "limsg", hizsin: "limsg", pts: "pts", bariyer: "bariyer" };
function stepKey(st) {
  const m = st.mod || "", L = /left/.test(m);
  switch (st.type) {
    case "arrive": return "arrsoon";
    case "roundabout": case "rotary": return st.exit >= 1 && st.exit <= 4 ? "rb" + st.exit : "rb";
    case "exit roundabout": case "exit rotary": return "rbx";
    case "on ramp": return L ? "onl" : "onr";
    case "off ramp": return L ? "offl" : "offr";
    case "fork": return L ? "forkl" : "forkr";
    case "merge": return mwStep(st) ? "otoyol" : "merge";
  }
  return { left: "left", right: "right", "slight left": "slight_left", "slight right": "slight_right", "sharp left": "sharp_left", "sharp right": "sharp_right", uturn: "uturn" }[m] || "straight";
}
// keys: kayıtlı parçalar; text: telefonun sesiyle okunacak tam cümle (kayıtlı ses kapalıysa ya da parça eksikse)
// alt: kayıt eksikse onun yerine çalınacak kayıtlı parçalar (telefonun sesine geçmeden önce)
function speak(keys, text, force, alt) {
  if (!set.sound && !force) return;
  keys = keys.filter(Boolean);
  if (set.vmode !== "rec" || !keys.length) { say(text, force); return; }
  vqueue = vqueue.then(() => loadVoice()).then(async () => {
    if (keys.some(k => !vbuf[k]) && alt && alt.every(k => vbuf[k])) keys = alt;
    if (keys.some(k => !vbuf[k] && VSUB[k] && vbuf[VSUB[k]])) keys = keys.map(k => vbuf[k] ? k : VSUB[k] || k);
    if (keys.some(k => !vbuf[k])) { say(text, force); return; }
    // "transient": kısa anons; çalan müzik durmaz, konuşurken kısılır, sonra eski sesine döner
    setSession();
    try { await Promise.race([audio.resume(), new Promise(r => setTimeout(r, 600))]); } catch (e) { }
    // kayıtlı ses çalamıyorsa (iPhone ses bağlamını açmadıysa) hiç susmasın: telefonun sesiyle söylesin
    if (audio.state !== "running") { say(text, force); return; }
    let t = Math.max(audio.currentTime + 0.05, vEnd);
    for (const k of keys) { const src = audio.createBufferSource(); src.buffer = vbuf[k]; src.connect(audio.destination); src.start(t); t += vbuf[k].duration + 0.06; }
    vEnd = t + 0.25;
    releaseAudio();
  });
}
function fillVoices() {
  const el = $("iVoice"); if (!el) return;
  const vs = trVoices().sort((a, b) => voiceRank(b) - voiceRank(a)), cur = pickVoice();
  el.innerHTML = vs.length ? vs.map(v => `<option value="${esc(v.voiceURI)}"${cur && v.voiceURI === cur.voiceURI ? " selected" : ""}>${esc(v.name)}${voiceRank(v) >= 2 ? " ★" : ""}</option>`).join("") : `<option value="">Türkçe ses bulunamadı</option>`;
}
if ("speechSynthesis" in window) speechSynthesis.addEventListener?.("voiceschanged", fillVoices);
function beep() {
  if (!set.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
    const t = audio.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .3);
    o.start(t); o.stop(t + .35); vEnd = Math.max(vEnd, t + .4); releaseAudio();
  } catch (e) { }
}
// Sinyal sesi: araçtaki röle gibi "tık – tık". Okun yanıp sönmesiyle aynı anda: yanınca tık, sönünce daha kalın tık.
let sinBuf = null;
function sinyalBuf() { // kısa, sönen iki tık (hazır ses dosyası gerekmez)
  const sr = audio.sampleRate, yap = (tiz, govde) => {
    const n = Math.round(sr * 0.05), b = audio.createBuffer(1, n, sr), x = b.getChannelData(0); let en = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; x[i] = Math.sin(2 * Math.PI * tiz * t) * Math.exp(-t / 0.0028) + 0.55 * Math.sin(2 * Math.PI * tiz * 1.73 * t) * Math.exp(-t / 0.0016) + 0.5 * Math.sin(2 * Math.PI * govde * t) * Math.exp(-t / 0.009); en = Math.max(en, Math.abs(x[i])); }
    for (let i = 0; i < n; i++) x[i] /= en; return b;
  };
  return sinBuf = [yap(2600, 420), yap(1900, 310)];
}
function sinyalTik() {
  if (!set.sound || !set.sinyal || $("sigArrow").hidden || !audio) return;
  if (audio.state !== "running") { audio.resume().catch(() => { }); return; }
  try {
    const B = sinBuf || sinyalBuf(), t = audio.currentTime + 0.01, konus = t < vEnd || ("speechSynthesis" in window && speechSynthesis.speaking);
    B.forEach((b, i) => { const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = b; g.gain.value = (konus ? 0.12 : 0.4) * (i ? 0.8 : 1); s.connect(g); g.connect(audio.destination); s.start(t + i * 0.385); }); // 0,7 sn'nin %55'i (sigBlink)
  } catch (e) { }
}
for (const o of ["animationstart", "animationiteration"]) $("sigArrow").addEventListener(o, sinyalTik);
// "mix": müzik durmaz (iPhone yan tuşu sessizdeyse uyarılar da duyulmaz); "solo": sessiz modda da konuşur (müzik durur)
function setSession() { const t = set.vsess === "solo" ? "playback" : "transient"; try { if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch (e) { } }
// Konuşma bitince ses oturumu bırakılır (müzik uygulaması tam sesine döner)
let relT = null;
function releaseAudio() {
  clearTimeout(relT);
  // ses bağlamı artık durdurulmuyor: iPhone sonra yeniden başlatmaya izin vermeyebiliyor (hiç ses çıkmıyordu)
}
function unlockAudio() {
  setSession();
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); releaseAudio(); } catch (e) { }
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
  if (!resumeAsked) { resumeAsked = true; const d = store.get("dest", null); if (d && !nav && !simRun) toast("Yarım kalan rotaya devam edilsin mi?", "Devam", () => routeTo(d, { yer: store.get("destYer", null) }), "Hayır", () => store.set("dest", null)); }

  if (!wayCenter || dist(f.lat, f.lon, wayCenter[0], wayCenter[1]) > 1500 || hGecis(f.lat, f.lon)) loadArea(f.lat, f.lon);
  curMatch = matchRoad(f.lat, f.lon, f.spd > 2 ? f.hdg : null);
  let R = curMatch ? roadInfo(curMatch) : null;
  R = applyUserLim(f, R);
  // Ekranda ve uyarılarda yola yapıştırılmış konum kullanılır; yol yoksa ham GPS.
  const v = curMatch ? Object.assign({}, f, { lat: curMatch.lat, lon: curMatch.lon, hdg: f.spd > 2 || f.hdg == null ? curMatch.bb : f.hdg, snap: true }) : f;
  posView = v;

  const ll = [v.lat, v.lon];
  if (!meMk) { meMk = L.marker(ll, { icon: meIcon, interactive: false, zIndexOffset: 1000 }).addTo(map); accC = L.circle(ll, { radius: f.acc || 10, stroke: false, fillColor: "#1d5bb8", fillOpacity: .12, interactive: false }).addTo(map); }
  accC.setLatLng([f.lat, f.lon]).setRadius(Math.min(f.acc || 10, 200));
  navUpdate(v);
  glideTo(v);
  if (follow) followTo(v);
  drawOsm();

  corridor(v); provCheck(v); tunnelCheck(v, R); iceCheck(v);
  // sınır değişmiyorsa (82'deyken yine 82) hız sınırı levhası ne gösterilir ne söylenir
  const items = aheadList(v).filter(i => !(/^(limsg|hizsin)$/.test(i.c.t) && R && i.c.lim != null && +i.c.lim === +R.lim));
  renderHud(v, R, items);
  speakFor(items, v, R && !R.est ? R.lim : null);
  renderAvg();
  if (Math.random() < 0.05) store.set("last", [+f.lat.toFixed(5), +f.lon.toFixed(5), Math.round(map.getZoom())]);
}
let meHdg = null;
// Ok ekranda (gidiş yönü + harita dönüşü) kadar döner; gidiş yönü modunda hep yukarı bakar
// Ok, harita kutusuyla birlikte döner; içeride yalnız gidiş yönü kadar çevrilir
function turnMe() { const svg = typeof meMk !== "undefined" && meMk && meMk.getElement() && meMk.getElement().querySelector("svg"); if (svg && meHdg != null) svg.style.transform = `rotate(${meHdg}deg)`; }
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
function applyTilt() { } // eğik görünüm kaldırıldı (iPhone'da sorun çıkarıyordu)
// Kamera hedefi her konumda güncellenir; asıl hareket aşağıdaki akıcı döngüde (kare kare) yapılır
let camZ = null, camMoving = false, camMoveT = 0;
function followTo(f) {
  camZ = manualZoom ?? autoZoom(f);
  applyTilt(true);
  if (!disp) glideTo(f, true);
  camFrame(true);
}
map.on("moveend", () => { progMove = false; if (!camMoving) drawOsm(); });

/* ---------- akıcı hareket ----------
   GPS saniyede bir gelir. Ok ve harita, iki konum arasında kare kare kayar: her yeni konumda
   "bir sonraki konum gelene kadar aracın varacağı yer" tahmin edilir (rotadaysa rota boyunca,
   değilse gidiş yönünde) ve oraya doğru yumuşakça gidilir. Gelen her yeni konum tahmini düzeltir. */
let disp = null, glide = null, fixGap = 1, lastFixT = 0;
function routePt(s) {
  const i = segAt(Math.max(0, Math.min(nav.total, s))), a = nav.coords[i], b = nav.coords[i + 1] || a;
  const L0 = (nav.cum[i + 1] ?? nav.cum[i]) - nav.cum[i] || 1, t = Math.max(0, Math.min(1, (s - nav.cum[i]) / L0));
  return { lat: a[0] + (b[0] - a[0]) * t, lon: a[1] + (b[1] - a[1]) * t, hdg: brg(a[0], a[1], b[0], b[1]) };
}
function glideTo(v, jump) {
  const now = performance.now();
  if (lastFixT) fixGap = Math.max(0.4, Math.min(2, fixGap * 0.7 + (now - lastFixT) / 1000 * 0.3));
  lastFixT = now;
  const moving = v.spd > 1.5 && v.hdg != null, lead = moving ? Math.min(60, v.spd * fixGap) : 0;
  const onR = nav && nav.offN === 0 && nav.off < 30;
  let to;
  if (onR) { const s1 = Math.min(nav.total, nav.s + lead); to = Object.assign(routePt(s1), { s: s1 }); if (!moving) to.hdg = v.hdg ?? to.hdg; }
  else to = { lat: v.lat + Math.cos((v.hdg || 0) * D2R) * lead / 110540, lon: v.lon + Math.sin((v.hdg || 0) * D2R) * lead / (111320 * Math.cos(v.lat * D2R)), hdg: v.hdg };
  if (!disp || jump || dist(disp.lat, disp.lon, to.lat, to.lon) > 150) {
    disp = { lat: to.lat, lon: to.lon, s: to.s ?? null, hdg: to.hdg ?? (disp && disp.hdg), camH: to.hdg ?? (disp && disp.camH) ?? 0 }; glide = null; drawMe(); return;
  }
  const from = { lat: disp.lat, lon: disp.lon };
  // rotadaysak başlangıç da rota üzerinden alınır ki köşelerde kestirme yapmasın
  if (onR && disp.s != null && Math.abs(disp.s - nav.s) < 120) from.s = disp.s;
  glide = { from, to, t0: now, dur: fixGap * 1000 };
}
function stepGlide(now) {
  if (!glide) return false;
  const k = Math.min(1, (now - glide.t0) / glide.dur), { from, to } = glide;
  if (from.s != null && to.s != null && nav) { const p = routePt(from.s + (to.s - from.s) * k); disp.lat = p.lat; disp.lon = p.lon; disp.s = from.s + (to.s - from.s) * k; if (to.hdg != null) disp.hdg = p.hdg; }
  else { disp.lat = from.lat + (to.lat - from.lat) * k; disp.lon = from.lon + (to.lon - from.lon) * k; disp.s = to.s ?? null; if (to.hdg != null) disp.hdg = to.hdg; }
  if (k >= 1) glide = null;
  return true;
}
function drawMe() {
  if (!meMk || !disp) return;
  meMk.setLatLng([disp.lat, disp.lon]);
  if (disp.hdg != null) meHdg = disp.hdg;
  turnMe();
}
// Kamera: aracı takip eder, gidiş yönünü yumuşakça çevirir, yakınlığı yavaşça değiştirir
function camFrame(force, dt) {
  if (!follow || !disp || pickCb || simDraw || camZ == null) return;
  if (fingers > 1 || pinched || performance.now() < touchQuiet) return; // kullanıcı yakınlaştırıyor
  const v = posView || disp, moving = v.spd > 2 && disp.hdg != null;
  dt = dt || 0.016;
  if (moving && disp.hdg != null) disp.camH = disp.camH == null ? disp.hdg : (disp.camH + adiff(disp.camH, disp.hdg) * (1 - Math.exp(-dt / 0.45)) + 360) % 360;
  if (set.up === "hdg" && moving) { const want = -disp.camH; if (Math.abs(adiff(map.getBearing(), want)) > 0.3) map.setBearing(want); }
  else if (set.up === "north" && map.getBearing() !== 0) map.setBearing(0);
  const zc = map.getZoom(), z = Math.abs(camZ - zc) < 0.01 ? camZ : zc + (camZ - zc) * (1 - Math.exp(-dt / 0.6));
  let c = L.latLng(disp.lat, disp.lon);
  const navUp = nav && set.up === "hdg" && (disp.camH ?? disp.hdg) != null;
  if (moving || navUp) {
    // ok ekranın ortasının altında dursun, önündeki yol daha çok görünsün.
    // Navigasyonda ok ekranın alt kısmında (ortanın H×0,27 altı, Google Haritalar gibi); normal modda biraz daha yukarıda.
    const px = navUp ? (innerHeight + iosGap()) * 0.27 : (innerHeight + iosGap()) * 0.17;
    const mpp = 156543.03 * Math.cos(disp.lat * D2R) / Math.pow(2, z), off = px * mpp, h = disp.camH ?? disp.hdg;
    c = L.latLng(disp.lat + Math.cos(h * D2R) * off / 110540, disp.lon + Math.sin(h * D2R) * off / (111320 * Math.cos(disp.lat * D2R)));
  }
  const cur = map.getCenter();
  if (!force && Math.abs(cur.lat - c.lat) < 1e-7 && Math.abs(cur.lng - c.lng) < 1e-7 && z === zc) return;
  const now = performance.now();
  if (!camMoving) { map._stop(); map._moveStart(z !== zc, false); camMoving = true; camMoveT = now; }
  progMove = true;
  if (z === zc) {
    // yalnız kaydırma: haritanın tamamı (resim, rota çizgisi, tabelalar) tek parça kaydırılır, hepsi birlikte hareket eder
    const d = map.latLngToContainerPoint(c).subtract(map.getSize().divideBy(2));
    if (Math.abs(d.x) + Math.abs(d.y) > 0.05) { map._rawPanBy(d); map.fire("move"); }
  } else map._move(c, z); // yakınlık değişimi (her katman "zoom" olayıyla birlikte ölçeklenir)
  // karolar ve katmanlar kendini yenilesin diye hareket arada bir "bitirilir"; yakınlık değiştiyse hemen
  if (z !== zc || now - camMoveT > 500) camEnd();
}
function camEnd() { if (!camMoving) return; camMoving = false; map._moveEnd(true); drawOsm(); }
let lastFrame = 0, lastSplit = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || now - lastFrame < 30) return; // ~30 kare/sn, pil için
  const dt = Math.min(0.2, (now - (lastFrame || now)) / 1000); lastFrame = now;
  if (stepGlide(now)) { drawMe(); if (nav && nav.ln && disp.s != null && now - lastSplit > 150) { lastSplit = now; splitRoute(disp.s); } }
  if (follow) camFrame(false, dt); else if (camMoving) camEnd();
}
requestAnimationFrame(frame);
map.on("dragstart", () => { if (!pickCb && !simDraw) setFollow(false); });
// Elle yakınlaştırma yalnız gerçek dokunuş/tekerlek/çift tıklamadan anlaşılır (programın dönüş ve eğme hareketleri sayılmaz)
let userZoomAt = 0;
// İki parmakla yakınlaştırırken kamera haritaya dokunmaz (yoksa kendi yakınlığına geri çekiyordu);
// parmaklar kalkıp yakınlaştırma bitince seçilen yakınlık korunur.
let fingers = 0, pinched = false, touchQuiet = 0;
{
  const el = map.getContainer();
  el.addEventListener("wheel", () => userZoomAt = Date.now(), { passive: true });
  el.addEventListener("dblclick", () => userZoomAt = Date.now());
  el.addEventListener("touchstart", e => { fingers = e.touches.length; if (fingers > 1) pinched = true; }, { passive: true });
  const up = e => {
    fingers = e.touches.length; if (fingers) return;
    touchQuiet = performance.now() + 450;
    if (pinched) { pinched = false; setTimeout(() => { if (follow) { manualZoom = map.getZoom(); camZ = manualZoom; } }, 400); }
  };
  el.addEventListener("touchend", up, { passive: true }); el.addEventListener("touchcancel", up, { passive: true });
}
map.on("zoomend", () => { if (follow && Date.now() - userZoomAt < 2000) manualZoom = map.getZoom(); });
function setFollow(v) { if (!v) camEnd(); follow = v; $("fabCenter").hidden = v; if (v) { manualZoom = null; if (pos) followTo(pos); } }

/* ---------- HUD ---------- */
let lastHud = "", shownLim = null;
// simgesi kendini anlatan uyarıların altına ad yazılmaz (radar, polis, kaza bölgesi gibi olanlarda yazılır)
const ADSIZ = /^(isik|isikU|yaya|kasis|osmbump|okul|limsg|hizsin|pts|cukur|viraj|bariyer)$/;
// Kartları yalnız gerçekten değişince yeniden kur; sadece mesafe değiştiyse yalnız yazıyı güncelle (resimler yeniden yüklenip yanıp sönmesin)
const DRE = /<div class="(d|big-d|man-d|man-eta)">([^<]*)<\/div>/g;
function setHud(html) {
  if (html === lastHud) return; lastHud = html;
  const box = $("next"), tmp = document.createElement("div"); tmp.innerHTML = html;
  const nw = [...tmp.children], old = [...box.children];
  const shape = h => h.replace(DRE, '<div class="$1"></div>');
  nw.forEach((n, i) => {
    const o = old[i], h = n.outerHTML;
    if (o && o._h === h) return;
    if (o && o._s === shape(h)) {
      const a = o.querySelectorAll(".d,.big-d,.man-d,.man-eta"), b = n.querySelectorAll(".d,.big-d,.man-d,.man-eta");
      if (a.length === b.length) { a.forEach((e, j) => { if (e.textContent !== b[j].textContent) e.textContent = b[j].textContent; }); o._h = h; return; }
    }
    n._h = h; n._s = shape(h);
    if (o) box.replaceChild(n, o); else box.appendChild(n);
  });
  for (let i = nw.length; i < old.length; i++) old[i].remove();
}
function renderHud(f, R, items) {
  const kmh = Math.round(f.spd * 3.6);
  $("cur").textContent = kmh;
  // radar 300 m içinde ve kendi sınırı varsa onu göster
  const camNear = items.find(i => i.ty.cam && i.c.lim && i.d < 300);
  const lim = corr && corr.lim ? corr.lim : camNear ? camNear.c.lim : R ? R.lim : null, est = !(corr && corr.lim) && !camNear && R && R.est;
  if (lim !== shownLim) { shownLim = lim; drawOsm(true); }
  const le = $("limit"); le.textContent = lim ?? "–"; le.classList.toggle("est", false); le.classList.toggle("none", lim == null);
  $("limNote").hidden = true; // tahmini sınırda da yalnız levha görünür
  const over = lim != null && !est && kmh > lim + tolFor(lim);
  $("curBox").classList.toggle("over", over);
  // hız aşımında bip yok (şimdilik); kutu kırmızı olur

  if (R) {
    $("road").innerHTML = (R.ref ? `<b class="ref${/^O-/.test(R.ref) ? " o" : ""}">${esc(R.ref.split(";")[0])}</b>` : "") + esc(R.name || (R.hw && R.hw.endsWith("_link") ? "Bağlantı yolu" : "İsimsiz yol"));
    $("roadSub").textContent = [R.lanes ? R.lanes + " şerit" : R.total ? R.total + " şerit" : "", R.ow ? "tek yön" : "", R.tunnel ? "tünel" : "", R.bridge ? "köprü" : ""].filter(Boolean).join(" · ");
  } else { $("road").textContent = ways.length ? "Yol eşleşmedi" : "Konum alındı"; $("roadSub").textContent = ""; }

  const nc = navCard(R); // önce: dönüş kartı kendi tabelanı seçsin
  let top = items.filter(i => i.c.t !== "isik" || i.d < 200);
  if (!nav) top = top.filter(i => i.c.t === "limsg" || i.c.t === "hizsin"); // normal modda üstte yalnız hız sınırı levhaları
  const usg = nav && nav.next && nav.next._us; if (usg) top = top.filter(i => !(i.c.p && i.c.p.id === usg.id)); // dönüş kartında zaten gösteriliyor
  let html = nc + provCard();
  // Uyarılar: en çok iki tane. Sıradaki üstte ve büyük, sonraki onun altında küçük; kalan mesafe yazılmaz.
  const wName = it => esc((it.ty.kisa || it.ty.ad).replace(/ \(OSM\)$/, ""));
  let iki = top.slice(0, 2);
  if (iki.length === 2 && !iki.some(i => i.ty.cam)) { const k = top.find(i => i.ty.cam); if (k) iki = [iki[0], k]; } // radar, ışık ve kasis kalabalığında kaybolmasın
  const ws = iki.map((it, n) => {
    const big = !n ? " wbig" : "", c = it.c;
    if (c.t === "yon" && c.p && c.p.sign && !it.ty.custom) return `<div class="card ws wsg${big}">${signSvg(c.p.sign)}</div>`;
    const lm = c.lim && !/^(avg|radar$|seyyar$|limsg$|hizsin$)/.test(c.t) ? `<div class="big-lim">${c.lim}</div>` : "";
    return `<div class="card ws${big}"><div class="wic">${icOf(c)}${lm}</div>${ADSIZ.test(c.t) && !it.ty.custom ? "" : `<b>${wName(it)}</b>`}</div>`;
  }).join("");
  if (ws) html += `<div class="card wrow">${ws}</div>`;
  if (!nav && set.lanes && R && R.tl) html += `<div class="card lanes" aria-label="Şeritler">${R.tl.split("|").slice(0, 7).map(t => `<div class="lane">${arrow(t)}</div>`).join("")}</div>`;
  setHud(html);
}
const laneTok = i => ({ straight: "through", uturn: "reverse", none: "through" }[i] || String(i).replace(" ", "_"));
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
const osmMk = new Map();
function drawOsm(force) {
  clearTimeout(osmDrawT);
  if (!force && Date.now() - osmDrawAt < 600) { osmDrawT = setTimeout(() => drawOsm(true), 650); return; }
  osmDrawAt = Date.now();
  // yalnız değişenleri ekle/kaldır: her seferinde silip çizmek tabelaları yanıp söndürüyordu
  const want = new Set();
  if (map.getZoom() >= 13) {
    const b = map.getBounds().pad(0.2); let n = 0;
    for (const o of osmNodes) {
      const k = o[3];
      if (k === "K" ? !set.osm : k === "S" ? (!set.sig || map.getZoom() < 15) : (!set.bump || map.getZoom() < 15)) continue;
      if (!b.contains([o[1], o[2]]) || osmOff(o[1], o[2])) continue;
      if (nav && !onRoute(o[1], o[2], o[5], ROUTE_TOL_OSM)) continue;
      if (++n > 400) break;
      want.add(o[0]);
      if (osmMk.has(o[0])) continue;
      const ic = k === "K" ? IC.radar : k === "S" ? IC.isik : IC.kasis;
      const mk = L.marker([o[1], o[2]], { icon: pinIcon(ic, "osm"), keyboard: false }).addTo(lyOsm);
      mk.bindPopup(() => { const el = document.createElement("div"); el.innerHTML = `<b>${k === "K" ? "Radar" : k === "S" ? "Trafik ışığı" : "Kasis"}</b>${o[4] ? `<div>Sınır ${o[4]}</div>` : ""}`; return el; });
      osmMk.set(o[0], mk);
    }
  }
  // Caradar haritasının uyarıları (ışık, kasis, yaya geçidi yalnız yakından)
  if (HB.on && map.getZoom() >= 13) {
    const b = map.getBounds().pad(0.2), z = map.getZoom(); let n = 0;
    // araç neredeyse orası değil, ekranda görünen yer: bellekteki karolardan ekrana düşen uyarılar (yön tabelaları haritada işaret olarak çizilmez, dönüş kartında çıkar)
    const raw = [];
    for (const t of HB.tiles.values()) {
      for (const a of t.u) if (b.contains([a.lat, a.lon])) raw.push(a);
    }
    for (const a of hUyar(raw)) {
      const small = /^(isik|kasis|yaya)$/.test(a.t);
      if (small && z < 15) continue;
      if (a.t === "hizsin") continue; // otomatik hız levhaları yeterli
      if ((a.t === "isik" && !set.sig) || (a.t === "kasis" && !set.bump)) continue;
      if (!b.contains([a.lat, a.lon])) continue;
      if (nav && (!rotadaki(a) || (a.hl && !onRoute(a.hl[0], a.hl[1], null, 25)))) continue;
      if (++n > 400) break;
      want.add(a.id); if (osmMk.has(a.id)) continue;
      const mk = L.marker([a.lat, a.lon], { icon: pinIcon(icOf(a)), keyboard: false }).addTo(lyOsm);
      mk.bindPopup(() => { const el = document.createElement("div"); const lm = a.lim || limOf(a); el.innerHTML = `<b>${esc(T[a.t] ? T[a.t].ad : a.t)}${lm ? " · " + lm : ""}</b>${a.note ? `<div>${esc(a.note)}</div>` : ""}<small>Caradar haritasından${a.dir != null ? " · tek yönde uyarır" : ""}. Değiştirmek için harita editörü.</small>`; return el; });
      osmMk.set(a.id, mk);
    }
  }
  // Caradar haritasının yerleri (hastane, otogar…): editördeki simgenin aynısı, yakınlığı da editördeki gibi
  if (HB.on && ED && set.poi !== false && map.getZoom() >= 13) {
    const b = map.getBounds().pad(0.2), z = map.getZoom(); let n = 0;
    for (const t of HB.tiles.values()) for (const o of t.o || []) {
      if (n > 300) break;
      const N = ED.NESNE[o.t]; if (z < (N && N.z != null ? N.z : 16) || !b.contains([o.lat, o.lon])) continue;
      n++; const key = "o:" + o.id; want.add(key); if (osmMk.has(key)) continue;
      const ad = o.ad ? String(o.ad) : "";
      const mk = L.marker([o.lat, o.lon], { icon: L.divIcon({ className: "pin poi", iconSize: [26, 26], iconAnchor: [13, 13], html: `<div class="poi-w">${ED.Harita.prototype.pointSvg(Object.assign({ k: "o" }, o))}${ad ? `<span class="poi-ad">${esc(ad)}</span>` : ""}</div>` }), keyboard: false }).addTo(lyOsm);
      mk.bindPopup(() => { const el = document.createElement("div"); el.innerHTML = `<b>${esc(ad || (N && N.ad) || "Yer")}</b>${ad && N ? `<div>${esc(N.ad)}</div>` : ""}<small>Caradar haritasından</small>`; return el; });
      osmMk.set(key, mk);
    }
  }
  if (set.limsg && map.getZoom() >= 15) {
    const b = map.getBounds().pad(0.2);
    for (const l of limSigns) {
      if (!b.contains([l.lat, l.lon])) continue;
      if (nav && !onRoute(l.lat, l.lon, l.dir, ROUTE_TOL_OSM)) continue;
      if (shownLim != null && +l.lim === +shownLim) continue; // şu anki sınırla aynı: gösterme
      want.add(l.key); if (osmMk.has(l.key)) continue;
      const mk = L.marker([l.lat, l.lon], { icon: pinIcon(limIcon(l.lim), "osm"), keyboard: false }).addTo(lyOsm);
      mk.bindPopup(() => { const el = document.createElement("div"); el.innerHTML = `<b>Hız sınırı ${l.lim}</b><small>Yolun sınırı burada değişiyor (bu yönde).</small>`; return el; });
      osmMk.set(l.key, mk);
    }
  }
  for (const [id, mk] of osmMk) if (!want.has(id)) { lyOsm.removeLayer(mk); osmMk.delete(id); }
}

/* ---------- yol tarifi (OSRM) ---------- */
const OSRM = "https://router.project-osrm.org/route/v1/driving/";
const lyRoute = L.layerGroup().addTo(map);
let nav = null, navBusy = false;
const flagIc = '<svg viewBox="0 0 40 40"><path d="M10 37V4" stroke="#111" stroke-width="3" stroke-linecap="round"/><path d="M11 5h22l-5 7 5 7H11z" fill="#3fbf7f" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>';
const roundIc = '<svg viewBox="0 0 24 24"><circle cx="12" cy="10" r="5"/><path d="M12 22v-7M17 10h4M18.5 7.5 21 10l-2.5 2.5"/></svg>';
const MODTOK = { left: "left", right: "right", "slight left": "slight_left", "slight right": "slight_right", "sharp left": "sharp_left", "sharp right": "sharp_right", uturn: "reverse", straight: "through" };
const MODTXT = { left: "sola", right: "sağa", "slight left": "hafif sola", "slight right": "hafif sağa", "sharp left": "keskin sola", "sharp right": "keskin sağa" };
// Sesli komutlar nazik biçimde: "sola dön" → "sola dönün"
const SAYV = [["dön", "dönün"], ["devam et", "devam edin"], ["çık", "çıkın"], ["gir", "girin"], ["katıl", "katılın"], ["yap", "yapın"]];
const sayForm = t => SAYV.reduce((x, [a, b]) => x.replace(new RegExp("(^|\\s)" + a + "(?=$|[\\s,.])", "g"), "$1" + b), t);
// Yön levhasında yer adı varsa "İstanbul yönüne", yoksa yol adı
function toWhere(st, road) {
  const u = st._us && st._us.sign && st._us.sign.r && st._us.sign.r.find(r => r && r.t);
  const m = String(st.dst || "").match(/^(?:[^:]*:\s*)?(.*)$/), n = u ? u.t : (m && m[1] ? m[1].split(/\s*[,;]\s*/).filter(Boolean)[0] : "");
  return n ? `, ${n} yönüne` : road ? `, ${road}` : "";
}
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
    case "fork": return left ? "Çatalın solundan devam et" : "Çatalın sağından devam et";
    case "merge": return mwStep(st) ? "Otoyola gir" : "Yola katıl";
    case "continue": case "new name": return d ? cap(d) + " devam et" : m === "uturn" ? "U dönüşü yap" : "Düz devam et";
    default: return m === "uturn" ? "U dönüşü yap" : m === "straight" || !d ? "Düz devam et" : cap(d) + " dön";
  }
}
// Katılınan yol otoyol mu? (yol numarası/adı ya da dönüşten hemen sonraki yolun türü)
function mwStep(st) {
  if (st._mw != null) return st._mw;
  if (OTO.test(st.ref + " " + st.name)) return st._mw = true;
  if (!nav || !ways.length) return false;
  const p = routePt(Math.min(nav.total, st.s + 60)), h = hwNear(p.lat, p.lon);
  if (h == null) return false;
  return st._mw = h === "motorway";
}
const stepIcon = st => st.type === "arrive" ? flagIc : /roundabout|rotary/.test(st.type) && !/exit/.test(st.type) ? roundIc : arrow(MODTOK[st.mod] || "through");
const silentStep = st => st.type === "depart" || (/^(new name|continue|turn|fork|end of road|notification)$/.test(st.type) && (!st.mod || st.mod === "straight"));

// otoparka gidiliyorsa asıl hedef (varınca "hedefin … ileride" denir); yeniden hesaplamada (quiet) korunur
let hedefYer = null;
async function routeTo(dest, opt = {}) {
  const f = opt.from || posView || pos;
  if (!f) { toast("Rota için konum gerekli. Telefonun ayarlarından bu siteye konum izni ver."); return; }
  if (navBusy) return; navBusy = true; if (!opt.quiet) toast("Rota hesaplanıyor…");
  let url = `${OSRM}${f.lon.toFixed(6)},${f.lat.toFixed(6)};${dest[1].toFixed(6)},${dest[0].toFixed(6)}?overview=full&geometries=geojson&steps=true`;
  if (f.hdg != null && f.spd > 2) url += `&bearings=${Math.round(f.hdg)},60;`;
  try {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 20000);
    const r = await fetch(url, { signal: ctl.signal }); clearTimeout(tm);
    const j = await r.json();
    if (j.code !== "Ok" || !j.routes || !j.routes.length) throw new Error(j.message || j.code || "rota yok");
    try { await sonKisim(j.routes[0], dest); } catch (e) { console.warn("son kısım", e); }
    buildNav(j.routes[0], dest);
    if (!opt.quiet) greet();
    store.set("dest", dest);
    if (!opt.quiet) { hedefYer = opt.yer || null; store.set("destYer", hedefYer); }
    if (!opt.quiet) { toast(`Rota: ${fmtD(nav.total)}, ${navMin(nav.dur)}.`); setFollow(true); }
  } catch (e) {
    console.warn("osrm", e);
    toast(opt.quiet ? "Rota yeniden hesaplanamadı; internet bağlantısını kontrol et." : "Rota alınamadı: " + (e.name === "AbortError" ? "servis yanıt vermedi" : e.message));
  } finally { navBusy = false; if (nav) nav.lastReq = Date.now(); }
}
/* ---------- son kısım: OSRM özel iç yollara girmez; rota hedefe uzak bitiyorsa son kısım Caradar haritasından
   (giriş iznin olan özel iç yollar dahil) bulunur ve rotaya eklenir ---------- */
async function sonKisim(rt, dest) {
  const C = rt.geometry.coordinates; if (!C.length || !HB.meta || !hIn(dest[0], dest[1])) return;
  const E = C[C.length - 1]; if (dist(E[1], E[0], dest[0], dest[1]) < 25) return;
  // hedefin çevresindeki karolar (±0,01°)
  const m = HB.meta, sz = m.karo || 0.05, have = new Set(m.karolar), ks = new Set();
  for (const dl of [-0.01, 0.01]) for (const dn of [-0.01, 0.01]) { const k = Math.floor((dest[0] + dl - m.kutu[0]) / sz) + "_" + Math.floor((dest[1] + dn - m.kutu[1]) / sz); if (have.has(k)) ks.add(k); }
  await Promise.all([...ks].map(k => hTile(k).catch(() => {})));
  // yol ağı: arabayla girilen yollar (izinli özel iç yollar dahil), tek yönlere uyarak; ters kenarlar (hedeften geriye arama)
  const P = HB.P, geri = new Map(), ileri = new Map(), ad = new Map();
  const kenar = (a, b, w) => { const pa = P.get(a), pb = P.get(b); if (!pa || !pb) return; const L = dist(pa[0], pa[1], pb[0], pb[1]);
    (geri.get(b) || geri.set(b, []).get(b)).push([a, L]); (ileri.get(a) || ileri.set(a, []).get(a)).push(b); ad.set(a + ">" + b, w.t.name || ""); };
  const segs = [];
  for (const t of HB.tiles.values()) for (const w of t.w) {
    const ow = w.t.oneway === "yes" ? 1 : w.t.oneway === "-1" ? -1 : 0;
    for (let i = 0; i + 1 < w.n.length; i++) { const a = w.n[i], b = w.n[i + 1]; if (ow >= 0) kenar(a, b, w); if (ow <= 0) kenar(b, a, w);
      const pa = P.get(a), pb = P.get(b); if (pa && pb && Math.abs(pa[0] - dest[0]) < 0.004 && Math.abs(pa[1] - dest[1]) < 0.005) segs.push([a, b, pa, pb, ow, w]); }
  }
  // hedefi en yakın yola oturt (150 m içinde)
  const kx = Math.cos(dest[0] * D2R); let H = null;
  for (const [a, b, pa, pb, ow, w] of segs) {
    const ax = (pa[1] - dest[1]) * kx * 111320, ay = (pa[0] - dest[0]) * 110540, bx = (pb[1] - dest[1]) * kx * 111320, by = (pb[0] - dest[0]) * 110540;
    const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1, u = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L2)), d = Math.hypot(ax + u * vx, ay + u * vy);
    if (d < 150 && (!H || d < H.d)) H = { d, a, b, u, L: Math.sqrt(L2), ow, ad: w.t.name || "", p: [pa[0] + (pb[0] - pa[0]) * u, pa[1] + (pb[1] - pa[1]) * u] };
  }
  if (!H || dist(E[1], E[0], H.p[0], H.p[1]) < 25) return;
  // hedeften geriye en kısa yollar (3 km'ye kadar)
  const cost = new Map(), nxt = new Map(), Q = [];
  const koy = (n, c, to) => { if (cost.has(n) && cost.get(n) <= c) return; cost.set(n, c); nxt.set(n, to); Q.push([c, n]); };
  if (H.ow >= 0) koy(H.a, H.L * H.u, "H"); if (H.ow <= 0) koy(H.b, H.L * (1 - H.u), "H");
  const bitti = new Set();
  while (Q.length) { let bi = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[bi][0]) bi = i; const [c, n] = Q.splice(bi, 1)[0];
    if (bitti.has(n) || c > 3000) continue; bitti.add(n); for (const [a, L] of geri.get(n) || []) koy(a, c + L, n); }
  // rotadan ayrılma noktası: rotanın son 2 km'sinde, rota üstünde (10 m) duran ve rotanın yönünde yol devam eden bir nokta
  const cum = [0]; for (let i = 1; i < C.length; i++) cum.push(cum[i - 1] + dist(C[i - 1][1], C[i - 1][0], C[i][1], C[i][0]));
  const top = cum[cum.length - 1]; let best = null;
  for (const n of bitti) {
    const pn = P.get(n); if (!pn) continue; const k = Math.cos(pn[0] * D2R);
    for (let i = C.length - 2; i >= 0 && cum[i + 1] > top - 2000; i--) {
      const a = C[i], b = C[i + 1], ax = (a[0] - pn[1]) * k * 111320, ay = (a[1] - pn[0]) * 110540, bx = (b[0] - pn[1]) * k * 111320, by = (b[1] - pn[0]) * 110540;
      const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1, u = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L2));
      if (Math.hypot(ax + u * vx, ay + u * vy) > 10) continue;
      const rh = brg(a[1], a[0], b[1], b[0]), yolda = (geri.get(n) || []).concat((ileri.get(n) || []).map(x => [x])).some(([o]) => { const po = P.get(o); return po && Math.abs(adiff(rh, brg(po[0], po[1], pn[0], pn[1]))) < 30 || po && Math.abs(adiff(rh, brg(pn[0], pn[1], po[0], po[1]))) < 30; });
      if (!yolda) continue;
      const sc = cum[i] + u * Math.sqrt(L2), tc = sc + cost.get(n) * 1.3; // OSRM'nin yolu (dönüş yasakları bilinir) tercih edilir
      if (!best || tc < best.tc - 1) best = { n, sc, tc, i, cut: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u] };
      break;
    }
  }
  if (!best) return;
  // yeni çizgi: rota ayrılma noktasına kadar + harita yolu + hedef
  const yol = [best.n]; while (nxt.get(yol[yol.length - 1]) !== "H" && yol.length < 2000) yol.push(nxt.get(yol[yol.length - 1]));
  const ek = yol.map(n => [P.get(n)[1], P.get(n)[0]]).concat([[H.p[1], H.p[0]]]);
  const NC = C.slice(0, best.i + 1).concat([best.cut], ek);
  // adımlar: ayrılma noktasına kadarki OSRM adımları, sonra dönüşler (kavşakta 35°'den fazla) ve varış
  const ST = rt.legs[0].steps.length && rt.legs.length === 1 ? rt.legs[0].steps : [].concat(...rt.legs.map(l => l.steps));
  const yeni = []; let acc = 0;
  for (const st of ST) { if (st.maneuver.type === "arrive" || acc >= best.sc - 1) break; yeni.push(Object.assign({}, st, { distance: Math.min(st.distance, best.sc - acc) })); acc += st.distance; }
  if (yeni.length) { let a2 = 0; for (const st of yeni.slice(0, -1)) a2 += st.distance; yeni[yeni.length - 1].distance = Math.max(0, best.sc - a2); }
  const pts = [[best.cut[1], best.cut[0]]].concat(yol.map(n => P.get(n)), [H.p]);
  const yonAd = df => { const a = Math.abs(df); return a < 20 ? "straight" : a < 50 ? (df > 0 ? "slight right" : "slight left") : a < 140 ? (df > 0 ? "right" : "left") : (df > 0 ? "sharp right" : "sharp left"); };
  const geli = C[best.i], once = brg(geli[1], geli[0], best.cut[1], best.cut[0]) ;
  let onceH = dist(geli[1], geli[0], best.cut[1], best.cut[0]) > 3 ? once : (best.i > 0 ? brg(C[best.i - 1][1], C[best.i - 1][0], geli[1], geli[0]) : once);
  // kavşak: en az 3 komşu nokta (tek yönlü yollar dahil)
  const kavsak = n => new Set((ileri.get(n) || []).concat((geri.get(n) || []).map(x => x[0]))).size >= 3;
  let L = 0, son = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1], d = dist(p[0], p[1], q[0], q[1]); if (d < 1) continue;
    const h = brg(p[0], p[1], q[0], q[1]), df = adiff(onceH, h), nm = i === 0 ? "" : i - 1 < yol.length - 1 ? ad.get(yol[i - 1] + ">" + yol[i]) || "" : H.ad;
    if (!son || (Math.abs(df) > 35 && (i === 0 || kavsak(yol[i - 1])))) {
      son = { distance: 0, duration: 0, name: nm || H.ad, maneuver: { type: "turn", modifier: yonAd(df), location: p.slice().reverse() }, intersections: [] }; yeni.push(son);
    }
    son.distance += d; L += d; onceH = h;
  }
  yeni.push({ distance: 0, duration: 0, name: H.ad, maneuver: { type: "arrive", location: [H.p[1], H.p[0]] }, intersections: [] });
  const oran = top ? best.sc / top : 1;
  rt.duration = rt.duration * oran + L / 4; rt.distance = best.sc + L;
  rt.geometry = { type: "LineString", coordinates: NC }; rt.legs = [{ steps: yeni }];
  rt._son = { ayril: Math.round(best.sc), ek: Math.round(L) };
}
function buildNav(rt, dest) {
  const coords = rt.geometry.coordinates.map(c => [c[1], c[0]]);
  const cum = [0]; for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + dist(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]));
  const total = cum[cum.length - 1] || 1, k = total / (rt.distance || total);
  const steps = []; let acc = 0;
  for (const leg of rt.legs) for (const st of leg.steps) {
    const mv = st.maneuver || {};
    steps.push({ s: acc * k, type: mv.type, mod: mv.modifier, exit: mv.exit, name: st.name || "", ref: st.ref || "", dst: st.destinations || "", exits: st.exits || "", ix: (st.intersections || [])[0], ixs: st.intersections || [] });
    acc += st.distance;
  }
  if (steps.length) steps[steps.length - 1].s = total;
  nav = { dest, coords, cum, total, dur: rt.duration, steps, idx: 0, s: 0, off: 0, offN: 0, lastReq: Date.now(), start: (nav && nav.start) || Date.now(), near: new Map() };
  lyRoute.clearLayers();
  const lnPass = L.polyline([], { color: "#8a96a3", weight: 7, opacity: .85, interactive: false }).addTo(lyRoute);
  const lnCase = L.polyline(coords, { color: "#0b3d7a", weight: 10, opacity: .55, interactive: false }).addTo(lyRoute);
  const lnAhead = L.polyline(coords, { color: "#3d8bf2", weight: 6, opacity: .95, interactive: false }).addTo(lyRoute);
  L.marker(dest, { icon: pinIcon(flagIc), keyboard: false }).addTo(lyRoute).bindPopup(() => { const el = document.createElement("div"); el.innerHTML = "<b>Hedef</b>"; const b = document.createElement("button"); b.textContent = "Rotayı bitir"; b.onclick = () => { map.closePopup(); endNav(); }; el.appendChild(b); return el; });
  nav.ln = { lnPass, lnCase, lnAhead };
  // Biz düz gidiyorsak (yandan bir yol ayrılıyor ama bizim yolumuz dönmüyor) hiçbir şey söylenmez.
  // Gerçek çatal (iki kol da düz sayılacak kadar yakın) ise "çatalın solundan/sağından" denir.
  for (const st of steps) {
    if (!/^(fork|continue|new name|turn|end of road)$/.test(st.type) || !/slight|^(left|right)$/.test(st.mod || "")) continue;
    const ix = st.ix;
    if (ix && ix.bearings && ix.in != null && ix.out != null) {
      const inH = (ix.bearings[ix.in] + 180) % 360, dev = Math.abs(adiff(inH, ix.bearings[ix.out]));
      const others = ix.bearings.map((b, i) => ({ b, i })).filter(o => o.i !== ix.in && o.i !== ix.out && (!ix.entry || ix.entry[o.i])).map(o => Math.abs(adiff(inH, o.b)));
      const closeOther = others.some(d => d < 35);
      // OSRM bazen dönüşü kavşağın ilk noktasına koyar (çift yönlü yollarda asıl dönüş bir sonraki noktada):
      // bu yüzden rotanın kendi çizgisine de bakılır, gerçekten dönüyorsa düz sayılmaz
      const g = Math.abs(geoTurn(st.s));
      if (dev < 20 && !closeOther && g < 30) { st.type = "continue"; st.mod = "straight"; }
      else if (dev < 35 && closeOther && st.type !== "end of road" && g < 45) st.type = "fork";
    } else if (/slight/.test(st.mod || "") && st.type !== "turn" && Math.abs(routeTurn(st.s)) < 12) { st.type = "continue"; st.mod = "straight"; }
  }
  // Şerit önerisi: rotadaki kavşaklarda hangi şeritlerden gidilebileceği (yol verisinde şerit bilgisi varsa)
  nav.lanes = [];
  steps.forEach((st, i) => {
    const e = steps[i + 1] ? steps[i + 1].s : total;
    for (const ix of st.ixs) {
      if (!ix.lanes || ix.lanes.length < 2 || !ix.lanes.some(l => !l.valid) || !ix.location) continue;
      const pr = projRoute(ix.location[1], ix.location[0], segAt(Math.max(0, st.s - 30)), segAt(e + 30) + 2);
      if (pr && pr.d < 30) nav.lanes.push({ s: pr.s, l: ix.lanes.map(l => ({ ok: !!l.valid, t: (l.indications || ["none"]).map(laneTok).join(";") })) });
    }
    delete st.ixs;
  });
  nav.lanes.sort((a, b) => a.s - b.s);
  drawTurnArrows();
  $("navRow").hidden = false; $("simRoute").hidden = false; setNavMode(true);
  drawUser(); drawOsm(true);
  if (posView) navUpdate(posView);
}
// Rotanın s noktasındaki dönüş açısı (önceki 35 m ile sonraki 35 m'nin yönleri arasındaki fark)
// manevranın öncesi (30 m) ile 30–60 m sonrası arasındaki yön farkı: kavşak içinde birkaç noktaya yayılan dönüşler için
function geoTurn(s) {
  const a = routePt(Math.max(0, s - 30)), b = routePt(s), c = routePt(Math.min(nav.total, s + 30)), d = routePt(Math.min(nav.total, s + 60));
  if (dist(a.lat, a.lon, b.lat, b.lon) < 5 || dist(c.lat, c.lon, d.lat, d.lon) < 5) return 0;
  return adiff(brg(a.lat, a.lon, b.lat, b.lon), brg(c.lat, c.lon, d.lat, d.lon));
}
function routeTurn(s) {
  const a = routePt(Math.max(0, s - 35)), b = routePt(s), c = routePt(Math.min(nav.total, s + 35));
  if (dist(a.lat, a.lon, b.lat, b.lon) < 5 || dist(b.lat, b.lon, c.lat, c.lon) < 5) return 0;
  return adiff(brg(a.lat, a.lon, b.lat, b.lon), brg(b.lat, b.lon, c.lat, c.lon));
}
// Rotanın s0–s1 arası (çizgi olarak)
function routeSlice(s0, s1) {
  const out = [routePt(s0)].map(p => [p.lat, p.lon]);
  for (let i = segAt(s0) + 1; i < nav.coords.length && nav.cum[i] < s1; i++) out.push(nav.coords[i]);
  const e = routePt(s1); out.push([e.lat, e.lon]);
  return out;
}
/* Dönüş noktalarında rota çizgisinin üstünde beyaz ok (düz devam edilen yerlerde yok).
   Ok, dönüşten ~30 m önce başlar, dönüşten sonra ~25 m (döner kavşakta çıkışa kadar) gider. */
const lyArrows = L.layerGroup();
function drawTurnArrows() {
  lyArrows.clearLayers(); if (!nav) return; nav.arrows = [];
  nav.steps.forEach((st, i) => {
    if (silentStep(st) || st.type === "arrive" || st.type === "depart" || st.mod === "straight") return;
    const nx = nav.steps[i + 1], rb = /roundabout|rotary/.test(st.type) && !/exit/.test(st.type);
    let s1 = st.s + 25; if (rb && nx && nx.s - st.s < 150) s1 = nx.s + 15;
    const s0 = Math.max(0, st.s - 30); s1 = Math.min(nav.total, s1); if (s1 - s0 < 20) return;
    const pts = routeSlice(s0, s1), n = pts.length, a = pts[n - 2], b = pts[n - 1];
    const cs = L.polyline(pts, { color: "#0b3d7a", weight: 11, opacity: .9, lineCap: "butt", interactive: false }).addTo(lyArrows);
    const wh = L.polyline(pts, { color: "#fff", weight: 6, opacity: 1, lineCap: "butt", interactive: false }).addTo(lyArrows);
    const h = brg(a[0], a[1], b[0], b[1]);
    const hd = L.marker(b, { interactive: false, keyboard: false, icon: L.divIcon({ className: "tarrow", iconSize: [26, 26], iconAnchor: [13, 13], html: `<svg viewBox="-13 -13 26 26" style="transform:rotate(${h}deg)"><path d="M0-11 10 5H-10z" fill="#fff" stroke="#0b3d7a" stroke-width="2.2" stroke-linejoin="round"/></svg>` }) }).addTo(lyArrows);
    nav.arrows.push({ s0, s1, cs, wh, hd, cut: s0 });
  });
  arrowsZoom();
}
// uzaktan bakınca kalabalık etmesin: yalnız yakın görünümde
function arrowsZoom() { const on = nav && map.getZoom() >= 15; if (on && !map.hasLayer(lyArrows)) lyArrows.addTo(map); else if (!on && map.hasLayer(lyArrows)) map.removeLayer(lyArrows); }
map.on("zoomend", arrowsZoom);
const navKm = m => m < 1000 ? `${Math.round(m / 10) * 10} metre` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace(".", ",")} kilometre`;
const navMin = s => s < 3600 ? `${Math.max(1, Math.round(s / 60))} dakika` : `${Math.floor(s / 3600)} saat ${Math.round(s % 3600 / 60)} dakika`;
function endNav(silent) {
  if (simRun) stopSim(true);
  $("sigArrow").hidden = true;
  nav = null; lyRoute.clearLayers(); lyArrows.clearLayers(); arrowsZoom(); store.set("dest", null); drawUser(); drawOsm(true);
  $("navRow").hidden = true; $("simRoute").hidden = true; setNavMode(false);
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
function splitRoute(sv) {
  if (sv == null) { if (disp && disp.s != null && Math.abs(disp.s - nav.s) < 120) return; sv = nav.s; } // ok kayarken ayrımı kare döngüsü çizer
  const c = nav.coords, i = segAt(sv), a = c[i], b = c[i + 1] || a, L0 = (nav.cum[i + 1] ?? nav.cum[i]) - nav.cum[i] || 1, t = Math.max(0, Math.min(1, (sv - nav.cum[i]) / L0));
  const m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const pass = c.slice(0, i + 1); pass.push(m); const ahead = [m].concat(c.slice(i + 1));
  nav.ln.lnPass.setLatLngs(pass); nav.ln.lnCase.setLatLngs(ahead); nav.ln.lnAhead.setLatLngs(ahead);
  // dönüş oklarının geçilen kısmı silinir (gri çizginin üstünde beyaz kalmasın)
  for (const ar of nav.arrows || []) {
    if (sv <= ar.cut + 2 || ar.gone) continue;
    if (sv >= ar.s1 - 3) { ar.gone = true; lyArrows.removeLayer(ar.cs); lyArrows.removeLayer(ar.wh); lyArrows.removeLayer(ar.hd); continue; }
    ar.cut = sv; const pts = routeSlice(sv, ar.s1); ar.cs.setLatLngs(pts); ar.wh.setLatLngs(pts);
  }
}
// Nokta rotaya 30 m'den yakın mı (sonuç önbellekte)
// Nokta rotanın tam üstünde mi ve (yönü varsa) bizim gidiş yönümüze mi bakıyor?
// OSM noktaları yolun çizgisi üzerinde durur: 8 m. Elle eklenenler için 20 m pay.
const ROUTE_TOL_OSM = 8, ROUTE_TOL_USER = 20;
function onRoute(lat, lon, dir, tol) {
  if (!nav) return true; tol = tol || ROUTE_TOL_USER;
  const k = lat.toFixed(5) + "," + lon.toFixed(5) + "," + (dir ?? "") + "," + tol;
  let v = nav.near.get(k);
  if (v == null) { const p = projRoute(lat, lon, 0, nav.coords.length); v = !!p && p.d <= tol && (dir == null || Math.abs(adiff(p.bb, dir)) <= 65); nav.near.set(k, v); }
  return v;
}
/* Haritamızın ışık, yaya geçidi, kasis gibi uyarıları bir yolun noktasına bağlıdır: rotada sayılması için
   bağlı olduğu yol, rotanın orada üzerinden gittiği yol olmalı. Kesişen yolun ya da karşı şeridin ışığı 20 m yakında diye alınmaz.
   Radar ve kameralarda eski (geniş) kural sürer. p: projRoute sonucu. */
function kendiYolumda(a, p) {
  const src = a.src, ty = T[a.t]; if (!src || src.d == null || !ty || ty.cam || a.t === "yon") return true;
  const k = "y" + src.id + ":" + Math.round(p.s); let v = nav.near.get(k); if (v != null) return v;
  const W = nodeWays.get(src.d); if (!W) return p.d <= ROUTE_TOL_OSM; // yolu henüz yüklenmedi: sonra yeniden bakılır
  let uy = false; // noktadan geçen bir yol, rotanın buradaki yönüne uyuyor mu
  for (const wi of W) { const w = ways[wi]; w.n.forEach((id, i) => { if (id !== src.d) return; for (const j of [i - 1, i]) { const q = w.g[j], r = w.g[j + 1]; if (!q || !r) continue; const f = Math.abs(adiff(p.bb, brg(q[0], q[1], r[0], r[1]))); if (Math.min(f, 180 - f) <= 40) uy = true; } }); }
  if (!uy) v = false;
  else if (p.d <= 4) v = true;
  else { const q = routePt(p.s), w = wayAt(q.lat, q.lon, p.bb, 12); v = w ? W.some(wi => ways[wi].id === w.id) : p.d <= ROUTE_TOL_OSM; }
  nav.near.set(k, v); return v;
}
const rotadaki = a => onRoute(a.lat, a.lon, a.dir, ROUTE_TOL_USER) && (!a.src || a.src.d == null || kendiYolumda(a, projRoute(a.lat, a.lon, 0, nav.coords.length)));
function segAt(s) { let lo = 0, hi = nav.cum.length - 1; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (nav.cum[m] <= s) lo = m; else hi = m; } return lo; }
function navUpdate(f) {
  if (!nav) return;
  // yalnız bulunduğun yerin biraz gerisi ile 400 m ilerisi aranır: rota kendine yakın geçse bile ileri sıçramaz
  let p = projRoute(f.lat, f.lon, segAt(Math.max(0, nav.s - 60)), segAt(nav.s + 400) + 2);
  if (!p) return;
  nav.off = p.d;
  if (p.d > 45 && (f.acc || 0) < 60) nav.offN++; else { nav.offN = 0; if (p.s >= nav.s - 30) { nav.s = p.s; nav.idx = p.i; splitRoute(); } }
  if (nav.offN >= 3 && !navBusy && Date.now() - nav.lastReq > 12000) {  routeTo(nav.dest, { quiet: true }); return; }
  const rem = Math.max(0, nav.total - nav.s);
  if (rem < 30 && nav.offN === 0) { const t0 = nav.start; speak(["arrived"], "Varış noktasına ulaştınız."); if (!simRun) savePark(f, true); endNav(true); showArrive(t0); return; }
  // sıradaki manevra
  let ni = nav.steps.findIndex(st => st.s > nav.s + 3 && !silentStep(st));
  const st = ni >= 0 ? nav.steps[ni] : null;
  if (st && nav.offN === 0 && f.spd > 1) {
    const d = st.s - nav.s, far = Math.max(300, f.spd * 16), near = Math.max(70, f.spd * 5);
    const nx = nav.steps.slice(ni + 1).find(x => !silentStep(x));
    const road = st.name || st.ref;
    const arr = st.type === "arrive";
    if (d <= far && d > near * 1.6 && !spoken.has("nav:f" + ni)) { spoken.set("nav:f" + ni, Date.now()); speak([distKey("s", d), arr ? "arrsoon" : stepKey(st)], `${navKm(Math.round(d / 50) * 50)} sonra ${arr ? "varış noktanızdasınız" : lcf(sayForm(stepText(st)))}${!arr ? toWhere(st, road) : ""}.`); }
    if (d <= near && !arr && !spoken.has("nav:n" + ni)) { spoken.set("nav:n" + ni, Date.now()); spoken.set("nav:f" + ni, Date.now()); speak([stepKey(st), ...(nx && nx.type !== "arrive" && nx.s - st.s < 120 ? ["then", stepKey(nx)] : [])], sayForm(stepText(st)) + toWhere(st, "") + (nx && nx.type !== "arrive" && nx.s - st.s < 120 ? `, ardından ${lcf(sayForm(stepText(nx)))}` : "") + "."); }
  }
  nav.next = st;
  sigUpdate(st, f);
  const left = nav.dur * rem / nav.total, eta = new Date(Date.now() + left * 1000);
  const hm = eta.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }), mins = Math.max(1, Math.round(left / 60));
  nav.eta = $("navTxt").textContent = `${fmtD(rem)} · ${navMin(left).replace(" dakika", " dk").replace(" saat ", " sa ")} · varış ${hm}`;
  // alt çubuk: kalan süre büyük, altında kalan yol ve varış saati, üstünde ilerleme çubuğu
  $("navMin").textContent = mins < 60 ? mins + " dk" : Math.floor(mins / 60) + " sa " + String(mins % 60).padStart(2, "0") + " dk";
  $("navSub").textContent = `${fmtD(rem)} · ${hm}`;
  $("navProg").style.width = Math.min(100, Math.max(0, nav.s / nav.total * 100)).toFixed(1) + "%";
}
// Sarı sinyal oku: dönüşe 150 m kala, dönüş yönündeki kenarda yanıp söner; dönüş geçilince söner
function sigUpdate(st, f) {
  const el = $("sigArrow");
  let side = null;
  if (st && nav && nav.offN === 0 && st.type !== "arrive" && !/roundabout|rotary/.test(st.type)) {
    const d = st.s - nav.s, m = st.mod || "";
    if (d <= 150 && d > 0) side = /left|uturn/.test(m) ? "l" : /right/.test(m) ? "r" : null;
  }
  el.hidden = !side; if (side) el.classList.toggle("r", side === "r");
}
/* ---------- hangi şeritten gidilecek ----------
   1) Yol verisinde şerit okları varsa (OSRM) onlar. 2) Yoksa yolun şerit sayısı (editörde "Şerit sayısı") ile dönüşün yönü:
   sağa dönüş/çıkış en sağdan, sola ve U dönüşü en soldan; çatalda gidilecek kolun şerit sayısı kadar.
   Şerit sayısı bilinmiyorsa hiçbir şey gösterilmez (uydurulmaz). */
const hizliYol = R => !!R && (/^(motorway|trunk)/.test(R.hw || "") || R.lim >= 90);
const donusMenzil = R => hizliYol(R) ? 1000 : 500; // tabela ve şeritler dönüşe bu kadar kala çıkar
function yonSerit(s, geri) { // rotanın s noktasında gidiş yönündeki şerit sayısı; yazmıyorsa aynı yolun yakın parçasına bakılır
  let ad = null;
  for (let x = 0; x <= geri; x += 40) {
    if (s - x < 0) break;
    const p = routePt(s - x), w = wayAt(p.lat, p.lon, p.hdg, 12); if (!w) continue;
    const t = w.t, k = (t.ref || "") + "|" + (t.name || "") + "|" + t.highway; if (ad == null) ad = k; else if (k !== ad) break;
    const n = +t.lanes || 0; if (!n) continue;
    return t.oneway === "yes" || t.oneway === "-1" || t.junction === "roundabout" ? n : Math.floor(n / 2);
  }
  return 0;
}
function seritTahmin(st) {
  if (st._sr) return st._sr;
  const m = st.mod || "", rb = /^(roundabout|rotary)/.test(st.type); let yon = /left|uturn/.test(m) ? -1 : /right/.test(m) ? 1 : 0, ok = m || "straight";
  if (rb) {
    const nx = nav.steps[nav.steps.indexOf(st) + 1], cik = nx && /exit/.test(nx.type) ? nx.s : st.s + 40;
    const a = routePt(Math.max(0, st.s - 30)), b = routePt(Math.max(0, st.s - 5)), c = routePt(Math.min(nav.total, cik + 10)), d = routePt(Math.min(nav.total, cik + 40));
    const df = adiff(brg(a.lat, a.lon, b.lat, b.lon), brg(c.lat, c.lon, d.lat, d.lon));
    yon = Math.abs(df) > 150 ? -1 : df > 35 ? 1 : df < -35 ? -1 : 0; ok = Math.abs(df) > 150 ? "uturn" : yon > 0 ? "right" : yon < 0 ? "left" : "straight";
  } else if (!yon) return null;
  const n = Math.min(8, yonSerit(st.s - 25, 400)); if (n < 2) return null;
  let k = 1;
  if (rb && !yon) k = n > 2 ? n - 1 : n; // göbekte düz: en sol şerit dönüş içindir
  else if (/fork|ramp/.test(st.type)) k = Math.max(1, Math.min(n - 1, yonSerit(Math.min(nav.total, st.s + 45), 0) || 1));
  const L = []; for (let i = 0; i < n; i++) { const iyi = yon < 0 ? i < k : i >= n - k; L.push({ ok: iyi, t: iyi ? laneTok(ok) : "through" }); }
  return st._sr = L;
}
function seritSatir(st, d, R) {
  if (!set.lanes || nav.offN) return "";
  const mz = donusMenzil(R), g = nav.lanes && nav.lanes.find(x => x.s - nav.s > -5 && x.s - nav.s < mz);
  const L = g ? g.l.slice(0, 8) : d <= mz && st.type !== "arrive" ? seritTahmin(st) : null; if (!L) return "";
  return `<div class="man-ln" role="img" aria-label="${L.length} şerit; soldan ${L.map((l, i) => l.ok ? i + 1 : 0).filter(Boolean).join(", ")}. şerit uygun">${L.map(l => `<div class="ln ${l.ok ? "ok" : "no"}">${arrow(l.t)}</div>`).join("")}</div>`;
}
function navCard(R) {
  if (!nav) return "";
  if (nav.offN > 0 && nav.off > 45) return `<div class="card man"><div class="man-ic">${IC.kaza}</div><div><div class="man-d">Rota dışı</div><div class="man-t">${navBusy ? "Yeni rota hesaplanıyor…" : "Rotaya dönülüyor…"}</div></div></div>`;
  const st = nav.next; if (!st) return "";
  const d = st.s - nav.s, road = st.type === "arrive" ? "" : (st.ref && st.name ? st.ref + " · " + st.name : st.name || st.ref);
  return `<div class="card man"><div class="man-ic">${stepIcon(st)}</div><div><div class="man-d">${fmtW(d)}</div><div class="man-t">${esc(st.type === "arrive" ? "Hedefe varış" : stepText(st))}${road ? `<small>${esc(road)}</small>` : ""}</div>${(() => { if (st.type === "arrive" || !(st._yk = st._yk || d <= donusMenzil(R))) return ""; const u = userSignFor(st); return u ? `<div class="tsign usr">${signSvg(u.sign)}</div>` : dstSign(st); })()}</div>${seritSatir(st, d, R)}</div>`;
}
// Varınca üstte "Varış yerine ulaştınız" kartı; Tamam'a basılmazsa 15 sn sonra kendiliğinden kapanır
let arriveT = null;
function showArrive(t0) {
  const now = new Date(), mins = Math.max(1, Math.round((now - t0) / 60000));
  $("arrSub").textContent = `Varış ${now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} · yolculuk ${mins < 60 ? mins + " dk" : Math.floor(mins / 60) + " sa " + (mins % 60) + " dk"}`;
  const q = posView || pos, d = hedefYer && q ? dist(q.lat, q.lon, hedefYer.lat, hedefYer.lon) : 0;
  $("arrH").textContent = hedefYer ? "Otoparka ulaştınız" : "Varış yerine ulaştınız";
  $("arrYer").hidden = !(hedefYer && d >= 15); if (hedefYer) $("arrYer").textContent = `${hedefYer.ad}: buradan ${fmtD(d)} ileride`;
  $("arrive").hidden = false; clearTimeout(arriveT); arriveT = setTimeout(hideArrive, 15000);
}
function hideArrive() { clearTimeout(arriveT); $("arrive").hidden = true; }
$("arrOk").onclick = hideArrive;
// OSM'de yön levhası bilgisi (destination) varsa dönüş kartında levha gibi gösterilir. "D 200, O-4: Ankara, Konya" biçiminde gelir.
// Türkiye yön levhası gibi: beyaz levha üstünde renkli pano (otoyol yeşil, devlet yolu mavi, şehir içi beyaz), altında ok.
// Yer adında havalimanı/hastane geçerse yanına simgesi.
const MOD2A = { left: "l", "sharp left": "l", "slight left": "ul", right: "r", "sharp right": "r", "slight right": "ur", straight: "u", uturn: "l" };
const SYM = [
  [/havaliman|havaalan|airport/i, '<svg viewBox="0 0 24 24" class="sym"><path d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z" fill="currentColor"/></svg>'],
  [/hastane/i, '<svg viewBox="0 0 24 24" class="sym"><rect x="2" y="2" width="20" height="20" rx="3" fill="#1d5bb8" stroke="#fff" stroke-width="1.5"/><path d="M8 6v12M16 6v12M8 12h8" stroke="#fff" stroke-width="2.6"/></svg>']
];
// Pano rengi: bu dönüşten sonra rota otoyola çıkıyorsa yeşil, değilse mavi (şehirlerarası).
// Yol numarası OSM'de levha bilgisine yazılmamış olabilir; o yüzden rotanın ilerisine ve yol verisine de bakılır.
const OTO = /\bO-?\s?\d|otoyol/i;
function hwNear(lat, lon) {
  const gx = Math.floor(lon / CELL), gy = Math.floor(lat / CELL), k = Math.cos(lat * D2R); let best = null, bd = 20;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const c = grid.get((gx + dx) + ":" + (gy + dy)); if (!c) continue;
    for (let i = 0; i < c.length; i += 2) {
      const w = ways[c[i]], a = w.g[c[i + 1]], b = w.g[c[i + 1] + 1];
      const ax = (a[1] - lon) * k * 111320, ay = (a[0] - lat) * 110540, bx = (b[1] - lon) * k * 111320, by = (b[0] - lat) * 110540;
      const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / (vx * vx + vy * vy || 1)));
      const d = Math.hypot(ax + t * vx, ay + t * vy); if (d < bd) { bd = d; best = w.t.highway; }
    }
  }
  return best;
}
function signCol(st, all) {
  if (st._col) return st._col;
  let col = OTO.test(all) ? "g" : null;
  if (!col && nav) {
    const i = nav.steps.indexOf(st);
    for (const x of nav.steps.slice(i + 1)) { if (x.s - st.s > 12000) break; if (OTO.test(x.ref + " " + x.name + " " + x.dst)) { col = "g"; break; } }
    if (!col && ways.length) for (let s = st.s; s < st.s + 3000 && s < nav.total; s += 150) {
      const j = segAt(s), c = nav.coords[j]; if (!c) break;
      if (/^motorway/.test(hwNear(c[0], c[1]) || "")) { col = "g"; break; }
    }
  }
  col = col || "b"; if (col === "g" || ways.length) st._col = col;
  return col;
}
function dstSign(st) {
  if (!st.dst && !st.exits) return "";
  const m = String(st.dst).match(/^([^:]*):\s*(.*)$/), refs = m ? m[1] : "", names = (m ? m[2] : st.dst).split(/\s*[,;]\s*/).filter(Boolean).slice(0, 3);
  const all = refs + " " + st.ref;
  const col = signCol(st, all);
  const a = MOD2A[st.mod] || (st.type === "off ramp" || st.type === "fork" ? (/left/.test(st.mod || "") ? "ul" : "ur") : "u");
  let h = `<div class="tsign"><div class="tpano ${col}">`;
  const tags = (st.exits ? `<i>Çıkış ${esc(String(st.exits).split(";")[0])}</i>` : "") + refs.split(/\s*[,;]\s*/).filter(Boolean).slice(0, 2).map(r => `<em>${esc(r)}</em>`).join("");
  if (tags) h += `<div class="trefs">${tags}</div>`;
  for (const n of names) { const sy = SYM.find(x => x[0].test(n)); h += `<div class="trow"><span>${esc(n)}</span>${sy ? sy[1] : ""}</div>`; }
  h += `</div><svg class="tarr" viewBox="-14 -14 28 28">${sgArrow(a, 0, 0, 24, "#111")}</svg></div>`;
  return h;
}
// Rotadaki dönüşten önce kendi eklediğin yön tabelası varsa, OSM'nin yazısı yerine o gösterilir
function userSignFor(st) {
  // yön tabelası dönüş kartında: kendi noktaların + Caradar haritasındaki tabelalar;
  // dönüşten 700 m önce ile dönüşün 80 m sonrası arası (önceki dönüşün öncesine taşmaz)
  const al = HB.on ? HB.al : [], key = points.length + ":" + al.length + ":" + st.s;
  if (st._uk === key) return st._us;
  st._uk = key; st._us = null;
  const pv = nav.steps.filter(x => x.s < st.s - 5 && !silentStep(x)).pop();
  const lo = Math.max(st.s - 700, pv ? pv.s - 20 : -1e9), hi = st.s + 80;
  const i0 = Math.max(0, segAt(lo) - 1), i1 = segAt(hi) + 2; let best = null;
  for (const p of points.concat(al)) {
    if (p.t !== "yon" || !p.sign || !p.sign.r || !p.sign.r.some(r => r && r.t)) continue;
    if (p.hl && !onRoute(p.hl[0], p.hl[1], null, 25)) continue;
    const pr = projRoute(p.lat, p.lon, i0, i1); if (!pr || pr.d > 35) continue;
    if (p.dir != null && Math.abs(adiff(pr.bb, p.dir)) > 90) continue;
    if (pr.s > hi || pr.s < lo) continue;
    if (!best || pr.s > best.s) best = { p, s: pr.s };
  }
  st._us = best ? best.p : null;
  return st._us;
}
// Navigasyonda alttaki çubuk gizlenir; sağ altta yalnız "Uyarı ekle" ve "Rotayı bitir" kalır
function setNavMode(on) { document.body.classList.toggle("navmode", on); $("navFab").hidden = !on; if (!on) setAddPop(false); }
$("fabAdd").onclick = () => setAddPop($("addPop").hidden);
$("fabEnd").onclick = () => endNav();
$("fabCenter").onclick = () => setFollow(true);
// Rotadayken uyarılar rota üzerinden ölçülür: rotaya 25 m'den yakın ve önümüzde olanlar
function routeAhead(f) {
  const list = [], s0 = nav.s, i0 = nav.idx;
  for (const c of candidates()) {
    const ty = T[c.t], rg = ty.range + (groupKind(c) ? GROUP_EXT : 0); if (Math.abs(c.lat - f.lat) > 0.02 || Math.abs(c.lon - f.lon) > 0.025) continue;
    if (dist(f.lat, f.lon, c.lat, c.lon) > rg + 50) continue;
    const p = projRoute(c.lat, c.lon, i0, segAt(s0 + rg) + 2);
    if (!p || p.d > (c.p || c.hb ? ROUTE_TOL_USER : ROUTE_TOL_OSM)) continue;
    if (c.hb && !kendiYolumda(c, p)) continue;
    const d = p.s - s0; if (d < -5 || d > rg) continue;
    if (c.dir != null && Math.abs(adiff(p.bb, c.dir)) > 65) continue;
    list.push({ c, d: Math.max(0, d), ty });
  }
  return groupItems(list.sort((a, b) => a.d - b.d));
}
function openAct(ll) {
  actLL = ll; $("actGo").textContent = nav ? "Yeni hedef: buraya git" : "Buraya git";
  $("actSim").textContent = simFrom ? "Buraya test sürüşü yap (seçtiğin başlangıçtan)" : "Buraya test sürüşü yap (evden dene)";
  $("sAct").hidden = false;
}
// Test sürüşünün başlangıcı: haritada seçilen nokta (seçilmezse bulunduğun yer)
let simFrom = null, simFromMk = null;
function setSimFrom(ll) {
  simFrom = ll; if (simFromMk) { map.removeLayer(simFromMk); simFromMk = null; }
  if (ll) simFromMk = L.marker([ll.lat, ll.lon], { icon: L.divIcon({ className: "", html: '<div style="font-size:28px;line-height:1;transform:translate(-4px,-26px)">🚩</div>', iconSize: [0, 0] }), keyboard: false, interactive: false }).addTo(map);
}
$("actFrom").onclick = () => {
  $("sAct").hidden = true; setSimFrom({ lat: actLL.lat, lon: actLL.lng });
  toast("Başlangıç seçildi. Şimdi hedefe uzun bas → “Buraya test sürüşü yap”.", "Vazgeç", () => setSimFrom(null));
};
let actLL = null;
$("actGo").onclick = () => { $("sAct").hidden = true; routeTo([actLL.lat, actLL.lng]); };
// Evden deneme: buraya rota al ve sanal araç rotayı baştan sona sürsün (uyarılar, sesler, dönüşler gerçek gibi)
$("actSim").onclick = async () => {
  $("sAct").hidden = true; const dest = [actLL.lat, actLL.lng];
  if (simRun) stopSim(true);
  const from = simFrom;
  if (!from && !(posView || pos)) { const c = map.getCenter(); onFix({ lat: c.lat, lon: c.lng, acc: 5, spd: 0, ts: Date.now() }); }
  await routeTo(dest, from ? { from } : {});
  if (nav) { setSimFrom(null); startSim(nav.coords.slice(0)); toast(`Test sürüşü başladı (${set.simV} km/s). Bitirmek için “Rotayı bitir”.`); }
};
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
    if (dr && c.accuracy > 40) return; // tünelde gelen bozuk konumlar yok sayılır, tahmin sürer
    lastReal = Date.now(); dr = null;
    const fx = { lat: c.latitude, lon: c.longitude, spd: c.speed != null && !isNaN(c.speed) ? c.speed : null, hdg: c.heading != null && !isNaN(c.heading) && (c.speed || 0) > 1 ? c.heading : null, acc: c.accuracy, ts: p.timestamp || Date.now() };
    onFix(fx); lastRealFix = fx;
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
// iPhone'da (özellikle ana ekran uygulamasında, iOS 18.4 öncesi) wake lock kabul edilip çalışmayabiliyor.
// Yedek: sessiz, görünmez, döngüde oynayan çok küçük bir video ekranı açık tutar.
let awakeVid = null;
function awakeVideo() {
  try {
    if (!awakeVid) {
      awakeVid = document.createElement("video");
      Object.assign(awakeVid, { muted: true, loop: true, playsInline: true, src: "nosleep.mp4" });
      awakeVid.setAttribute("muted", ""); awakeVid.setAttribute("playsinline", ""); awakeVid.setAttribute("aria-hidden", "true");
      Object.assign(awakeVid.style, { position: "fixed", left: "0", top: "0", width: "2px", height: "2px", opacity: "0.01", pointerEvents: "none", zIndex: "-1" });
      document.body.appendChild(awakeVid);
    }
    if (awakeVid.paused) awakeVid.play().catch(() => { });
  } catch (e) { }
}
setInterval(() => { if (!document.hidden && awakeVid) { awakeVideo(); keepAwake(); } }, 15000);
async function keepAwake() { try { if ("wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } } catch (e) { } }
document.addEventListener("visibilitychange", () => { if (!document.hidden && watchId != null) { keepAwake(); if (awakeVid) awakeVideo(); } });

/* ---------- test sürüşü ---------- */
let simDraw = null;
function beginSimDraw() {
  simDraw = []; lySim.clearLayers(); setFollow(false); applyTilt(false);
  $("pickTxt").textContent = "Haritaya dokunarak test yolunu çiz (en az 2 nokta), sonra Başlat.";
  $("pickOk").textContent = "Başlat"; $("pickbar").hidden = false; $("hud").hidden = true; $("dock").hidden = true;
}
function cancelSimDraw() { simDraw = null; lySim.clearLayers(); $("pickOk").textContent = "Burası"; endPick(); }
map.on("click", e => {
  if (!$("addPop").hidden) { setAddPop(false); return; }
  if (!$("favPop").hidden) { setFavPop(false); return; }
  if (!$("searchPop").hidden) { setAraPop(false); return; }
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
  if (!silent && watchId == null) toast("Konum izni yok; gerçek sürüş için telefonun ayarlarından konum iznini aç.");
}

/* ---------- liste, yedek ---------- */
function openList() {
  const ref = pos ? [pos.lat, pos.lon] : [map.getCenter().lat, map.getCenter().lng];
  const arr = points.filter(p => T[p.t]).map(p => ({ p, d: dist(ref[0], ref[1], p.lat, p.lon) })).sort((a, b) => a.d - b.d);
  $("listSum").textContent = arr.length ? `${arr.length} uyarı · ${pos ? "konumuna" : "harita merkezine"} yakından uzağa` : "";
  $("list").innerHTML = arr.length ? arr.map(({ p, d }) => `<div class="it" data-id="${esc(p.id)}">${icOf(p)}<div><b>${esc(ptLabel(p))}</b><small>${esc([fmtD(d), p.note, p.dir != null ? "tek yön" : "", p.at].filter(Boolean).join(" · "))}</small></div><button data-a="go" aria-label="Haritada göster"><svg class="i" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></button><button data-a="del" aria-label="Sil"><svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button></div>`).join("")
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
const backup = () => JSON.stringify({ app: "caradar", v: 2, saved: new Date().toISOString(), points, types: ctypes, typeOv, places }, null, 1);
$("exCopy").onclick = async () => { try { await navigator.clipboard.writeText(backup()); toast("Yedek panoya kopyalandı."); } catch (e) { $("imTxt").value = backup(); $("imTxt").select(); toast("Kopyalanamadı; metni kutudan elle kopyala."); } };
$("exFile").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([backup()], { type: "application/json" })); a.download = `caradar-${new Date().toLocaleDateString("tr-TR").replace(/\./g, "-")}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
function importText(txt) {
  let j; try { j = JSON.parse(txt); } catch (e) { toast("Bu metin bir Caradar yedeği değil."); return; }
  const arr = Array.isArray(j) ? j : j.points; if (!Array.isArray(arr)) { toast("Yedekte uyarı bulunamadı."); return; }
  if (j && Array.isArray(j.types)) { const ids = new Set(ctypes.map(c => c.id)); for (const c of j.types) if (c && typeof c.id === "string" && typeof c.ad === "string" && !ids.has(c.id)) { if (c.img && !IMG_RE.test(c.img)) delete c.img; ctypes.push(c); } }
  if (j && j.places && typeof j.places === "object") { for (const p of PLACES) { const v = j.places[p.k]; if (!places[p.k] && Array.isArray(v) && isFinite(v[0]) && isFinite(v[1])) places[p.k] = [+v[0], +v[1]]; } savePlaces(); }
  if (j && j.typeOv && typeof j.typeOv === "object") for (const [k, o] of Object.entries(j.typeOv)) if (BT[k] && o && !typeOv[k]) { if (o.img && !IMG_RE.test(o.img)) delete o.img; typeOv[k] = o; }
  saveTypes();
  for (const p of arr) if (p && p.t === "avg") { p.t = "avgA"; if (p.lat2 != null) arr.push({ id: p.id + "b", t: "avgB", lat: p.lat2, lon: p.lon2, at: p.at }); delete p.lat2; delete p.lon2; }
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
  for (const b of $("segVmode").children) b.setAttribute("aria-pressed", b.dataset.v === set.vmode);
  for (const b of $("segVsess").children) b.setAttribute("aria-pressed", b.dataset.v === set.vsess);
  $("sysVoice").hidden = set.vmode === "rec";
  for (const b of $("segRate").children) b.setAttribute("aria-pressed", Math.abs(+b.dataset.v - (set.rate || 1.02)) < 0.01);
  fillVoices();
  $("oOsm").checked = set.osm; $("oSig").checked = set.sig; $("oSigV").checked = set.sigV; $("oSinyal").checked = set.sinyal; $("oBump").checked = set.bump; $("oPoi").checked = set.poi !== false; $("oLimsg").checked = set.limsg; $("oLanes").checked = set.lanes; $("oProv").checked = set.prov;
  if (!$("osmInfo").textContent) $("osmInfo").textContent = osmNodes.length ? `Kayıtlı OSM noktası: ${osmNodes.length}. Yol verisi konum gelince indirilir.` : "Harita verisi konum gelince indirilir.";
  $("sMenu").hidden = false;
}
$("segTheme").onclick = e => { const b = e.target.closest("button"); if (!b) return; set.theme = b.dataset.v; saveSet(); applyTheme(); openMenu(); };
$("segSim").onclick = e => { const b = e.target.closest("button"); if (!b) return; set.simV = +b.dataset.v; saveSet(); if (simRun) { simRun.v = set.simV; renderStatus(); } openMenu(); };
$("segRate").onclick = e => { const b = e.target.closest("button"); if (!b) return; set.rate = +b.dataset.v; saveSet(); openMenu(); say("300 metre ileride radar. Hız sınırı 82.", true); };
$("iVoice").onchange = e => { set.voice = e.target.value; saveSet(); say("Merhaba, sesli uyarılar bu sesle okunacak.", true); };
// Ses denemesi: "Sesli uyarılar açık" der ve durumu yazar (sorun olursa nedenini görmek için)
$("voiceTest2").onclick = () => {
  unlockAudio(); loadVoice().then(() => {
    speak(["soundon"], "Sesli uyarılar açık.", true);
    setTimeout(() => {
      const n = Object.keys(vbuf).length;
      $("voiceDiag").textContent = [set.sound ? "Uyarılar açık" : "Uyarılar KAPALI: alttaki Ses düğmesine basın", "ses: " + (audio ? ({ running: "çalışıyor", suspended: "askıda", interrupted: "kesildi", closed: "kapalı" }[audio.state] || audio.state) : "yok"), `kayıtlar ${n}/${VKEYS.length}`, set.vsess === "solo" ? "sessiz modda da konuşur" : "müzik durmaz (yan tuş sessizdeyse ses yok)"].join(" · ");
    }, 900);
  });
};
$("voiceTest").onclick = () => { unlockAudio(); speak(["s200", "left"], "200 metre sonra sola dönün, İstanbul yönüne.", true); };
$("segVsess").onclick = e => { const b = e.target.closest("button"); if (!b) return; set.vsess = b.dataset.v; saveSet(); openMenu(); unlockAudio(); speak(["soundon"], "Sesli uyarılar açık.", true); };
$("segVmode").onclick = e => { const b = e.target.closest("button"); if (!b) return; set.vmode = b.dataset.v; saveSet(); openMenu(); unlockAudio(); speak(["i300", "radar", "l50"], "300 metre ileride radar. Hız sınırı 50.", true); };
$("segUp").onclick = e => { const b = e.target.closest("button"); if (!b) return; set.up = b.dataset.v; saveSet(); applyUp(); if (follow && posView) followTo(posView); openMenu(); };

$("oProv").onchange = e => { set.prov = e.target.checked; saveSet(); };
$("oSinyal").onchange = e => { set.sinyal = e.target.checked; saveSet(); };
$("oSigV").onchange = e => { set.sigV = e.target.checked; saveSet(); buildTypes(); };
for (const [id, k] of [["oOsm", "osm"], ["oSig", "sig"], ["oBump", "bump"], ["oPoi", "poi"], ["oLanes", "lanes"], ["oLimsg", "limsg"]]) $(id).onchange = e => { set[k] = e.target.checked; saveSet(); lyOsm.clearLayers(); osmMk.clear(); drawOsm(true); };
$("simGo").onclick = () => { $("sMenu").hidden = true; beginSimDraw(); };
$("simStop").onclick = () => { $("sMenu").hidden = true; stopSim(); };
// Ekrandaki harita karolarını önbellekten silip yeniden indir (yeni OSM düzenlemeleri görünsün)
async function refreshTiles() {
  hLayer.redraw();
  try {
    const c = await caches.open("cr-tiles-v1");
    await Promise.all(Object.values(tiles._tiles || {}).map(t => t.el && t.el.src && c.delete(t.el.src)));
  } catch (e) { }
  tiles.redraw();
}
$("osmReload").onclick = () => { refreshTiles(); const c = pos ? [pos.lat, pos.lon] : [map.getCenter().lat, map.getCenter().lng]; loadArea(c[0], c[1], true); $("sMenu").hidden = true; };
$("mClose").onclick = () => { $("sMenu").hidden = true; };
for (const s of document.querySelectorAll(".sheet")) s.addEventListener("click", e => { if (e.target === s) s.hidden = true; });

/* ---------- uyarı türleri ---------- */
function saveTypes() { store.set("types", ctypes); store.set("typeOv", typeOv); buildTypes(); drawUser(); renderQuick(); }
function openTypes() {
  $("typeList").innerHTML = userTypes().map(id => { const t = T[id]; return `<div class="it" data-id="${esc(id)}">${t.ic}<div><b>${esc(t.ad)}</b><small>${esc([fmtD(t.range) + " önceden", t.voice ? "sesli" : "sessiz", t.user ? "senin türün" : t.custom ? "kendi simgen" : ""].filter(Boolean).join(" · "))}</small></div><span></span><button data-a="ed" aria-label="Düzenle"><svg class="i" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button></div>`; }).join("");
  $("sTypes").hidden = false;
}
$("typeList").onclick = e => { const r = e.target.closest(".it"); if (r) openType(r.dataset.id); };
let tCtx = null;
function openType(id) {
  const t = id ? T[id] : null, isUser = !t || t.user, c = isUser && id ? ctypes.find(x => x.id === id) : null;
  tCtx = { id, isUser, img: isUser ? (c && c.img) || null : (typeOv[id] || {}).img || null, shape: (c && c.shape) || "tri" };
  $("hType").textContent = !t ? "Yeni uyarı türü" : t.ad;
  $("rName").hidden = !isUser; $("rShape").hidden = !isUser; $("rLimQ").hidden = !isUser;
  $("tName").value = c ? c.ad : ""; $("tTxt").value = c ? c.txt || "" : "";
  $("tRange").value = String(t ? t.range : 400); $("tVoice").checked = t ? t.voice : true; $("tLim").checked = c ? !!c.lim : false;
  $("tDel").hidden = !t || (!isUser && !typeOv[id]);
  $("tDel").textContent = isUser ? "Türü sil" : "Varsayılana dön";
  $("sTypes").hidden = true; $("sType").hidden = false; typePrev();
}
function typePrev() {
  const c = tCtx; if (!c) return;
  for (const b of $("tShape").children) b.setAttribute("aria-pressed", b.dataset.v === c.shape);
  $("tImgDel").hidden = !c.img;
  $("tPrev").innerHTML = c.img ? imgIcon(c.img) : c.isUser ? SHAPES[c.shape].mk(esc($("tTxt").value.trim() || "!")) : BT[c.id].ic;
}
$("tShape").innerHTML = Object.entries(SHAPES).map(([k, v]) => `<button type="button" data-v="${k}" aria-label="${esc(v.ad)}">${v.mk("A")}</button>`).join("");
$("tShape").onclick = e => { const b = e.target.closest("button"); if (!b || !tCtx) return; tCtx.shape = b.dataset.v; tCtx.img = null; typePrev(); };
$("tTxt").oninput = typePrev;
function fileToIcon(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const N = 128, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d");
      const k = Math.min(N / im.width, N / im.height), w = im.width * k, h = im.height * k;
      x.drawImage(im, (N - w) / 2, (N - h) / 2, w, h); URL.revokeObjectURL(u);
      res(/png|webp|gif/.test(file.type) ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.85));
    };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("Resim açılamadı")); };
    im.src = u;
  });
}
$("tImg").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f || !tCtx) return; try { tCtx.img = await fileToIcon(f); typePrev(); } catch (err) { toast(err.message); } };
$("tImgDel").onclick = () => { if (tCtx) { tCtx.img = null; typePrev(); } };
$("fType").onsubmit = e => {
  e.preventDefault(); const c = tCtx; if (!c) return;
  const range = +$("tRange").value || 400, voice = $("tVoice").checked;
  if (c.isUser) {
    const ad = $("tName").value.trim(); if (!ad) { toast("Türe bir ad ver."); $("tName").focus(); return; }
    let rec = c.id && ctypes.find(x => x.id === c.id);
    if (!rec) { rec = { id: "c_" + uid() }; ctypes.push(rec); }
    Object.assign(rec, { ad, shape: c.shape, txt: $("tTxt").value.trim().slice(0, 4), img: c.img || undefined, range, voice, lim: $("tLim").checked });
    if (!rec.img) delete rec.img;
  } else {
    const o = {}; if (c.img) o.img = c.img; if (range !== BT[c.id].range) o.range = range; if (!voice) o.voice = false;
    if (Object.keys(o).length) typeOv[c.id] = o; else delete typeOv[c.id];
  }
  saveTypes(); $("sType").hidden = true; toast("Tür kaydedildi."); openTypes();
};
$("tDel").onclick = () => {
  const c = tCtx; if (!c || !c.id) return; $("sType").hidden = true;
  if (!c.isUser) { const old = typeOv[c.id]; delete typeOv[c.id]; saveTypes(); openTypes(); toast("Varsayılan simge ve ayarlara dönüldü.", "Geri al", () => { typeOv[c.id] = old; saveTypes(); openTypes(); }); return; }
  const rec = ctypes.find(x => x.id === c.id), used = points.filter(p => p.t === c.id);
  ctypes = ctypes.filter(x => x.id !== c.id); points = points.filter(p => p.t !== c.id);
  saveTypes(); savePoints(); openTypes();
  toast(`“${rec.ad}” silindi${used.length ? `, bu türdeki ${used.length} uyarı da` : ""}.`, "Geri al", () => { ctypes.push(rec); points.push(...used); saveTypes(); savePoints(); openTypes(); });
};
$("tCancel").onclick = () => { $("sType").hidden = true; openTypes(); };
$("tNew").onclick = () => openType(null);
$("tClose").onclick = () => { $("sTypes").hidden = true; };
$("mTypes").onclick = () => { $("sMenu").hidden = true; openTypes(); };

/* ---------- kayıtlı yerler ---------- */
const PLACES = [
  { k: "ev", ad: "Ev", ic: '<path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5.5h4V20"/>' },
  { k: "is", ad: "İş yeri", ic: '<rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M8.5 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v2M3 12.5h18"/>' },
  { k: "havuz", ad: "Yüzme havuzu", ic: '<path d="M2.5 16c2 0 2-1.3 4-1.3s2 1.3 4 1.3 2-1.3 4-1.3 2 1.3 4 1.3 2-1.3 3-1.3M2.5 20c2 0 2-1.3 4-1.3s2 1.3 4 1.3 2-1.3 4-1.3 2 1.3 4 1.3 2-1.3 3-1.3M8 13V5.5a2 2 0 0 1 4 0M16 13V5.5a2 2 0 0 0-4 0M8 8h8M8 11h8"/>' },
  { k: "vet", ad: "Veteriner kliniği", ic: '<circle cx="7" cy="9" r="1.8"/><circle cx="11" cy="6" r="1.8"/><circle cx="15.5" cy="6.5" r="1.8"/><circle cx="18.5" cy="10.5" r="1.8"/><path d="M12.5 11.5c-2.6 0-5.5 4-5.5 6.2 0 1.6 1.4 2.3 3 1.8 1-.3 1.7-.5 2.5-.5s1.5.2 2.5.5c1.6.5 3-.2 3-1.8 0-2.2-2.9-6.2-5.5-6.2z"/>' }
];
let places = store.get("places", {}); if (!places || typeof places !== "object") places = {};
const plIc = p => `<svg class="i" viewBox="0 0 24 24">${p.ic}</svg>`;
function savePlaces() { store.set("places", places); renderPlaceSet(); drawPlaces(); }
const lyPlace = L.layerGroup().addTo(map);
function drawPlaces() {
  lyPlace.clearLayers();
  for (const p of PLACES) { const v = places[p.k]; if (!v) continue;
    L.marker(v, { icon: L.divIcon({ className: "pin place", iconSize: [30, 30], iconAnchor: [15, 15], html: plIc(p) }), keyboard: false }).addTo(lyPlace)
      .bindPopup(() => { const el = document.createElement("div"); el.innerHTML = `<b>${esc(p.ad)}</b>`; const b = document.createElement("button"); b.textContent = "Buraya git"; b.onclick = () => { map.closePopup(); routeTo(v); }; el.appendChild(b); return el; }); }
}
function renderPlaceSet() {
  $("placeSet").innerHTML = PLACES.map(p => `<div class="it pl" data-k="${p.k}">${plIc(p)}<div><b>${esc(p.ad)}</b><small>${places[p.k] ? "Kayıtlı" : "Eklenmedi"}</small></div><button type="button" class="btn" data-a="set">${places[p.k] ? "Değiştir" : esc(p.ad) + " ekle"}</button>${places[p.k] ? '<button type="button" data-a="del" aria-label="Sil"><svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>' : "<span></span>"}</div>`).join("");
}
$("placeSet").onclick = e => {
  const b = e.target.closest("button"), r = e.target.closest(".it"); if (!b || !r) return;
  const p = PLACES.find(x => x.k === r.dataset.k);
  if (b.dataset.a === "del") { const old = places[p.k]; delete places[p.k]; savePlaces(); toast(`${p.ad} silindi.`, "Geri al", () => { places[p.k] = old; savePlaces(); }); return; }
  $("sMenu").hidden = true;
  if (places[p.k]) map.setView(places[p.k], Math.max(map.getZoom(), 16));
  else if (pos) map.setView([pos.lat, pos.lon], Math.max(map.getZoom(), 16));
  startPick(`Artı işaretini “${p.ad}” yerine getir, sonra Burası'na bas. (Haritada uzun basmak da olur.)`, c => { places[p.k] = [+c.lat.toFixed(6), +c.lng.toFixed(6)]; savePlaces(); toast(`${p.ad} kaydedildi. Yıldıza basıp tek dokunuşla gidebilirsin.`); });
};
function setFavPop(open) {
  if (open) { setAddPop(false); if (!$("searchPop").hidden) setAraPop(false); }
  $("favPop").hidden = !open; $("bFav").setAttribute("aria-expanded", open);
  document.querySelector(".dock-in").classList.toggle("popopen", open || !$("addPop").hidden);
  if (!open) return;
  const have = PLACES.filter(p => places[p.k]);
  const pk = park ? `<button type="button" data-k="park">${parkIc.replace("<svg ", "<svg class=\"i\" ")}<span>Park yeri</span>${pos ? `<small>${fmtD(dist(pos.lat, pos.lon, park.lat, park.lon))}</small>` : ""}</button>` : "";
  $("favGrid").innerHTML = pk + (have.length || pk ? "" : "") + (have.length ? have.map(p => `<button type="button" data-k="${p.k}">${plIc(p)}<span>${esc(p.ad)}</span>${pos ? `<small>${fmtD(dist(pos.lat, pos.lon, places[p.k][0], places[p.k][1]))}</small>` : ""}</button>`).join("")
    : pk ? "" : '<div class="empty">Henüz kayıtlı yer yok. Ayarlar → Kayıtlı yerler’den Ev, İş yeri, Yüzme havuzu ya da Veteriner kliniği ekle.</div>');
}
$("favGrid").onclick = e => { const b = e.target.closest("button"); if (!b) return; setFavPop(false);
  if (b.dataset.k === "park") { setFollow(false); map.setView([park.lat, park.lon], Math.max(map.getZoom(), 17)); if (parkMk) parkMk.openPopup(); return; }
  routeTo(places[b.dataset.k]); };
$("bFav").onclick = () => setFavPop($("favPop").hidden);
renderPlaceSet(); drawPlaces();

/* ---------- arama: Caradar haritasındaki yerler ve cadde/sokak adları ----------
   Dizin editörün yazdığı harita/ara.json'dan (her kayıtta güncellenir). Ada göre ve türe göre arar:
   "hastane" yazınca bütün hastane türleri, "sağlık" yazınca o kategorinin hepsi; yakından uzağa. */
const ARA = { d: null, pend: null };
const trn = s => String(s || "").toLocaleLowerCase("tr").replace(/[ıİ]/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/[âà]/g, "a").replace(/[îì]/g, "i").replace(/[ûù]/g, "u").replace(/[^a-z0-9]+/g, " ").trim();
// sık kullanılan başka sözcükler → tür
const ARA_ES = { benzin: ["akaryakit"], benzinlik: ["akaryakit"], benzinci: ["akaryakit"], petrol: ["akaryakit"], mazot: ["akaryakit"], yakit: ["akaryakit"], otogaz: ["lpg"],
  bankamatik: ["atm"], karakol: ["polis"], emniyet: ["polis"], doktor: ["hastane", "devlethast", "sehirhast", "egitimhast", "univhast", "ozelhast", "tipmerkezi", "asm"], acil: ["acilservis", "hastane", "devlethast", "sehirhast", "egitimhast", "univhast", "ozelhast"],
  market: ["bakkal", "minimarket", "supermarket", "hipermarket"], okul: ["okul", "anaokulu", "ilkokul", "ortaokul", "lise"], yemek: ["restoran", "fastfood"], lokanta: ["restoran"], kahve: ["kafe"],
  sarj: ["sarj"], park: ["park", "cocukpark"], otobus: ["otogar", "durak"], dolmus: ["durak"], ucak: ["havalimani"], tren: ["tren"], metro: ["metro"], ankaray: ["metro"], tamir: ["servis", "otosanayi"], tamirci: ["servis", "otosanayi"] };
const ARA_HIZLI = [["akaryakıt", "Akaryakıt"], ["hastane", "Hastane"], ["eczane", "Eczane"], ["otopark", "Otopark"], ["market", "Market"], ["restoran", "Restoran"], ["kafe", "Kafe"], ["atm", "ATM"], ["cami", "Cami"], ["şarj", "Şarj"]];
function araYukle() {
  if (ARA.d) return Promise.resolve(ARA.d);
  if (ARA.pend) return ARA.pend;
  ARA.pend = hGet("harita/ara.json").then(j => {
    const L = [];
    for (const q of (j && j.o) || []) if (Array.isArray(q) && isFinite(q[1]) && isFinite(q[2])) L.push({ t: q[0], lat: +q[1], lon: +q[2], ad: q[3] || "", s: q[4] || null, oto: q[5] && typeof q[5] === "object" ? q[5] : null, n: trn(q[3]) });
    for (const q of (j && j.y) || []) if (Array.isArray(q) && q[0] && isFinite(q[2]) && isFinite(q[3])) L.push({ yol: q[1] || "sokak", lat: +q[2], lon: +q[3], ad: q[0], n: trn(q[0]) });
    return (ARA.d = L);
  }).finally(() => { ARA.pend = null; });
  return ARA.pend;
}
// sorguya uyan türler (tür adı, kategori adı ya da eş sözcük)
function araTurler(nq) {
  const out = new Set(); if (!ED || nq.length < 2) return out;
  const N = ED.NESNE, K = ED.KATEGORI || {};
  for (const [id, t] of Object.entries(N)) {
    const ta = trn(t.ad), ka = trn((K[t.kat] || {}).ad);
    if (ta.includes(nq) || (nq.length >= 3 && (ka === nq || ka.split(" ").some(w => w.startsWith(nq) && w.length > 3 && nq.length >= 4)))) out.add(id);
  }
  for (const [k, L] of Object.entries(ARA_ES)) if (k === nq || (nq.length >= 4 && k.startsWith(nq))) for (const id of L) if (N[id]) out.add(id);
  return out;
}
function araYap(q) {
  const nq = trn(q), w = nq.split(" ").filter(Boolean), D = ARA.d || [];
  if (!w.length) return { tur: [], ad: [], turAd: "" };
  const o = posView || pos || (() => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng }; })();
  const dd = x => dist(o.lat, o.lon, x.lat, x.lon);
  const ts = araTurler(nq);
  const tur = ts.size ? D.filter(x => x.t && ts.has(x.t)).map(x => [dd(x), x]).sort((a, b) => a[0] - b[0]).slice(0, 30) : [];
  const seen = new Set(tur.map(r => r[1]));
  const ad = [];
  for (const x of D) {
    if (!x.n || seen.has(x)) continue;
    if (!w.every(k => x.n.includes(k))) continue;
    const bas = x.n.startsWith(nq) ? 0 : (" " + x.n).includes(" " + w[0]) ? 1 : 2;
    ad.push([bas * 1e7 + dd(x), x, dd(x)]);
  }
  ad.sort((a, b) => a[0] - b[0]);
  // uzun yol dizinde birkaç parça: aynı adlı yol 3 km içinde bir kez
  const yollar = [];
  const ad2 = [];
  for (const r of ad) { const x = r[1]; if (x.yol && yollar.some(y => y.n === x.n && dist(y.lat, y.lon, x.lat, x.lon) < 3000)) continue; if (x.yol) yollar.push(x); ad2.push(r); if (ad2.length >= 40) break; }
  ad.length = 0; ad.push(...ad2);
  const turAd = ts.size ? [...new Set([...ts].map(id => ED.NESNE[id].ad))].slice(0, 4).join(", ") + (ts.size > 4 ? "…" : "") : "";
  return { tur, ad: ad.slice(0, 40).map(r => [r[2], r[1]]), turAd };
}
const YOL_AD = { otoyol: "Otoyol", sehirlerarasi: "Şehirlerarası yol", anacadde: "Anacadde", cadde: "Cadde", sokak: "Sokak", icyol: "İç yol", otoparkyolu: "Otopark yolu", ozelicyol: "Özel iç yol", toprak: "Toprak yol", yaya: "Yaya yolu" };
const yolIc = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#5c677d" stroke="#fff" stroke-width="3"/><path d="M15 30l3-20M25 30l-3-20" stroke="#fff" stroke-width="2.4"/><path d="M20 13v3M20 19v3M20 25v3" stroke="#fff" stroke-width="1.6"/></svg>';
function araSatir(d, x, i) {
  const N = x.t && ED && ED.NESNE[x.t];
  const ic = x.yol ? yolIc : yerIc(x);
  const ad = x.ad || (N ? N.ad : "Yer"), alt = x.t === "otopark" && otoBilgi(x) ? otoBilgi(x) : x.yol ? (YOL_AD[x.yol] || "Yol") : (N ? N.ad : x.t) + (x.s === "o" ? " · Özel" : x.s === "v" ? " · Vakıf" : "");
  return `<button type="button" class="qr" data-i="${i}">${ic}<span><b>${esc(ad)}</b><small>${esc(x.ad ? alt : alt === ad ? "" : alt)}</small></span><em>${fmtD(d)}</em></button>`;
}
const yerIc = x => ED ? ED.Harita.prototype.pointSvg({ k: "o", t: x.t, s: x.s, uc: x.oto && x.oto.uc }) : "";
/* ---------- otopark önerisi ----------
   Aranan yere yol tarifi istenince: yerin kendi otoparkı, sonra 500 m içindeki en yakın 3 otopark. Otoparkın girişine gidilir. */
const OTO_TUR = { yok: "Ücretsiz", var: "Ücretli", mus: "Müşteri otoparkı", per: "Personel otoparkı" }, OTO_YAPI = { acik: "açık", katli: "katlı", yeralti: "yeraltı", yol: "yol kenarı" };
function otoBilgi(x) { const o = x.oto || {}; return [OTO_TUR[o.uc] && OTO_TUR[o.uc] + (o.uc === "per" && o.izin ? " (iznin var)" : ""), OTO_YAPI[o.tip], o.kap ? o.kap + " araç" : ""].filter(Boolean).join(" · "); }
const otoGiris = x => x.oto && Array.isArray(x.oto.giris) && isFinite(x.oto.giris[0]) && isFinite(x.oto.giris[1]) ? [+x.oto.giris[0], +x.oto.giris[1]] : [x.lat, x.lon];
function otoOner(x) {
  const kendi = [], yakin = [];
  if (!x.t || x.t === "otopark" || (ED && ED.NESNE[x.t] && ED.NESNE[x.t].kat === "arac")) return { kendi, yakin }; // akaryakıt, servis… arabayla içine girilir
  for (const p of ARA.d || []) {
    if (p.t !== "otopark") continue; const o = p.oto || {}; if (o.uc === "per" && !o.izin) continue; // personel otoparkı: yalnız "Ben kullanabiliyorum" işaretliyse
    const d = dist(x.lat, x.lon, p.lat, p.lon);
    if ((o.ait || []).some(a => dist(a[0], a[1], x.lat, x.lon) < 15)) kendi.push([d, p]);
    else if (d <= 500 && o.uc !== "mus") yakin.push([d, p]);
  }
  const s = r => r[0] - (r[1].oto && (r[1].oto.uc === "yok" || r[1].oto.izin) ? 50 : 0); // yakın uzaklıkta ücretsiz ya da izinli olan öne geçer
  kendi.sort((a, b) => a[0] - b[0]); yakin.sort((a, b) => s(a) - s(b));
  return { kendi, yakin: yakin.slice(0, 3) };
}
let otoSec = null; // { x, ad, L }
function yereGit(x, ad) {
  if (x.t === "otopark") return routeTo(otoGiris(x));
  const r = otoOner(x), L = r.kendi.concat(r.yakin); if (!L.length) return routeTo([x.lat, x.lon]);
  otoSec = { x, ad, L };
  const sat = ([d, p], i) => `<button type="button" class="qr" data-i="${i}">${yerIc(p)}<span><b>${esc(p.ad || "Otopark")}</b><small>${esc(otoBilgi(p) || "Ücret bilgisi yok")}</small></span><em>${fmtD(d)}</em></button>`;
  $("otoH").textContent = ad;
  $("otoL").innerHTML = (r.kendi.length ? '<div class="qh">Kendi otoparkı</div>' + r.kendi.map(sat).join("") : "")
    + (r.yakin.length ? `<div class="qh">${r.kendi.length ? "Yakındaki diğer otoparklar" : "Yakındaki otoparklar"}</div>` + r.yakin.map((q, i) => sat(q, r.kendi.length + i)).join("") : "");
  $("sOto").hidden = false;
}
$("otoL").onclick = e => { const b = e.target.closest(".qr"); if (!b || !otoSec) return; const p = otoSec.L[+b.dataset.i][1], { x, ad } = otoSec; $("sOto").hidden = true; routeTo(otoGiris(p), { yer: { lat: x.lat, lon: x.lon, ad } }); };
$("otoYer").onclick = () => { $("sOto").hidden = true; if (otoSec) routeTo([otoSec.x.lat, otoSec.x.lon]); };
$("otoIptal").onclick = () => { $("sOto").hidden = true; };
$("sOto").onclick = e => { if (e.target === $("sOto")) $("sOto").hidden = true; };
let araSon = [];
async function araGoster() {
  const q = $("qIn").value;
  $("qChips").hidden = !!q.trim();
  if (!q.trim()) { $("qRes").innerHTML = ""; return; }
  if (!ARA.d) { $("qRes").innerHTML = '<div class="empty">Arama dizini yükleniyor…</div>'; try { await araYukle(); } catch (e) { $("qRes").innerHTML = '<div class="empty">Arama dizini alınamadı (internet?).</div>'; return; } if ($("qIn").value !== q) return; }
  const r = araYap(q); araSon = r.tur.concat(r.ad);
  let h = "";
  if (r.tur.length) h += `<div class="qh">Yakındakiler: ${esc(r.turAd)}</div>` + r.tur.map((t, i) => araSatir(t[0], t[1], i)).join("");
  if (r.ad.length) h += (r.tur.length ? '<div class="qh">Adında geçenler</div>' : "") + r.ad.map((t, i) => araSatir(t[0], t[1], r.tur.length + i)).join("");
  $("qRes").innerHTML = h || '<div class="empty">Bulunamadı. Başka bir yazımla dene.</div>';
}
let araT = null;
$("qIn").oninput = () => { clearTimeout(araT); araT = setTimeout(araGoster, 180); };
$("qIn").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(araT); araGoster(); $("qIn").blur(); } };
$("qChips").innerHTML = ARA_HIZLI.map(([k, a]) => `<button type="button" data-q="${esc(k)}">${esc(a)}</button>`).join("");
$("qChips").onclick = e => { const b = e.target.closest("button"); if (!b) return; $("qIn").value = b.dataset.q; araGoster(); };
const lyAra = L.layerGroup().addTo(map);
$("qRes").onclick = e => {
  const b = e.target.closest(".qr"); if (!b) return; const r = araSon[+b.dataset.i]; if (!r) return; const x = r[1];
  setAraPop(false); setFollow(false); map.setView([x.lat, x.lon], Math.max(map.getZoom(), 17));
  lyAra.clearLayers();
  const N = x.t && ED && ED.NESNE[x.t], ad = x.ad || (N ? N.ad : "Yer");
  const mk = L.marker([x.lat, x.lon], { icon: L.divIcon({ className: "pin qpin", iconSize: [34, 34], iconAnchor: [17, 17], html: x.yol ? yolIc : yerIc(x) }), zIndexOffset: 800, keyboard: false }).addTo(lyAra);
  mk.bindPopup(() => { const el = document.createElement("div"); el.innerHTML = `<b>${esc(ad)}</b><small>${esc(x.yol ? YOL_AD[x.yol] || "Yol" : x.t === "otopark" && otoBilgi(x) || (N ? N.ad : ""))}</small>`;
    const g = document.createElement("button"); g.textContent = "Buraya git"; g.onclick = () => { map.closePopup(); lyAra.clearLayers(); yereGit(x, ad); };
    const k = document.createElement("button"); k.textContent = "Kapat"; k.onclick = () => { map.closePopup(); lyAra.clearLayers(); };
    el.append(g, k); return el; }).openPopup();
};
function setAraPop(open) {
  if (open) { setFavPop(false); setAddPop(false); }
  $("searchPop").hidden = !open; $("bSearch").setAttribute("aria-expanded", open);
  document.querySelector(".dock-in").classList.toggle("popopen", open || !$("addPop").hidden || !$("favPop").hidden);
  if (open) { araYukle().catch(() => { }); setTimeout(() => $("qIn").focus(), 30); araGoster(); }
}
$("bSearch").onclick = () => setAraPop($("searchPop").hidden);

/* ---------- park yeri ----------
   Varınca kendiliğinden kaydedilir; "Yerler"deki "Park ettim" ile de kaydedilir. Haritada P işareti: "Buraya park ettiniz". */
let park = store.get("park", null), parkMk = null;
const lyPark = L.layerGroup().addTo(map);
const parkIc = '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="7" fill="#1d5bb8" stroke="#fff" stroke-width="2.5"/><path d="M15 31V10h7.5a6 6 0 0 1 0 12H15" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>';
function drawPark() {
  lyPark.clearLayers(); parkMk = null; if (!park) return;
  parkMk = L.marker([park.lat, park.lon], { icon: pinIcon(parkIc), keyboard: false, zIndexOffset: 500 }).addTo(lyPark).bindPopup(() => {
    const el = document.createElement("div"), t = new Date(park.t);
    el.innerHTML = `<b>Buraya park ettiniz</b><small>${t.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} ${t.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</small>`;
    const g = document.createElement("button"); g.textContent = "Buraya git"; g.onclick = () => { map.closePopup(); routeTo([park.lat, park.lon]); };
    const d = document.createElement("button"); d.textContent = "Sil"; d.onclick = () => { map.closePopup(); const old = park; park = null; store.set("park", null); drawPark(); toast("Park yeri silindi.", "Geri al", () => { park = old; store.set("park", park); drawPark(); }); };
    el.append(g, d); return el;
  });
}
function savePark(q, quiet) {
  if (!q) { toast("Park yeri için konum gerekli."); return; }
  park = { lat: +q.lat.toFixed(6), lon: +q.lon.toFixed(6), t: Date.now() }; store.set("park", park); drawPark();
  if (!quiet) toast("Park yeri kaydedildi. Haritada P işaretiyle görünür.");
}
drawPark();
$("parkNow").onclick = () => { setFavPop(false); savePark(posView || pos); };

/* ---------- alt çubuk ---------- */
// "Uyarı ekle" açılır paneli: türe dokun → bulunduğun yere eklenir (konum yoksa haritadan yer seçilir)
function renderQuick() { $("addGrid").innerHTML = userTypes().map(t => `<button type="button" data-t="${t}">${icOf({ t })}<span>${esc(T[t].kisa || T[t].ad)}</span></button>`).join(""); }
renderQuick();
function setAddPop(open) {
  if (open && !$("favPop").hidden) { $("favPop").hidden = true; $("bFav").setAttribute("aria-expanded", false); }
  if (open && !$("searchPop").hidden) { $("searchPop").hidden = true; $("bSearch").setAttribute("aria-expanded", false); }
  $("addPop").hidden = !open; $("bAdd").setAttribute("aria-expanded", open); $("fabAdd").setAttribute("aria-expanded", open);
  document.querySelector(".dock-in").classList.toggle("popopen", open);
  if (open) { renderQuick(); $("addPopH").textContent = pos ? "Bulunduğun yere ekle" : "Türü seç, sonra haritada yerini göster"; }
}
const pickPlace = t => startPick("Haritayı kaydır, artı işaretini uyarının yerine getir. (Haritada uzun basmak da olur.)", c => openAdd({ lat: c.lat, lon: c.lng, t }));
$("addGrid").onclick = e => { const b = e.target.closest("button"); if (!b) return; setAddPop(false); const t = b.dataset.t;
  if ((t === "yon" || t === "hizsin") && pos) { const q = posView || pos; openAdd({ lat: q.lat, lon: q.lon, t }); return; } // tabelanın yazısı / sınırı girilsin
  if (pos) quickAdd(t); else pickPlace(t); };
$("addPick").onclick = () => { setAddPop(false); pickPlace(); };
$("bAdd").onclick = () => setAddPop($("addPop").hidden);
$("mList").onclick = () => { $("sMenu").hidden = true; openList(); };
$("bMenu").onclick = openMenu;
function setSound(v) { set.sound = v; saveSet(); $("bSound").setAttribute("aria-pressed", v); $("fabSound").setAttribute("aria-pressed", v); }
$("fabSound").onclick = () => $("bSound").onclick();
$("bSound").onclick = () => { unlockAudio(); setSound(!set.sound); loadVoice(); if (set.sound) speak(["soundon"], "Sesli uyarılar açık."); else speak(["soundoff"], "Sesli uyarılar kapalı.", true); };
setSound(set.sound);

/* ---------- bildirim ---------- */
let toastEl = null, toastT = null;
function toast(msg, a1, f1, a2, f2) {
  if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "card"; toastEl.setAttribute("role", "status"); Object.assign(toastEl.style, { position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(var(--dock-h,150px) + 16px - var(--gap,0px))", zIndex: 850, padding: "10px 12px", display: "flex", gap: "10px", alignItems: "center", width: "max-content", maxWidth: "min(92vw,440px)", flexWrap: "wrap", justifyContent: "flex-end", fontSize: "15px" }); document.body.appendChild(toastEl); }
  toastEl.innerHTML = `<span style="flex:1 1 ${a2 ? "100%" : "180px"}">${esc(msg)}</span>`;
  for (const [a, f] of [[a1, f1], [a2, f2]]) if (a) { const b = document.createElement("button"); b.className = "btn"; b.textContent = a; b.onclick = () => { toastEl.hidden = true; f(); }; toastEl.appendChild(b); }
  toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, a1 ? 6000 : 3500);
}
function fixIosGap() {
  // iOS ana ekran uygulamasında görünür alan ekrandan kısa kalabiliyor; sabit (fixed) öğeler o alanın altına çizilmiyor.
  // O durumda sayfayı ekranın tam boyuna uzatıp alttaki öğeleri sayfanın içine (absolute) yerleştiriyoruz.
  const g = iosGap(), h = document.documentElement;
  h.classList.toggle("iosgap", g > 0);
  h.style.setProperty("--fullh", (innerHeight + g) + "px");
  h.style.setProperty("--gap", "0px");
  $("ver").textContent = VERSION;
}
addEventListener("resize", () => setTimeout(fixIosGap, 150));
new ResizeObserver(() => document.documentElement.style.setProperty("--dock-h", $("dock").offsetHeight + "px")).observe($("dock"));

/* ---------- başlangıç ---------- */
drawUser(); drawOsm(true);
// Açılış ekranı yok: uygulama açılınca harita gelir, konum hemen istenir. Ses ilk dokunuşta açılır.
const VERSION = "v0.85"; // her yüklemede bir artar; son sürümde ekranda gösterilmeyecek
fixIosGap();
edIkYukle().then(edMotorYukle);

if (navigator.geolocation) { startGps(); keepAwake(); } else setFollow(false);
renderStatus();
// Açılış karşılaması: iPhone sesi ilk dokunuştan önce çalmaya izin vermediği için ilk dokunuşta bir kez söylenir.
// Karşılama voice/hosgeldin2.mp3 kaydıyla okunur (ses açıksa; 2 dakikada bir kez).
addEventListener("pointerdown", () => { unlockAudio(); keepAwake(); awakeVideo(); loadVoice(); greet(); }, { once: true, capture: true });
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").then(r => r.update()).catch(() => { });
  // yeni sürüm devreye girince sayfayı bir kez yenile (eski sürüm takılı kalmasın)
  let reloaded = false, hadCtl = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadCtl && !reloaded) { reloaded = true; location.reload(); } });
}
window.YR = { kendiYolumda, onRoute, projRoute, osmMk, get nodeWays() { return nodeWays; }, hIn, hSeritte, hGecis, loadArea, get ways() { return ways; }, get wayCenter() { return wayCenter; }, sonKisim, otoOner, yereGit, get hedefYer() { return hedefYer; }, get araD() { return ARA.d; }, araYap, araYukle, get edIk() { return edIk; }, drawOsm, get ED() { return ED; }, T, IC, icOf, vbuf, limSigns: () => limSigns, userLim: () => userLim, map, get corr() { return corr; }, get disp() { return disp; }, showArrive, provCheck, get prov() { return prov; }, get zp() { return [map.getZoom(), map.getPitch(), Math.round(map.getBearing())]; }, onFix, ingest, routeTo, get nav() { return nav; }, get points() { return points; }, get view() { return posView; }, get match() { return curMatch; }, get hb() { return HB; }, hMeta, get ways() { return ways; }, candidates, aheadList, loadArea }; // test için
}
