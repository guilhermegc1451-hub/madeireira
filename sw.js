// QG: recebe as notificações com o app fechado. Não guarda páginas nem dados.
const LOGOS = { veio: '/icones/app-veio.png', brincaz: '/icones/app-brincaz.png' };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* sem conteúdo */ }
  e.waitUntil(self.registration.showNotification(m.titulo || 'QG', {
    body: m.texto || 'Tem novidade em Meus Apps', tag: m.marca || 'aviso', icon: LOGOS[m.app] || '/icones/qg-192.png', badge: '/icones/qg-selo-96.png', lang: 'pt-BR',
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const url = new URL('/#/apps/dashboard', self.location.origin).href;
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of abertas) {
      try { const n = await c.navigate(url); await (n || c).focus(); return; } catch { /* tenta a próxima */ }
    }
    await self.clients.openWindow(url);
  })());
});
