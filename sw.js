/* sw.js — lets Just Us install like an app and open fast.
   Our own files: network first (always the newest version when online), cache as a fallback offline.
   Fonts and the MQTT library from CDNs: cache first. Broker traffic (wss) never passes through here. */
const CACHE='justus-v24';
const SHELL=['./','index.html','css/base.css','css/admin.css','css/us.css','css/story.css','css/notes.css','css/look.css','css/elegant.css','css/fun.css','js/icons.js','js/core.js','js/net.js','js/app.js','js/vault.js','js/us.js','js/story.js','js/notes.js','js/look.js','js/admin.js','js/together.js','js/music.js','js/shell.js','js/dates.js','js/care.js','manifest.webmanifest','icons/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{}).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin===location.origin){
  e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));
  return}
 if(/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|unpkg\.com/.test(u.host)){
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res})))}
});
