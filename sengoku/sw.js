'use strict';
/* 오프라인에서도 열리도록 앱 파일을 보관한다. tools/build_pwa.py sengoku 가 VERSION과 목록을 갱신한다. */
const VERSION = 'sengoku-6d0f01df';
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/style.css", "js/balance.js", "js/data.js", "js/events.js", "js/farm.js", "js/farmbld.js", "js/gibang.js", "js/icons.js", "js/main.js", "js/map.js", "js/map3d.js", "js/map3d_jp.js", "js/mapdata.js", "js/office.js", "js/portrait.js", "js/rule.js", "js/sim.js", "js/social.js", "js/socialui.js", "js/terraindata.js", "js/ui.js", "js/war.js", "js/warui.js", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "img/terrain/height.png", "img/terrain/landmask.png", "img/terrain/regionid.png", "img/terrain/relief.webp", "img/terrain/relief_s.webp", "img/terrain/wide.webp"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sengoku-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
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
