'use strict';
/* 노바 — 공용 도구: 숫자 표기, 시드 난수, 이름 짓기, DOM 패치, 모달·토스트 (기원의 core.js에서 가져와 다듬음) */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
function fmt(n, d = 0) {
  if (n == null || !isFinite(n)) return '–';
  const a = Math.abs(n);
  if (a >= 1e8) return (n / 1e8).toFixed(1) + '억';
  if (a >= 1e5) return (n / 1e4).toFixed(a >= 1e6 ? 0 : 1) + '만';
  if (a >= 1000) return Math.round(n).toLocaleString('ko-KR');
  return d && a < 100 && Math.round(n) !== n ? n.toFixed(d) : String(Math.round(n));
}
const sfmt = (n, d = 1) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n), d);
const pct = (x, d = 0) => (x * 100).toFixed(d) + '%';
const bar = (x, cls = '') => `<div class="bar ${cls}"><i style="width:${clamp(x * 100, 0, 100).toFixed(1)}%"></i></div>`;

/* ── 난수: 시드 고정(mulberry32). 상태에 정수 하나만 저장하면 이어서 재현된다 ── */
function mkRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function srnd(S) { S.rs = (S.rs + 0x6D2B79F5) >>> 0; let t = S.rs; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
function wpick(items, wf, r = Math.random) {
  let tot = 0; for (const it of items) tot += Math.max(0, wf(it));
  if (tot <= 0) return items[0];
  let x = r() * tot;
  for (const it of items) { x -= Math.max(0, wf(it)); if (x <= 0) return it; }
  return items[items.length - 1];
}
function shuffle(a, r = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ── 이름 짓기: 외계어 음절 ── */
const SYL = ['카', '렌', '토', '바', '실', '오', '네', '라', '쿠', '미', '즈', '아', '엘', '보', '르', '한', '티', '세', '도', '브', '크', '모', '루', '시', '안', '벨', '고', '헤', '닐', '파', '로', '케', '스', '이', '자', '무', '테', '노', '페', '하', '잔', '울', '빈', '데', '쿠', '야', '레', '키', '에', '움'];
function mkName(r = Math.random, min = 2, max = 3) {
  const n = min + Math.floor(r() * (max - min + 1));
  let s = ''; for (let i = 0; i < n; i++) s += pick(SYL, r);
  return s;
}

/* ── DOM 패치: 바뀐 부분만 고쳐 실시간 화면에서도 버튼이 깨지지 않게 ── */
function patch(el, html) {
  if (!el) return;
  const t = document.createElement(el.tagName);
  t.innerHTML = html;
  patchKids(el, t);
}
function patchKids(a, b) {
  const an = a.childNodes, bn = b.childNodes;
  for (let i = 0; i < bn.length; i++) {
    const x = an[i], y = bn[i];
    if (!x) { a.appendChild(y.cloneNode(true)); continue; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y.cloneNode(true), x); continue; }
    if (x.nodeType === 3 || x.nodeType === 8) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
    if (x.nodeType !== 1) continue;
    if (x.tagName === 'CANVAS') continue;
    for (const at of Array.from(x.attributes)) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of Array.from(y.attributes)) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    if (x.tagName === 'TEXTAREA' || (x.tagName === 'INPUT' && x === document.activeElement)) continue;
    patchKids(x, y);
  }
  while (an.length > bn.length) a.removeChild(a.lastChild);
}

/* ── 공용 UI: 모달·토스트 ── */
const UI = {
  _ok: null, _close: null, modalOpen: false,
  modal(html, opt = {}) {
    const m = $('#modal');
    m.innerHTML = `<div class="mbox ${opt.cls || ''}" role="dialog">${opt.noX ? '' : '<button class="mx" data-a="ui.close" aria-label="닫기">✕</button>'}${html}</div>`;
    m.classList.add('on');
    UI._ok = opt.onOk || null; UI._close = opt.onClose || null; UI.modalOpen = true;
    const f = m.querySelector('input,textarea'); if (f && !opt.noFocus) setTimeout(() => f.focus(), 30);
  },
  close() {
    const m = $('#modal'); m.classList.remove('on'); m.innerHTML = '';
    const f = UI._close; UI._close = null; UI._ok = null; UI.modalOpen = false;
    if (f) f();
  },
  confirm(title, body, okLabel, onOk, opt = {}) {
    UI.modal(`<h2>${title}</h2><div class="mbody">${body}</div><div class="mbtns"><button class="btn ghost" data-a="ui.close">취소</button><button class="btn ${opt.danger ? 'danger' : 'primary'}" data-a="ui.ok">${okLabel}</button></div>`, { onOk });
  },
  toast(msg, cls = '') {
    const t = $('#toast'); if (!t) return;
    const d = document.createElement('div'); d.className = 'tst ' + cls; d.innerHTML = msg;
    t.appendChild(d);
    while (t.children.length > 4) t.removeChild(t.firstChild);
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, 3200);
  },
};


