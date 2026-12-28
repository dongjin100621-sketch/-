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
const calendar = (S, at) => { const m = S.birthMonth - 1 + (at === undefined ? S.age : at); return `${S.birthYear + Math.floor(m / 12)}년 ${m % 12 + 1}월`; };
function go(v) { view = v; if (S) store(); draw(); window.scrollTo(0, 0); const h = app.querySelector('h1,h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); h.style.outline = 'none'; } }

function draw() {
  document.body.dataset.stage = view === 'end' ? 'end' : S && view !== 'title' ? SIM.stageOf(S).id : '';
  document.body.dataset.season = S && S.school && /plan|report|fork|chose/.test(view) && SIM.board(S) ? SIM.season(S) : '';
  app.innerHTML = ({ title, birth, plan, report, fork, chose, end })[view]();
}

/* ── 첫 화면 ── */
function title() {
  const now = load(KEY), past = load(PAST, []);
  return `<main class="wrap narrow title">${pic('봄날의 일본 주택가. 전봇대 줄 아래 유모차 하나와 지팡이 짚은 사람 하나', 'wide')}
    <h1>어느 인생</h1><p>일본의 어딘가에서 태어나 죽을 때까지 산다. 할 수 있는 일은 하나, 하루의 시간을 나누는 것.</p>
    <div class="btns">${now && now.S && !now.S.dead ? `<button class="go" data-a="resume">${esc(now.S.name)}의 인생 이어 살기, ${ageText(now.S)}</button><button class="quiet" data-a="new">새로 태어나기</button>` : '<button class="go" data-a="new">태어나기</button>'}</div>
    <h2 class="house" id="hs">태어날 집</h2><div class="seg wrap4" role="group" aria-labelledby="hs">${Object.entries(HOUSE).map(([id, n]) => `<button data-a="wish" data-id="${id}" aria-pressed="${id === wish}">${n}</button>`).join('')}</div><p class="soft">맡기면 스물다섯 번에 두 번쯤 이름난 집에서 태어난다.</p>
    ${past.length ? `<section><h2>지난 인생들</h2>${past.map((p, i) => `<button class="row plan" data-a="past" data-i="${i}"><span><b>${esc(p.name)}</b><small>${p.from}년~${p.to}년, ${p.age}세</small></span><span class="mark">돌아보기</span></button>`).join('')}</section>` : ''}</main>`;
}
function birth() {
  const b = SIM.birthText(S);
  return `<main class="wrap narrow">${pic(b.img, 'wide')}<div class="prose">${b.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>
    <h2>아이의 이름</h2><label class="f"><span>성은 ${esc(S.sur)}</span><input id="nm" maxlength="8" value="${esc(S.name)}" autocomplete="off"></label>
    <div class="seg" role="group" aria-label="성별"><button data-a="sex" data-g="f" aria-pressed="${S.gender === 'f'}">여자아이</button><button data-a="sex" data-g="m" aria-pressed="${S.gender === 'm'}">남자아이</button></div>
    <p style="margin-top:18px;color:var(--soft)">형제와 고장은 고를 수 없다.</p>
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
const SCHOOL = { primary: '소학생', middle: '중학생', high: '고등학생', univ: '대학생', senmon: '전문학교 학생' };
const doing = () => { const j = S.job && RULES.jobs[S.job.id]; return j ? j.name + (S.job.part ? ', 반나절' : '') + (SIM.onLeave(S) ? ', 휴직 중' : '') : S.school ? (S.elite === 1 && S.school.t !== 'univ' ? '명문 사립 ' : '') + SCHOOL[S.school.t] : S.ronin ? '재수생' : S.age < 84 ? '크는 일' : '없음'; };
const dl = L => `<dl class="state">${L.filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
const yen = v => { const n = Math.round(v * 100) * 100; return n >= 10000 ? (n / 10000).toLocaleString('en-US', { maximumFractionDigits: 1 }) + '만 엔' : n.toLocaleString('en-US') + '엔'; };
function side() {
  return `<h3>지금</h3>${dl([['몸', SIM.bodyWord(S)], ['마음', SIM.mindWord(S) + (S.heart ? ', 실연 중' : '')], ['하는 일', doing()], SIM.hope(S) && [S.origin ? '집안의 기대' : '학교의 기대', SIM.hope(S)], S.age >= 72 && ['가진 돈', SIM.won(S.money)]])}
    <button class="quiet all" data-a="status">상태창</button><button class="quiet all" data-a="people">인물</button><button class="quiet all" data-a="assets">재산</button><section class="desk">${desk()}</section>`;
}

/* ── 학교 ── 4월에서 3월까지의 한 해를 칸으로 보여 준다. 무엇이 있는지는 보이고, 어떻게 될지는 안 보인다 */
function boardHtml() {
  const b = SIM.board(S); if (!b) return '';
  return `<section class="year"><p><b>${b.grade}</b><span>${b.season}${b.wear ? ', ' + b.wear : ''}</span></p><ol>${b.cells.map(c => `<li class="${c.s}${c.t ? ' on' : ''}"${c.s === 'now' ? ' aria-current="date"' : ''}><small>${c.m}월</small><b>${c.t}</b></li>`).join('')}</ol></section>`;
}
const roomHtml = s => `<div class="class" role="img" aria-label="교실 배치도. 앞에서 ${['첫', '둘', '셋', '넷', '다섯', '여섯'][s.at[1]]}째 줄"><i class="desk0">교탁</i>${Array.from({ length: 36 }, (_, i) => { const me = i % 6 === s.at[0] && Math.floor(i / 6) === s.at[1], by = s.who && i % 6 === (s.at[0] < 5 ? s.at[0] + 1 : 4) && Math.floor(i / 6) === s.at[1]; return `<i class="${me ? 'me' : by ? 'by' : ''}">${me ? '나' : by ? esc(s.who) : ''}</i>`; }).join('')}</div>`;
const routeHtml = L => `<ol class="route">${L.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;

/* ── 상태창 ── 플레이어가 이미 알 수 있는 것만 모아 보여 준다. 숨은 숫자는 여기서도 말로만. */
const WIN = {
  status: { name: '상태창', tabs: { me: '나', school: '학교', ability: '능력치', past: '연표' } },
  assets: { name: '재산', tabs: { sum: '한눈에', trade: '금융', rooms: '부동산' } },
  people: { name: '인물', tabs: { all: '전체', family: '가족', love: '연인', friend: '친구', work: '동료', gone: '옛 인연' } }
};
let win = 'status', tab = 'me', wish = 'any';
const HOUSE = { any: '하늘에 맡긴다', zaibatsu: '재벌가', politic: '정치인 집안', plain: '보통 집' };
const gauge = (name, x, word) => `<div class="gauge"><span>${name}</span><i aria-hidden="true">${[1, 2, 3, 4, 5].map(n => `<u class="${n <= SIM.level(x) ? 'on' : ''}"></u>`).join('')}</i><b>${word}</b></div>`;
const PANEL = {
  me() {
    const sl = SIM.slots(S), av = Object.fromEntries(SIM.acts(S).map(a => [a.id, a.name])), use = view === 'plan' ? A : S.last;
    const day = sl.fixed.map(f => [f.name, f.n]).concat(Object.keys(use).filter(id => av[id]).map(id => [av[id], use[id]]));
    return `<div class="who">${pic(`${S.name}의 얼굴. ${ageText(S)}`, 'face big')}<div><h3>${esc(S.sur)} ${esc(S.name)}</h3><p>${ageText(S)}, ${SIM.stageOf(S).name}<br>${calendar(S)}</p></div></div>
      ${gauge('몸', S.health, SIM.bodyWord(S))}${gauge('마음', S.mind, SIM.mindWord(S))}
      ${dl([S.origin && ['태어난 집', { zaibatsu: '재벌가', politic: '정치인 집안' }[S.origin] + (S.flags.fell ? ', 지금은 무너졌다' : S.flags.cut ? ', 지금은 연락이 없다' : '')], ['하는 일', doing()], SIM.hope(S) && [S.origin ? '집안의 기대' : '학교의 기대', SIM.hope(S)], S.elite && !(S.school && S.school.t !== 'univ') && ['동창', '명문 사립 소학교부터'], S.edu && ['학력', { uni: '대학 졸업', sen: '전문학교 졸업', hs: '고등학교 졸업' }[S.edu]], S.license === 'nurse' && ['자격', '간호사'], S.hobbyId && ['좋아하는 것', TEXT.hobbies[S.hobbyId][0]],
        S.school && S.club && S.club !== 'none' && /middle|high/.test(S.school.t) && ['부 활동', TEXT.clubs[S.club][0]], S.major && ['배운 것', SIM.book(S) && SIM.book(S).major], ['사는 곳', `${RULES.regions[S.region].name}, ${SIM.houseName(S)}`], S.pet && ['함께 사는 동물', '고양이']])}
      <h3>요즘의 하루</h3>${day.length ? dl(day.map(([k, n]) => [esc(k), n + '칸'])) : '<p>아직 정한 것이 없다.</p>'}`;
  },
  school() { // 학생 수첩
    const b = SIM.book(S); if (!b) return S.age < 72 ? '<p>아직 학교에 다니지 않는다.</p>' : S.school ? '<p>아직 적힌 것이 없다. 중학교부터 채워진다.</p>' : '<p>남아 있는 학창 시절의 기록이 없다.</p>';
    const c = b.club, list = (L, f) => L.map(f).join('');
    return `${boardHtml()}${b.seat ? `<h3>내 자리</h3><div class="seatbox">${roomHtml(b.seat)}<p><b>${esc(b.seatName)}</b></p></div>` : ''}
      ${dl([b.teacher && ['담임', b.teacher + ' 선생님'], b.rank && ['지난 시험', b.rank], S.school && /middle|high/.test(S.school.t) && ['학교에서의 이름', b.fame], b.good && ['컨디션', '아주 좋다'], b.work && ['아르바이트', b.work], b.major && ['전공', b.major], b.circle && ['동아리', b.circle]])}
      ${c ? `<h3>부 활동</h3>${c.none ? '<p>귀가부. 오후가 전부 자기 것이다.</p>' : `<div class="sub"><span><b>${c.name}${c.cap ? `, ${c.cap}` : ''}</b><small>${c.word}${c.hurt ? '. 다쳐서 쉬는 중' : c.done ? '. 은퇴했다' : ''}</small></span><i aria-hidden="true">${Array.from({ length: 6 }, (_, k) => `<u class="${k <= c.lv ? 'on' : ''}"></u>`).join('')}</i></div>`}` : ''}
      ${b.medal.length ? `<h3>상장과 메달</h3><div class="shelf">${list(b.medal, m => `${pic(m[0], 'face')}`)}</div>` : ''}
      ${b.eaten ? `<h3>매점 빵 도감 ${b.eaten}/${b.bread.length}</h3><div class="shelf">${list(b.bread, ([n, k]) => k ? pic(n, 'face') : '<div class="pic face none">?</div>')}</div>` : ''}
      ${b.souv.length ? `<h3>기념품</h3><div class="shelf">${list(b.souv, x => pic(x, 'face'))}</div>` : ''}
      ${b.button ? `<h3>두 번째 단추</h3><p>${esc(b.button.name)}, ${Math.floor(b.button.at / 12)}살의 졸업식.</p>` : ''}
      ${b.black.length ? `<h3>잊고 싶은 날</h3><p>${list(b.black, x => `${x[1]}살, ${x[0]}`).replace(/(\d+살)(?!^)/g, (m, _, i) => (i ? '. ' : '') + m)}.</p>` : ''}
      ${b.path.length ? `<h3>걸어온 길</h3>${routeHtml(SIM.route(S))}` : ''}`;
  },
  ability() {
    const mark = r => r.moved ? `<small class="${r.moved}">${r.moved === 'up' ? '▲ 올랐다' : '▼ 내렸다'}</small>` : '';
    return `<h3>타고난 재능</h3><p class="soft">C, B, A, S 순으로 드물고 강하다. 평생 바뀌지 않는다.</p>${SIM.giftsOf(S).map(g => `<div class="gift"><div><b>${g.name}</b><small>${g.desc}</small></div><b class="grade g${g.grade}" aria-label="${g.grade} 등급">${g.grade}</b></div>`).join('')}
      <h3>소질</h3>${knackHtml(SIM.knacks(S))}
      <h3>능력치</h3><p class="soft">F, E, D, C, B, A, S 순으로 높다. 화살표는 최근 1년 사이에 바뀐 등급이다.</p>` + SIM.abilities(S).map(b => `<section class="abil"><header><h3>${b.name}</h3>${mark(b)}<b class="grade g${b.grade}" aria-label="${b.name} ${b.grade} 등급">${b.grade}</b></header>
      ${b.subs.map(r => `<div class="sub"><span><b>${r.name}</b>${mark(r)}<small>${r.desc}</small></span><i aria-hidden="true">${Array.from({ length: r.of }, (_, k) => `<u class="${k < r.step ? 'on' : ''}"></u>`).join('')}</i><b class="grade g${r.grade}" aria-label="${r.grade} 등급">${r.grade}</b></div>`).join('')}</section>`).join('');
  },
  past: () => S.chron.length ? chronHtml(S.chron.slice().reverse(), S) : '<p>아직 아무 일도 없었다.</p>'
};
/* 소질은 해 봐야 안다. 이름이 붙기 전에는 스쳐 간 장면만 남는다 */
const knackHtml = L => `<p class="soft">${L.length ? '예체능과 손재주는 해 봐야 안다.' : '예체능과 손재주는 해 봐야 안다. 아직 아무도 무언가를 눈치채지 못했다.'}</p>${L.map(k => k.name ? `<div class="gift"><div><b>${k.name}</b><small>${k.field}. ${k.desc}</small></div><b class="grade g${k.grade}" aria-label="${k.grade} 등급">${k.grade}</b></div>` : `<div class="gift"><div>${pic(k.quote, 'mid')}<small>무엇인지는 아직 모른다</small></div><b class="grade" aria-label="아직 모름">?</b></div>`).join('')}`;
const winHtml = () => `<div class="tabs" role="tablist" aria-label="${WIN[win].name}">${Object.entries(WIN[win].tabs).map(([id, n]) => `<button role="tab" id="t-${id}" data-a="tab" data-id="${id}" aria-selected="${id === tab}" aria-controls="panel" tabindex="${id === tab ? 0 : -1}">${n}</button>`).join('')}</div><div id="panel" role="tabpanel" aria-labelledby="t-${tab}">${win === 'people' ? mapHtml(tab) : win === 'assets' ? ASSET[tab]() : PANEL[tab]()}</div>`;
const openWin = (w, t) => { win = w; tab = t; openSheet(WIN[w].name, winHtml()); sheet.firstElementChild.classList.add('win'); sheet.firstElementChild.classList.toggle('map', w === 'people'); wires(); };
/* ── 재산 창 ── 산 뒤의 값과 지난 1년은 보여 주지만, 앞으로 오를지는 말하지 않는다 */
const big = v => SIM.won(Math.round(v)), sign = v => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%';
function chart(log) { // 해마다 1월의 재산
  if (log.length < 3) return '<p class="soft">재산의 흐름은 몇 해 지나면 그려진다.</p>';
  const W = 600, H = 150, v = log.map(x => x[1]), hi = Math.max(...v, 1), lo = Math.min(...v, 0), a0 = log[0][0], a1 = log[log.length - 1][0];
  const X = a => (a - a0) / (a1 - a0) * W, Y = n => H - (n - lo) / (hi - lo) * (H - 8) - 4;
  return `<figure class="flow"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${a0}살 ${big(v[0])}에서 ${a1}살 ${big(v[v.length - 1])}까지, 가장 많을 때 ${big(hi)}"><path class="z" d="M0 ${Y(0)}H${W}"/><path d="M${log.map(([a, n]) => X(a).toFixed(1) + ' ' + Y(n).toFixed(1)).join('L')}"/></svg><figcaption><span>${a0}살</span><span>가장 많을 때 ${big(hi)}</span><span>${a1}살</span></figcaption></figure>`;
}
const ASSET = {
  sum() {
    if (S.age < 72) return '<p>아직 돈을 모른다.</p>';
    const E = SIM.estate(S), f = S.indep && S.flow, h = S.home;
    const parts = [['예금', Math.max(0, S.money)], ...E.kinds.map(k => [k.name, k.v]), ['세놓은 부동산', E.rooms.reduce((n, r) => n + r.value, 0)], ['사는 집', h ? Math.max(0, h.value - h.loan) : 0]].map((p, i) => [...p, i]).filter(p => p[1] >= 1), all = parts.reduce((n, p) => n + p[1], 0);
    return `<p class="total"><span>모두 더하면</span><b>${big(E.total)}</b></p>${all > 0 ? `<div class="mix" aria-hidden="true">${parts.map(p => `<i class="m${p[2]}" style="flex:${p[1]}"></i>`).join('')}</div>
      <ul class="legend">${parts.map(p => `<li><i class="m${p[2]}"></i><span>${p[0]}${p[0] === '사는 집' && h.loan > 0 ? ' (대출을 뺀 값)' : ''}</span><b>${big(p[1])}</b><small>${Math.round(p[1] / all * 100)}%</small></li>`).join('')}</ul>` : ''}
      ${S.indep ? chart(E.log) : ''}
      ${f ? `<h3>지난달 통장</h3>${dl([['들어온 돈', yen(f.in)], ['나간 돈', yen(f.out)], S.debt > 1 && ['남은 학자금 대출', SIM.won(S.debt)]])}` : S.indep ? '' : '<p class="soft">살림은 부모님이 꾸린다.</p>'}
      <h3>집</h3>${dl([['사는 집', SIM.houseName(S)], h && ['지금 팔면', SIM.won(h.value)], h && ['남은 주택 대출', h.loan > 0 ? SIM.won(h.loan) : '없음'], S.emptyHouse && ['비워 둔 본가', '한 채']])}`;
  },
  trade() {
    const E = SIM.estate(S); if (!E.can) return '<p>독립해서 살림을 꾸리면 쓸 수 있다.</p>';
    const b = (k, x, t, off) => `<button data-a="trade" data-id="${k.id}" data-x="${x}" aria-label="${k.name} ${t}" ${off ? 'disabled' : ''}>${t}</button>`;
    return `<p class="total"><span>예금</span><b>${big(E.money)}</b></p><p class="soft">${E.mood}. 사고파는 데는 시간이 들지 않는다. 이익에는 세금이 20% 붙는다.</p>
      ${E.kinds.map(k => `<section class="kind"><header><div><h3>${k.name}</h3><small>${k.desc}. ${k.risk}.</small></div><b>${k.v >= 0.5 ? big(k.v) : '없음'}</b></header>
        <p class="nums">${k.v >= 0.5 && k.b > 0 ? `<span>산 뒤로 <b class="${k.v >= k.b ? 'up' : 'down'}">${sign(k.v / k.b - 1)}</b></span>` : ''}${k.year === null ? '' : `<span>지난 1년 값 ${sign(k.year)}</span>`}${k.room < 1800 ? `<span>더 넣을 수 있는 원금 ${big(k.room)}</span>` : ''}</p>
        <div class="deal"><span>사기</span>${b(k, 10, '10만', E.money < 10 || k.room < 10)}${b(k, 100, '100만', E.money < 100 || k.room < 100)}${b(k, 'half', '예금 절반', E.money < 10 || k.room < 1)}</div>
        <div class="deal"><span>팔기</span>${b(k, -10, '10만', k.v < 10)}${b(k, -100, '100만', k.v < 100)}${b(k, 'all', '전부', k.v < 0.5)}</div>
        <div class="deal"><span>매달</span><button data-a="auto" data-id="${k.id}" data-x="-1" aria-label="${k.name} 매달 넣는 돈 줄이기" ${k.auto > 0 ? '' : 'disabled'}>−</button><output>${k.auto ? k.auto + '만 엔' : '안 함'}</output><button data-a="auto" data-id="${k.id}" data-x="1" aria-label="${k.name} 매달 넣는 돈 늘리기" ${k.auto < RULES.invest.autoMax ? '' : 'disabled'}>+</button></div></section>`).join('')}
      <p class="soft">매달 넣기는 생활비 반년 치가 남아 있을 때만 나간다.</p>`;
  },
  rooms() {
    const E = SIM.estate(S); if (!E.can) return '<p>독립해서 살림을 꾸리면 쓸 수 있다.</p>';
    return `<p class="total"><span>한 달 집세에서 관리비를 빼면</span><b>${E.rooms.length ? (E.rent < 0 ? '−' : '') + yen(Math.abs(E.rent)) : '없음'}</b></p>
      <h3>세놓은 곳</h3>${E.rooms.length ? E.rooms.map(r => `<div class="room">${pic(`${r.name}. ${r.place}`, 'face')}<div><b>${r.name}</b><small>${r.place}. ${r.empty ? '<b class="down">비어 있다</b>' : `한 달 집세 ${yen(r.rent)}`}</small><small>지금 값 ${big(r.value)}, 산 값 ${big(r.price)}</small></div><button class="quiet" data-a="sellroom" data-i="${r.i}" aria-label="${r.name} 팔기">팔기</button></div>`).join('') : '<p class="soft">아직 없다.</p>'}
      <h3>나온 매물</h3><p class="soft">대출 없이 모은 돈으로만 산다. 예금이 모자라면 다른 자산을 팔아 채운다. 팔 때 5%가 든다. ${E.full ? '다섯 곳까지만 가질 수 있다.' : ''}</p>
      ${E.shop.map(r => `<div class="room">${pic(`${r.name}의 매물 사진`, 'face')}<div><b>${r.name}</b><small>${r.desc}</small><small>${big(r.price)}, 한 달 집세 ${yen(r.rent)}</small></div><button class="quiet" data-a="buyroom" data-id="${r.id}" aria-label="${r.name} 사기" ${r.ok ? '' : 'disabled'}>사기</button></div>`).join('')}`;
  }
};
let dirty = false;
function redeal(sel) { // 창의 자리를 그대로 두고 다시 그린다
  dirty = true; store(); const box = sheet.firstElementChild, y = box.scrollTop; sheet.querySelector('.body').innerHTML = winHtml(); box.scrollTop = y;
  const b = sel && sheet.querySelector(sel); (b && !b.disabled ? b : sheet.querySelector('#t-' + tab)).focus({ preventScroll: true });
}

/* ── 책상 위 ── 연인과 배우자에게서 온 편지와 선물 */
const mailName = m => `${m.who}의 ${m.k === 'g' ? '선물' : '편지'}`;
function desk() {
  const L = (S.mail || []).map((m, i) => [m, i]); if (!L.length) return '';
  const show = L.slice().sort((a, b) => (a[0].read ? 1 : 0) - (b[0].read ? 1 : 0) || b[1] - a[1]).slice(0, 3);
  return `<h3>책상 위</h3><div class="notes">${show.map(([m, i]) => `<button class="note${m.read ? '' : ' new'}" data-a="mail" data-i="${i}">${pic(m.img, '')}<span>${esc(mailName(m))}${m.read ? '' : '<b>새로 옴</b>'}</span></button>`).join('')}</div>${L.length > 3 ? `<button class="link" data-a="mailbox">모아 둔 것 ${L.length}개 보기</button>` : ''}`;
}
const letter = (m, back) => `<div class="letter">${pic(m.img, 'mid')}<div class="paper"><p>${esc(S.name)}에게</p>${m.t.split('\n').map(x => `<p>${esc(x)}</p>`).join('')}<p class="from">${esc(m.who)}</p></div><p class="soft">${ageText({ age: m.at })}, ${calendar(S, m.at)}</p>${back ? '<button class="quiet" data-a="mailbox">다른 편지 보기</button>' : ''}</div>`;
const box = () => `<ul class="mailbox">${(S.mail || []).map((m, i) => `<li><button class="row plan" data-a="mail" data-i="${i}"><span><b>${esc(mailName(m))}</b><small>${ageText({ age: m.at })}. ${esc(m.img)}</small></span><span class="mark">${m.read ? '다시 읽기' : '열어 보기'}</span></button></li>`).reverse().join('')}</ul>`;

/* ── 인물 창 ── 나를 가운데 두고 선으로 잇는다. 선이 굵을수록 가깝다 */
const KIN = ['mother', 'father', 'gran', 'sib', 'child', 'grandchild'], ORDER = ['gran', 'mother', 'father', 'sib', 'partner', 'child', 'grandchild'];
const GROUP = {
  family: { name: '가족', has: x => KIN.includes(x.role) || (x.role === 'partner' && x.wed), none: '곁에 있는 가족이 없다.' },
  love:   { name: '연인', has: x => x.role === 'crush' || x.role === 'partner', none: '지금은 마음에 둔 사람이 없다.' },
  friend: { name: '친구', has: x => x.role === 'friend', none: '아직 친구가 없다.' },
  work:   { name: '동료', has: x => x.role === 'colleague', none: '함께 일하는 사람이 없다.' }
};
const past = x => x.role === 'ex' || (!x.alive && (!x.lost || x.role === 'friend'));
function node(x, brief) {
  const off = past(x), st = off ? (x.role === 'ex' ? SIM.roleName(S, x) : x.lost ? '연락이 끊긴 친구' : SIM.roleName(S, x)) : SIM.roleName(S, x);
  const more = off ? (x.role === 'ex' ? '헤어졌다' : x.lost ? '' : `${Math.floor((x.died - x.b) / 12)}살에 떠났다`) : `${SIM.ageOf(S, x)}살, ${SIM.bondWord(x)}`;
  return `<li class="node${off ? ' off' : ''}" data-w="${off ? 1 : SIM.level(x.c)}" data-k="${off ? 'off' : x.role === 'crush' ? 'some' : ''}">${pic(x.name, 'face')}<div><b>${esc(x.name)}</b><small>${st}${x.tag && x.role === 'friend' && !off ? ', ' + x.tag : ''}</small>${more && brief !== true ? `<small>${more}</small>` : ''}${brief !== true && !off && (x.role === 'crush' || x.role === 'partner' && !x.arranged) ? `<small>${SIM.face(x, S)}</small>` : ''}${x.elite && x.role === 'friend' && x.alive ? '<small>명문 학교 동창</small>' : ''}${x.arranged && x.alive && x.role === 'partner' ? '<small>집안이 정한 결혼</small>' : ''}${x.care && x.alive ? `<small>${{ home: '집에서 돌보는 중', facility: '요양 시설에 있다' }[x.care] || ''}</small>` : ''}</div></li>`;
}
function cluster(L, name) { return `<div class="cluster">${name ? `<h4>${name}</h4>` : ''}<ul>${L.map(x => node(x, !!name)).join('')}</ul></div>`; }
function mapHtml(id) {
  const all = S.people.filter(x => x.alive && x.role !== 'ex').sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.b - b.b);
  let L = '', R = '', note = '';
  if (id === 'all') {
    // 전체에서는 한 사람이 한 번만 나온다. 배우자는 가족에 둔다. 양쪽 높이가 비슷하도록 나눈다
    const G = ['family', 'love', 'friend', 'work'].map(k => [GROUP[k].name, all.filter(x => GROUP[k].has(x) && !(k === 'love' && x.wed))]).filter(([, l]) => l.length), n = [0, 0], side = ['', ''];
    for (const [name, l] of G) { const s = n[0] <= n[1] ? 0 : 1; n[s] += l.length + 0.6; side[s] += cluster(l, name); } [L, R] = side;
    if (!G.length) note = '곁에 아무도 없다.';
  } else {
    const l = id === 'gone' ? S.people.filter(past) : all.filter(GROUP[id].has), h = Math.ceil(l.length / 2);
    if (l.length) { L = cluster(l.slice(0, h)); if (l.length > h) R = cluster(l.slice(h)); } else note = id === 'gone' ? '떠나보낸 사람이 아직 없다.' : GROUP[id].none;
  }
  let step = '';
  if (id === 'love') { const p = SIM.partnerOf(S), now = SIM.heartStage(S); step = `<ol class="steps">${['눈길', '썸', '연인', '깊은 연인', '부부'].map((t, i) => `<li${i === now ? ' class="on" aria-current="step"' : ''}>${t}</li>`).join('')}</ol>`; }
  return `${step}<div class="mind${id === 'all' ? ' whole' : ''}"><svg aria-hidden="true"></svg><div class="wing l">${L}</div><div class="hub">${pic(`${S.name}의 얼굴. ${ageText(S)}`, 'face big')}<b>${esc(S.name)}</b></div><div class="wing r">${R}</div></div>${note ? `<p class="soft mid">${note}</p>` : '<p class="soft mid">선이 굵을수록 가깝다.' + (id === 'gone' ? ' 점선은 이어지지 않은 인연이다.' : SIM.crushOf(S) && /all|love/.test(id) ? ' 점선은 썸이다.' : '') + '</p>'}${id === 'love' ? SIM.hearts(S).map(heart).join('') : ''}`;
}
/* 연애 수첩: 어떤 사람인지, 무엇을 서운해하는지. 숫자는 없다. 함께 보낸 만큼 알게 된다 */
const heart = c => `<section class="heart"><h3>${esc(c.name)}<small>${esc(c.who)}, ${c.stage}</small></h3>${dl([c.mood && ['요즘', c.mood], c.fun && ['함께 있으면', c.fun.replace('함께 있으면 ', '')], c.good.length && ['좋아한 곳', c.good.join(', ')], c.bad.length && ['심심해한 곳', c.bad.join(', ')], c.vow && ['약속', '같은 열쇠고리를 달고 있다']])}
  ${c.want.length ? `<ul class="want">${c.want.map(w => `<li class="${w.ok ? 'ok' : ''}"><span aria-hidden="true">${w.ok ? '●' : '○'}</span>${esc(w.t)}${w.ok && w.fit ? ' <b>그런 사람이 되었다</b>' : ''}</li>`).join('')}</ul>` : ''}${c.told ? pic(c.told, 'mid') : ''}</section>`;
function wires() { // 자리가 잡힌 뒤에 선을 긋는다
  const m = sheet.querySelector('.mind'); if (!m) return;
  const svg = m.querySelector('svg'), o = m.getBoundingClientRect(), hub = m.querySelector('.hub .pic').getBoundingClientRect(), P = [];
  const line = (x1, y1, x2, y2, w, k) => { const c = (x1 + x2) / 2; P.push(`<path class="${k || ''}" d="M${x1} ${y1}C${c} ${y1} ${c} ${y2} ${x2} ${y2}" stroke-width="${w}"/>`); };
  svg.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
  m.querySelectorAll('.wing').forEach(g => { const left = g.classList.contains('l'), hx = (left ? hub.left : hub.right) - o.left, hy = hub.top + hub.height / 2 - o.top;
    g.querySelectorAll('.cluster').forEach(c => { let sx = hx, sy = hy; const h = c.querySelector('h4');
      if (h) { const r = h.getBoundingClientRect(); const f = c.querySelector('.node .pic').getBoundingClientRect(), e = (left ? r.right : r.left) - o.left; sx = (left ? Math.max(f.right, r.right) : Math.min(f.left, r.left)) - o.left + (left ? 1 : -1) * 12; sy = r.top + r.height / 2 - o.top;
        const ys = [...c.querySelectorAll('.node .pic')].map(p => { const q = p.getBoundingClientRect(); return q.top + q.height / 2 - o.top; }); line(hx, hy, sx, sy, 2); P.push(`<path d="M${e} ${sy}H${sx}V${Math.max(...ys)}" stroke-width="2"/>`); }
      c.querySelectorAll('.node').forEach(d => { const r = d.querySelector('.pic').getBoundingClientRect(), y = r.top + r.height / 2 - o.top, x = (left ? r.right : r.left) - o.left;
        if (h) P.push(`<path class="${d.dataset.k}" d="M${sx} ${y}H${x}" stroke-width="${d.dataset.w * 1.3}"/>`); else line(sx, sy, x, y, d.dataset.w * 1.3, d.dataset.k); }); }); });
  svg.innerHTML = P.join('');
}
window.addEventListener('resize', () => { if (!sheet.hidden) wires(); });
function top(right) {
  return `<header class="top"><h1 class="age">${ageText(S)}</h1><span class="when">${calendar(S)}, ${SIM.stageOf(S).name}</span><span class="sp"></span>${right || menu}</header>`;
}
const menu = '<button class="link" data-a="status">상태창</button><button class="link" data-a="people">인물</button><button class="link" data-a="assets">재산</button><button class="link" data-a="title">나가기</button>';
function dayBar() {
  const sl = SIM.slots(S), av = Object.fromEntries(SIM.acts(S).map(a => [a.id, a])), cells = [];
  const seg = (name, n, cls) => { if (n > 0) cells.push(`<div class="cell ${cls}${n > 1 ? '' : ' one'}" style="grid-column:span ${n};--n:${n}"><span>${esc(name)}</span></div>`); };
  sl.fixed.forEach(f => seg(f.name, f.n, 'fix'));
  SIM.plans(S).filter(p => P.includes(p.id)).forEach(p => seg(p.name, p.slots, 'use'));
  for (const id in A) seg(av[id].name, A[id], 'use');
  for (let i = sl.free - used() + Math.max(0, sl.cap - sl.free - sl.fixed.reduce((n, f) => n + f.n, 0)); i > 0; i--) seg('', 1, '');
  const left = sl.free - used();
  return `<div class="head"><span>${SIM.stageOf(S).glide ? '이 무렵의 하루' : '이번 달의 하루'}</span><span class="left" aria-live="polite">${left ? `${left}칸 남음` : '가득 찼다'}</span></div><div class="cells" style="--cap:${sl.cap}">${cells.join('')}</div>`;
}
function rows() {
  const free = SIM.slots(S).free - used(), acts = SIM.acts(S), pl = SIM.plans(S);
  const a = acts.map(x => { const n = A[x.id] || 0; return `<div class="row"><div><b>${esc(x.name)}</b><small>${esc(x.desc)}${x.cost ? `. 한 칸에 월 ${yen(x.cost / 12)}` : ''}</small></div>
    <div class="step"><button data-a="dec" data-id="${x.id}" aria-label="${esc(x.name)} 줄이기" ${n ? '' : 'disabled'}>−</button><output>${n}</output><button data-a="inc" data-id="${x.id}" aria-label="${esc(x.name)} 늘리기" ${free > 0 && n < x.max ? '' : 'disabled'}>+</button></div></div>`; }).join('');
  const p = pl.map(x => { const on = P.includes(x.id); return `<button class="row plan" data-a="planp" data-id="${x.id}" aria-pressed="${on}" ${on || x.slots <= free ? '' : 'disabled'}><span><b>${esc(x.name)}</b><small>${esc(x.desc)}</small></span><span class="mark">${on ? '하기로 함' : x.slots ? x.slots + '칸' : '칸 없이'}</span></button>`; }).join('');
  return `<div class="group"><h3>시간을 어디에 쓸까</h3>${a}</div>${p ? `<div class="group"><h3>인생의 계획</h3>${p}</div>` : ''}`;
}
function plan() {
  return `<div class="wrap">${top(menu)}<div class="two"><main>${pic(SIM.scene(S), 'wide low')}${boardHtml()}<section class="desk">${desk()}</section><div class="day" id="day">${dayBar()}</div><div id="rows">${rows()}</div></main><aside>${side()}</aside></div>
    <div class="bar"><div><span class="msg" id="msg">${msg()}</span>${SIM.stageOf(S).glide ? '<button class="go" data-a="run">자란다</button>' : '<button class="quiet" data-a="live">한 달 살기</button><button class="go" data-a="run">일이 생길 때까지</button>'}</div></div></div>`;
}
let quiet = '';
const msg = () => { if (quiet) return quiet; const n = SIM.slots(S).free - used(); return n > 0 ? `${n}칸을 비워 둔 채로도 살 수 있다.` : '무엇이 달라질지는 살아 본 뒤에 안다.'; };
function redo(focus) { quiet = ''; $('#day').innerHTML = dayBar(); $('#rows').innerHTML = rows(); $('#msg').textContent = msg(); store();
  if (focus) { const b = document.querySelector(focus); if (b) (b.disabled ? b.parentNode.querySelector('button:not(:disabled)') || b : b).focus({ preventScroll: true }); } }

/* ── 지나간 시간 ── */
function report() {
  const n = last.to - last.from;
  return `<div class="wrap">${last.dead ? `<header class="top"><h1 class="age">${ageText(S)}</h1></header>` : top()}<div class="two"><main><p class="when">${n > 1 ? `${span(n)}이 지났다` : '한 달이 지났다'}</p><div class="story">
    ${last.blocks.length ? last.blocks.map(b => b.img ? `<article class="beat">${pic(b.img, 'mid')}<p>${esc(b.text)}</p></article>` : `<article class="beat bare"><p>${esc(b.text)}</p></article>`).join('') : `<article class="beat">${pic('넘어간 달력', 'mid')}<p>특별한 일은 없었다.</p></article>`}
    ${last.feel.length ? `<p class="feel">${last.feel.join(' ')}</p>` : ''}</div></main><aside>${last.dead ? '' : side()}</aside></div>
    <div class="bar"><div><button class="go" data-a="next">${last.dead ? '눈을 감는다' : '계속'}</button></div></div></div>`;
}
function fork() {
  const f = SIM.fork(S);
  return `<main class="wrap narrow">${top()}${pic(f.img, 'wide')}<div class="prose"><h2>${esc(f.title)}</h2><p>${esc(f.text)}</p>${f.pts ? `<p class="pts" aria-label="남은 발걸음 ${f.pts}">${'●'.repeat(f.pts)}${'○'.repeat(Math.max(0, 5 - f.pts))}</p>` : ''}</div>
    <div class="${f.cards ? 'opts cards' : 'opts'}">${f.options.map(o => `<button class="opt" data-a="choose" data-id="${o.id}" ${o.off ? 'disabled' : ''}><b>${esc(o.label)}</b><span>${esc(o.desc)}</span></button>`).join('')}</div></main>`;
}
function chose() {
  return `<main class="wrap narrow">${top()}${last.rank ? `<p class="rank">${esc(last.rank)}</p>` : ''}${last.seat ? roomHtml(last.seat) : pic(last.img, 'wide')}<div class="prose"><p>${esc(last.text)}</p></div><div class="bar"><div><button class="go" data-a="next">계속</button></div></div></main>`;
}

/* ── 회고 ── 점수는 없다 */
function end() { return remember(SIM.memorial(S), S.sur + ' ' + S.name, S.birthYear); }
const years = y => y >= 1 ? y.toFixed(1) + '년' : Math.max(1, Math.round(y * 12)) + '개월';
function chronHtml(L, who) { return `<ol class="chron">${L.map(c => `<li><b>${Math.floor(c.a / 12)}살</b>${pic(c.img || '', '')}<span>${who ? `<small>${calendar(who, c.a)}</small>` : ''}${esc(c.t)}</span></li>`).join('')}</ol>`; }
function remember(M, name, from) {
  const max = Math.max(...M.ledger.map(l => l.years));
  return `<main class="wrap narrow end">${pic('영정 사진. ' + name, 'wide')}<h1 style="font-size:36px;margin-top:22px">${esc(name)}</h1><p>${from}년에 태어나 ${M.year}년에 떠났다.</p>
    <div class="prose">${M.obit.map(o => `<p>${esc(o)}</p>`).join('')}</div>
    ${M.route && M.route.length ? `<section><h2>걸어온 길</h2>${routeHtml(M.route)}</section>` : ''}
    <section><h2>깨어 있던 시간을 모으면</h2>${M.ledger.map(l => `<div class="led"><span>${esc(l.name)}</span><i style="width:${Math.max(1, l.years / max * 100)}%"></i><span>${years(l.years)}</span></div>`).join('')}</section>
    <section><h2>남은 사람들의 말</h2>${M.words.length ? M.words.map(w => `<div class="say">${pic(w.who, 'face')}<div><p>${esc(w.text)}</p><small>${esc(w.who)}, ${esc(w.role)}, ${w.age}살</small></div></div>`).join('') : '<p>말해 줄 사람이 남아 있지 않다.</p>'}
    ${M.gone.length ? `<p style="margin-top:14px;color:var(--soft)">먼저 떠난 사람들: ${esc(M.gone.join(', '))}</p>` : ''}</section>
    <section><h2>남은 것</h2><div class="things">${M.things.map(t => `<div>${pic(t[0], '')}<small>${esc(t[1])}</small></div>`).join('')}</div></section>
    <section><h2>살아온 날</h2>${chronHtml(M.chron)}</section>
    <div class="bar"><div><button class="quiet" data-a="title">첫 화면</button><button class="go" data-a="new">다시 태어나기</button></div></div></main>`;
}

/* ── 움직임 ── */
function live(max) { // 조용히 지나간 달은 화면을 바꾸지 않고 달력만 넘긴다
  const glide = SIM.stageOf(S).glide; last = SIM.run(S, A, P, max);
  const n = last.to - last.from;
  if (glide || last.dead || last.blocks.length || last.feel.length) return go('report');
  if (SIM.fork(S)) return go('fork');
  const come = last.mail && S.mail[S.mail.length - 1];
  const by = document.activeElement && document.activeElement.dataset.a, y = window.scrollY; fit();
  quiet = `${n > 1 ? span(n) + '이' : '한 달이'} 조용히 지났다.` + (come ? ` ${come.who}에게서 ${come.k === 'g' ? '선물이' : '편지가'} 왔다.` : '') + (last.changed ? ' 쓸 수 있는 시간이 달라졌다.' : '');
  view = 'plan'; store(); draw(); window.scrollTo(0, y); const b = by && document.querySelector(`.bar [data-a="${by}"]`); if (b) b.focus({ preventScroll: true });
}
function showTab() { sheet.querySelector('.body').innerHTML = winHtml(); wires(); sheet.querySelector('#t-' + tab).focus({ preventScroll: true }); sheet.firstElementChild.scrollTop = 0; }
function next() {
  if (S.dead) {
    if (!S.archived) { S.archived = 1; const M = SIM.memorial(S), L = load(PAST, []); L.unshift({ name: S.sur + ' ' + S.name, from: S.birthYear, to: M.year, age: M.age, M });
      while (L.length > 12) L.pop(); while (L.length && !save(PAST, L)) L.pop(); }
    return go('end');
  }
  if (SIM.fork(S)) return go('fork');
  quiet = ''; fit(); go('plan');
}
function openSheet(t, html) { sheet.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${t}"><div class="head"><h2>${t}</h2><button class="quiet" data-a="close">닫기</button></div><div class="body">${html}</div></div>`; back = document.activeElement; sheet.hidden = false; document.body.style.overflow = 'hidden'; sheet.querySelector('button').focus(); }
let back = null;
function closeSheet() { sheet.hidden = true; const re = dirty && view === 'plan', y = window.scrollY, from = re && back && back.dataset ? back.dataset : null; dirty = false;
  if (re) { draw(); window.scrollTo(0, y); back = from && from.a ? [...document.querySelectorAll(`[data-a="${from.a}"]`)].find(b => b.dataset.i === from.i && b.offsetParent) || document.querySelector('header [data-a="status"]') : null; } document.body.style.overflow = ''; if (back && back.isConnected) back.focus({ preventScroll: true }); back = null; }

const ACT = {
  resume() { const n = load(KEY); S = n.S; A = n.A || {}; P = n.P || []; last = n.last; go(n.view === 'title' ? 'plan' : n.view); },
  new() { const n = load(KEY); if (n && n.S && !n.S.dead && view === 'title' && draft !== 'sure') { draft = 'sure'; return openSheet('새로 태어나기', `<p>${esc(n.S.name)}의 인생은 여기서 사라진다. 새로 태어날까?</p><div class="opts"><button class="go" data-a="new">새로 태어난다</button></div>`); }
    draft = null; closeSheet(); S = SIM.newLife((Date.now() ^ Math.floor(Math.random() * 1e9)) | 0, wish === 'any' ? {} : { origin: wish }); view = 'birth'; draw(); window.scrollTo(0, 0); },
  wish(b) { wish = b.dataset.id; draw(); document.querySelector(`[data-a="wish"][data-id="${wish}"]`).focus(); },
  sex(b) { S.name = $('#nm').value.trim() || S.name; const was = S.gender; S.gender = b.dataset.g; if (was !== S.gender && TEXT[was].includes(S.name)) { const l = TEXT[S.gender]; S.name = l[Math.floor(Math.random() * l.length)]; } draw(); },
  begin() { S.name = $('#nm').value.replace(/[{}|<>]/g, '').trim() || S.name; const b = SIM.birthText(S); S.chron.push({ a: 0, img: b.img, t: b.lines[0] }); fit(); go('plan'); },
  title() { if (view !== 'birth' && S && !S.dead) store(); S = view === 'birth' ? null : S; view = 'title'; draft = null; closeSheet(); draw(); window.scrollTo(0, 0); },
  inc(b) { const id = b.dataset.id; A[id] = (A[id] || 0) + 1; redo(`[data-a="inc"][data-id="${id}"]`); },
  dec(b) { const id = b.dataset.id; if (!--A[id]) delete A[id]; redo(`[data-a="dec"][data-id="${id}"]`); },
  planp(b) { const id = b.dataset.id; P = P.includes(id) ? P.filter(x => x !== id) : P.concat(id); if (id === 'baby') S.flags.wantBaby = P.includes('baby') ? 1 : 0; redo(`[data-a="planp"][data-id="${id}"]`); },
  live() { live(1); }, run() { live(RULES.runMax); },
  next, choose(b) { last = SIM.choose(S, b.dataset.id); if (!last.text) return next(); go('chose'); },
  status() { openWin('status', 'me'); }, people() { openWin('people', 'all'); }, assets() { openWin('assets', 'sum'); },
  trade(b) { const id = b.dataset.id, x = b.dataset.x, k = SIM.estate(S).kinds.find(q => q.id === id); SIM.trade(S, id, x === 'half' ? S.money / 2 : x === 'all' ? -k.v : +x); redeal(`[data-a="trade"][data-id="${id}"][data-x="${x}"]`); },
  auto(b) { const id = b.dataset.id; SIM.setAuto(S, id, (S.auto[id] || 0) + +b.dataset.x); redeal(`[data-a="auto"][data-id="${id}"][data-x="${b.dataset.x}"]`); },
  buyroom(b) { SIM.buyRoom(S, b.dataset.id); redeal(`[data-a="buyroom"][data-id="${b.dataset.id}"]`); }, sellroom(b) { SIM.sellRoom(S, +b.dataset.i); redeal(); },
  mail(b) { const m = S.mail[+b.dataset.i], many = S.mail.length > 1; if (!m.read) { m.read = 1; dirty = true; store(); } openSheet(mailName(m), letter(m, many)); }, mailbox() { openSheet('편지와 선물', box()); }, tab(b) { tab = b.dataset.id; showTab(); }, close() { draft = null; closeSheet(); },
  past(b) { const p = load(PAST, [])[+b.dataset.i]; document.body.dataset.stage = 'end'; app.innerHTML = remember(p.M, p.name, p.from); view = 'title'; draft = 'sure'; window.scrollTo(0, 0); }
};
document.addEventListener('click', e => { if (e.target === sheet) return ACT.close(); const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACT[b.dataset.a](b); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) ACT.close();
  if (/^Arrow(Left|Right)$/.test(e.key) && e.target.getAttribute && e.target.getAttribute('role') === 'tab') { const L = Object.keys(WIN[win].tabs); tab = L[(L.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : L.length - 1)) % L.length]; showTab(); }
  if (e.key === 'Tab' && !sheet.hidden) { const f = [...sheet.querySelectorAll('button:not([tabindex="-1"])')]; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } } });
view = 'title'; draw();
})();
