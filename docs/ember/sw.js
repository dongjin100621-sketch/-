'use strict';
/* 오프라인에서도 열리도록 앱 파일을 보관한다. tools/build_pwa.py ember 가 VERSION과 목록을 갱신한다. */
const VERSION = 'ember-267d79af';
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/style.css", "js/animals.js", "js/arts.js", "js/caravan.js", "js/combat.js", "js/core.js", "js/data.js", "js/data2.js", "js/empire.js", "js/env.js", "js/faith.js", "js/health.js", "js/input.js", "js/jobs.js", "js/magic.js", "js/main.js", "js/manage.js", "js/martial.js", "js/pawnart.js", "js/pawns.js", "js/planet.js", "js/production.js", "js/realm.js", "js/render.js", "js/render2.js", "js/social.js", "js/story.js", "js/story2.js", "js/ui.js", "js/ui10.js", "js/ui2.js", "js/ui3.js", "js/ui4.js", "js/ui5.js", "js/ui6.js", "js/ui7.js", "js/ui8.js", "js/ui9.js", "js/world.js", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "fonts/glyph-a.woff2", "fonts/glyph-b.woff2"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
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
