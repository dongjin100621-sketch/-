'use strict';
/* 기원 — 공용 뼈대
   전역 상태 G(계보 lin + 단계별 상태), 난수, 저장·불러오기, 단계 전환, 모달·토스트, DOM 패치, 제목 화면, 연대기.
   단계 모듈(cell/evo/civ/space)은 O.stages[id] = { enter(), leave(), act(a, el, ev), quick(lin) } 로 스스로 등록한다. */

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

/* ── 본체 ── */
const O = {
  KEY: 'origin-save-v1',
  G: null,
  stages: {},
  cur: null,
  ORDER: ['cell', 'evo', 'civ', 'space'],
  NAMES: { cell: '원시 바다', evo: '진화', civ: '문명', space: '은하' },

  newLineage(name, hue) {
    return { name, hue, diet: null, cellParts: {}, evo: [], biome: null, ethos: null, unify: null, chron: [], civTech: 0, started: Date.now() };
  },
  newGame(name, hue) {
    O.G = { v: 1, stage: 'cell', lin: O.newLineage(name, hue), cell: null, evo: null, civ: null, space: null };
    O.go('cell');
  },
  /* 단계 건너뛰기: 앞 단계 결과를 무작위로 채우고 바로 그 단계에서 시작 */
  quickStart(stage) {
    const hue = Math.floor(Math.random() * 360);
    O.G = { v: 1, stage, lin: O.newLineage(mkName(Math.random, 2, 3), hue), cell: null, evo: null, civ: null, space: null };
    for (const s of O.ORDER) {
      if (s === stage) break;
      O.stages[s].quick(O.G.lin);
    }
    O.go(stage);
  },
  go(stage) {
    if (O.cur && O.stages[O.cur]) O.stages[O.cur].leave();
    UI.close();
    O.G.stage = stage;
    O.cur = stage;
    document.body.dataset.stage = stage;
    $('#app').innerHTML = '';
    O.stages[stage].enter();
    O.save(true);
  },
  /* 단계 완료 → 연대기 화면 → 다음 단계 */
  complete(stage, entry) {
    const lin = O.G.lin;
    lin.chron = lin.chron.filter(c => c.stage !== stage);
    lin.chron.push(Object.assign({ stage }, entry));
    O.stages[stage].leave();
    O.cur = null;
    const i = O.ORDER.indexOf(stage);
    O.G.stage = i < O.ORDER.length - 1 ? 'chron:' + O.ORDER[i + 1] : 'end';
    O.save(true);
    O.showChronicle(O.ORDER[i + 1]);
  },
  showChronicle(next) {
    document.body.dataset.stage = 'chron';
    const lin = O.G.lin;
    const items = lin.chron.map(c => `<li><div class="ch-st">${O.NAMES[c.stage] || c.stage}</div><h3>${esc(c.title)}</h3><p>${c.text}</p>${c.gains && c.gains.length ? `<ul class="gains">${c.gains.map(g => `<li>${g}</li>`).join('')}</ul>` : ''}</li>`).join('');
    $('#app').innerHTML = `<div class="chron"><canvas id="bg"></canvas><div class="chron-in">
      <h1>${esc(lin.name)}의 연대기</h1>
      <ol class="chron-list">${items}</ol>
      ${next ? `<div class="chron-next"><p class="dim">다음 단계: <b>${O.NAMES[next]}</b></p><button class="btn primary big" data-a="ui.next" data-v="${next}">${O.NAMES[next]}의 시대로 ▶</button></div>`
        : `<div class="chron-next"><button class="btn primary big" data-a="ui.title">처음 화면으로</button></div>`}
    </div></div>`;
    Stars.start($('#bg'));
  },

  /* ── 저장 ── */
  save(quiet) {
    if (!O.G) return false;
    try {
      if (O.cur && O.stages[O.cur].beforeSave) O.stages[O.cur].beforeSave();
      localStorage.setItem(O.KEY, JSON.stringify(O.G));
      if (!quiet) UI.toast('저장했습니다');
      return true;
    } catch (e) { if (!quiet) UI.toast('저장하지 못했습니다', 'bad'); return false; }
  },
  load() {
    try { const raw = localStorage.getItem(O.KEY); if (!raw) return null; const g = JSON.parse(raw); return g && g.v === 1 && g.lin ? g : null; }
    catch (e) { return null; }
  },
  resume(g) {
    O.G = g;
    const st = g.stage || 'cell';
    if (st.startsWith('chron:')) { O.showChronicle(st.slice(6)); return; }
    if (st === 'end') { O.showChronicle(null); return; }
    O.go(st);
  },
  exportStr() { return btoa(unescape(encodeURIComponent(JSON.stringify(O.G)))); },
  importStr(s) {
    const g = JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
    if (!g || g.v !== 1 || !g.lin) throw new Error('형식이 다릅니다');
    O.resume(g);
  },

  /* ── 제목 화면 ── */
  title() {
    if (O.cur && O.stages[O.cur]) O.stages[O.cur].leave();
    O.cur = null;
    document.body.dataset.stage = 'title';
    const has = !!O.load();
    $('#app').innerHTML = `<div class="title"><canvas id="bg"></canvas><div class="title-in">
      <div class="logo"><span>起</span></div>
      <h1>기원</h1>
      <p class="sub">원시 세포에서 은하 제국까지</p>
      <div class="tbtns">
        ${has ? '<button class="btn primary big" data-a="ui.continue">이어하기</button>' : ''}
        <button class="btn ${has ? '' : 'primary'} big" data-a="ui.new">새 계보 시작</button>
        <button class="btn" data-a="ui.quick">단계 골라 시작</button>
        <button class="btn ghost" data-a="ui.import">불러오기</button>
        <button class="btn ghost" data-a="ui.help">도움말</button>
      </div>
      <ol class="stages">
        <li><b>1</b> 원시 바다<span>세포로 먹고 피하며 몸을 진화시킨다</span></li>
        <li><b>2</b> 진화<span>기관을 얻고 생물군계를 넓혀 지성에 이른다</span></li>
        <li><b>3</b> 문명<span>부족에서 행성 통일, 그리고 초광속 이론까지</span></li>
        <li><b>4</b> 은하<span>성계를 탐사·개척하고 제국들과 겨루어 은하를 지배한다</span></li>
      </ol>
      <p class="foot dim">모든 기록은 이 브라우저에만 저장됩니다.</p>
    </div></div>`;
    Stars.start($('#bg'));
  },
  newGameDialog() {
    const hue = Math.floor(Math.random() * 360);
    UI.modal(`<h2>새 계보</h2>
      <div class="mbody">
        <label class="fld">종의 이름<input id="ngName" maxlength="12" value="${mkName()}" autocomplete="off"></label>
        <div class="fld">몸 빛깔<div class="hues">${[0, 30, 55, 90, 140, 175, 200, 225, 260, 290, 320, 345].map(h => `<button class="hue ${Math.abs(h - hue) < 16 ? 'on' : ''}" data-a="ui.hue" data-v="${h}" style="--h:${h}"></button>`).join('')}</div></div>
        <p class="dim small">이름과 빛깔은 은하 시대까지 이어집니다.</p>
      </div>
      <div class="mbtns"><button class="btn ghost" data-a="ui.close">취소</button><button class="btn primary" data-a="ui.ok">원시 바다로</button></div>`, {
      onOk: () => {
        const name = ($('#ngName').value || '').trim() || mkName();
        const sel = $('.hue.on');
        O.newGame(name, sel ? +sel.dataset.v : hue);
      }
    });
    if (!$('.hue.on')) $('.hue').classList.add('on');
  },
  menu() {
    const inStage = !!O.cur;
    if (inStage && O.stages[O.cur].pause) O.stages[O.cur].pause(true);
    UI.modal(`<h2>메뉴</h2><div class="mbody menu">
      <button class="btn" data-a="ui.save">저장</button>
      <button class="btn" data-a="ui.export">문자열로 내보내기</button>
      <button class="btn" data-a="ui.import">문자열 불러오기</button>
      <button class="btn" data-a="ui.help">도움말</button>
      <button class="btn" data-a="ui.chron">연대기 보기</button>
      <button class="btn ghost" data-a="ui.title">처음 화면으로</button>
    </div>`);
  },
  help() {
    UI.modal(`<h2>도움말</h2><div class="mbody help">
      <h3>1. 원시 바다</h3><p>화면을 누르고 있거나(휴대폰) 마우스를 누른 채 움직이면 그쪽으로 헤엄칩니다. WASD·방향키도 됩니다. 먹이를 먹어 <b>DNA</b>를 모으고 🧬 진화에서 기관을 삽니다. 여과 입은 식물, 턱은 고기를 먹습니다. 다섯 번 자라면 다세포 생물로 진화할 수 있습니다.</p>
      <h3>2. 진화</h3><p>한 번에 수백만 년이 흐릅니다. 변이 점수로 형질을 얻고, 생물군계에 맞는 몸을 갖추면 개체군이 그곳으로 퍼집니다. 언어와 손(또는 촉수)을 갖춘 뒤 지능이 충분하면 지성을 얻습니다.</p>
      <h3>3. 문명</h3><p>지역을 개척·정복·동화·통합해 행성을 하나로 묶고 초광속 이론을 연구하면 우주로 나갑니다. 어떤 방식으로 통일했는지가 은하 시대의 이념이 됩니다.</p>
      <h3>4. 은하</h3><p>실시간(일시 정지 가능)으로 흐릅니다. 탐사선으로 성계를 조사하고, 건설선으로 전초 기지를 세워 영토를 넓히고, 식민지에 구역과 건물을 지어 경제를 키우세요. 연구는 분야마다 세 장의 카드 중 하나를 고릅니다. 다른 제국과 조약을 맺거나 전쟁을 벌이고, 후반에 은하 밖에서 오는 위기를 막아야 합니다. 은하 성계의 절반을 지배하거나 다른 제국을 모두 무너뜨리면 승리합니다.</p>
      <p class="dim">단축키(은하): 스페이스 일시 정지, 1–4 속도, Esc 창 닫기.</p>
    </div>`);
  },
  quickDialog() {
    UI.modal(`<h2>단계 골라 시작</h2><div class="mbody menu">
      <p class="dim small">앞 단계의 결과는 무작위로 정해집니다.</p>
      ${O.ORDER.map((s, i) => `<button class="btn" data-a="ui.quickgo" data-v="${s}">${i + 1}. ${O.NAMES[s]}</button>`).join('')}
    </div>`);
  },

  /* ── 공용 클릭 처리 ── */
  act(a, el, ev) {
    const v = el.dataset.v;
    switch (a) {
      case 'ui.close': UI.close(); break;
      case 'ui.ok': {
        // 입력값을 읽을 수 있게 창을 연 채로 실행하고, 실행 중에 새 창이 열리지 않았으면 닫는다
        const f = UI._ok, m = $('#modal .mbox');
        UI._ok = null; UI._close = null;
        if (f) f();
        if ($('#modal .mbox') === m && m) UI.close();
        break;
      }
      case 'ui.hue': document.querySelectorAll('.hue').forEach(b => b.classList.toggle('on', b === el)); break;
      case 'ui.new':
        if (O.load()) UI.confirm('새 계보', '지금까지의 저장이 지워집니다. 새로 시작할까요?', '새로 시작', () => setTimeout(() => O.newGameDialog(), 0), { danger: true });
        else O.newGameDialog();
        break;
      case 'ui.continue': { const g = O.load(); if (g) O.resume(g); break; }
      case 'ui.quick': O.quickDialog(); break;
      case 'ui.quickgo': UI.close(); O.quickStart(v); break;
      case 'ui.next': O.go(v); break;
      case 'ui.title': UI.close(); O.save(true); O.title(); break;
      case 'ui.menu': O.menu(); break;
      case 'ui.help': O.help(); break;
      case 'ui.save': O.save(); UI.close(); break;
      case 'ui.chron': {
        const lin = O.G && O.G.lin; if (!lin) break;
        UI.modal(`<h2>${esc(lin.name)}의 연대기</h2><div class="mbody"><ol class="chron-list small">${lin.chron.map(c => `<li><div class="ch-st">${O.NAMES[c.stage]}</div><h3>${esc(c.title)}</h3><p>${c.text}</p></li>`).join('') || '<p class="dim">아직 기록이 없습니다.</p>'}</ol></div>`);
        break;
      }
      case 'ui.export': {
        if (!O.G) break; O.save(true);
        UI.modal(`<h2>내보내기</h2><div class="mbody"><p class="dim small">이 문자열을 복사해 두었다가 불러오기에 붙여 넣으세요.</p><textarea id="exp" rows="6" readonly>${O.exportStr()}</textarea></div><div class="mbtns"><button class="btn primary" data-a="ui.copy">복사</button></div>`, { noFocus: true });
        break;
      }
      case 'ui.copy': { const t = $('#exp'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); } UI.toast('복사했습니다'); break; }
      case 'ui.import':
        UI.modal(`<h2>불러오기</h2><div class="mbody"><textarea id="imp" rows="6" placeholder="내보낸 문자열을 붙여 넣으세요"></textarea></div><div class="mbtns"><button class="btn ghost" data-a="ui.close">취소</button><button class="btn primary" data-a="ui.doimport">불러오기</button></div>`);
        break;
      case 'ui.doimport': {
        const s = ($('#imp') || {}).value || '';
        try { UI.close(); O.importStr(s); UI.toast('불러왔습니다'); } catch (e) { UI.toast('불러오지 못했습니다: ' + e.message, 'bad'); }
        break;
      }
      default: return false;
    }
    return true;
  },
};

/* ── 제목·연대기 배경 별밭 ── */
const Stars = (() => {
  let cv = null, raf = 0, pts = [];
  function start(c) {
    stop(); cv = c; if (!cv) return;
    const r = mkRng(7);
    pts = Array.from({ length: 260 }, () => ({ x: r(), y: r(), z: r(), h: r() < 0.15 ? 200 + r() * 60 : r() < 0.3 ? 30 + r() * 20 : 0 }));
    const loop = t => {
      if (!cv || !cv.isConnected) { stop(); return; }
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bgr = g.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, Math.max(w, h));
      bgr.addColorStop(0, '#1a1638'); bgr.addColorStop(0.5, '#0b0d1c'); bgr.addColorStop(1, '#05060c');
      g.fillStyle = bgr; g.fillRect(0, 0, w, h);
      // 성운
      const neb = g.createRadialGradient(w * 0.25, h * 0.7, 0, w * 0.25, h * 0.7, w * 0.5);
      neb.addColorStop(0, 'rgba(80,40,140,0.25)'); neb.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = neb; g.fillRect(0, 0, w, h);
      for (const p of pts) {
        const x = ((p.x + t * 0.000004 * (0.3 + p.z)) % 1) * w, y = p.y * h;
        const tw = 0.6 + 0.4 * Math.sin(t * 0.002 * (0.5 + p.z) + p.x * 50);
        g.fillStyle = p.h ? `hsla(${p.h},80%,75%,${0.5 * tw})` : `rgba(255,255,255,${(0.25 + p.z * 0.6) * tw})`;
        const s = 0.5 + p.z * 1.4; g.fillRect(x, y, s, s);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; cv = null; }
  return { start, stop };
})();

/* ── 입력 연결 ── */
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const a = el.dataset.a;
  if (a.startsWith('ui.')) { O.act(a, el, ev); return; }
  if (O.cur && O.stages[O.cur]) O.stages[O.cur].act(a, el, ev);
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && UI.modalOpen) { UI.close(); ev.preventDefault(); return; }
  if (ev.key === 'Enter' && UI.modalOpen && UI._ok && ev.target.tagName !== 'TEXTAREA') { O.act('ui.ok', document.body, ev); ev.preventDefault(); }
});
$('#modal') && $('#modal').addEventListener('click', ev => { if (ev.target.id === 'modal' && !$('#modal .mbox.lock')) UI.close(); });
setInterval(() => { if (O.cur && O.G) O.save(true); }, 20000);
window.addEventListener('pagehide', () => { if (O.cur && O.G) O.save(true); });
