'use strict';
/* 어느 인생 — 화면 */
(function () {
const $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet');
const KEY = 'jinsei.now', PAST = 'jinsei.past';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

/* 이 게임의 모든 그림은 이 함수 하나를 거친다. 진짜 그림이 생기면 여기만 바꾸면 된다. */
const pic = (text, cls) => `<div class="pic ${cls || ''}" role="img" aria-label="그림 자리: ${esc(text)}">${esc(text)}</div>`;

let S = null, A = {}, P = [], view = null, last = null, draft = null;
/* view: title | birth | plan | report | fork | chose | end */
const store = () => save(KEY, { S, view, last, A, P });
const ageText = S => S.age < 12 ? '0살' : Math.floor(S.age / 12) + '살';
const span = m => m % 12 ? m + '개월' : m / 12 + '년';
const calendar = S => { const m = S.birthMonth - 1 + S.age; return `${S.birthYear + Math.floor(m / 12)}년 ${m % 12 + 1}월`; };
function go(v) { view = v; if (S) store(); draw(); window.scrollTo(0, 0); const h = app.querySelector('h1,h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); h.style.outline = 'none'; } }

function draw() {
  document.body.dataset.stage = view === 'end' ? 'end' : S && view !== 'title' ? SIM.stageOf(S).id : '';
  app.innerHTML = ({ title, birth, plan, report, fork, chose, end })[view]();
}

/* ── 첫 화면 ── */
function title() {
  const now = load(KEY), past = load(PAST, []);
  return `<main class="wrap narrow title">${pic('봄날의 일본 주택가. 전봇대 줄 아래 유모차 하나와 지팡이 짚은 사람 하나', 'wide')}
    <h1>어느 인생</h1><p>일본의 어딘가에서 태어나 죽을 때까지 산다. 할 수 있는 일은 하나, 하루의 시간을 나누는 것.</p>
    <div class="btns">${now && now.S && !now.S.dead ? `<button class="go" data-a="resume">${esc(now.S.name)}의 인생 이어 살기, ${ageText(now.S)}</button><button class="quiet" data-a="new">새로 태어나기</button>` : '<button class="go" data-a="new">태어나기</button>'}</div>
    ${past.length ? `<section><h2>지난 인생들</h2>${past.map((p, i) => `<button class="row plan" data-a="past" data-i="${i}"><span><b>${esc(p.name)}</b><small>${p.from}년~${p.to}년, ${p.age}세</small></span><span class="mark">돌아보기</span></button>`).join('')}</section>` : ''}</main>`;
}
function birth() {
  const b = SIM.birthText(S);
  return `<main class="wrap narrow">${pic(b.img, 'wide')}<div class="prose">${b.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>
    <h2>아이의 이름</h2><label class="f"><span>성은 ${esc(S.sur)}</span><input id="nm" maxlength="8" value="${esc(S.name)}" autocomplete="off"></label>
    <div class="seg" role="group" aria-label="성별"><button data-a="sex" data-g="f" aria-pressed="${S.gender === 'f'}">여자아이</button><button data-a="sex" data-g="m" aria-pressed="${S.gender === 'm'}">남자아이</button></div>
    <p style="margin-top:18px;color:var(--soft)">태어날 집과 고장은 고를 수 없다.</p>
    <div class="bar"><div><button class="quiet" data-a="title">나가기</button><button class="go" data-a="begin">이 아이로 산다</button></div></div></main>`;
}

/* ── 시간 나누기 ── */
const used = () => Object.values(A).reduce((n, x) => n + x, 0) + SIM.plans(S).filter(p => P.includes(p.id)).reduce((n, p) => n + p.slots, 0);
function fit() { // 지난번 배분을 이번 칸에 맞춘다
  const av = SIM.acts(S), free = SIM.slots(S).free, B = {}; let k = 0;
  for (const a of av) { const n = Math.min(S.last[a.id] || 0, a.max, free - k); if (n > 0) { B[a.id] = n; k += n; } }
  A = B; P = [];
  if (S.flags.wantBaby && SIM.plans(S).some(p => p.id === 'baby')) P.push('baby');
}
function side() {
  const p = S.people.filter(x => x.alive && x.role !== 'ex').sort((a, b) => b.c - a.c), j = S.job && RULES.jobs[S.job.id];
  return `<h3>지금</h3><dl class="state"><dt>몸</dt><dd>${SIM.bodyWord(S)}</dd><dt>마음</dt><dd>${SIM.mindWord(S)}</dd>
    <dt>하는 일</dt><dd>${j ? j.name + (S.job.part ? ', 반나절' : '') + (SIM.onLeave(S) ? ', 휴직 중' : '') : S.school ? { primary: '소학생', middle: '중학생', high: '고등학생', univ: '대학생', senmon: '전문학교 학생' }[S.school.t] : S.ronin ? '재수생' : S.age < 72 ? '크는 일' : '없음'}</dd>
    <dt>사는 곳</dt><dd>${RULES.regions[S.region].name}, ${SIM.houseName(S)}</dd>
    ${S.age >= 72 ? `<dt>가진 돈</dt><dd>${SIM.won(S.money)}</dd>` : ''}${S.invest > 0 ? `<dt>투자</dt><dd>${SIM.won(S.invest)}</dd>` : ''}${S.debt > 1 ? `<dt>학자금 대출</dt><dd>${SIM.won(S.debt)}</dd>` : ''}${S.home && S.home.loan ? `<dt>주택 대출</dt><dd>${SIM.won(S.home.loan)}</dd>` : ''}</dl>
    <h3>사람들</h3>${p.length ? p.map(x => `<div class="person">${pic(x.name, 'face')}<div><b>${esc(x.name)}</b> <small>${SIM.roleName(S, x)}, ${SIM.ageOf(S, x)}살</small><br><small>${SIM.bondWord(x)}${x.care === 'home' ? ', 집에서 돌보는 중' : x.care === 'facility' ? ', 요양 시설에 있다' : ''}</small></div></div>`).join('') : '<p>곁에 아무도 없다.</p>'}`;
}
function top(right) {
  return `<header class="top"><h1 class="age">${ageText(S)}</h1><span class="when">${calendar(S)}, ${SIM.stageOf(S).name}</span><span class="sp"></span>${right || ''}</header>`;
}
const menu = '<button class="link only-s" data-a="people">나와 사람들</button><button class="link" data-a="chron">연표</button><button class="link" data-a="title">나가기</button>';
function dayBar() {
  const sl = SIM.slots(S), av = Object.fromEntries(SIM.acts(S).map(a => [a.id, a])), cells = [];
  const seg = (name, n, cls) => { if (n > 0) cells.push(`<div class="cell ${cls}${n > 1 ? '' : ' one'}" style="grid-column:span ${n};--n:${n}"><span>${esc(name)}</span></div>`); };
  sl.fixed.forEach(f => seg(f.name, f.n, 'fix'));
  SIM.plans(S).filter(p => P.includes(p.id)).forEach(p => seg(p.name, p.slots, 'use'));
  for (const id in A) seg(av[id].name, A[id], 'use');
  for (let i = sl.free - used() + Math.max(0, sl.cap - sl.free - sl.fixed.reduce((n, f) => n + f.n, 0)); i > 0; i--) seg('', 1, '');
  const left = sl.free - used();
  return `<div class="head"><span>앞으로 ${span(SIM.turnMonths(S))}의 하루</span><span class="left" aria-live="polite">${left ? `${left}칸 남음` : '가득 찼다'}</span></div><div class="cells" style="--cap:${sl.cap}">${cells.join('')}</div>`;
}
function rows() {
  const free = SIM.slots(S).free - used(), acts = SIM.acts(S), pl = SIM.plans(S);
  const a = acts.map(x => { const n = A[x.id] || 0; return `<div class="row"><div><b>${esc(x.name)}</b><small>${esc(x.desc)}${x.cost ? `. 한 칸에 연 ${x.cost}만 엔` : ''}</small></div>
    <div class="step"><button data-a="dec" data-id="${x.id}" aria-label="${esc(x.name)} 줄이기" ${n ? '' : 'disabled'}>−</button><output>${n}</output><button data-a="inc" data-id="${x.id}" aria-label="${esc(x.name)} 늘리기" ${free > 0 && n < x.max ? '' : 'disabled'}>+</button></div></div>`; }).join('');
  const p = pl.map(x => { const on = P.includes(x.id); return `<button class="row plan" data-a="planp" data-id="${x.id}" aria-pressed="${on}" ${on || x.slots <= free ? '' : 'disabled'}><span><b>${esc(x.name)}</b><small>${esc(x.desc)}</small></span><span class="mark">${on ? '하기로 함' : x.slots ? x.slots + '칸' : '칸 없이'}</span></button>`; }).join('');
  return `<div class="group"><h3>시간을 어디에 쓸까</h3>${a}</div>${p ? `<div class="group"><h3>인생의 계획</h3>${p}</div>` : ''}`;
}
function plan() {
  return `<div class="wrap">${top(menu)}<div class="two"><main>${pic(SIM.scene(S), 'wide low')}<div class="day" id="day">${dayBar()}</div><div id="rows">${rows()}</div></main><aside>${side()}</aside></div>
    <div class="bar"><div><span class="msg" id="msg">${msg()}</span><button class="go" data-a="live">${span(SIM.turnMonths(S))} 살기</button></div></div></div>`;
}
const msg = () => { const n = SIM.slots(S).free - used(); return n > 0 ? `${n}칸을 비워 둔 채로도 살 수 있다.` : '무엇이 달라질지는 살아 본 뒤에 안다.'; };
function redo(focus) { $('#day').innerHTML = dayBar(); $('#rows').innerHTML = rows(); $('#msg').textContent = msg(); store();
  if (focus) { const b = document.querySelector(focus); if (b) (b.disabled ? b.parentNode.querySelector('button:not(:disabled)') || b : b).focus({ preventScroll: true }); } }

/* ── 지나간 시간 ── */
function report() {
  const same = Math.floor(last.from / 12) === Math.floor(last.to / 12), f = Math.floor(last.from / 12), t = Math.floor(last.to / 12);
  return `<div class="wrap">${last.dead ? `<header class="top"><h1 class="age">${ageText(S)}</h1></header>` : top()}<div class="two"><main><p class="when">${same ? `${f}살의 ${span(last.to - last.from)}` : `${f}살에서 ${t}살까지`}</p><div class="story">
    ${last.blocks.length ? last.blocks.map(b => b.img ? `<article class="beat">${pic(b.img, 'mid')}<p>${esc(b.text)}</p></article>` : `<article class="beat bare"><p>${esc(b.text)}</p></article>`).join('') : `<article class="beat">${pic('달력 몇 장', 'mid')}<p>특별한 일은 없었다. 나중에는 이런 날들이 가장 그리웠다.</p></article>`}
    ${last.feel.length ? `<p class="feel">${last.feel.join(' ')}</p>` : ''}</div></main><aside>${last.dead ? '' : side()}</aside></div>
    <div class="bar"><div><button class="go" data-a="next">${last.dead ? '눈을 감는다' : '계속'}</button></div></div></div>`;
}
function fork() {
  const f = SIM.fork(S);
  return `<main class="wrap narrow">${top()}${pic(f.img, 'wide')}<div class="prose"><h2>${esc(f.title)}</h2><p>${esc(f.text)}</p></div>
    <div class="opts">${f.options.map(o => `<button class="opt" data-a="choose" data-id="${o.id}" ${o.off ? 'disabled' : ''}><b>${esc(o.label)}</b><span>${esc(o.desc)}</span></button>`).join('')}</div></main>`;
}
function chose() {
  return `<main class="wrap narrow">${top()}${pic(last.img, 'wide')}<div class="prose"><p>${esc(last.text)}</p></div><div class="bar"><div><button class="go" data-a="next">계속</button></div></div></main>`;
}

/* ── 회고 ── 점수는 없다 */
function end() { return remember(SIM.memorial(S), S.sur + ' ' + S.name, S.birthYear); }
const years = y => y >= 1 ? y.toFixed(1) + '년' : Math.max(1, Math.round(y * 12)) + '개월';
function chronHtml(L) { return `<ol class="chron">${L.map(c => `<li><b>${Math.floor(c.a / 12)}살</b>${pic(c.img || '', '')}<span>${esc(c.t)}</span></li>`).join('')}</ol>`; }
function remember(M, name, from) {
  const max = Math.max(...M.ledger.map(l => l.years));
  return `<main class="wrap narrow end">${pic('영정 사진. ' + name, 'wide')}<h1 style="font-size:36px;margin-top:22px">${esc(name)}</h1><p>${from}년에 태어나 ${M.year}년에 떠났다.</p>
    <div class="prose">${M.obit.map(o => `<p>${esc(o)}</p>`).join('')}</div>
    <section><h2>깨어 있던 시간을 모으면</h2>${M.ledger.map(l => `<div class="led"><span>${esc(l.name)}</span><i style="width:${Math.max(1, l.years / max * 100)}%"></i><span>${years(l.years)}</span></div>`).join('')}</section>
    <section><h2>남은 사람들의 말</h2>${M.words.length ? M.words.map(w => `<div class="say">${pic(w.who, 'face')}<div><p>${esc(w.text)}</p><small>${esc(w.who)}, ${esc(w.role)}, ${w.age}살</small></div></div>`).join('') : '<p>말해 줄 사람이 남아 있지 않다.</p>'}
    ${M.gone.length ? `<p style="margin-top:14px;color:var(--soft)">먼저 떠난 사람들: ${esc(M.gone.join(', '))}</p>` : ''}</section>
    <section><h2>남은 것</h2><div class="things">${M.things.map(t => `<div>${pic(t[0], '')}<small>${esc(t[1])}</small></div>`).join('')}</div></section>
    <section><h2>살아온 날</h2>${chronHtml(M.chron)}</section>
    <div class="bar"><div><button class="quiet" data-a="title">첫 화면</button><button class="go" data-a="new">다시 태어나기</button></div></div></main>`;
}

/* ── 움직임 ── */
function next() {
  if (S.dead) {
    if (!S.archived) { S.archived = 1; const M = SIM.memorial(S), L = load(PAST, []); L.unshift({ name: S.sur + ' ' + S.name, from: S.birthYear, to: M.year, age: M.age, M });
      while (L.length > 12) L.pop(); while (L.length && !save(PAST, L)) L.pop(); }
    return go('end');
  }
  if (SIM.fork(S)) return go('fork');
  fit(); go('plan');
}
function openSheet(t, html) { sheet.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${t}"><div class="head"><h2>${t}</h2><button class="quiet" data-a="close">닫기</button></div>${html}</div>`; sheet.hidden = false; document.body.style.overflow = 'hidden'; sheet.querySelector('button').focus(); }
function closeSheet() { sheet.hidden = true; document.body.style.overflow = ''; }

const ACT = {
  resume() { const n = load(KEY); S = n.S; A = n.A || {}; P = n.P || []; last = n.last; go(n.view === 'title' ? 'plan' : n.view); },
  new() { const n = load(KEY); if (n && n.S && !n.S.dead && view === 'title' && draft !== 'sure') { draft = 'sure'; return openSheet('새로 태어나기', `<p>${esc(n.S.name)}의 인생은 여기서 사라진다. 새로 태어날까?</p><div class="opts"><button class="go" data-a="new">새로 태어난다</button></div>`); }
    draft = null; closeSheet(); S = SIM.newLife((Date.now() ^ Math.floor(Math.random() * 1e9)) | 0); view = 'birth'; draw(); window.scrollTo(0, 0); },
  sex(b) { S.name = $('#nm').value.trim() || S.name; const was = S.gender; S.gender = b.dataset.g; if (was !== S.gender && TEXT[was].includes(S.name)) { const l = TEXT[S.gender]; S.name = l[Math.floor(Math.random() * l.length)]; } draw(); },
  begin() { S.name = $('#nm').value.replace(/[{}|<>]/g, '').trim() || S.name; const b = SIM.birthText(S); S.chron.push({ a: 0, img: b.img, t: b.lines[0] }); fit(); go('plan'); },
  title() { if (view !== 'birth' && S && !S.dead) store(); S = view === 'birth' ? null : S; view = 'title'; draft = null; closeSheet(); draw(); window.scrollTo(0, 0); },
  inc(b) { const id = b.dataset.id; A[id] = (A[id] || 0) + 1; redo(`[data-a="inc"][data-id="${id}"]`); },
  dec(b) { const id = b.dataset.id; if (!--A[id]) delete A[id]; redo(`[data-a="dec"][data-id="${id}"]`); },
  planp(b) { const id = b.dataset.id; P = P.includes(id) ? P.filter(x => x !== id) : P.concat(id); if (id === 'baby') S.flags.wantBaby = P.includes('baby') ? 1 : 0; redo(`[data-a="planp"][data-id="${id}"]`); },
  live() { last = SIM.play(S, A, P); go('report'); },
  next, choose(b) { last = SIM.choose(S, b.dataset.id); if (!last.text) return next(); go('chose'); },
  people() { openSheet('나와 사람들', side()); }, chron() { openSheet('연표', S.chron.length ? chronHtml(S.chron.slice().reverse()) : '<p>아직 아무 일도 없었다.</p>'); }, close() { draft = null; closeSheet(); },
  past(b) { const p = load(PAST, [])[+b.dataset.i]; document.body.dataset.stage = 'end'; app.innerHTML = remember(p.M, p.name, p.from); view = 'title'; draft = 'sure'; window.scrollTo(0, 0); }
};
document.addEventListener('click', e => { if (e.target === sheet) return ACT.close(); const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACT[b.dataset.a](b); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) ACT.close();
  if (e.key === 'Tab' && !sheet.hidden) { const f = [...sheet.querySelectorAll('button')]; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } } });
view = 'title'; draw();
})();
