'use strict';
/* 한강의 기적 — 지도(SVG). 지역 40곳 경로는 mapdata.js(통계청 2013 시군구 경계를 묶은 것). */
const MapView = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  let svg, gRegions, gLabels, gMarks, view, host, tip;
  const paths = {};
  const full = {x: 0, y: 0, w: MAP.w, h: MAP.h};
  let onPick = null, unit = 1, lastPaint = null;
  const labels = [];

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function init(container, pick) {
    host = container; onPick = pick;
    svg = el('svg', {viewBox: `0 0 ${MAP.w} ${MAP.h}`, class: 'map-svg', role: 'img', 'aria-label': '대한민국 지도'});
    const defs = el('defs', {}, svg);
    const pat = el('pattern', {id: 'hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)'}, defs);
    el('line', {x1: 0, y1: 0, x2: 0, y2: 6, stroke: 'rgba(255,255,255,.22)', 'stroke-width': 2}, pat);
    el('rect', {x: -2000, y: -2000, width: 6000, height: 6000, class: 'map-sea'}, svg);
    gRegions = el('g', {class: 'map-regions'}, svg);
    for (const id in MAP.regions) {
      const R = MAP.regions[id];
      const p = el('path', {d: R.d, class: 'map-r', 'data-r': id}, gRegions);
      paths[id] = p;
    }
    // 독도(울릉군 동쪽)
    el('circle', {cx: MAP.dokdo[0], cy: MAP.dokdo[1], r: 2.2, class: 'map-dokdo'}, svg);
    el('text', {x: MAP.dokdo[0], y: MAP.dokdo[1] + 11, class: 'map-small', 'text-anchor': 'middle'}, svg).textContent = '독도';
    gMarks = el('g', {class: 'map-marks'}, svg);
    gLabels = el('g', {class: 'map-labels'}, svg);
    for (const id in MAP.regions) {
      const R = MAP.regions[id];
      const t = el('text', {x: R.lx, y: R.ly, class: 'map-label', 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'data-r': id}, gLabels);
      t.textContent = shortName(R.n);
      labels.push([t, id, shortName(R.n).length]);
    }
    host.appendChild(svg);
    tip = document.createElement('div'); tip.className = 'map-tip'; tip.hidden = true; host.appendChild(tip);
    view = {x: 0, y: 0, w: MAP.w, h: MAP.h};
    bindInput();
    reset();
  }
  function shortName(n) { return n.length > 7 ? n.split('·')[0] : n; }
  function setView(v) {
    const minW = 70;
    v.w = Math.max(minW, Math.min(full.w * 1.2, v.w));
    v.h = v.w * (svg.clientHeight / Math.max(1, svg.clientWidth) || MAP.h / MAP.w);
    v.x = Math.max(-v.w * 0.4, Math.min(full.w - v.w * 0.6, v.x));
    v.y = Math.max(-v.h * 0.4, Math.min(full.h - v.h * 0.6, v.y));
    view = v;
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    // 글자·표식은 화면 픽셀 크기를 유지한다(1px = u 지도 단위)
    const u = v.w / Math.max(1, svg.clientWidth || 800);
    unit = u;
    svg.style.setProperty('--u', u.toFixed(4));
    labels.forEach(([t, id, len]) => { const b = MAP.regions[id].b; t.style.display = (b[2] - b[0]) / u > len * 10.5 || (b[3] - b[1]) / u > 60 && (b[2] - b[0]) / u > len * 7 ? '' : 'none'; });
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
    setView({x: (full.w - w) / 2 - 10, y: -h * padT + (fh - full.h) * 0 - 4, w, h});
  }
  function focus(id, k) {
    const R = MAP.regions[id]; if (!R) return;
    const [x0, y0, x1, y1] = R.b;
    const w = Math.max((x1 - x0) * 2.6, k || 240);
    const r = svg.getBoundingClientRect();
    const h = w * (r.height / Math.max(1, r.width));
    setView({x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h});
  }
  function zoomAt(f, cx, cy) {
    const v = Object.assign({}, view);
    const nw = v.w * f, nh = v.h * f;
    v.x = cx - (cx - v.x) * f; v.y = cy - (cy - v.y) * f; v.w = nw; v.h = nh;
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
        if (id && onPick) onPick(id);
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
    tip.innerHTML = tipFn(id);
    tip.hidden = false;
    const r = host.getBoundingClientRect();
    let x = e.clientX - r.left + 14, y = e.clientY - r.top + 12;
    if (x + 230 > r.width) x = e.clientX - r.left - 240;
    if (y + 120 > r.height) y = e.clientY - r.top - 120;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function paint(colorOf, selected, marks, tipf) {
    lastPaint = [colorOf, selected, marks, tipf];
    tipFn = tipf;
    for (const id in paths) {
      const c = colorOf(id);
      paths[id].style.fill = c.fill;
      paths[id].classList.toggle('sel', id === selected);
      paths[id].classList.toggle('hatch', !!c.hatch);
    }
    // 표식(우리 공장 수, 본사)
    gMarks.textContent = '';
    (marks || []).forEach(m => {
      const R = MAP.regions[m.r]; if (!R) return;
      const g = el('g', {class: 'mk ' + (m.cls || ''), transform: `translate(${R.lx},${R.ly - 14 * unit}) scale(${unit})`}, gMarks);
      if (m.star) { el('path', {d: 'M0,-6 L1.8,-1.8 6,-1.6 2.7,1.2 3.8,5.6 0,3.2 -3.8,5.6 -2.7,1.2 -6,-1.6 -1.8,-1.8Z', class: 'mk-star'}, g); }
      if (m.n) {
        const w = 8 + String(m.n).length * 5.5;
        el('rect', {x: m.star ? 7 : -w / 2, y: -6.5, width: w, height: 12, rx: 6, class: 'mk-bg'}, g);
        const t = el('text', {x: (m.star ? 7 : -w / 2) + w / 2, y: 3.2, 'text-anchor': 'middle', class: 'mk-t'}, g); t.textContent = m.n;
      }
    });
  }
  return {init, paint, focus, reset, zoomAt: (f) => zoomAt(f, view.x + view.w / 2, view.y + view.h / 2)};
})();
