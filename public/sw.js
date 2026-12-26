// Service worker for Orma's single morning briefing push notification.
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() ?? {}; } catch { data = {}; }
  const title = typeof data.title === 'string' && data.title ? data.title : 'Orma';
  const body = typeof data.body === 'string' && data.body ? data.body : 'Open Orma to see what is due today.';
  const url = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/#home';
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: 'orma-morning-briefing',
    renotify: true,
    data: { url },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = event.notification.data?.url || '/#home';
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const page of pages) {
      if ('focus' in page) {
        if ('navigate' in page) await page.navigate(target).catch(() => {});
        return page.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
