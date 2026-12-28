'use strict';
const root=new URL(self.registration.scope),url=p=>new URL(p,root).href;
const cacheName='emos15-shell-'+root.pathname;
const pending=new Map();
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheName);
 await c.addAll(['./offline.html','./emos192.png','./emos512.png'].map(url));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method==='POST'&&r.url===url('share15')){
  e.respondWith((async()=>{
   const id=crypto.randomUUID();
   let payload;
   try{
    const f=await r.formData(),file=f.get('file');
    if(file?.size>15*1024*1024||file?.size&&!/\.pdf$/i.test(file.name))throw Error();
    payload={text:['title','text','url'].map(k=>String(f.get(k)||'')).join('\n').trim().slice(0,200000),file:file?.size?file:null};
   }catch{payload={error:'Share text or one PDF up to 15 MB.'}}
   pending.set(id,{payload,until:Date.now()+120000});setTimeout(()=>pending.delete(id),120000);
   return Response.redirect(url('./?emosShare='+id),303);
  })());return
 }
 if(r.method!=='GET'||!r.url.startsWith(root.href))return;
 if(r.mode==='navigate')e.respondWith(fetch(r).catch(()=>caches.match(url('offline.html'))));
 else if([url('emos192.png'),url('emos512.png')].includes(r.url))e.respondWith(caches.match(r).then(hit=>hit||fetch(r)));
});
self.addEventListener('message',e=>{
 if(e.data?.type!=='emos-receive'||!e.source?.url.startsWith(root.href)||!e.ports[0])return;
 const x=pending.get(e.data.id);pending.delete(e.data.id);
 e.ports[0].postMessage(x&&x.until>Date.now()?x.payload:{error:'Shared item expired. Please share it again.'});
});
