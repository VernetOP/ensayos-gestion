importScripts('config.js?v=2');
const C='ensayos-v5';
const BASE=['./','index.html','app.js?v=5','config.js?v=2','manifest.json?v=2','logo-ensayos.jpg','icon-v2-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r;}).catch(()=>caches.match(e.request)));
});
// Notificaciones: el aviso llega vacío y aquí se pide el texto al servidor
self.addEventListener('push',e=>{e.waitUntil((async()=>{
  let l=[];
  try{const s=await self.registration.pushManager.getSubscription();
    const r=await fetch(self.ENS_API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({a:'novedades',e:s.endpoint})});l=(await r.json()).l||[];}catch(x){}
  if(!l.length)l=[{t:'ENSAYOS Gestión',b:'Tienes una novedad en la app.',ir:''}];
  for(const n of l)await self.registration.showNotification(n.t,{body:n.b,icon:'icon-v2-192.png',badge:'badge-v2.png',lang:'es',tag:n.t+n.b,data:{ir:n.ir}});
  for(const c of await clients.matchAll({type:'window'}))c.postMessage({nuevo:l[l.length-1].t+'.'});
})());});
self.addEventListener('notificationclick',e=>{e.notification.close();const ir=(e.notification.data||{}).ir||'';e.waitUntil((async()=>{
  const v=await clients.matchAll({type:'window'});
  if(v.length){await v[0].focus();if(ir)v[0].postMessage({ir});return;}
  await clients.openWindow('./'+(ir?'#ir='+ir:''));
})());});
