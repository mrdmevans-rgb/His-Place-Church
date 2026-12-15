// His Place member portal: shows reminders and opens the right page when one is tapped.
// It doesn't cache anything, so the portal always loads fresh.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data ? e.data.text() : '' } }
  e.waitUntil(self.registration.showNotification(d.title || 'His Place', {
    body: d.body || '',
    icon: '/portal-icon-192.png',
    badge: '/portal-icon-192.png',
    tag: d.tag,
    data: { url: d.url || '/portal/home' },
  }))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const target = new URL((e.notification.data && e.notification.data.url) || '/portal/home', self.location.origin).href
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const win = list.find((c) => c.url.includes('/portal'))
    if (win) { await win.focus(); if ('navigate' in win) { try { await win.navigate(target) } catch { /* stays where it is */ } } return }
    await self.clients.openWindow(target)
  })())
})
