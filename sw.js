/* Flights service worker — offline-capable kiosk.
   The board (index.html) + icons are precached so an old iPad keeps showing the
   board even if Wi-Fi drops. Cross-origin API calls (AeroDataBox/RapidAPI)
   are never intercepted — they go straight to the network. Bump CACHE to ship updates. */
const CACHE = "flights-v2";
const SHELL = [
  "./index.html",
  "./manifest.json",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-167.png",
  "./icon-152.png"
];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  // only handle same-origin GETs; let live API + everything else hit the network
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // navigations: network-first (fresh board when online), cache fallback (offline)
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put("./index.html", copy));
        return res;
      }).catch(() => caches.match("./index.html"))
    );
    return;
  }

  // assets: cache-first, then network (and cache it)
  e.respondWith(
    caches.match(req).then((hit) =>
      hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }).catch(() => hit)
    )
  );
});
