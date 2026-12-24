'use strict';
/* 게임 파일을 보관하고, 한 번 다녀온 땅의 조각도 얼마간 남겨 다시 갈 때 빨리 열리게 한다.
   목록과 VERSION 은 tools/build_pwa.py 가 갱신한다. */
const VERSION = 'ilpil-cbfe8e53';
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/style.css", "js/build.js", "js/crew.js", "js/drift.js", "js/flight.js", "js/geo.js", "js/hamlet.js", "js/hand.js", "js/hero.js", "js/house.js", "js/ink.js", "js/landworker.js", "js/leaf.js", "js/life.js", "js/main.js", "js/map.js", "js/meadow.js", "js/mesh.js", "js/mvt.js", "js/pace.js", "js/places.js", "js/png.js", "js/props.js", "js/rampart.js", "js/region.js", "js/rocktex.js", "js/sat.js", "js/sculpt.js", "js/sky.js", "js/soil.js", "js/song.js", "js/songborder.js", "js/songdata.js", "js/songkit.js", "js/songworld.js", "js/sound.js", "js/stroke.js", "js/terrain.js", "js/three.module.min.js", "js/town.js", "js/trees.js", "js/ui.js", "js/util.js", "js/view.js", "icons/apple-touch-icon.png", "icons/favicon-32.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "fonts/batang-bold.woff2", "fonts/batang.woff2", "fonts/brush.woff2"];
const LAND = 'ilpil-land', KEEP = 1300;

self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((f) => c.add(f).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('ilpil-') && k !== VERSION && k !== LAND).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
let n = 0;
async function land(req) {
  const c = await caches.open(LAND), m = await c.match(req.url); if (m) return m;
  const r = await fetch(req); if (r.ok) { c.put(req.url, r.clone()).catch(() => {}); if (++n % 60 === 0) c.keys().then((k) => k.slice(0, Math.max(0, k.length - KEEP)).forEach((q) => c.delete(q))); } return r;
}
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return; const url = new URL(req.url);
  if (url.pathname.startsWith('/elevation-tiles-prod/') || url.hostname === 'tiles.maps.eox.at' || (url.hostname === 'tiles.openfreemap.org' && url.pathname.endsWith('.pbf'))) { e.respondWith(land(req)); return; }
  if (url.hostname === 'tiles.openfreemap.org') { e.respondWith(fetch(req).then((r) => { if (r.ok) { const k = r.clone(); caches.open(LAND).then((c) => c.put(req.url, k)); } return r; }).catch(() => caches.match(req.url).then((m) => m || Response.error()))); return; }
  if (url.origin !== location.origin) return;
  const put = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return r; };
  if (/\/(fonts|icons)\//.test(url.pathname)) e.respondWith(caches.match(req).then((m) => m || fetch(req).then(put)));
  else e.respondWith(fetch(req).then(put).catch(() => caches.match(req, { ignoreSearch: true }).then((m) => m || caches.match('index.html'))));
});
