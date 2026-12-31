// Kızma Birader dosyaları ilk açılışta önbelleğe girer; Tahmin Arenası'nı yavaşlatmasın diye baştan indirilmez.
// Uygulama kabuğu: önce ağ, ağ yoksa son kopya. Oda verisi (/api) hiç önbelleğe alınmaz.
const CACHE = "arena-online-v30";
const SHELL = ["/", "/style.css", "/app.js", "/qrcode.mjs", "/avatars.js", "/catalog.js", "/fx.js", "/ilerleme.js", "/lig.js", "/kart.js", "/giris.js", "/girisKural.js", "/gece.js", "/sezon.js", "/konus.js", "/paket.js", "/duello.js", "/kulup.js", "/etkinlik.js", "/ayril.js", "/ozel.js", "/dans.js", "/dans.css", "/ses.js", "/icons/logo.svg", "/fonts/paytone-one-latin-400-normal.woff2", "/fonts/paytone-one-latin-ext-400-normal.woff2", "/manifest.webmanifest", "/icons/icon-192.png",
  "/fonts/rubik-latin-wght-normal.woff2", "/fonts/rubik-latin-ext-wght-normal.woff2",
  "/sounds/lock.wav", "/sounds/reveal.wav", "/sounds/countdown.wav"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("arena-online-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || u.pathname === "/version.json" || /^\/tv(\.html)?$/.test(u.pathname)) return;
  const key = e.request.mode !== "navigate" ? e.request : u.pathname.startsWith("/kizma") ? "/kizma/" : u.pathname.startsWith("/parti") ? "/parti/" : u.pathname.startsWith("/kahve") ? "/kahve/" : "/";
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request);
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy))); }
      return r;
    } catch (err) {
      const hit = await caches.match(key);
      if (hit) return hit;
      throw err;
    }
  })());
});
// Kızma Birader sayfası dosyalarının listesini gönderir: aynı telefonda oyun sonradan internetsiz de açılsın diye saklanır.
self.addEventListener("message", (e) => { const l = e.data?.sakla; if (!Array.isArray(l)) return; e.waitUntil(caches.open(CACHE).then((c) => Promise.all(l.slice(0, 40).map(async (u) => { const x = new URL(u, location.origin); if (x.origin !== location.origin || x.pathname.startsWith("/api/") || (await c.match(x.pathname))) return; const r = await fetch(x.pathname); if (r.ok) await c.put(x.pathname, r); })).catch(() => {}))); });
// Uygulama kapalıyken gelen bildirim. Uygulama ekrandaysa bildirim yerine uygulama içi pencere açılır (iPhone her zaman bildirim ister).
self.addEventListener("push", (e) => e.waitUntil((async () => {
  let d = {}; try { d = e.data.json(); } catch {}
  const open = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).filter((c) => c.visibilityState === "visible");
  for (const c of open) c.postMessage({ push: true });
  if (open.length && !/iPhone|iPad|Macintosh/.test(navigator.userAgent)) return;
  await self.registration.showNotification(d.t || "Tahmin Arenası", { body: d.m || "", icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag: d.tag, renotify: !!d.tag, data: { u: d.u || "/" }, lang: "tr" });
})()));
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const u = e.notification.data?.u || "/";
  e.waitUntil((async () => {
    const [c] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (!c) return self.clients.openWindow(u);
    await c.focus().catch(() => {}); c.postMessage({ git: u });
  })());
});
