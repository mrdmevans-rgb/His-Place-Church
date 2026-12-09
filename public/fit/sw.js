const CACHE = "renewed-v23";
const SHELL = ["./", "index.html", "css/app.css?v=23", "js/config.js?v=23", "js/exercises.js?v=23", "js/faith.js?v=23", "js/devotions.js?v=23", "js/planner.js?v=23", "js/coach.js?v=23", "js/app.js?v=23", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "renewed-notice").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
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
// Tapping a notification. The full message is saved where the app looks for it when it opens or comes back,
// so nothing depends on passing it through a link. iPhones open the home screen app on their own when a
// notification is tapped, and asking for a second window there can shut the app down, so on Apple devices
// we wait for that window instead of opening one.
const NOTICE = "/fit/__notice";
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const d = e.notification.data || {};
  let hash = "#/today";
  try { hash = new URL(d.url || "/fit/", self.location.origin).hash || hash; } catch (err) { }
  const msg = { title: e.notification.title || "", body: e.notification.body || "", hash, at: Date.now() };
  const apple = /iPhone|iPad|iPod|Macintosh/.test((self.navigator && self.navigator.userAgent) || "");
  const findWin = async () => { try { const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true }); return list.find(x => x.url.includes("/fit")) || list[0] || null; } catch (err) { return null; } };
  e.waitUntil((async () => {
    try { const c = await caches.open("renewed-notice"); await c.put(NOTICE, new Response(JSON.stringify(msg), { headers: { "Content-Type": "application/json" } })); } catch (err) { }
    let win = await findWin();
    if (!win && apple) for (let i = 0; i < 12 && !win; i++) { await new Promise(r => setTimeout(r, 250)); win = await findWin(); }
    if (win) {
      try { if ("focus" in win) await win.focus(); } catch (err) { }
      try { win.postMessage({ type: "notice-check" }); } catch (err) { }
      return;
    }
    try { await self.clients.openWindow("/fit/" + hash); } catch (err) { }
  })());
});
