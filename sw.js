const CACHE_NAME = "tech-zone-pwa-v15";
const APP_SHELL = [
  "./",
  "./index.html",
  "./admin.html",
  "./supabase-config.js",
  "./supabase-client.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./logo.jpeg"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  if (new URL(event.request.url).origin !== self.location.origin) return;

  const acceptsHtml = event.request.headers.get("accept")?.includes("text/html");
  if (acceptsHtml) {
    event.respondWith(
      fetch(event.request).then(response => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => caches.match(event.request).then(cached =>
        cached || new Response("المحتوى غير متاح دون اتصال.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        })
      ))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      const network = fetch(event.request).then(response => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => cached || new Response("المحتوى غير متاح دون اتصال.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      }));

      return cached || network;
    })
  );
});
