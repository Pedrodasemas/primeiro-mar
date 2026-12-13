const C="primeiro-mar-v2",F=["./","./index.html","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok&&(new URL(e.request.url).origin===location.origin||/fonts\.(googleapis|gstatic)/.test(e.request.url)))caches.open(C).then(c=>c.put(e.request,n.clone()));return n.clone()}).catch(()=>caches.match("./index.html"))))});
