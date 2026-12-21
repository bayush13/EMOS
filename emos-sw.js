'use strict';
// Data kiriman hanya berada di memori sementara. Tidak ada cache akun, PDF atau permintaan Supabase.
const base=self.registration.scope,target=new URL('terima-emos',base).href,waiting=new Map();
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const r=event.request;
 if(r.method!=='POST'||r.url!==target)return;
 let finish;
 const done=new Promise(ok=>finish=ok);
 event.waitUntil(done);
 event.respondWith((async()=>{
  const id=crypto.randomUUID(),redirect=new URL('./',base);
  redirect.searchParams.set('emosShare',id);
  let body;
  try{
   if(r.mode!=='navigate'||r.headers.get('Sec-Fetch-Site')==='cross-site'||(r.headers.get('Origin')&& !['null',self.location.origin].includes(r.headers.get('Origin'))))throw Error('Bagikan melalui menu Android.');
   if(Number(r.headers.get('content-length'))>6000000||waiting.size>=5)throw Error('Bagikan satu dokumen kecil setiap kali.');
   const fields=await r.formData(),files=[...fields.values()].filter(f=>typeof f!=='string'&&f.size);
   if(files.length>1||files[0]?.size>5242880)throw Error('Pilih satu PDF atau teks hingga 5 MB.');
   const text=String(fields.get('text')||'').trim();
   if(!files.length&&text.length>150000)throw Error('Teks terlalu panjang. Bagikan satu detail saja.');
   body=files.length?{file:files[0]}:{text:text||String(fields.get('title')||'').trim()};
  }catch(e){body={error:e.message||'Gagal membaca kiriman.'}}
  const timer=setTimeout(()=>{waiting.delete(id);finish()},90000);
  waiting.set(id,{body,end:()=>{clearTimeout(timer);waiting.delete(id);finish()}});
  return Response.redirect(redirect.href,303);
 })());
});
self.addEventListener('message',event=>{
 if(event.data?.type!=='emos-receive'||!event.ports[0]||!event.source?.url)return;
 const source=new URL(event.source.url),id=event.data.id;
 if(source.origin!==self.location.origin||source.pathname!==new URL(base).pathname||source.searchParams.get('emosShare')!==id)return;
 const entry=waiting.get(id);
 event.ports[0].postMessage(entry?.body||{error:'Kiriman kedaluwarsa. Bagikan ulang dari Eiger Care.'});
 entry?.end();
});
