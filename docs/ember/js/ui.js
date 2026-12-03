/* 변경의 불씨 — 화면 위 조작부: 위 막대(시각·정착민·속도), 자원, 알림, 편지, 살펴보기 창, 건축·명령·구역 도구, 작업·연구·교역·기록 창, 제목 화면 */
(function () {
'use strict';
const G = globalThis.G;
const $ = s => document.querySelector(s);
const esc = G.esc;
const UI = G.UI = { HELP_X: [], BAR_X: [], TOOLS: {}, TILE_INFO: [], ALERTS: [], PTABS: [], NEEDS: [], WTABS: [], ZONE_X: [], BILL_X: [], BLD_INFO: [], ITEM_INFO: [], overlay: null, sel: [], tool: null, sub: null, speed: 1, paused: false, zoneView: false, ptab: 'state', hover: -1, drag: null, letterQ: [], autoPause: true, msgs: [] };

/* ───────────── DOM 조각 고치기(바뀐 곳만) ───────────── */
function patch(el, html) {
  if (!el) return;
  const t = document.createElement(el.tagName); t.innerHTML = html; kids(el, t);
}
function kids(a, b) {
  const an = a.childNodes, bn = b.childNodes;
  for (let i = 0; i < bn.length; i++) {
    const x = an[i], y = bn[i];
    if (!x) { a.appendChild(y.cloneNode(true)); continue; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y.cloneNode(true), x); continue; }
    if (x.nodeType === 3) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
    if (x.nodeType !== 1) continue;
    for (const at of Array.from(x.attributes)) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of Array.from(y.attributes)) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    if (x.tagName === 'CANVAS' || (x.tagName === 'INPUT' && x === document.activeElement)) continue;
    kids(x, y);
  }
  while (an.length > bn.length) a.removeChild(a.lastChild);
}
UI.patch = patch;
const barH = (f, cls) => `<div class="bar ${cls || ''}"><i style="width:${(G.clamp(f, 0, 1) * 100).toFixed(1)}%"></i></div>`;
const first = n => String(n).split(' ')[0];

/* ───────────── 일 설명 ───────────── */
G.jobText = function (p) {
  const S = G.S;
  if (p.dead) return '죽음';
  if (p.down) return p.inBed ? '침대에 누워 있음(쓰러짐)' : p.carriedBy ? '옮겨지는 중' : '쓰러져 있음';
  if (p.mental) return '정신 붕괴: ' + G.MENTAL[p.mental.k].name;
  if (p.drafted) return p.order ? (p.order.type === 'move' ? '이동 명령' : '공격 명령') : '징집됨 — 대기';
  const j = p.job; if (!j) return '생각 중';
  const B = id => { const b = S.blds.get(id); return b ? G.BLD[b.t].name : ''; };
  switch (j.type) {
    case 'eat': return '식사';
    case 'sleep': return j.lying ? '잠자는 중' : '잠자리로 가는 중';
    case 'bedrest': return '병상에서 쉬는 중';
    case 'warm': return G.hed(p, 'heat') ? '더위를 식히는 중' : '몸을 녹이는 중';
    case 'joy': return j.walk ? '산책' : j.ale != null ? '에일 마시기' : (G.BLD[(S.blds.get(j.b) || {}).t] || {}).joy || '여가';
    case 'haul': return '운반: ' + G.ITEM[j.t].name;
    case 'build': return '건설: ' + B(j.b);
    case 'decon': return '해체';
    case 'repair': return '수리: ' + B(j.b);
    case 'mine': return '채굴';
    case 'cut': return (j.act === 'harvest' ? '수확: ' : j.act === 'chop' ? '벌목: ' : '베기: ') + G.plantName(j.i);
    case 'sow': return '파종: ' + G.PLANT[G.PL[j.crop]].name;
    case 'bill': { const b = S.blds.get(j.b); const bill = b && b.bills.find(x => x.id === j.bill); return bill ? '작업: ' + G.RECIPE[bill.r].name : '작업'; }
    case 'research': return '연구: ' + (S.research.cur ? G.RESEARCH[S.research.cur].name : '');
    case 'tend': { const o = G.pawn(j.pid); return '치료: ' + (o ? first(o.name) : ''); }
    case 'feed': return '환자 먹이기';
    case 'rescue': { const o = G.pawn(j.pid); return '구조: ' + (o ? first(o.name) : ''); }
    case 'hunt': { const o = G.pawn(j.pid); return '사냥: ' + (o ? o.name : ''); }
    case 'bury': return '시신 매장';
    case 'equip': return '장비 챙기기: ' + G.ITEM[j.t].name;
    case 'smash': return '물건 부수기';
    case 'wander': return '어슬렁거림';
    case 'wait': return '대기';
  }
  return j.type;
};

/* ───────────── 메시지·편지 ───────────── */
G.onMsg = function (m) {
  UI.msgs.push({ m, t: Date.now() }); if (UI.msgs.length > 6) UI.msgs.shift();
  renderMsgs();
};
function renderMsgs() {
  const now = Date.now(); UI.msgs = UI.msgs.filter(x => now - x.t < 9000);
  patch($('#msgs'), UI.msgs.map(x => `<div class="msg ${x.m.kind}" ${x.m.at != null ? `data-a="goto" data-v="${x.m.at}"` : ''} style="opacity:${Math.min(1, (9000 - (now - x.t)) / 1500).toFixed(2)}">${esc(x.m.text)}</div>`).join(''));
}
G.onLetter = function (o) {
  if (o.danger || o.choices || o.end) { UI.letterQ.push(o.id); if (o.danger && UI.autoPause) UI.setPaused(true); if (!UI.modalOpen) showNextLetter(); }
  else UI.unread = (UI.unread || 0) + 1;
  UI.refresh(true);
};
function showNextLetter() {
  const S = G.S;
  while (UI.letterQ.length) {
    const id = UI.letterQ.shift(); const o = S.letters.find(l => l.id === id);
    if (!o || (o.choices && o.done)) continue;
    openLetter(o); return;
  }
}
UI.openLetter = o => openLetter(o);
function openLetter(o) {
  o.read = true;
  const ch = o.choices && !o.done ? o.choices.map((c, k) => `<button class="btn ${k === 0 ? 'primary' : ''}" data-a="choose" data-v="${o.id}:${k}">${esc(c.label)}</button>`).join('') : `<button class="btn primary" data-a="close">확인</button>`;
  const go = o.at != null ? `<button class="btn" data-a="goto-close" data-v="${o.at}">위치 보기</button>` : '';
  const end = o.end ? `<button class="btn" data-a="newgame">새 개척</button>` : '';
  modal(`<div class="letter ${o.kind || ''}"><h2>${esc(o.title)}</h2><p class="lt">${esc(o.text).replace(/\n/g, '<br>')}</p><div class="row end">${go}${end}${ch}</div></div>`, { noX: !!(o.choices && !o.done) });
}

/* ───────────── 모달 ───────────── */
function modal(html, opt) {
  opt = opt || {};
  const m = $('#modal');
  m.innerHTML = `<div class="mbox ${opt.cls || ''}">${opt.noX ? '' : '<button class="mx" data-a="close" aria-label="닫기">✕</button>'}${html}</div>`;
  m.classList.add('on'); UI.modalOpen = opt.kind || 'letter'; UI.modalKind = opt.kind || null;
}
function closeModal() {
  $('#modal').classList.remove('on'); $('#modal').innerHTML = ''; UI.modalOpen = false; UI.modalKind = null;
  setTimeout(showNextLetter, 50);
}
UI.closeModal = closeModal;

/* ───────────── 속도 ───────────── */
UI.setPaused = function (v) { UI.paused = v; UI.refresh(true); };
UI.setSpeed = function (s) { if (s === 0) { UI.paused = !UI.paused; } else { UI.speed = s; UI.paused = false; } UI.refresh(true); };

/* ───────────── 위 막대 ───────────── */
function topBar() {
  const S = G.S, out = G.C.outT != null ? G.C.outT : G.outTemp();
  const w = (G.WEATHER[S.weather.k] || {}).name || '';
  const icon = G.isNight() ? '☽' : (S.weather.k === 'clear' ? '☀' : S.weather.k === 'snow' ? '❄' : S.weather.k === 'fog' ? '≋' : '☂');
  patch($('#clock'), `<b>${G.dateText()}</b> <span class="dim">${G.clock()}</span><br><span>${icon} ${w} · ${Math.round(out)}°C</span>${S.eclipse > S.tick ? ' <span class="bad">검은 달</span>' : ''}${S.beacon && S.beacon.lit ? ` <span class="gold">봉화 ${Math.max(0, ((S.beacon.end - S.tick) / G.DAY)).toFixed(1)}일</span>` : ''}`);
  const cs = G.colonists();
  patch($('#cols'), cs.map(p => {
    const sel = UI.sel.some(s => s.pawn === p.id);
    const [mn] = G.breakAt(p);
    const cls = (sel ? ' sel' : '') + (p.down ? ' down' : '') + (p.drafted ? ' drafted' : '') + (p.mental ? ' mental' : '') + (p.mood < mn ? ' sad' : '');
    return `<button class="col${cls}" data-a="selcol" data-v="${p.id}" title="${esc(p.name)} — ${esc(G.jobText(p))}"><canvas width="56" height="56" data-pid="${p.id}"></canvas><span class="nm">${esc(first(p.name))}</span><span class="mb"><i style="width:${Math.round(p.mood)}%;background:${p.mood < mn ? 'var(--bad)' : p.mood < 45 ? 'var(--warn)' : 'var(--good)'}"></i></span></button>`;
  }).join(''));
  for (const cv of document.querySelectorAll('#cols canvas[data-pid]')) {
    const p = G.pawn(+cv.dataset.pid); if (!p) continue;
    const x = cv.getContext('2d'); x.clearRect(0, 0, 56, 56);
    const q = Object.assign({}, p, { down: false, job: null, path: null, carry: null, dir: 1, weapon: null, face: 'S', working: null, swing: 0 });
    G.R.drawPawnAt(x, q, 28, 38, 44, false);
  }
  const sp = [['⏸', 0], ['▶', 1], ['▶▶', 2], ['▶▶▶', 3]];
  patch($('#speed'), sp.map(([t, v]) => `<button class="sb ${(v === 0 ? UI.paused : !UI.paused && UI.speed === v) ? 'on' : ''}" data-a="speed" data-v="${v}" title="${v === 0 ? '일시 정지(Space)' : v + '배속(' + v + ')'}">${t}</button>`).join('') + `<button class="sb" data-a="menu" title="메뉴">☰</button>`);
}
function resPanel() {
  const S = G.S, keys = ['wood', 'stone', 'iron', 'silver', 'gold', 'mana', 'leather', 'fiber', 'herbs', 'medicine'];
  const cnt = {}; let nut = 0;
  for (const it of S.items.values()) { if (it.forb) continue; cnt[it.t] = (cnt[it.t] || 0) + it.n; const d = G.ITEM[it.t]; if (d.nut) nut += d.nut * it.n; }
  const cs = G.colonists().length || 1, days = nut / (cs * 0.625);
  const rows = [`<div class="rr" title="모든 음식의 영양 합계"><span class="ic">♨</span><span>음식</span><b class="${days < 3 ? 'bad' : days < 8 ? 'warn' : ''}">${days.toFixed(1)}일</b></div>`];
  for (const k of keys) if (cnt[k]) rows.push(`<div class="rr"><canvas class="ri" width="20" height="20" data-ic="${k}"></canvas><span>${G.ITEM[k].name}</span><b>${G.fmt(cnt[k])}</b></div>`);
  if (UI.resOpen) {
    const other = Object.keys(cnt).filter(k => !keys.includes(k) && k !== 'corpse' && k !== 'carcass').sort((a, b) => G.ITEM[a].cat.localeCompare(G.ITEM[b].cat));
    for (const k of other) rows.push(`<div class="rr"><canvas class="ri" width="20" height="20" data-ic="${k}"></canvas><span>${G.ITEM[k].name}</span><b>${G.fmt(cnt[k])}</b></div>`);
  }
  rows.push(`<button class="rr more" data-a="resmore">${UI.resOpen ? '▲ 접기' : '▼ 전부 보기'}</button>`);
  patch($('#res'), rows.join(''));
  for (const cv of document.querySelectorAll('#res canvas[data-ic]')) {
    if (cv.dataset.done === cv.dataset.ic) continue;
    const x = cv.getContext('2d'); x.clearRect(0, 0, 20, 20); x.drawImage(G.R.spr['i_' + cv.dataset.ic], -2, -3, 24, 24); cv.dataset.done = cv.dataset.ic;
  }
}
function alertsPanel() {
  const S = G.S, cs = G.colonists(), out = [];
  let nut = 0; for (const it of S.items.values()) { const d = G.ITEM[it.t]; if (d.nut && !it.forb) nut += d.nut * it.n; }
  const days = nut / ((cs.length || 1) * 0.625);
  const foes = S.pawns.filter(p => !p.dead && !p.down && p.fac === 'enemy' && !p.dormant);
  const lordsActive = S.lords.filter(l => ['raid', 'manhunt', 'beast', 'undead'].includes(l.type) || (l.type === 'guardian' && l.stage !== 'sleep'));
  if (foes.length && lordsActive.length) out.push({ cls: 'danger', t: `적 ${foes.length} — ${lordsActive.map(l => l.name + (l.stage === 'stage' ? '(집결 중)' : l.stage === 'flee' ? '(도주)' : '')).join(', ')}`, at: G.ptile(foes[0]) });
  if (days < 3) out.push({ cls: 'bad', t: `식량 부족 (${days.toFixed(1)}일치)`, tip: '경작지·사냥·산딸기 수확으로 음식을 모으세요.' });
  const beds = [...S.blds.values()].filter(b => !b.bp && G.BLD[b.t].bed).length;
  if (beds < cs.length) out.push({ cls: 'warn', t: `침대 부족 (${beds}/${cs.length})`, tip: '건축 → 가구 → 나무 침대' });
  for (const p of cs) {
    if (p.down && !p.inBed) out.push({ cls: 'bad', t: `${first(p.name)} 쓰러짐`, pid: p.id });
    else if (G.needsTend(p) && p.inj.some(j => j.bl > 0)) out.push({ cls: 'bad', t: `${first(p.name)} 출혈 중`, pid: p.id });
    const hy = G.hed(p, 'hypo'), ht = G.hed(p, 'heat'), st = G.hed(p, 'starve');
    if (hy && hy.sev > 0.15) out.push({ cls: 'warn', t: `${first(p.name)} 저체온증`, pid: p.id, tip: '따뜻한 방(벽난로)·모피 외투가 필요합니다.' });
    if (ht && ht.sev > 0.15) out.push({ cls: 'warn', t: `${first(p.name)} 열사병`, pid: p.id });
    if (st) out.push({ cls: 'bad', t: `${first(p.name)} 굶주림`, pid: p.id });
    if (!p.mental && !p.down && p.mood < G.breakAt(p)[0]) out.push({ cls: 'warn', t: `${first(p.name)} 정신 붕괴 위험`, pid: p.id });
  }
  for (const f of UI.ALERTS) f(out, S, cs);
  const hasStudy = [...S.blds.values()].some(b => !b.bp && G.BLD[b.t].research);
  if (hasStudy && !S.research.cur) out.push({ cls: 'info', t: '연구 주제를 고르세요', act: 'tab', v: 'research' });
  if (!hasStudy && G.day() >= 2 && ![...S.blds.values()].some(b => G.BLD[b.t].research)) out.push({ cls: 'info', t: '서재를 지어 연구를 시작하세요', tip: '건축 → 생산 → 서재' });
  const stock = [...S.zones.values()].some(z => z.type === 'stock');
  if (!stock) out.push({ cls: 'info', t: '비축소가 없습니다', tip: '구역 → 비축소를 드래그해 만드세요.' });
  if (G.C.corpses > 0) out.push({ cls: 'warn', t: '묻지 않은 시체', tip: '건축 → 기타 → 무덤을 만들면 정착민이 묻어 줍니다.' });
  const idle = cs.filter(p => !p.down && !p.drafted && p.job && (p.job.type === 'wander' || p.job.type === 'wait'));
  if (idle.length) out.push({ cls: 'dim', t: `한가한 정착민 ${idle.length}`, pid: idle[0].id });
  if (S.trader) out.push({ cls: 'good', t: '상단이 머무는 중 — 교역 가능', act: 'tab', v: 'trade' });
  patch($('#alerts'), out.slice(0, 9).map(a => `<button class="al ${a.cls}" ${a.pid ? `data-a="selcol" data-v="${a.pid}"` : a.act ? `data-a="${a.act}" data-v="${a.v}"` : a.at != null ? `data-a="goto" data-v="${a.at}"` : ''} title="${esc(a.tip || '')}">${esc(a.t)}</button>`).join(''));
  const L = S.letters.filter(l => !l.read).slice(-6).reverse();
  patch($('#letters'), L.map(l => `<button class="lt-chip ${l.kind || ''}" data-a="letter" data-v="${l.id}">✉ ${esc(l.title)}</button>`).join(''));
}

/* ───────────── 아래 도구 막대 ───────────── */
function toolBar() {
  const S = G.S;
  const selCols = UI.sel.map(s => s.pawn && G.pawn(s.pawn)).filter(p => p && p.fac === 'col');
  const btn = (a, v, label, on) => `<button class="tb ${on ? 'on' : ''}" data-a="${a}" data-v="${v}">${label.replace(/^([^<]+)<span>/, '<i class="emb">$1</i><span>')}</button>`;
  let h = btn('tab', 'build', '⚒<span>건축</span>', UI.sub === 'build') + btn('tab', 'orders', '⚑<span>명령</span>', UI.sub === 'orders') + btn('tab', 'zones', '▦<span>구역</span>', UI.sub === 'zones') +
    btn('tab', 'work', '☷<span>작업</span>', UI.modalKind === 'work') + btn('tab', 'research', '⚗<span>연구</span>', UI.modalKind === 'research') +
    btn('tab', 'world', '♁<span>세계</span>', UI.modalKind === 'world') + btn('tab', 'colony', '⚇<span>마을</span>', UI.modalKind === 'colony') + btn('tab', 'log', '☰<span>기록</span>', UI.modalKind === 'log') + UI.BAR_X.filter(b => !b.show || b.show()).map(b => btn('tab', b.k, `${b.icon}<span>${b.name}</span>`, UI.modalKind === b.k)).join('');
  if (S.trader) h += btn('tab', 'trade', '⚖<span>교역</span>', UI.modalKind === 'trade');
  if (selCols.length) { const all = selCols.every(p => p.drafted); h += btn('draft', '', `⚔<span>${all ? '해제' : '징집'}</span>`, all); }
  patch($('#bar'), h);
}
function subPanel() {
  const el = $('#sub');
  if (!UI.sub) { el.hidden = true; return; }
  el.hidden = false;
  const S = G.S; let h = '';
  const tool = UI.tool || {};
  if (UI.tool) {
    h += `<div class="hintrow"><span>${esc(hintText())}</span><button class="btn sm" data-a="subexp">${UI.subExp ? '목록 접기 ▼' : '목록 ▲'}</button><button class="btn sm primary" data-a="notool">완료</button></div>`;
    el.classList.toggle('compact', !UI.subExp);
    if (!UI.subExp) { patch(el, h); return; }
  } else el.classList.remove('compact');
  if (UI.sub === 'build') {
    h += '<div class="cats">' + Object.entries(G.BCATS).map(([k, n]) => `<button class="cat ${UI.bcat === k ? 'on' : ''}" data-a="bcat" data-v="${k}">${n}</button>`).join('') + '</div>';
    const list = Object.entries(G.BLD).filter(([k, d]) => d.cat === (UI.bcat || 'struct'));
    if (UI.buildExtra) h += UI.buildExtra(list);
    h += '<div class="blist">' + list.map(([k, d]) => {
      const ok = G.unlocked(k);
      const cost = Object.entries(d.cost).map(([c, n]) => `${G.ITEM[G.costKey ? G.costKey({ mat: UI.mat }, c) : c].name} ${n}`).join(' · ') || '재료 없음';
      return `<button class="bi ${tool.b === k ? 'on' : ''} ${ok ? '' : 'locked'}" data-a="btool" data-v="${k}" title="${esc(d.desc || '')}"><canvas width="40" height="40" data-bs="${k}"></canvas><b>${esc(d.name)}</b><small>${ok ? esc(cost) : '🔒 ' + esc(G.RESEARCH[d.req].name)}</small></button>`;
    }).join('') + '</div>';
  } else if (UI.sub === 'orders') {
    const os = [['chop', '♣ 벌목', '나무를 벤다'], ['harvest', '✋ 수확', '익은 열매·작물을 거둔다'], ['cutplant', '✂ 식물 베기', '모든 식물을 베어 낸다'], ['mine', '◆ 채굴', '바위를 캔다'], ['hunt', '◎ 사냥', '야생동물을 사냥한다'], ['tame', '♉ 길들이기', '야생동물을 길들인다(사육)'], ['decon', '✖ 해체', '건물을 해체한다(재료 절반 회수)'], ['cancel', '↺ 취소', '지정·청사진을 취소한다']];
    h += '<div class="blist">' + os.map(([k, n, d]) => `<button class="bi wide ${tool.d === k ? 'on' : ''}" data-a="dtool" data-v="${k}"><b>${n}</b><small>${d}</small></button>`).join('') + xtools('orders') + '</div>';
  } else if (UI.sub === 'zones') {
    const zs = [['stock', '▦ 비축소', '물자를 모아 두는 곳'], ['grow', '⚘ 경작지', '작물을 심는 밭'], ['zdel', '⌫ 구역 지우기', '구역을 지운다'], ['view', '◉ 구역 보기', '구역 경계를 진하게 표시']];
    h += '<div class="blist">' + zs.map(([k, n, d]) => `<button class="bi wide ${(tool.zone === k || tool.k === k) || (k === 'view' && UI.zoneView) ? 'on' : ''}" data-a="ztool" data-v="${k}"><b>${n}</b><small>${d}</small></button>`).join('') + xtools('zones') + '</div>';
  }
  patch(el, h);
  for (const cv of el.querySelectorAll('canvas[data-bs]')) {
    if (cv.dataset.done) continue; cv.dataset.done = 1;
    const k = cv.dataset.bs, d = G.BLD[k], x = cv.getContext('2d'), s = G.R.spr;
    const spr = d.wall ? s['w_' + k] : d.door ? s['d_' + k] : d.layer === 'floor' ? s['floor_' + G.FLOOR[d.floor].k] : s['b_' + k];
    if (spr) x.drawImage(spr, 0, 0, 40, 40);
  }
}
/* 다른 모듈이 UI.TOOLS 에 등록한 도구(그룹: orders·zones·view) */
function xtools(grp) {
  const t = UI.tool || {};
  return Object.entries(UI.TOOLS).filter(([k, T]) => T.group === grp && (!T.show || T.show())).map(([k, T]) => {
    const on = T.toggle ? T.toggle() : t.k === k;
    return `<button class="bi wide ${on ? 'on' : ''}" data-a="xtool" data-v="${k}" title="${esc(T.desc || '')}"><b>${T.label}</b><small>${esc(T.desc || '')}</small></button>`;
  }).join('');
}
function hintText() {
  const t = UI.tool; let s = '';
  if (UI.TOOLS[t.k]) return UI.TOOLS[t.k].hint || UI.TOOLS[t.k].desc || '';
  if (t.k === 'build') { const d = G.BLD[t.b]; s = `${d.name} — ${d.wall ? '드래그하면 네모 테두리로 벽을 세웁니다' : '누르거나 드래그해서 배치'}`; }
  else if (t.k === 'desig') s = { chop: '나무가 있는 곳을 드래그', harvest: '익은 식물을 드래그', cutplant: '식물을 드래그', mine: '바위를 드래그', hunt: '동물을 드래그', tame: '길들일 동물을 드래그(먹이가 필요)', decon: '건물을 드래그', cancel: '취소할 곳을 드래그' }[t.d];
  else if (t.k === 'zone') s = t.zone === 'stock' ? '비축소: 드래그해서 칠하기(기존 비축소에서 시작하면 넓힘)' : '경작지: 비옥한 땅을 드래그(기존 경작지에서 시작하면 넓힘)';
  else if (t.k === 'zdel') s = '지울 구역을 드래그';
  return s;
}

/* ───────────── 살펴보기 ───────────── */
function inspect() {
  const el = $('#insp');
  const S = G.S;
  UI.sel = UI.sel.filter(s => s.pawn ? G.pawn(s.pawn) : s.bld ? S.blds.get(s.bld) : s.zone ? S.zones.get(s.zone) : s.item != null ? S.items.get(s.item) : true);
  if (!UI.sel.length) { el.hidden = true; return; }
  el.hidden = false;
  const s = UI.sel[0];
  let h = '';
  if (UI.sel.length > 1 && UI.sel.every(x => x.pawn)) {
    const ps = UI.sel.map(x => G.pawn(x.pawn)).filter(Boolean);
    h = `<div class="ih"><h3>정착민 ${ps.length}명</h3><button class="mx" data-a="desel">✕</button></div>` + ps.map(p => `<div class="row"><b>${esc(first(p.name))}</b><span class="dim">${esc(G.jobText(p))}</span></div>`).join('') +
      `<div class="row"><button class="btn ${ps.every(p => p.drafted) ? 'danger' : 'primary'}" data-a="draft">${ps.every(p => p.drafted) ? '징집 해제 (R)' : '⚔ 징집 (R)'}</button></div>`;
  } else if (s.pawn) h = pawnPanel(G.pawn(s.pawn));
  else if (s.bld) h = bldPanel(S.blds.get(s.bld));
  else if (s.item != null) h = itemPanel(s.item, S.items.get(s.item));
  else if (s.zone) h = zonePanel(S.zones.get(s.zone));
  else if (s.tile != null) h = tilePanel(s.tile);
  patch(el, h);
}
function needRow(n, v, cls) { return `<div class="need"><span>${n}</span>${barH(v, cls)}<b>${Math.round(v * 100)}%</b></div>`; }
function pawnPanel(p) {
  if (!p) return '';
  const K = G.KINDS[p.kind], S = G.S;
  if (p.fac !== 'col') {
    const hunt = S.huntSet && S.huntSet[p.id];
    const fac = { enemy: '적', wild: '야생', trader: '상단', visitor: '방문객', ally: '지원군', pet: '길들인 동물', prisoner: '죄수' }[p.fac];
    const F = p.fid && G.fac(p.fid);
    const w = G.weaponOf(p);
    return `<div class="ih"><h3>${esc(p.name)} <small class="dim">${fac}</small></h3><button class="mx" data-a="desel">✕</button></div>
      ${needRow('체력', 1 - G.dmgSum(p) / G.maxHP(p), 'hp')}
      <p class="dim small">${esc(K.name)}${p.weapon ? ' · ' + esc(G.WEAPON[p.weapon].name) : w ? ' · ' + esc(w.name) : ''}${p.armor ? ' · ' + esc(G.APPAREL[p.armor].name) : ''}${p.down ? ' · <span class="bad">쓰러짐</span>' : ''}${p.angry ? ' · <span class="bad">분노</span>' : ''}</p>
      ${p.fac === 'wild' ? `<div class="row"><button class="btn ${hunt ? 'danger' : 'primary'}" data-a="hunt" data-v="${p.id}">${hunt ? '사냥 취소' : '◎ 사냥 지정'}</button></div>` : ''}
      ${p.fac === 'enemy' && UI.selDrafted() ? `<div class="row"><button class="btn danger" data-a="attack" data-v="${p.id}">⚔ 선택한 정착민으로 공격</button></div>` : ''}
      ${F ? `<p class="small">소속: <b style="color:${F.col}">${esc(F.name)}</b> (${G.REL[G.facRel(F)]})</p>` : ''}
      ${p.dormant ? '<p class="small warn">잠들어 있음 — 유적 안에 들어가거나 공격하면 깨어납니다.</p>' : ''}
      ${UI.extraPawn ? UI.extraPawn(p) : ''}`;
  }
  const [mn] = G.breakAt(p);
  const tabs = [['state', '상태'], ['health', '건강'], ['skills', '기술'], ['mood', '생각'], ['bio', '내력']].concat(UI.PTABS.filter(t => !t.show || t.show(p)).map(t => [t.k, t.name]));
  const xt = UI.PTABS.find(t => t.k === UI.ptab);
  let h = `<div class="ih"><h3>${esc(p.name)} <small class="dim">${p.age}세</small></h3><button class="mx" data-a="desel">✕</button></div>
    <div class="tabs">${tabs.map(([k, n]) => `<button class="${UI.ptab === k ? 'on' : ''}" data-a="ptab" data-v="${k}">${n}</button>`).join('')}</div>`;
  if (xt) h += xt.fn(p);
  else if (UI.ptab === 'health' && UI.healthTab) h += UI.healthTab(p);
  else if (UI.ptab === 'state') {
    h += `<p class="job">${esc(G.jobText(p))}</p>
      <div class="need"><span>기분</span>${barH(p.mood / 100, p.mood < mn ? 'bad' : p.mood < 45 ? 'warn' : 'good')}<b>${Math.round(p.mood)}</b></div>
      ${needRow('배부름', p.food, p.food < 0.25 ? 'bad' : '')}${needRow('휴식', p.rest, p.rest < 0.2 ? 'bad' : '')}${needRow('여가', p.joy, p.joy < 0.2 ? 'warn' : '')}${UI.NEEDS.map(f => f(p, needRow)).join('')}
      ${needRow('체력', 1 - G.dmgSum(p) / G.maxHP(p), 'hp')}
      <p class="small">† ${p.weapon ? esc(G.WEAPON[p.weapon].name) : '맨손'} · ⛨ ${p.armor ? esc(G.APPAREL[p.armor].name) : '없음'}${p.helm ? ' · ◓ ' + esc(G.HELM[p.helm].name) : ''} · ℃ ${Math.round(G.tileTemp(G.ptile(p)))}°C (쾌적 ${G.comfort(p).map(Math.round).join('~')}°C)</p>
      <div class="row">${p.down ? '' : `<button class="btn ${p.drafted ? 'danger' : 'primary'}" data-a="draft">${p.drafted ? '징집 해제 (R)' : '⚔ 징집 (R)'}</button>`}
      <button class="btn" data-a="gear" data-v="${p.id}">장비 고르기</button>
      <label class="chk"><input type="checkbox" data-a="gearlock" data-v="${p.id}" ${p.gearLock ? '' : 'checked'}> 자동 장비</label></div>`;
  } else if (UI.ptab === 'health') {
    const dmg = G.dmgSum(p);
    h += `<p class="small">상처 ${Math.round(dmg)} / ${G.maxHP(p)} · 통증 ${G.pct(G.pain(p))} · 피 ${G.pct(p.blood)}${p.down ? ' · <span class="bad">쓰러짐</span>' : ''}</p>`;
    h += p.inj.length ? '<ul class="lst">' + p.inj.map(j => `<li>${j.d >= 15 ? '깊은 상처' : j.d >= 6 ? '베인 상처' : '긁힌 상처'} <b>${Math.round(j.d)}</b> ${j.tq ? `<span class="good">치료됨 ${Math.round(j.tq * 100)}%</span>` : '<span class="warn">치료 필요</span>'}${j.bl > 0 ? ' <span class="bad">출혈</span>' : ''}</li>`).join('') + '</ul>' : '<p class="dim">다친 곳 없음</p>';
    for (const hd of p.hed) h += `<div class="need"><span>${G.HEDIFF[hd.k].name}</span>${barH(hd.sev, 'bad')}<b>${Math.round(hd.sev * 100)}%</b></div>` + (hd.k === 'plague' ? `<div class="need"><span>면역</span>${barH(hd.imm, 'good')}<b>${Math.round(hd.imm * 100)}%</b></div>` : '');
  } else if (UI.ptab === 'skills') {
    h += '<div class="skills">' + G.SKILLS.map(s => { const k = p.sk[s.k]; const need = 900 + k.lv * 180; return `<div class="sk"><span>${s.name}${k.pas ? ' ' + '🔥'.repeat(k.pas) : ''}</span>${barH(k.lv / 20, 'sk')}<b>${k.lv}</b></div>`; }).join('') + '</div>';
    if (p.no && p.no.length) h += `<p class="small warn">못 하는 일: ${p.no.map(k => G.WORKS.find(w => w.k === k).name).join(', ')}</p>`;
  } else if (UI.ptab === 'mood') {
    const th = G.thoughts(p).sort((a, b) => a.v - b.v);
    h += `<p class="small">기분 ${Math.round(p.mood)} → ${Math.round(p.moodT || p.mood)} · 붕괴 기준 ${G.breakAt(p).join('/')}</p><ul class="lst">` + th.map(t => `<li><span class="${t.v < 0 ? 'bad' : 'good'}">${t.v > 0 ? '+' : ''}${t.v}</span> ${esc(t.name || G.THOUGHT[t.k].name)}${t.until ? ` <span class="dim">${G.durText(t.until - G.S.tick)}</span>` : ''}</li>`).join('') + (G.traitVal(p, 'mood', 0) ? `<li><span class="${G.traitVal(p, 'mood', 0) < 0 ? 'bad' : 'good'}">${G.traitVal(p, 'mood', 0) > 0 ? '+' : ''}${G.traitVal(p, 'mood', 0)}</span> 성격</li>` : '') + '</ul>';
  } else {
    h += `<p><b>어린 시절</b> ${esc(p.story.c)}<br><b>성인</b> ${esc(p.story.a)}</p><ul class="lst">${p.traits.map(t => `<li><b>${G.TRAITS[t].name}</b> <span class="dim">${G.TRAITS[t].desc}</span></li>`).join('')}</ul>`;
  }
  return h;
}
function bldPanel(b) {
  if (!b) return '';
  const d = G.BLD[b.t], S = G.S;
  let h = `<div class="ih"><h3>${esc(d.name)}${b.bp ? ' <small class="info">(청사진)</small>' : ''}</h3><button class="mx" data-a="desel">✕</button></div>`;
  if (d.desc) h += `<p class="small dim">${esc(d.desc)}</p>`;
  for (const f of UI.BLD_INFO) h += f(b) || '';
  if (b.bp) {
    const need = G.bpNeeds(b);
    h += `<p class="small">재료: ${Object.keys(d.cost).map(k => `${G.ITEM[k].name} ${(b.have[k] || 0)}/${d.cost[k]}`).join(', ') || '없음'}</p>`;
    h += needRow('공사', b.work / d.work, '');
    if (Object.keys(need).some(k => G.countItem(k) < need[k])) h += `<p class="small bad">재료가 모자랍니다: ${Object.keys(need).filter(k => G.countItem(k) < need[k]).map(k => G.ITEM[k].name).join(', ')}</p>`;
    h += `<div class="row"><button class="btn danger" data-a="bp-cancel" data-v="${b.id}">청사진 취소</button></div>`;
    return h;
  }
  h += needRow('내구도', b.hp / G.maxHp(b), 'hp');
  const r = G.roomAt(b.i) || G.roomAt(b.i + 1) || null;
  if (d.bed) { const o = S.pawns.find(p => p.bed === b.id && !p.dead); h += `<p class="small">주인: ${o ? esc(o.name) : '없음'}${o ? ` <button class="btn sm" data-a="unown" data-v="${b.id}">주인 해제</button>` : ''}</p><div class="row"><button class="btn ${b.prison ? 'danger' : ''}" data-a="prisonbed" data-v="${b.id}">${b.prison ? '⚯ 죄수용 침대 (해제)' : '⚯ 죄수용으로 지정'}</button></div>${d.med ? '<p class="small good">의료용: 회복 ×2.2, 치료 품질 +12%</p>' : ''}`; }
  if (d.grave) h += `<p class="small">${b.corpse ? `${esc(b.corpse.name || '이름 없는 이')} 잠들다 (${b.corpse.day}일째)` : '비어 있음'}</p>`;
  if (d.trap) h += `<p class="small">${b.armed ? '<span class="good">장전됨</span>' : `<span class="warn">재장전까지 ${G.durText((b.rearm || 0) - S.tick)}</span>`}</p>`;
  if (d.heat) h += `<p class="small dim">열을 내 방을 데웁니다.</p>`;
  if (d.beacon) {
    if (S.beacon && S.beacon.lit) h += `<p class="gold">봉화가 타오르는 중 — 남은 시간 ${G.durText(S.beacon.end - S.tick)}</p>`;
    else if (!S.over) h += `<div class="row"><button class="btn primary" data-a="light">🔥 봉화에 불 붙이기</button></div><p class="small warn">불을 붙이면 10일 동안 큰 습격이 이어집니다.</p>`;
  }
  if (d.research) {
    const k = S.research.cur;
    h += k ? `<p class="small">연구 중: <b>${esc(G.RESEARCH[k].name)}</b></p>${needRow('진행', (S.research.prog[k] || 0) / G.RESEARCH[k].cost, '')}` : `<p class="small warn">연구 주제가 없습니다.</p>`;
    h += `<div class="row"><button class="btn" data-a="tab" data-v="research">연구 고르기</button></div>`;
    if (d.arc) h += `<p class="small dim">비전 연구는 여기서만 할 수 있습니다(작업: 비전).</p>`;
  }
  if (d.bench && d.recipes) h += billsUI(b);
  if (d.joy) h += `<p class="small dim">여가: ${esc(d.joy)}</p>`;
  if (!d.beacon || !(S.beacon && S.beacon.lit)) h += `<div class="row"><button class="btn ${S.desig[b.i] & 8 ? 'danger' : ''}" data-a="decon1" data-v="${b.id}">${S.desig[b.i] & 8 ? '해체 취소' : '✖ 해체 지정'}</button></div>`;
  return h;
}
function billsUI(b) {
  const S = G.S, d = G.BLD[b.t];
  let h = '<div class="bills"><h4>작업 목록</h4>';
  if (!b.bills.length) h += '<p class="dim small">아래에서 만들 것을 추가하세요.</p>';
  for (const bill of b.bills) {
    const r = G.RECIPE[bill.r];
    const locked = r.req && !S.research.done[r.req];
    const mode = bill.mode === 'n' ? `${bill.left}개 더` : bill.mode === 'until' ? `${bill.n}개가 될 때까지` : '계속';
    const ok = G.ingAvail(b, r);
    h += `<div class="bill ${bill.sus ? 'sus' : ''}"><div><b>${esc(r.name)}</b> <span class="dim small">${r.ing.map(sp => sp.any.map(k => G.ITEM[k].name).join('/') + ' ' + sp.n).join(' + ')}</span>${!ok ? ' <span class="warn small">재료 부족</span>' : ''}${locked ? ' <span class="bad small">연구 필요</span>' : ''}</div>
      <div class="bctl"><button class="btn sm" data-a="bill-mode" data-v="${b.id}:${bill.id}">${mode}</button>${bill.mode !== 'forever' ? `<button class="btn sm" data-a="bill-n" data-v="${b.id}:${bill.id}:-1">−</button><button class="btn sm" data-a="bill-n" data-v="${b.id}:${bill.id}:1">＋</button>` : ''}<button class="btn sm" data-a="bill-sus" data-v="${b.id}:${bill.id}">${bill.sus ? '재개' : '멈춤'}</button><button class="btn sm danger" data-a="bill-del" data-v="${b.id}:${bill.id}">✕</button></div>${UI.BILL_X.map(f => f(b, bill, r)).join('')}</div>`;
  }
  const avail = d.recipes.filter(k => { const r = G.RECIPE[k]; return !r.req || S.research.done[r.req]; });
  h += `<div class="radd">${avail.map(k => `<button class="btn sm" data-a="bill-add" data-v="${b.id}:${k}">＋ ${esc(G.RECIPE[k].name)}</button>`).join('')}</div>`;
  const locked = d.recipes.filter(k => !avail.includes(k));
  if (locked.length) h += `<p class="small dim">연구하면 추가: ${locked.map(k => G.RECIPE[k].name).join(', ')}</p>`;
  if (b.inv && Object.keys(b.inv).length) h += `<p class="small dim">작업대에 놓인 재료: ${Object.entries(b.inv).map(([k, n]) => (k.startsWith('carcass:') ? G.KINDS[k.split(':')[1]].name + ' 사체' : G.ITEM[k].name) + ' ' + n).join(', ')}</p>`;
  return h + '</div>';
}
function itemPanel(i, it) {
  if (!it) return '';
  const d = G.ITEM[it.t], S = G.S;
  let h = `<div class="ih"><h3>${esc(G.itemName(it))} ×${it.n}</h3><button class="mx" data-a="desel">✕</button></div><p class="small dim">${G.CATS[d.cat]} · 개당 ${d.val} 금화${d.nut ? ` · 영양 ${d.nut}` : ''}</p>`;
  if (d.rot) h += needRow('상함', it.rot || 0, 'bad') + `<p class="small dim">${G.tileTemp(i) < 0 ? '얼어서 상하지 않음' : G.tileTemp(i) < 10 ? '서늘해서 천천히 상함' : '상하는 중(서늘한 곳에 두세요)'}</p>`;
  const W = G.WEAPON[it.t], A = G.APPAREL[it.t] || G.HELM[it.t];
  for (const f of UI.ITEM_INFO) h += f(it, i) || '';
  h += `<div class="row"><button class="btn sm ${it.forb ? 'danger' : ''}" data-a="forb" data-v="${i}">${it.forb ? '⊘ 금지됨 — 허용하기' : '금지하기'}</button></div>`;
  if (W) h += `<p class="small">피해 ${W.dmg} · 간격 ${(W.cd / 30).toFixed(1)}초${W.range ? ' · 사거리 ' + W.range : ' · 근접'}${W.undead ? ' · 언데드 ×' + W.undead : ''}${W.magic ? ' · 마법(비전 4 이상)' : ''}</p>`;
  if (A) h += `<p class="small">${G.HELM[it.t] ? '머리 · ' : ''}방어 ${Math.round(A.armor * 100)}% · 보온 ${A.insul}°C${A.speed ? ' · 이동 ' + Math.round((A.speed - 1) * 100) + '%' : ''}</p>`;
  return h;
}
function zonePanel(z) {
  if (!z) return '';
  const S = G.S, cells = G.zoneCells(z.id);
  let h = `<div class="ih"><h3>${esc(z.name)} <small class="dim">${cells.length}칸</small></h3><button class="mx" data-a="desel">✕</button></div>`;
  for (const f of UI.ZONE_X) h += f(z) || '';
  if (z.type === 'stock') h += '<div class="filters">' + Object.entries(G.CATS).map(([k, n]) => `<label class="chk"><input type="checkbox" data-a="zf" data-v="${z.id}:${k}" ${z.filter[k] ? 'checked' : ''}> ${n}</label>`).join('') + '</div>';
  else {
    h += '<div class="crops">' + G.CROPS.map(k => { const p = G.PLANT[G.PL[k]]; const ok = !p.req || S.research.done[p.req]; return `<button class="btn sm ${z.crop === k ? 'primary' : ''} ${ok ? '' : 'locked'}" data-a="crop" data-v="${z.id}:${k}" title="${esc(p.desc || '')}">${p.name}${ok ? '' : ' 🔒'}</button>`; }).join('') + '</div>';
    const p = G.PLANT[G.PL[z.crop]];
    h += `<p class="small dim">${p.name}: 약 ${p.grow}일(비옥도 100%·따뜻할 때) · 수확 ${Object.entries(p.yield).map(([k, n]) => G.ITEM[k].name + ' ' + n).join(', ')}${p.desc ? ' · ' + p.desc : ''}. 0°C 아래에선 자라지 않고 -5°C 아래에선 얼어 죽습니다.</p>`;
  }
  h += `<div class="row"><button class="btn danger" data-a="zone-del" data-v="${z.id}">구역 삭제</button></div>`;
  return h;
}
function tilePanel(i) {
  const S = G.S, t = G.TERRAIN[S.terrain[i]];
  let h = `<div class="ih"><h3>${S.rock[i] ? G.ROCK[S.rock[i]].name : t.name}</h3><button class="mx" data-a="desel">✕</button></div>`;
  if (!S.rock[i]) h += `<p class="small">비옥도 ${Math.round(t.fert * 100)}% · 이동 ${Math.round(t.speed * 100)}%${S.floor[i] ? ' · ' + G.FLOOR[S.floor[i]].name : ''}</p>`;
  else h += `<p class="small">채굴하면: ${Object.entries(G.ROCK[S.rock[i]].yield).map(([k, n]) => G.ITEM[k].name + ' ' + n).join(', ')}</p>`;
  if (S.plant[i]) { const p = G.PLANT[S.plant[i]]; h += `<p class="small">${p.name} — 자람 ${Math.round(S.growth[i] * 100)}%${G.harvestable(i) ? ' <span class="good">수확 가능</span>' : ''}${p.tree ? ` · 목재 약 ${Math.round(p.yield.wood * S.growth[i])}` : ''}</p>`; }
  const r = G.roomAt(i);
  h += `<p class="small">온도 ${Math.round(G.tileTemp(i))}°C${r ? ` · 방 ${r.size}칸${r.cave > 0.6 ? '(동굴)' : ''}${r.heat ? ' · 난방' : ''}` : ' · 바깥'}</p>`;
  for (const f of UI.TILE_INFO) { const t = f(i); if (t) h += t; }
  return h;
}
UI.selDrafted = () => UI.sel.some(s => s.pawn && G.pawn(s.pawn) && G.pawn(s.pawn).drafted);

/* ───────────── 창: 작업 ───────────── */
function workModal() {
  const cs = G.colonists();
  const tabs = [['prio', '작업 우선순위']].concat(UI.WTABS.map(t => [t.k, t.name]));
  const bar = `<div class="tabs wt">${tabs.map(([k, n]) => `<button class="${(UI.wtab || 'prio') === k ? 'on' : ''}" data-a="wtab" data-v="${k}">${n}</button>`).join('')}</div>`;
  const xt = UI.WTABS.find(t => t.k === UI.wtab); if (xt) return bar + xt.fn();
  let h = bar + `<h2>작업 우선순위</h2><p class="small dim">숫자를 누르면 1→2→3→4→끔 순서로 바뀝니다(1이 가장 먼저). 같은 숫자면 왼쪽 일을 먼저 합니다. 🔥는 열정(빨리 배움).</p><div class="wtab"><table><tr><th></th>${G.WORKS.map(w => `<th title="${esc(w.desc)}">${w.name}</th>`).join('')}</tr>`;
  for (const p of cs) {
    h += `<tr><th class="pn">${esc(first(p.name))}</th>` + G.WORKS.map(w => {
      if (!G.canDo(p, w.k)) return '<td class="no">✕</td>';
      const v = p.prio[w.k], sk = w.skill ? p.sk[w.skill] : null;
      return `<td><button class="pr p${v}" data-a="prio" data-v="${p.id}:${w.k}">${v || ''}</button>${sk ? `<small class="${sk.lv >= 8 ? 'good' : sk.lv <= 2 ? 'dim' : ''}">${sk.lv}${sk.pas ? '🔥' : ''}</small>` : ''}</td>`;
    }).join('') + '</tr>';
  }
  return h + '</table></div>';
}
/* ───────────── 창: 연구 ───────────── */
function researchModal() {
  const S = G.S, R = S.research;
  const keys = Object.keys(G.RESEARCH);
  const avail = k => G.RESEARCH[k].req.every(r => R.done[r]);
  const card = k => {
    const d = G.RESEARCH[k], done = R.done[k], ok = avail(k), pr = (R.prog[k] || 0) / d.cost;
    return `<button class="rc ${done ? 'done' : ''} ${R.cur === k ? 'cur' : ''} ${ok || done ? '' : 'locked'}" data-a="research" data-v="${k}" ${done || !ok ? 'disabled' : ''}>
      <b>${esc(d.name)}${d.arc ? ' <span class="violet small">비전</span>' : ''}</b><small>${esc(d.desc)}</small>
      ${done ? '<small class="good">완료</small>' : barH(pr, '')}<small class="dim">${done ? '' : Math.round(R.prog[k] || 0) + ' / ' + d.cost}${d.req.length ? ' · 선행: ' + d.req.map(r => G.RESEARCH[r].name).join(', ') : ''}</small></button>`;
  };
  const open = keys.filter(k => !R.done[k] && avail(k)), locked = keys.filter(k => !R.done[k] && !avail(k)), done = keys.filter(k => R.done[k]);
  return `<h2>연구</h2><p class="small dim">서재(학문)와 비전 탁자(비전 기술, 비전 연구 전용)에서 연구합니다. 하나를 골라 두면 연구 작업을 맡은 정착민이 진행합니다.</p>
    <h4>연구 가능</h4><div class="rgrid">${open.map(card).join('') || '<p class="dim">없음</p>'}</div>
    <h4>잠김</h4><div class="rgrid">${locked.map(card).join('')}</div>
    <h4>완료 ${done.length}</h4><div class="rgrid">${done.map(card).join('')}</div>`;
}
/* ───────────── 창: 교역 ───────────── */
function tradeModal() {
  const S = G.S, L = S.lords.find(l => l.id === S.trader);
  if (!L) return '<h2>교역</h2><p>머무는 상단이 없습니다.</p>';
  const deal = UI.deal || (UI.deal = {});
  const mine = G.colonyStock(), net = G.dealValue(deal), gold = G.countItem('gold');
  const tr = G.bestTrader();
  const keys = [...new Set([...Object.keys(mine), ...Object.keys(L.stock)])].filter(k => k !== 'gold').sort((a, b) => G.ITEM[a].cat.localeCompare(G.ITEM[b].cat) || G.ITEM[a].name.localeCompare(G.ITEM[b].name));
  let h = `<h2>교역 — ${esc(L.name)}</h2><p class="small dim">거래 담당: ${tr ? esc(first(tr.name)) + ' (사교 ' + G.lv(tr, 'social') + ')' : '없음'} · 우리 금화 <b class="gold">${gold}</b> · 상단 금화 <b>${L.gold}</b></p><div class="trade"><table><tr><th>물건</th><th>우리</th><th>팔 값</th><th></th><th>살 값</th><th>상단</th></tr>`;
  for (const k of keys) {
    const n = deal[k] || 0, m = mine[k] || 0, t = L.stock[k] || 0;
    if (!m && !t) continue;
    h += `<tr><td><canvas class="ri" width="20" height="20" data-ic="${k}"></canvas> ${esc(G.ITEM[k].name)}</td><td>${m}</td><td class="dim">${Math.floor(G.price(k, false) * 10) / 10}</td>
      <td class="tq"><button class="btn sm" data-a="tq" data-v="${k}:-10">«</button><button class="btn sm" data-a="tq" data-v="${k}:-1">‹</button><b class="${n > 0 ? 'good' : n < 0 ? 'warn' : 'dim'}">${n > 0 ? '+' + n : n}</b><button class="btn sm" data-a="tq" data-v="${k}:1">›</button><button class="btn sm" data-a="tq" data-v="${k}:10">»</button></td>
      <td class="dim">${Math.ceil(G.price(k, true) * 10) / 10}</td><td>${t}</td></tr>`;
  }
  h += `</table></div><p>‹ 팔기 · 사기 › &nbsp; 정산: <b class="${net >= 0 ? 'good' : 'bad'}">${net >= 0 ? '+' : ''}${net} 금화</b></p><div class="row end"><button class="btn" data-a="tq-reset">초기화</button><button class="btn primary" data-a="trade-ok">거래</button></div>`;
  return h;
}
/* ───────────── 창: 마을 ───────────── */
function colonyModal() {
  const S = G.S, cs = G.colonists();
  let h = `<h2>${esc(S.name)}</h2><p class="small">개척 ${G.day()}일 · 재산 ${G.fmt(G.wealth())} · 정착민 ${cs.length} · 물리친 적 ${S.stats.kills} · 잃은 동료 ${S.stats.dead} · 합류 ${S.stats.joined} · 매장 ${S.stats.buried || 0}</p>
    <p class="small dim">다음 위협의 규모는 마을 재산·인원·날수에 따라 커집니다(지금 약 ${Math.round(G.threatPoints())}점).</p><div class="ctab"><table><tr><th>이름</th><th>기분</th><th>하는 일</th><th>무기</th><th>옷</th></tr>`;
  for (const p of cs) h += `<tr data-a="selcol" data-v="${p.id}"><td><b>${esc(p.name)}</b></td><td>${Math.round(p.mood)}</td><td>${esc(G.jobText(p))}</td><td>${p.weapon ? esc(G.WEAPON[p.weapon].name) : '-'}</td><td>${p.armor ? esc(G.APPAREL[p.armor].name) : '-'}</td></tr>`;
  h += '</table></div>';
  if (S.fallen.length) h += `<h4>잠든 이들</h4><p class="small dim">${S.fallen.map(f => `${esc(f.name)} (${f.day}일째${f.why ? ', ' + esc(f.why) : ''})`).join(' · ')}</p>`;
  return h;
}
function logModal() {
  const S = G.S;
  return `<h2>기록</h2><div class="loglist">${S.log.slice().reverse().slice(0, 120).map(m => `<div class="lg ${m.kind}" ${m.at != null ? `data-a="goto-close" data-v="${m.at}"` : ''}><span class="dim">${Math.floor(m.t / G.DAY) + 1}일 ${String(Math.floor((m.t % G.DAY) / G.TPH)).padStart(2, '0')}시</span> ${esc(m.text)}</div>`).join('')}</div>
    <h4>편지</h4><div class="loglist">${S.letters.slice().reverse().map(l => `<button class="lt-chip ${l.kind || ''}" data-a="letter" data-v="${l.id}">✉ ${esc(l.title)} <span class="dim">${Math.floor(l.t / G.DAY) + 1}일</span></button>`).join('')}</div>`;
}
function gearModal(p) {
  const S = G.S, list = [...S.items.entries()].filter(([i, it]) => ['weapon', 'apparel'].includes(G.ITEM[it.t].cat));
  let h = `<h2>${esc(first(p.name))}의 장비</h2><p class="small">지금: † ${p.weapon ? esc(G.WEAPON[p.weapon].name) : '맨손'} · ⛨ ${p.armor ? esc(G.APPAREL[p.armor].name) : '없음'}</p>`;
  if (!list.length) return h + '<p class="dim">마을에 남는 무기나 옷이 없습니다.</p>';
  h += '<div class="glist">' + list.map(([i, it]) => {
    const W = G.WEAPON[it.t], A = G.APPAREL[it.t] || G.HELM[it.t];
    const info = W ? `피해 ${W.dmg}${W.range ? ' · 사거리 ' + W.range : ' · 근접'}` : `방어 ${Math.round(A.armor * 100)}% · 보온 ${A.insul}°C`;
    return `<button class="bi wide" data-a="equip" data-v="${p.id}:${i}"><canvas width="40" height="40" data-gi="${it.t}"></canvas><b>${esc(G.ITEM[it.t].name)}</b><small>${info}</small></button>`;
  }).join('') + '</div>';
  if (p.weapon) h += `<div class="row"><button class="btn" data-a="unequip" data-v="${p.id}">무기 내려놓기</button></div>`;
  return h;
}
function menuModal() {
  return `<h2>메뉴</h2><div class="mcol">
    <button class="btn" data-a="save">▣ 저장</button>
    <button class="btn" data-a="export">⇧ 저장 문자열 내보내기</button>
    <button class="btn" data-a="import">⇩ 저장 문자열 불러오기</button>
    <label class="chk"><input type="checkbox" data-a="autopause" ${UI.autoPause ? 'checked' : ''}> 위험한 사건이면 자동 일시 정지</label>
    <button class="btn" data-a="help">? 조작법·도움말</button>
    <button class="btn danger" data-a="newgame">새 개척 시작</button></div>
    <p class="small dim">진행은 이 브라우저에 30초마다 자동 저장됩니다.</p>`;
}
function helpModal() {
  return `<h2>조작법</h2><div class="help">
  <h4>화면</h4><p>끌기: 화면 이동(마우스는 가운데·오른쪽 버튼 또는 WASD/방향키) · 휠/두 손가락: 확대 · 정착민 초상화: 선택(두 번 누르면 이동)</p>
  <h4>명령</h4><p>정착민은 스스로 일합니다. 여러분은 <b>무엇을 할지</b>만 정합니다 — 건축 청사진, 벌목·채굴 지정, 구역, 작업대의 작업 목록, 연구, 작업 우선순위.</p>
  <h4>전투</h4><p>정착민을 선택하고 <b>징집(R)</b>하면 직접 움직입니다. 징집된 정착민을 선택한 채 땅을 누르면(마우스는 오른쪽 클릭) 이동, 적을 누르면 공격. 가만히 있으면 사거리 안의 적을 알아서 쏩니다. 벽·목책 뒤에 서면 화살을 덜 맞습니다.</p>
  <h4>단축키</h4><p>Space 일시 정지 · 1/2/3 속도 · R 징집 · B 건축 · O 명령 · Z 구역 · Q 작업 · F 연구 · WASD 화면 이동 · Esc 취소</p>
  <h4>살아남기</h4><ul>
  <li>첫날: 비축소 → 모닥불(간단한 식사 작업 추가) → 벽과 문으로 방, 침대 → 감자밭 → 서재.</li>
  <li>식탁, 침대, 여가 시설(편자 던지기·전략판)이 기분을 지킵니다. 기분이 너무 낮으면 정신 붕괴가 옵니다.</li>
  <li>여름이 끝나기 전에 식량을 쌓으세요. 겨울엔 작물이 자라지 않습니다. 영하에선 음식이 얼어 상하지 않고, 바위를 파낸 동굴 방은 서늘해서 천천히 상합니다.</li>
  <li>벽난로가 있는 방과 모피 외투로 겨울을 납니다. 오래 추위에 있으면 저체온증으로 쓰러집니다.</li>
  <li>다친 사람은 침대로 옮겨 치료합니다(의료). 상처약이 있으면 더 잘 낫습니다.</li>
  <li>검은 달이 뜨는 밤엔 해골 병사가 몰려옵니다. 해가 뜰 때까지 버티세요.</li>
  <li>최종 목표: 제국 칙허장 연구 → 대봉화탑 건설 → 불을 붙이고 10일 동안 지켜 내기.</li></ul>${(UI.HELP_X || []).map(f => typeof f === 'function' ? f() : f).join('')}</div>`;
}

/* ───────────── 제목 화면 ───────────── */
UI.setup = null;
function titleScreen() {
  const has = !!G.loadRaw();
  const el = $('#title'); el.hidden = false; $('#hud').hidden = true;
  if (!UI.setup) UI.setup = { diff: 'normal', size: 100, name: '잿불 마을', seed: Math.floor(Math.random() * 1e9), cols: [] }; while (UI.setup.cols.length < 3) UI.setup.cols.push(G.rollColonist(Math.random, UI.setup.cols.map(c => c.name)));
  
  const st = UI.setup;
  const card = (c, k) => `<div class="ccard"><div class="ch"><b>${esc(c.name)}</b> <span class="dim">${c.age}세</span><button class="btn sm" data-a="reroll" data-v="${k}">⚄ 다시</button></div>
    <p class="small">${esc(c.story.c)} → <b>${esc(c.story.a)}</b></p><p class="small">${c.traits.map(t => `<span class="tag" title="${esc(G.TRAITS[t].desc)}">${G.TRAITS[t].name}</span>`).join(' ')}</p>${UI.talLine ? UI.talLine(c) : ''}
    <div class="skills mini">${G.SKILLS.map(s => `<div class="sk"><span>${s.name}${c.sk[s.k].pas ? '🔥'.repeat(c.sk[s.k].pas) : ''}</span>${barH(c.sk[s.k].lv / 20, 'sk')}<b>${c.sk[s.k].lv}</b></div>`).join('')}</div>
    ${c.no.length ? `<p class="small warn">못 하는 일: ${c.no.map(k => G.WORKS.find(w => w.k === k).name).join(', ')}</p>` : ''}</div>`;
  el.innerHTML = `<div class="tbox"><h1>변경의 불씨</h1><p class="sub">제국의 끝, 지도에 없는 땅에서 마을을 일구는 중세 판타지 개척 시뮬레이션</p>
    ${has ? '<div class="row c"><button class="btn primary big" data-a="continue">이어하기</button></div>' : ''}
    <h3>새 개척</h3>
    <div class="opts"><label>마을 이름 <input id="tname" value="${esc(st.name)}" maxlength="12"></label>
    <label>난이도 <select id="tdiff"><option value="peace" ${st.diff === 'peace' ? 'selected' : ''}>평화 — 습격이 드물고 약함</option><option value="normal" ${st.diff === 'normal' ? 'selected' : ''}>보통</option><option value="harsh" ${st.diff === 'harsh' ? 'selected' : ''}>혹독 — 잦은 습격, 더 추운 겨울</option></select></label>${G.tellerSelect ? G.tellerSelect(st) : ''}${(G.SETUP_X || []).map(f => f.html(st)).join('')}
    <label>땅 크기 <select id="tsize"><option value="80" ${st.size === 80 ? 'selected' : ''}>작게 80×80</option><option value="100" ${st.size === 100 ? 'selected' : ''}>보통 100×100</option><option value="120" ${st.size === 120 ? 'selected' : ''}>크게 120×120</option></select></label>
    <label>지도 씨앗 <input id="tseed" value="${st.seed}" inputmode="numeric"></label></div>
    <h3>개척민 셋</h3><div class="ccards">${st.cols.map(card).join('')}</div>
    <div class="row c"><button class="btn primary big" data-a="start">개척을 시작한다</button></div>
    <p class="small dim c">RimWorld 같은 콜로니 시뮬레이션 장르의 구조를 바탕으로 새로 만든 창작물입니다. 이름·그림·설정은 모두 새로 만들었습니다.</p></div>`;
}
UI.title = titleScreen;
function readSetup() {
  const st = UI.setup;
  st.name = ($('#tname') || {}).value || st.name; st.diff = ($('#tdiff') || {}).value || st.diff; if ($('#tteller')) st.teller = $('#tteller').value; for (const f of G.SETUP_X || []) f.read(st, $);
  st.size = +(($('#tsize') || {}).value || st.size); st.seed = (+(($('#tseed') || {}).value) >>> 0) || st.seed;
}

/* ───────────── 갱신 ───────────── */
UI.refresh = function (force) {
  if (!G.S || $('#hud').hidden) return;
  const now = performance.now();
  if (!force && now - (UI.lastRef || 0) < 240) return;
  UI.lastRef = now;
  topBar(); toolBar(); subPanel(); inspect(); renderMsgs();
  $('#hud').classList.toggle('has-insp', !$('#insp').hidden); $('#hud').classList.toggle('has-sub', !$('#sub').hidden);
  if (now - (UI.lastSlow || 0) > 900 || force) { UI.lastSlow = now; resPanel(); alertsPanel(); }
  if (UI.modalKind && UI.modalKind !== 'gear' && UI.modalKind !== 'menu' && UI.modalKind !== 'help' && !(UI.modalKind === 'trade' && !force)) refreshModal();
};
function refreshModal() {
  const box = document.querySelector('#modal .mbox .mc'); if (!box) return;
  const k = UI.modalKind;
  const X = UI.BAR_X.find(b => b.k === k);
  const html = k === 'work' ? workModal() : k === 'research' ? researchModal() : k === 'trade' ? tradeModal() : k === 'colony' ? colonyModal() : k === 'log' ? logModal() : X ? X.fn() : null;
  if (html != null) patch(box, html);
  for (const cv of document.querySelectorAll('#modal canvas[data-ic]')) { if (cv.dataset.done) continue; cv.dataset.done = 1; cv.getContext('2d').drawImage(G.R.spr['i_' + cv.dataset.ic], -2, -3, 24, 24); }
}
function openKind(k, html, cls) {
  modal(`<div class="mc">${html}</div>`, { kind: k, cls }); refreshModal();
  for (const cv of document.querySelectorAll('#modal canvas[data-gi]')) cv.getContext('2d').drawImage(G.R.spr['i_' + cv.dataset.gi], 0, 0, 40, 40);
}

/* ───────────── 동작 ───────────── */
UI.selectPawn = function (id, add) {
  if (add) { if (!UI.sel.some(s => s.pawn === id)) UI.sel.push({ pawn: id }); }
  else UI.sel = [{ pawn: id }];
  UI.refresh(true);
};
const ACT = {
  speed: v => UI.setSpeed(+v),
  wtab: v => { UI.wtab = v === 'prio' ? null : v; refreshModal(); },
  menu: () => openKind('menu', menuModal()),
  help: () => openKind('help', helpModal(), 'wide'),
  close: () => closeModal(),
  tab: v => {
    if (['build', 'orders', 'zones'].includes(v)) { UI.sub = UI.sub === v ? null : v; if (v === 'build' && !UI.bcat) UI.bcat = 'struct'; if (UI.sub !== v) UI.tool = null; UI.refresh(true); return; }
    if (UI.modalKind === v) { closeModal(); return; }
    const X = UI.BAR_X.find(b => b.k === v);
    const f = { work: workModal, research: researchModal, trade: tradeModal, colony: colonyModal, log: logModal }[v] || (X && X.fn);
    if (v === 'trade') UI.deal = {};
    if (v === 'world') { UI.openWorld(); UI.refresh(true); return; }
    if (f) openKind(v, f(), v === 'work' || v === 'trade' || v === 'research' || (X && X.wide) ? 'wide' : '');
    UI.refresh(true);
  },
  bcat: v => { UI.bcat = v; UI.refresh(true); },
  btool: v => { if (!G.unlocked(v)) { G.msg(`${G.BLD[v].name}: ${G.RESEARCH[G.BLD[v].req].name} 연구가 필요합니다.`, 'warn'); return; } UI.tool = UI.tool && UI.tool.b === v ? null : { k: 'build', b: v }; UI.subExp = innerWidth > 760; UI.refresh(true); },
  dtool: v => { UI.tool = UI.tool && UI.tool.d === v ? null : { k: 'desig', d: v }; UI.subExp = innerWidth > 760; UI.refresh(true); },
  xtool: v => { const T = UI.TOOLS[v]; if (!T) return; if (T.toggle) T.click(); else UI.tool = UI.tool && UI.tool.k === v ? null : Object.assign({ k: v }, T.params || {}); UI.subExp = innerWidth > 760; UI.refresh(true); },
  ztool: v => { if (v === 'view') UI.zoneView = !UI.zoneView; else if (v === 'zdel') UI.tool = { k: 'zdel' }; else UI.tool = UI.tool && UI.tool.zone === v ? null : { k: 'zone', zone: v }; UI.subExp = innerWidth > 760; UI.refresh(true); },
  notool: () => { UI.tool = null; UI.subExp = innerWidth > 760; UI.refresh(true); },
  subexp: () => { UI.subExp = !UI.subExp; UI.refresh(true); },
  selcol: (v, ev) => {
    const id = +v, now = Date.now();
    if (UI.lastCol === id && now - UI.lastColT < 400) { const p = G.pawn(id); if (p) G.R.center(G.ptile(p)); }
    UI.lastCol = id; UI.lastColT = now;
    UI.selectPawn(id, ev && ev.shiftKey);
    if (UI.modalKind === 'colony') closeModal();
  },
  desel: () => { UI.sel = []; UI.refresh(true); },
  goto: v => { G.R.center(+v); },
  'goto-close': v => { G.R.center(+v); closeModal(); },
  draft: () => UI.toggleDraft(),
  ptab: v => { UI.ptab = v; UI.refresh(true); },
  prio: v => { const [id, w] = v.split(':'); const p = G.pawn(+id); if (!p) return; const c = p.prio[w]; p.prio[w] = c === 0 ? 1 : c >= 4 ? 0 : c + 1; refreshModal(); },
  research: v => { G.S.research.cur = v; refreshModal(); UI.refresh(true); },
  choose: v => { const [id, k] = v.split(':').map(Number); G.choose(id, k); closeModal(); UI.refresh(true); },
  letter: v => { const o = G.S.letters.find(l => l.id === +v); if (o) openLetter(o); UI.refresh(true); },
  resmore: () => { UI.resOpen = !UI.resOpen; resPanel(); },
  hunt: v => { const S = G.S; const id = +v; if (S.huntSet[id]) delete S.huntSet[id]; else S.huntSet[id] = true; UI.refresh(true); },
  attack: v => { for (const s of UI.sel) { const p = s.pawn && G.pawn(s.pawn); if (p && p.drafted) p.order = { type: 'attack', id: +v }; } },
  'bp-cancel': v => { const b = G.S.blds.get(+v); if (b && b.bp) G.removeBld(b, 1); UI.sel = []; UI.refresh(true); },
  decon1: v => { const b = G.S.blds.get(+v); if (b) { G.S.desig[b.i] ^= 8; } UI.refresh(true); },
  unown: v => { for (const p of G.S.pawns) if (p.bed === +v) p.bed = null; UI.refresh(true); },
  light: () => { const s = UI.sel[0]; const b = s && G.S.blds.get(s.bld); if (b) G.lightBeacon(b); UI.refresh(true); },
  'bill-add': v => { const [bid, r] = v.split(':'); const b = G.S.blds.get(+bid); if (!b) return; const R = G.RECIPE[r]; const until = R.out !== 'butcher' && (R.wt === 'cook' || r === 'medicine'); b.bills.push({ id: G.S.nextId++, r, mode: until ? 'until' : r === 'butcher' ? 'forever' : 'n', n: until ? 10 : 1, left: 1 }); UI.refresh(true); },
  'bill-mode': v => { const [bid, id] = v.split(':').map(Number); const b = G.S.blds.get(bid); const bill = b && b.bills.find(x => x.id === id); if (!bill) return; bill.mode = bill.mode === 'n' ? 'until' : bill.mode === 'until' ? 'forever' : 'n'; if (bill.mode === 'until' && !bill.n) bill.n = 10; if (bill.mode === 'n' && !(bill.left > 0)) bill.left = 1; UI.refresh(true); },
  'bill-n': v => { const [bid, id, d] = v.split(':').map(Number); const b = G.S.blds.get(bid); const bill = b && b.bills.find(x => x.id === id); if (!bill) return; if (bill.mode === 'n') bill.left = Math.max(0, (bill.left || 0) + d); else bill.n = Math.max(1, (bill.n || 0) + d * (bill.n >= 20 ? 5 : 1)); UI.refresh(true); },
  'bill-sus': v => { const [bid, id] = v.split(':').map(Number); const b = G.S.blds.get(bid); const bill = b && b.bills.find(x => x.id === id); if (bill) bill.sus = !bill.sus; UI.refresh(true); },
  'bill-del': v => { const [bid, id] = v.split(':').map(Number); const b = G.S.blds.get(bid); if (b) b.bills = b.bills.filter(x => x.id !== id); UI.refresh(true); },
  zf: (v, ev, el) => { const [id, c] = v.split(':'); const z = G.S.zones.get(+id); if (z) z.filter[c] = el.checked; },
  crop: v => { const [id, k] = v.split(':'); const z = G.S.zones.get(+id); const p = G.PLANT[G.PL[k]]; if (p.req && !G.S.research.done[p.req]) { G.msg(`${p.name}: ${G.RESEARCH[p.req].name} 연구가 필요합니다.`, 'warn'); return; } if (z) z.crop = k; UI.refresh(true); },
  'zone-del': v => { const S = G.S; for (const i of G.zoneCells(+v)) G.setZone(i, 0); S.zones.delete(+v); UI.sel = []; UI.refresh(true); },
  gear: v => { const p = G.pawn(+v); if (p) openKind('gear', gearModal(p)); },
  gearlock: (v, ev, el) => { const p = G.pawn(+v); if (p) p.gearLock = !el.checked; },
  equip: v => { const [pid, i] = v.split(':').map(Number); const p = G.pawn(pid), it = G.S.items.get(i); if (!p || !it) return; p.gearLock = true; const W = G.WEAPON[it.t]; G.setJob(p, { type: 'equip', i, slot: W ? 'weapon' : G.HELM[it.t] ? 'helm' : 'armor', t: it.t, res: ['item:' + i] }); closeModal(); UI.refresh(true); },
  unequip: v => { const p = G.pawn(+v); if (p && p.weapon) { G.dropItem(G.ptile(p), p.weapon, 1, p.q && p.q.weapon != null ? { q: p.q.weapon } : undefined); if (p.q) delete p.q.weapon; p.weapon = null; p.gearLock = true; } closeModal(); UI.refresh(true); },
  tq: v => { const [k, d] = v.split(':'); const deal = UI.deal; const L = G.S.lords.find(l => l.id === G.S.trader); if (!L) return; const mine = G.colonyStock()[k] || 0, t = L.stock[k] || 0; deal[k] = G.clamp((deal[k] || 0) + +d, -mine, t); if (!deal[k]) delete deal[k]; refreshModal(); },
  'tq-reset': () => { UI.deal = {}; refreshModal(); },
  'trade-ok': () => { const e = G.doTrade(UI.deal); if (e) { G.msg(e, 'bad'); return; } UI.deal = {}; refreshModal(); UI.refresh(true); },
  save: () => { G.saveGame(); G.msg('저장했습니다.', 'good'); closeModal(); },
  export: () => { const s = G.exportSave(); openKind('export', `<h2>저장 문자열</h2><p class="small dim">복사해 두었다가 "불러오기"에 붙여 넣으세요.</p><textarea class="ta" readonly>${esc(s)}</textarea>`); const ta = document.querySelector('#modal textarea'); ta.focus(); ta.select(); },
  import: () => { openKind('import', `<h2>저장 문자열 불러오기</h2><textarea class="ta" id="imp" placeholder="여기에 붙여 넣기"></textarea><div class="row end"><button class="btn primary" data-a="import-ok">불러오기</button></div>`); },
  'import-ok': () => { const s = $('#imp').value.trim(); if (!s) return; try { G.importSave(s); closeModal(); G.startHud(); } catch (e) { G.msg('불러오지 못했습니다: ' + e.message, 'bad'); } },
  autopause: (v, ev, el) => { UI.autoPause = el.checked; try { localStorage.setItem('ember-autopause', el.checked ? '1' : '0'); } catch (e) {} },
  newgame: () => { closeModal(); UI.setup = null; G.stopGame(); titleScreen(); },
  reroll: v => { readSetup(); UI.setup.cols[+v] = G.rollColonist(Math.random, UI.setup.cols.filter((c, k) => k !== +v).map(c => c.name)); titleScreen(); },
  start: () => { readSetup(); const st = UI.setup; G.newGame(Object.assign({ seed: st.seed, size: st.size, diff: st.diff, teller: st.teller, name: st.name, colonists: st.cols }, st.x || {})); UI.setup = null; G.startHud(); },
  continue: () => { if (G.loadGame()) G.startHud(); },
};
UI.ACT = ACT; UI.modal = modal; UI.openKind = openKind; UI.refreshModal = refreshModal; UI.barH = barH;
UI.toggleDraft = function () {
  const ps = UI.sel.map(s => s.pawn && G.pawn(s.pawn)).filter(p => p && p.fac === 'col' && !p.down);
  if (!ps.length) return;
  const on = !ps.every(p => p.drafted);
  for (const p of ps) G.setDraft(p, on);
  UI.refresh(true);
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  if ((el.tagName === 'INPUT' && el.type === 'checkbox') || el.tagName === 'SELECT') return;
  const f = ACT[el.dataset.a]; if (f) { e.preventDefault(); f(el.dataset.v, e, el); }
});
document.addEventListener('change', e => {
  const el = e.target.closest('input[type=checkbox][data-a], select[data-a]'); if (!el) return;
  const f = ACT[el.dataset.a]; if (f) f(el.dataset.v, e, el);
});
document.addEventListener('contextmenu', e => { if (e.target.closest('.pr')) { e.preventDefault(); const el = e.target.closest('.pr'); const [id, w] = el.dataset.v.split(':'); const p = G.pawn(+id); if (p) { const c = p.prio[w]; p.prio[w] = c === 0 ? 4 : c - 1; refreshModal(); } } });
document.getElementById('modal') && document.getElementById('modal').addEventListener('click', e => { if (e.target.id === 'modal' && UI.modalKind) closeModal(); });
})();
