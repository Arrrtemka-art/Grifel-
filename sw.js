/* Грифель: офлайн-кэш. Сначала отдаём сохранённую копию, в фоне проверяем обновление. */
const CACHE = 'grifel-v2';
const BUILD = '2bbc2bc4';
const CORE = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const OPT = ["pdf.min.mjs", "pdf.worker.min.mjs", "FoxitDingbats.pfb", "FoxitFixed.pfb", "FoxitFixedBold.pfb", "FoxitFixedBoldItalic.pfb", "FoxitFixedItalic.pfb", "FoxitSerif.pfb", "FoxitSerifBold.pfb", "FoxitSerifBoldItalic.pfb", "FoxitSerifItalic.pfb", "FoxitSymbol.pfb", "LiberationSans-Bold.ttf", "LiberationSans-BoldItalic.ttf", "LiberationSans-Italic.ttf", "LiberationSans-Regular.ttf", "jbig2.wasm", "openjpeg.wasm", "qcms_bg.wasm"]; /* чтение PDF: если какого-то файла нет, остальное приложение всё равно работает офлайн */
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' })));
    await Promise.all(OPT.map(u => c.match(u).then(hit => hit || c.add(u)).catch(() => {})));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function refresh(req, cache, cached, nav) {
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (!res || !res.ok) return res;
    const copy = res.clone();
    if (nav && cached) {
      const [a, b] = await Promise.all([cached.clone().text(), res.clone().text()]);
      if (a !== b) (await self.clients.matchAll()).forEach(c => c.postMessage('updated'));
    }
    await cache.put(nav ? './' : req, copy);
    return res;
  } catch (_) { return null; }
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const nav = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(nav ? './' : req, { ignoreSearch: true });
    if (cached) { if (nav || !/\.(mjs|wasm|pfb|ttf)$/.test(new URL(req.url).pathname)) e.waitUntil(refresh(req, cache, cached, nav)); return cached; }
    return (await refresh(req, cache, null, nav)) || new Response('Нет сети', { status: 503 });
  })());
});
