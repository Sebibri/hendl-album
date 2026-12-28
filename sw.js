// Macht die App ohne Internet nutzbar. Bei Änderungen an der App die Nummer erhöhen.
const V='hendl-4', FILES=['./','index.html','app.css','app.js','manifest.webmanifest','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==V&&n!=='fonts').map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  // Schriften und Kartenprogramm ändern sich nie: zuerst Speicher. Kartenbilder und Suche laufen immer direkt.
  const fix=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)||u.hostname==='unpkg.com';
  if(!fix&&u.origin!==location.origin)return;
  const net=()=>fetch(e.request,fix?{}:{cache:'no-cache'}).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();e.waitUntil(caches.open(fix?'fonts':V).then(s=>s.put(e.request,c)))}return r});
  // Eigene Dateien: zuerst Netz, sonst Speicher.
  e.respondWith(fix?caches.match(e.request).then(r=>r||net()):net().catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))));
});
