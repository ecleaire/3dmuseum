// The app uses the network for all authenticated content. Only top-level navigations
// receive an offline message; API responses, drafts and models never enter an HTTP cache here.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>オフライン | 3D MUSEUM</title><main><h1>オフラインです</h1><p>インターネットに接続してから作品一覧を開いてください。</p><a href="' +
      self.registration.scope + '">作品一覧を開く</a></main></html>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
