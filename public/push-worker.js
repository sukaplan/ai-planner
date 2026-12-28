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
