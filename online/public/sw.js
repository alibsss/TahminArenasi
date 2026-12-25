// Uygulama kabuğu: önce ağ, ağ yoksa son kopya. Oda verisi (/api) hiç önbelleğe alınmaz.
const CACHE = "arena-online-v9";
const SHELL = ["/", "/style.css", "/app.js", "/qrcode.mjs", "/avatars.js", "/catalog.js", "/fx.js", "/icons/logo.svg", "/fonts/paytone-one-latin-400-normal.woff2", "/fonts/paytone-one-latin-ext-400-normal.woff2", "/manifest.webmanifest", "/icons/icon-192.png",
  "/fonts/rubik-latin-wght-normal.woff2", "/fonts/rubik-latin-ext-wght-normal.woff2",
  "/sounds/lock.wav", "/sounds/reveal.wav", "/sounds/countdown.wav"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("arena-online-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || u.pathname === "/version.json") return;
  const key = e.request.mode === "navigate" ? "/" : e.request;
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
