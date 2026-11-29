const CACHE_NAME = 'grizzly-blog-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  // 自动清理旧版本缓存（包括此前被时间戳污染的 ivy-blog-v1）
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 仅处理同源请求；跳过后台管理、带查询参数的请求及 HTML 文档导航
  // HTML 交由浏览器原生 HTTP 协商缓存与 Cloudflare Pages 处理，避免影响 bfcache
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/admin') ||
    url.search !== '' ||
    request.mode === 'navigate' ||
    request.destination === 'document'
  ) {
    return;
  }

  // 仅对带内容指纹的 /assets/ 和静态图片 /images/ 使用 Cache-First
  const isImmutableAsset =
    url.pathname.startsWith('/assets/') || url.pathname.startsWith('/images/');
  if (!isImmutableAsset) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      });
    })
  );
});
