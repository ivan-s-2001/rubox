const C="rubox-shell-v3";const urls=["/","/play","/style.css","/app.js","/manifest.webmanifest","/icon.svg","/assets/shursh.webp","/assets/spoil-cover.webp","/assets/year-cover.webp","/assets/wave-cover.webp","/games/spoil.js","/games/year.js","/games/wave.js","/games/common.js"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(urls))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==C).map(k=>caches.delete(k))))));
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).pathname.startsWith("/api/"))return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request).then(r=>r||caches.match("/play"))))});
