// The app uses the network for all authenticated content. Only top-level navigations
// receive an offline message; API responses, drafts and models never enter an HTTP cache here.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      !request.url.startsWith(self.registration.scope)) return;
  const path=new URL(request.url).pathname.slice(new URL(self.registration.scope).pathname.length);
  const home=self.registration.scope+(/^guest(?:-help|-privacy|-terms)?[.]html$/.test(path)?'guest.html':'');
  event.respondWith(fetch(request, {cache:'no-cache'}).catch(() => new Response(
    '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>オフライン | 3D MUSEUM</title><main><h1>オフラインです</h1><p><a href="">このページを再読み込み</a></p><p>インターネットに接続してから作品一覧を開いてください。</p><a href="' +
      home + '">作品一覧を開く</a></main></html>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});

// Navigation handoffs live only in this worker, for one account-page navigation.
const handoffs=new Map();
const scope=self.registration.scope;
const sourcePages=['','index.html','gallery.html','upload.html','edit.html','account.html'].map(page=>new URL(page,scope).pathname);
const passivePages=['help.html','privacy.html','terms.html','share.html'].map(page=>new URL(page,scope).pathname);
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
  const source=event.source, m=event.data, port=event.ports[0];
  if(source?.type!=='window' || !source.url || !m)return;
  const url=new URL(source.url),account=new URL('account.html',scope);
  if(url.origin!==account.origin)return;
  if(m.type==='account-forget' && [...sourcePages,account.pathname].includes(url.pathname)){
    for(const offer of handoffs.values())offer.finish();
    return;
  }
  if(m.type==='museum-handoff-ready' && (sourcePages.includes(url.pathname) || passivePages.includes(url.pathname))){port?.postMessage(m.version===2?'ready-v2':'ready');return;}
  if(!/^[a-f0-9-]{36}$/.test(m.key))return;
  const now=Date.now();
  if(m.type==='account-pass' && port && passivePages.includes(url.pathname)){
    const offer=handoffs.get(m.key);
    if(!offer || (offer.destination && offer.destination!==url.pathname) || offer.expiresAt<=now || now-offer.lastActivity>=900000){port.postMessage(false);return;}
    offer.destination=null;
    offer.lastActivity=Math.max(offer.lastActivity,Math.min(m.lastActivity || 0,now));
    offer.extend();
    port.postMessage(true);return;
  }
  if(m.type==='account-offer' && sourcePages.includes(url.pathname)){
    if(typeof m.token!=='string' || !m.token || !Number.isFinite(m.expiresAt) || m.expiresAt<=now || !Number.isFinite(m.lastActivity) || now-m.lastActivity>=900000 || handoffs.has(m.key)){port?.postMessage(false);return;}
    event.waitUntil(new Promise(resolve=>{
      const finish=()=>{clearTimeout(timer);handoffs.delete(m.key);resolve();};
      let timer=setTimeout(finish,120000);
      const extend=()=>{clearTimeout(timer);timer=setTimeout(finish,Math.min(900000,m.expiresAt-Date.now()));};
      for(const previous of handoffs.values())if(previous.client===source.id)previous.finish();
      handoffs.set(m.key,{client:source.id,extend,driveAccess:m.driveAccess===true,destination:m.destination,token:m.token,expiresAt:m.expiresAt,lastActivity:m.lastActivity,finish});
      port?.postMessage(true);
    }));
  }else if(m.type==='account-take' && port && sourcePages.includes(url.pathname)){
    const offer=handoffs.get(m.key);
    if(!offer || offer.destination && offer.destination!==url.pathname){port.postMessage(false);return;}
    offer.finish();
    port.postMessage(offer.expiresAt>now && now-offer.lastActivity<900000?{token:offer.token,driveAccess:offer.driveAccess,expiresAt:offer.expiresAt,lastActivity:offer.lastActivity}:null);
  }else port?.postMessage(false);
});
