'use strict';
/* 한강의 기적 — 세계 지도(SVG). worlddata.js(Natural Earth 1:110m, 태평양 중심)의 나라를 그리고,
   투자 협정을 맺은 나라·우리 공장이 있는 나라를 색으로 보여 준다. 나라를 누르면 세계 탭에 그 나라 투자 정보가 나온다. */
const WorldView = (function () {
  const NS = 'http://www.w3.org/2000/svg';
  let svg, host, tip, view, onPick = null, tipFn = null;
  const paths = {}, labels = {};
  const ISO2OV = {}; OVERSEAS.forEach(o => { if (o.iso) ISO2OV[o.iso] = o.id; });
  const KNAME = {'410': '대한민국', '408': '북한'};
  function el(tag, a, p) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function init(container, pick) {
    host = container; onPick = pick;
    svg = el('svg', {viewBox: `0 0 ${WORLD.w} ${WORLD.h}`, class: 'world-svg', role: 'img', 'aria-label': '세계 지도'});
    el('rect', {x: -1000, y: -1000, width: 4000, height: 3000, class: 'w-sea'}, svg);
    // 위선·경선(30도 간격)
    const g0 = el('g', {class: 'w-grid'}, svg);
    for (let lon = -180; lon <= 180; lon += 30) { const x = (lon + 180) / 360 * WORLD.w; el('line', {x1: x, y1: 0, x2: x, y2: WORLD.h}, g0); }
    const gC = el('g', {class: 'w-countries'}, svg);
    WORLD.c.forEach(c => { paths[c.id] = el('path', {d: c.d, class: 'w-c', 'data-iso': c.id}, gC); });
    const gL = el('g', {class: 'w-labels'}, svg);
    WORLD.c.forEach(c => {
      const ov = ISO2OV[c.id] ? OV[ISO2OV[c.id]] : null, nm = ov ? ov.n : KNAME[c.id];
      if (!nm) return;
      const t = el('text', {x: c.c[0], y: c.c[1], class: 'w-l' + (c.id === '410' ? ' kr' : ''), 'text-anchor': 'middle', 'dominant-baseline': 'middle'}, gL);
      t.textContent = nm; labels[c.id] = {t, a: c.a, n: nm.length, c: c.c};
    });
    host.appendChild(svg);
    tip = document.createElement('div'); tip.className = 'map-tip'; tip.hidden = true; host.appendChild(tip);
    view = {x: 0, y: 0, w: WORLD.w, h: WORLD.h};
    bind();
    reset();
  }
  function setView(v) {
    const r = svg.getBoundingClientRect();
    v.w = Math.max(80, Math.min(WORLD.w * 1.3, v.w));
    v.h = v.w * (r.height / Math.max(1, r.width) || WORLD.h / WORLD.w);
    view = v;
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    const u = v.w / Math.max(1, r.width || 800);
    svg.style.setProperty('--u', u.toFixed(4));
    // 이름표: 나라 크기에 비해 글자가 너무 길면 숨기고, 겹치면 큰 나라 먼저
    const placed = [];
    Object.keys(labels).map(k => [k, labels[k]]).sort((a, b) => b[1].a - a[1].a).forEach(([k, L]) => {
      const w = L.n * 10 * u, h = 12 * u, x = L.c[0] - w / 2, y = L.c[1] - h / 2;
      let ok = k === '410' || Math.sqrt(L.a) * 2.78 / u > L.n * 7;
      if (ok && k !== '410') ok = !placed.some(q => x < q[0] + q[2] && q[0] < x + w && y < q[1] + q[3] && q[1] < y + h);
      if (ok) placed.push([x, y, w, h]);
      L.t.style.display = ok ? '' : 'none';
    });
  }
  function reset() { // 아시아·태평양이 가운데 오게
    const r = svg.getBoundingClientRect(); const ar = r.height / Math.max(1, r.width) || 0.5;
    let w = WORLD.w * 0.98, h = w * ar; if (h < WORLD.h * 0.9) { h = WORLD.h * 0.95; w = h / ar; }
    setView({x: (WORLD.w - w) / 2, y: (WORLD.h - h) / 2 + 10, w, h});
  }
  function zoomAt(f, cx, cy) { const v = Object.assign({}, view); if (cx == null) { cx = v.x + v.w / 2; cy = v.y + v.h / 2; } v.x = cx - (cx - v.x) * f; v.y = cy - (cy - v.y) * f; v.w *= f; v.h *= f; setView(v); }
  function toMap(X, Y) { const r = svg.getBoundingClientRect(); return [view.x + (X - r.left) / r.width * view.w, view.y + (Y - r.top) / r.height * view.h]; }
  function bind() {
    let drag = null, moved = 0;
    svg.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = toMap(e.clientX, e.clientY); zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, x, y); }, {passive: false});
    svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); drag = {x: e.clientX, y: e.clientY, v: Object.assign({}, view)}; moved = 0; });
    svg.addEventListener('pointermove', e => {
      if (drag) { const r = svg.getBoundingClientRect(); moved = Math.max(moved, Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y)); if (moved > 4) setView({x: drag.v.x - (e.clientX - drag.x) / r.width * view.w, y: drag.v.y - (e.clientY - drag.y) / r.height * view.h, w: drag.v.w, h: drag.v.h}); }
      else if (e.pointerType === 'mouse') hover(e);
    });
    svg.addEventListener('pointerup', e => {
      if (drag && moved <= 4) { const t = document.elementFromPoint(e.clientX, e.clientY); const iso = t && t.getAttribute && t.getAttribute('data-iso'); if (iso && onPick) onPick(ISO2OV[iso] || null, iso); }
      drag = null;
    });
    svg.addEventListener('pointerleave', () => { tip.hidden = true; });
    window.addEventListener('resize', () => { if (host.offsetParent) setView(Object.assign({}, view)); });
  }
  function hover(e) {
    const t = document.elementFromPoint(e.clientX, e.clientY); const iso = t && t.getAttribute && t.getAttribute('data-iso');
    if (!iso || !tipFn) { tip.hidden = true; return; }
    const s = tipFn(ISO2OV[iso] || null, iso); if (!s) { tip.hidden = true; return; }
    tip.innerHTML = s; tip.hidden = false;
    const r = host.getBoundingClientRect(); let x = e.clientX - r.left + 14, y = e.clientY - r.top + 12;
    if (x + 250 > r.width) x -= 260; if (y + 120 > r.height) y -= 120;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  function paint(colorOf, sel, tf) {
    tipFn = tf;
    for (const iso in paths) {
      const c = colorOf(ISO2OV[iso] || null, iso), p = paths[iso];
      if (p._f !== c) { p.style.fill = c; p._f = c; }
      const on = ISO2OV[iso] && ISO2OV[iso] === sel; if (p._s !== on) { p.classList.toggle('sel', on); p._s = on; }
    }
  }
  return {init, paint, reset, zoomAt: f => zoomAt(f), get ready() { return !!svg; }};
})();
