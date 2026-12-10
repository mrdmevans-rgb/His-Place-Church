const CACHE = "renewed-v39";
const SHELL = ["./", "index.html", "css/app.css?v=39", "js/config.js?v=39", "js/exercises.js?v=39", "js/faith.js?v=39", "js/devotions.js?v=39", "js/planner.js?v=39", "js/coach.js?v=39", "js/app.js?v=39", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "renewed-notice").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/") || url.pathname.includes("/audio/")) return;
  // Audio skips the cache. Phones ask for it in pieces, and a saved whole file can stop iPhones from playing it.
  const keep = r => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; };
  // Scripts, styles, and icons carry a version number, so the saved copy is always right. Serve it at once.
  if (url.search.includes("v=") || url.pathname.includes("/icons/")) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(keep)));
    return;
  }
  // Pages: try the network for a fresh copy, but don't keep someone staring at a blank screen on a weak signal.
  // After 2.5 seconds, show the saved copy and let the fresh one finish in the background for next time.
  const net = fetch(e.request).then(keep);
  const saved = () => caches.match(e.request).then(r => r || caches.match("index.html"));
  e.respondWith(new Promise(resolve => {
    let done = false; const finish = r => { if (!done && r) { done = true; resolve(r); } };
    const t = setTimeout(() => saved().then(r => { if (r) finish(r); }), 2500);
    net.then(r => { clearTimeout(t); finish(r); }).catch(() => { clearTimeout(t); saved().then(r => finish(r || Response.error())); });
  }));
  e.waitUntil(net.catch(() => {}));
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
