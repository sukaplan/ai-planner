self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Ready for your workout?', {
      body: 'Start with a two-minute warm-up.',
      icon: '/planner-192.png',
      tag: 'workout',
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      const tab = tabs.find(
        (t) => new URL(t.url).origin === self.location.origin,
      )
      if (tab) {
        await tab.focus()
        tab.postMessage('workout-today')
      } else await self.clients.openWindow('/')
    })(),
  )
})

// Called only by the production build. Keep the last complete release until the
// next one is fully installed. An API request must never enter Cache Storage.
function cacheShell(version, files) {
  const prefix = 'yougently-shell-'
  const name = prefix + version
  const paths = new Set(files)

  self.addEventListener('install', (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(name)
        await cache.addAll(
          files.map(
            (path) => new Request(path, { cache: 'reload', redirect: 'error' }),
          ),
        )
        await self.skipWaiting()
      })(),
    )
  })
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      (async () => {
        for (const key of await caches.keys()) {
          if (key.startsWith(prefix) && key !== name) await caches.delete(key)
        }
        await self.clients.claim()
      })(),
    )
  })
  self.addEventListener('fetch', (event) => {
    const request = event.request
    const url = new URL(request.url)
    if (request.method !== 'GET' || url.origin !== self.location.origin) return
    const path = url.pathname === '/' ? '/index.html' : url.pathname
    if (!paths.has(path)) return
    event.respondWith(
      (async () => {
        const cached = await caches
          .match(path, { cacheName: name })
          .catch(() => null)
        return cached || fetch(request)
      })(),
    )
  })
}
