'use strict';
/* 전국 가문기 — 지도(SVG). mapdata.js의 경계선(arc)으로 지역을 그리고,
   령제국 경계를 가늘게, 오기칠도 경계를 굵게 덧그린다. 멀리서는 도, 중간에서는 령제국, 가까이서는 지역 이름.
   표식은 흑백 문양(icons.js)으로 그린다. */
const MapView = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  let svg, gRegions, gLabels, gMarks, view, host, tip, gHi = null;
  const hiTiles = {};
  const paths = {};
  const full = {x: 0, y: 0, w: MAP.w, h: MAP.h};
  let onPick = null, unit = 1, lastPaint = null, level = 0; // 0 도 · 1 권역 · 2 군현
  let m3 = false; // 입체 지도(map3d.js)를 보고 있는가
  const dlabels = [], ulabels = [], zlabels = [];
  const DB = {}; // 카운티 경계 상자
  // arc 풀기: [x0, y0, dx, dy, ...] (×10 정수)
  const ARC = MAP.arcs.map(a => { const out = []; let x = a[0], y = a[1]; out.push([x / 10, y / 10]); for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; out.push([x / 10, y / 10]); } return out; });
  const arcPts = i => i >= 0 ? ARC[i] : ARC[~i].slice().reverse();
  const fmt = p => p[0].toFixed(1) + ',' + p[1].toFixed(1);
  function ringPts(ix) {
    if (!Array.isArray(ix)) return arcPts(ix).slice();
    const pts = [];
    ix.forEach(i => { const a = arcPts(i); a.forEach((p, k) => { if (pts.length && k === 0) return; pts.push(p); }); });
    return pts;
  }
  const lines = ids => ids.map(i => 'M' + ARC[i].map(fmt).join(' ')).join('');

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function init(container, pick) {
    host = container; onPick = pick;
    svg = el('svg', {viewBox: `0 0 ${MAP.w} ${MAP.h}`, class: 'map-svg', role: 'img', 'aria-label': '일본 지도'});
    el('rect', {x: -2000, y: -2000, width: 6000, height: 6000, class: 'map-sea'}, svg);
    // 지형 그림(tools/joseon_terrain.py <캐시> sengoku): 고도 음영·평야·산지·바다 깊이. 군현 색은 그 위에 반투명으로 덮는다.
    // 먼 바탕(wide) → 전체 그림(relief) → 가까이 볼 때만 보이는 곳의 고해상 조각(hi/i_j)
    if (typeof TERRAIN === 'object') {
      const T = TERRAIN;
      svg.querySelector('.map-sea').style.fill = T.sea;
      const small = Math.min(screen.width, screen.height) < 600;
      el('image', {href: 'img/terrain/wide.webp', x: T.wide[0], y: T.wide[1], width: T.wide[2] - T.wide[0], height: T.wide[3] - T.wide[1], preserveAspectRatio: 'none', class: 'map-relief'}, svg);
      el('image', {href: small ? 'img/terrain/relief_s.webp' : 'img/terrain/relief.webp', x: T.x0, y: T.y0, width: T.x1 - T.x0, height: T.y1 - T.y0, preserveAspectRatio: 'none', class: 'map-relief'}, svg);
      gHi = el('g', {class: 'map-hi'}, svg);
      // 군현 색과 경계는 실제 해안선 안에만(지도 자료의 경계는 단순화되어 만·섬이 뭉개져 있다)
      const defs = el('defs', {}, svg), mk = el('mask', {id: 'landm', maskUnits: 'userSpaceOnUse', x: T.x0, y: T.y0, width: T.x1 - T.x0, height: T.y1 - T.y0}, defs);
      el('image', {href: 'img/terrain/landmask.png', x: T.x0, y: T.y0, width: T.x1 - T.x0, height: T.y1 - T.y0, preserveAspectRatio: 'none'}, mk);
      svg.classList.add('terrain');
    }
    gRegions = el('g', {class: 'map-regions'}, svg);
    if (typeof TERRAIN === 'object') gRegions.setAttribute('mask', 'url(#landm)');
    MAP.dongs.forEach(d => {
      const id = 'd' + d[0];
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const dd = d[3].map(poly => poly.map(r => { const pts = ringPts(r); pts.forEach(p => { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }); return 'M' + pts.map(fmt).join(' ') + 'Z'; }).join('')).join('');
      DB[id] = [x0, y0, x1, y1];
      paths[id] = el('path', {d: dd, class: 'map-r', 'data-r': id}, gRegions);
    });
    // 경계 명암: 그림자(오른쪽 아래)·빛(왼쪽 위) 두 겹 선 뒤에 본 선을 그린다
    const ub = lines(MAP.ub), zb = lines(MAP.zb);
    el('path', {d: ub, class: 'map-unit-sh'}, svg); el('path', {d: ub, class: 'map-unit-hl'}, svg); el('path', {d: ub, class: 'map-unit'}, svg);
    el('path', {d: zb, class: 'map-zone-sh'}, svg); el('path', {d: zb, class: 'map-zone-hl'}, svg); el('path', {d: zb, class: 'map-zone'}, svg);
    if (typeof TERRAIN === 'object') svg.querySelectorAll('.map-unit-sh,.map-unit-hl,.map-unit,.map-zone-sh,.map-zone-hl,.map-zone').forEach(p => p.setAttribute('mask', 'url(#landm)'));
    gMarks = el('g', {class: 'map-marks'}, svg);
    gLabels = el('g', {class: 'map-labels'}, svg);
    const lab = (list, x, y, nm, id, cls, a, b) => { const t = el('text', {x, y, class: 'map-label ' + cls, 'text-anchor': 'middle', 'dominant-baseline': 'middle'}, gLabels); t.textContent = nm; t.style.display = 'none'; list.push({t, id, len: nm.length, x, y, a, b}); };
    MAP.dongs.forEach(d => { const id = 'd' + d[0]; lab(dlabels, d[4], d[5], d[1], id, 'dl', d[6], DB[id]); });
    for (const id in MAP.units) { const R = MAP.units[id]; lab(ulabels, R.lx, R.ly, unitLabel(R.n), id, 'ul', R.a, R.b); }
    for (const id in MAP.zones) { const Z = MAP.zones[id]; lab(zlabels, Z.lx, Z.ly, shortName(Z.n), id, 'zl', (Z.b[2] - Z.b[0]) * (Z.b[3] - Z.b[1]), Z.b); }
    host.appendChild(svg);
    tip = document.createElement('div'); tip.className = 'map-tip'; tip.hidden = true; host.appendChild(tip);
    view = {x: 0, y: 0, w: MAP.w, h: MAP.h};
    bindInput();
    reset();
    try { if (localStorage.getItem('sengoku-3d') === '1') setTimeout(() => toggle3D(true), 80); } catch (e) { /* 저장 불가 */ }
  }
  function shortName(n) { return n.length > 7 ? n.split('·')[0] : n; }
  function unitLabel(n) { const p = n.split(' '); return p.length > 1 ? p[p.length - 1] : n.replace(/\(.*\)/, ''); }
  function placeLabels(list, show, v, u, minW) {
    const placed = [];
    list.slice().sort((A, B) => B.a - A.a).forEach(L => {
      let ok = show && (L.b[2] - L.b[0]) / u > L.len * minW;
      if (ok) {
        const w = L.len * 11.5 * u, h = 13 * u, x = L.x - w / 2, y = L.y - h / 2;
        ok = x + w > v.x && x < v.x + v.w && y + h > v.y && y < v.y + v.h && !placed.some(q => x < q[0] + q[2] && q[0] < x + w && y < q[1] + q[3] && q[1] < y + h);
        if (ok) placed.push([x, y, w, h]);
      }
      if (L.t._d !== ok) { L.t.style.display = ok ? '' : 'none'; L.t._d = ok; }
    });
  }
  function setView(v) {
    const minW = 25;
    const ar = svg.clientHeight / Math.max(1, svg.clientWidth) || MAP.h / MAP.w;
    v.w = Math.max(minW, Math.min(Math.max(full.w, full.h / ar) * 1.3, v.w));
    v.h = v.w * ar;
    v.x = Math.max(-v.w * 0.4, Math.min(full.w - v.w * 0.6, v.x));
    v.y = Math.max(-v.h * 0.4, Math.min(full.h - v.h * 0.6, v.y));
    view = v;
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    // 글자·표식은 화면 픽셀 크기를 유지한다(1px = u 지도 단위)
    const u = v.w / Math.max(1, svg.clientWidth || 800);
    unit = u;
    svg.style.setProperty('--u', u.toFixed(4));
    // 가까이 갈수록 지역 색칠을 옅게(지형이 드러나게): 멀리 0.5 → 가장 가까이 0.08
    const tk = Math.max(0, Math.min(1, (u - 0.04) / 0.36));
    svg.style.setProperty('--tint', (0.08 + 0.42 * tk).toFixed(3));
    level = u < 0.12 ? 2 : u < 0.42 ? 1 : 0;
    svg.classList.toggle('lv1', level >= 1); svg.classList.toggle('lv2', level >= 2);
    placeLabels(zlabels, level === 0, v, u, 7);
    placeLabels(ulabels, level === 1, v, u, 6);
    placeLabels(dlabels, level === 2, v, u, 5);
    if (gHi) hiUpdate(v, u);
    if (lastPaint) paint.apply(null, lastPaint);
  }
  // 가까이 보면 화면에 든 고해상 조각만 불러 붙인다(한 번 붙인 조각은 둔다)
  function hiUpdate(v, u) {
    const T = TERRAIN, px = T.w / (T.x1 - T.x0) / 2; // 전체 그림의 지도 단위당 화소
    const on = 1 / u > px * 1.25;
    gHi.style.display = on ? '' : 'none';
    if (!on) return;
    const tw = T.tile / T.w * (T.x1 - T.x0), th = T.tile / T.h * (T.y1 - T.y0);
    for (let j = 0; j < T.ny; j++) for (let i = 0; i < T.nx; i++) {
      const k = i + '_' + j; if (hiTiles[k]) continue;
      const x = T.x0 + i * tw, y = T.y0 + j * th, w = Math.min(tw, T.x1 - x), h = Math.min(th, T.y1 - y);
      if (x > v.x + v.w || x + w < v.x || y > v.y + v.h || y + h < v.y) continue;
      hiTiles[k] = el('image', {href: `img/terrain/hi/${k}.webp`, x, y, width: w, height: h, preserveAspectRatio: 'none', class: 'map-relief'}, gHi);
    }
  }
  function reset() {
    const r = svg.getBoundingClientRect();
    const ar = r.height / Math.max(1, r.width) || 1;
    // 위쪽 보기 단추와 아래 범례 자리를 비운다
    const padT = 44 / Math.max(1, r.height), padB = 40 / Math.max(1, r.height);
    const fh = full.h / (1 - padT - padB);
    let w = full.w * 1.02, h = w * ar;
    if (h < fh) { h = fh; w = h / ar; }
    setView({x: (full.w - w) / 2 - 10, y: -h * padT - 4, w, h});
  }
  function boxOf(id) { return DB[id] || (MAP.units[id] || MAP.zones[id] || {}).b; }
  function focus(id, k) {
    const b = boxOf(id); if (!b) return;
    const [x0, y0, x1, y1] = b;
    const w = Math.max((x1 - x0) * 2.6, k || (DB[id] ? 60 : 240));
    const r = svg.getBoundingClientRect();
    const h = w * (r.height / Math.max(1, r.width));
    setView({x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h});
  }
  function zoomAt(f, cx, cy) {
    const v = Object.assign({}, view);
    v.x = cx - (cx - v.x) * f; v.y = cy - (cy - v.y) * f; v.w *= f; v.h *= f;
    setView(v);
  }
  function toMap(clientX, clientY) {
    const r = svg.getBoundingClientRect();
    return [view.x + (clientX - r.left) / r.width * view.w, view.y + (clientY - r.top) / r.height * view.h];
  }
  function bindInput() {
    const pts = new Map();
    let drag = null, moved = 0, pinch0 = null;
    svg.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = toMap(e.clientX, e.clientY); zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, x, y); }, {passive: false});
    svg.addEventListener('pointerdown', e => {
      svg.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { drag = {x: e.clientX, y: e.clientY, v: Object.assign({}, view)}; moved = 0; }
      if (pts.size === 2) { const a = [...pts.values()]; pinch0 = {d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), v: Object.assign({}, view), c: toMap((a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2)}; drag = null; }
    });
    svg.addEventListener('pointermove', e => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && pinch0) {
        const a = [...pts.values()]; const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
        const f = pinch0.d / Math.max(10, d);
        const v = Object.assign({}, pinch0.v); const [cx, cy] = pinch0.c;
        v.w = pinch0.v.w * f; v.h = pinch0.v.h * f; v.x = cx - (cx - pinch0.v.x) * f; v.y = cy - (cy - pinch0.v.y) * f;
        setView(v); moved = 99; return;
      }
      if (drag) {
        const r = svg.getBoundingClientRect();
        const dx = (e.clientX - drag.x) / r.width * view.w, dy = (e.clientY - drag.y) / r.height * view.h;
        moved = Math.max(moved, Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y));
        if (moved > 4) setView({x: drag.v.x - dx, y: drag.v.y - dy, w: drag.v.w, h: drag.v.h});
      } else if (e.pointerType === 'mouse') hover(e);
    });
    const end = e => {
      const wasTap = drag && moved <= 4 && pts.size === 1;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch0 = null;
      if (wasTap) {
        const t = document.elementFromPoint(e.clientX, e.clientY);
        const id = t && t.getAttribute && t.getAttribute('data-r');
        if (id && onPick) onPick(id, level);
      }
      if (!pts.size) drag = null;
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', e => { pts.delete(e.pointerId); drag = null; pinch0 = null; });
    svg.addEventListener('pointerleave', () => { tip.hidden = true; });
    window.addEventListener('resize', () => setView(Object.assign({}, view)));
  }
  let tipFn = null;
  function hover(e) {
    const t = document.elementFromPoint(e.clientX, e.clientY);
    const id = t && t.getAttribute && t.getAttribute('data-r');
    if (!id || !tipFn) { tip.hidden = true; return; }
    tip.innerHTML = tipFn(id, level);
    tip.hidden = false;
    const r = host.getBoundingClientRect();
    let x = e.clientX - r.left + 14, y = e.clientY - r.top + 12;
    if (x + 240 > r.width) x = e.clientX - r.left - 250;
    if (y + 130 > r.height) y = e.clientY - r.top - 130;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function paint(colorOf, selected, marks, tipf) {
    lastPaint = [colorOf, selected, marks, tipf];
    tipFn = tipf;
    if (m3) { Map3D.paint(colorOf, selected, marks, tipf); return; }
    for (const id in paths) {
      const c = colorOf(id);
      const p = paths[id];
      if (p._f !== c.fill) { p.style.fill = c.fill; p._f = c.fill; }
      const sel = id === selected;
      if (p._s !== sel) { p.classList.toggle('sel', sel); p._s = sel; }
      if (p._h !== !!c.hatch) { p.classList.toggle('hatch', !!c.hatch); p._h = !!c.hatch; }
    }
    gMarks.textContent = '';
    groupMarks(marks, level).forEach(({x, y, L}) => {
      const ws = L.map(m => 18 + (m.n > 1 ? String(m.n).length * 5.5 + 2 : 0));
      let x0 = -(ws.reduce((a, b) => a + b, 0) + (L.length - 1) * 2) / 2;
      const g = el('g', {class: 'mk', transform: `translate(${x},${y - 13 * unit}) scale(${unit})`}, gMarks);
      L.forEach((m, i) => {
        const w = ws[i];
        el('rect', {x: x0, y: -9, width: w, height: 18, rx: 2, class: 'mk-bg ' + m.cls}, g);
        const ic = el('g', {transform: `translate(${x0 + 2},-7) scale(.5833)`, class: 'mk-ic'}, g);
        ic.innerHTML = ICON_PATHS[m.ic] || '';
        if (m.n > 1) { const t = el('text', {x: x0 + 18, y: 3.6, class: 'mk-t'}, g); t.textContent = m.n; }
        if (m.t) { const tt = document.createElementNS(NS, 'title'); tt.textContent = m.t; g.appendChild(tt); }
        x0 += w + 2;
      });
    });
  }
  // 표식: 멀리서는 도, 중간에서는 권역, 가까이서는 군현별로 같은 문양을 합치고, 한 곳의 여러 문양은 옆으로 늘어놓는다
  function groupMarks(marks, lvl) {
    const keyOf = r => lvl === 2 ? r : lvl === 1 ? DG[r].u : DG[r].z;
    const agg = {};
    (marks || []).forEach(m => { if (!DG[m.r]) return; const k = (m.fix ? m.r : keyOf(m.r)) + '|' + m.ic; const o = agg[k] || (agg[k] = {r: m.fix ? m.r : keyOf(m.r), ic: m.ic, n: 0, t: m.t, cls: m.cls || '', o: m.o || 0}); o.n += m.n || 0; });
    const byPlace = {};
    Object.values(agg).forEach(m => { (byPlace[m.r] = byPlace[m.r] || []).push(m); });
    const out = [];
    Object.keys(byPlace).forEach(r => {
      let x, y;
      if (DG[r]) { x = DG[r].lx; y = DG[r].ly; } else { const R = MAP.units[r] || MAP.zones[r]; if (!R) return; x = R.lx; y = R.ly; }
      out.push({x, y, L: byPlace[r].sort((a, b) => a.o - b.o)});
    });
    return out;
  }
  // 입체 지도 켜고 끄기. 보던 곳을 이어서 보여 준다.
  async function toggle3D(want) {
    if (want === undefined) want = !m3;
    if (want === m3 || typeof Map3D !== 'object') return;
    const btns = document.querySelectorAll('[data-m3]');
    if (want) {
      btns.forEach(b => { b.disabled = true; });
      try {
        await Map3D.open(host, {pick: onPick, box: boxOf, group: groupMarks, view: () => ({x: view.x + view.w / 2, y: view.y + view.h / 2, w: view.w})});
        m3 = true; svg.style.display = 'none'; tip.hidden = true;
        if (lastPaint) Map3D.paint.apply(null, lastPaint);
      } catch (err) { if (typeof toast === 'function') toast(err.message); else console.warn(err); }
      btns.forEach(b => { b.disabled = false; });
    } else {
      const v = Map3D.view(); Map3D.close(); m3 = false; svg.style.display = '';
      const r = svg.getBoundingClientRect(), w = Math.min(v.w, MAP.w * 1.6), h = w * (r.height / Math.max(1, r.width));
      setView({x: v.x - w / 2, y: v.y - h / 2, w, h});
    }
    try { localStorage.setItem('sengoku-3d', m3 ? '1' : '0'); } catch (e) { /* 저장 불가 */ }
    btns.forEach(b => { b.textContent = m3 ? '평면' : '입체'; b.title = m3 ? '평면 지도로' : '입체 지도로'; b.classList.toggle('on', m3); });
  }
  return {init, paint, focus: (id, k) => m3 ? Map3D.focus(id, k) : focus(id, k), reset: () => m3 ? Map3D.reset() : reset(), level: () => m3 ? Map3D.level() : level,
    zoomAt: (f) => m3 ? Map3D.zoomBy(f) : zoomAt(f, view.x + view.w / 2, view.y + view.h / 2), toggle3D, is3D: () => m3};
})();
