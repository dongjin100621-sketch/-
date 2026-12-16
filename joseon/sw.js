'use strict';
/* 오프라인에서도 열리도록 앱 파일을 보관한다. tools/build_pwa.py joseon 가 VERSION과 목록을 갱신한다. */
const VERSION = 'joseon-18c5c85c';
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/style.css", "js/balance.js", "js/data.js", "js/events.js", "js/farm.js", "js/farmbld.js", "js/gibang.js", "js/icons.js", "js/main.js", "js/map.js", "js/map3d.js", "js/mapdata.js", "js/office.js", "js/portrait.js", "js/sim.js", "js/social.js", "js/socialui.js", "js/terraindata.js", "js/ui.js", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "img/f_baby.webp", "img/f_child0.webp", "img/f_child1.webp", "img/f_child2.webp", "img/f_gi0.webp", "img/f_gi1.webp", "img/f_gi2.webp", "img/f_maid0.webp", "img/f_maid1.webp", "img/f_maid2.webp", "img/f_wife_m0.webp", "img/f_wife_m1.webp", "img/f_wife_m2.webp", "img/f_wife_o0.webp", "img/f_wife_o1.webp", "img/f_wife_o2.webp", "img/f_wife_y0.webp", "img/f_wife_y1.webp", "img/f_wife_y2.webp", "img/m_baby.webp", "img/m_child0.webp", "img/m_child1.webp", "img/m_child2.webp", "img/m_gwan_m0.webp", "img/m_gwan_m1.webp", "img/m_gwan_m2.webp", "img/m_gwan_o0.webp", "img/m_gwan_o1.webp", "img/m_gwan_o2.webp", "img/m_gwan_y0.webp", "img/m_gwan_y1.webp", "img/m_gwan_y2.webp", "img/m_mu0.webp", "img/m_mu1.webp", "img/m_mu2.webp", "img/m_seon_m0.webp", "img/m_seon_m1.webp", "img/m_seon_m2.webp", "img/m_seon_o0.webp", "img/m_seon_o1.webp", "img/m_seon_o2.webp", "img/m_seon_y0.webp", "img/m_seon_y1.webp", "img/m_seon_y2.webp", "img/terrain/height.png", "img/terrain/landmask.png", "img/terrain/regionid.png", "img/terrain/relief.webp", "img/terrain/relief_s.webp", "img/terrain/wide.webp", "modern/index.html", "modern/css/style.css", "modern/js/biz.js", "modern/js/content.js", "modern/js/data.js", "modern/js/data2.js", "modern/js/events.js", "modern/js/fin.js", "modern/js/history.js", "modern/js/main.js", "modern/js/map.js", "modern/js/mapdata.js", "modern/js/mgmt.js", "modern/js/national.js", "modern/js/pop.js", "modern/js/popui.js", "modern/js/regions.js", "modern/js/sim.js", "modern/js/trade.js", "modern/js/ui.js", "modern/js/worlddata.js", "modern/js/worldmap.js"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('joseon-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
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
