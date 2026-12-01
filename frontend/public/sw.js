self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin === self.location.origin && reqUrl.pathname === '/manifest.json') {
    const rawJoin = reqUrl.searchParams.get('join');
    const joinCode = rawJoin && /^[A-Za-z0-9_-]{3,80}$/.test(rawJoin.trim()) ? rawJoin.trim() : null;
    event.respondWith(
      fetch(new Request('/manifest.json', { cache: 'no-cache' }))
        .then(async (res) => {
          const manifest = await res.json();
          if (joinCode) {
            manifest.start_url = `/?join=${encodeURIComponent(joinCode)}`;
          }
          manifest.related_applications = [
            { platform: 'webapp', url: `${self.location.origin}/manifest.json` },
          ];
          return new Response(JSON.stringify(manifest), {
            status: 200,
            headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' },
          });
        })
        .catch(() => fetch(event.request)),
    );
  }
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'PulsePlan Event Reminder',
    body: 'You have an upcoming event.',
    url: '/',
    tag: 'pulseplan-reminder',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  // Safari/iOS requires calling showNotification immediately inside waitUntil on every push.
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: payload.tag || 'pulseplan-reminder',
      data: { url: payload.url || '/' },
      renotify: true,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
