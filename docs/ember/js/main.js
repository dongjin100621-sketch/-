/* 변경의 불씨 — 시작·반복: 저장/불러오기, 게임 루프(속도별 틱), 자동 저장 */
(function () {
'use strict';
const G = globalThis.G;
const UI = G.UI, R = G.R;
const KEY = 'ember-save-v1';
const TPS = [0, 30, 90, 240];

G.loadRaw = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
G.saveGame = function () {
  if (!G.S || G.S.over === 'lost') return false;
  try { localStorage.setItem(KEY, G.serialize()); return true; } catch (e) { G.msg('저장하지 못했습니다(저장 공간 부족?): ' + e.message, 'bad'); return false; }
};
G.loadGame = function () {
  const raw = G.loadRaw(); if (!raw) return false;
  try { G.deserialize(raw); return true; } catch (e) { console.error(e); alert('저장 파일을 읽지 못했습니다: ' + e.message); return false; }
};
G.exportSave = function () {
  const s = G.serialize();
  return btoa(unescape(encodeURIComponent(s)));
};
G.importSave = function (str) {
  const s = decodeURIComponent(escape(atob(str.replace(/\s+/g, ''))));
  G.deserialize(s);
  G.saveGame();
};

let running = false, last = 0, acc = 0, lastSave = 0;
G.startHud = function () {
  document.getElementById('title').hidden = true;
  document.getElementById('hud').hidden = false;
  UI.sel = []; UI.tool = null; UI.sub = null; UI.letterQ = []; UI.paused = false; UI.speed = 1; UI.msgs = [];
  R.resetMap();
  const cs = G.colonists();
  R.center(cs.length ? G.ptile(cs[0]) : G.S.start); R.cam.z = innerWidth < 700 ? 0.95 : 1.15;
  for (const l of G.S.letters) if (!l.read && l.choices && !l.done) UI.letterQ.push(l.id);
  const intro = G.S.letters.find(l => l.title === '변경에 도착' && !l.read);
  UI.refresh(true);
  if (intro) UI.openLetter(intro);
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
};
G.stopGame = function () {
  if (G.S && G.S.over !== 'lost') G.saveGame();
  running = false;
  document.getElementById('hud').hidden = true;
};
function loop(now) {
  if (!running) return;
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  G.panKeys(dt);
  if (!UI.paused && !(UI.modalOpen && !UI.modalKind) && G.S.over !== 'lost') {
    acc += dt * TPS[UI.speed];
    let n = Math.floor(acc); acc -= n;
    const t0 = performance.now();
    let ran = 0;
    while (n-- > 0) {
      G.simTick(); ran++;
      if (performance.now() - t0 > 24) { acc = 0; break; }
    }
  } else acc = 0;
  R.draw(UI);
  UI.refresh(false);
  if (now - lastSave > 30000) { lastSave = now; G.saveGame(); }
  requestAnimationFrame(loop);
}
G.onHour = function () { UI.lastSlow = 0; };

window.addEventListener('pagehide', () => { if (running) G.saveGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && running) G.saveGame(); });

function boot() {
  try { UI.autoPause = localStorage.getItem('ember-autopause') !== '0'; } catch (e) {}
  R.init(document.getElementById('cv'));
  G.initInput();
  UI.title();
}
boot();
})();
