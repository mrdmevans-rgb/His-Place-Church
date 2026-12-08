const CACHE = "renewed-v5";
const SHELL = ["./", "index.html", "css/app.css?v=5", "js/config.js?v=5", "js/exercises.js?v=5", "js/faith.js?v=5", "js/planner.js?v=5", "js/app.js?v=5", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  // Network first so updates arrive, cache fallback for offline.
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: false }).then(r => r || caches.match("index.html"))));
});

// Reminders and partner messages from the server.
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: "Renewed Strength", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Renewed Strength", { body: d.body || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: d.tag, data: { url: d.url || "/fit/" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const d = e.notification.data || {};
  const target = new URL(d.url || "/fit/", self.location.origin);
  // Carry the full message along so the app can show it, since phones cut long notifications short.
  const msg = { type: "notification", title: e.notification.title || "", body: e.notification.body || "", hash: target.hash || "#/today" };
  const open = new URL("/fit/", self.location.origin);
  open.searchParams.set("nt", msg.title.slice(0, 200)); open.searchParams.set("nb", msg.body.slice(0, 600)); open.hash = msg.hash;
  e.waitUntil((async () => {
    try {
      const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const c = list.find(x => x.url.includes("/fit"));
      if (c && "focus" in c) { await c.focus(); c.postMessage(msg); return; }
    } catch (err) { /* fall through and open a fresh window */ }
    await self.clients.openWindow(open.href);
  })());
});
