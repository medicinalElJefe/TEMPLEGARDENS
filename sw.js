const CACHE="ttg-final-v2";
const ASSETS=[
  "./",
  "./index.html",
  "./manifest.json",
  "./core.js",
  "./ui.js",
  "./sw.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];
self.addEventListener("install",(e)=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));});
self.addEventListener("activate",(e)=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.map(k=>k!==CACHE?caches.delete(k):null))));});
self.addEventListener("fetch",(e)=>{
  e.respondWith(
    caches.match(e.request).then(resp=> resp || fetch(e.request).then(net=>{
      const copy=net.clone(); caches.open(CACHE).then(c=>c.put(e.request, copy)).catch(()=>{});
      return net;
    }).catch(()=>resp))
  );
});
