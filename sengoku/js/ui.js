'use strict';
/* 전국 가문기 — 화면(패널·지도 보기·사건 창) */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const UI = {tab: 'person', ch: null, mode: 'fac', region: null, logF: 'all', dirty: true, newLog: false, bribe: 0};
const pct = v => Math.round(v * 100) + '%';
const n1 = v => (Math.round(v * 10) / 10).toLocaleString();

const TABS = [['person', '인물'], ['fam', '가문'], ['estate', '영지'], ['war', '군사'], ['rule', '다스림'], ['munjung', '일족'], ['court', '천하'], ['social', '교유'], ['exam', '등용'], ['clans', '여러 가문'], ['log', '연대기']];
const MODES = [['fac', '다이묘 세력'], ['do8', '오기칠도'], ['land', '영지'], ['war', '전란·흉년'], ['price', '땅값']];
const DO_COL = {ki: [156, 126, 82], tk: [118, 138, 92], ts: [104, 122, 108], hk: [96, 118, 132], si: [126, 108, 132], sy: [140, 112, 74], nk: [112, 132, 120], sk: [146, 100, 88]};
const rgb = a => `rgb(${a[0]},${a[1]},${a[2]})`;
function mix(a, b, k) { k = clamp(k, 0, 1); return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k)); }
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

/* ── 관계 ── 가주 기준 */
function relation(S, c) {
  const H0 = head(S); if (!H0) return '';
  if (c.id === H0.id) return '가주';
  if (c.id === H0.sp) return '안주인';
  if (c.cheop) return c.cheop === H0.id ? '측실' : '측실(일가)';
  if (c.seoeol && (c.fa === H0.id)) return c.sex === 'm' ? '서자' : '서녀';
  if (c.id === H0.mo) return '어머니'; if (c.id === H0.fa) return '아버지';
  if (c.fa === H0.id || c.mo === H0.id) return c.sex === 'm' ? '아들' : '딸';
  const p = S.chars[c.fa]; if (p && (p.fa === H0.id)) return c.sex === 'm' ? '손자' : '손녀';
  if (c.sp && S.chars[c.sp] && (S.chars[c.sp].fa === H0.id)) return '며느리';
  if (c.sp && S.chars[c.sp] && p == null && S.chars[S.chars[c.sp].fa] && S.chars[S.chars[c.sp].fa].fa === H0.id) return '손부';
  if (H0.fa && c.fa === H0.fa || H0.mo && c.mo === H0.mo) return c.sex === 'm' ? '아우·형' : '누이';
  if (c.sp && S.chars[c.sp] && (S.chars[c.sp].fa === H0.fa && H0.fa || S.chars[c.sp].mo === H0.mo && H0.mo)) return '제수·형수';
  return '일가';
}
function status(S, c) {
  const o = [];
  if (c.off) o.push(offName(S, OFF[c.off]));
  if (c.ex && S.t < c.ex) o.push('근신·유배 중');
  if (c.mourn && S.t < c.mourn) o.push('상중');
  if (c.tr.includes('byeong')) o.push('병환');
  return o.join(' · ');
}
const GWN = {saeng: '아시카가 학교 수학', jin: '고잔 수학', mun: '문관 등용', mu: '무사 등용'};
const chip = (t, cls, tip) => `<span class="chip sm ${cls || ''}" ${tip ? `title="${esc(tip)}"` : ''}>${esc(t)}</span>`;
const clink = (S, c) => `<a class="click" data-a="ch" data-v="${c.id}">${esc(fullName(S, c))}</a>`;
function statBars(S, c) {
  return `<div class="stats5">${STATS.map(s => { const v = statOf(S, c, s.k); return `<div title="${esc(s.d)}"><em>${s.n}</em><span class="bar"><i style="width:${clamp(v / 22, 0, 1) * 100}%"></i></span><b>${v}</b></div>`; }).join('')}</div>`;
}

/* ── 위 막대 ── */
function renderTop() {
  const S = Game.S, H0 = head(S), y = yearOf(S.t), R = rulerAt(yearF(S));
  const fac = S.flags.ronin ? '낭인' : facN(S.fam.fac);
  $('#top').innerHTML = `<div class="t-flag" style="--co:${FACTIONS[S.fam.fac] ? FACTIONS[S.fam.fac].c : '#6b5a3a'}" title="${esc(S.fam.n)}"><b>${esc(S.fam.s)}</b></div>
    <div class="t-stats">
      <span title="가주">${ico('person')}<em>가주</em><b>${H0 ? esc(fullName(S, H0)) + ' ' + ageOf(S, H0) : '-'}</b></span>
      <span title="곳간(쌀·동전을 쌀로 센다)">${ico('rice')}<em>곳간</em><b class="${S.est.rice < 0 ? 'bad' : ''}">${fmtWealth(S, S.est.rice)}</b></span>
      <span title="재산 합계(곳간+땅+상업)">${ico('worth')}<em>재산</em><b class="gold">${fmtWealth(S, wealth(S))}</b></span>
      <span title="땅(단)">${ico('estate')}<em>땅</em><b>${totalLand(S).toLocaleString()}</b></span>
      <span title="가문 명망">${ico('pres')}<em>명망</em><b class="violet">${Math.round(S.fam.pres)}</b></span>
      <span title="섬기는 주군(다이묘)">${ico('fac')}<em>주군</em><b>${esc(fac)}</b></span>
      <span title="농민·게닌의 민심">${ico('mood')}<em>민심</em><b class="${S.est.mood < 30 ? 'bad' : S.est.mood > 70 ? 'good' : ''}">${Math.round(S.est.mood)}</b></span>
      <span title="${esc(R.d)}">${ico('king')}<em>천하</em><b>${esc(R.n)}</b></span>
    </div>
    <div class="t-clock">
      <div class="t-date"><b>${y}</b>년 <b>${monthOf(S.t)}</b>월 <b>${S.d || 1}</b>일 <b class="t-day">${ganji(y)}</b></div>
      <div class="t-speed" role="group" aria-label="속도">
        ${[0, 1, 2, 3, 4].map(i => `<button data-a="speed" data-v="${i}" class="${Game.speed === i ? 'on' : ''}" title="${i ? ['', '하루 0.24초', '하루 0.1초', '하루 0.035초', '하루 0.006초'][i] : '멈춤'} (${i === 0 ? 'Space' : i})" aria-label="${i ? '속도 ' + i : '멈춤'}">${i ? '<i class="pip"></i>'.repeat(i) : ico('pause')}</button>`).join('')}
      </div>
    </div>
    <button class="t-menu" data-a="menu" aria-label="메뉴" title="메뉴">${ico('menu')}</button>`;
}

/* ── 지도 ── */
function regionColor(S, r) {
  const D = DG[r], z = D.z, base = DO_COL[z];
  const dim = mix(base, [40, 40, 44], 0.55);
  const m = UI.mode;
  if (m === 'do8') return {fill: rgb(mix(base, [235, 225, 200], (S.est.land[r] ? 0.35 : 0)))};
  if (m === 'land') { const n = S.est.land[r] || 0; if (!n) return {fill: rgb(mix(dim, [30, 30, 34], 0.3))}; return {fill: rgb(mix([120, 98, 50], [240, 205, 110], Math.sqrt(n / 300)))}; }
  if (m === 'fac') {
    const k = lordOfRegion(r, yearF(S)), F = FACTIONS[k];
    if (!F) return {fill: rgb(dim)};
    const c = hex(F.c);
    return {fill: rgb(k === 'misc' ? mix(c, [70, 70, 74], 0.5) : mix(c, [30, 28, 26], S.est.land[r] ? 0 : 0.12)), hatch: k === S.fam.fac && r === S.fam.seat ? 0 : 0};
  }
  if (m === 'war') {
    if (S.war && S.war.dos.includes(z)) return {fill: rgb(mix([120, 40, 36], [210, 70, 60], S.war.sev)), hatch: 1};
    if (S.famine[z]) return {fill: rgb(mix([110, 90, 40], [200, 150, 50], S.famine[z]))};
    return {fill: rgb(dim)};
  }
  if (m === 'price') return {fill: rgb(mix([50, 60, 80], [220, 190, 120], (landPrice(S, r) - 4) / 20))};
  return {fill: rgb(base)};
}
function mapMarks(S) {
  const M = [];
  M.push({r: CAPITAL, ic: 'm_palace', fix: 1, t: '교토(천황·쇼군의 도읍)', o: 0});
  M.push({r: S.fam.seat, ic: 'm_home', fix: 1, t: `본거지(${S.mil && typeof CASTLE_LV !== 'undefined' ? CASTLE_LV[S.mil.castle].n : '저택'})`, o: 1});
  if (S.mil && S.mil.camp) { const C = WAR_CAMP_ID[S.mil.camp.id], r = C && ridByName(C.p); if (r) M.push({r, ic: 'm_war', fix: 1, t: `출진 중: ${S.mil.camp.n}`, o: 8, cls: 'mk-bad'}); }
  if (S.est.sadang) M.push({r: S.fam.seat, ic: 'm_shrine', fix: 1, t: '보리사(가문의 절)', o: 2});
  if (S.est.seowon) M.push({r: S.est.seowon.r, ic: 'm_academy', fix: 1, t: '학문소', o: 3});
  Object.keys(S.est.land).forEach(r => { if (r !== S.fam.seat || UI.mode === 'land') M.push({r, ic: 'm_field', n: 1, t: '우리 영지', o: 4}); });
  S.est.reclaim.forEach(x => M.push({r: x.r, ic: 'm_field', n: 1, t: '개간 중', o: 4, cls: 'mk-q'}));
  famChars(S).forEach(c => {
    if (c.off && c.post && c.post !== CAPITAL) M.push({r: c.post, ic: 'm_office', n: 1, t: `${fullName(S, c)} — ${offName(S, OFF[c.off])}`, o: 5});
    if (c.ex && S.t < c.ex && c.post) M.push({r: c.post, ic: 'm_exile', n: 1, t: `${fullName(S, c)} 근신·유배지`, o: 6, cls: 'mk-bad'});
  });
  if (S.est.biz.length) M.push({r: S.fam.seat === CAPITAL ? CAPITAL : S.fam.seat, ic: 'm_shop', fix: 1, t: '상업', o: 7});
  if (S.war) S.war.dos.forEach(z => { const Z = MAP.zones[z]; const r = RIDS.filter(x => DG[x].z === z).sort((a, b) => Math.hypot(DG[a].lx - Z.lx, DG[a].ly - Z.ly) - Math.hypot(DG[b].lx - Z.lx, DG[b].ly - Z.ly))[0]; if (r) M.push({r, ic: 'm_war', fix: MapView.level() === 2 ? 0 : 0, t: S.war.n, o: 8, cls: 'mk-bad'}); });
  if (UI.mode === 'fac') activeFactions(yearF(S)).forEach(k => { const r = facSeat(S, k); if (r && FACTIONS[k] && k !== 'misc') M.push({r, ic: 'm_clan', n: 1, t: FACTIONS[k].n + ' 거성', o: 9}); });
  return M;
}
function regionTip(S, r) {
  const D = DG[r]; const n = S.est.land[r] || 0;
  return `<b>${esc(D.n)}</b> <span class="dim">${DO_INFO[D.z].n} · ${esc(U[D.u].n)}</span><br>영주 <b>${esc(facN(lordOfRegion(r, yearF(S))))}</b><br>땅값 ${n1(landPrice(S, r))}석/단 · 소출 ${n1(DO_INFO[D.z].yld * yieldMul(S, r))}석${n ? `<br>우리 땅 <b>${n}</b>단${S.est.pond[r] ? ' · 수리 ' + S.est.pond[r] : ''}` : ''}${S.war && S.war.dos.includes(D.z) ? `<br><span class="bad">${esc(S.war.n)}</span>` : ''}${S.famine[D.z] ? '<br><span class="warn">흉년</span>' : ''}`;
}
function paintMap() {
  const S = Game.S;
  MapView.paint(r => regionColor(S, r), UI.region, mapMarks(S), r => regionTip(S, r));
  renderLegend();
}
function renderLegend() {
  const S = Game.S, m = UI.mode;
  const sw = (c, t) => `<span><i class="sw" style="background:${c}"></i>${esc(t)}</span>`;
  let h = '';
  if (m === 'do8') h = Object.keys(DO_INFO).map(z => sw(rgb(DO_COL[z]), DO_INFO[z].n)).join('');
  else if (m === 'land') h = sw('rgb(240,205,110)', '우리 땅 많음') + sw('rgb(120,98,50)', '적음') + `<span class="dim small">지역을 눌러 땅을 사고판다</span>`;
  else if (m === 'fac') { const cnt = {}; RIDS.forEach(r => { const k = lordOfRegion(r, yearF(S)); cnt[k] = (cnt[k] || 0) + 1; }); h = Object.keys(cnt).filter(k => FACTIONS[k] && k !== 'misc').sort((a, b) => cnt[b] - cnt[a]).slice(0, 12).map(k => sw(FACTIONS[k].c, FACTIONS[k].n)).join('') + `<span class="dim small">${yearOf(S.t)}년 세력도(근사) · 흐린 곳은 군소 국인</span>`; }
  else if (m === 'war') h = sw('rgb(210,70,60)', S.war ? S.war.n : '전란') + sw('rgb(200,150,50)', '흉년');
  else if (m === 'price') h = sw('rgb(220,190,120)', '비쌈') + sw('rgb(50,60,80)', '쌈');
  $('#mapLegend').innerHTML = `<div class="legend">${h}</div>`;
}

/* ── 탭: 인물 ── */
function tabPerson() {
  const S = Game.S; let c = S.chars[UI.ch];
  if (!c || !isAlive(c)) { c = head(S); UI.ch = c.id; }
  const a = ageOf(S, c), rel = relation(S, c), st = status(S, c);
  const sp = S.chars[c.sp], fa = S.chars[c.fa], mo = S.chars[c.mo];
  const kids = c.kids.map(i => S.chars[i]).filter(Boolean);
  let h = `<div class="card hl person">${portraitImg(S, c, 'big')}<div class="person-x"><div class="row-between"><h3>${esc(fullName(S, c))} <span class="dim small">${rel} · ${a}세${c.adopted ? ' · 양자' : ''}</span></h3>${c.id === S.fam.head ? chip('가주', 'gold') : ''}</div>
    <p class="small">${c.rank ? `<b>${rankName(c.rank)}</b> ` : ''}${st ? esc(st) : '<span class="dim">직책 없음</span>'}${c.loc ? ` · <span class="dim">${esc(regionName(c.loc))}</span>` : ''}</p>
    ${statBars(S, c)}
    <div class="traits">${c.tr.map(t => TRAITS[t] ? chip(typeof trName === 'function' ? trName(c, t) : TRAITS[t].n, TRAITS[t].born ? 'gold' : TRAITS[t].temp ? 'bad' : TRAITS[t].cat === 'life' || TRAITS[t].cat === 'fame' ? 'violet' : '', TRAITS[t].d) : '').join('')}${c.gw.map(g => chip(GWN[g], 'good')).join('')}</div>
    ${typeof personSocial === 'function' ? personSocial(Game.S, c) : ''}
    ${c.edu && c.edu.lvl ? `<p class="small dim">교육: ${EDU[c.edu.k][c.edu.lvl - 1]} (${STATS.find(s => s.k === c.edu.k).n} +${c.edu.lvl * 2})</p>` : ''}
    <p class="small">${fa ? '아버지 ' + clinkAny(S, fa) + ' ' : ''}${mo ? '어머니 ' + clinkAny(S, mo) + ' ' : ''}${sp ? (c.sex === 'm' ? '부인 ' : '남편 ') + clinkAny(S, sp) + (isAlive(sp) ? '' : '(고)') : ''}</p>
    ${kids.length ? `<p class="small">자녀: ${kids.map(k => clinkAny(S, k) + (isAlive(k) ? `(${ageOf(S, k)})` : '(고)')).join(', ')}</p>` : ''}</div></div>`;
  // 교육(5~15세)
  if (a < 16 && c.edu) {
    h += `<div class="card"><h3>교육</h3><p class="small dim">16세가 되면 교육 분야와 스승 수준에 따라 교육 등급을 얻는다. 해마다 교육비가 든다.</p>
      <h4>집중 분야</h4><div class="seg">${STATS.map(s => `<button class="btn xs ${c.edu.k === s.k ? 'on' : 'ghost'}" data-a="eduK" data-v="${s.k}">${s.n}</button>`).join('')}</div>
      <h4>스승</h4><div class="seg">${TUTOR.map((T, i) => `<button class="btn xs ${(c.edu.t || 0) === i ? 'on' : 'ghost'}" data-a="eduT" data-v="${i}">${T.n}${T.c ? ` (${T.c}석/년)` : ''}</button>`).join('')}</div>
      <p class="small">쌓인 공부 ${Math.round(c.edu.xp || 0)}</p></div>`;
  }
  if (a >= 16 && a < 60) {
    h += `<div class="card"><h3>수련</h3><p class="small dim">반년마다 집중 분야 능력치가 오를 수 있다(상한 14 + 교육 보정).</p><div class="seg">${STATS.map(s => `<button class="btn xs ${c.focus === s.k ? 'on' : 'ghost'}" data-a="focus" data-v="${s.k}">${s.n}</button>`).join('')}</div></div>`;
  }
  // 관직
  if (c.sex === 'm' && a >= 16) {
    const ch = officeChoices(S, c);
    h += `<div class="card"><h3>직책</h3>`;
    if (c.off) {
      const o = OFF[c.off], g = grpOf(c); offInit(S, c);
      const term = termOf(S, c), mon = S.t - c.offT, sc = c.merit - (c.m0 || 0);
      const nextPP = monthOf(S.t) < 6 ? 6 : 12;
      h += `<p><b>${esc(offName(S, o))}</b> <span class="dim">${esc(o.dept)} · ${rankName(c.rank)} · 지행 ${o.sal}석/년(철마다 나눠 받음)</span></p>
        <p class="small">${c.post && c.post !== CAPITAL ? `임지 <b>${esc(regionName(c.post))}</b> · ` : '교토 · '}재임 ${Math.floor(mon / 12)}년 ${mon % 12}개월${term ? ` / 임기 ${term}개월` : ''} · 직무 갈래 ${esc(GRP_N[g])}</p>
        <div class="kpis"><div><em>이번 평정</em><b class="${sc >= 4 ? 'good' : sc < -1 ? 'bad' : ''}">${sc >= 4 ? '상' : sc < -1 ? '하' : '중'} <span class="small dim">${n1(sc)}</span></b></div><div><em>다음 평정</em><b>${nextPP}월</b></div><div><em>주군의 총애</em><b class="violet">${Math.round(c.fav || 0)}</b></div><div><em>지행 밖 수입</em><b>${Math.round(c.take || 0)}석</b></div></div>
        <p class="small">평정 기록: ${c.pp && c.pp.length ? c.pp.map(x => `<b class="${x === 2 ? 'good' : x === 0 ? 'bad' : ''}">${PP_N[x]}</b>`).join(' ') : '<span class="dim">아직 없음</span>'} <span class="dim">— 6·12월 평정. 반년 점수 4 이상 상(승진 심사), −1 미만 하. 하를 두 번 잇달아 받으면 파면</span></p>
        <h4>직무 방침</h4><div class="seg">${Object.entries(POLICY[g]).map(([k, P]) => `<button class="btn xs ${c.pol.s === k ? 'on' : 'ghost'}" data-a="pol" data-v="${k}" title="${esc(P.d)}">${esc(P.n)}</button>`).join('')}</div>
        <p class="small dim">${esc(POLICY[g][c.pol.s].d)}</p>
        ${g === 'su' ? `<h4>다이칸의 일 — 힘쓸 일</h4><div class="seg">${Object.entries(CHILSA).map(([k, F]) => `<button class="btn xs ${c.pol.f === k ? 'on' : 'ghost'}" data-a="chilsa" data-v="${k}" title="${esc(F.d)}">${esc(F.n.replace(/\(.*/, ''))}</button>`).join('')}</div><p class="small dim">${esc(CHILSA[c.pol.f].n)} — ${esc(CHILSA[c.pol.f].d)}. 자기 영지가 있는 곳에는 보내지 않는 것이 관례다.</p>` : ''}
        <div class="btns"><button class="btn sm" data-a="offAct" title="${esc(OFF_ACT[g].d)}">${esc(OFF_ACT[g].n)}</button><button class="btn sm ghost" data-a="petition">간언한다</button><button class="btn sm ghost" data-a="resign">물러난다</button></div>
        <p class="small dim">${esc(OFF_ACT[g].n)}: ${esc(OFF_ACT[g].d)} (1년에 한 번)</p>`;
    } else if (!officeOpen(S)) h += `<p class="small dim">${S.flags.ronin ? '주군이 없는 낭인이라 섬길 자리가 없다.' : '지금은 출사 길이 막혀 있다.'}</p>`;
    else if (!ch.length) h += `<p class="small dim">맡을 수 있는 직책이 없다 — 가중 등용(문관·무사)에 뽑히거나, 절·학교에서 수학했거나, 아버지·할아버지가 중신(종3위격 이상)이어야 한다.</p>`;
    else {
      const p0 = seekChance(S, c);
      const tg = UI.offT && ch.find(o => o.id === UI.offT) ? UI.offT : '';
      const tmOf = o => o.key || o.duty === 'censor' || o.duty === 'scholar' ? '측근 요직 — 어렵다' : o.type === 'ji' ? '지방 근무 — 쉽다' : o.top ? '가로(家老) — 매우 어렵다' : '';
      h += `<p class="small">등용 가능성 <b>${pct(p0)}</b> <span class="dim">(처세·명망·주군 세력·총애). 바라는 자리를 고르면 그 자리만 노린다.</span></p>
        <div class="seg"><button class="btn xs ${!tg ? 'on' : 'ghost'}" data-a="offT" data-v="">아무 자리나</button>${ch.slice(0, 12).map(o => `<button class="btn xs ${tg === o.id ? 'on' : 'ghost'}" data-a="offT" data-v="${o.id}" title="${esc(o.dept + ' · ' + rankName(o.r0) + (tmOf(o) ? ' · ' + tmOf(o) : ''))}">${esc(offName(S, o))}</button>`).join('')}</div>
        ${tg ? `<p class="small dim">${esc(offName(S, OFF[tg]))}: ${esc(OFF[tg].dept)} · 지행 ${OFF[tg].sal}석 · ${esc(tmOf(OFF[tg]) || '보통')}</p>` : ''}
        <div class="btns">${[0, 50, 150].map(b => `<button class="btn sm ${b ? 'ghost' : ''}" data-a="seek" data-v="${b}">${b ? `예물(${b}석)` : '등용을 청한다'}</button>`).join('')}</div>`;
    }
    h += `</div>`;
  }
  // 혼인
  if (a >= 14 && !(sp && isAlive(sp)) && c.fam === 'p') {
    const L = matchList(S, c).slice(0, 10);
    h += `<div class="card"><h3>혼처</h3><p class="small dim">이름난 가문과 혼인하면 명망과 연줄이 생긴다. 가능성은 우리 가문의 명망·품계·처세에 달렸다.</p>
      <p class="small dim">상대의 지력·체격·용모는 자식에게 이어진다(유전). 가문 관계가 좋을수록 가능성이 높다.</p>
      <table class="tbl"><tr><th>가문·상대</th><th>주군</th><th class="r">세력</th><th class="r">가능성</th><th class="r">혼수</th><th></th></tr>
      ${L.map(m => `<tr><td>${esc(m.n)}${m.cand && typeof candLine === 'function' ? `<br><span class="small dim">${esc(candLine(S, m))}</span>` : ''}</td><td class="small">${esc(facN(m.fac))}</td><td class="r">${Math.round(m.pw)}</td><td class="r">${pct(m.p)}</td><td class="r">${m.cost}석</td><td><button class="btn xs" data-a="marry" data-v="${m.id}">청혼</button></td></tr>`).join('')}</table></div>`;
  }
  return h;
}
const clinkAny = (S, c) => c.fam === 'p' && isAlive(c) ? clink(S, c) : esc(fullName(S, c));

/* ── 탭: 가문 ── */
function tabFam() {
  const S = Game.S, H0 = head(S), hr = heirOf(S);
  const list = famChars(S).sort((a, b) => a.b - b.b);
  const R = clanRank(S);
  let h = `<div class="card hl"><h3>${esc(S.fam.n)}</h3><div class="kpis">
    <div><em>대수</em><b>${S.ach.gens || 1}대</b></div><div><em>명망</em><b class="violet">${Math.round(S.fam.pres)}</b></div><div><em>식구</em><b>${list.length}</b></div><div><em>가문 순위</em><b>${R.rank}위</b></div></div>
    <p class="small">본성 <b>${esc(S.fam.bon)}</b> · 본거지 ${esc(regionName(S.fam.seat))} · 후계 ${hr ? clink(S, hr) + ` (${ageOf(S, hr)}세)` : '<span class="bad">없음(양자를 들여야 한다)</span>'}</p></div>
    <div class="card"><h3>식구</h3><table class="tbl"><tr><th>이름</th><th>관계</th><th class="r">나이</th><th>격·상태</th></tr>
    ${list.map(c => `<tr class="click ${c.id === H0.id ? 'mine' : ''}" data-a="ch" data-v="${c.id}"><td><span class="pt-name">${portraitFace(S, c)}${esc(fullName(S, c))}</span></td><td class="small">${relation(S, c)}</td><td class="r">${ageOf(S, c)}</td><td class="small">${c.rank ? rankName(c.rank) + ' ' : ''}${esc(status(S, c))}${c.gw.length ? ' ' + c.gw.map(g => GWN[g]).join('·') : ''}</td></tr>`).join('')}</table></div>`;
  const heads = (S.fam.heads || []).map(i => S.chars[i]).filter(Boolean);
  h += `<div class="card"><h3>역대 가주</h3><ol class="small">${heads.map(c => `<li>${esc(fullName(S, c))} <span class="dim">${yearOf(c.b)}~${c.dt != null ? yearOf(c.dt) : ''}</span>${c.rank ? ' · ' + rankName(c.rank) : ''}${c.gw.length ? ' · ' + c.gw.map(g => GWN[g]).join('·') : ''}</li>`).join('')}</ol></div>`;
  if (typeof seatCard === 'function') h += seatCard(S);
  if (typeof stewardCard === 'function') h += stewardCard(S);
  if (!hr) h += `<div class="card"><h3>양자</h3><p class="small">아들이 없으면 가주가 죽을 때 일족에서 양자를 들인다(명망 −5). 미리 들이면 능력을 고를 수 없지만 대를 잇는 불안이 사라진다.</p><button class="btn sm" data-a="adopt">일족에서 양자를 들인다(50석)</button></div>`;
  return h;
}

/* ── 탭: 영지 ── */
function tabEstate() {
  const S = Game.S, E = S.est, y = yearF(S), m = monthOf(S.t);
  if (!E.fm || !S.crop || !E.bld) farmInit(S);
  const lands = Object.keys(E.land).sort((a, b) => E.land[b] - E.land[a]);
  const P = {}; let estInc = 0; lands.forEach(x => { P[x] = plotYear(S, x); estInc += P[x].inc; });
  const lab = laborCost(S), T = taxCalc(S);
  const SEASON = ['', '농한기 — 거름을 낸다', '농사 준비 — 씨앗·농기구', '봄갈이·볍씨 뿌리기', '모내기·보리 익음', '보리 수확·모내기', '김매기', '장마·김매기', '태풍·김매기', '벼 익음', '가을걷이', '타작·연공 납부', '농한기'];
  let h = `<div class="card hl"><h3>영지 <span class="dim small">${m}월 · ${SEASON[m]}</span></h3><div class="kpis">
    <div><em>곳간</em><b>${fmtWealth(S, E.rice)}</b></div><div><em>땅</em><b>${totalLand(S).toLocaleString()}단</b></div>
    <div><em>게닌</em><b>${E.nobi + '명'}</b></div><div><em>민심</em><b class="${E.mood < 30 ? 'bad' : ''}">${Math.round(E.mood)}</b></div>
    <div><em>올해 예상 수입</em><b>${fmtRice(S, estInc - lab)}</b></div><div><em>올해 예상 세금</em><b class="bad">${fmtRice(S, T.total)}</b></div>
    <div><em>땅 값어치</em><b>${fmtWealth(S, landValue(S))}</b></div><div><em>지난 수확</em><b>${fmtRice(S, E.lastInc || 0)}</b></div></div>
    <h4>정률 연공 일괄</h4><div class="seg">${[0.3, 0.4, 0.5, 0.6].map(v => `<button class="btn xs ${Math.abs(E.rate - v) < 0.01 ? 'on' : 'ghost'}" data-a="rate" data-v="${v}">${pct(v)}</button>`).join('')}</div>
    <p class="small dim">경작 방식은 지역마다 고른다: 정률 연공(검견)·정액 연공(청부)·직영(게닌·품팔이꾼). 본거지에서 먼 땅은 다이칸을 두지 않으면 연공이 샌다.</p>${typeof farmAllCard === 'function' ? farmAllCard(S) : ''}</div>`;
  // 작황
  const dos = [...new Set(lands.map(doOf))];
  if (dos.length) h += `<div class="card"><h3>올해 작황</h3>${dos.map(z => { const C = S.crop[z]; return `<div class="facrow"><span>${esc(DO_INFO[z].n)}</span><span class="bar"><i style="width:${clamp(C.cond / 1.1, 0, 1) * 100}%;background:${C.cond < 0.75 ? 'var(--bad)' : C.cond < 0.9 ? 'var(--gold)' : 'var(--good)'}"></i></span><b>${pct(C.cond)}</b><span class="small dim">${m >= 3 && m <= 9 ? (C.dry > 6 ? `가뭄 ${C.dry}일` : '비 넉넉') : ''}</span></div>`; }).join('')}
    <p class="small dim">3~9월 날마다 비와 가뭄이 작황을 바꾼다. 7·8월 장마에는 큰물, 8월에는 병충해가 들 수 있다. 수리 시설은 가뭄 피해를 줄이고, 모내기는 소출이 크지만 가뭄에 약하다.</p></div>`;
  // 고른 지역
  const r = UI.region;
  if (r && DG[r]) {
    const n = E.land[r] || 0, pr = landPrice(S, r), z = DG[r].z;
    h += `<div class="card"><h3>${esc(DG[r].n)} <span class="dim small">${DO_INFO[z].n} · ${esc(U[DG[r].u].n)} · 논 ${pct(NON_SHARE[z])} · 땅 등급 ${LAND_GRADE[z]}</span></h3>
      <p class="small">영주 <b>${esc(facN(lordOfRegion(r, y)))}</b> · 땅값 <b>${n1(pr)}석</b>/단 · 우리 땅 <b>${n}</b>단 · 수리 ${POND_N[E.pond[r] || 0]} · 본거지에서 ${Math.round(distSeat(S, r) * 0.4)}km(근사)</p>
      ${typeof landCapLine === 'function' ? `<p class="small">${landCapLine(S, r)}</p>` : ''}<div class="btns">${typeof buyBtns === 'function' ? buyBtns(S, r) : [10, 50].map(k => `<button class="btn sm" data-a="buy" data-v="${k}">${k}단 사기(${fmtRice(S, k * pr * 1.05)})</button>`).join('')}
      ${n ? `<button class="btn sm ghost" data-a="sell" data-v="10">10단 팔기</button>` : ''}${n && (E.pond[r] || 0) < (y >= 1580 ? 3 : 2) ? `<button class="btn sm ghost" data-a="pond">${POND_N[(E.pond[r] || 0) + 1]} 갖추기(${120 * ((E.pond[r] || 0) + 1)}석)</button>` : ''}${r !== S.fam.seat && typeof seatMoveCost === 'function' ? `<button class="btn sm ghost" data-a="moveSeat" data-v="${r}" ${seatMoveBlock(S, r) ? `disabled title="${esc(seatMoveBlock(S, r))}"` : ''}>본거지를 이곳으로(${fmtRice(S, seatMoveCost(S, r))})</button>` : ''}</div>`;
    if (n) {
      const f = fmOf(S, r), Q = P[r];
      h += `<div class="kpis"><div><em>소출</em><b>${fmtRice(S, Q.g)}</b></div><div><em>우리 몫</em><b class="good">${fmtRice(S, Q.inc)}</b></div><div><em>농민 몫</em><b>${fmtRice(S, Q.ten)}</b></div><div><em>새는 몫</em><b class="${Q.leak > 0.1 ? 'bad' : ''}">${pct(Q.leak)}</b></div><div><em>지력</em><b>${pct(f.fert)}</b></div><div><em>지역 민심</em><b class="${f.mood < 30 ? 'bad' : ''}">${Math.round(f.mood)}</b></div></div>
        <h4>경작 방식</h4><div class="seg">${Object.entries(FARM_MODES).map(([k, M]) => `<button class="btn xs ${f.mode === k ? 'on' : 'ghost'}" data-a="fm" data-k="mode" data-v="${k}" title="${esc(M.d)}" ${M.y0 && y < M.y0 ? 'disabled' : ''}>${esc(M.n)}</button>`).join('')}</div><p class="small dim">${esc(FARM_MODES[f.mode].d)}</p>
        ${f.mode === 'byeong' ? `<h4>연공률</h4><div class="seg">${[0.3, 0.4, 0.5, 0.6].map(v => `<button class="btn xs ${Math.abs(f.rent - v) < 0.01 ? 'on' : 'ghost'}" data-a="fm" data-k="rent" data-v="${v}">${pct(v)}</button>`).join('')}</div>` : ''}
        <h4>밭 작물 <span class="dim small">(밭 ${pct(1 - NON_SHARE[z])})</span></h4><div class="seg">${Object.entries(CROPS).map(([k, C]) => { const b = cropOk(S, r, k); return `<button class="btn xs ${f.crop === k ? 'on' : 'ghost'}" data-a="fm" data-k="crop" data-v="${k}" title="${esc(C.d + (b ? ' — ' + b : '') + ` · 값 ×${n1(C.v * (S.cpx[k] || 1))}`)}" ${b ? 'disabled' : ''}>${esc(C.n)}</button>`; }).join('')}</div>
        <h4>농법·관리</h4><div class="seg">
          <button class="btn xs ${f.ian ? 'on' : 'ghost'}" data-a="fm" data-k="ian" data-v="${f.ian ? 0 : 1}" title="모내기(田植え): 논 소출 +25%, 가뭄 피해 1.3배${iboOk(S, r) ? ', 보리 그루갈이(5월 수확)' : ''}">모내기 ${f.ian ? '씀' : '안 씀'}</button>
          <button class="btn xs ${f.maeum ? 'on' : 'ghost'}" data-a="fm" data-k="maeum" data-v="${f.maeum ? 0 : 1}" title="다이칸: 먼 땅의 새는 몫을 크게 줄이지만 연공의 6%를 가져간다">다이칸 ${f.maeum ? '둠' : '없음'}</button>
          <button class="btn xs ${f.manure ? 'on' : 'ghost'}" data-a="fm" data-k="manure" data-v="${f.manure ? 0 : 1}" title="거름: 단당 해마다 0.1석, 지력이 해마다 회복">거름 ${f.manure ? '냄' : '안 냄'}</button></div>
        ${y < 1616 ? `<h4>숨긴 논밭(장부에서 뺀 땅)</h4><div class="seg">${[0, 0.1, 0.2, 0.3].map(v => `<button class="btn xs ${Math.abs((f.hide || 0) / n - v) < 0.04 ? 'on' : 'ghost'}" data-a="fm" data-k="hide" data-v="${v}">${v ? pct(v) : '없음'}</button>`).join('')}</div><p class="small dim">세금을 덜 내지만 검지(다이묘의 검지, 1582~1598 다이코 검지) 때 드러나면 밀린 세금을 세 배로 문다.</p>` : ''}`;
    }
    // 농지 시설·가축
    if (n) {
      const b = bldOf(S, r), hd = herdOf(S, r);
      h += `<h4>농지 시설 <span class="dim small">(짓기·증축 3단계, 공사는 한 번에 세 곳)</span></h4>${BLD_K.map(k => { const B = BLD[k], lv = b[k] || 0, q = E.bq.find(x => x.r === r && x.k === k), e = bldOk(S, r, k); return `<div class="bl"><div class="bl-main"><b>${esc(bldName(S, k))} ${lv ? `<span class="gold">${'■'.repeat(lv)}${'□'.repeat(3 - lv)}</span>` : '<span class="dim">없음</span>'}</b><span class="small dim" style="display:block">${esc(B.d)}${lv ? ` · 유지 ${B.up * lv}석/년` : ''}${q ? ` · <b>공사 중 ${pct(q.prog / q.days)}</b>` : ''}${k === 'gwasu' && lv && S.t - (b.gwT || 0) < B.grow ? ` · 열매까지 ${B.grow - (S.t - (b.gwT || 0))}개월` : ''}</span></div><div class="bl-btns">${lv < 3 && !q ? `<button class="btn xs" data-a="bld" data-v="${k}" ${e ? `disabled title="${esc(e)}"` : ''}>${lv ? '증축' : '짓기'} ${B.cost[lv]}석</button>` : ''}${lv && !q ? `<button class="btn xs ghost" data-a="demo" data-v="${k}" title="한 단계 헐기(돈은 돌려받지 못함)">헐기</button>` : ''}</div></div>`; }).join('')}
      <h4>가축</h4><table class="tbl small"><tr><th>가축</th><th class="r">마리</th><th class="r">한도</th><th class="r">값</th><th></th></tr>${Object.entries(LIV).map(([a, L]) => { const cap = capOf(S, r, a); return `<tr title="${esc(L.d)}"><td>${L.n}</td><td class="r">${hd[a] || 0}</td><td class="r">${cap}</td><td class="r">${n1(L.price * livPriceMul(S))}</td><td class="r">${cap ? `<button class="btn xs" data-a="livB" data-v="${a}" data-n="${a === 'chick' ? 20 : a === 'pig' ? 5 : 2}" ${(hd[a] || 0) >= cap ? 'disabled' : ''}>+${a === 'chick' ? 20 : a === 'pig' ? 5 : 2}</button>` : `<span class="dim">${esc(BLD[L.b].n)} 필요</span>`}${hd[a] ? ` <button class="btn xs ghost" data-a="livS" data-v="${a}" data-n="${a === 'chick' ? 20 : a === 'pig' ? 5 : 1}">팔기</button>` : ''}</td></tr>`; }).join('')}</table>
      <p class="small dim">소는 15단마다 한 마리면 이 지역 곡식 소출 +10%, 두엄으로 지력이 회복된다. 해마다 11월에 사료값·새끼·판매 수입을 결산한다. 우역이 돌면 소가 죽고, 전란 때는 말을 징발당한다. 육식을 꺼리는 풍습 탓에 소는 싸게 팔린다.</p>`;
    }
    // 개간
    const rk = UI.rk || 'gaegan', crew = UI.rcrew || 'norm', R = RECLAIM[rk], disc = S.flags.cheapReclaim > S.t ? 0.5 : 1;
    const okR = !R.dos || R.dos.includes(z);
    h += `<h4>개간</h4><div class="seg">${Object.entries(RECLAIM).map(([k, X]) => `<button class="btn xs ${rk === k ? 'on' : 'ghost'}" data-a="rk" data-v="${k}" title="${esc(X.d)}">${esc(X.n)}</button>`).join('')}</div>
      <div class="seg">${Object.entries(CREW).map(([k, X]) => `<button class="btn xs ${crew === k ? 'on' : 'ghost'}" data-a="rcrew" data-v="${k}">${esc(X.n)}</button>`).join('')}</div>
      <p class="small dim">${esc(R.d)} · 단당 ${n1(R.cost * CREW[crew].c * disc)}석(30%는 먼저, 나머지는 날마다) · 약 ${Math.round(R.days / CREW[crew].sp / 30)}개월 · 처음 지력 ${pct(R.f)}. 겨울과 장마에는 더디다.</p>
      <div class="btns">${(R.min ? [50, 100] : R.max ? [10, 30] : [10, 20, 50]).map(k => `<button class="btn sm ghost" data-a="reclaim2" data-v="${k}" ${okR ? '' : 'disabled'}>${k}단(${fmtRice(S, k * R.cost * CREW[crew].c * disc)})</button>`).join('')}</div></div>`;
  } else h += `<div class="card"><p class="small dim">지도에서 지역을 누르면 그곳 땅을 사고팔고, 경작 방식·작물·개간을 정할 수 있다.</p></div>`;
  const MN = {byeong: '정률', doji: '정액', jik: '직영'};
  h += `<div class="card"><h3>논밭</h3><table class="tbl"><tr><th>지역</th><th class="r">단</th><th>방식</th><th>밭작물</th><th class="r">지력</th><th class="r">민심</th><th class="r">예상</th></tr>
    ${lands.map(x => { const f = fmOf(S, x); return `<tr class="click ${x === r ? 'on' : ''}" data-a="region" data-v="${x}"><td>${esc(DG[x].n)} <span class="dim small">${DO_INFO[DG[x].z].n.slice(0, 2)}</span></td><td class="r">${E.land[x]}${f.hide ? `<span class="dim small">(숨김${f.hide})</span>` : ''}</td><td class="small">${MN[f.mode]}${f.mode === 'byeong' ? ' ' + pct(f.rent) : ''}${f.ian ? '·모내기' : ''}${f.maeum ? '·다이칸' : ''}</td><td class="small">${esc(CROPS[f.crop].n.replace(/\(.*/, ''))}</td><td class="r">${pct(f.fert)}</td><td class="r">${Math.round(f.mood)}</td><td class="r">${Math.round(P[x].inc)}</td></tr>`; }).join('')}</table>
    ${lab ? `<p class="small">직영지 일손: 게닌으로 모자라 품팔이꾼 품삯 해마다 ${fmtRice(S, lab)}</p>` : ''}
    ${E.reclaim.length ? `<h4>개간 진행</h4>${E.reclaim.map(x => { const X = RECLAIM[x.k] || RECLAIM.gaegan, pg = clamp((x.prog || 0) / (x.days || 1), 0, 1); return `<div class="facrow"><span>${esc(DG[x.r].n)} ${esc(X.n)} ${x.n}단</span><span class="bar"><i style="width:${pg * 100}%"></i></span><b>${pct(pg)}</b></div>`; }).join('')}` : ''}</div>`;
  // 농서·목축 요약
  const D = E.lastLivD;
  h += `<div class="card"><h3>농서·농법 <span class="dim small">한 번 익히면 모든 땅에</span></h3>${Object.entries(NONGBEOP).map(([k, T]) => { const on = hasTech(S, k), lock = y < T.y0; return `<div class="bl"><div class="bl-main"><b>${esc(T.n)} ${on ? '<span class="good">익힘</span>' : lock ? `<span class="dim">${T.y0}년~</span>` : ''}</b><span class="small dim" style="display:block">${esc(T.d)} · 가주 학문 ${T.hak} 이상</span></div><div class="bl-btns">${on || lock ? '' : `<button class="btn xs" data-a="tech" data-v="${k}">${T.cost}석</button>`}</div></div>`; }).join('')}
    ${D ? `<p class="small">지난해 목축·부업: 가축 ${fmtRice(S, D.liv)} · 명주·과일·소금 ${fmtRice(S, D.side)} · 사료 −${fmtRice(S, D.feed)} · 시설 유지 −${fmtRice(S, D.up)} = <b>${fmtRice(S, E.lastLiv)}</b></p>` : ''}
    ${E.bq.length ? `<h4>공사 중</h4>${E.bq.map(q => `<div class="facrow"><span>${esc(DG[q.r].n)} ${esc(bldName(S, q.k))} ${q.lv}단계</span><span class="bar"><i style="width:${clamp(q.prog / q.days, 0, 1) * 100}%"></i></span><b>${pct(clamp(q.prog / q.days, 0, 1))}</b></div>`).join('')}` : ''}</div>`;
  // 조세
  const eraTx = y < 1550 ? '장원·슈고 단전 체제(근사)' : y < 1582 ? '센고쿠 다이묘의 관고제(貫高制) 연공' : '검지 이후 석고제(石高制) — 이공일민(二公一民)의 근사';
  const row = (n, v, d) => v > 0.05 ? `<tr><td>${n}</td><td class="r">${fmtRice(S, v)}</td><td class="small dim">${d}</td></tr>` : '';
  h += `<div class="card"><h3>조세 <span class="dim small">12월에 낸다</span></h3><p class="small">석고 <b>${n1(T.gyeol)}석</b>${T.hidden ? ` · 숨긴 땅 ${T.hidden}단` : ''} · 제도: ${eraTx}${S.war ? ' · <span class="bad">전시 군역 ×1.5</span>' : ''}</p>
    <table class="tbl small"><tr><th>세목</th><th class="r">올해 예상</th><th></th></tr>
    ${row('단전(段銭)', T.jeonse, '단마다 매기는 임시세 — 검지 뒤 줄어든다')}${row('군역', T.etc, '석고에 따라 병사·말·무구를 댄다(쌀 환산)')}${row('부역(普請役)', T.gongnap, '성 쌓기·길 닦기 — 1576~1615 큰 공사가 잇따름')}${row('무네베쓰센(棟別銭)', T.gunpo, '집집마다 매기는 세')}
    <tr><td><b>합계</b></td><td class="r"><b>${fmtRice(S, T.total)}</b></td><td></td></tr></table>
    ${true ? `<h4>스이코(出挙)</h4><p class="small dim">봄(2~5월)에 절·영주의 곳간에서 볍씨를 꾸고 가을(10월 그믐)에 1할 이자를 붙여 갚는다. 지금 빚 ${fmtRice(S, E.hwan || 0)}.</p><div class="btns">${[50, 100].map(v => `<button class="btn sm ghost" data-a="hwan" data-v="${v}" ${m < 2 || m > 5 ? 'disabled' : ''}>${v}석 꾸기</button>`).join('')}</div>` : ''}</div>`;
  // 상업·근대 사업
  const av = Object.keys(BIZ).filter(k => !BIZ[k].hidden && bizAvail(S, k) && true);
  if (av.length || E.biz.length) {
    h += `<div class="card"><h3>상업</h3><p class="small dim">해마다 수익률이 오르내린다. 수익의 일부는 다시 쌓인다.</p>
      <table class="tbl"><tr><th>상업</th><th class="r">지분</th><th></th></tr>${E.biz.map(b => `<tr><td>${esc(BIZ[b.k].n)}</td><td class="r">${fmtWealth(S, b.amt)}</td><td>${BIZ[b.k].hidden ? '' : `<button class="btn xs ghost" data-a="divest" data-v="${b.k}">회수</button>`}</td></tr>`).join('')}</table>
      ${av.map(k => `<div class="bl"><div class="bl-main"><b>${esc(BIZ[k].n)}</b><span class="small dim">${esc(BIZ[k].d)} · 기대 수익 ${pct(BIZ[k].r)}/년</span></div><div class="bl-btns"><button class="btn xs" data-a="invest" data-v="${k}" data-m="100">100석</button><button class="btn xs" data-a="invest" data-v="${k}" data-m="500">500석</button></div></div>`).join('')}</div>`;
  }
  const L = E.ledger.slice(-10).reverse();
  if (L.length) h += `<div class="card"><h3>장부</h3>${sparkSVG(S.hist.map(x => x.w))}<table class="tbl small"><tr><th>해</th><th class="r">수확</th><th class="r">녹봉</th><th class="r">사업</th><th class="r">살림</th><th class="r">세금</th><th class="r">관리</th><th class="r">교육</th><th class="r">목축</th><th class="r">군사</th><th class="r">다스림</th></tr>
    ${L.map(l => `<tr><td>${l.y}</td><td class="r">${Math.round(l.inc)}</td><td class="r">${Math.round(l.sal)}</td><td class="r">${Math.round(l.bz)}</td><td class="r">−${Math.round(l.upkeep)}</td><td class="r">−${Math.round(l.tax)}</td><td class="r">−${Math.round(l.mg || 0)}</td><td class="r">−${Math.round(l.edu)}</td><td class="r">${Math.round(l.liv || 0)}</td><td class="r">−${Math.round(l.mil || 0)}</td><td class="r">${Math.round(l.rule || 0)}</td></tr>`).join('')}</table><p class="small dim">단위: 석</p></div>`;
  return h;
}
function sparkSVG(arr) {
  const a = arr.slice(-80); if (a.length < 2) return '';
  const mx = Math.max(...a, 1), mn = Math.min(...a, 0);
  const pts = a.map((v, i) => `${(i / (a.length - 1) * 300).toFixed(1)},${(56 - (v - mn) / (mx - mn || 1) * 50).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 300 60" preserveAspectRatio="none" aria-label="재산 추이"><polyline points="${pts}" fill="none" stroke="var(--gold)" stroke-width="1.6"/></svg>`;
}

/* ── 탭: 문중 ── */
function tabMunjung() {
  const S = Game.S, E = S.est;
  const sw = seowonBlock(S);
  return `<div class="card hl"><h3>일족</h3><div class="kpis"><div><em>명망</em><b class="violet">${Math.round(S.fam.pres)}</b></div><div><em>보리사</em><b>${E.sadang ? '있음' : '없음'}</b></div><div><em>학문소</em><b>${E.seowon ? esc(regionName(E.seowon.r)) : '없음'}</b></div><div><em>계보</em><b>${E.jokbo > 0 ? yearOf(E.jokbo) + '년' : '없음'}</b></div></div>
    <p class="small dim">명망은 혼인·천거·가문 순위에 쓰인다. 높을수록 지키기 어려워 해마다 조금씩 줄어든다.</p></div>
    <div class="card"><h3>조상 공양</h3><div class="seg">${[['검소하게', 0, 4], ['예법대로', 1, 12], ['성대하게', 2, 30]].map(([n, v, c]) => `<button class="btn xs ${E.jesa === v ? 'on' : 'ghost'}" data-a="jesa" data-v="${v}">${n}(${c}석/년)</button>`).join('')}</div><p class="small dim">기일·오봉의 조상 공양은 소료(본가)의 첫째 의무다. 성대할수록 명망이 오른다.</p></div>
    <div class="card"><h3>일족 사업</h3>
      <div class="bl"><div class="bl-main"><b>보리사 건립</b><span class="small dim">150석 · 명망 +5, 해마다 +0.3</span></div><div class="bl-btns"><button class="btn xs" data-a="sadang" ${E.sadang ? 'disabled' : ''}>짓는다</button></div></div>
      <div class="bl"><div class="bl-main"><b>계보 편찬</b><span class="small dim">200석 · 명망 +8 · 30년에 한 번</span></div><div class="bl-btns"><button class="btn xs" data-a="jokbo">엮는다</button></div></div>
      <div class="bl"><div class="bl-main"><b>학문소(서고·강당) 건립</b><span class="small dim">600석 · 명망 +10, 해마다 +1 · ${esc(sw || '세울 수 있다')}</span></div><div class="bl-btns"><button class="btn xs" data-a="seowon" ${sw ? 'disabled' : ''}>세운다</button></div></div>
      <div class="bl"><div class="bl-main"><b>구휼(시행)</b><span class="small dim">곳간을 열어 굶주린 이웃을 돕는다. 흉년·전란 때 효과 1.5배</span></div><div class="bl-btns">${[50, 200, 500].map(v => `<button class="btn xs" data-a="relief" data-v="${v}">${v}석</button>`).join('')}</div></div>
    </div>`;
}

/* ── 탭: 천하 ── */
function tabCourt() {
  const S = Game.S, y = yearF(S), R = rulerAt(y);
  const act = activeFactions(y);
  let h = `<div class="card hl"><h3>${esc(R.n)} <span class="dim small">${R.y0}~${R.y1}</span></h3><p class="small">${esc(R.d)}</p><p class="small">정치 성향: <b>${esc(R.t)}</b></p></div>`;
  if (act.length) {
    h += `<div class="card"><h3>다이묘 세력</h3>${act.map(k => { const F = FACTIONS[k], sh = facShare(S, k); return `<div class="facrow"><span><i class="sw" style="background:${F.c}"></i>${esc(F.n)}${k === S.fam.fac ? ' <b class="gold">(우리)</b>' : ''}</span><span class="bar"><i style="width:${sh * 100}%;background:${F.c}"></i></span><b>${pct(sh)}</b>${k !== S.fam.fac ? `<button class="btn xs ghost" data-a="facSwitch" data-v="${k}" title="명망 10을 잃는다">옮긴다</button>` : ''}</div>`; }).join('')}
      <p class="small dim">큰 다이묘를 섬길수록 출사 길이 넓고, 멸망한 가문의 가신은 낭인이 된다. 주군을 바꾸면 명망 −10. 세력 비율은 영지 수 기준 근사.</p></div>`;
  }
  const offs = famChars(S).filter(c => c.off);
  h += `<div class="card"><h3>우리 집안 가신</h3>${offs.length ? `<table class="tbl"><tr><th>이름</th><th>직책</th><th>격</th><th>평정</th><th class="r">총애</th></tr>${offs.map(c => `<tr class="click" data-a="ch" data-v="${c.id}"><td>${esc(fullName(S, c))}</td><td>${esc(offName(S, OFF[c.off]))}</td><td class="small">${rankName(c.rank)}</td><td class="small">${(c.pp || []).slice(-4).map(x => PP_N[x]).join(' ') || '-'}</td><td class="r">${Math.round(c.fav || 0)}</td></tr>`).join('')}</table>` : '<p class="small dim">출사한 사람이 없다.</p>'}</div>`;
  h += `<div class="card"><h3>직책표</h3><table class="tbl small"><tr><th>직책</th><th>격</th><th>소속</th><th class="r">지행</th></tr>${OFFICES.filter(o => !o.from || y >= o.from).map(o => `<tr><td>${esc(offName(S, o))}</td><td>${rankName(o.r0)}${o.r1 !== o.r0 ? '~' + rankName(o.r1) : ''}</td><td>${esc(o.dept)}</td><td class="r">${o.sal}</td></tr>`).join('')}</table></div>`;
  return h;
}

/* ── 탭: 등용 ── */
function tabExam() {
  const S = Game.S, y = yearF(S);
  const ex = S.sched.exam;
  const men = famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 12);
  const KN = {so: '수학', mun: '문관', mu: '무사'};
  return `<div class="card hl"><h3>가중 등용</h3><p class="small">다음 등용: <b>${ex ? dateStr(ex.t) : '-'}</b> · 홀수 해 봄마다 주군 앞에서 재주를 보인다.</p>
    <p class="small dim">전국 일본에는 과거가 없다. 젊은이는 절·아시카가 학교·고잔(五山)에서 수학하고, 장성한 이는 문(서기·계산·법도)이나 무(궁마·창·병법)로 주군의 눈에 들어 직책을 얻는다. 학문은 스승과 수련으로 키운다.</p></div>
    <div class="card"><h3>응시 후보</h3><table class="tbl"><tr><th>이름</th><th class="r">나이</th><th class="r">학문</th><th class="r">무예</th><th>가능성</th></tr>
    ${men.map(c => `<tr class="click" data-a="ch" data-v="${c.id}"><td>${esc(fullName(S, c))}</td><td class="r">${ageOf(S, c)}</td><td class="r">${statOf(S, c, 'hak')}</td><td class="r">${statOf(S, c, 'mu')}</td><td class="small">${['so', 'mun', 'mu'].filter(k => examEligible(S, c, k)).map(k => `${KN[k]} ${pct(examChance(S, c, k))}`).join(' · ') || (c.gw.length ? c.gw.map(g => GWN[g]).join('·') : ageOf(S, c) < 15 ? '아직 어림' : '-')}</td></tr>`).join('')}</table></div>
    <div class="card"><h3>등용 기록</h3><ul class="log">${S.log.filter(l => l.k === 'off' && /등용|수학/.test(l.m)).slice(-30).reverse().map(l => `<li><span class="dim small">${yearOf(l.t)}</span> ${esc(l.m)}</li>`).join('') || '<li class="dim">아직 없다</li>'}</ul></div>`;
}

/* ── 탭: 여러 가문 ── */
function tabClans() {
  const S = Game.S, R = clanRank(S), y = yearF(S);
  return `<div class="card hl"><h3>가문 순위</h3><p class="small dim">실존 무가·공가의 성씨지만 게임 속 세력과 행보는 근사·창작이다. 우리 가문의 점수는 명망 + 재산/800.</p>
    <table class="tbl"><tr><th>#</th><th>가문</th><th>주군</th><th class="r">세력</th><th class="r">혼맥</th></tr>
    ${R.list.map((x, i) => { const C = CLANS.find(c => c.id === x.id); const f = C ? clanFacAt(C, y) : S.fam.fac; return `<tr class="${x.id === 'p' ? 'mine' : ''}"><td>${i + 1}</td><td>${esc(x.n)}${C && C.note ? ` <span class="dim small">${esc(C.note)}</span>` : ''}</td><td class="small">${esc(facN(f))}</td><td class="r">${Math.round(x.v)}</td><td class="r">${x.id === 'p' ? '' : S.fam.rel[x.id] ? Math.round(S.fam.rel[x.id]) : ''}</td></tr>`; }).join('')}</table></div>`;
}

/* ── 탭: 연대기 ── */
function tabLog() {
  const S = Game.S; UI.newLog = false;
  const F = [['all', '전체'], ['hist', '역사'], ['fam', '집안'], ['off', '출사'], ['est', '살림'], ['war', '군사'], ['clan', '일족'], ['warn', '경고']];
  const list = S.log.filter(l => UI.logF === 'all' || l.k === UI.logF || (UI.logF === 'hist' && l.k === 'fac')).slice(-400).reverse();
  return `<div class="card"><div class="seg">${F.map(([k, n]) => `<button class="btn xs ${UI.logF === k ? 'on' : 'ghost'}" data-a="logF" data-v="${k}">${n}</button>`).join('')}</div>
    <ul class="log">${list.map(l => `<li class="lg-${l.k}"><span class="dim small">${yearOf(l.t)}.${String(monthOf(l.t)).padStart(2, '0')}</span> ${esc(l.m)}</li>`).join('')}</ul></div>`;
}

/* ── 그리기 ── */
function renderTabs() {
  $('#tabs').innerHTML = TABS.map(([k, n]) => `<button data-a="tab" data-v="${k}" class="${UI.tab === k ? 'on' : ''}" role="tab" aria-selected="${UI.tab === k}" title="${n}">${ico(k === 'log' ? 'log' : k)}<span>${n}</span>${k === 'log' && UI.newLog ? '<i class="nb"></i>' : ''}</button>`).join('');
  $('#modes').innerHTML = `<span class="lens-t">지도</span>` + MODES.map(([k, n]) => `<button data-a="mode" data-v="${k}" class="${UI.mode === k ? 'on' : ''}" title="${n}" aria-label="${n}">${ico(k === 'land' ? 'estate' : k)}<span>${n}</span></button>`).join('');
}
function renderPanel() {
  const sd = $('#side');
  $('#game').classList.toggle('noside', !UI.tab);
  if (!UI.tab) { if (!sd.hidden) { sd.hidden = true; setTimeout(() => window.dispatchEvent(new Event('resize')), 0); } return; }
  if (sd.hidden) { sd.hidden = false; setTimeout(() => window.dispatchEvent(new Event('resize')), 0); }
  const tn = TABS.find(x => x[0] === UI.tab);
  $('#sideTitle').innerHTML = tn ? `${ico(tn[0])}<span>${tn[1]}</span>` : '';
  const fn = {person: tabPerson, fam: tabFam, estate: tabEstate, munjung: tabMunjung, court: tabCourt, exam: tabExam, clans: tabClans, log: tabLog, social: typeof tabSocial === 'function' ? tabSocial : tabLog, war: typeof tabWar === 'function' ? tabWar : tabLog, rule: typeof tabRule === 'function' ? tabRule : tabLog}[UI.tab];
  const v = $('#panel'), st = v.scrollTop;
  v.innerHTML = fn(); v.scrollTop = st;
}
function renderTicker() {
  const S = Game.S, l = S.log[S.log.length - 1];
  $('#ticker').innerHTML = l ? `<span class="dim">${yearOf(l.t)}.${monthOf(l.t)}</span> ${esc(l.m)}` : '';
}
function renderAll() { renderTop(); renderTabs(); paintMap(); renderTicker(); renderPanel(); }

/* ── 사건 창 ── */
function renderEvent() {
  const S = Game.S, q = S.queue[0], box = $('#modal');
  if (!q) { box.innerHTML = ''; box.classList.remove('open'); return false; }
  const v = evView(S, q);
  if (!v) { S.queue.shift(); return renderEvent(); }
  box.classList.add('open');
  box.innerHTML = `<div class="dlg ev ${v.hist ? 'hist' : ''}" role="dialog" aria-modal="true" aria-labelledby="evT">
    <div class="ev-top">${v.hist ? `<span class="ev-year">${v.year}</span>` : `<span class="ev-year small">${q.k === 'duty' ? '직무' : ['camp', 'raid', 'kaieki'].includes(q.k) ? '군사' : q.k === 'rule' ? '다스림' : q.k === 'exam' ? '등용' : q.k === 'msg' ? '결과' : '집안'}</span>`}<span class="dim small">${dateStr(S.t)} · ${ganji(yearOf(S.t))}년</span></div>
    <h2 id="evT">${esc(v.title)}</h2><div class="ev-body">${portraitImg(S, eventChar(S, q), 'ev-pt')}<p class="ev-x">${esc(v.text)}</p></div>
    <div class="ev-ch">${v.choices.map((c, i) => `<button class="ch" data-a="choose" data-v="${i}" ${c.dis ? 'disabled' : ''}><b>${esc(c.t)}</b>${c.d ? `<span>${esc(c.d)}</span>` : ''}${c.dis ? `<span class="bad">${esc(c.dis)}</span>` : ''}</button>`).join('')}</div></div>`;
  return true;
}
function showModal(html) { const b = $('#modal'); b.classList.add('open'); b.innerHTML = `<div class="dlg" role="dialog" aria-modal="true">${html}</div>`; }
function closeModal() { const b = $('#modal'); b.classList.remove('open'); b.innerHTML = ''; }
function toast(m) { const t = $('#toast'), d = document.createElement('div'); d.textContent = m; t.appendChild(d); setTimeout(() => d.remove(), 2800); }
