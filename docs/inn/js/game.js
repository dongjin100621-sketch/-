'use strict';
/* 여관 주인 — 하루 구조(오전 소식 → 낮 일과 → 오후 손님 → 밤 정리), 친밀도, 치우기, 환각, 엔딩 */
const $ = (s) => document.querySelector(s);
const SAVE_KEY = 'inn-save-v1';
const PHASE_NAME = { morning: '오전', day: '낮', afternoon: '오후', night: '밤', ending: '마지막 날' };
const KNOCKS = { ethan: [0, 0.45], lira: [0, 0.12, 0.24, 0.36], toby: [0, 0.8], marta: [0, 0.55], noah: [0, 0.9] };
const GIFT_LINE = {
  ethan: ['ethan', '문장 닦는 기름… 아껴 쓰겠습니다.', 's'], lira: ['lira', '새 분필! 목록 새로 쓸 수 있겠다!', 's'],
  toby: ['toby', '연필이다! 이제 노트 끝까지 쓸 수 있어요!', 's'], marta: ['marta', '…약초차 주머니를 왜 나한테. …고맙군.', 's'],
  noah: ['noah', '…새 장갑. 따뜻하네요.', 's'],
};
const ROOM_THEME = {
  ethan: { wall: '#6a6e7a', blanket: '#3a4a6a' }, lira: { wall: '#7a6a8a', blanket: '#5a3b8c' }, toby: { wall: '#8a7a5a', blanket: '#5a8a3a' },
  marta: { wall: '#6a5448', blanket: '#7a3a2a' }, noah: { wall: '#4a4a5a', blanket: '#2b2a3a' },
};
const FEEL = ['아직 잘 모르는 사이', '이야기를 나누는 사이', '마음을 연 사이'];

let S = null;            // 저장되는 상태
let busy = false;        // 대사·창이 떠 있는 동안
let hover = -1;
let cleaning = null;     // { id, spots: [{kind, item, x, y, done}] }
let sceneMode = 'inn';   // inn | room | dark | title
let montage = null;      // { list, i, t0 }
let starsFx = 0;
let focus = null;         // 지금 마주 보고 이야기하는 손님 { id, e, ghost }
let reach = 0;            // 마지막 날 문으로 손을 뻗은 때

/* ───────── 그림 캐시 ───────── */
const ART = { g: {}, icon: {} };
/* 손님 그림: 크기(W)와 표정별로 한 번만 그린다 */
/* 손님 얼굴: 사용자가 준 그림(img/portraits.webp)을 쓴다. 그림이 아직 안 왔거나 없는 인물은 도트 인형으로 그린다. */
const PORT = new Image(); PORT.src = 'img/portraits.webp';
const PORT_K = 1.12; // W=250(계산대 앞)일 때 그림 배율
function portArt(id, W, e) {
  const P = typeof PORTRAITS !== 'undefined' && PORTRAITS[id];
  if (!P || !PORT.complete || !PORT.naturalWidth) return null;
  const r = P[e] || P.n, k = W / 250 * (e === 'body' ? 1 : PORT_K);
  const c = document.createElement('canvas'); c.width = Math.round(r[2] * k); c.height = Math.round(r[3] * k);
  const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(PORT, r[0], r[1], r[2], r[3], 0, 0, c.width, c.height);
  c.port = true; c.ax = Math.round(r[4] * k);
  return c;
}
function guestArt(id, W, e = 'n') {
  const k = id + '|' + W + e;
  if (!ART.g[k]) { const pa = portArt(id, W, e); if (!pa && PORTRAITS[id] && !PORT.complete) return figure(HEROES[id].spec, W, e); ART.g[k] = pa || figure(HEROES[id].spec, W, e); }
  return ART.g[k];
}
/* 물건 아이콘: 그림판에 맞는 물건이 있으면 그것을, 없으면 도트로 그린다 */
const ICON_PROP = { letters: 'envelope', pouch: 'sack', list: 'scroll', cert: 'letter', papers: 'parchment', notebook: 'book',
  menu: 'note', cups: 'tankard', tea: 'potion_g', insignia: 'emblem', map: 'map', herb: 'herb', lunch: 'bowl', gift: 'gift',
  prayer: 'prayerbook', drawing: 'picture', sword: 'sword', receipt: 'paper' };
function iconArt(kind, w = 40) {
  const k = kind + w;
  if (!ART.icon[k]) {
    const pn = ICON_PROP[kind];
    if (pn && propOk()) {
      const r = PROPS[pn], c = document.createElement('canvas'); c.width = c.height = w;
      const f = Math.min(w / r[2], w / r[3]);
      prop(c.getContext('2d'), pn, w / 2, w - (w - r[3] * f) / 2, f);
      ART.icon[k] = c;
    } else ART.icon[k] = itemIcon(kind, w);
  }
  return ART.icon[k];
}
// 가구 그림이 늦게 오면 이미 그린 배경을 다시 그린다
PROPIMG.addEventListener('load', () => { L = null; ART.icon = {}; });
let L = null; // 정적 층
function layers() {
  if (L) return L;
  L = { bg: paintInn(), counter: paintCounter(), sky: {}, decor: null, decorKey: '', light: null, lightKey: '', lightT: 0, room: {} };
  return L;
}
function skyArt(ph, front) { const k = ph + front; if (!layers().sky[k]) L.sky[k] = paintSky(ph, front); return L.sky[k]; }

/* ───────── 상태 ───────── */
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function newGame() {
  const deep = shuffle(Object.keys(HEROES).filter((k) => HEROES[k].kind === 'deep'));
  const H = {};
  for (const id in HEROES) H[id] = { aff: 0, st: 'none', ti: 0, talked: 0, fed: 0, eaten: [], pack: [], seat: -1, leg: 0, mem: [], since: 0, cleanedDay: 0 };
  deep.forEach((id, i) => { H[id].slot = i; });
  S = { day: 1, phase: 'morning', coin: CONFIG.START_COIN, inv: { herb: 2, barley: 1 }, dish: { stew: 4 }, warmth: 0, acts: CONFIG.ACTIONS_PER_DAY,
    H, order: [], firstCleared: null, ghost: null, halluCount: 0, shineDay: 0, met: [], kept: {}, started: false };
}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간 없음 */ } }
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.H) { S = s; return true; } } catch (e) { /* 무시 */ } return false; }

const hero = (id) => HEROES[id];
const st = (id) => S.H[id];
function tier(id) { const a = st(id).aff; return a >= CONFIG.TIERS[1] ? 2 : a >= CONFIG.TIERS[0] ? 1 : 0; }
function addAff(id, d) { if (!d) return; const h = st(id); h.aff = Math.max(-3, Math.min(14, h.aff + d)); }
function sched(id) {
  const H = hero(id);
  if (H.kind !== 'deep') return H.sched;
  const s = SLOTS[st(id).slot];
  return [[s.arrive, 'arrive'], [s.leave1, 'leave'], [s.back1, 'back'], [s.leave2, 'leave2'], [s.due, 'due']];
}
function eventsToday(types) {
  const out = [];
  for (const id in HEROES) for (const [d, t] of sched(id)) if (d === S.day && types.includes(t)) out.push([id, t]);
  return out;
}
const here = () => Object.keys(S.H).filter((id) => S.H[id].st === 'here');
function freeSeat(pref) {
  const used = new Set();
  for (const id of here()) { used.add(st(id).seat); if (hero(id).reserve !== undefined) used.add(hero(id).reserve); }
  if (S.ghost) used.add(S.ghost.seat);
  if (pref !== undefined && !used.has(pref)) return pref;
  const order = [1, 0, 2, 4, 3, 5];
  for (const i of order) if (!used.has(i)) return i;
  return 0;
}
function seatHero(id) { const h = st(id); h.st = 'here'; h.arr = S.arrSeq = (S.arrSeq || 0) + 1; h.seat = freeSeat(hero(id).seat); if (!S.met.includes(id)) S.met.push(id); }
function has(need) { return Object.entries(need || {}).every(([k, v]) => (S.inv[k] || 0) >= v); }
function use(need) { for (const [k, v] of Object.entries(need || {})) S.inv[k] = (S.inv[k] || 0) - v; }
const front = () => FRONT[Math.min(S.day, FRONT.length - 1)];
const todayNews = () => NEWS[S.day] || [];
const priceOf = (k) => { const n = todayNews().find((x) => x.sale === k); return n ? Math.max(1, Math.ceil(ITEMS[k].p / 2)) : ITEMS[k].p; };
const herbPrice = () => (todayNews().find((x) => x.herb) || { herb: 2 }).herb;

/* ───────── 대사창 ───────── */
function nameOf(who) { return who === 'me' ? '나' : who === 'nar' ? '' : hero(who).name; }
function show(who, text, e = 'n', opt = {}) {
  const dlg = $('#dlg');
  dlg.className = 'show ' + (who === 'me' ? 'inner' : who === 'nar' ? 'nar' : 'talk') + (opt.ghost ? ' ghost' : '');
  $('#dlgChoices').innerHTML = '';
  if (who !== 'nar' && who !== 'me') focus = { id: who, e, ghost: !!opt.ghost };
  $('#dlgName').textContent = nameOf(who);
  $('#dlgText').textContent = text;
}
function line(who, text, e = 'n', opt = {}) {
  return new Promise((res) => {
    const dlg = $('#dlg'), tx = $('#dlgText');
    show(who, '', e, opt);
    let i = 0, done = false;
    const full = text;
    tx.textContent = '';
    const tick = setInterval(() => {
      i += 1; tx.textContent = full.slice(0, i);
      if (i % 3 === 0 && who !== 'nar') SND.play('blip');
      if (i >= full.length) { clearInterval(tick); done = true; $('#dlgMore').style.visibility = 'visible'; }
    }, 22);
    $('#dlgMore').style.visibility = 'hidden';
    const adv = (ev) => {
      if (ev && ev.target.closest('#dlgChoices')) return;
      if (!done) { clearInterval(tick); tx.textContent = full; done = true; $('#dlgMore').style.visibility = 'visible'; return; }
      dlg.removeEventListener('pointerup', adv); document.removeEventListener('keydown', key);
      res();
    };
    const key = (ev) => { if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); adv(); } };
    dlg.addEventListener('pointerup', adv); document.addEventListener('keydown', key);
  });
}
function choose(opts) {
  return new Promise((res) => {
    const box = $('#dlgChoices');
    $('#dlg').classList.add('show', 'choice');
    $('#dlgMore').style.visibility = 'hidden';
    box.innerHTML = '';
    opts.forEach((o) => {
      const b = document.createElement('button');
      const ok = has(o.need);
      b.textContent = o.t + (o.need && !ok ? ' (부족함)' : '');
      b.disabled = !ok;
      b.onclick = (ev) => { ev.stopPropagation(); SND.play('pick'); box.innerHTML = ''; res(o); };
      box.appendChild(b);
    });
  });
}
async function run(steps, ctxId) {
  busy = true;
  for (const s of steps) {
    if (Array.isArray(s)) {
      const [who, text, e] = s;
      await line(who, text, e, { ghost: S.ghost && who === S.ghost.id && sceneMode === 'inn' });
    } else if (s.c) {
      const o = await choose(s.c);
      if (o.use) use(o.use);
      if (ctxId) addAff(ctxId, o.a || 0);
      if (ctxId && o.r) for (const r of o.r) if (r[0] === ctxId) { const m = st(ctxId).mem; if (!m.includes(r[1])) m.push(r[1]); if (m.length > 8) m.shift(); }
      await run(o.r || [], ctxId);
      busy = true;
    }
  }
  $('#dlg').className = '';
  focus = null;
  busy = false;
  save();
}

/* ───────── 창(패널) ───────── */
function panel(html, onAct) {
  const p = $('#panel');
  p.innerHTML = html; p.className = 'show';
  p.onclick = (ev) => { const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return; SND.play('pick'); onAct(b.dataset.act, b.dataset.arg, b); };
  busy = true;
}
function closePanel() { $('#panel').className = ''; $('#panel').innerHTML = ''; busy = false; }
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show';
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.className = ''; }, 2200);
}
function invText() {
  const parts = [];
  for (const [k, v] of Object.entries(S.inv)) if (v > 0) parts.push(`${ITEMS[k].n} ${v}`);
  return parts.join(' · ') || '비어 있음';
}
function dishText() {
  const parts = [];
  for (const [k, v] of Object.entries(S.dish)) if (v > 0) parts.push(`${DISHES[k].n} ${v}`);
  if (S.inv.liquor > 0) parts.push(`독한 술 ${S.inv.liquor}`);
  return parts.join(' · ') || '없음';
}

/* ───────── 머리 막대 ───────── */
function hud() {
  if (!S || !S.started) { $('#hud').className = ''; return; }
  $('#hud').className = 'show';
  $('#hDay').textContent = S.day >= CONFIG.DAYS ? '마지막 날' : `${S.day}일째`;
  $('#hPhase').textContent = PHASE_NAME[S.phase] || '';
  $('#hCoin').textContent = S.coin;
  $('#hFront').style.width = front() + '%';
  $('#bNext').style.display = S.phase === 'afternoon' && !busy && sceneMode === 'inn' ? '' : 'none';
  $('#hint').style.display = S.phase === 'afternoon' && !busy && sceneMode === 'inn' ? '' : 'none';
  const wait = S.phase === 'afternoon' && sceneMode === 'inn' ? waitLine().length - 1 : 0;
  const hint = wait > 0 ? `손님을 눌러 말을 걸거나 음식을 내요 · 기다리는 손님 ${wait}` : '손님을 눌러 말을 걸거나 음식을 내요';
  if ($('#hint').textContent !== hint) $('#hint').textContent = hint;
}

/* ───────── 하루 흐름 ───────── */
async function startDay() {
  S.phase = 'morning'; S.acts = CONFIG.ACTIONS_PER_DAY; save();
  SND.play('chime');
  const news = todayNews().slice();
  // 떠난 깊은 인연의 소식(친밀도가 깊을수록 진하다)
  for (const id in HEROES) {
    const H = hero(id); if (H.kind !== 'deep') continue;
    const h = st(id);
    if (h.st === 'away' && h.leg === 2 && SLOTS[h.slot].due - 1 === S.day && H.away[tier(id)]) news.push({ k: '소식', t: H.away[tier(id)] });
  }
  const rows = news.map((n) => `<li><b class="k-${n.k}">${n.k}</b>${n.t}</li>`).join('');
  panel(`<h2>오전 · 그날의 소식</h2><ul class="news">${rows}</ul>
    <div class="front"><span>마왕군을 밀어낸 정도</span><i><em style="width:${front()}%"></em></i></div>
    <div class="row"><button class="primary" data-act="go">${S.day >= CONFIG.DAYS ? '문을 연다' : '하루를 시작한다'}</button></div>`, async () => {
    closePanel();
    if (S.day >= CONFIG.DAYS) return endingDay();
    // 배웅
    for (const [id, t] of eventsToday(['leave', 'leave2', 'gone'])) {
      const h = st(id); if (h.st !== 'here') continue;
      const H = hero(id);
      let lines;
      if (t === 'gone') lines = H.gone || [];
      else lines = (t === 'leave' ? H.leave1 : H.leave2 || H.leave1)[Math.min(tier(id), (t === 'leave' ? H.leave1 : H.leave2 || H.leave1).length - 1)];
      const steps = [['nar', `${H.name}이(가) 길을 나선다.`], ...lines];
      if (h.pack.length) {
        const names = h.pack.map((k) => ITEMS[k].n).join(', ');
        steps.push(['nar', `챙겨 둔 ${names}을(를) 건넸다.`]);
        for (const k of h.pack) { if (ITEMS[k].gift && H.gift === k) { addAff(id, 3); if (GIFT_LINE[id]) steps.push(GIFT_LINE[id]); } else addAff(id, 1); }
        h.packed = h.pack.slice(); h.pack = [];
      }
      await run(steps, id);
      h.st = t === 'gone' ? 'gone' : 'away'; h.seat = -1; h.leg += t === 'gone' ? 0 : 1;
    }
    dayPhase();
  });
}

function dayPhase() {
  S.phase = 'day'; save();
  const chores = [
    ['ready', '손님 맞이 준비', '쓸고 닦고 꾸민다. 여관의 모습이 달라진다'],
    ['shop', '장보기', '재료와 선물, 붕대를 산다'],
    ['cook', '요리', '재료로 음식을 만든다'],
    ['herb', '약초 채집', '뒷산에서 약초를 캔다'],
    ['pack', '선물과 준비물 챙기기', '머무는 손님이 떠날 때 건넬 것을 싸 둔다'],
  ];
  const btns = chores.map(([k, n, d]) => `<button data-act="${k}" ${S.acts <= 0 ? 'disabled' : ''}><b>${n}</b><small>${d}</small></button>`).join('');
  panel(`<h2>낮 · 일과 <span class="sub">남은 일 ${S.acts}</span></h2><div class="chores">${btns}</div>
    <p class="inv">재료 ${invText()}<br>음식 ${dishText()}</p>
    <div class="row"><button class="primary" data-act="open">오후 장사를 시작한다</button></div>`, (a) => {
    if (a === 'open') { closePanel(); return afternoon(); }
    if (S.acts <= 0) return;
    if (a === 'ready') {
      S.acts--;
      if (S.warmth < 3) { S.warmth++; toast(['식탁에 들꽃을 꽂았다', '식탁마다 초를 놓았다', '바닥에 깔개를 깔았다'][S.warmth - 1]); }
      else { S.shineDay = S.day; toast('여관이 반짝인다. 오늘 손님들이 편히 쉰다'); }
      return dayPhase();
    }
    if (a === 'herb') {
      S.acts--; const n = 2 + (Math.random() < 0.5 ? 1 : 0); S.inv.herb = (S.inv.herb || 0) + n;
      toast(`약초 ${n}개를 캤다`); return dayPhase();
    }
    if (a === 'shop') return shop();
    if (a === 'cook') return cook();
    if (a === 'pack') return pack();
  });
}

function shop(bought = 0) {
  const rows = SHOP.map((k) => { const p = priceOf(k); return `<button data-act="buy" data-arg="${k}" ${S.coin < p ? 'disabled' : ''}><b>${ITEMS[k].n}</b><small>${p}닢${p < ITEMS[k].p ? ' (오늘 싸다)' : ''} · 가진 것 ${S.inv[k] || 0}</small></button>`; }).join('');
  panel(`<h2>장보기 <span class="sub">동전 ${S.coin}</span></h2><div class="grid3">${rows}</div>
    <div class="row"><button data-act="sell" ${(S.inv.herb || 0) < 1 ? 'disabled' : ''}>약초 한 개 팔기 (${herbPrice()}닢)</button>
    <button class="primary" data-act="done">${bought ? '돌아간다' : '그만둔다'}</button></div>`, (a, k) => {
    if (a === 'buy') { const p = priceOf(k); if (S.coin < p) return; S.coin -= p; S.inv[k] = (S.inv[k] || 0) + 1; SND.play('coin'); return shop(bought + 1); }
    if (a === 'sell') { S.inv.herb--; S.coin += herbPrice(); SND.play('coin'); return shop(bought + 1); }
    if (bought) S.acts--;
    dayPhase();
  });
}

function cook() {
  const rows = Object.entries(DISHES).filter(([k]) => k !== 'liquor').map(([k, d]) => {
    const need = Object.entries(d.need).map(([n, v]) => `${ITEMS[n].n} ${v}`).join(' + ');
    return `<button data-act="make" data-arg="${k}" ${has(d.need) ? '' : 'disabled'}><b>${d.n}</b><small>${need} → ${d.make}인분 · 있는 것 ${S.dish[k] || 0}</small></button>`;
  }).join('');
  panel(`<h2>요리</h2><div class="grid3">${rows}</div><p class="inv">재료 ${invText()}</p>
    <div class="row"><button class="primary" data-act="back">그만둔다</button></div>`, (a, k) => {
    if (a === 'make') { const d = DISHES[k]; use(d.need); S.dish[k] = (S.dish[k] || 0) + d.make; S.acts--; toast(`${d.n} ${d.make}인분을 만들었다`); }
    dayPhase();
  });
}

function pack(sel) {
  const guests = here().filter((id) => hero(id).kind !== 'pass');
  if (!guests.length) { toast('지금 머무는 손님이 없다'); return dayPhase(); }
  if (!sel || !guests.includes(sel)) sel = guests[0];
  const opts = [];
  if ((S.inv.herb || 0) >= 2) opts.push(['herb', '약초 묶음 (약초 2)']);
  if ((S.inv.bandage || 0) >= 1) opts.push(['bandage', '붕대']);
  const anyDish = Object.entries(S.dish).find(([, v]) => v > 0);
  if (anyDish) opts.push(['lunch:' + anyDish[0], `도시락 (${DISHES[anyDish[0]].n})`]);
  for (const k of ['oil', 'chalk', 'pencil', 'teabag', 'gloves']) if ((S.inv[k] || 0) >= 1) opts.push([k, ITEMS[k].n]);
  const tabs = guests.map((id) => `<button class="${id === sel ? 'on' : ''}" data-act="who" data-arg="${id}">${hero(id).name}</button>`).join('');
  const packed = st(sel).pack.map((k) => ITEMS[k].n).join(', ') || '아직 없음';
  const rows = opts.map(([k, n]) => `<button data-act="put" data-arg="${k}"><b>${n}</b></button>`).join('') || '<p class="inv">챙길 것이 없다. 장을 보거나 약초를 캐 오자.</p>';
  panel(`<h2>선물과 준비물 챙기기</h2><div class="tabs">${tabs}</div><p class="inv">${hero(sel).name}에게 싸 둔 것: ${packed}</p>
    <div class="grid3">${rows}</div><div class="row"><button class="primary" data-act="back">그만둔다</button></div>`, (a, k) => {
    if (a === 'who') return pack(k);
    if (a === 'put') {
      const h = st(sel);
      if (k === 'herb') { S.inv.herb -= 2; h.pack.push('herb'); }
      else if (k.startsWith('lunch:')) { S.dish[k.slice(6)]--; h.pack.push('lunch'); }
      else { S.inv[k]--; h.pack.push(k); }
      S.acts--; toast(`${hero(sel).name}의 짐에 넣어 두었다`);
    }
    dayPhase();
  });
}
ITEMS.lunch = { n: '도시락', icon: 'lunch' };

async function afternoon() {
  S.phase = 'afternoon'; save();
  SND.play('door');
  for (const [id, t] of eventsToday(['arrive', 'back', 'late', 'pass'])) {
    const H = hero(id), h = st(id);
    if (t === 'back' && h.st !== 'away') continue;
    seatHero(id); cur = id;
    if (t === 'arrive' || t === 'pass') { h.leg = Math.max(h.leg, 1); await run([['nar', `문이 열리고 손님이 들어왔다. ${H.title}, ${H.name}.`], ...H.intro], id); }
    if (t === 'back') {
      h.leg = 2;
      const lines = H.back1[Math.min(tier(id), H.back1.length - 1)];
      const extra = (h.packed || []).some((k) => k === 'bandage' || k === 'herb') ? [['nar', '챙겨 준 붕대와 약초가 반쯤 줄어 있었다.']] : [];
      await run([['nar', `${H.name}이(가) 돌아왔다.`], ...lines, ...extra], id);
    }
    if (t === 'late') { h.leg = 3; await run([['nar', `기한이 한참 지난 오후, 익숙한 얼굴이 문을 열었다.`], ...(h.cleanedDay ? H.late : H.lateKept)], id); }
  }
  if (S.shineDay === S.day) for (const id of here()) addAff(id, 1);
  // 환각: 상황에 따라 찾아온다
  const cleanedDeep = S.order.filter((id) => hero(id).kind === 'deep');
  if (cleanedDeep.length && S.day < CONFIG.DAYS && Math.random() < Math.min(CONFIG.HALLU_MAX, CONFIG.HALLU_PER_CLEAN * S.order.length)) {
    const metDeep = S.met.filter((id) => hero(id).kind === 'deep');
    const avg = metDeep.reduce((a, id) => a + st(id).aff, 0) / Math.max(1, metDeep.length);
    let id, type;
    if (avg < CONFIG.REGRET_BELOW) { id = S.firstCleared; type = 'regret'; }
    else {
      type = 'comfort';
      const pool = []; for (const c of cleanedDeep) for (let i = 0; i <= Math.max(0, st(c).aff); i++) pool.push(c);
      id = pool[Math.random() * pool.length | 0];
    }
    if (id) { S.ghost = { id, type, seat: freeSeat(hero(id).seat) }; SND.play('ghost'); }
  }
  save(); hud();
}

async function talkTo(id) {
  const H = hero(id), h = st(id);
  const gate = H.kind === 'deep' ? 2 : id === 'bram' ? 1 : 99;
  const t = H.talks && H.talks[h.ti];
  const canTalk = t && h.talked !== S.day && !(h.ti >= gate && h.leg < 2);
  const canFeed = h.fed !== S.day && (Object.values(S.dish).some((v) => v > 0) || S.inv.liquor > 0);
  const opts = [];
  if (canTalk) opts.push({ t: '이야기를 나눈다', k: 'talk' });
  if (canFeed) opts.push({ t: '음식을 낸다', k: 'feed' });
  opts.push({ t: '그냥 둔다', k: 'none' });
  busy = true;
  show(id, h.talked === S.day ? '(오늘은 이야기를 충분히 나눴다)' : ['…', '무슨 일이에요?', '아, 주인장.'][tier(id)], 'n');
  const o = await choose(opts);
  if (o.k === 'talk') { h.talked = S.day; h.ti++; await run(t, id); }
  else if (o.k === 'feed') await feed(id);
  else { $('#dlg').className = ''; focus = null; busy = false; }
  passOn(id);
  hud();
}
async function feed(id) {
  const H = hero(id), h = st(id);
  const opts = Object.entries(S.dish).filter(([, v]) => v > 0).map(([k]) => ({ t: DISHES[k].n, k }));
  if (S.inv.liquor > 0) opts.push({ t: '독한 술', k: 'liquor' });
  opts.push({ t: '그만둔다', k: null });
  show('nar', `${H.name}에게 무엇을 낼까?`);
  const o = await choose(opts);
  if (!o.k) { $('#dlg').className = ''; busy = false; return; }
  if (o.k === 'liquor') S.inv.liquor--; else S.dish[o.k]--;
  h.fed = S.day; S.coin += 3; SND.play('coin');
  let d, lines;
  if (H.novelty) { const fresh = !h.eaten.includes(o.k); d = fresh ? H.novelty : 0; lines = fresh ? H.foodFav : H.foodOk; }
  else if (H.food && H.food[o.k] >= 2) { d = H.food[o.k]; lines = H.foodFav; }
  else { d = (H.food && H.food[o.k]) || H.foodBase || 0; lines = H.foodOk; }
  if (!h.eaten.includes(o.k)) h.eaten.push(o.k);
  addAff(id, d);
  await run(lines || [], id);
}

async function ghostTalk() {
  const g = S.ghost, H = hero(g.id), h = st(g.id);
  const mem = h.mem.length ? h.mem[Math.random() * h.mem.length | 0] : null;
  const steps = [];
  if (g.type === 'regret') {
    steps.push(['nar', `처음 비웠던 방의 주인, ${H.name}이(가) 늘 앉던 자리에 앉아 있다.`], H.regret,
      ['me', '나는 아직, 그 방 앞을 지날 때마다 걸음이 느려진다.']);
  } else {
    steps.push(['nar', `${H.name}이(가) 앉아 있다. 그럴 리 없는데.`]);
    if (mem) steps.push(['me', `「${mem}」 그 사람은 그렇게 말했었다.`]);
    steps.push(['me', '그 사람이라면, 지금 이렇게 말했을 거야.'], H.comfort);
  }
  await run(steps);
  S.ghost = null; S.halluCount++;
  await run([['nar', '눈을 깜빡이자, 자리는 비어 있었다.']]);
  addAff(g.id, 1);
  save(); hud();
}

/* ───────── 밤 ───────── */
async function night() {
  S.phase = 'night';
  if (S.ghost) { S.ghost = null; }
  for (const id of here()) if (hero(id).kind === 'pass') { st(id).st = 'gone'; st(id).seat = -1; }
  for (const [id] of eventsToday(['due'])) { const h = st(id); if (h.st === 'away') { h.st = 'overdue'; h.since = S.day; } }
  SND.play('night'); save(); hud();
  nightPanel();
}
function nightPanel() {
  const over = Object.keys(S.H).filter((id) => st(id).st === 'overdue');
  const forced = over.some((id) => S.day - st(id).since >= CONFIG.FORCE_CLEAN_AFTER);
  const rows = over.map((id) => `<button data-act="clean" data-arg="${id}"><b>${hero(id).name}의 방</b><small>정해진 날이 지났다${S.day - st(id).since ? ` · ${S.day - st(id).since}밤을 미뤘다` : ''}</small></button>`).join('');
  const mood = over.length ? '복도 끝 방들이 조용하다.' : here().length ? '위층에서 손님들의 숨소리가 들린다.' : '여관이 조용하다.';
  panel(`<h2>밤 · 정리</h2><p class="inv">${mood}</p><div class="chores">${rows}</div>
    <div class="row"><button class="primary" data-act="sleep" ${forced ? 'disabled' : ''}>${forced ? '더는 미룰 수 없다' : '다음 날로 넘긴다'}</button></div>`, async (a, id) => {
    if (a === 'clean') { closePanel(); return startClean(id); }
    closePanel();
    S.day++;
    startDay();
  });
}

/* ───────── 치우기 ───────── */
async function startClean(id) {
  const H = hero(id);
  const t = H.kind === 'deep' ? tier(id) : 2;
  const items = (H.traces || []).filter((x) => (x.tier || 0) <= t);
  const spots = items.map((it, i) => ({ it, x: ROOM_SPOTS[i].x, y: ROOM_SPOTS[i].y, done: false }));
  spots.push({ it: H.secret, x: ROOM_SECRET.x, y: ROOM_SECRET.y, done: false, secret: true });
  cleaning = { id, spots };
  sceneMode = 'room';
  if (!layers().room[id]) L.room[id] = paintRoom(ROOM_THEME[id] || { wall: '#7a6a58', blanket: '#6a7a6a' });
  await run([['me', `정해진 날이 지났다. ${H.name}의 방 문을 연다.`], ['nar', '오래 걸리지 않을 것이다. 짐은 많지 않다. (흔적을 눌러 하나씩 치운다)']]);
}
async function cleanSpot(sp) {
  sp.done = true;
  const H = hero(cleaning.id);
  await run([['nar', `${sp.it.n}.`], ['nar', sp.it.t]]);
  if (!cleaning.spots.every((s) => s.done)) return;
  const id = cleaning.id, steps = [];
  if (H.deep && tier(id) >= 2) steps.push(['nar', H.deep]);
  steps.push(['me', '방은 금방 비었다. 흔적은 오래 남을 것이다.']);
  await run(steps);
  const h = st(id);
  h.st = 'cleaned'; h.cleanedDay = S.day;
  S.order.push(id);
  if (!S.firstCleared && H.kind === 'deep') S.firstCleared = id;
  S.kept[id] = cleaning.spots.map((s) => s.it.n);
  cleaning = null; sceneMode = 'inn';
  save();
  nightPanel();
}

/* ───────── 마지막 날 ───────── */
function returnee() {
  const cand = S.order.filter((id) => hero(id).kind === 'deep' && id !== S.firstCleared);
  if (!cand.length) return Object.keys(HEROES).find((id) => hero(id).kind === 'deep' && id !== S.firstCleared);
  let best = null;
  for (const id of cand) { // S.order 는 치운 순서 → 같으면 뒤에 치운 사람
    if (!best || st(id).aff > st(best).aff || (st(id).aff === st(best).aff && CONFIG.TIE_RULE === 'latestCleaned')) best = id;
  }
  return best;
}
async function endingDay() {
  S.phase = 'ending'; save(); hud();
  for (const id of here()) { st(id).st = 'gone'; }
  await run(ENDING_OPEN);
  // 스쳐 간 용사들
  const list = S.met.slice();
  sceneMode = 'dark';
  montage = { list, i: 0, t0: performance.now() };
  await run([['me', '불을 끄기 전에, 그동안 스쳐 간 얼굴들을 떠올렸다.']]);
  for (let i = 0; i < list.length; i++) {
    montage.i = i; montage.t0 = performance.now();
    const id = list[i], H = hero(id);
    const say = H.kind === 'deep' ? (st(id).mem.slice(-1)[0] || H.leave2[tier(id)][0][1]) : (st(id).mem.slice(-1)[0] || H.intro[0][1]);
    const kept = S.kept[id] ? ` 남은 것: ${S.kept[id][0]}.` : '';
    await run([['me', `${H.name}. 「${say}」${kept}`]]);
  }
  montage = null;
  const who = returnee();
  sceneMode = 'door'; reach = 0;
  await run([['me', '문을 닫으려는데.']]);
  SND.play('knock', KNOCKS[who]);
  await run([['nar', hero(who).knock], ['nar', '익숙한 노크.'],
    ['me', S.halluCount ? '또 그거겠지. 지친 밤이면 찾아오던, 그 얼굴들.' : '누가 올 리 없다. 이제는.'],
    { c: [{ t: '손을 뻗는다' }] }]);
  reach = performance.now();
  await run([['nar', '문고리 너머, 손끝에 차가운 손이 닿는다.'], ['nar', '이번에는, 닿는다.']]);
  sceneMode = 'inn';
  const h = st(who); h.st = 'here'; h.seat = freeSeat(hero(who).seat);
  SND.play('door');
  await run(hero(who).ending);
  if (who === 'lira') starsFx = performance.now();
  await run([['me', '그날 밤, 여관은 조금 늦게 문을 닫았다.']]);
  S.finished = true; save();
  credits(who);
}
function credits(who) {
  const names = S.met.map((id) => `<p>${hero(id).name} <small>${hero(id).title}</small></p>`).join('');
  const c = $('#credits');
  c.innerHTML = `<div class="roll"><h1>작은 여관</h1><p class="q">마왕이 쓰러지는 날까지, 작은 여관은 매일 문을 열었다.</p>
    <h3>여관에 머문 사람들</h3>${names}
    <h3>만든 것</h3><p>기획 <small>여관 주인 RPG 기획서</small></p><p>도트 그림 <small>코드로 그린 절차적 도트</small></p><p>글꼴 <small>갈무리11 (SIL OFL)</small></p>
    <h3>그리고</h3><p>문을 열어 준 당신에게</p><p class="end">끝</p>
    <button data-act="again">처음으로</button></div>`;
  c.className = 'show';
  c.onclick = (ev) => { if (ev.target.dataset.act === 'again') { localStorage.removeItem(SAVE_KEY); location.reload(); } };
}

/* ───────── 수첩·가방 ───────── */
function journal() {
  if (busy) return;
  const rows = S.met.map((id) => {
    const H = hero(id), h = st(id);
    const where = { here: '머무는 중', away: '길을 떠났다', overdue: '돌아오지 않았다', cleaned: '방을 치웠다', gone: '떠났다' }[h.st] || '';
    const feel = H.kind === 'pass' ? '스쳐 간 손님' : FEEL[tier(id)];
    const mem = h.mem.slice(-2).map((m) => `<q>${m}</q>`).join('');
    return `<div class="card"><canvas data-port="${id}" width="88" height="96"></canvas><div><b>${H.name}</b> <small>${H.title}</small><p>${where} · ${feel}</p>${mem}</div></div>`;
  }).join('') || '<p class="inv">아직 아무도 오지 않았다.</p>';
  panel(`<h2>인연 수첩</h2><div class="cards">${rows}</div><div class="row"><button class="primary" data-act="x">닫는다</button></div>`, () => { closePanel(); hud(); });
  document.querySelectorAll('[data-port]').forEach((cv) => { const f = guestArt(cv.dataset.port, 88, 'n'); cv.getContext('2d').drawImage(f, f.port ? 44 - f.ax : 0, f.port ? 96 - f.height : -18); });
}
function bag() {
  if (busy) return;
  panel(`<h2>가방</h2><p class="inv">동전 ${S.coin}<br>재료 ${invText()}<br>음식 ${dishText()}</p><div class="row"><button class="primary" data-act="x">닫는다</button></div>`, () => { closePanel(); hud(); });
}

/* ───────── 그리기 ───────── */
const cv = $('#cv'), cx = cv.getContext('2d');
cx.imageSmoothingEnabled = false;
function skyPhase() {
  if (sceneMode === 'title') return 'night';
  if (S.phase === 'ending') return 'night';
  return { morning: 'morning', day: 'day', afternoon: 'afternoon', night: 'night' }[S.phase] || 'day';
}
function decoState() {
  const d = {};
  if (!S) return d;
  for (const id of ['ethan', 'lira', 'toby', 'marta', 'noah']) if (S.H[id] && S.H[id].aff >= CONFIG.TIERS[1]) d[id] = 1;
  return d;
}
/* 계산대 앞 차례: 머무는 손님(자리 순) 다음에 환각 */
let cur = null;
function waitLine() { const q = here().sort((a, b) => (st(a).arr || 0) - (st(b).arr || 0)); if (S.ghost) q.push('ghost'); return q; }
function curGuest() {
  if (!S) return null;
  const q = waitLine();
  if (!q.includes(cur)) cur = q[0] || null;
  return cur;
}
/* 손님은 온 순서대로 맞는다: 한 손님과 볼일이 끝나면 다음 손님이 계산대 앞으로 온다(오늘 아직 이야기하지 않은 손님 먼저) */
function passOn(id) {
  const q = waitLine(); if (q.length < 2) return;
  const i = q.indexOf(id), order = q.slice(i + 1).concat(q.slice(0, Math.max(0, i)));
  const nx = order.find((k) => k === 'ghost' || st(k).talked !== S.day) || order[0];
  if (!nx || nx === cur) return;
  cur = nx; SND.play('door');
  toast(nx === 'ghost' ? '누군가 계산대 앞에 서 있다' : `${hero(nx).name}이(가) 계산대 앞으로 왔다`);
}
function drawGuest(id, x, top, W, t, o = {}) {
  const e = o.e || 'n';
  const bob = Math.floor((t + id.length * 300) / 1300) % 2;
  // 깊은 인연은 계산대 앞에서 상반신 그림으로 선다(배 아래는 계산대에 가린다)
  const body = typeof PORTRAITS !== 'undefined' && PORTRAITS[id] && PORTRAITS[id].body ? guestArt(id, W, 'body') : null;
  if (body && body.port) { cx.drawImage(body, Math.round(x - body.ax), COUNTER_Y + 78 - body.height + bob); return; }
  const blink = e === 'n' && ((t + id.length * 777) % 4700) < 130;
  const f = guestArt(id, W, blink ? 'b' : e);
  if (f.port) cx.drawImage(f, Math.round(x - f.ax), COUNTER_Y + 10 - f.height + bob); // 얼굴 그림은 어깨 아래가 계산대에 가린다
  else cx.drawImage(f, Math.round(x - W / 2), top + bob);
}
function drawInn(t) {
  const lay = layers();
  const ph = skyPhase();
  cx.drawImage(skyArt(ph, S ? front() : 0), WINDOW.x, WINDOW.y);
  cx.drawImage(lay.bg, 0, 0);
  const deco = decoState(), dk = (S ? S.warmth : 0) + JSON.stringify(deco);
  if (lay.decorKey !== dk) { lay.decor = paintDecor(S ? S.warmth : 0, deco); lay.decorKey = dk; }
  cx.drawImage(lay.decor.back, 0, 0);
  drawFire(cx, t, FIRE.x, FIRE.y, FIRE.s);
  // 손님: 계산대 앞에는 한 번에 한 명
  if (S && sceneMode === 'inn') {
    const c = focus ? (focus.ghost ? 'ghost' : focus.id) : curGuest();
    if (c === 'ghost' && S.ghost) {
      cx.save(); cx.globalAlpha = 0.42 + Math.sin(t * 0.004) * 0.12;
      drawGuest(S.ghost.id, FOCUS.x + Math.round(Math.sin(t * 0.01)), FOCUS.top, FOCUS.W, t, { e: focus ? focus.e : 'n' });
      cx.restore();
      cx.save(); cx.globalAlpha = 0.22; cx.fillStyle = '#9ab8ff';
      for (let j = 0; j < 20; j++) cx.fillRect(FOCUS.x - 90 + ((t * 0.02 + j * 9) % 180), COUNTER_Y - ((t * 0.03 + j * 13) % 200), 1, 1);
      cx.restore();
    } else if (c && c !== 'ghost') drawGuest(c, FOCUS.x, FOCUS.top, FOCUS.W, t, { e: focus ? focus.e : 'n' });
  }
  cx.drawImage(lay.counter, 0, 0);
  cx.drawImage(lay.decor.front, 0, 0);
  if (S && sceneMode === 'inn') { // 마르타 앞에는 빈 잔이 하나 더
    const c = focus ? focus.id : curGuest();
    if (c && c !== 'ghost' && hero(c).reserve !== undefined) cx.drawImage(iconArt('cups', 32), FOCUS.x + 96, COUNTER_Y + 4);
  }
  // 빛
  const flick = 0.92 + Math.sin(t * 0.013) * 0.04 + Math.sin(t * 0.031) * 0.03;
  const guestLit = S && sceneMode === 'inn' && (focus || curGuest());
  const lk = ph + (S ? S.warmth : 0) + (guestLit ? 'f' : '');
  if (!lay.light || lay.lightKey !== lk || t - lay.lightT > 140) {
    lay.light = paintLight(ph, S ? S.warmth : 0, flick, guestLit ? [{ x: FOCUS.x, y: 190, r: 200, w: 0.55 }] : []);
    lay.lightKey = lk; lay.lightT = t;
  }
  cx.drawImage(lay.light, 0, 0, SW, SH);
  // 햇빛 속 먼지
  if (ph === 'day' || ph === 'morning') {
    cx.fillStyle = 'rgba(255,240,200,0.5)';
    for (let i = 0; i < 14; i++) cx.fillRect(Math.round(50 + (hash2(i, 2) * 110) + Math.sin(t * 0.0006 + i) * 8), Math.round(150 + ((t * 0.006 + hash2(i, 3) * 120) % 120)), 1, 1);
  }
  if (starsFx) {
    const e = (t - starsFx) / 1000;
    for (let i = 0; i < 70; i++) {
      const y = ((e * 40 + hash2(i, 4) * 300) % 300) - 10;
      cx.fillStyle = ['#fff2a0', '#e3c56f', '#c8b0ff', '#ffffff'][i % 4];
      cx.fillRect(Math.round(hash2(i, 5) * SW), Math.round(y), 2, 2);
    }
  }
  // 이름표
  if (hover >= 0 && !busy && S && S.phase === 'afternoon') {
    const c = curGuest();
    const id = c === 'ghost' ? S.ghost && S.ghost.id : c;
    if (id) {
      const b = { x: FOCUS.x, head: FOCUS.top + 70 };
      const label = c === 'ghost' ? '…?' : hero(id).name;
      cx.font = '11px Galmuri11'; const w = cx.measureText(label).width + 12;
      const y = Math.round(b.head - 40);
      cx.fillStyle = '#3e2622'; cx.fillRect(Math.round(b.x - w / 2) - 1, y - 1, Math.round(w) + 2, 16);
      cx.fillStyle = '#f6ead0'; cx.fillRect(Math.round(b.x - w / 2), y, Math.round(w), 14);
      cx.fillStyle = '#3e2622'; cx.fillText(label, Math.round(b.x - w / 2 + 6), y + 11);
    }
  }
}
let doorArt = null, handArt = null;
function drawDoor(t) {
  if (!doorArt) { doorArt = paintDoorClose(); handArt = paintHand(); }
  cx.drawImage(doorArt, 0, 0);
  const knock = Math.max(0, 1 - (t % 2400) / 160);
  if (!reach && knock > 0) { cx.fillStyle = `rgba(255,210,140,${knock * 0.15})`; cx.fillRect(0, 0, SW, SH); }
  if (reach) {
    const e = Math.min(1, (t - reach) / 1400), ease = 1 - (1 - e) * (1 - e);
    cx.drawImage(handArt, Math.round(380 - ease * 60), Math.round(SH - ease * 190));
  }
}
function drawDark(t) {
  cx.fillStyle = '#0a0810'; cx.fillRect(0, 0, SW, SH);
  if (montage && montage.list[montage.i]) {
    const id = montage.list[montage.i];
    const a = Math.min(1, (t - montage.t0) / 600);
    cx.save(); cx.globalAlpha = a;
    const f = guestArt(id, 250, 's');
    if (f.port) cx.drawImage(f, 320 - f.ax, 306 - f.height); else cx.drawImage(f, 320 - 125, 30);
    cx.fillStyle = 'rgba(10,8,16,0.85)'; cx.fillRect(0, 300, SW, 60);
    cx.restore();
  }
}
let lastRoomLight = null;
function frame(t) {
  if (sceneMode === 'room' && cleaning) {
    if (!lastRoomLight) lastRoomLight = paintLight('room', 0, 1, [{ x: 551, y: 160, r: 300, w: 1.1, fire: true }, { x: 320, y: 80, r: 140, w: 0.4 }]);
    cx.drawImage(L.room[cleaning.id], 0, 0);
    for (const sp of cleaning.spots) {
      if (sp.done) continue;
      cx.drawImage(iconArt(sp.it.icon, 40), sp.x - 20, Math.round(sp.y - 20 + Math.sin(t * 0.004 + sp.x) * 1.5));
      if (sp.secret) { cx.fillStyle = `rgba(255,230,160,${0.3 + Math.sin(t * 0.006) * 0.2})`; cx.fillRect(sp.x - 22, sp.y + 22, 44, 2); }
    }
    cx.drawImage(lastRoomLight, 0, 0, SW, SH);
  } else if (sceneMode === 'dark') drawDark(t);
  else if (sceneMode === 'door') drawDoor(t);
  else drawInn(t);
  hud();
  requestAnimationFrame(frame);
}

/* ───────── 입력 ───────── */
function toStage(ev) {
  const r = cv.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / r.width * SW, y: (ev.clientY - r.top) / r.height * SH };
}
function hitSeat(p) {
  if (!S || sceneMode !== 'inn' || p.y > COUNTER_Y || !curGuest()) return -1;
  return Math.abs(p.x - FOCUS.x) < 95 && p.y > FOCUS.top + 50 ? 1 : -1;
}
cv.addEventListener('pointermove', (ev) => { const h = hitSeat(toStage(ev)); hover = h; cv.style.cursor = h >= 0 && S && S.phase === 'afternoon' && !busy ? 'pointer' : 'default'; });
cv.addEventListener('pointerup', (ev) => {
  SND.unlock();
  if (busy || !S) return;
  const p = toStage(ev);
  if (sceneMode === 'room' && cleaning) {
    const sp = cleaning.spots.find((s) => !s.done && Math.abs(p.x - s.x) < 24 && Math.abs(p.y - s.y) < 24);
    if (sp) cleanSpot(sp);
    return;
  }
  if (S.phase !== 'afternoon') return;
  if (hitSeat(p) < 0) return;
  const c = curGuest();
  if (c === 'ghost') return ghostTalk();
  if (c) talkTo(c);
});
$('#bNext').onclick = () => { if (!busy) night(); };
$('#bBook').onclick = journal;
$('#bBag').onclick = bag;
$('#bSnd').onclick = () => { $('#bSnd').textContent = SND.toggle() ? '소리 끔' : '소리'; };
$('#bSnd').textContent = SND.muted ? '소리 끔' : '소리';

/* ───────── 화면 맞춤 ───────── */
function fit() {
  const k = Math.min(innerWidth / SW, innerHeight / SH);
  const w = $('#wrap');
  w.style.transform = `translate(-50%,-50%) scale(${k})`;
}
addEventListener('resize', fit); fit();

/* ───────── 시작 ───────── */
function resume() {
  sceneMode = 'inn';
  if (S.finished) return credits(returnee());
  if (S.phase === 'morning' || S.phase === 'ending') return startDay();
  if (S.phase === 'day') return dayPhase();
  if (S.phase === 'afternoon') { hud(); return; }
  if (S.phase === 'night') return nightPanel();
}
function title() {
  sceneMode = 'title';
  const t = $('#title');
  const can = !!localStorage.getItem(SAVE_KEY);
  t.innerHTML = `<h1>작은 여관</h1><p class="q">「마왕이 쓰러지는 날까지, 작은 여관은 매일 문을 열었다.」</p>
    <div class="row"><button class="primary" data-act="new">처음부터</button>${can ? '<button data-act="cont">이어서</button>' : ''}</div>
    <p class="small">눌러서 진행 · 스페이스/엔터로 대사 넘기기</p>`;
  t.className = 'show';
  t.onclick = async (ev) => {
    const a = ev.target.dataset && ev.target.dataset.act; if (!a) return;
    SND.unlock(); SND.play('pick');
    t.className = '';
    if (a === 'cont' && load()) { resume(); return; }
    newGame(); S.started = true; sceneMode = 'inn'; S.phase = 'morning'; save();
    await run(PROLOGUE);
    startDay();
  };
}
document.fonts && document.fonts.load('11px Galmuri11');
requestAnimationFrame(frame);
title();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
