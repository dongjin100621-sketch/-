'use strict';
/* 조선 가문기 — 화면(빅토리아풍 패널·지도 보기·사건 창) */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const UI = {tab: 'person', ch: null, mode: 'do8', region: null, logF: 'all', dirty: true, newLog: false, bribe: 0};
const pct = v => Math.round(v * 100) + '%';
const n1 = v => (Math.round(v * 10) / 10).toLocaleString();

const TABS = [['person', '인물'], ['fam', '가문'], ['estate', '사유지'], ['munjung', '문중'], ['court', '조정'], ['exam', '과거'], ['clans', '명문가'], ['log', '연대기']];
const MODES = [['do8', '8도'], ['land', '사유지'], ['fac', '가문 세력'], ['war', '전란·흉년'], ['daedong', '대동법'], ['price', '땅값']];
const DO_COL = {gg: [150, 128, 84], cc: [118, 138, 92], jl: [138, 112, 70], gs: [112, 120, 96], gw: [96, 118, 112], hh: [140, 104, 86], pa: [104, 108, 128], hg: [120, 110, 136]};
const rgb = a => `rgb(${a[0]},${a[1]},${a[2]})`;
function mix(a, b, k) { k = clamp(k, 0, 1); return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k)); }
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

/* ── 관계 ── 가주 기준 */
function relation(S, c) {
  const H0 = head(S); if (!H0) return '';
  if (c.id === H0.id) return '가주';
  if (c.id === H0.sp) return '안주인';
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
  if (c.ex && S.t < c.ex) o.push('유배 중');
  if (c.mourn && S.t < c.mourn) o.push('상중');
  if (c.tr.includes('byeong')) o.push('병환');
  if (c.mp) o.push('국회의원');
  return o.join(' · ');
}
const GWN = {saeng: '생원', jin: '진사', mun: '문과 급제', mu: '무과 급제'};
const chip = (t, cls, tip) => `<span class="chip sm ${cls || ''}" ${tip ? `title="${esc(tip)}"` : ''}>${esc(t)}</span>`;
const clink = (S, c) => `<a class="click" data-a="ch" data-v="${c.id}">${esc(fullName(S, c))}</a>`;
function statBars(S, c) {
  return `<div class="stats5">${STATS.map(s => { const v = statOf(S, c, s.k); return `<div title="${esc(s.d)}"><em>${s.n}</em><span class="bar"><i style="width:${clamp(v / 22, 0, 1) * 100}%"></i></span><b>${v}</b></div>`; }).join('')}</div>`;
}

/* ── 위 막대 ── */
function renderTop() {
  const S = Game.S, H0 = head(S), y = yearOf(S.t), R = rulerAt(yearF(S));
  const fac = yearF(S) < 1905 ? facN(S.fam.fac) : '—';
  $('#top').innerHTML = `<div class="t-flag" style="--co:${FACTIONS[S.fam.fac] && yearF(S) < 1905 ? FACTIONS[S.fam.fac].c : '#6b5a3a'}" title="${esc(S.fam.n)}"><b>${esc(S.fam.s)}</b></div>
    <div class="t-stats">
      <span title="가주">${ico('person')}<em>가주</em><b>${H0 ? esc(fullName(S, H0)) + ' ' + ageOf(S, H0) : '-'}</b></span>
      <span title="곳간(쌀·현금을 쌀로 센다)">${ico('rice')}<em>곳간</em><b class="${S.est.rice < 0 ? 'bad' : ''}">${fmtWealth(S, S.est.rice)}</b></span>
      <span title="재산 합계(곳간+땅+사업)">${ico('worth')}<em>재산</em><b class="gold">${fmtWealth(S, wealth(S))}</b></span>
      <span title="땅(마지기)">${ico('estate')}<em>땅</em><b>${totalLand(S).toLocaleString()}</b></span>
      <span title="문중 명망">${ico('pres')}<em>명망</em><b class="violet">${Math.round(S.fam.pres)}</b></span>
      <span title="당파">${ico('fac')}<em>당파</em><b>${esc(fac)}</b></span>
      <span title="소작인·노비의 민심">${ico('mood')}<em>민심</em><b class="${S.est.mood < 30 ? 'bad' : S.est.mood > 70 ? 'good' : ''}">${Math.round(S.est.mood)}</b></span>
      <span title="${esc(R.d)}">${ico('king')}<em>${y >= 1910 ? '통치' : '임금'}</em><b>${esc(R.n)}</b></span>
    </div>
    <div class="t-clock">
      <div class="t-date"><b>${y}</b>년 <b>${monthOf(S.t)}</b>월 <b class="t-day">${ganji(y)}</b></div>
      <div class="t-speed" role="group" aria-label="속도">
        ${[0, 1, 2, 3, 4].map(i => `<button data-a="speed" data-v="${i}" class="${Game.speed === i ? 'on' : ''}" title="${i ? ['', '한 달 1.6초', '한 달 0.8초', '한 달 0.35초', '한 달 0.09초'][i] : '멈춤'} (${i === 0 ? 'Space' : i})" aria-label="${i ? '속도 ' + i : '멈춤'}">${i ? '<i class="pip"></i>'.repeat(i) : ico('pause')}</button>`).join('')}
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
  if (m === 'land') { const n = S.est.land[r] || 0; if (!n) return {fill: rgb(mix(dim, [30, 30, 34], 0.3)), hatch: S.flags.northLost && !D.sk}; return {fill: rgb(mix([120, 98, 50], [240, 205, 110], Math.sqrt(n / 300)))}; }
  if (m === 'fac') {
    const C = CLANS.find(x => DG[ridByName(x.seat)] && ridByName(x.seat) === r);
    if (r === S.fam.seat) { const f = FACTIONS[S.fam.fac]; return {fill: f ? f.c : '#c8a253'}; }
    if (C) { const f = FACTIONS[clanFacAt(C, yearF(S))]; return {fill: f ? f.c : '#888'}; }
    return {fill: rgb(dim)};
  }
  if (m === 'war') {
    if (S.war && S.war.dos.includes(z)) return {fill: rgb(mix([120, 40, 36], [210, 70, 60], S.war.sev)), hatch: 1};
    if (S.famine[z]) return {fill: rgb(mix([110, 90, 40], [200, 150, 50], S.famine[z]))};
    return {fill: rgb(dim)};
  }
  if (m === 'daedong') {
    const y0 = DAEDONG[z];
    if (yearF(S) >= 1894) return {fill: rgb(dim)};
    if (yearF(S) >= y0) return {fill: rgb(mix([70, 110, 70], [120, 170, 110], (yearF(S) - y0) / 100))};
    return {fill: rgb(mix(dim, [90, 80, 60], 0.3)), hatch: y0 > 3000};
  }
  if (m === 'price') return {fill: rgb(mix([50, 60, 80], [220, 190, 120], (landPrice(S, r) - 4) / 20))};
  return {fill: rgb(base)};
}
function mapMarks(S) {
  const M = [];
  M.push({r: CAPITAL, ic: 'm_palace', fix: 1, t: '도성', o: 0});
  M.push({r: S.fam.seat, ic: 'm_home', fix: 1, t: '본가(종가)', o: 1});
  if (S.est.sadang) M.push({r: S.fam.seat, ic: 'm_shrine', fix: 1, t: '사당', o: 2});
  if (S.est.seowon) M.push({r: S.est.seowon.r, ic: 'm_academy', fix: 1, t: '서원', o: 3});
  Object.keys(S.est.land).forEach(r => { if (r !== S.fam.seat || UI.mode === 'land') M.push({r, ic: 'm_field', n: 1, t: '우리 땅', o: 4}); });
  S.est.reclaim.forEach(x => M.push({r: x.r, ic: 'm_field', n: 1, t: '개간 중', o: 4, cls: 'mk-q'}));
  famChars(S).forEach(c => {
    if (c.off && c.post && c.post !== CAPITAL) M.push({r: c.post, ic: 'm_office', n: 1, t: `${fullName(S, c)} — ${offName(S, OFF[c.off])}`, o: 5});
    if (c.ex && S.t < c.ex && c.post) M.push({r: c.post, ic: 'm_exile', n: 1, t: `${fullName(S, c)} 유배지`, o: 6, cls: 'mk-bad'});
  });
  if (S.est.biz.length && yearF(S) >= 1650) M.push({r: S.fam.seat === CAPITAL ? CAPITAL : S.fam.seat, ic: 'm_shop', fix: 1, t: '상업·사업', o: 7});
  if (S.war) S.war.dos.forEach(z => { const Z = MAP.zones[z]; const r = RIDS.filter(x => DG[x].z === z).sort((a, b) => Math.hypot(DG[a].lx - Z.lx, DG[a].ly - Z.ly) - Math.hypot(DG[b].lx - Z.lx, DG[b].ly - Z.ly))[0]; if (r) M.push({r, ic: 'm_war', fix: MapView.level() === 2 ? 0 : 0, t: S.war.n, o: 8, cls: 'mk-bad'}); });
  if (UI.mode === 'fac') CLANS.forEach(C => { const r = ridByName(C.seat); if (r) M.push({r, ic: 'm_clan', n: 1, t: C.n, o: 9}); });
  return M;
}
function regionTip(S, r) {
  const D = DG[r]; const n = S.est.land[r] || 0;
  return `<b>${esc(D.n)}</b> <span class="dim">${DO_INFO[D.z].n} · ${esc(U[D.u].n)}</span><br>땅값 ${n1(landPrice(S, r))}석/마지기 · 소출 ${n1(DO_INFO[D.z].yld * yieldMul(S, r))}석${n ? `<br>우리 땅 <b>${n}</b>마지기${S.est.pond[r] ? ' · 수리 ' + S.est.pond[r] : ''}` : ''}${S.war && S.war.dos.includes(D.z) ? `<br><span class="bad">${esc(S.war.n)}</span>` : ''}${S.famine[D.z] ? '<br><span class="warn">흉년</span>' : ''}${daedong(S, r) ? '<br><span class="good">대동법 시행</span>' : ''}`;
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
  else if (m === 'land') h = sw('rgb(240,205,110)', '우리 땅 많음') + sw('rgb(120,98,50)', '적음') + `<span class="dim small">군현을 눌러 땅을 사고판다</span>`;
  else if (m === 'fac') h = activeFactions(yearF(S)).map(k => sw(FACTIONS[k].c, FACTIONS[k].n)).join('') + `<span class="dim small">명문가 본관·우리 본가</span>`;
  else if (m === 'war') h = sw('rgb(210,70,60)', S.war ? S.war.n : '전란') + sw('rgb(200,150,50)', '흉년');
  else if (m === 'daedong') h = sw('rgb(120,170,110)', '대동법 시행') + sw('rgb(70,70,60)', '미시행·공납') + `<span class="dim small">경기 1608 → 강원 1623 → 충청 1651 → 전라 1658 → 경상 1677 → 황해 1708</span>`;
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
  let h = `<div class="card hl"><div class="row-between"><h3>${esc(fullName(S, c))} <span class="dim small">${rel} · ${a}세${c.adopted ? ' · 양자' : ''}</span></h3>${c.id === S.fam.head ? chip('가주', 'gold') : ''}</div>
    <p class="small">${c.rank ? `<b>${rankName(c.rank)}</b> ` : ''}${st ? esc(st) : '<span class="dim">벼슬 없음</span>'}${c.loc ? ` · <span class="dim">${esc(regionName(c.loc))}</span>` : ''}</p>
    ${statBars(S, c)}
    <div class="traits">${c.tr.map(t => TRAITS[t] ? chip(TRAITS[t].n, TRAITS[t].born ? 'gold' : TRAITS[t].temp ? 'bad' : '', TRAITS[t].d) : '').join('')}${c.gw.map(g => chip(GWN[g], 'good')).join('')}</div>
    ${c.edu && c.edu.lvl ? `<p class="small dim">교육: ${EDU[c.edu.k][c.edu.lvl - 1]} (${STATS.find(s => s.k === c.edu.k).n} +${c.edu.lvl * 2})</p>` : ''}
    <p class="small">${fa ? '아버지 ' + clinkAny(S, fa) + ' ' : ''}${mo ? '어머니 ' + clinkAny(S, mo) + ' ' : ''}${sp ? (c.sex === 'm' ? '부인 ' : '남편 ') + clinkAny(S, sp) + (isAlive(sp) ? '' : '(고)') : ''}</p>
    ${kids.length ? `<p class="small">자녀: ${kids.map(k => clinkAny(S, k) + (isAlive(k) ? `(${ageOf(S, k)})` : '(고)')).join(', ')}</p>` : ''}</div>`;
  // 교육(5~15세)
  if (a < 16 && c.edu) {
    h += `<div class="card"><h3>교육</h3><p class="small dim">16세가 되면 교육 분야와 스승 수준에 따라 교육 등급을 얻는다. 해마다 교육비가 든다.</p>
      <h4>집중 분야</h4><div class="seg">${STATS.map(s => `<button class="btn xs ${c.edu.k === s.k ? 'on' : 'ghost'}" data-a="eduK" data-v="${s.k}">${s.n}</button>`).join('')}</div>
      <h4>스승</h4><div class="seg">${TUTOR.map((T, i) => `<button class="btn xs ${(c.edu.t || 0) === i ? 'on' : 'ghost'}" data-a="eduT" data-v="${i}">${T.n}${T.c ? ` (${T.c}석/년)` : ''}</button>`).join('')}</div>
      <p class="small">쌓인 공부 ${Math.round(c.edu.xp || 0)}</p></div>`;
  }
  if (a >= 16 && a < 60) {
    h += `<div class="card"><h3>수양</h3><p class="small dim">반년마다 집중 분야 능력치가 오를 수 있다(상한 14 + 교육 보정).</p><div class="seg">${STATS.map(s => `<button class="btn xs ${c.focus === s.k ? 'on' : 'ghost'}" data-a="focus" data-v="${s.k}">${s.n}</button>`).join('')}</div></div>`;
  }
  // 관직
  if (c.sex === 'm' && a >= 16) {
    const ch = officeChoices(S, c);
    h += `<div class="card"><h3>벼슬</h3>`;
    if (c.off) {
      const o = OFF[c.off];
      h += `<p><b>${esc(offName(S, o))}</b> <span class="dim">${esc(o.dept)} · ${rankName(c.rank)} · 녹봉 ${o.sal}석/년</span></p><p class="small">재임 ${Math.floor((S.t - c.offT) / 12)}년 ${(S.t - c.offT) % 12}개월 · 고과 ${Math.round(c.merit)}(6 이상이면 해마다 승진 심사)</p>
        <div class="btns"><button class="btn sm" data-a="petition">상소를 올린다</button><button class="btn sm ghost" data-a="resign">사직한다</button></div>`;
    } else if (!officeOpen(S)) h += `<p class="small dim">${yearF(S) >= 1910 ? '나라를 잃어 조선의 관직이 없다.' : '지금은 벼슬길이 막혀 있다.'}</p>`;
    else if (!ch.length) h += `<p class="small dim">벼슬에 나갈 자격이 없다 — 과거(문과·무과)에 급제하거나, 생원·진사이거나, 아버지·할아버지가 2품 이상(음서)이어야 한다.</p>`;
    else {
      const p0 = seekChance(S, c);
      h += `<p class="small">자리를 구할 수 있는 관직: ${ch.slice(0, 6).map(o => esc(offName(S, o))).join(', ')}${ch.length > 6 ? ' 등' : ''}</p>
        <p class="small">천거 가능성 <b>${pct(p0)}</b> <span class="dim">(처세·명망·당파 세력)</span></p>
        <div class="btns">${[0, 50, 150].map(b => `<button class="btn sm ${b ? 'ghost' : ''}" data-a="seek" data-v="${b}">${b ? `청탁(${b}석)` : '천거를 구한다'}</button>`).join('')}</div>`;
    }
    h += `</div>`;
  }
  // 혼인
  if (a >= 14 && !(sp && isAlive(sp)) && c.fam === 'p') {
    const L = matchList(S, c).slice(0, 10);
    h += `<div class="card"><h3>혼처</h3><p class="small dim">명문가와 혼인하면 명망과 연줄이 생긴다. 가능성은 우리 가문의 명망·품계·처세에 달렸다.</p>
      <table class="tbl"><tr><th>가문</th><th>당파</th><th class="r">세력</th><th class="r">가능성</th><th class="r">혼수</th><th></th></tr>
      ${L.map(m => `<tr><td>${esc(m.n)}</td><td class="small">${esc(facN(m.fac))}</td><td class="r">${Math.round(m.pw)}</td><td class="r">${pct(m.p)}</td><td class="r">${m.cost}석</td><td><button class="btn xs" data-a="marry" data-v="${m.id}">청혼</button></td></tr>`).join('')}</table></div>`;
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
    <p class="small">본관 <b>${esc(S.fam.bon)}</b> · 종가 ${esc(regionName(S.fam.seat))} · 후계 ${hr ? clink(S, hr) + ` (${ageOf(S, hr)}세)` : '<span class="bad">없음(양자를 들여야 한다)</span>'}</p></div>
    <div class="card"><h3>식구</h3><table class="tbl"><tr><th>이름</th><th>관계</th><th class="r">나이</th><th>품계·상태</th></tr>
    ${list.map(c => `<tr class="click ${c.id === H0.id ? 'mine' : ''}" data-a="ch" data-v="${c.id}"><td>${esc(fullName(S, c))}</td><td class="small">${relation(S, c)}</td><td class="r">${ageOf(S, c)}</td><td class="small">${c.rank ? rankName(c.rank) + ' ' : ''}${esc(status(S, c))}${c.gw.length ? ' ' + c.gw.map(g => GWN[g]).join('·') : ''}</td></tr>`).join('')}</table></div>`;
  const heads = (S.fam.heads || []).map(i => S.chars[i]).filter(Boolean);
  h += `<div class="card"><h3>역대 가주</h3><ol class="small">${heads.map(c => `<li>${esc(fullName(S, c))} <span class="dim">${yearOf(c.b)}~${c.dt != null ? yearOf(c.dt) : ''}</span>${c.rank ? ' · ' + rankName(c.rank) : ''}${c.gw.length ? ' · ' + c.gw.map(g => GWN[g]).join('·') : ''}</li>`).join('')}</ol></div>`;
  if (!hr) h += `<div class="card"><h3>양자</h3><p class="small">아들이 없으면 가주가 죽을 때 일가에서 양자를 들인다(명망 −5). 미리 들이면 능력을 고를 수 없지만 대를 잇는 불안이 사라진다.</p><button class="btn sm" data-a="adopt">일가에서 양자를 들인다(50석)</button></div>`;
  return h;
}

/* ── 탭: 사유지 ── */
function tabEstate() {
  const S = Game.S, E = S.est;
  const lands = Object.keys(E.land).sort((a, b) => E.land[b] - E.land[a]);
  let h = `<div class="card hl"><h3>사유지</h3><div class="kpis">
    <div><em>곳간</em><b>${fmtWealth(S, E.rice)}</b></div><div><em>땅</em><b>${totalLand(S).toLocaleString()}마지기</b></div>
    <div><em>${S.flags.nobiFree ? '머슴' : '노비'}</em><b>${S.flags.nobiFree ? '-' : E.nobi + '명'}</b></div><div><em>민심</em><b class="${E.mood < 30 ? 'bad' : ''}">${Math.round(E.mood)}</b></div>
    <div><em>땅 값어치</em><b>${fmtWealth(S, landValue(S))}</b></div><div><em>지난 수확</em><b>${fmtRice(S, E.lastInc || 0)}</b></div></div>
    <h4>소작료(병작반수가 관행)</h4><div class="seg">${[0.3, 0.4, 0.5, 0.6].map(v => `<button class="btn xs ${Math.abs(E.rate - v) < 0.01 ? 'on' : 'ghost'}" data-a="rate" data-v="${v}">${pct(v)}</button>`).join('')}</div>
    <p class="small dim">소작료가 높으면 수입이 늘지만 민심이 떨어져 소작 쟁의가 일어난다. 노비는 땅 일부를 직접 짓는다(1894년 해방).</p></div>`;
  // 고른 군현
  const r = UI.region;
  if (r && DG[r]) {
    const n = E.land[r] || 0, pr = landPrice(S, r);
    h += `<div class="card"><h3>${esc(DG[r].n)} <span class="dim small">${DO_INFO[DG[r].z].n}</span></h3>
      <p class="small">땅값 <b>${n1(pr)}석</b>/마지기 · 소출 ${n1(DO_INFO[DG[r].z].yld * yieldMul(S, r))}석/마지기 · 우리 땅 <b>${n}</b>마지기${E.pond[r] ? ` · ${E.pond[r] > 1 ? '저수지' : '보'}` : ''}${daedong(S, r) ? ' · 대동법' : ''}</p>
      <div class="btns">${[10, 50].map(k => `<button class="btn sm" data-a="buy" data-v="${k}">${k}마지기 사기(${fmtRice(S, k * pr * 1.05)})</button>`).join('')}
      ${n ? `<button class="btn sm ghost" data-a="sell" data-v="10">10마지기 팔기</button>` : ''}</div>
      <div class="btns"><button class="btn sm ghost" data-a="reclaim" data-v="20">개간 20마지기(${S.flags.cheapReclaim > S.t ? 40 : 80}석·3년)</button>${n ? `<button class="btn sm ghost" data-a="pond">${E.pond[r] ? '저수지' : '보'} 쌓기(${120 * ((E.pond[r] || 0) + 1)}석)</button>` : ''}</div></div>`;
  } else h += `<div class="card"><p class="small dim">지도에서 군현을 누르면 그곳 땅을 사고팔 수 있다.</p></div>`;
  h += `<div class="card"><h3>논밭</h3><table class="tbl"><tr><th>군현</th><th class="r">마지기</th><th class="r">땅값</th><th class="r">소출</th></tr>
    ${lands.map(x => `<tr class="click ${x === r ? 'on' : ''}" data-a="region" data-v="${x}"><td>${esc(DG[x].n)} <span class="dim small">${DO_INFO[DG[x].z].n.slice(0, 2)}</span></td><td class="r">${E.land[x]}</td><td class="r">${n1(landPrice(S, x))}</td><td class="r">${n1(DO_INFO[DG[x].z].yld * yieldMul(S, x))}</td></tr>`).join('')}</table>
    ${E.reclaim.length ? `<p class="small">개간 중: ${E.reclaim.map(x => `${esc(DG[x.r].n)} ${x.n}마지기(${yearOf(x.done)}년 완료)`).join(', ')}</p>` : ''}</div>`;
  // 상업·근대 사업
  const av = Object.keys(BIZ).filter(k => !BIZ[k].hidden && bizAvail(S, k) && (k !== 'pomok' && k !== 'jeongmi' || S.flags.gaehang || yearF(S) >= 1900));
  if (av.length || E.biz.length) {
    h += `<div class="card"><h3>${yearF(S) >= 1876 ? '사업' : '상업'}</h3><p class="small dim">해마다 수익률이 오르내린다. 수익의 일부는 다시 쌓인다.</p>
      <table class="tbl"><tr><th>사업</th><th class="r">지분</th><th></th></tr>${E.biz.map(b => `<tr><td>${esc(BIZ[b.k].n)}</td><td class="r">${fmtWealth(S, b.amt)}</td><td>${BIZ[b.k].hidden ? '' : `<button class="btn xs ghost" data-a="divest" data-v="${b.k}">회수</button>`}</td></tr>`).join('')}</table>
      ${av.map(k => `<div class="bl"><div class="bl-main"><b>${esc(BIZ[k].n)}</b><span class="small dim">${esc(BIZ[k].d)} · 기대 수익 ${pct(BIZ[k].r)}/년</span></div><div class="bl-btns"><button class="btn xs" data-a="invest" data-v="${k}" data-m="100">100석</button><button class="btn xs" data-a="invest" data-v="${k}" data-m="500">500석</button></div></div>`).join('')}</div>`;
  }
  const L = E.ledger.slice(-10).reverse();
  if (L.length) h += `<div class="card"><h3>장부</h3>${sparkSVG(S.hist.map(x => x.w))}<table class="tbl small"><tr><th>해</th><th class="r">수확</th><th class="r">녹봉</th><th class="r">사업</th><th class="r">살림</th><th class="r">세금</th><th class="r">교육</th></tr>
    ${L.map(l => `<tr><td>${l.y}</td><td class="r">${Math.round(l.inc)}</td><td class="r">${Math.round(l.sal)}</td><td class="r">${Math.round(l.bz)}</td><td class="r">−${Math.round(l.upkeep)}</td><td class="r">−${Math.round(l.tax)}</td><td class="r">−${Math.round(l.edu)}</td></tr>`).join('')}</table><p class="small dim">단위: 석</p></div>`;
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
  return `<div class="card hl"><h3>문중</h3><div class="kpis"><div><em>명망</em><b class="violet">${Math.round(S.fam.pres)}</b></div><div><em>사당</em><b>${E.sadang ? '있음' : '없음'}</b></div><div><em>서원</em><b>${E.seowon ? esc(regionName(E.seowon.r)) : '없음'}</b></div><div><em>족보</em><b>${E.jokbo > 0 ? yearOf(E.jokbo) + '년' : '없음'}</b></div></div>
    <p class="small dim">명망은 혼인·천거·가문 순위에 쓰인다. 높을수록 지키기 어려워 해마다 조금씩 줄어든다.</p></div>
    <div class="card"><h3>제사</h3><div class="seg">${[['검소하게', 0, 4], ['예법대로', 1, 12], ['성대하게', 2, 30]].map(([n, v, c]) => `<button class="btn xs ${E.jesa === v ? 'on' : 'ghost'}" data-a="jesa" data-v="${v}">${n}(${c}석/년)</button>`).join('')}</div><p class="small dim">봉제사(조상 제사)는 종가의 첫째 의무다. 성대할수록 명망이 오른다.</p></div>
    <div class="card"><h3>문중 사업</h3>
      <div class="bl"><div class="bl-main"><b>사당 건립</b><span class="small dim">150석 · 명망 +5, 해마다 +0.3</span></div><div class="bl-btns"><button class="btn xs" data-a="sadang" ${E.sadang ? 'disabled' : ''}>짓는다</button></div></div>
      <div class="bl"><div class="bl-main"><b>족보 간행</b><span class="small dim">200석 · 명망 +8 · 30년에 한 번</span></div><div class="bl-btns"><button class="btn xs" data-a="jokbo">펴낸다</button></div></div>
      <div class="bl"><div class="bl-main"><b>서원 건립</b><span class="small dim">600석 · 명망 +10, 해마다 +1 · ${esc(sw || '세울 수 있다')}</span></div><div class="bl-btns"><button class="btn xs" data-a="seowon" ${sw ? 'disabled' : ''}>세운다</button></div></div>
      <div class="bl"><div class="bl-main"><b>구휼(진휼)</b><span class="small dim">곳간을 열어 굶주린 이웃을 돕는다. 흉년·전란 때 효과 1.5배</span></div><div class="bl-btns">${[50, 200, 500].map(v => `<button class="btn xs" data-a="relief" data-v="${v}">${v}석</button>`).join('')}</div></div>
    </div>`;
}

/* ── 탭: 조정 ── */
function tabCourt() {
  const S = Game.S, y = yearF(S), R = rulerAt(y);
  const act = activeFactions(y);
  let h = `<div class="card hl"><h3>${esc(R.n)} <span class="dim small">${R.y0}~${R.y1}</span></h3><p class="small">${esc(R.d)}</p><p class="small">정치 성향: <b>${esc(R.t)}</b></p></div>`;
  if (act.length && y < 1905) {
    h += `<div class="card"><h3>붕당</h3>${act.map(k => { const F = FACTIONS[k], sh = facShare(S, k); return `<div class="facrow"><span><i class="sw" style="background:${F.c}"></i>${esc(F.n)}${k === S.fam.fac ? ' <b class="gold">(우리)</b>' : ''}</span><span class="bar"><i style="width:${sh * 100}%;background:${F.c}"></i></span><b>${pct(sh)}</b>${k !== S.fam.fac ? `<button class="btn xs ghost" data-a="facSwitch" data-v="${k}" title="명망 10을 잃는다">옮긴다</button>` : ''}</div>`; }).join('')}
      <p class="small dim">집권 당파에 속하면 벼슬길이 넓고, 사화·환국 때 진 당파는 화를 입는다. 당파를 옮기면 명망 −10.</p></div>`;
  }
  const offs = famChars(S).filter(c => c.off);
  h += `<div class="card"><h3>우리 집안 관원</h3>${offs.length ? `<table class="tbl"><tr><th>이름</th><th>관직</th><th>품계</th><th class="r">고과</th></tr>${offs.map(c => `<tr class="click" data-a="ch" data-v="${c.id}"><td>${esc(fullName(S, c))}</td><td>${esc(offName(S, OFF[c.off]))}</td><td class="small">${rankName(c.rank)}</td><td class="r">${Math.round(c.merit)}</td></tr>`).join('')}</table>` : '<p class="small dim">벼슬에 나간 사람이 없다.</p>'}</div>`;
  h += `<div class="card"><h3>대동법</h3><table class="tbl small"><tr><th>도</th><th>시행</th></tr>${Object.keys(DO_INFO).map(z => `<tr><td>${DO_INFO[z].n}</td><td>${DAEDONG[z] > 3000 ? '시행 안 함(평안·함경은 별도 수취)' : DAEDONG[z] + '년' + (y >= DAEDONG[z] && y < 1894 ? ' <span class="good">시행 중</span>' : '')}</td></tr>`).join('')}</table><p class="small dim">대동법이 시행된 도의 땅에는 결세가 늘지만(1결당 쌀 12두) 집집마다 내던 공납이 사라진다.</p></div>`;
  if (y < 1910) h += `<div class="card"><h3>관직표</h3><table class="tbl small"><tr><th>관직</th><th>품계</th><th>관청</th><th class="r">녹봉</th></tr>${OFFICES.filter(o => !o.from || y >= o.from).map(o => `<tr><td>${esc(offName(S, o))}</td><td>${rankName(o.r0)}${o.r1 !== o.r0 ? '~' + rankName(o.r1) : ''}</td><td>${esc(o.dept)}</td><td class="r">${o.sal}</td></tr>`).join('')}</table></div>`;
  return h;
}

/* ── 탭: 과거 ── */
function tabExam() {
  const S = Game.S, y = yearF(S);
  if (y >= 1894) return `<div class="card"><h3>과거</h3><p>1894년 갑오개혁으로 과거제가 폐지되었다. 이제 신식 학교와 관리 임용이 그 자리를 대신한다.</p></div>`;
  const ex = S.sched.exam;
  const men = famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 12);
  const KN = {so: '소과', mun: '문과', mu: '무과'};
  return `<div class="card hl"><h3>과거</h3><p class="small">다음 식년시: <b>${ex ? dateStr(ex.t) : '-'}</b> · 별시·증광시는 수시로 열린다.</p>
    <p class="small dim">소과(생원·진사시) 합격자는 성균관에 들고 음직에 나갈 수 있다. 문과(대과)는 갑과·을과·병과로 나뉘어 바로 품계를 받는다. 무과는 무예로 본다. 학문은 서당·향교·스승과 수양으로 키운다.</p></div>
    <div class="card"><h3>응시 후보</h3><table class="tbl"><tr><th>이름</th><th class="r">나이</th><th class="r">학문</th><th class="r">무예</th><th>가능성</th></tr>
    ${men.map(c => `<tr class="click" data-a="ch" data-v="${c.id}"><td>${esc(fullName(S, c))}</td><td class="r">${ageOf(S, c)}</td><td class="r">${statOf(S, c, 'hak')}</td><td class="r">${statOf(S, c, 'mu')}</td><td class="small">${['so', 'mun', 'mu'].filter(k => examEligible(S, c, k)).map(k => `${KN[k]} ${pct(examChance(S, c, k))}`).join(' · ') || (c.gw.length ? c.gw.map(g => GWN[g]).join('·') : ageOf(S, c) < 15 ? '아직 어림' : '-')}</td></tr>`).join('')}</table></div>
    <div class="card"><h3>급제 기록</h3><ul class="log">${S.log.filter(l => l.k === 'off' && /합격/.test(l.m)).slice(-30).reverse().map(l => `<li><span class="dim small">${yearOf(l.t)}</span> ${esc(l.m)}</li>`).join('') || '<li class="dim">아직 없다</li>'}</ul></div>`;
}

/* ── 탭: 명문가 ── */
function tabClans() {
  const S = Game.S, R = clanRank(S), y = yearF(S);
  return `<div class="card hl"><h3>명문가 순위</h3><p class="small dim">실존 성씨·본관이지만 게임 속 세력과 행보는 근사·창작이다. 우리 가문의 점수는 명망 + 재산/800.</p>
    <table class="tbl"><tr><th>#</th><th>가문</th><th>당파</th><th class="r">세력</th><th class="r">혼맥</th></tr>
    ${R.list.map((x, i) => { const C = CLANS.find(c => c.id === x.id); const f = C ? clanFacAt(C, y) : S.fam.fac; return `<tr class="${x.id === 'p' ? 'mine' : ''}"><td>${i + 1}</td><td>${esc(x.n)}${C && C.note ? ` <span class="dim small">${esc(C.note)}</span>` : ''}</td><td class="small">${y < 1905 ? esc(facN(f)) : '-'}</td><td class="r">${Math.round(x.v)}</td><td class="r">${x.id === 'p' ? '' : S.fam.rel[x.id] ? Math.round(S.fam.rel[x.id]) : ''}</td></tr>`; }).join('')}</table></div>`;
}

/* ── 탭: 연대기 ── */
function tabLog() {
  const S = Game.S; UI.newLog = false;
  const F = [['all', '전체'], ['hist', '역사'], ['fam', '집안'], ['off', '벼슬'], ['est', '살림'], ['clan', '문중'], ['warn', '경고']];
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
  const fn = {person: tabPerson, fam: tabFam, estate: tabEstate, munjung: tabMunjung, court: tabCourt, exam: tabExam, clans: tabClans, log: tabLog}[UI.tab];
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
    <div class="ev-top">${v.hist ? `<span class="ev-year">${v.year}</span>` : `<span class="ev-year small">${q.k === 'duty' ? '직무' : q.k === 'exam' ? '과거' : q.k === 'msg' ? '결과' : '집안'}</span>`}<span class="dim small">${dateStr(S.t)} · ${ganji(yearOf(S.t))}년</span></div>
    <h2 id="evT">${esc(v.title)}</h2><p class="ev-x">${esc(v.text)}</p>
    <div class="ev-ch">${v.choices.map((c, i) => `<button class="ch" data-a="choose" data-v="${i}" ${c.dis ? 'disabled' : ''}><b>${esc(c.t)}</b>${c.d ? `<span>${esc(c.d)}</span>` : ''}${c.dis ? `<span class="bad">${esc(c.dis)}</span>` : ''}</button>`).join('')}</div></div>`;
  return true;
}
function showModal(html) { const b = $('#modal'); b.classList.add('open'); b.innerHTML = `<div class="dlg" role="dialog" aria-modal="true">${html}</div>`; }
function closeModal() { const b = $('#modal'); b.classList.remove('open'); b.innerHTML = ''; }
function toast(m) { const t = $('#toast'), d = document.createElement('div'); d.textContent = m; t.appendChild(d); setTimeout(() => d.remove(), 2800); }
