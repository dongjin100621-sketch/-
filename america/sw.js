'use strict';
/* 오프라인에서도 열리도록 앱 파일을 보관한다. tools/build_pwa.py america 가 VERSION과 목록을 갱신한다. */
const VERSION = 'america-ae96cbae';
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/style.css", "js/biz.js", "js/content.js", "js/data.js", "js/data2.js", "js/events.js", "js/fin.js", "js/history.js", "js/icons.js", "js/main.js", "js/map.js", "js/mapdata.js", "js/mgmt.js", "js/national.js", "js/outliner.js", "js/person.js", "js/personui.js", "js/pop.js", "js/popui.js", "js/regions.js", "js/sim.js", "js/techtree.js", "js/trade.js", "js/ui.js", "js/worlddata.js", "js/worldmap.js", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('america-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // 네트워크 우선, 실패하면 보관본
    e.respondWith(fetch(req).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(req, copy));
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(req, copy));
      return r;
    }).catch(() => m)));
  }
});
