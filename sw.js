'use strict';
var C='wordhorse-v1',D='wordhorse-dict-v1';
var SHELL=['./','index.html','styles.css','app.js','view.js','manifest.json','icon.png','discover.json'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(SHELL.map(function(u){return new Request(u,{cache:'reload'})}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(n){return n!==C&&n!==D}).map(function(n){return caches.delete(n)}))}).then(function(){return self.clients.claim()}).then(function(){fill()}))});
function fill(){return caches.open(D).then(function(c){return'abcdefghijklmnopqrstuvwxyz'.split('').reduce(function(p,l){return p.then(function(){var u='dict/'+l+'.json';return c.match(u).then(function(h){return h||c.add(u)})}).catch(function(){})},Promise.resolve())})}
self.addEventListener('message',function(e){if(e.data==='dict')e.waitUntil(fill())});
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(u.pathname.indexOf('/dict/')>=0){e.respondWith(caches.open(D).then(function(c){return c.match(e.request).then(function(h){return h||fetch(e.request).then(function(r){if(r.ok)c.put(e.request,r.clone());return r})})}));return}
  var page=e.request.mode==='navigate';
  e.respondWith(caches.open(C).then(function(c){return c.match(page?'index.html':e.request,{ignoreSearch:true}).then(function(h){
    var net=fetch(page?new Request('index.html',{cache:'no-cache'}):new Request(e.request,{cache:'no-cache'})).then(function(r){if(r.ok)c.put(page?'index.html':e.request,r.clone());return r});
    if(h){e.waitUntil(net.catch(function(){}));return h}return net;
  })}));
});
