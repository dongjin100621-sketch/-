'use strict';
/* 앱 파일을 보관해 다시 열 때 빨리 뜨게 한다. 위성 영상 타일은 브라우저 캐시(7일)에 맡긴다.
   VERSION과 SHELL은 tools/build_pwa.py 가 채운다. */
const VERSION = 'geo-feb78253';
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/style.css", "js/globe.js", "js/quiz.js", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];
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
  if (url.origin !== location.origin) return;           // 영상 타일·CDN은 그대로 네트워크로
  // 네트워크 우선, 실패하면 보관본 (수정 사항이 바로 반영되도록)
  e.respondWith(fetch(req).then(r => {
    const copy = r.clone();
    caches.open(VERSION).then(c => c.put(req, copy));
    return r;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
});
