// Keeps a copy of the app on this device so it opens without internet.
// Your numbers are not in here. They are kept separately, scrambled with your passcode.
const CACHE = 'budgee-app';
const FONT = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap';

const keep = async (req, res) => { if (res && res.ok) await (await caches.open(CACHE)).put(req, res.clone()); return res; };

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil((async () => {
    await keep('./', await fetch('./', { cache: 'reload' }));
    for (const f of ['manifest.json', 'icon.png']) { try { await keep(f, await fetch(f)); } catch (x) {} }
    try {
      const css = await fetch(FONT);
      const text = await css.clone().text();
      await keep(FONT, css);
      const urls = (text.match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g) || []);
      await Promise.all(urls.map(async u => keep(u, await fetch(u))));
    } catch (x) {}
    if (!await (await caches.open(CACHE)).match('./')) throw new Error('App copy not saved');
  })());
});

self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    // Newest version when the internet is good, saved copy when it is slow or off.
    e.respondWith((async () => {
      const saved = await (await caches.open(CACHE)).match('./');
      const net = fetch(req.url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return keep('./', r); });
      if (!saved) return net;
      net.catch(() => {});
      return Promise.race([net.catch(() => saved), new Promise(ok => setTimeout(ok, 2500, saved))]);
    })());
    return;
  }
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!font && url.origin !== location.origin) return;
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(font ? req.url : req);
    if (saved && font) return saved;
    const net = fetch(req).then(r => keep(req, r));
    if (!saved) return net;
    net.catch(() => {});
    return saved;
  })());
});
