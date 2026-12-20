const CACHE='bleibfit-ernaehrung-v55.2';const ASSETS=['./','./index.html','./manifest.webmanifest','./icon.svg','./bleibfit-logo.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('bleibfit-ernaehrung-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin)return;
 const isDocument=req.mode==='navigate'||url.pathname.endsWith('/index.html')||url.pathname.endsWith('/bleibfit-ernaehrung/');
 if(isDocument){
  e.respondWith(fetch(req,{cache:'no-store'}).then(response=>{
   if(response.ok){const copy=response.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put('./index.html',copy)))}
   return response;
  }).catch(async()=>await caches.match('./index.html')||await caches.match(req)));
  return;
 }
 e.respondWith(caches.match(req).then(c=>c||fetch(req).then(response=>{
  if(response.ok)e.waitUntil(caches.open(CACHE).then(c=>c.put(req,response.clone())));
  return response;
 })));
});