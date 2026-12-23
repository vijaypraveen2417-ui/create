// Network first, so updates arrive at once; the saved copy is used offline.
const CACHE='planner27-v6';
const FILES=['./','index.html','css/style.css','js/config.js','js/util.js','js/store.js','js/sync.js','js/whoop.js','js/views.js','js/athlete.js','js/meal.js','js/app.js','vendor/supabase.js','manifest.webmanifest','icons/icon.svg','icons/icon-192.png','fonts/gabarito-latin-wght-normal.woff2','fonts/instrument-sans-latin-wght-normal.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('planner27-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin) return;
  e.respondWith(fetch(e.request).then(r=>{ if(r.ok&&!u.search){ const c=r.clone(); e.waitUntil(caches.open(CACHE).then(k=>k.put(e.request,c))); } return r; })
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())));
});
