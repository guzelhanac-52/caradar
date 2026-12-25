// Caradar service worker: uygulama kabuğu önbellekte, harita karoları gezdikçe önbelleğe alınır (çevrimdışı yardım).
const APP = "cr-app-v84", TILES = "cr-tiles-v1", VOICE = "cr-voice-v4", HARITA = "cr-harita-v1", MAX_TILES = 4000;
const SHELL = ["./", "index.html", "style.css", "app.js", "vendor/leaflet.js", "vendor/leaflet.css", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/signs/yaya.png", "icons/signs/kasis.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== APP && k !== TILES && k !== VOICE && k !== HARITA).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// karoyu kaydedildiği zamanla birlikte sakla (1 günden eskiler arkada yenilenir)
async function keep(c, req, r) { const b = await r.blob(); return c.put(req, new Response(b, { headers: { "content-type": r.headers.get("content-type") || "image/png", "x-saved": String(Date.now()) } })); }
let trimming = false;
async function trim() {
  if (trimming) return; trimming = true;
  try { const c = await caches.open(TILES); const ks = await c.keys(); for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]); } finally { trimming = false; }
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (u.hostname === "tile.openstreetmap.org") {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(e.request);
      if (hit) {
        // 1 günden eski karo: önce eldekini göster, arkada yenisini indir (OSM düzenlemeleri haritaya gelsin)
        const age = Date.now() - +(hit.headers.get("x-saved") || 0);
        if (!(age < 86400000)) e.waitUntil(fetch(new Request(e.request, { cache: "no-cache" })).then(r => { if (r.ok) return keep(c, e.request, r); }).catch(() => { }));
        return hit;
      }
      try { const r = await fetch(new Request(e.request, { cache: "no-cache" })); if (r.ok) { keep(c, e.request, r.clone()); if (Math.random() < 0.05) trim(); } return r; }
      catch (err) { return hit || Response.error(); }
    }));
    return;
  }
  if (u.origin === location.origin && u.pathname.includes("/voice/")) {
    // kayıtlı ses parçaları: bir kere indirilir, sonra hep önbellekten (çevrimdışı)
    e.respondWith(caches.open(VOICE).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  if (u.origin === location.origin && u.pathname.includes("/harita/")) {
    // Caradar haritası: önce ağ (değişmediyse sunucu kısa "aynı" cevabı verir), ağ yoksa telefondaki kopya.
    // Ayrı önbellekte durur, uygulama güncellenince silinmez.
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(HARITA).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.open(HARITA).then(c => c.match(e.request, { ignoreSearch: true })).then(h => h || Response.error())));
    return;
  }
  if (u.origin === location.origin && u.pathname.includes("/caradar-harita/js/")) {
    // Caradar ME'nin simge dosyası (tek kaynak): önce ağ, ağ yoksa telefondaki kopya. Uygulama güncellenince silinmez.
    const key = new Request(u.origin + u.pathname);
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(HARITA).then(x => x.put(key, c)); } return r; })
      .catch(() => caches.open(HARITA).then(c => c.match(key)).then(h => h || Response.error())));
    return;
  }
  if (u.origin === location.origin) {
    // önce ağ (güncelleme gelsin), ağ yoksa önbellek
    const net = e.request.mode === "navigate" ? fetch(u.href, { cache: "no-cache" }) : fetch(e.request, { cache: "no-cache" });
    e.respondWith(net.then(r => { if (r.ok) caches.open(APP).then(c => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(APP).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; })));
  }
});
