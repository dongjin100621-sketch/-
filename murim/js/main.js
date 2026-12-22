import { THREE, clamp, damp, dampAng, lerp, angDiff } from './util.js';
import { World } from './world.js';
import { Fx, Post } from './fx.js';
import { G, Player, newState, updateFoes, updateShots, clearFoes } from './game.js';
import { UI } from './ui.js';
import * as Story from './story.js';
import { PLACE } from './data.js';
import { initSound, play, Snd, volume, hush } from './sound.js';

const $ = (s) => document.querySelector(s), KEY = 'murim.save.v1', OPT = 'murim.opt.v1', url = new URLSearchParams(location.search);
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 공간이 막힌 브라우저 */ } };
G.touch = matchMedia('(pointer:coarse)').matches || url.has('touch'); document.body.classList.toggle('touch', G.touch);
G.opt = { q: G.touch ? 'mid' : 'high', sens: 1, shake: true, snd: true, ...read(OPT) }; if (url.get('q')) G.opt.q = url.get('q'); Snd.on = G.opt.snd;
const Q = { low: { shadow: 0, dense: .45, msaa: 0, pr: .9 }, mid: { shadow: 1024, dense: .8, msaa: 2, pr: 1.25 }, high: { shadow: 2048, dense: 1, msaa: 4, pr: 1.75 } }[G.opt.q];
let R, post, pr; const cam = G.cam = new THREE.PerspectiveCamera(55, 1, .15, 1400), scene = G.scene = new THREE.Scene();
const C = { yaw: Math.PI, pitch: .16, d: 5.4, dist: 5.4, t: new THREE.Vector3(), fov: 55 };

/* ── 입력 ── */
const K = {}, I = G.input = { x: 0, y: 0, block: false, sprint: false, glide: false, jx: 0, jy: 0, dir() { let x = this.jx, y = this.jy; if (K.KeyD || K.ArrowRight) x++; if (K.KeyA || K.ArrowLeft) x--; if (K.KeyW || K.ArrowUp) y++; if (K.KeyS || K.ArrowDown) y--; const l = Math.min(1, Math.hypot(x, y)); return { l, yaw: C.yaw - Math.atan2(x, y) }; } };
const press = (b) => { if (G.mode === 'play') G.player.press(b); };
const lockOn = () => { const P = G.player; P.lock = P.lock ? null : P.target(20); if (P.lock) play('ui'); };
const interact = () => { if (G.mode === 'dialog') G.ui.adv(); else if (G.mode === 'play' && G.near && G.player.ground && !G.player.busy) G.near.run(); };
const look = (dx, dy) => { const s = .0024 * G.opt.sens; C.yaw -= dx * s; C.pitch = clamp(C.pitch + dy * s, -.65, 1.2); C.man = 1.6; };
addEventListener('keydown', (e) => {
  if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); if (e.repeat) return; K[e.code] = true; if (G.mode === 'title') return;
  if (e.code === 'Tab' || e.code === 'KeyM' || e.code === 'Escape') { if (['play', 'menu'].includes(G.mode)) G.toggleMenu(); return; }
  if (G.mode === 'dialog') { if (['Space', 'Enter', 'KeyF'].includes(e.code)) G.ui.adv(); const n = +e.key; if (n) G.ui.pickOpt(n - 1); return; }
  const m = { Space: 'jump', KeyE: 'heavy', KeyJ: 'light', KeyK: 'heavy', Digit1: 'wave', Digit2: 'whirl', Digit3: 'flash', KeyR: 'potion' }[e.code]; if (m) press(m);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { I.sprint = true; press('dodge'); } if (e.code === 'KeyQ') lockOn(); if (e.code === 'KeyF') interact(); if (e.code === 'KeyL') I.block = true; if (e.code === 'Space') I.glide = true;
});
addEventListener('keyup', (e) => { K[e.code] = false; if (e.code.startsWith('Shift')) I.sprint = false; if (e.code === 'Space') I.glide = false; if (e.code === 'KeyL') I.block = false; });
addEventListener('blur', () => { for (const k in K) K[k] = false; I.sprint = I.block = I.glide = false; });
const cv = $('#cv'); cv.addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('contextmenu', (e) => e.preventDefault());
const grab = () => { if (!G.touch && document.pointerLockElement !== cv) { const p = cv.requestPointerLock?.(); p?.catch?.(() => {}); } };
cv.addEventListener('mousedown', (e) => { if (G.touch || G.mode !== 'play') return; const held = document.pointerLockElement === cv; grab(); if (!held && !url.has('nolock')) return; if (e.button === 0) press('light'); if (e.button === 2) I.block = true; if (e.button === 1) lockOn(); });
addEventListener('mouseup', (e) => { if (e.button === 2) I.block = false; });
addEventListener('mousemove', (e) => { if (document.pointerLockElement === cv && G.mode === 'play') look(e.movementX, e.movementY); });
addEventListener('wheel', (e) => { if (G.mode === 'play') C.d = clamp(C.d + Math.sign(e.deltaY) * .5, 3, 9); }, { passive: true });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play' && !G.touch && G.wasLock) G.toggleMenu(); G.wasLock = !!document.pointerLockElement; });
document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden && G.mode === 'play') G.toggleMenu(); });
/* 손가락: 왼쪽은 이동, 오른쪽은 시점 */
{ let mv = null, lk = null; const st = $('#stick'), nub = $('#stick i');
  cv.addEventListener('pointerdown', (e) => { if (!G.touch || G.mode !== 'play') return; cv.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * .42 && !mv) { mv = { id: e.pointerId, x: e.clientX, y: e.clientY }; st.style.left = e.clientX + 'px'; st.style.top = e.clientY + 'px'; st.classList.add('on'); } else if (!lk) lk = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointermove', (e) => { if (mv?.id === e.pointerId) { const dx = e.clientX - mv.x, dy = e.clientY - mv.y, l = Math.hypot(dx, dy), k = Math.min(1, l / 56); I.jx = l ? dx / l * k : 0; I.jy = l ? -dy / l * k : 0; I.sprint = l > 74; st.classList.toggle('run', I.sprint); nub.style.transform = `translate(${I.jx * 56}px,${-I.jy * 56}px)`; } else if (lk?.id === e.pointerId) { look((e.clientX - lk.x) * 2.3, (e.clientY - lk.y) * 2); lk.x = e.clientX; lk.y = e.clientY; } });
  const up = (e) => { if (mv?.id === e.pointerId) { mv = null; I.jx = I.jy = 0; I.sprint = false; st.classList.remove('on', 'run'); nub.style.transform = ''; } if (lk?.id === e.pointerId) lk = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  document.querySelectorAll('#pad button').forEach((b) => { const k = b.dataset.k; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('dn'); if (k === 'block') I.block = true; else if (k === 'lock') lockOn(); else { if (k === 'jump') I.glide = true; press(k); } }); const u = () => { b.classList.remove('dn'); if (k === 'block') I.block = false; if (k === 'jump') I.glide = false; }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointerleave', u); }); }
$('#near').onclick = interact; $('#bMenu').onclick = () => G.toggleMenu();

/* ── 흐름 ── */
G.enter = (m) => { G.mode = m; document.body.dataset.mode = m; if (m !== 'play') { I.jx = I.jy = 0; I.block = false; if (document.pointerLockElement) { G.wasLock = false; document.exitPointerLock(); } } else grab(); };
G.toggleMenu = () => { if (G.mode === 'play') { G.enter('menu'); G.ui.menu(); } else if (G.mode === 'menu') { $('#menu').className = ''; G.enter('play'); } };
G.setOpt = (k) => { const o = G.opt; if (k === 'snd') { o.snd = Snd.on = !Snd.on; volume(); } if (k === 'q') { o.q = { low: 'mid', mid: 'high', high: 'low' }[o.q]; G.ui.toast('화질은 다시 열 때 바뀐다'); } if (k === 'sens') o.sens = o.sens >= 2 ? .4 : +(o.sens + .2).toFixed(1); if (k === 'shake') o.shake = !o.shake; write(OPT, o); };
G.save = () => { const S = G.S; if (S.flags.end) return; S.hp = 1; write(KEY, S); };
G.quest = Story.quest;
G.focus = (n) => { const P = G.player.pos, N = n.pos, dx = N.x - P.x, dz = N.z - P.z, l = Math.hypot(dx, dz) || 1, s = 1.25, h = n.a.look.scale * (n.pose === 'sit' ? .85 : 1.42); const sd = Math.random() < .5 ? 1 : -1; const mk = (q) => new THREE.Vector3(P.x - dx / l * .9 - dz / l * s * q, Math.max(P.y, N.y) + 1.72, P.z - dz / l * .9 + dx / l * s * q); let p = mk(sd); if (G.world.solid(p.x, p.y, p.z)) p = mk(-sd); G.cam2 = { p, t: new THREE.Vector3(N.x - dx / l * .3, N.y + h, N.z - dz / l * .3), fov: 38 }; };
function start(S, fresh) {
  G.S = S; const P = G.player; P.reset(); G.boss = null; G.timers.length = 0; Story.applyState(); const a = G.world.altars.find((q) => q.id === S.altar);
  if (fresh) { P.place(0, 121); C.yaw = Math.PI; } else { P.place(a.x + 1.6, a.z + 1.6); C.yaw = Math.atan2(a.x - P.pos.x, a.z - P.pos.z); P.a.yaw = C.yaw; } P.full(); P.mp = P.mpM * .6; G.world.mood = null; C.t.copy(P.pos).y += 1.4; C.dist = 5; zone = ''; $('#title').className = 'gone'; $('#end').className = '';
}
async function newGame() {
  start(newState(), true); G.enter('dialog'); ink = 1; const T = $('#intro'); T.className = 'on';
  for (const l of ['스승이 돌아가신 지 백 일.', '그날 밤 대사형 서문강이 사라졌고,<br>스승의 가슴에는 우리 문파의 검흔이 있었다.', '막내인 나는 아직 이름도 없는 검객이다.<br>스승의 검 한 자루만 들고, 사형을 찾아 산을 내려왔다.']) { T.innerHTML = `<p>${l}</p>`; await new Promise((r) => { const f = () => { clearTimeout(t); T.onclick = null; removeEventListener('keydown', f); r(); }, t = setTimeout(f, G.fast ? 60 : 5200); setTimeout(() => { T.onclick = f; addEventListener('keydown', f); }, G.fast ? 0 : 350); }); }
  T.className = ''; inkT = 0; G.enter('play'); G.ui.tip('move'); G.save();
}
G.onDeath = () => { setTimeout(() => { inkT = 1; setTimeout(() => { if (G.player.state !== 'dead') return; const S = G.S; start(S, false); inkT = 0; G.enter('play'); G.ui.banner('다시 눈을 떴다', G.world.altars.find((a) => a.id === S.altar).name); }, G.fast ? 200 : 1500); }, G.fast ? 100 : 1700); };
G.ending = async (id) => { G.enter('cut'); const [t, L] = Story.ENDING[id]; inkT = .62; play('gong'); const w = (s) => new Promise((r) => setTimeout(r, G.fast ? 30 : s)); await w(1200); const E = $('#end'); E.className = 'on'; E.innerHTML = `<h2>${t}</h2><div id="el"></div><div id="eb"></div>`; for (const l of [...L, Story.endLine()]) { await w(2100); $('#el').insertAdjacentHTML('beforeend', `<p>${l}</p>`); } await w(1500); const ends = { ...read('murim.ends'), [id]: 1 }; write('murim.ends', ends); $('#eb').innerHTML = `<small>본 결말 ${Object.keys(ends).length} / 3</small><button id="eBack">결전 전으로 돌아가기</button><button id="eNew">첫 화면으로</button>`; $('#eBack').onclick = () => { const s = read(KEY) || newState(); inkT = 0; clearFoes(); start(s, false); G.enter('play'); }; $('#eNew').onclick = () => location.reload(); };

let zone = '', ink = 1, inkT = 0;
/* ── 카메라 ── */
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
function camera(dt, rdt) {
  const P = G.player, W = G.world;
  if (G.mode === 'title') { const t = G.time * .035; const x = Math.sin(t) * 6, z = -178 + Math.cos(t * .7) * 3; cam.position.set(x - 10, W.h(-6, -184) + 7.5, z); cam.lookAt(4, W.h(0, -208) + 5.5, -222); cam.fov = 48; cam.updateProjectionMatrix(); return; }
  if (G.cam2) { cam.position.lerp(G.cam2.p, 1 - Math.exp(-6 * rdt)); C.t.lerp(G.cam2.t, 1 - Math.exp(-7 * rdt)); C.fov = damp(C.fov, G.cam2.fov, 5, rdt); cam.fov = C.fov; cam.updateProjectionMatrix(); cam.lookAt(C.t); return; }
  G.zoom = Math.max(0, (G.zoom || 0) - rdt * .9); C.man = (C.man || 0) - rdt; const lk = P.lock;
  if (lk) { const y = Math.atan2(lk.pos.x - P.pos.x, lk.pos.z - P.pos.z); if (C.man < 1.2) C.yaw = dampAng(C.yaw, y + .12, 5, rdt); C.pitch = damp(C.pitch, .2, 2, rdt); }
  else if (G.touch && C.man < 0 && P.a.speed > 3) C.yaw = dampAng(C.yaw, P.a.yaw, .7 * (1 - Math.abs(angDiff(C.yaw, P.a.yaw)) / 3.2), rdt);
  _p.set(P.pos.x, P.pos.y + 1.5, P.pos.z); if (lk) _p.lerp(_q.set(lk.pos.x, lk.pos.y + 1.3, lk.pos.z), .2); C.t.x = damp(C.t.x, _p.x, 14, rdt); C.t.z = damp(C.t.z, _p.z, 14, rdt); C.t.y = damp(C.t.y, _p.y, 9, rdt);
  const want = (C.d + (lk ? 1 : 0) + (P.sprint ? .6 : 0)) * (1 - G.zoom * .32), cp = Math.cos(C.pitch), sx = -Math.sin(C.yaw) * cp, sy = Math.sin(C.pitch), sz = -Math.cos(C.yaw) * cp; let d = want;
  for (let q = .5; q <= want; q += .25) { const x = C.t.x + sx * q, y = C.t.y + sy * q, z = C.t.z + sz * q; if (W.solid(x, y, z) || (q > 1 && W.post(x, y, z)) || y < W.h(x, z) + .28) { d = Math.max(.9, q - .3); break; } } C.dist = d < C.dist ? damp(C.dist, d, 22, rdt) : damp(C.dist, d, 4, rdt);
  cam.position.set(C.t.x + sx * C.dist, C.t.y + sy * C.dist, C.t.z + sz * C.dist); const gy = W.h(cam.position.x, cam.position.z) + .25; if (cam.position.y < gy) cam.position.y = gy;
  if (G.shake > 0) { G.shake = Math.max(0, G.shake - rdt * 1.6); if (G.opt.shake) { const s = G.shake * G.shake * .7; cam.position.x += (Math.random() - .5) * s; cam.position.y += (Math.random() - .5) * s; } }
  cam.lookAt(C.t); C.fov = damp(C.fov, 55 + (P.sprint ? 7 : 0) + (P.state === 'flash' ? 14 : 0) - G.zoom * 8, 7, rdt); cam.fov = C.fov * (innerWidth < innerHeight ? 1.25 : 1); cam.updateProjectionMatrix();
}
/* ── 한 장면씩 ── */
G.step = (rdt) => {
  let dt = rdt; const P = G.player; if (G.mode === 'menu') dt = 0; if (G.slow > 0) { G.slow -= rdt; dt *= G.slowK; } if (G.stop > 0) { G.stop -= rdt; dt *= .04; } G.time += dt;
  if (G.mode !== 'title' && dt > 0) {
    for (const t of [...G.timers]) if ((t.t -= dt) <= 0) { G.timers.splice(G.timers.indexOf(t), 1); t.f(); }
    P.update(dt); updateFoes(dt); updateShots(dt); if (G.mode === 'play') { G.S.play += dt; Story.triggers(); }
    for (const n of G.npcs) { if (n.off) continue; const d = Math.hypot(n.pos.x - P.pos.x, n.pos.z - P.pos.z); if (n.a.root.visible !== d < 60) n.a.visible(d < 60); if (d < 60) { if (n.pose !== 'sit') n.a.yaw = dampAng(n.a.yaw, G.mode === 'dialog' && n.look2 !== undefined && d < 4 ? n.look2 : n.home, 5, dt); n.a.update(dt); } }
    G.near = null; if (G.mode === 'play' && P.combat <= 0 && !G.boss) { let b = 9; for (const q of Story.interactables()) { const d = Math.hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z); if (d < q.r && d < b && Math.abs(q.pos.y - P.pos.y) < 2.2) { b = d; G.near = q; } } }
    if (!G.boss && G.mode === 'play') { Snd.mood = P.combat > 0 && G.enemies.some((e) => !e.dead && !['idle', 'back'].includes(e.state)) ? 'fight' : 'calm'; const z = G.world.zone(P.pos.x, P.pos.z); if (z !== zone) { zone = z; G.ui.banner('', PLACE[z]); if (z === 'bamboo') { G.ui.hint(G.touch ? '흰 빛이 나면 막기를 맞춰 눌러 흘리고, 붉은 빛이 나면 회피해.' : '흰 빛이 나면 오른쪽 버튼을 맞춰 눌러 흘리고, 붉은 빛이 나면 Shift로 피해.', 'fight'); } if (z === 'village' && P.pos.z < 99) G.ui.tip('air'); } }
    G.ui.update(dt, G.near);
  }
  G.fx.update(dt); camera(dt, rdt); G.world.update(dt || .0001, G.time, G.mode === 'title' ? { x: 0, y: 52, z: -205 } : P.pos, cam);
};
let last = 0, acc = 0, cnt = 0, slowN = 0;
function frame(now) {
  requestAnimationFrame(frame); if (G.manual) return; const raw = (now - last) / 1000; last = now; const rdt = Math.min(.05, raw); G.step(rdt); G.draw(rdt);
  if (raw < .2 && !document.hidden) { acc += raw; if (++cnt >= 80) { const ms = acc / cnt * 1000; slowN = ms > 25 ? slowN + 1 : 0; if (slowN >= 2 && pr > .62) { pr = Math.max(.6, pr * .85); slowN = 0; resize(); } acc = cnt = 0; } }
}
G.draw = (rdt) => { ink = G.fast ? inkT : ink + clamp(inkT - ink, -rdt * .9, rdt * .9); const u = post.u, P = G.player; G.hurtK = Math.max(0, (G.hurtK || 0) - rdt * 1.8); u.t.value = G.time; u.fog.value = scene.fog.density; u.ink.value = ink; u.hurt.value = G.mode === 'title' ? 0 : clamp((G.hurtK || 0) * .55 + (P.hp / P.hpM < .3 ? .3 + Math.sin(G.time * 5) * .1 : 0)); u.gray.value = damp(u.gray.value, G.slow > .05 && G.slowK < .35 ? .65 : P.state === 'dead' ? .85 : 0, 10, rdt); post.render(scene, cam); };
function resize() { R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); const s = R.getDrawingBufferSize(new THREE.Vector2()); G.fx.pu.px.value = s.y / 900; G.world.wxU.px.value = s.y / 700; post.size(Q); }

async function boot() {
  const tick = (t) => new Promise((r) => { $('#load').textContent = t; setTimeout(r, 30); });
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch { $('#load').innerHTML = '이 브라우저에서는 3D 화면(WebGL)을 켤 수 없어. 다른 브라우저로 열어 줘.'; return; }
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.shadowMap.enabled = Q.shadow > 0; R.shadowMap.type = THREE.PCFSoftShadowMap; pr = Math.min(devicePixelRatio || 1, Q.pr);
  await tick('먹을 가는 중'); await Promise.all(['64px Brush', '16px Batang', 'bold 16px Batang'].map((f) => document.fonts.load(f, '청석객잔').catch(() => {})));
  await tick('산을 그리는 중'); G.world = new World(scene, Q); await tick('사람을 그리는 중'); G.fx = new Fx(scene); G.ui = new UI(); G.S = newState(); G.player = new Player(scene); G.player.full(); Story.setup(); Story.applyState(); G.player.place(-3, -200, Math.PI + .3); post = new Post(R, Q); addEventListener('resize', resize); resize(); G.world.update(.016, 0, { x: 0, y: 52, z: -205 }, cam);
  await tick(''); $('#load').remove(); const sv = read(KEY); $('#bCont').hidden = !sv; $('#title').className = 'on'; ink = 1; inkT = 0; document.body.dataset.mode = 'title'; G.player.a.hold('back'); for (let i = 0; i < 30; i++) { G.player.a.update(.03); G.seo.a.update(.03); }
  const go = (f) => () => { initSound(); if (G.touch) { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } f(); };
  $('#bNew').onclick = go(() => { if (sv && !url.has('fast') && !confirm('저장한 여정이 있어. 새로 시작하면 지워져. 괜찮아?')) return; newGame(); }); $('#bCont').onclick = go(() => { start({ ...newState(), ...sv }, false); G.enter('play'); });
  if (url.has('fast')) G.fast = true; if (url.has('debug')) { window.__M = G; G.Story = Story; G.C = C; } requestAnimationFrame(frame);
}
boot(); if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !url.has('debug')) navigator.serviceWorker.register('sw.js').catch(() => {});
