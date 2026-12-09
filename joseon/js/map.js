'use strict';
/* 조선 가문기 — 지도(SVG). mapdata.js의 경계선(arc)으로 군현을 그리고,
   권역(좌·우도 등) 경계를 가늘게, 8도 경계를 굵게 덧그린다. 멀리서는 도, 중간에서는 권역, 가까이서는 군현 이름.
   표식은 흑백 문양(icons.js)으로 그린다. */
const MapView = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  let svg, gRegions, gLabels, gMarks, view, host, tip;
  const paths = {};
  const full = {x: 0, y: 0, w: MAP.w, h: MAP.h};
  let onPick = null, unit = 1, lastPaint = null, level = 0; // 0 도 · 1 권역 · 2 군현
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
    svg = el('svg', {viewBox: `0 0 ${MAP.w} ${MAP.h}`, class: 'map-svg', role: 'img', 'aria-label': '한반도 지도'});
    el('rect', {x: -2000, y: -2000, width: 6000, height: 6000, class: 'map-sea'}, svg);
    gRegions = el('g', {class: 'map-regions'}, svg);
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
    level = u < 0.12 ? 2 : u < 0.42 ? 1 : 0;
    svg.classList.toggle('lv1', level >= 1); svg.classList.toggle('lv2', level >= 2);
    placeLabels(zlabels, level === 0, v, u, 7);
    placeLabels(ulabels, level === 1, v, u, 6);
    placeLabels(dlabels, level === 2, v, u, 5);
    if (lastPaint) paint.apply(null, lastPaint);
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
    for (const id in paths) {
      const c = colorOf(id);
      const p = paths[id];
      if (p._f !== c.fill) { p.style.fill = c.fill; p._f = c.fill; }
      const sel = id === selected;
      if (p._s !== sel) { p.classList.toggle('sel', sel); p._s = sel; }
      if (p._h !== !!c.hatch) { p.classList.toggle('hatch', !!c.hatch); p._h = !!c.hatch; }
    }
    // 표식: 멀리서는 도, 중간에서는 권역, 가까이서는 군현별로 같은 문양을 합친다
    gMarks.textContent = '';
    const keyOf = r => level === 2 ? r : level === 1 ? DG[r].u : DG[r].z;
    const agg = {};
    (marks || []).forEach(m => { if (!DG[m.r]) return; const k = (m.fix ? m.r : keyOf(m.r)) + '|' + m.ic; const o = agg[k] || (agg[k] = {r: m.fix ? m.r : keyOf(m.r), ic: m.ic, n: 0, t: m.t, cls: m.cls || '', o: m.o || 0}); o.n += m.n || 0; });
    // 한 곳에 여러 문양이 있으면 옆으로 늘어놓는다
    const byPlace = {};
    Object.values(agg).forEach(m => { (byPlace[m.r] = byPlace[m.r] || []).push(m); });
    Object.keys(byPlace).forEach(r => {
      let x, y;
      if (DG[r]) { x = DG[r].lx; y = DG[r].ly; } else { const R = MAP.units[r] || MAP.zones[r]; if (!R) return; x = R.lx; y = R.ly; }
      const L = byPlace[r].sort((a, b) => a.o - b.o);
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
  return {init, paint, focus, reset, level: () => level, zoomAt: (f) => zoomAt(f, view.x + view.w / 2, view.y + view.h / 2)};
})();
