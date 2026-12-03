/* 변경의 불씨 — 입력: 마우스(선택·드래그 도구·오른쪽 명령·휠 확대), 터치(한 손가락 이동/칠하기, 두 손가락 확대), 키보드 */
(function () {
'use strict';
const G = globalThis.G;
const UI = G.UI, R = G.R;
const keys = new Set();

/* ───────────── 도구 적용 ───────────── */
function rectTiles(a, b) {
  const W = G.S.W, ax = a % W, ay = (a / W) | 0, bx = b % W, by = (b / W) | 0;
  const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), y0 = Math.min(ay, by), y1 = Math.max(ay, by);
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push({ i: x + y * W, edge: x === x0 || x === x1 || y === y0 || y === y1 });
  return { out, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function toolTiles(t, a, b) {
  const { out } = rectTiles(a, b);
  if (t.k === 'build' && G.BLD[t.b].wall) return out.filter(o => o.edge).map(o => o.i);
  return out.map(o => o.i);
}
UI.toolTiles = toolTiles;
function canTool(t, i) {
  const S = G.S;
  if (UI.TOOLS[t.k]) return !!UI.TOOLS[t.k].can(i, t);
  if (t.k === 'build') return !G.canPlace(t.b, i);
  if (t.k === 'zone') return G.zoneOk(t.zone, i);
  if (t.k === 'zdel') return !!S.zone[i];
  if (t.k === 'desig') {
    const p = G.PLANT[S.plant[i]];
    switch (t.d) {
      case 'chop': return !!(p && p.tree);
      case 'harvest': return !!(p && (p.harvest || p.crop));
      case 'cutplant': return !!p;
      case 'mine': return !!S.rock[i];
      case 'decon': { const b = G.bldAt(i); return !!((b && !G.BLD[b.t].beacon) || G.fbpAt(i) || S.floor[i]); }
      case 'cancel': return !!(S.desig[i] || G.bldAt(i) && G.bldAt(i).bp || G.fbpAt(i));
      case 'hunt': return S.pawns.some(p => p.fac === 'wild' && !p.dead && G.ptile(p) === i);
      case 'tame': return S.pawns.some(p => p.fac === 'wild' && !p.dead && G.KINDS[p.kind].tame != null && G.ptile(p) === i);
    }
  }
  return false;
}
UI.canTool = canTool;
function applyTool(t, a, b) {
  const S = G.S, tiles = toolTiles(t, a, b);
  let n = 0;
  if (UI.TOOLS[t.k]) {
    const T = UI.TOOLS[t.k];
    if (T.applyAll) n = T.applyAll(tiles, t) || 0;
    else for (const i of tiles) if (T.can(i, t) && T.apply(i, t) !== false) n++;
  } else if (t.k === 'build') {
    const d = G.BLD[t.b];
    for (const i of tiles) if (!G.canPlace(t.b, i)) { G.placeBp(t.b, i); n++; }
    if (!n) G.msg(`${d.name}을(를) 여기에 지을 수 없습니다: ${G.canPlace(t.b, a)}`, 'warn');
  } else if (t.k === 'zone') {
    const z0 = G.zoneAt(a);
    const z = z0 && z0.type === t.zone ? z0 : G.newZone(t.zone);
    for (const i of tiles) { if (!G.zoneOk(t.zone, i)) continue; const o = G.zoneAt(i); if (o && o.type !== t.zone) continue; G.setZone(i, z.id); n++; }
    if (!n) S.zones.delete(z.id); else { G.zoneCells(z.id); UI.sel = [{ zone: z.id }]; }
  } else if (t.k === 'zdel') {
    for (const i of tiles) if (S.zone[i]) { G.setZone(i, 0); n++; }
    G.zoneCells(0);
  } else if (t.k === 'desig') {
    for (const i of tiles) {
      const p = G.PLANT[S.plant[i]];
      switch (t.d) {
        case 'chop': if (p && p.tree) { S.desig[i] |= 1; n++; } break;
        case 'harvest': if (p && (p.harvest || p.crop)) { S.desig[i] |= 4; n++; } break;
        case 'cutplant': if (p) { S.desig[i] |= 1; n++; } break;
        case 'mine': if (S.rock[i]) { S.desig[i] |= 2; n++; } break;
        case 'decon': {
          const b = G.bldAt(i), fb = G.fbpAt(i);
          if (fb) { G.removeBld(fb, 1); n++; }
          if (b && b.bp) { G.removeBld(b, 1); n++; }
          else if ((b && !G.BLD[b.t].beacon) || S.floor[i]) { S.desig[i] |= 8; n++; }
          break;
        }
        case 'cancel': {
          if (S.desig[i]) { S.desig[i] = 0; n++; }
          const b = G.bldAt(i); if (b && b.bp) { G.removeBld(b, 1); n++; }
          const fb = G.fbpAt(i); if (fb) { G.removeBld(fb, 1); n++; }
          for (const q of S.pawns) if (G.ptile(q) === i && (S.huntSet[q.id] || S.tameSet[q.id])) { delete S.huntSet[q.id]; delete S.tameSet[q.id]; n++; }
          break;
        }
        case 'hunt': for (const q of S.pawns) if (q.fac === 'wild' && !q.dead && G.ptile(q) === i) { S.huntSet[q.id] = true; n++; } break;
        case 'tame': for (const q of S.pawns) if (q.fac === 'wild' && !q.dead && G.KINDS[q.kind].tame != null && G.ptile(q) === i) { S.tameSet[q.id] = true; delete S.huntSet[q.id]; n++; } break;
      }
    }
  }
  UI.refresh(true);
  return n;
}

/* ───────────── 선택·명령 ───────────── */
function pawnsAt(wx, wy, r) {
  return G.S.pawns.filter(p => !p.dead && Math.hypot(p.x + 0.5 - wx, p.y + 0.5 - wy) < r).sort((a, b) => Math.hypot(a.x + 0.5 - wx, a.y + 0.5 - wy) - Math.hypot(b.x + 0.5 - wx, b.y + 0.5 - wy));
}
function selectAt(cx, cy, add) {
  const S = G.S, [wx, wy] = R.toWorld(cx, cy), i = R.tileAt(cx, cy);
  if (i < 0) { UI.sel = []; UI.refresh(true); return; }
  const ps = pawnsAt(wx, wy, 0.75);
  // 같은 곳을 다시 누르면 다음 것으로
  const cands = [...ps.map(p => ({ pawn: p.id }))];
  const b = G.bldAt(i); if (b) cands.push({ bld: b.id });
  const fb = G.fbpAt(i); if (fb) cands.push({ bld: fb.id });
  if (S.items.has(i)) cands.push({ item: i });
  if (S.zone[i]) cands.push({ zone: S.zone[i] });
  cands.push({ tile: i });
  const key = o => JSON.stringify(o);
  let pick = cands[0];
  if (UI.sel.length === 1 && UI.lastClickTile === i) { const k = cands.findIndex(c => key(c) === key(UI.sel[0])); if (k >= 0) pick = cands[(k + 1) % cands.length]; }
  UI.lastClickTile = i;
  if (add && pick.pawn) { if (!UI.sel.some(s => s.pawn === pick.pawn)) UI.sel.push(pick); }
  else UI.sel = [pick];
  UI.refresh(true);
}
function orderAt(cx, cy) {
  const S = G.S, ps = UI.sel.map(s => s.pawn && G.pawn(s.pawn)).filter(p => p && p.fac === 'col' && p.drafted && !p.down);
  if (!ps.length) return false;
  const [wx, wy] = R.toWorld(cx, cy), i = R.tileAt(cx, cy); if (i < 0) return true;
  const foe = pawnsAt(wx, wy, 0.8).find(p => ps.some(c => G.hostile(c, p)) || p.fac === 'enemy');
  if (foe) { for (const p of ps) p.order = { type: 'attack', id: foe.id }; G.fxText(foe.x, foe.y - 0.8, '공격!', '#ff9a7a'); return true; }
  // 여러 명이면 주변 칸에 흩어 세운다
  const W = S.W, spots = [];
  for (let r = 0; spots.length < ps.length && r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = i % W + dx, y = ((i / W) | 0) + dy; if (!G.inb(x, y)) continue; const j = x + y * W;
    if (G.standable(j) && !spots.includes(j)) spots.push(j);
  }
  ps.forEach((p, k) => { if (spots[k] != null) { p.order = { type: 'move', to: spots[k] }; p.path = null; } });
  UI.moveMark = { i, t: performance.now() };
  return true;
}

/* ───────────── 겹쳐 그리기(도구 미리보기) ───────────── */
UI.drawOverlay = function (x, scr, ts) {
  const S = G.S, W = S.W, t = UI.tool;
  if (UI.moveMark && performance.now() - UI.moveMark.t < 700) {
    const [sx, sy] = scr(UI.moveMark.i % W + 0.5, ((UI.moveMark.i / W) | 0) + 0.5), f = (performance.now() - UI.moveMark.t) / 700;
    x.strokeStyle = `rgba(255,220,120,${1 - f})`; x.lineWidth = ts * 0.06; x.beginPath(); x.arc(sx, sy, ts * (0.2 + f * 0.4), 0, 7); x.stroke();
  }
  if (UI.box) {
    const [ax, ay] = [UI.box.x0 * R.dpr, UI.box.y0 * R.dpr], [bx, by] = [UI.box.x1 * R.dpr, UI.box.y1 * R.dpr];
    x.strokeStyle = 'rgba(255,230,150,0.9)'; x.lineWidth = R.dpr; x.strokeRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
    x.fillStyle = 'rgba(255,230,150,0.08)'; x.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
  }
  // 징집된 정착민의 목적지
  for (const s of UI.sel) {
    const p = s.pawn && G.pawn(s.pawn); if (!p || !p.drafted || !p.order) continue;
    const to = p.order.type === 'move' ? p.order.to : (G.pawn(p.order.id) ? G.ptile(G.pawn(p.order.id)) : null); if (to == null) continue;
    const [ax, ay] = scr(p.x + 0.5, p.y + 0.5), [bx, by] = scr(to % W + 0.5, ((to / W) | 0) + 0.5);
    x.strokeStyle = p.order.type === 'move' ? 'rgba(255,230,150,0.6)' : 'rgba(255,120,100,0.7)'; x.lineWidth = Math.max(1, ts / 20); x.setLineDash([ts / 6, ts / 8]);
    x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]);
  }
  // 무기 사거리(징집 선택 시)
  for (const s of UI.sel) {
    const p = s.pawn && G.pawn(s.pawn); if (!p || !p.drafted) continue;
    const w = G.weaponOf(p); if (w.melee) continue;
    const [sx, sy] = scr(p.x + 0.5, p.y + 0.5); x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = Math.max(1, ts / 30); x.beginPath(); x.arc(sx, sy, w.range * ts, 0, 7); x.stroke();
  }
  if (!t) {
    if (UI.hover >= 0 && ts >= 14) { const [sx, sy] = scr(UI.hover % W, (UI.hover / W) | 0); x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 1; x.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1); }
    return;
  }
  const a = UI.drag ? UI.drag.a : UI.hover, b = UI.drag ? UI.drag.b : UI.hover;
  if (a < 0 || b < 0) return;
  const tiles = toolTiles(t, a, b);
  const spr = t.k === 'build' ? (() => { const d = G.BLD[t.b]; return d.wall ? R.spr['w_' + t.b] : d.door ? R.spr['d_' + t.b] : d.layer === 'floor' ? R.spr['floor_' + G.FLOOR[d.floor].k] : R.spr['b_' + t.b]; })() : null;
  let okN = 0;
  for (const i of tiles) {
    const ok = canTool(t, i); if (ok) okN++;
    const [sx, sy] = scr(i % W, (i / W) | 0);
    if (spr && ok) { x.globalAlpha = 0.55; x.drawImage(spr, sx, sy, ts, ts); x.globalAlpha = 1; }
    x.fillStyle = ok ? (t.k === 'desig' && (t.d === 'cancel' || t.d === 'decon') ? 'rgba(255,140,90,0.28)' : 'rgba(120,230,140,0.25)') : 'rgba(255,80,80,0.22)';
    x.fillRect(sx, sy, ts, ts);
  }
  if (UI.drag && tiles.length > 1) {
    const { w, h } = rectTiles(a, b), [sx, sy] = scr(b % W + 1, ((b / W) | 0));
    x.font = `600 ${Math.max(12, ts * 0.35)}px EmberGlyph, sans-serif`; x.textAlign = 'left'; x.fillStyle = '#000'; x.fillText(`${w}×${h} (${okN})`, sx + 5, sy + 1); x.fillStyle = '#ffe9a8'; x.fillText(`${w}×${h} (${okN})`, sx + 4, sy);
    if (t.k === 'build') { const d = G.BLD[t.b]; const cost = Object.entries(d.cost).map(([k, n]) => `${G.ITEM[G.costKey ? G.costKey({ mat: UI.mat }, k) : k].name} ${n * okN}`).join(' '); if (cost) { x.fillStyle = '#000'; x.fillText(cost, sx + 5, sy + Math.max(14, ts * 0.4) + 1); x.fillStyle = '#d8e8ff'; x.fillText(cost, sx + 4, sy + Math.max(14, ts * 0.4)); } }
  }
};

/* ───────────── 포인터 ───────────── */
const ptrs = new Map();
let pinch = null, press = null;
function cv() { return R.cv; }
function onDown(e) {
  if (!G.S || document.getElementById('hud').hidden) return;
  cv().setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) {
    const [p1, p2] = [...ptrs.values()];
    pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y), z: R.cam.z, cx: (p1.x + p2.x) / 2, cy: (p1.y + p2.y) / 2, camx: R.cam.x, camy: R.cam.y };
    press = null; UI.drag = null; UI.box = null; return;
  }
  const touch = e.pointerType === 'touch';
  press = { x: e.clientX, y: e.clientY, btn: e.button, touch, moved: false, camx: R.cam.x, camy: R.cam.y, t: performance.now(), shift: e.shiftKey };
  if (UI.tool && e.button === 0) { const i = R.tileAt(e.clientX, e.clientY); if (i >= 0) UI.drag = { a: i, b: i }; }
}
function onMove(e) {
  if (!G.S) return;
  const p = ptrs.get(e.pointerId);
  UI.hover = R.tileAt(e.clientX, e.clientY);
  if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (pinch && ptrs.size >= 2) {
    const [p1, p2] = [...ptrs.values()];
    const d = Math.hypot(p1.x - p2.x, p1.y - p2.y), cx = (p1.x + p2.x) / 2, cy = (p1.y + p2.y) / 2;
    R.cam.z = G.clamp(pinch.z * d / pinch.d, 0.15, 3.2);
    const ts = 32 * R.cam.z;
    R.cam.x = pinch.camx - (cx - pinch.cx) / ts; R.cam.y = pinch.camy - (cy - pinch.cy) / ts;
    R.clampCam(); return;
  }
  if (!press) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (Math.hypot(dx, dy) > (press.touch ? 10 : 5)) press.moved = true;
  if (UI.drag) { const i = R.tileAt(e.clientX, e.clientY); if (i >= 0) UI.drag.b = i; return; }
  const pan = press.touch || press.btn === 1 || press.btn === 2;
  if (pan && press.moved) { const ts = 32 * R.cam.z; R.cam.x = press.camx - dx / ts; R.cam.y = press.camy - dy / ts; R.clampCam(); return; }
  if (!press.touch && press.btn === 0 && press.moved && !UI.tool) UI.box = { x0: press.x, y0: press.y, x1: e.clientX, y1: e.clientY };
}
function onUp(e) {
  if (!G.S) return;
  ptrs.delete(e.pointerId);
  if (pinch) { if (ptrs.size < 2) pinch = null; press = null; return; }
  if (!press) return;
  const pr = press; press = null;
  if (UI.drag) {
    const d = UI.drag; UI.drag = null;
    applyTool(UI.tool, d.a, d.b);
    return;
  }
  if (UI.box) {
    const b = UI.box; UI.box = null;
    const [ax, ay] = R.toWorld(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1)), [bx, by] = R.toWorld(Math.max(b.x0, b.x1), Math.max(b.y0, b.y1));
    const ps = G.colonists().filter(p => p.x + 0.5 >= ax && p.x + 0.5 <= bx && p.y + 0.5 >= ay && p.y + 0.5 <= by);
    if (ps.length) { UI.sel = (pr.shift ? UI.sel : []).concat(ps.map(p => ({ pawn: p.id }))); UI.refresh(true); }
    return;
  }
  if (pr.moved) return;
  if (pr.btn === 2) { if (UI.tool) { UI.tool = null; UI.refresh(true); } else orderAt(e.clientX, e.clientY); return; }
  if (pr.btn !== 0) return;
  // 징집된 정착민을 고른 채 누르면: 적·빈 땅 → 명령, 정착민 → 선택
  if (UI.selDrafted()) {
    const [wx, wy] = R.toWorld(e.clientX, e.clientY);
    const hit = pawnsAt(wx, wy, 0.7)[0];
    if (!hit || hit.fac !== 'col') { if (orderAt(e.clientX, e.clientY)) { UI.refresh(true); return; } }
  }
  selectAt(e.clientX, e.clientY, pr.shift);
}
function onWheel(e) {
  if (!G.S || document.getElementById('hud').hidden) return;
  e.preventDefault();
  const [wx, wy] = R.toWorld(e.clientX, e.clientY);
  R.cam.z = G.clamp(R.cam.z * Math.pow(1.0015, -e.deltaY), 0.15, 3.2);
  const [nx, ny] = R.toWorld(e.clientX, e.clientY);
  R.cam.x += wx - nx; R.cam.y += wy - ny; R.clampCam();
}
G.initInput = function () {
  const c = cv();
  c.addEventListener('pointerdown', onDown);
  c.addEventListener('pointermove', onMove);
  c.addEventListener('pointerup', onUp);
  c.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); press = null; pinch = null; UI.drag = null; UI.box = null; });
  c.addEventListener('pointerleave', () => { UI.hover = -1; });
  c.addEventListener('wheel', onWheel, { passive: false });
  c.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    if (!G.S || document.getElementById('hud').hidden) return;
    if (e.target.closest('input,textarea,select')) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === ' ') { e.preventDefault(); UI.setSpeed(0); }
    else if (k === '1' || k === '2' || k === '3') UI.setSpeed(+k);
    else if (k === 'escape') { if (UI.modalOpen) UI.closeModal(); else if (UI.tool) UI.tool = null; else if (UI.sub) UI.sub = null; else UI.sel = []; UI.refresh(true); }
    else if (k === 'r') UI.toggleDraft();
    else if (k === 'b') clickA('tab', 'build');
    else if (k === 'o') clickA('tab', 'orders');
    else if (k === 'z') clickA('tab', 'zones');
    else if (k === 'f') clickA('tab', 'research');
    else if (k === 'q') clickA('tab', 'work');
  });
  window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
};
function clickA(a, v) { const el = document.createElement('button'); el.dataset.a = a; el.dataset.v = v; el.style.display = 'none'; document.body.appendChild(el); el.click(); el.remove(); }
G.panKeys = function (dt) {
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx--; if (keys.has('d') || keys.has('arrowright')) dx++;
  if (keys.has('w') || keys.has('arrowup')) dy--; if (keys.has('s') || keys.has('arrowdown')) dy++;
  if (!dx && !dy) return;
  const sp = 14 / R.cam.z * dt; R.cam.x += dx * sp; R.cam.y += dy * sp; R.clampCam();
};
})();
