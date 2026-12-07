const CACHE='danduong-2.0.2';
const SHELL=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png','./icon-180.png','./vendor/piper-phonemize.js',
 'https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.js','https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.css'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).catch(()=>{}));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const u=e.request.url;
  if(e.request.method!=='GET')return;
  // chỉ lưu vỏ app; bản đồ/tìm đường luôn lấy mới từ mạng
  if(SHELL.some(s=>u.endsWith(s.replace('./','/'))||u===s)||u.includes('maplibre-gl@')){
    e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request)));
  }
});
