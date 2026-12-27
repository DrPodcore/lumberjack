/* Keeps Lumberjack working with no signal: fresh files when online, the saved copy when not. */
var PRE="lumberjack-",CACHE=PRE+"v1";
var FILES=["./","app.js","manifest.webmanifest","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","fonts/alfa-slab-one-latin-400-normal.woff2","fonts/barlow-latin-400-normal.woff2","fonts/barlow-latin-600-normal.woff2","fonts/barlow-latin-700-normal.woff2","fonts/barlow-condensed-latin-600-normal.woff2","fonts/barlow-condensed-latin-700-normal.woff2"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(FILES)}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(n){return n.indexOf(PRE)===0&&n!==CACHE}).map(function(n){return caches.delete(n)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){
  var r=e.request;if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(function(c){
    var hit=c.match(r.mode==="navigate"?"./":r,{ignoreSearch:true});
    var net=fetch(r).then(function(x){if(x.ok)c.put(r.mode==="navigate"?"./":r,x.clone());return x});
    var slow=new Promise(function(ok){setTimeout(ok,3000)}).then(function(){return hit}).then(function(h){return h||net});
    net.catch(function(){});
    return Promise.race([net,slow]).catch(function(){return hit.then(function(h){return h||Response.error()})});
  }));
});
