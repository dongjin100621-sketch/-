'use strict';
/* 산업의 세기 — 화면. 문자열로 HTML을 만들고 patch()로 바뀐 부분만 고친다(버튼을 누르는 중에도 화면이 깨지지 않게). */

const UI = (() => {
  const $ = s => document.querySelector(s);
  const f = SIM.fmt;
  const money = x => '£' + f(x);
  const pct = (x, d = 0) => (x * 100).toFixed(d) + '%';
  const sgn = (x, fn = f) => (x >= 0 ? '+' : '') + fn(x);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tip = s => ` data-tip="${esc(s)}"`;
  const bar = (x, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, x * 100)).toFixed(1)}%"></i></div>`;
  const cls = (x, good, bad) => x >= good ? 'good' : x <= bad ? 'bad' : '';

  const V = {
    tab: 'overview', logF: 'all', devOpen: false, misReg: 0, misFaith: 'state', buildRegion: null, selRegion: 0, rMetric: 'gdpPc', modal: null, selGood: null, selLaw: null, chart: 'gdp', marketCat: 'all',
    hovered: null, drawer: false, lastTab: {}
  };
  let S = null, hooks = {};

  /* ── DOM 패치 ─────────────────────────── */
  function patch(el, html) {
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
      for (const at of Array.from(x.attributes)) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
      for (const at of Array.from(y.attributes)) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
      if (x.tagName === 'TEXTAREA' || (x.tagName === 'INPUT' && x === document.activeElement)) continue;
      patchKids(x, y);
    }
    while (an.length > bn.length) a.removeChild(a.lastChild);
  }

  /* ── 상단 막대 ────────────────────────── */
  function top() {
    const st = S.stats, net = st.budget.net;
    const sp = [['⏸', 0], ['▶', 1], ['▶▶', 2], ['▶▶▶', 3], ['⏩', 4]];
    return `<div class="t1"><button class="icon mobile-only" data-a="drawer"${tip('자원·상품 시세')}>☰</button><span class="nation">${esc(S.name)}</span>
      <span class="date">${SIM.dateStr(S.week)}</span><span class="spacer mobile-only"></span><button class="icon mobile-only" data-a="settings">⚙</button></div>
      <div class="t2"><span class="speed">${sp.map(([t, v]) => `<button class="${v === 0 ? 'pause ' : ''}${S.speed === v ? 'on' : ''}" data-a="speed" data-v="${v}"${tip(v === 0 ? '일시 정지 (Space)' : `속도 ${v} (숫자 키 ${v})`)}>${t}</button>`).join('')}</span>
      <span class="stat"${tip('국고(음수면 부채). 주간 수지')}><span class="k">국고</span><span class="${S.treasury < 0 ? 'bad' : 'gold'}">${money(S.treasury)}</span> <span class="${net >= 0 ? 'good' : 'bad'}">${sgn(net, money)}/주</span></span>
      <span class="stat hide-m"${tip('연간 국내총생산')}><span class="k">GDP</span>${money(st.gdp)}</span>
      <span class="stat"${tip('안정도: 이익 집단 지지·생활 수준·실업에 따라 변함. 30 미만이면 생산 감소, 15 미만이면 폭동')}><span class="k">안정</span><span class="${cls(S.stability, 60, 30)}">${S.stability.toFixed(0)}</span></span>
      <span class="stat hide-m"${tip('정당성: 정부에 참여한 이익 집단의 영향력 합. 높을수록 법이 빨리 통과')}><span class="k">정당성</span><span class="${cls(S.legitimacy, 50, 25)}">${S.legitimacy}</span></span>
      <span class="stat"${tip('국가 순위(GDP·군사력·위신)')}><span class="k">순위</span>${S.rank}위 <span class="dim">${SIM.rankTier(S.rank)}</span></span>
      <span class="spacer hide-m"></span>
      <button class="icon hide-m" data-a="settings"${tip('저장·불러오기·새 게임')}>⚙</button></div>`;
  }

  /* ── 왼쪽 자원 목록 ───────────────────── */
  function left() {
    const st = S.stats, inf = SIM.influence(S);
    const r = (n, v, d, t, extra = '') => `<div class="rs ${extra}"${t ? tip(t) : ''}><span class="n">${n}</span><span class="v">${v}</span><span class="d">${d}</span></div>`;
    let h = `<div class="rs-h"><span>국가</span><span class="dim">${SIM.rankTier(S.rank)}</span></div><div class="rs-body">`;
    h += r('국고', `<span class="${S.treasury < 0 ? 'bad' : ''}">${money(S.treasury)}</span>`, `<span class="${st.budget.net >= 0 ? 'good' : 'bad'}">${sgn(st.budget.net)}</span>`, `주간 수입 ${money(sum(st.budget.inc))}, 지출 ${money(sum(st.budget.exp))}\n부채 한도 ${money(st.credit)}`);
    h += r('투자 자금', money(S.pool), `<span class="good">+${f(st.poolIn)}</span>`, '민간이 공장을 짓는 데 쓰는 돈. 배당과 상류층 저축에서 모인다.');
    h += r('인구', f(S.pop), `<span class="${(S.popGrowth || 0) >= 0 ? 'good' : 'bad'}">${sgn((S.popGrowth || 0) * 100, x => x.toFixed(2))}%</span>`, '연간 인구 증가율. 생활 수준·보건·이민에 좌우된다.');
    h += r('고용', `${f(st.employed)}/${f(st.W)}`, pct(st.employed / st.W), `노동 인구 중 건물에 고용된 비율.\n자급농 ${f(st.peasants)}, 실업자 ${f(st.unemployed)}`);
    h += r('실업자', `<span class="${st.unemployed > 0 ? 'bad' : ''}">${f(st.unemployed)}</span>`, pct(st.unemployed / st.W, 1), '농지가 모자라 자급도 못 하는 사람. 안정도와 인구 증가를 깎는다.');
    h += r('문해율', pct(S.literacy), `<span class="dim">→${pct(S.litTarget || 0)}</span>`, '문해율이 높아야 사무원·기술자·학자·관료를 구할 수 있다. 교육법으로 목표치를 올린다.');
    const cyc = S.cycle || 0;
    h += r('경기', `<span class="${cyc > 0.12 ? 'good' : cyc < -0.12 ? 'bad' : cyc < 0 ? 'warn' : ''}">${S.cycLabel || '확장'}</span>`, `<span class="${cyc >= 0 ? 'good' : 'bad'}">${sgn(cyc * 100, x => x.toFixed(0))}%</span>`, '경기 순환(약 9년 주기 + 무작위 충격). 호황이면 민간 투자율·상류층 소비·생산이 늘고, 불황이면 준다. 관리 통화·거시 경제학으로 진폭을 줄인다.');
    h += r('주가 지수', f(S.stockIdx || 100), '', '민간 기업 이윤 추세 × 경기 심리 × 금리 (시작 = 100)');
    const infl = S.inflation || 0;
    h += r('기준 금리', `${pct(S.rateEff || 0, 1)}`, `<span class="dim">→${pct(S.policy ? S.policy.rate : 0, 1)}</span>`, '정책 탭에서 정한다. 오른쪽은 목표치(실효 금리는 주 0.1%p씩 따라감).');
    h += r('물가', `<span class="${infl > 0.08 ? 'bad' : infl > 0.04 || infl < -0.01 ? 'warn' : ''}">${sgn(infl * 100, x => x.toFixed(1))}%</span>`, `<span class="dim">${f(S.cpi || 100)}</span>`, '연간 물가 상승률 / 물가 지수(시작 = 100). 3%를 넘으면 생활 수준, 5%를 넘으면 안정도가 떨어지고, 디플레이션이면 생산이 위축된다.');
    if (S.faithNat) h += r('신앙심', pct(S.piety || 0), `<span class="${(S.tension || 0) > 0.25 ? 'bad' : (S.tension || 0) > 0.15 ? 'warn' : 'dim'}">긴장 ${pct(S.tension || 0)}</span>`, `신앙심 → 목표 ${pct(S.pietyTarget || 0)}. 종교 긴장은 지역 신앙 다양성 × 관용 법 × 신앙심. 긴장 1%당 안정도 −0.2`);
    h += r('지역 격차', `<span class="${(S.disparity || 0) > 0.45 ? 'bad' : (S.disparity || 0) > 0.35 ? 'warn' : ''}">${(S.disparity || 0).toFixed(2)}</span>`, `<span class="dim">${(S.regions || []).length}곳</span>`, '지역별 1인당 GDP의 인구 가중 변동 계수. 0.35를 넘으면 안정도가 떨어지고, 0.45를 넘으면 낙후 지역의 불만 사건이 생긴다.');
    h += r('금융력', f(S._finPts || 0), `<span class="dim">+${pct(Math.min(0.15, (S._finPts || 0) / 400))}</span>`, '금융 지구가 만든다. 민간 투자율(최대 +15%p)과 신용 한도를 올린다.');
    h += r('보건', `<span class="${st.healthSup < st.healthDem ? 'warn' : ''}">${f(st.healthSup || 0)}/${f(st.healthDem || 0)}</span>`, pct(Math.min(1, S._healthR || 0)), '병원이 만든다. 충분하면 인구 증가 +0.25%p, 하층 생활 수준 +1.');
    h += r('교육', `<span class="${st.eduSup < st.eduDem ? 'warn' : ''}">${f(st.eduSup || 0)}/${f(st.eduDem || 0)}</span>`, pct(Math.min(1, S._eduR || 0)), '학교가 만든다. 충분하면 문해율 목표 +30%p, 상승 속도 +50%.');
    h += r('혁신', f(st.innovation), '/주', '기술 연구 속도. 대학·문해율·법·조약으로 늘린다.');
    h += r('건설력', `${f(st.constrUsed)}/${f(st.constrCap)}`, '/주', `건설 부문이 만드는 주간 건설 포인트. 포인트당 ${money(st.ptCost)}`);
    h += r('행정력', `<span class="${st.bureauSup < st.bureauDem ? 'bad' : ''}">${f(st.bureauSup)}/${f(st.bureauDem)}</span>`, pct(st.taxEff), '정부 청사가 만든다. 모자라면 세금이 샌다(오른쪽: 세금 징수 효율).');
    h += r('인프라', `<span class="${st.infraSup < st.infraDem ? 'bad' : ''}">${f(st.infraSup)}/${f(st.infraDem)}</span>`, '', '철도·항구가 제공. 모자라면 민간 건물 생산이 최대 30% 준다.');
    h += r('수송선', `<span class="${st.convoyDem > st.convoySup ? 'bad' : ''}">${f(st.convoyDem)}/${f(st.convoySup)}</span>`, '', '무역로가 쓰는 수송선 / 항구가 제공하는 수송선');
    h += r('영향력', `<span class="${inf.used > inf.cap ? 'bad' : ''}">${inf.used}/${inf.cap}</span>`, '', '조약과 관계 개선에 쓰인다. 국가 등급과 기술로 늘어난다.');
    h += r('군사력', f(st.army + (st.mobPower || 0)), `<span class="dim">⚓${f(st.navy || 0)}</span>`, `상비군 ${f(st.army)} + 동원 ${f(st.mobPower || 0)} / 해군력 ${f(st.navy || 0)}\n병영·해군 기지가 만들고, 전쟁 탭의 동원령으로 늘린다.`);
    for (const w of S.wars || []) h += r('전쟁', `<span class="bad">${NATIONS[w.foe].name}</span>`, `<span class="${w.score >= 0 ? 'good' : 'bad'}">${sgn(Math.round(w.score), x => x)}</span>`, `전쟁 점수 ${Math.round(w.score)}, 우리 피로 ${Math.round(w.exh)}%, 상대 피로 ${Math.round(w.foeExh)}%`);
    for (const p of S.plays || []) h += r('분쟁', `<span class="warn">${NATIONS[p.foe].name}</span>`, `${Math.max(0, p.until - S.week)}주`, `${WAR_GOALS[p.goal].name} ${p.by === 'me' ? '요구 중' : '요구받음'}`);
    if ((S.infamy || 0) >= 1) h += r('악명', `<span class="${S.infamy > 50 ? 'bad' : S.infamy > 25 ? 'warn' : ''}">${S.infamy.toFixed(1)}</span>`, '', '외교 분쟁을 걸 때 쌓인다. 높으면 모든 나라와의 관계가 나빠지고, 50을 넘으면 포위망이 생긴다. 매주 조금씩 줄어든다.');
    h += r('위신', f(S.prestige + (S._m && S._m.prestige || 0)), '', '사건과 외교로 쌓인다. 국가 순위에 더해진다.');
    h += `</div>`;
    for (const [c, cn] of GOOD_CATS) {
      const gs = Object.keys(GOODS).filter(g => GOODS[g].cat === c);
      h += `<div class="rs-h rs-goods"><span>${cn}</span><span class="dim">가격 · 균형</span></div><div class="rs-goods">`;
      for (const g of gs) {
        const ok = SIM.goodOk(S, g), x = st.goods[g], ratio = S.prices[g] / GOODS[g].base;
        const bal = x.sup - x.dem;
        const pc = ratio > 1.25 ? 'bad' : ratio > 1.08 ? 'warn' : ratio < 0.8 ? 'info' : '';
        h += `<div class="rs goodrow click ${ok ? '' : 'locked'}" data-a="good" data-g="${g}"${tip(ok ? `${GOODS[g].name}: 가격 ${money(S.prices[g])} (기준 ${money(GOODS[g].base)})\n공급 ${f(x.sup)} (생산 ${f(x.prod)}, 수입 ${f(x.imp)})\n수요 ${f(x.dem)} (인구 ${f(x.pop)}, 산업 ${f(x.bld)}, 수출 ${f(x.exp)})\n충족률 ${pct(S.ratio[g])}${S.consTax[g] ? '\n소비세 부과 중' : ''}` : `${GOODS[g].name}: ${TECHS[GOODS[g].unlock].name} 기술 필요`)}>
          <span class="n">${GOODS[g].name}${S.consTax[g] ? ' <span class="gold">¤</span>' : ''}</span>
          <span class="v ${pc}">${ok ? pct(ratio) : '—'}</span>
          <span class="d ${bal >= 0 ? 'good' : 'bad'}">${ok && (x.sup || x.dem) ? sgn(bal) : ''}</span></div>`;
      }
      h += '</div>';
    }
    return h;
  }
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

  function profileChips() {
    const rows = PROFILE_KEYS.concat(['arable']).map(k => [k, SIM.homeLevel(S, k)]).sort((a, b) => b[1] - a[1]);
    return rows.map(([k, v]) => { const [, ln, lc] = SIM.resLevel(v); return `<span class="chip ${lc}" style="margin:2px"${tip(`${RESOURCES[k]}: 시작 기준량의 ${pct(v)}`)}>${RESOURCES[k]} · ${ln}</span>`; }).join('');
  }
  // 국내 자원이 없어서 수입에 기대야 하는 상품
  function importDependence() {
    const out = [];
    for (const g in RAW_GOODS) {
      if (!SIM.goodOk(S, g)) continue;
      const x = S.stats.goods[g];
      if (x.dem > 1 && x.prod < x.dem * 0.15 && !Object.keys(BUILDINGS).some(id => BUILDINGS[id].groups.some(gr => gr.pms.some(pm => pm.out && pm.out[g])) && SIM.canBuild(S, id).ok)) out.push(g);
    }
    return out;
  }

  /* ── 탭 ───────────────────────────────── */
  // 탭을 5개 그룹으로 나눈다(휴대폰에서는 아래쪽 고정 탭바)
  const GROUPS = [
    { id: 'home',  name: '개요', icon: '🏠', tabs: [['overview', '개요'], ['log', '메시지']] },
    { id: 'ind',   name: '산업', icon: '🏭', tabs: [['build', '건물'], ['corp', '기업'], ['region', '지역']] },
    { id: 'eco',   name: '경제', icon: '💰', tabs: [['macro', '지표'], ['market', '시장'], ['trade', '무역'], ['budget', '예산'], ['policy', '정책']] },
    { id: 'soc',   name: '사회', icon: '👥', tabs: [['pops', '인구'], ['religion', '종교'], ['politics', '정치'], ['laws', '법']] },
    { id: 'world', name: '세계', icon: '🌐', tabs: [['tech', '기술'], ['dip', '외교'], ['war', '전쟁']] }
  ];
  const groupOf = t => GROUPS.find(g => g.tabs.some(x => x[0] === t)) || GROUPS[0];
  function badges() {
    return { tech: !S.research ? '!' : '', laws: S.enacting ? '…' : '', build: S.queue.length ? String(S.queue.length) : '', log: '', war: (S.wars || []).length ? '⚔' : (S.plays || []).length ? '!' : '' };
  }
  function groupsBar() {
    const B = badges(), cur = groupOf(V.tab).id;
    return GROUPS.map(g => {
      const bd = g.tabs.map(t => B[t[0]]).find(Boolean);
      return `<button class="grp g-${g.id} ${cur === g.id ? 'on' : ''}" data-a="group" data-v="${g.id}"><span class="gi">${g.icon}</span><span class="gn">${g.name}</span>${bd ? `<span class="badge">${bd}</span>` : ''}</button>`;
    }).join('');
  }
  function tabs() {
    const B = badges(), G = groupOf(V.tab);
    return G.tabs.map(([id, n]) => `<button class="${V.tab === id ? 'on' : ''} ${id === 'log' ? 'mobile-tab' : ''}" data-a="tab" data-v="${id}">${n}${B[id] ? `<span class="badge">${B[id]}</span>` : ''}</button>`).join('');
  }

  /* ── 개요 ─────────────────────────────── */
  function alerts() {
    const st = S.stats, a = [];
    if (!S.research) a.push(['bad', '연구 중인 기술이 없습니다. 기술 탭에서 고르세요.', 'tech']);
    if (!S.queue.length && st.constrCap > 0) a.push(['warn', '정부 건설 대기열이 비었습니다. 건설력이 놀고 있습니다.', 'build']);
    if (st.budget.net < 0) a.push([S.treasury < -st.credit * 0.7 ? 'bad' : 'warn', `재정 적자 ${money(st.budget.net)}/주. ${S.treasury < 0 ? `부채 ${money(-S.treasury)} / 한도 ${money(st.credit)}` : ''}`, 'budget']);
    if (S.treasury < -st.credit) a.push(['bad', '부채가 한도를 넘었습니다! 정부 건설이 멈췄고, 한도의 125%를 넘으면 채무 불이행입니다. 세율을 올리거나 지출을 줄이세요.', 'budget']);
    if (st.bureauSup < st.bureauDem) a.push(['warn', `행정력 부족 (${f(st.bureauSup)}/${f(st.bureauDem)}) — 세금 징수 ${pct(st.taxEff)}. 정부 청사를 지으세요.`, 'build']);
    if (st.infraSup < st.infraDem) a.push(['warn', `인프라 부족 (${f(st.infraSup)}/${f(st.infraDem)}) — 철도나 항구가 필요합니다.`, 'build']);
    if (st.convoyDem > st.convoySup) a.push(['warn', '수송선 부족 — 무역로 물량이 줄었습니다. 항구를 지으세요.', 'trade']);
    if ((S.inflation || 0) > 0.08) a.push(['bad', `물가 상승률이 연 ${((S.inflation || 0) * 100).toFixed(1)}%입니다. 금리를 올리거나 화폐 발행을 줄이세요.`, 'policy']);
    if ((S.inflation || 0) < -0.01) a.push(['warn', `디플레이션(연 ${((S.inflation || 0) * 100).toFixed(1)}%) — 금리를 내리는 것을 고려하세요.`, 'policy']);
    if ((S.bubble || 0) > 0.4) a.push(['warn', `자산 거품 ${pct(Math.min(1, (S.bubble || 0) / 0.6))} — 저금리가 오래가면 금융 위기가 납니다.`, 'policy']);
    if ((S.disparity || 0) > 0.35) a.push(['warn', `지역 격차가 큽니다 (지수 ${(S.disparity || 0).toFixed(2)}). 낙후 지역에 건설하거나 개발 거점을 지정하세요.`, 'region']);
    { const dep = importDependence(); if (dep.length) a.push(['warn', `국내에서 구할 수 없는 자원: ${dep.map(g => GOODS[g].name).join(', ')} — 무역로로 수입해야 합니다.`, 'trade']); }
    if (st.unemployed / st.W > 0.03) a.push(['bad', `실업률 ${pct(st.unemployed / st.W, 1)} — 일자리가 필요합니다.`, 'pops']);
    const short = Object.keys(GOODS).filter(g => SIM.goodOk(S, g) && st.goods[g].dem > 1 && S.ratio[g] < 0.85).map(g => GOODS[g].name);
    if (short.length) a.push(['warn', `품귀: ${short.slice(0, 8).join(', ')}${short.length > 8 ? ' 외' : ''}`, 'market']);
    for (const ig in IGS) if (S.approval[ig] <= -5 && S.clout[ig] > 0.08) a.push(['bad', `${IGS[ig].name}이(가) 격노했습니다 (영향력 ${pct(S.clout[ig])}).`, 'politics']);
    if (S.stability < 30) a.push(['bad', `안정도가 낮습니다 (${S.stability.toFixed(0)}). 생산이 줄고 폭동이 날 수 있습니다.`, 'politics']);
    const inf = SIM.influence(S);
    if (inf.used > inf.cap) a.push(['bad', '영향력을 초과해 쓰고 있습니다.', 'dip']);
    for (const w of S.wars || []) a.push([w.score < 0 ? 'bad' : 'warn', `${NATIONS[w.foe].name}과(와) 전쟁 중 — 전쟁 점수 ${Math.round(w.score)}, 피로 ${Math.round(w.exh)}%`, 'war']);
    for (const p of S.plays || []) a.push(['warn', `${NATIONS[p.foe].name}과(와) 외교 분쟁 중 (${WAR_GOALS[p.goal].name}) — ${Math.max(0, p.until - S.week)}주 뒤 결판`, 'war']);
    if ((S.wars || []).length && (st.mobSupply == null ? 1 : st.mobSupply) < 0.7 && st.mobilized > 0) a.push(['bad', `동원병 군수품 보급이 ${pct(st.mobSupply)}입니다. 소총·탄약 공장을 짓거나 수입하세요.`, 'market']);
    if (!a.length) a.push(['good', '특별한 문제가 없습니다.', null]);
    return a;
  }
  const SERIES = { gdp: ['GDP(연)', h => h.gdp, money], rgdp: ['실질 GDP', h => h.rgdp || h.gdp, money], pop: ['인구', h => h.pop, f], tr: ['국고', h => h.tr, money], sol: ['하층 생활 수준', h => h.sol, x => x.toFixed(1)], lit: ['문해율', h => h.lit, x => pct(x)], inn: ['혁신', h => h.inn, f], stk: ['주가 지수', h => h.stk || 100, f], inf: ['물가 상승률', h => (h.inf || 0), x => (x * 100).toFixed(1) + '%'], rate: ['기준 금리', h => (h.rate || 0), x => (x * 100).toFixed(1) + '%'] };
  function overview() {
    const st = S.stats;
    const solAll = (st.sol.lower * 0.9 + st.sol.middle * 0.09 + st.sol.upper * 0.01);
    let h = `<div class="cols2"><div class="box"><h3>${esc(S.name)} <span class="dim small">${SIM.dateStr(S.week)}</span></h3><div class="kv">
      <span class="k">국가 순위</span><span>${S.rank}위 · ${SIM.rankTier(S.rank)}</span>
      <span class="k">GDP</span><span>${money(st.gdp)} <span class="dim">(시작 대비 ×${(st.gdp / S.startGdp).toFixed(2)})</span></span>
      <span class="k">1인당 GDP</span><span>${money(st.gdp / S.pop)} <span class="dim">· 실질 성장 ${sgn(growthYoY() * 100, x => x.toFixed(1))}%/년</span></span>
      <span class="k">인구</span><span>${f(S.pop)} <span class="dim">(${sgn((S.popGrowth || 0) * 100, x => x.toFixed(2))}%/년)</span></span>
      <span class="k">평균 생활 수준</span><span>${solAll.toFixed(1)} <span class="dim">하 ${st.sol.lower.toFixed(1)} · 중 ${st.sol.middle.toFixed(1)} · 상 ${st.sol.upper.toFixed(1)}</span></span>
      <span class="k">문해율</span><span>${pct(S.literacy)}</span>
      <span class="k">안정도 / 정당성</span><span class="${cls(S.stability, 60, 30)}">${S.stability.toFixed(0)} <span class="dim">/</span> <span class="${cls(S.legitimacy, 50, 25)}">${S.legitimacy}</span></span>
      <span class="k">임금 수준</span><span>×${S.wageIdx.toFixed(2)} <span class="dim">(노동자 주급 ${money(BASE_WAGE * S.wageIdx)})</span></span>
      <span class="k">자원 특성</span><span class="small">${profileChips()}</span>
      <span class="k">금리 / 물가</span><span>${pct(S.rateEff || 0, 1)} · ${sgn((S.inflation || 0) * 100, x => x.toFixed(1))}%/년 <span class="dim">(물가 지수 ${f(S.cpi || 100)})</span></span>
      <span class="k">경기 / 주가 지수</span><span>${S.cycLabel || '확장'} <span class="dim">(${sgn((S.cycle || 0) * 100, x => x.toFixed(0))}%)</span> · ${f(S.stockIdx || 100)}</span>
    </div></div>
    <div class="box"><h3>알림</h3>${alerts().map(([c, t, go]) => `<p class="${c}${go ? ' click' : ''}" ${go ? `data-a="tab" data-v="${go}" style="cursor:pointer"` : ''}>• ${t}</p>`).join('')}</div></div>`;
    h += `<h2 class="sec">추이 <span class="sub" style="margin:0">${Object.entries(SERIES).map(([k, [n]]) => `<button class="${V.chart === k ? 'on' : ''}" data-a="chart" data-v="${k}">${n}</button>`).join('')}</span></h2>
      <canvas class="chart" id="chart"></canvas>`;
    h += `<div class="cols2" style="margin-top:10px"><div><h2 class="sec">국가 순위</h2><table class="t"><tr><th>#</th><th>국가</th><th class="r">점수</th><th class="r">GDP</th><th class="r">군사력</th></tr>
      ${(S.ranking || []).map((x, i) => { const me = x.n === 'me'; const nm = me ? `<b class="gold">${esc(S.name)}</b>` : `<span style="color:${NATIONS[x.n].color}">■</span> ${NATIONS[x.n].name}`;
        const gdp = me ? st.gdp : S.nations[x.n].gdp, army = me ? st.army : S.nations[x.n].army;
        return `<tr><td>${i + 1}</td><td>${nm}</td><td class="r">${f(x.s)}</td><td class="r">${money(gdp)}</td><td class="r">${f(army)}</td></tr>`; }).join('')}</table>
      <p class="note">1~3위 열강, 4~6위 강대국, 그 아래 소국. 등급이 오르면 영향력이 늘어난다.</p></div>
      <div><h2 class="sec">목표 <span class="dim">${Object.keys(S.goals).length}/${GOALS.length}</span></h2>
      ${GOALS.map(g => `<p class="${S.goals[g.id] != null ? 'good' : 'dim'}">${S.goals[g.id] != null ? '✔' : '○'} ${g.name}${S.goals[g.id] != null ? ` <span class="faint small">${SIM.dateOf(S.goals[g.id]).y}년</span>` : ''}</p>`).join('')}</div></div>`;
    return h;
  }
  function drawChart() {
    const cv = $('#chart'); if (!cv) return;
    const [name, get, fm] = SERIES[V.chart];
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, hh = cv.clientHeight;
    cv.width = w * dpr; cv.height = hh * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const data = S.hist.map(get);
    if (data.length < 2) { c.fillStyle = '#8b9597'; c.font = '12px sans-serif'; c.fillText('기록이 쌓이는 중…', 12, 22); return; }
    let lo = Math.min(...data), hi = Math.max(...data);
    if (V.chart !== 'tr' && V.chart !== 'inf') lo = Math.min(lo, 0);
    if (hi === lo) hi = lo + 1;
    const pad = { l: 58, r: 10, t: 12, b: 20 };
    const X = i => pad.l + (w - pad.l - pad.r) * i / (data.length - 1), Y = v => pad.t + (hh - pad.t - pad.b) * (1 - (v - lo) / (hi - lo));
    c.font = '11px "IBM Plex Sans KR", sans-serif'; c.fillStyle = '#8b9597'; c.strokeStyle = '#3a4345'; c.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const v = lo + (hi - lo) * k / 4, y = Y(v);
      c.beginPath(); c.moveTo(pad.l, y); c.lineTo(w - pad.r, y); c.stroke();
      c.textAlign = 'right'; c.fillText(fm(v), pad.l - 6, y + 4);
    }
    if (lo < 0 && hi > 0) { c.strokeStyle = '#8b9597'; c.beginPath(); c.moveTo(pad.l, Y(0)); c.lineTo(w - pad.r, Y(0)); c.stroke(); }
    const y0 = SIM.dateOf(S.hist[0].w).y, y1 = SIM.dateOf(S.hist[S.hist.length - 1].w).y;
    c.textAlign = 'left'; c.fillText(y0 + '년', pad.l, hh - 5); c.textAlign = 'right'; c.fillText(y1 + '년', w - pad.r, hh - 5);
    c.strokeStyle = '#f1c45b'; c.lineWidth = 2; c.beginPath();
    data.forEach((v, i) => i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v))); c.stroke();
    c.textAlign = 'left'; c.fillStyle = '#f1c45b'; c.fillText(`${name} ${fm(data[data.length - 1])}`, pad.l + 6, pad.t + 10);
  }

  /* ── 건물 ─────────────────────────────── */
  function ioText(o) { return Object.entries(o || {}).map(([g, v]) => `${GOODS[g] ? GOODS[g].name : g} ${f(v)}`).join(', '); }
  const SPECIAL = { construction: '건설력', bureaucracy: '행정력', innovation: '혁신', army: '군사력', infra: '인프라', convoys: '수송선', gold: '금', finance: '금융력', health: '보건력', education: '교육력' };
  function specialText(o) { return Object.entries(o || {}).map(([k, v]) => `${SPECIAL[k]} ${f(v)}`).join(', '); }
  function build() {
    const st = S.stats;
    let h = `<div class="box"><div class="row"><b>건설 대기열</b><span class="dim small">건설력 ${f(st.constrCap)}/주 (사용 ${f(st.constrUsed)}) · 포인트당 ${money(st.ptCost)} · 정부 부담분은 국고에서, 민간분은 투자 자금에서 나갑니다</span></div>`;
    if (!S.queue.length) h += `<p class="note">비어 있습니다. 아래 건물의 <b class="good">+</b> 버튼으로 건설을 주문하세요.</p>`;
    h += '<div class="queue">' + S.queue.slice(0, 12).map((q, i) => {
      const c = BUILDINGS[q.b].cost;
      return `<div class="qi"><span>${i + 1}. ${BUILDINGS[q.b].name} <span class="violet small">${q.r != null && S.regions[q.r] ? S.regions[q.r].name : '자동'}</span> <span class="dim">${f(q.prog)}/${c}</span></span>${bar(q.prog / c, 'gold')}<span><button class="btn xs" data-a="qup" data-i="${i}"${tip('앞으로')}>▲</button> <button class="btn xs danger" data-a="qcancel" data-i="${i}"${tip('취소')}>✕</button></span></div>`;
    }).join('') + (S.queue.length > 12 ? `<p class="dim small">… 외 ${S.queue.length - 12}건</p>` : '') + '</div>';
    if (S.privQueue.length) {
      h += `<p class="small dim" style="margin-top:8px">민간 투자 (${pct(Math.min(1, SIM.mods(S).privShare || 0))} 몫):</p><div class="queue">` + S.privQueue.map(q => {
        const c = BUILDINGS[q.b].cost;
        return `<div class="qi"><span class="dim">${BUILDINGS[q.b].name} · ${q.r != null && S.regions[q.r] ? S.regions[q.r].name : ''} ${f(q.prog)}/${c}</span>${bar(q.prog / c, 'info')}<span></span></div>`;
      }).join('') + '</div>';
    }
    h += '</div>';
    const BR = V.buildRegion;
    h += `<div class="regsel"><span class="dim small">건설 지역:</span><button class="btn xs ${BR == null ? 'on' : ''}" data-a="breg" data-v=""${tip('자동: 특성·인프라·남는 일손·개발 거점을 보고 가장 알맞은 지역을 고른다')}>자동</button>${S.regions.map((g, i) => `<button class="btn xs ${BR === i ? 'on' : ''}" data-a="breg" data-v="${i}"${tip(regionTip(g))}>${g.focus ? '★' : ''}${esc(g.name)}</button>`).join('')}
      ${BR != null ? `<span class="small dim">· ${TERRAINS[S.regions[BR].terrain].icon} ${TERRAINS[S.regions[BR].terrain].name} ${S.regions[BR].traits.map(t => REGION_TRAITS[t].name).join('·')}</span>` : ''}</div>`;
    h += develop();
    for (const [c, cn] of BUILD_CATS) {
      h += `<h2 class="sec cat-h cat-${c}">${cn}</h2><div class="grid-b">`;
      for (const id in BUILDINGS) {
        const B = BUILDINGS[id];
        if (B.cat !== c) continue;
        const b = S.b[id], ok = SIM.buildingOk(S, id), cb = SIM.canBuild(S, id), l = b.last, q = SIM.queued(S, id);
        let sub;
        const cbr = BR != null ? SIM.canBuildIn(S, id, BR) : cb;
        if (!ok) sub = `🔒 ${TECHS[B.unlock].name}`;
        else if (BR != null) sub = `이 지역 ${b.rl[BR] || 0}레벨${B.res ? ` · ${RESOURCES[B.res]} ${SIM.resUsedIn(S, B.res, BR)}/${S.regions[BR].res[B.res] || 0}` : ''}${B.coastal && !S.regions[BR].coastal ? ' · 내륙' : ''}${SIM.regionCat(S.regions[BR], B.cat) ? ` · <span class="${SIM.regionCat(S.regions[BR], B.cat) > 0 ? 'good' : 'bad'}">${sgn(SIM.regionCat(S.regions[BR], B.cat) * 100, x => x.toFixed(0))}%</span>` : ''}`;
        else if (b.levels > 0 && l) {
          if (SIM.isState(id)) {
            const sp = SIM.spec(S, id);
            sub = Object.keys(sp.special).map(k => `${SPECIAL[k]} ${f(sp.special[k] * b.levels)}`).join(' · ') + ` · 비용 ${f(l.inCost + l.wages)}`;
          } else sub = `가동 ${pct(b.activity)} · 이윤 <span class="${l.profit >= 0 ? 'good' : 'bad'}">${f(l.profit / b.levels)}</span>/Lv`;
        } else sub = `${B.cost}pt${B.res ? ` · ${RESOURCES[B.res]} ${SIM.resUsed(S, B.res)}/${S.res[B.res]}` : ''}`;
        const warn = ok && b.levels > 0 && l && !SIM.isState(id) && (b.activity < 0.6 ? 'badc' : b.activity < 0.9 ? 'warnc' : '');
        const co = SIM.companyOf(S, id);
        const t = `${B.name}: ${B.desc}\n${B.res ? `${RESOURCES[B.res]} 사용 ${SIM.resUsed(S, B.res)}/${S.res[B.res]}\n` : ''}${Object.keys(b.rl || {}).filter(i => b.rl[i] > 0).map(i => `${S.regions[i].name} ${b.rl[i]}`).join(', ')}${cbr.ok ? '' : '\n건설 불가: ' + cbr.why}`;
        h += `<div class="card cat-${B.cat} ${ok ? '' : 'locked'} ${warn || ''}" data-a="bld" data-id="${id}"${tip(t)}>
          <span class="t">${B.name}${co ? ` <span class="violet small"${tip(co.name)}>◆</span>` : ''}</span><span class="s">${sub}</span>
          ${b.levels ? `<span class="cnt">${b.levels}</span>` : ''}${q ? `<span class="q">+${q}</span>` : ''}
          <button class="plus" data-a="build" data-id="${id}" data-n="1" ${BR != null ? `data-r="${BR}"` : ''} ${cbr.ok ? '' : 'disabled style="opacity:.3"'}${tip(cbr.ok ? `${B.name} 1레벨 건설 주문 → ${BR != null ? S.regions[BR].name : '자동 지역'} (${B.cost}pt ≈ ${money(B.cost * st.ptCost)})\nShift+클릭: 5레벨` : cbr.why)}>+</button></div>`;
      }
      h += '</div>';
    }
    return h;
  }
  function develop() {
    const DR = V.buildRegion;
    let h = `<details class="box" ${V.devOpen ? 'open' : ''}><summary data-a="devToggle" style="cursor:pointer"><b>자원 개발</b> <span class="dim small">개간·탐사로 자원 한도를 늘립니다 · 대상: ${DR != null ? esc(S.regions[DR].name) : '자원이 가장 많은 지역(위 「건설 지역」으로 지정)'} · 진행 중 ${S.devs.length}/3</span></summary>`;
    if (S.devs.length) h += '<div class="queue" style="margin:6px 0">' + S.devs.map(d => `<div class="qi"><span>${d.reg != null && S.regions[d.reg] ? esc(S.regions[d.reg].name) + ' ' : ''}${DEVELOP[d.r].name} <span class="dim">${d.left}주 남음</span></span>${bar(1 - d.left / d.total, 'info')}<span></span></div>`).join('') + '</div>';
    h += '<div class="tblwrap"><table class="t"><tr><th>자원</th><th class="r">사용/한도</th><th>사업</th><th class="r">비용</th><th class="r">기간</th><th class="r">효과</th><th class="r">횟수</th><th></th></tr>';
    for (const r in DEVELOP) {
      const D = DEVELOP[r], c = SIM.canDevelop(S, r), used = DR != null ? SIM.resUsedIn(S, r, DR) : SIM.resUsed(S, r), capv = DR != null ? (S.regions[DR].res[r] || 0) : S.res[r];
      h += `<tr><td class="n">${RESOURCES[r]}</td><td class="r ${used >= capv ? 'warn' : ''}">${used}/${capv}</td><td>${D.name}</td><td class="r">${money(SIM.devCost(S, r))}</td><td class="r">${D.weeks}주</td><td class="r">+${D.gain}</td><td class="r dim">${S.devDone[r] || 0}/${D.max}</td>
        <td><button class="btn xs ${c.ok ? '' : 'off'}" data-a="develop" data-r="${r}" ${DR != null ? `data-reg="${DR}"` : ''}${tip(c.ok ? '시작' : c.why)}>시작</button></td></tr>`;
    }
    return h + '</table></div></details>';
  }
  function bldModal(id) {
    const B = BUILDINGS[id], b = S.b[id], l = b.last, st = S.stats, sp = SIM.spec(S, id), cb = SIM.canBuild(S, id);
    const state = SIM.isState(id);
    let h = `<h3>${B.name} <span class="dim small">${b.levels}레벨${b.stateLv ? ` (국유 ${b.stateLv})` : ''} · ${state ? '국가 운영' : '소유: ' + PROFS[B.owner].name}</span><button class="x" data-a="close">×</button></h3>
      <p class="note">${B.desc}${B.res ? ` · ${RESOURCES[B.res]} ${SIM.resUsed(S, B.res)}/${S.res[B.res]}` : ''}</p>
      <div class="row" style="margin:8px 0">
        <button class="btn pri" data-a="build" data-id="${id}" data-n="1" ${cb.ok ? '' : 'disabled'}>건설 +1</button>
        <button class="btn" data-a="build" data-id="${id}" data-n="5" ${cb.ok ? '' : 'disabled'}>+5</button>
        <button class="btn danger" data-a="demolish" data-id="${id}" ${b.levels ? '' : 'disabled'}>철거 −1</button>
        ${state ? '' : `<button class="btn ${b.sub ? 'on' : ''}" data-a="sub" data-id="${id}"${tip('보조금: 적자를 국고가 메워 항상 100% 가동')}>보조금 ${b.sub ? '켜짐' : '꺼짐'}</button>`}
        <span class="dim small">${B.cost}pt ≈ ${money(B.cost * st.ptCost)}${cb.ok ? '' : ' · ' + cb.why}</span>
      </div>`;
    if (!state && b.levels > 0) {
      const v = SIM.ownershipValue(S, id);
      h += `<div class="row small" style="margin:-2px 0 8px">
        <span class="dim">규모의 경제 <b class="good">+${pct(SIM.scaleBonus(S, id) - 1)}</b>${SIM.companyOf(S, id) ? ` · <span class="violet">${esc(SIM.companyOf(S, id).name)}</span> 처리량 <b class="good">+${pct(SIM.coThroughput(S, id))}</b>` : ''} · 국유 ${b.stateLv}/${b.levels}레벨</span>
        <button class="btn xs" data-a="nationalize" data-id="${id}" ${b.stateLv >= b.levels ? 'disabled' : ''}${tip(`민간 1레벨을 ${money(v * 0.8)}에 사들인다. 이윤이 국고로 들어온다. 산업 자본가 불만.`)}>국유화</button>
        <button class="btn xs" data-a="privatize" data-id="${id}" ${b.stateLv > 0 ? '' : 'disabled'}${tip(`국유 1레벨을 민간 투자 자금에서 ${money(v * 0.6)}을 받고 판다.`)}>민영화</button></div>`;
    }
    if (b.levels > 0 && l) {
      const hired = sum(l.hired);
      let want = 0; for (const p in sp.jobs) want += sp.jobs[p] * b.levels * l.act;
      h += `<div class="cols2"><div class="box"><div class="kv">
        ${state ? '' : `<span class="k">가동률</span><span>${pct(b.activity)}</span>`}
        <span class="k">고용</span><span>${f(hired)} / ${f(want)} <span class="dim">(충원 ${pct(l.staff)})</span></span>
        <span class="k">투입재 충족</span><span class="${l.fin < 0.9 ? 'warn' : ''}">${pct(l.fin)}</span>
        ${state ? `<span class="k">주간 비용</span><span class="bad">${money(l.inCost + l.wages)}</span>` : `
        <span class="k">매출</span><span>${money(l.rev)}</span>
        <span class="k">투입재 비용</span><span>${money(l.inCost)}</span>
        <span class="k">임금</span><span>${money(l.wages)}</span>
        ${l.capCost ? `<span class="k">이자</span><span>${money(l.capCost)} <span class="dim">(실제 부채 × 기업 대출 금리)</span></span>` : ''}
        ${b.fin && !state ? `<span class="k">기업 재무</span><span>현금 ${money(b.fin.cash)} · 부채 <span class="${b.fin.debt > SIM.ownershipValue(S, id) * b.levels * 0.8 ? 'bad' : ''}">${money(b.fin.debt)}</span> <span class="dim">(가치의 ${pct(b.fin.debt / Math.max(1, SIM.ownershipValue(S, id) * b.levels))}, 금리 ${pct(b.fin.rate || 0, 1)})</span>${(b.fin.distress || 0) > 0 ? ` <span class="bad">자금난 ${b.fin.distress}/26주 — 계속되면 파산</span>` : ''}</span>` : ''}
        ${l.fee ? `<span class="k">금융 수수료</span><span>${money(l.fee)} <span class="dim">(매출에 포함)</span></span>` : ''}
        <span class="k">이윤</span><span class="${l.profit >= 0 ? 'good' : 'bad'}">${money(l.profit)} <span class="dim">(${money(l.profit / b.levels)}/레벨)</span></span>`}
      </div></div><div class="box small">
        <p><b>생산</b> ${ioText(l.out) || specialText(Object.fromEntries(Object.entries(sp.special).map(([k, v]) => [k, v * b.levels])))  || '—'}</p>
        <p><b>투입</b> ${ioText(l.in) || '—'}</p>
        <p><b>고용</b> ${Object.entries(l.hired).filter(([, v]) => v > 0).map(([p, v]) => `${PROFS[p].name} ${f(v)}`).join(', ')}</p>
      </div></div>`;
    }
    h += `<h2 class="sec">지역별 <span class="dim">특성 보너스와 인프라는 그 지역 레벨에만 적용</span></h2><div class="tblwrap"><table class="t"><tr><th>지역</th><th class="r">레벨</th>${B.res ? `<th class="r">${RESOURCES[B.res]}</th>` : ''}<th class="r">특성</th><th class="r">인프라</th><th class="r">실업</th><th></th></tr>`;
    S.regions.forEach((g, i) => {
      const lv = b.rl[i] || 0, cbi = SIM.canBuildIn(S, id, i), rc = SIM.regionCat(g, B.cat), x = g.st || {};
      if (!lv && !cbi.ok && !B.res) return;
      h += `<tr><td class="n">${g.focus ? '★' : ''}${esc(g.name)} <span class="dim small">${TERRAINS[g.terrain].name}</span></td><td class="r">${lv || ''}</td>${B.res ? `<td class="r">${SIM.resUsedIn(S, B.res, i)}/${g.res[B.res] || 0}</td>` : ''}
        <td class="r ${rc > 0 ? 'good' : rc < 0 ? 'bad' : 'dim'}">${rc ? sgn(rc * 100, v => v.toFixed(0)) + '%' : '—'}</td><td class="r ${x.infraD > x.infraS ? 'warn' : ''}">${f(x.infraS || 0)}/${f(x.infraD || 0)}</td><td class="r">${x.W ? pct(x.unemp / x.W, 1) : ''}</td>
        <td><button class="btn xs" data-a="build" data-id="${id}" data-n="1" data-r="${i}" ${cbi.ok ? '' : 'disabled'}${tip(cbi.ok ? '이 지역에 1레벨 건설' : cbi.why)}>+</button> <button class="btn xs danger" data-a="demolish" data-id="${id}" data-r="${i}" ${lv ? '' : 'disabled'}>−</button></td></tr>`;
    });
    h += '</table></div>';
    h += `<h2 class="sec">생산 방식 <span class="dim">레벨당 주간 값 · 바꾸면 즉시 적용</span></h2>`;
    B.groups.forEach((g, gi) => {
      h += `<div class="pmg"><div class="gname">${g.name}</div><div class="pms">`;
      g.pms.forEach((pm, pi) => {
        const ok = SIM.known(S, pm.unlock), on = b.pm[gi] === pi;
        const io = [pm.in ? '▼ ' + ioText(pm.in) : '', pm.out ? '▲ ' + ioText(pm.out) : '', pm.special ? '▲ ' + specialText(pm.special) : ''].filter(Boolean).join('<br>');
        const jobs = Object.entries(pm.jobs || {}).map(([p, v]) => `${PROFS[p].name} ${v > 0 ? '' : ''}${f(v)}`).join(', ');
        h += `<button class="pm ${on ? 'on' : ''} ${ok ? '' : 'lock'}" data-a="pm" data-id="${id}" data-g="${gi}" data-p="${pi}"${tip(ok ? (jobs ? '고용: ' + jobs : '') : TECHS[pm.unlock].name + ' 기술 필요')}>${ok ? '' : '🔒 '}${pm.name}<span class="io">${io || '변화 없음'}</span></button>`;
      });
      h += '</div></div>';
    });
    return h;
  }

  /* ── 지역 ─────────────────────────────── */
  function regionTip(g) {
    const x = g.st || {};
    return `${g.name} (${TERRAINS[g.terrain].name})\n특성: ${g.traits.map(t => REGION_TRAITS[t].name).join(', ') || '없음'}\n인구 ${f(g.pop)} · 1인당 GDP ${money(x.gdpPc || 0)} · 생활 수준 ${(x.sol || 0).toFixed(1)}\n문해율 ${pct(g.lit)} · 실업 ${x.W ? pct(x.unemp / x.W, 1) : '—'}`;
  }
  const RMET = {
    gdpPc: ['1인당 GDP', g => (g.st || {}).gdpPc || 0, v => money(v)],
    sol:   ['생활 수준', g => (g.st || {}).sol || 0, v => v.toFixed(1)],
    lit:   ['문해율', g => g.lit, v => pct(v)],
    unemp: ['실업률', g => { const x = g.st || {}; return x.W ? x.unemp / x.W : 0; }, v => pct(v, 1), true],
    infra: ['인프라 충족', g => { const x = g.st || {}; return x.infraD ? Math.min(2, x.infraS / x.infraD) : 2; }, v => pct(Math.min(v, 2))],
    pop:   ['인구', g => g.pop, v => f(v)],
    edu:   ['교육 충족', g => Math.min(1.5, (g.st || {}).eR || 0), v => pct(v)],
    health:['보건 충족', g => Math.min(1.5, (g.st || {}).hR || 0), v => pct(v)],
    tension:['종교 긴장', g => g.tension || 0, v => pct(v), true],
    secular:['무종교 비율', g => (g.faith || {}).secular || 0, v => pct(v)]
  };
  function region() {
    const RG = S.regions, [mn, getv, fm, inv] = RMET[V.rMetric];
    const vals = RG.map(getv), lo = Math.min(...vals), hi = Math.max(...vals);
    const col = v => { let t = hi > lo ? (v - lo) / (hi - lo) : 0.5; if (inv) t = 1 - t; return `hsl(${Math.round(8 + t * 112)}, 55%, ${48 + t * 8}%)`; };
    const rich = RG.reduce((a, g) => ((g.st || {}).gdpPc || 0) > ((a.st || {}).gdpPc || 0) ? g : a, RG[0]);
    const poor = RG.reduce((a, g) => ((g.st || {}).gdpPc || 0) < ((a.st || {}).gdpPc || 0) ? g : a, RG[0]);
    const D = S.disparity || 0;
    let h = `<div class="cols2"><div class="box"><h3>지역 격차</h3><div class="kv">
      <span class="k">격차 지수</span><span class="${D > 0.45 ? 'bad' : D > 0.35 ? 'warn' : 'good'}"><b>${D.toFixed(2)}</b> <span class="dim">(1인당 GDP 변동 계수 · 0.35 초과 시 안정도 −${Math.max(0, (D - 0.35) * 25).toFixed(1)})</span></span>
      <span class="k">가장 부유한 곳</span><span>${esc(rich.name)} ${money((rich.st || {}).gdpPc || 0)}</span>
      <span class="k">가장 가난한 곳</span><span>${esc(poor.name)} ${money((poor.st || {}).gdpPc || 0)} <span class="dim">(${(((rich.st || {}).gdpPc || 0) / Math.max(1e-9, (poor.st || {}).gdpPc || 1e-9)).toFixed(1)}배 차이)</span></span>
      <span class="k">생활 수준 격차</span><span>${(S.solGap || 0).toFixed(1)}</span>
      <span class="k">문해율 격차</span><span>${pct(S.litGap || 0)}p</span>
      <span class="k">개발 거점</span><span>${RG.filter(g => g.focus).map(g => esc(g.name)).join(', ') || '없음'} <span class="dim">(최대 2곳)</span></span>
    </div></div><div class="box note">
      지역마다 지형·특성·자원이 다르고, 건물은 지역에 짓습니다. 고용·인프라·학교·병원·자급 농지는 지역 단위로 돌아가며, 일손이 귀한 지역은 임금을 더 줍니다(최대 +30%).
      사람들은 생활 수준·일자리·임금이 나은 지역으로 이주합니다. 격차가 크면 안정도가 떨어지고 낙후 지역의 불만 사건이 생깁니다.
      <b>개발 거점</b>으로 지정하면 주간 비용을 내는 대신 인프라 +6·문해율 목표 +5%p이고, 민간·기업 투자가 그 지역을 우선합니다.</div></div>`;
    h += `<div class="sub">${Object.entries(RMET).map(([k, [n]]) => `<button class="${V.rMetric === k ? 'on' : ''}" data-a="rmetric" data-v="${k}">${n}</button>`).join('')}</div>`;
    const cells = RG.slice().sort((a, b) => (a.y * 4 + a.x) - (b.y * 4 + b.x));
    h += `<div class="rmap">${cells.map(g => `<div class="rtile ${g.coastal ? 'coastal' : ''} ${V.selRegion === g.id ? 'sel' : ''}" data-a="rsel" data-v="${g.id}" style="background:${col(getv(g))}"${tip(regionTip(g))}>
      ${g.focus ? '<span class="rf">★</span>' : ''}<span class="rn">${TERRAINS[g.terrain].icon} ${esc(g.name)}</span><span class="rt">${TERRAINS[g.terrain].name}${g.traits.includes('capital') ? ' · 수도' : ''}</span><span class="rv">${fm(getv(g))}</span></div>`).join('')}</div>`;
    h += `<div class="tblwrap"><table class="t"><tr><th>지역</th><th>특성</th><th class="r">인구</th><th class="r">이주/년</th><th class="r">1인당 GDP</th><th class="r">생활 수준</th><th class="r">하층</th><th class="r">문해율</th><th class="r">실업</th><th class="r">임금</th><th class="r">인프라</th><th class="r">교육</th><th class="r">보건</th><th class="r">건물</th></tr>`;
    for (const g of RG) {
      const x = g.st || {}, nb = Object.keys(S.b).reduce((a, id) => a + (S.b[id].rl[g.id] || 0), 0);
      h += `<tr class="click ${V.selRegion === g.id ? 'sel' : ''}" data-a="rsel" data-v="${g.id}"><td class="n">${g.focus ? '★' : ''}${esc(g.name)}</td><td class="small">${g.traits.map(t => REGION_TRAITS[t].name).join(', ')}</td>
        <td class="r">${f(g.pop)}</td><td class="r ${(g.migW || 0) >= 0 ? 'good' : 'bad'}">${sgn((g.migW || 0) / Math.max(1, g.pop) * 100, v => v.toFixed(2))}%</td>
        <td class="r">${money(x.gdpPc || 0)}</td><td class="r">${(x.sol || 0).toFixed(1)}</td><td class="r">${(x.solLower || 0).toFixed(1)}</td><td class="r">${pct(g.lit)}</td>
        <td class="r ${x.W && x.unemp / x.W > 0.05 ? 'bad' : ''}">${x.W ? pct(x.unemp / x.W, 1) : ''}</td><td class="r">×${(x.wp || 1).toFixed(2)}</td>
        <td class="r ${x.infraD > x.infraS ? 'warn' : ''}">${f(x.infraS || 0)}/${f(x.infraD || 0)}</td><td class="r ${(x.eR || 0) < 0.5 ? 'warn' : ''}">${pct(Math.min(1, x.eR || 0))}</td><td class="r ${(x.hR || 0) < 0.5 ? 'warn' : ''}">${pct(Math.min(1, x.hR || 0))}</td><td class="r">${nb}</td></tr>`;
    }
    h += '</table></div>';
    // 선택한 지역 상세
    const g = RG[V.selRegion] || RG[0], x = g.st || {};
    h += `<div class="box" style="margin-top:10px"><div class="row"><h3 style="margin:0">${TERRAINS[g.terrain].icon} ${esc(g.name)}</h3><span class="dim small">${TERRAINS[g.terrain].name}${g.coastal ? ' · 해안' : ' · 내륙'}</span><span class="grow"></span>
      <button class="btn sm ${g.focus ? 'on' : ''}" data-a="focus" data-v="${g.id}"${tip(`개발 거점: 주 ${money(SIM.focusCost(S, g))}`)}>${g.focus ? '★ 개발 거점' : '개발 거점 지정'}</button>
      <button class="btn sm pri" data-a="buildhere" data-v="${g.id}">이 지역에 건설 →</button></div>
      <p class="small">${g.traits.map(t => `<span class="chip" style="margin:2px"${tip(REGION_TRAITS[t].desc)}>${REGION_TRAITS[t].name}</span> <span class="dim">${REGION_TRAITS[t].desc}</span>`).join('<br>') || '<span class="dim">특성 없음</span>'}</p>
      <div class="cols3" style="margin-top:8px"><div><b class="small">경제</b><div class="kv small">
        <span class="k">GDP</span><span>${money(x.gdp || 0)}/년</span><span class="k">고용</span><span>${f(x.emp || 0)}/${f(x.W || 0)}</span>
        <span class="k">자급농·실업</span><span>${f(x.peas || 0)} · ${f(x.unemp || 0)}</span><span class="k">임금 프리미엄</span><span>×${(x.wp || 1).toFixed(2)}</span></div></div>
      <div><b class="small">생활·교육</b><div class="kv small">
        <span class="k">생활 수준</span><span>${(x.sol || 0).toFixed(1)} (하층 ${(x.solLower || 0).toFixed(1)})</span><span class="k">문해율</span><span>${pct(g.lit)} → ${pct(g.litT || 0)}</span>
        <span class="k">교육·보건 충족</span><span>${pct(Math.min(1, x.eR || 0))} · ${pct(Math.min(1, x.hR || 0))}</span><span class="k">인구 증가</span><span>${sgn((g.growth || 0) * 100, v => v.toFixed(2))}%/년</span></div></div>
      <div><b class="small">자원 (사용/한도)</b><div class="kv small">${Object.keys(RESOURCES).filter(k => (g.res[k] || 0) > 0 || SIM.resUsedIn(S, k, g.id) > 0).map(k => `<span class="k">${RESOURCES[k]}</span><span>${SIM.resUsedIn(S, k, g.id)}/${g.res[k] || 0}</span>`).join('') || '<span class="dim">없음</span>'}</div></div></div>
      <p class="small" style="margin-top:6px"><b>건물</b> ${Object.keys(BUILDINGS).filter(id => S.b[id].rl[g.id] > 0).map(id => `<a class="info" style="cursor:pointer" data-a="bld" data-id="${id}">${BUILDINGS[id].name}</a> ${S.b[id].rl[g.id]}`).join(', ') || '<span class="dim">없음</span>'}</p></div>`;
    return h;
  }

  /* ── 정책 ─────────────────────────────── */
  function policy() {
    const st = S.stats, P = S.policy, [lo, hi] = SIM.rateRange(S);
    const rate = S.rateEff || 0, gap = rate - NEUTRAL_RATE, infl = S.inflation || 0;
    const ic = infl > 0.08 ? 'bad' : infl > 0.04 || infl < -0.01 ? 'warn' : 'good';
    let h = `<div class="cols2"><div class="box"><h3>지표</h3><div class="kv">
      <span class="k">기준 금리</span><span><b>${pct(rate, 1)}</b> <span class="dim">→ 목표 ${pct(P.rate, 1)} (중립 ${pct(NEUTRAL_RATE)})</span></span>
      <span class="k">국채 금리</span><span>${pct(st.bondRate || 0, 1)} <span class="dim">(위험 가산 ${pct(st.premium || 0, 1)})</span></span>
      <span class="k">물가 상승률</span><span class="${ic}"><b>${sgn(infl * 100, x => x.toFixed(1))}%</b> <span class="dim">→ 압력 ${sgn((S.inflTarget || 0) * 100, x => x.toFixed(1))}%</span></span>
      <span class="k">물가 지수</span><span>${f(S.cpi || 100)} <span class="dim">(시작 = 100)</span></span>
      <span class="k">자산 거품</span><span class="${(S.bubble || 0) > 0.4 ? 'warn' : ''}">${pct(Math.min(1, (S.bubble || 0) / 0.6))} <span class="dim">(100%에 가까우면 금융 위기 위험)</span></span>
      <span class="k">주가 지수</span><span>${f(S.stockIdx || 100)}</span>
      <span class="k">실업률</span><span class="${st.unemployed / st.W > 0.03 ? 'bad' : ''}">${pct(st.unemployed / st.W, 1)}</span>
      <span class="k">임금 수준</span><span>×${S.wageIdx.toFixed(2)}</span>
    </div></div>
    <div class="box"><h3>금리가 지금 미치는 영향</h3><div class="kv small">
      <span class="k">민간 투자율</span><span class="${gap > 0 ? 'bad' : 'good'}">×${(st.rateInvMult || 1).toFixed(2)}</span>
      <span class="k">상류층·중산층 소비</span><span class="${gap > 0 ? 'bad' : 'good'}">×${((st.rateSpend || {}).upper || 1).toFixed(2)} · ×${((st.rateSpend || {}).middle || 1).toFixed(2)}</span>
      <span class="k">기업 자본 비용</span><span>${money(st.capCost || 0)}/주 <span class="dim">(건물 가치 × 금리, 이윤에서 빠짐)</span></span>
      <span class="k">해외 자본</span><span class="${(st.hotMoney || 0) >= 0 ? 'good' : 'bad'}">${sgn(st.hotMoney || 0, money)}/주 <span class="dim">(투자 자금)</span></span>
      <span class="k">물가 압력</span><span>${sgn((NEUTRAL_RATE - rate) * 50, x => x.toFixed(1))}%p</span>
      <span class="k">국고 예금 이자 / 국채 이자</span><span>${money(st.budget.inc['예금 이자'] || 0)} / ${money(st.budget.exp['이자'] || 0)} /주</span>
    </div><p class="note">금리를 내리면 투자·소비·주가가 살아나지만 물가가 오르고 거품이 쌓입니다. 올리면 물가가 잡히고 해외 자본이 들어오지만 기업 이윤과 투자가 줄고, 너무 높으면 디플레이션이 옵니다.</p></div></div>`;
    h += `<div class="box"><div class="row"><b>기준 금리 목표</b><span class="gold" style="font-size:18px;margin:0 8px">${pct(P.rate, 1)}</span>
      ${[-0.01, -0.005, 0.005, 0.01].map(d => `<button class="btn sm" data-a="rate" data-d="${d}" ${(d < 0 ? P.rate <= lo + 1e-9 : P.rate >= hi - 1e-9) ? 'disabled' : ''}>${d > 0 ? '+' : '−'}${Math.abs(d * 100)}%p</button>`).join('')}
      <button class="btn sm" data-a="rate" data-d="neutral"${tip('중립 금리로')}>중립</button>
      <span class="dim small">범위 ${pct(lo, 1)}~${pct(hi, 1)}${S.techs.s_central_bank ? '' : ' · 중앙은행 기술을 연구하면 0~12%'}</span></div>
      <div style="margin-top:8px">${bar((P.rate - lo) / (hi - lo || 1), 'info')}</div></div>`;
    h += '<div class="cols3">';
    for (const k in POLICY) {
      const D = POLICY[k];
      const lock = k === 'print' ? SIM.printMax(S) : k === 'minWage' && S.laws.labor === 'none' ? 0 : 3;
      h += `<div class="box" style="margin:0"><b>${D.name}</b> <span class="gold small">${D.levels[P[k]]}</span>
        <div class="row" style="gap:4px;margin:6px 0">${D.levels.map((n, i) => `<button class="btn xs ${P[k] === i ? 'on' : ''} ${i > lock ? 'off' : ''}" data-a="policy" data-k="${k}" data-v="${i}">${n}</button>`).join('')}</div>
        <p class="small dim">${D.desc}</p>
        ${k === 'works' ? `<p class="small">고용 ${f(st.pwHired || 0)}명 · 비용 ${money(st.pwCost || 0)}/주</p>` : ''}
        ${k === 'print' ? `<p class="small">발행 수입 ${money(st.budget.inc['화폐 발행'] || 0)}/주 · 허용 ${D.levels[SIM.printMax(S)]}까지</p>` : ''}
        ${k === 'minWage' ? `<p class="small">임금 목표 ×${(st.wageTarget || 0).toFixed(2)}${S.laws.labor === 'none' ? ' · <span class="warn">노동권 법 개정 필요</span>' : ''}</p>` : ''}</div>`;
    }
    h += `<div class="box" style="margin:0"><b>품목별 관세</b><p class="small dim" style="margin-top:6px">시장 탭 표의 「수입 관세」 칸에서 상품마다 보호(+25%p)·면세를 정합니다.</p>
      <p class="small">보호 ${Object.values(S.tariffOv || {}).filter(x => x === 'protect').length}개 · 면세 ${Object.values(S.tariffOv || {}).filter(x => x === 'free').length}개</p>
      <button class="btn xs" data-a="tab" data-v="market">시장 탭으로</button></div>`;
    h += '</div>';
    h += `<h2 class="sec">금리와 물가 추이</h2><canvas class="chart" id="pchart"></canvas>`;
    return h;
  }
  function drawPolicyChart() {
    const cv = $('#pchart'); if (!cv) return;
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, hh = cv.clientHeight;
    cv.width = w * dpr; cv.height = hh * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const H = S.hist.filter(x => x.inf != null);
    if (H.length < 2) { c.fillStyle = '#8b9597'; c.font = '12px sans-serif'; c.fillText('기록이 쌓이는 중…', 12, 22); return; }
    const vals = H.flatMap(x => [x.inf, x.rate]);
    let lo = Math.min(0, ...vals), hi = Math.max(0.06, ...vals);
    const pad = { l: 48, r: 10, t: 14, b: 20 };
    const X = i => pad.l + (w - pad.l - pad.r) * i / (H.length - 1), Y = v => pad.t + (hh - pad.t - pad.b) * (1 - (v - lo) / (hi - lo));
    c.font = '11px "IBM Plex Sans KR", sans-serif'; c.strokeStyle = '#3a4345'; c.fillStyle = '#8b9597'; c.lineWidth = 1;
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, y = Y(v); c.beginPath(); c.moveTo(pad.l, y); c.lineTo(w - pad.r, y); c.stroke(); c.textAlign = 'right'; c.fillText((v * 100).toFixed(1) + '%', pad.l - 6, y + 4); }
    c.strokeStyle = '#8b9597'; c.beginPath(); c.moveTo(pad.l, Y(0)); c.lineTo(w - pad.r, Y(0)); c.stroke();
    const line = (key, col) => { c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); H.forEach((x, i) => i ? c.lineTo(X(i), Y(x[key])) : c.moveTo(X(i), Y(x[key]))); c.stroke(); };
    line('rate', '#62b6ff'); line('inf', '#f1c45b');
    c.textAlign = 'left'; c.fillStyle = '#62b6ff'; c.fillText('기준 금리', pad.l + 6, pad.t + 8); c.fillStyle = '#f1c45b'; c.fillText('물가 상승률', pad.l + 70, pad.t + 8);
  }

  /* ── 기업 ─────────────────────────────── */
  function corp() {
    const cos = S.companies || [], slots = SIM.companySlots(S), cost = SIM.companyFoundCost(S);
    const total = cos.reduce((a, c) => a + ((c.last && c.last.value) || 0), 0);
    let h = `<div class="box"><div class="kv">
      <span class="k">기업 자리</span><span>${cos.length}/${slots} <span class="dim">(기본 2 · 주식회사·증권 거래소·조립 라인 +1 · 간섭주의 +1 · 자유방임 +2)</span></span>
      <span class="k">설립비</span><span>${money(cost)} <span class="dim">(민간: 투자 자금 / 국영: 국고 · 세울 때마다 +20%)</span></span>
      <span class="k">시가총액 합계</span><span>${money(total)}</span></div>
      <p class="note">기업은 자기 종류의 건물 전부를 거느립니다(한 건물은 한 기업에만). 소속 건물 처리량 +10%(국영 +5%)에 번영도만큼 최대 +10%가 더해집니다.
      번영도 70 이상이면 나라 전체에 번영 효과가 생깁니다. 민간 기업은 소속 건물 이윤의 10%를 자본금으로 모아 스스로 증설하고, 남는 자본금은 투자 자금으로 배당합니다. 국영 기업은 이윤이 모두 국고로 갑니다.</p></div>`;
    if (cos.length) {
      h += `<h2 class="sec">우리 기업</h2><div class="cols2">`;
      for (const c of cos) {
        const T = COMPANY_TYPES[c.type], l = c.last || {}, pr = c.prosperity;
        const exp = S.privQueue.find(q => q.co === c.id);
        h += `<div class="box ig" style="border-left-color:${c.state ? 'var(--info)' : 'var(--violet)'}">
          <div class="row"><b class="${c.state ? 'info' : 'violet'}">${esc(c.name)}</b><span class="chip">${T.name}${c.state ? ' · 국영' : ''}</span><span class="grow"></span>
            <button class="btn xs danger" data-a="disband" data-id="${c.id}"${tip('해산: 자본금은 돌려받지만 산업 자본가 불만(민간)')}>해산</button></div>
          <div class="row small" style="margin:6px 0"><span class="dim">번영도 ${pr.toFixed(0)}</span><span class="grow">${bar(pr / 100, pr >= 70 ? '' : pr >= 40 ? 'gold' : 'bad')}</span>
            <span class="${pr >= 70 ? 'good' : 'dim'}"${tip('번영 효과(번영도 70 이상일 때)')}>${pr >= 70 ? '★ ' : ''}${T.bdesc}</span></div>
          <div class="kv small">
            <span class="k">소속</span><span>${c.ind.map(b => `${BUILDINGS[b].name} ${S.b[b].levels}`).join(', ')}</span>
            <span class="k">처리량</span><span class="good">+${pct(SIM.coThroughput(S, c.ind[0]))}</span>
            <span class="k">주간 매출·이윤</span><span>${money(l.rev || 0)} · <span class="${(l.profit || 0) >= 0 ? 'good' : 'bad'}">${money(l.profit || 0)}</span> <span class="dim">(이윤율 ${pct(l.margin || 0)})</span></span>
            <span class="k">자본금</span><span>${money(c.cash)}${l.div ? ` <span class="dim">· 배당 ${money(l.div)}/주</span>` : ''}</span>
            <span class="k">시가총액</span><span>${money(l.value || 0)}</span>
            <span class="k">증설</span><span>${exp ? `${BUILDINGS[exp.b].name} ${f(exp.prog)}/${BUILDINGS[exp.b].cost}` : '<span class="dim">대기 중 (자본금이 모이면 스스로)</span>'}</span>
          </div>
          <div class="row" style="margin-top:6px;gap:4px"><span class="dim small">특권${c.charterCd ? ` (${c.charterCd}주 뒤 변경)` : ''}:</span>
            ${Object.entries(CHARTERS).map(([k, ch]) => `<button class="btn xs ${c.charter === k ? 'on' : ''} ${c.charterCd && c.charter !== k ? 'off' : ''}" data-a="charter" data-id="${c.id}" data-v="${k}"${tip(ch.desc)}>${ch.name}</button>`).join('')}</div>
        </div>`;
      }
      h += '</div>';
    }
    h += `<h2 class="sec">설립 가능한 기업 <span class="dim">소속 건물 레벨 합 ${COMPANY_MIN_LEVELS} 이상 필요</span></h2><div class="cols3">`;
    for (const t in COMPANY_TYPES) {
      if (cos.some(c => c.type === t)) continue;
      const T = COMPANY_TYPES[t], ok = SIM.known(S, T.unlock);
      const free = SIM.freeIndustries(S, t), lv = free.reduce((a, b) => a + S.b[b].levels, 0);
      const cp = SIM.canFound(S, t, false), cs = SIM.canFound(S, t, true);
      h += `<div class="box ${ok ? '' : 'faint'}" style="margin:0"><div class="row"><b>${T.name}</b><span class="grow"></span><span class="small ${lv >= COMPANY_MIN_LEVELS ? 'good' : 'dim'}">Lv ${lv}</span></div>
        <p class="small dim">${T.ind.map(b => `${BUILDINGS[b].name}${SIM.companyOf(S, b) ? '(타사)' : ''}`).join(', ')}</p>
        <p class="small">번영 효과: ${T.bdesc}</p>
        ${ok ? `<div class="row" style="gap:4px;margin-top:4px">
          <button class="btn xs ${cp.ok ? 'pri' : 'off'}" data-a="found" data-t="${t}" data-v="0"${tip(cp.ok ? `민간 기업 설립: 투자 자금 ${money(cost)}` : cp.why)}>민간 설립</button>
          <button class="btn xs ${cs.ok ? '' : 'off'}" data-a="found" data-t="${t}" data-v="1"${tip(cs.ok ? `국영 기업 설립: 국고 ${money(cost)}` : cs.why)}>국영 설립</button>
          ${!cp.ok && !cs.ok ? `<span class="small warn">${cp.why}</span>` : ''}</div>` : `<p class="small dim">🔒 ${TECHS[T.unlock].name}</p>`}</div>`;
    }
    return h + '</div>';
  }

  /* ── 시장 ─────────────────────────────── */
  function market() {
    const st = S.stats;
    let h = '';
    if (V.selGood) h += goodDetail(V.selGood);
    h += `<div class="sub">${[['all', '전체'], ...GOOD_CATS].map(([k, n]) => `<button class="${V.marketCat === k ? 'on' : ''}" data-a="mcat" data-v="${k}">${n}</button>`).join('')}</div>`;
    const slots = SIM.mods(S).consSlots || 0, used = Object.keys(S.consTax).length;
    h += `<p class="note">가격은 수요와 공급으로 정해집니다(기준가의 25%~175%). 품귀(충족률 &lt; 100%)면 그 상품을 쓰는 건물의 생산이 줄고 생활 수준이 떨어집니다. 행을 누르면 생산자·소비자·해외 가격이 보입니다. 소비세 ${used}/${slots}칸.</p>`;
    h += `<div class="tblwrap"><table class="t"><tr><th>상품</th><th class="r">가격</th><th class="r">기준가 대비</th><th class="r">생산</th><th class="r">수입</th><th class="r">인구 소비</th><th class="r">산업 소비</th><th class="r">수출</th><th class="r">균형</th><th class="r">충족</th><th class="r">재고</th><th class="c">소비세</th><th class="c">수입 관세</th></tr>`;
    for (const g in GOODS) {
      if (V.marketCat !== 'all' && GOODS[g].cat !== V.marketCat) continue;
      if (!SIM.goodOk(S, g)) continue;
      const x = st.goods[g], r = S.prices[g] / GOODS[g].base, bal = x.sup - x.dem;
      h += `<tr class="click ${V.selGood === g ? 'sel' : ''}" data-a="good" data-g="${g}"><td class="n">${GOODS[g].name}</td><td class="r">${money(S.prices[g])}</td>
        <td class="r ${r > 1.25 ? 'bad' : r > 1.08 ? 'warn' : r < 0.8 ? 'info' : ''}">${pct(r)}</td>
        <td class="r">${f(x.prod)}</td><td class="r">${x.imp ? f(x.imp) : ''}</td><td class="r">${f(x.pop)}</td><td class="r">${f(x.bld)}</td><td class="r">${x.exp ? f(x.exp) : ''}</td>
        <td class="r ${bal >= 0 ? 'good' : 'bad'}">${sgn(bal)}</td><td class="r ${S.ratio[g] < 0.9 ? 'bad' : ''}">${pct(S.ratio[g])}</td><td class="r ${(x.cover || 0) < 1 ? 'warn' : (x.cover || 0) >= 7 ? 'info' : 'dim'}"${tip(`재고 ${f(x.stock || 0)}단위 = ${(x.cover || 0).toFixed(1)}주치 수요. 3주치보다 많으면 값이 내리고 적으면 오른다${PERISHABLE[g] ? `. 매주 ${pct(PERISHABLE[g], 0)} 부패` : ''}`)}>${(x.cover || 0).toFixed(1)}주</td>
        <td class="c"><button class="btn xs ${S.consTax[g] ? 'on' : ''}" data-a="constax" data-g="${g}"${tip('소비세: 인구가 살 때 가격 +' + pct(0.15 * TAX_LEVELS[S.taxLevel].mult) + ', 세수가 됨')}>${S.consTax[g] ? '부과' : '—'}</button></td>
        <td class="c">${(() => { const ov = (S.tariffOv || {})[g]; return `<button class="btn xs ${ov === 'protect' ? 'on' : ''}" data-a="tariff" data-g="${g}"${tip('누를 때마다 기본 → 보호(수입 관세 +25%p) → 면세 → 기본. 보호하면 국내 생산자가 유리하고, 면세면 싸게 들여온다.')}>${ov === 'protect' ? '보호' : ov === 'free' ? '면세' : '기본'}</button>`; })()}</td></tr>`;
    }
    h += '</table></div>';
    return h;
  }
  function goodDetail(g) {
    const st = S.stats, x = st.goods[g];
    const prod = [], cons = [];
    for (const id in S.b) {
      const l = S.b[id].last; if (!l) continue;
      if (l.out[g]) prod.push([BUILDINGS[id].name, l.out[g], id]);
      if (l.in[g]) cons.push([BUILDINGS[id].name, l.in[g], id]);
    }
    prod.sort((a, b) => b[1] - a[1]); cons.sort((a, b) => b[1] - a[1]);
    if (x.pop) cons.unshift(['인구 소비', x.pop]);
    const makers = Object.keys(BUILDINGS).filter(id => BUILDINGS[id].groups.some(gr => gr.pms.some(pm => pm.out && pm.out[g])));
    let h = `<div class="box"><h3>${GOODS[g].name} <span class="dim small">${money(S.prices[g])} (기준 ${money(GOODS[g].base)}) · 충족 ${pct(S.ratio[g])}</span><button class="btn xs" style="margin-left:auto" data-a="good" data-g="">닫기</button></h3>
      <div class="cols3"><div><b class="small">생산자</b>${prod.map(([n, v, id]) => `<p class="small">${id ? `<a class="info" style="cursor:pointer" data-a="bld" data-id="${id}">${n}</a>` : n} ${f(v)}</p>`).join('') || '<p class="small dim">없음</p>'}
        <p class="small dim">만드는 건물: ${makers.map(id => BUILDINGS[id].name).join(', ') || '없음(수입만 가능)'}</p></div>
      <div><b class="small">소비자</b>${cons.slice(0, 8).map(([n, v]) => `<p class="small">${n} ${f(v)}</p>`).join('') || '<p class="small dim">없음</p>'}</div>
      <div><b class="small">해외 가격 · 무역로 개설</b>`;
    const ns = Object.keys(NATIONS).map(n => [n, SIM.foreignPrice(S, n, g)]).sort((a, b) => a[1] - b[1]);
    for (const [n, fp] of ns) {
      const N = S.nations[n], blocked = N.embargo || N.aiEmbargo, ci = SIM.tradeCap(S, n, g, 'imp'), ce = SIM.tradeCap(S, n, g, 'exp');
      const ban = (N.bans || {})[g] > S.week;
      h += `<p class="small row" style="gap:4px"><span class="grow">${NATIONS[n].name} <span class="${fp < S.prices[g] ? 'good' : 'bad'}">${money(fp)}</span> <span class="dim"${tip('주간 무역 여력: 이 나라가 팔 수 있는 양 / 사 갈 수 있는 양. 여력을 많이 쓸수록 값이 오르거나(수입) 내린다(수출).')}>여력 ${ci}/${ce}</span>${ban ? ' <span class="bad">수출 통제</span>' : ''}</span>
        ${blocked ? '<span class="bad">금수</span>' : ci <= 0 ? `<span class="dim small">팔 물량 없음</span> <button class="btn xs" data-a="route" data-g="${g}" data-n="${n}" data-d="exp">수출</button>` : `<button class="btn xs" data-a="route" data-g="${g}" data-n="${n}" data-d="imp"${tip(`수입: 주 ${TRADE_UNIT} 단위, 운송비 10%, 관세 ${pct(SIM.mods(S).tarImp * SIM.treatyTariffMult(S, n))}`)}>수입</button><button class="btn xs" data-a="route" data-g="${g}" data-n="${n}" data-d="exp"${tip(`수출: 주 ${TRADE_UNIT} 단위, 상대 관세 ${pct(NATIONS[n].tariff * SIM.treatyTariffMult(S, n))}`)}>수출</button>`}</p>`;
    }
    h += '</div></div></div>';
    return h;
  }

  /* ── 무역 ─────────────────────────────── */
  function trade() {
    const st = S.stats, m = SIM.mods(S);
    let h = `<div class="box"><div class="kv"><span class="k">수송선</span><span class="${st.convoyDem > st.convoySup ? 'bad' : ''}">${f(st.convoyDem)} 사용 / ${f(st.convoySup)}</span>
      <span class="k">관세</span><span>수입 ${pct(m.tarImp || 0)} · 수출 ${pct(m.tarExp || 0)} <span class="dim">(무역 정책 법)</span></span>
      <span class="k">관세 수입</span><span>${money(st.budget.inc['관세'])}/주</span></div>
      <p class="note">무역로 1레벨 = 주 ${TRADE_UNIT}단위, 수송선 1척(무역 협정·관세 동맹 상대는 0.5척). 상인은 손해를 8주 연속 보면 무역로를 줄입니다.</p></div>`;
    h += `<h2 class="sec">무역로 <span class="dim">${S.routes.length}개</span></h2>`;
    if (!S.routes.length) h += '<p class="note">아직 무역로가 없습니다. 아래 추천이나 시장 탭의 상품 상세에서 여세요.</p>';
    else {
      h += `<div class="tblwrap"><table class="t"><tr><th>상품</th><th>상대국</th><th>방향</th><th class="r">레벨</th><th class="r">물량/여력</th><th class="r">국내가</th><th class="r">해외가</th><th class="r">주간 이윤</th><th></th></tr>`;
      for (const rt of S.routes) {
        const N = S.nations[rt.nation];
        h += `<tr><td class="n">${GOODS[rt.good].name}</td><td>${NATIONS[rt.nation].name}${N.embargo || N.aiEmbargo ? ' <span class="bad">금수</span>' : ''}</td><td class="${rt.dir === 'imp' ? 'info' : 'gold'}">${rt.dir === 'imp' ? '수입' : '수출'}</td>
          <td class="r">${rt.level}</td><td class="r ${rt.capped ? 'warn' : ''}"${tip(rt.capped ? '상대국 무역 여력이 모자라 물량이 줄었습니다' : '주간 물량 / 상대국 여력')}>${f(rt.q || 0)}<span class="dim">/${f(rt.cap == null ? 0 : rt.cap)}</span></td><td class="r">${money(S.prices[rt.good])}</td><td class="r">${money(rt.fp || SIM.foreignPrice(S, rt.nation, rt.good))}</td>
          <td class="r ${(rt.profit || 0) >= 0 ? 'good' : 'bad'}">${money(rt.profit || 0)}</td>
          <td><button class="btn xs" data-a="rlv" data-id="${rt.id}" data-d="1">+</button> <button class="btn xs" data-a="rlv" data-id="${rt.id}" data-d="-1">−</button> <button class="btn xs danger" data-a="rlv" data-id="${rt.id}" data-d="-999">✕</button></td></tr>`;
      }
      h += '</table></div>';
    }
    // 추천
    const imp = [], exp = [];
    for (const g in GOODS) {
      if (!SIM.goodOk(S, g)) continue;
      const dp = S.prices[g];
      let bi = null, be = null;
      for (const n in NATIONS) {
        const N = S.nations[n]; if (N.embargo || N.aiEmbargo) continue;
        const fp = SIM.foreignPrice(S, n, g), tm = SIM.treatyTariffMult(S, n), ci = SIM.tradeCap(S, n, g, 'imp');
        const tr = N.treaties.customs ? 0.05 : 0.1;
        const mi = dp - fp * (1 + tr) - dp * (m.tarImp || 0) * tm;
        const me = fp * (1 - NATIONS[n].tariff * tm) - dp - fp * tr - dp * (m.tarExp || 0) * tm;
        if (ci > 0 && (!bi || mi > bi[1])) bi = [n, mi];
        if (!be || me > be[1]) be = [n, me];
      }
      if (bi && bi[1] > 0) imp.push([g, ...bi]);
      if (be && be[1] > 0 && st.goods[g].sup > st.goods[g].dem) exp.push([g, ...be]);
    }
    imp.sort((a, b) => b[2] / GOODS[b[0]].base - a[2] / GOODS[a[0]].base); exp.sort((a, b) => b[2] / GOODS[b[0]].base - a[2] / GOODS[a[0]].base);
    const sug = (list, d) => list.slice(0, 8).map(([g, n, mg]) => `<p class="small row" style="gap:6px"><span class="grow"><span class="info">${GOODS[g].name}</span> · ${NATIONS[n].name} <span class="good">+${money(mg)}/단위</span></span><button class="btn xs" data-a="route" data-g="${g}" data-n="${n}" data-d="${d}">개설</button></p>`).join('') || '<p class="small dim">지금은 남는 장사가 없습니다.</p>';
    h += `<div class="cols2"><div><h2 class="sec">수입 추천 <span class="dim">국내가가 비싼 상품</span></h2>${sug(imp, 'imp')}</div><div><h2 class="sec">수출 추천 <span class="dim">남아도는 상품</span></h2>${sug(exp, 'exp')}</div></div>`;
    h += worldResources();
    return h;
  }

  function worldResources() {
    const ns = Object.keys(NATIONS);
    const cell = v => { const [, ln, lc] = SIM.resLevel(v); const dots = v >= 1.45 ? '●●●' : v >= 1.1 ? '●●○' : v >= 0.75 ? '●○○' : v >= 0.35 ? '◐○○' : v > 0.01 ? '·' : '—'; return `<td class="c ${lc}"${tip(ln + ' (' + v.toFixed(2) + ')')}>${dots}</td>`; };
    let h = `<h2 class="sec">세계 자원 분포 <span class="dim">세계 평균 = ●○○ · 우리 열은 시작 기준량 대비</span></h2>
      <p class="note">자원은 나라마다 고르지 않게 흩어져 있습니다. 부존량이 많은 나라는 그 원자재를 싸게 많이 팔고, 없는 나라는 아예 팔지 못합니다. 무역 협정·관세 동맹을 맺으면 상대의 무역 여력이 +30%/+60% 늘어납니다.</p>
      <div class="tblwrap"><table class="t"><tr><th>자원</th><th class="c gold">${esc(S.name)}</th>${ns.map(n => `<th class="c" style="color:${NATIONS[n].color}">${NATIONS[n].name.split(' ')[0]}</th>`).join('')}</tr>`;
    for (const k of ['arable', 'plantation', 'forest', 'fish', 'coal', 'iron', 'sulfur', 'lead', 'gold', 'oil']) {
      h += `<tr><td class="n">${RESOURCES[k]}</td>${cell(SIM.homeLevel(S, k))}${ns.map(n => cell(S.nations[n].res ? (S.nations[n].res[k] || 0) : 1)).join('')}</tr>`;
    }
    h += `<tr><td colspan="${ns.length + 2}" class="dim small">작물 (기후)</td></tr>`;
    for (const c in CROP_NAMES) {
      const homeOk = c === 'cotton' ? S.res.arable > 0 : S.res.plantation > 0;
      h += `<tr><td class="n">${CROP_NAMES[c]}</td><td class="c ${homeOk ? 'good' : 'bad'}">${homeOk ? '○' : '—'}</td>${ns.map(n => { const ok = (S.nations[n].crops || []).includes(c); return `<td class="c ${ok ? 'good' : 'faint'}">${ok ? '○' : '—'}</td>`; }).join('')}</tr>`;
    }
    h += '</table></div>';
    h += `<h2 class="sec">원자재 주요 공급처 <span class="dim">주간 수출 여력이 큰 순</span></h2><div class="cols3">`;
    for (const g in RAW_GOODS) {
      if (!SIM.goodOk(S, g)) continue;
      const top = ns.map(n => [n, SIM.tradeCap(S, n, g, 'imp')]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
      const x = S.stats.goods[g];
      h += `<div class="small"><a class="info" style="cursor:pointer" data-a="good" data-g="${g}">${GOODS[g].name}</a> <span class="dim">국내 ${f(x.prod)}/수요 ${f(x.dem)}</span><br>${top.map(([n, c]) => `${NATIONS[n].name.split(' ')[0]} ${c}`).join(' · ') || '<span class="bad">파는 나라 없음</span>'}</div>`;
    }
    return h + '</div>';
  }

  /* ── 인구 ─────────────────────────────── */
  function pops() {
    const st = S.stats;
    let h = `<div class="cols2"><div class="box"><div class="kv">
      <span class="k">인구</span><span>${f(S.pop)} <span class="dim">(${sgn((S.popGrowth || 0) * 100, x => x.toFixed(2))}%/년)</span></span>
      <span class="k">노동 인구</span><span>${f(st.W)} <span class="dim">(인구의 ${pct(st.W / S.pop)})</span></span>
      <span class="k">고용</span><span>${f(st.employed)} (${pct(st.employed / st.W)})</span>
      <span class="k">자급농</span><span>${f(st.peasants)} <span class="dim">— 농지 여유가 있을 때만 자급</span></span>
      <span class="k">실업자</span><span class="${st.unemployed ? 'bad' : ''}">${f(st.unemployed)} (${pct(st.unemployed / st.W, 1)})</span>
      <span class="k">임금 수준</span><span>×${S.wageIdx.toFixed(2)} → ×${st.wageTarget.toFixed(2)} <span class="dim">(민간 부가가치와 노동 시장에 따라)</span></span>
      <span class="k">문해율</span><span>${pct(S.literacy)} → 목표 ${pct(S.litTarget || 0)}</span>
      <span class="k">보건</span><span>${f(st.healthSup || 0)}/${f(st.healthDem || 0)} <span class="dim">(병원 · 충족 ${pct(Math.min(1, S._healthR || 0))})</span></span>
      <span class="k">교육</span><span>${f(st.eduSup || 0)}/${f(st.eduDem || 0)} <span class="dim">(학교 · 충족 ${pct(Math.min(1, S._eduR || 0))})</span></span>
    </div></div><div class="box">`;
    for (const s of ['lower', 'middle', 'upper']) {
      h += `<p><b>${STRATA[s]}</b> 생활 수준 <span class="${cls(st.sol[s], 15, 7)}">${st.sol[s].toFixed(1)}</span> <span class="dim small">· 세율 ${pct(st.taxRate[s])} · 소비 ${money(st.spend[s])}/주</span></p>`;
      const nu = st.needUse[s] || {};
      h += '<div class="row small" style="gap:4px 10px;margin-bottom:6px">' + NEEDS.filter(n => nu[n.id] != null).map(n => `<span${tip(n.name + ' 충족 ' + pct(nu[n.id]))} class="${nu[n.id] < 0.85 ? 'bad' : nu[n.id] < 0.97 ? 'warn' : 'dim'}">${n.name} ${pct(nu[n.id])}</span>`).join('') + '</div>';
    }
    h += `<p class="note">생활 수준은 실제로 손에 넣은 소비량(기준가 환산)으로 정해집니다. 품귀 상품이 있으면 떨어집니다.</p></div></div>`;
    h += `<h2 class="sec">직업</h2><div class="tblwrap"><table class="t"><tr><th>직업</th><th>계층</th><th class="r">노동자</th><th class="r">인구</th><th class="r">1인 주급</th><th class="r">임금 프리미엄</th><th class="r">생활 수준</th><th class="r">자격 한도</th></tr>`;
    for (const p in PROFS) {
      const w = st.workers[p] || 0;
      const per = w > 0 ? st.income[p] / w : 0;
      const capv = st.cap[p];
      h += `<tr><td class="n">${PROFS[p].name}</td><td class="dim">${STRATA[PROFS[p].strata]}</td><td class="r">${f(w)}</td><td class="r">${f(w * POP_PER_WORKER)}</td><td class="r">${w ? money(per) : ''}</td><td class="r ${((S.wpP || {})[p] || 1) > 1.05 ? 'good' : ((S.wpP || {})[p] || 1) < 0.97 ? 'bad' : 'dim'}">${PROFS[p].wage ? '×' + ((S.wpP || {})[p] || 1).toFixed(2) : ''}</td>
        <td class="r ${st.solP[p] == null ? '' : cls(st.solP[p], 15, 7)}">${st.solP[p] == null ? '' : st.solP[p].toFixed(1)}</td>
        <td class="r ${capv != null && w >= capv * 0.98 ? 'warn' : 'dim'}">${capv != null ? f(capv) : ''}</td></tr>`;
    }
    h += '</table></div><p class="note">자격 한도: 문해율이 높을수록 사무원·관료·기술자·학자·장교·기계공을 더 많이 구할 수 있습니다. 한도에 닿으면(주황색) 그 직업이 필요한 건물이 사람을 다 못 채웁니다.</p>';
    return h;
  }

  /* ── 거시 지표 ────────────────────────── */
  function growthYoY() {
    const H = S.hist; if (H.length < 14) return 0;
    const a = H[H.length - 1], b = H[H.length - 14];
    return ((a.rgdp || a.gdp) / Math.max(1, (b.rgdp || b.gdp))) - 1;
  }
  function stackBar(parts, colors) {
    const tot = parts.reduce((a, p) => a + Math.max(0, p[1]), 0) || 1;
    return `<div style="display:flex;height:16px;border-radius:8px;overflow:hidden;background:#333c40;margin:6px 0">${parts.map((p, i) => `<i style="width:${(Math.max(0, p[1]) / tot * 100).toFixed(2)}%;background:${colors[i]}"${tip(p[0] + ' ' + money(p[1]) + ' (' + pct(Math.max(0, p[1]) / tot, 1) + ')')}></i>`).join('')}</div>
      <div class="row small" style="gap:4px 12px">${parts.map((p, i) => `<span><span style="color:${colors[i]}">■</span> ${p[0]} ${money(p[1])} <span class="dim">${pct(Math.max(0, p[1]) / tot)}</span></span>`).join('')}</div>`;
  }
  function macro() {
    const st = S.stats, E = st.expend || {}, SE = st.sectors || {};
    const g = growthYoY();
    const recentBk = (S.bkLog || []).filter(x => x.w > S.week - 260);
    let h = `<div class="cols2"><div class="box"><h3>국내총생산 (부가가치 기준)</h3><div class="kv">
      <span class="k">명목 GDP</span><span><b>${money(st.gdp)}</b>/년 <span class="dim">(총매출 기준 ${money(st.gdpGross || 0)})</span></span>
      <span class="k">실질 GDP</span><span>${money(st.realGdp || st.gdp)} <span class="dim">(1840년 물가)</span></span>
      <span class="k">실질 성장률</span><span class="${g >= 0.02 ? 'good' : g < 0 ? 'bad' : ''}">${sgn(g * 100, x => x.toFixed(1))}%/년</span>
      <span class="k">1인당</span><span>${money(st.gdp / S.pop)}</span>
      <span class="k">물가 지수</span><span>${f(S.cpi || 100)} (${sgn((S.inflation || 0) * 100, x => x.toFixed(1))}%/년)</span>
    </div><h2 class="sec" style="margin-top:12px">산업별</h2>${stackBar(Object.keys(GDP_SECTORS).map(k => [GDP_SECTORS[k], SE[k] || 0]), ['#7ccb6a', '#c9a06c', '#ff9f5a', '#66b9ff', '#b892ff'])}</div>
    <div class="box"><h3>지출 측면</h3>${stackBar([['소비', E.C || 0], ['투자', Math.max(0, E.I || 0)], ['정부 구매', E.G || 0], ['순수출', Math.max(0, E.NX || 0)]], ['#f4c862', '#5fd497', '#b892ff', '#66b9ff'])}
      <div class="kv small" style="margin-top:8px"><span class="k">소비</span><span>${money(E.C || 0)} <span class="dim">(가계 지출 + 자급 식량 + 헌금)</span></span>
      <span class="k">투자</span><span>${money(E.I || 0)} <span class="dim">(건설 + 재고 변화 ${money((st.invChange || 0) * 52)})</span></span>
      <span class="k">순수출</span><span class="${(E.NX || 0) >= 0 ? 'good' : 'bad'}">${money(E.NX || 0)}</span>
      <span class="k">투자되지 않은 저축</span><span class="dim">${money(st.gdp - (E.C || 0) - (E.I || 0) - (E.G || 0) - (E.NX || 0))} <span>(가계·기업이 모았지만 아직 건설에 쓰지 않은 돈, 세금 잉여 등)</span></span></div></div></div>`;
    // 노동 시장
    h += `<h2 class="sec">직업별 노동 시장 <span class="dim">빈 일자리가 3%를 넘으면 그 직업 임금이 오르고, 실업자가 많으면 비숙련 임금이 내린다</span></h2>
      <div class="tblwrap"><table class="t"><tr><th>직업</th><th class="r">구인</th><th class="r">고용</th><th class="r">빈 일자리</th><th class="r">임금 프리미엄</th><th class="r">주급</th><th class="r">자격 한도</th></tr>`;
    for (const p of WORKER_PROFS) {
      if (PROFS[p].strata === 'upper') continue;
      const want = (st.wantP || {})[p] || 0, got = (st.workers || {})[p] || 0, vac = (st.vacP || {})[p] || 0, wp = (S.wpP || {})[p] || 1;
      if (want < 1 && got < 1) continue;
      h += `<tr><td class="n">${PROFS[p].name}</td><td class="r">${f(want)}</td><td class="r">${f(got)}</td><td class="r ${vac > 0.03 ? 'bad' : 'dim'}">${pct(vac, 1)}</td>
        <td class="r ${wp > 1.05 ? 'good' : wp < 0.97 ? 'bad' : ''}">×${wp.toFixed(2)}</td><td class="r">${money(BASE_WAGE * S.wageIdx * PROFS[p].wage * wp)}</td><td class="r dim">${st.cap[p] != null ? f(st.cap[p]) : '—'}</td></tr>`;
    }
    h += '</table></div>';
    // 기업 재무
    const firms = Object.keys(S.b).filter(id => S.b[id].fin && S.b[id].levels && !SIM.isState(id)).map(id => { const b = S.b[id], v = SIM.ownershipValue(S, id) * b.levels; return [id, b.fin, v]; })
      .sort((a, b) => b[1].debt / b[2] - a[1].debt / a[2]);
    h += `<h2 class="sec">기업 재무 <span class="dim">새 레벨은 가치의 ${pct(FIRM_LEVERAGE)}를 빌려 짓고, 부채가 가치를 넘은 채 적자가 26주 이어지면 1레벨이 파산</span></h2>
      <div class="box"><div class="kv"><span class="k">기업 부채 합계</span><span>${money(st.firmDebt || 0)} <span class="dim">(GDP의 ${pct((st.firmDebt || 0) / Math.max(1, st.gdp), 1)})</span></span>
      <span class="k">기업 현금 합계</span><span>${money(st.firmCash || 0)}</span>
      <span class="k">기업 대출 금리</span><span>기준 금리 ${pct(S.rateEff || 0, 1)} + 가산 ${pct(FIRM_SPREAD + (SIM.mods(S).firmSpread || 0), 1)} + 부채 위험</span>
      <span class="k">파산</span><span class="${recentBk.length > 5 ? 'bad' : ''}">최근 5년 ${recentBk.length}건 · 누적 ${S.bankruptcies || 0}건</span></div></div>
      <div class="tblwrap"><table class="t"><tr><th>건물</th><th class="r">레벨</th><th class="r">가치</th><th class="r">부채</th><th class="r">부채 비율</th><th class="r">현금</th><th class="r">금리</th><th class="r">자금난</th></tr>
      ${firms.slice(0, 12).map(([id, F, v]) => `<tr class="click" data-a="bld" data-id="${id}"><td class="n">${BUILDINGS[id].name}</td><td class="r">${S.b[id].levels}</td><td class="r">${money(v)}</td><td class="r">${money(F.debt)}</td>
        <td class="r ${F.debt / v > 0.8 ? 'bad' : F.debt / v > 0.5 ? 'warn' : ''}">${pct(F.debt / v)}</td><td class="r">${money(F.cash)}</td><td class="r">${pct(F.rate || 0, 1)}</td><td class="r ${(F.distress || 0) > 0 ? 'bad' : 'dim'}">${F.distress ? F.distress + '주' : '—'}</td></tr>`).join('')}</table></div>`;
    // 재고
    const inv = Object.keys(GOODS).filter(g2 => SIM.goodOk(S, g2) && st.goods[g2].dem > 1).map(g2 => [g2, st.goods[g2]]);
    h += `<h2 class="sec">재고 <span class="dim">목표 ${STOCK_TARGET_WEEKS}주치, 최대 ${STOCK_MAX_WEEKS}주치 · 식품은 상한다</span></h2><div class="cols3">
      ${inv.map(([g2, x]) => `<div class="small row" style="gap:6px"><a class="info" style="cursor:pointer;min-width:64px" data-a="good" data-g="${g2}">${GOODS[g2].name}</a><span class="grow">${bar(Math.min(1, (x.cover || 0) / STOCK_MAX_WEEKS), (x.cover || 0) < 1 ? 'bad' : (x.cover || 0) > 6 ? 'info' : '')}</span><span class="dim">${(x.cover || 0).toFixed(1)}주</span></div>`).join('')}</div>`;
    return h;
  }

  /* ── 종교 ─────────────────────────────── */
  function faithBar(F, h = 14) {
    return `<div style="display:flex;height:${h}px;border-radius:${h / 2}px;overflow:hidden;background:#333c40">${Object.keys(FAITHS).map(f => `<i style="width:${((F[f] || 0) * 100).toFixed(2)}%;background:${FAITHS[f].color}"${tip(FAITHS[f].name + ' ' + pct(F[f] || 0, 1))}></i>`).join('')}</div>`;
  }
  function religion() {
    if (!S.faithNat) return '<p class="note">종교 자료가 없습니다.</p>';
    const N = S.faithNat, m = SIM.mods(S), st = S.stats;
    const T = S.tension || 0;
    let h = `<div class="cols2"><div class="box"><h3>나라의 신앙</h3>${faithBar(N, 18)}
      <div class="row small" style="margin:6px 0 8px;gap:4px 12px">${Object.keys(FAITHS).map(f => `<span><span style="color:${FAITHS[f].color}">${FAITHS[f].icon}</span> ${FAITHS[f].name} <b>${pct(N[f] || 0, 1)}</b></span>`).join('')}</div>
      <div class="kv">
        <span class="k">신앙심</span><span>${pct(S.piety || 0)} <span class="dim">→ ${pct(S.pietyTarget || 0)} (문해율·도시 고용이 높을수록 옅어짐)</span></span>
        <span class="k">종교 긴장</span><span class="${T > 0.25 ? 'bad' : T > 0.15 ? 'warn' : 'good'}">${pct(T)} <span class="dim">(안정도 −${(T * 20).toFixed(1)})</span></span>
        <span class="k">종교계 영향력</span><span>${pct(S.clout.devout || 0, 1)} <span class="dim">(신자 비율 × 신앙심)</span></span>
        <span class="k">국교 · 관용</span><span>${LAWS.church.opts[S.laws.church].name} · ${LAWS.tolerance.opts[S.laws.tolerance].name} <a class="info small" style="cursor:pointer" data-a="tab" data-v="laws">법 바꾸기</a></span>
        <span class="k">소수 신자 차별</span><span class="${(m.discrim || 0) > 0 ? 'warn' : 'good'}">${(m.discrim || 0) > 0 ? `생활 수준 −${m.discrim} (개혁파·월광 교단, 민간 신앙은 30%)` : '없음'}</span>
      </div></div>
      <div class="box"><h3>교회 재산</h3><div class="kv">
        <span class="k">재산</span><span class="gold">${money(S.church || 0)}</span>
        <span class="k">십일조·헌금</span><span>+${money(st.tithe || 0)}/주 <span class="dim">(하층·중산층 소비에서, 국교면 많고 세속주의면 적음)</span></span>
        <span class="k">교회 지출</span><span>${money(S.churchSpend || 0)}/주 <span class="dim">— 자선 ${money((S.churchSpend || 0) / 2)} (자급농·실업자 소득) · 종교 교육 ${f((S.churchSpend || 0) / 50)} 교육력</span></span>
      </div>
      <p class="note">교회는 재산의 3%를 매주 자선과 종교 교육에 씁니다. 교회 재산을 몰수하면 국고는 크게 늘지만 종교계가 격분하고 신앙심이 떨어집니다(20년에 한 번).</p>
      <div class="row" style="margin-top:6px"><button class="btn danger sm" data-a="confiscate" ${(S.confiscatedAt || -9999) > S.week - 1040 ? 'disabled' : ''}>교회 재산 몰수 (${money((S.church || 0) * 0.8)})</button></div></div></div>`;
    // 신앙별 카드
    h += `<h2 class="sec">신앙</h2><div class="cols3">`;
    for (const fk in FAITHS) {
      const F = FAITHS[fk], sh = N[fk] || 0, nat = Object.keys(NATION_FAITH).filter(n => NATION_FAITH[n] === fk).map(n => NATIONS[n].name.split(' ')[0]);
      h += `<div class="box" style="margin:0;border-left:4px solid ${F.color}"><div class="row"><b style="color:${F.color}">${F.icon} ${F.name}</b><span class="grow"></span><b>${pct(sh, 1)}</b></div>
        <p class="small dim">${F.desc}</p><p class="small">효과: ${F.edesc}</p>${nat.length ? `<p class="small dim">같은 신앙: ${nat.join(', ')}</p>` : ''}</div>`;
    }
    h += '</div>';
    // 정책
    h += `<h2 class="sec">종교 정책</h2><div class="cols2"><div class="box"><b>교회 보조금</b> <span class="gold small">${CHURCH_SUBSIDY[S.churchSub || 0]}</span>
      <div class="row" style="gap:4px;margin:6px 0">${CHURCH_SUBSIDY.map((n, i) => `<button class="btn xs ${S.churchSub === i ? 'on' : ''}" data-a="churchsub" data-v="${i}">${n}</button>`).join('')}</div>
      <p class="small dim">단계당 신앙심 목표 +4%p, 안정도 +1, 종교계 +1, 지식인 −0.5. 비용 ${money(S.pop * 0.00012)}/주 × 단계</p></div>
      <div class="box"><b>선교 지원</b> <span class="dim small">${money(MISSION_COST)}, ${MISSION_WEEKS}주, 동시에 2곳</span>
      <div class="row small" style="gap:4px;margin:6px 0">${S.regions.map((g, i) => `<button class="btn xs ${V.misReg === i ? 'on' : ''}" data-a="misreg" data-v="${i}">${esc(g.name)}</button>`).join('')}</div>
      <div class="row small" style="gap:4px;margin-bottom:6px">${Object.keys(FAITHS).filter(f => f !== 'secular').map(f => `<button class="btn xs ${V.misFaith === f ? 'on' : ''}" data-a="misfaith" data-v="${f}">${FAITHS[f].icon} ${FAITHS[f].name}</button>`).join('')}
        <button class="btn xs pri" data-a="mission">선교 시작</button></div>
      ${S.missions.length ? S.missions.map(mm => `<p class="small">• ${esc(S.regions[mm.reg].name)} — ${FAITHS[mm.faith].name} 선교 <span class="dim">${mm.left}주 남음</span></p>`).join('') : '<p class="small dim">진행 중인 선교 없음</p>'}</div></div>`;
    // 지역별
    h += `<h2 class="sec">지역별 신앙 <span class="dim">긴장이 30%를 넘는 지역에서는 종파 충돌이 일어날 수 있음</span></h2><div class="tblwrap"><table class="t"><tr><th>지역</th><th style="min-width:160px">구성</th><th>주 신앙</th><th class="r">무종교</th><th class="r">긴장</th><th class="r">차별 손실</th></tr>`;
    for (const g of S.regions) {
      const mf = SIM.majorFaith(g), d = (m.discrim || 0) * SIM.minorityShare(g);
      h += `<tr><td class="n">${esc(g.name)}</td><td>${faithBar(g.faith, 10)}</td><td style="color:${FAITHS[mf].color}">${FAITHS[mf].icon} ${FAITHS[mf].name} ${pct(g.faith[mf])}</td>
        <td class="r">${pct(g.faith.secular || 0)}</td><td class="r ${(g.tension || 0) > 0.3 ? 'bad' : (g.tension || 0) > 0.18 ? 'warn' : ''}">${pct(g.tension || 0)}</td><td class="r ${d > 0.3 ? 'warn' : 'dim'}">${d > 0.01 ? '생활 수준 −' + d.toFixed(1) : '—'}</td></tr>`;
    }
    return h + '</table></div>';
  }

  /* ── 정치 ─────────────────────────────── */
  // '없음'처럼 짧은 법 이름은 법 묶음 이름을 붙인다
  const lawName = (g, o) => { const n = LAWS[g].opts[o].name; return n.length <= 2 || n.includes('없음') ? `${LAWS[g].name} ${n}` : n; };
  const apprLabel = a => a >= 5 ? ['열광', 'good'] : a >= 2 ? ['만족', 'good'] : a > -2 ? ['중립', ''] : a > -5 ? ['불만', 'warn'] : ['격노', 'bad'];
  function politics() {
    let h = `<div class="cols2"><div class="box"><div class="kv">
      <span class="k">정당성</span><span class="${cls(S.legitimacy, 50, 25)}">${S.legitimacy}</span>
      <span class="k">안정도</span><span class="${cls(S.stability, 60, 30)}">${S.stability.toFixed(1)} <span class="dim">→ ${(S.stabTarget || 0).toFixed(0)}</span></span>
      <span class="k">정부 구성 변경</span><span>${S.govCooldown > 0 ? `<span class="warn">${S.govCooldown}주 뒤 가능</span>` : '가능'}</span>
    </div></div><div class="box note">
      이익 집단의 <b>영향력</b>은 구성원 수·재산·투표권(권력 분배 법)으로 정해집니다. <b>지지도</b>는 현재 법에 대한 선호, 정부 참여 여부, 구성원 생활 수준으로 정해집니다.
      정부에 참여시키면 지지도 +2, 정당성 = 정부 참여 집단 영향력 합. 영향력 큰 집단이 화나면 안정도가 떨어집니다.</div></div>
      <div class="cols2">`;
    const igs = Object.keys(IGS).sort((a, b) => S.clout[b] - S.clout[a]);
    for (const ig of igs) {
      const I = IGS[ig], a = S.approval[ig], [al, ac] = apprLabel(a);
      const likes = [], dislikes = [];
      for (const g in LAWS) {
        const pref = (LAWS[g].opts[S.laws[g]].ig || {})[ig] || 0;
        if (pref > 0) likes.push(lawName(g, S.laws[g])); else if (pref < 0) dislikes.push(lawName(g, S.laws[g]));
      }
      const wants = [];
      for (const g in LAWS) for (const o in LAWS[g].opts) if (o !== S.laws[g] && ((LAWS[g].opts[o].ig || {})[ig] || 0) >= 2) wants.push(lawName(g, o));
      h += `<div class="box ig" style="border-left-color:${I.color}">
        <div class="row"><span class="nm" style="color:${I.color}">${I.name}</span><span class="chip ${ac}">${al} ${a > 0 ? '+' : ''}${a}</span>
          <span class="grow"></span><button class="btn sm ${S.gov[ig] ? 'on' : ''}" data-a="gov" data-ig="${ig}" ${S.govCooldown > 0 ? 'disabled' : ''}>${S.gov[ig] ? '정부 참여 중' : '정부에 참여'}</button></div>
        <div class="row small" style="margin:4px 0"><span class="dim">영향력 ${pct(S.clout[ig], 1)}</span><span class="grow">${bar(S.clout[ig] * 2, 'gold')}</span></div>
        <p class="small"><span class="good">좋아함</span> ${likes.join(', ') || '—'}</p>
        <p class="small"><span class="bad">싫어함</span> ${dislikes.join(', ') || '—'}</p>
        <p class="small dim">바라는 개혁: ${wants.join(', ') || '—'}</p></div>`;
    }
    h += '</div>';
    return h;
  }

  /* ── 법 ───────────────────────────────── */
  function laws() {
    let h = '';
    if (S.enacting) {
      const E = S.enacting, o = LAWS[E.g].opts[E.o];
      const ch = SIM.lawChance(S, E.g, E.o);
      h += `<div class="box"><div class="row"><b>제정 중: ${LAWS[E.g].name} → <span class="info">${o.name}</span></b><span class="grow"></span><button class="btn sm danger" data-a="lawcancel">철회</button></div>
        <div style="margin:6px 0">${bar(E.prog / 100, 'info tall')}</div>
        <p class="small">${E.prog.toFixed(0)}% · 다음 고비(25/50/75%) 통과 확률 <b class="${cls(ch, 0.6, 0.35)}">${pct(ch)}</b> · 교착 ${E.stalls}/3 <span class="dim">(정당성이 높을수록 빠름)</span></p></div>`;
    }
    h += '<p class="note">법을 누르면 효과와 이익 집단 반응이 보입니다. 한 번에 한 법만 제정할 수 있고, 제정 중 25·50·75% 고비마다 통과 판정을 받습니다(3번 교착하면 부결).</p>';
    for (const g in LAWS) {
      const L = LAWS[g];
      h += `<div class="law"><div class="lg">${L.name}</div><div><div class="opts">`;
      for (const o in L.opts) {
        const O = L.opts[o], cur = S.laws[g] === o, ok = SIM.lawOk(S, g, o), en = S.enacting && S.enacting.g === g && S.enacting.o === o;
        const pick = V.selLaw && V.selLaw.g === g && V.selLaw.o === o;
        h += `<button class="lawopt ${cur ? 'cur' : ''} ${ok ? '' : 'lock'} ${en ? 'enact' : ''} ${pick ? 'pick' : ''}" data-a="lawpick" data-g="${g}" data-o="${o}"${tip(O.desc || '')}>${ok ? '' : '🔒 '}${O.name}</button>`;
      }
      h += '</div>';
      if (V.selLaw && V.selLaw.g === g) h += lawPreview(g, V.selLaw.o);
      h += '</div></div>';
    }
    return h;
  }
  function lawPreview(g, o) {
    const O = LAWS[g].opts[o], cur = S.laws[g] === o, ok = SIM.lawOk(S, g, o);
    const reacts = Object.keys(IGS).map(ig => [ig, (O.ig || {})[ig] || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    const ch = SIM.lawChance(S, g, o);
    let h = `<div class="box" style="margin-top:6px"><p><b>${O.name}</b> — ${O.desc || '특별한 효과 없음'}</p>
      <p class="small">${reacts.map(([ig, v]) => `<span class="chip ${v > 0 ? 'good' : 'bad'}" style="margin:2px">${IGS[ig].name} ${v > 0 ? '+' : ''}${v}${S.gov[ig] ? ' ★' : ''} <span class="dim">${pct(S.clout[ig])}</span></span>`).join('') || '<span class="dim">이익 집단 반응 없음</span>'}</p>`;
    if (cur) h += '<p class="small gold">현재 시행 중인 법입니다.</p>';
    else if (!ok) h += `<p class="small bad">${TECHS[O.unlock].name} 기술이 필요합니다.</p>`;
    else h += `<div class="row" style="margin-top:6px"><button class="btn pri" data-a="enact" data-g="${g}" data-o="${o}" ${S.enacting ? 'disabled' : ''}>제정 시작</button>
      <span class="small">고비마다 통과 확률 <b class="${cls(ch, 0.6, 0.35)}">${pct(ch)}</b> <span class="dim">(★ 정부 참여 집단의 찬반이 더 크게 반영)</span></span>${S.enacting ? '<span class="small warn">다른 법을 제정 중입니다</span>' : ''}</div>`;
    return h + '</div>';
  }

  /* ── 기술 ─────────────────────────────── */
  function tech() {
    const st = S.stats;
    let h = '<div class="box">';
    if (S.research) {
      const c = SIM.techCost(S, S.research), left = Math.max(0, c - S.researchProg);
      h += `<div class="row"><b>연구 중: <span class="gold">${TECHS[S.research].name}</span></b><span class="dim small">${f(S.researchProg)}/${f(c)} · 약 ${Math.ceil(left / Math.max(1, st.innovation))}주 남음</span></div><div style="margin:6px 0">${bar(S.researchProg / c, 'gold tall')}</div>`;
    } else h += '<p class="bad"><b>연구 중인 기술이 없습니다.</b> 아래에서 고르세요. 혁신 포인트가 낭비되고 있습니다.</p>';
    h += `<p class="small dim">혁신 ${f(st.innovation)}/주 · 완료 ${Object.keys(S.techs).length}/${Object.keys(TECHS).length} · 잠긴 기술을 누르면 선행 기술과 함께 예약됩니다.${S.techQueue.length ? ' 예약: ' + S.techQueue.map(t => TECHS[t].name).join(' → ') : ''}</p></div>`;
    h += '<div class="techcols">';
    for (const tr in TECH_TREES) {
      h += `<div><h2 class="sec tree-h tree-${tr}">${TECH_TREES[tr]}</h2>`;
      for (let era = 1; era <= 5; era++) {
        const ts = Object.keys(TECHS).filter(t => TECHS[t].tree === tr && TECHS[t].era === era);
        if (!ts.length) continue;
        h += `<div class="era">${era}시대 · ${f(ERA_COST[era])}</div>`;
        for (const t of ts) {
          const T = TECHS[t], done = S.techs[t], cur = S.research === t, av = SIM.techAvailable(S, t), qd = S.techQueue.includes(t);
          const reqs = T.req.filter(r => !S.techs[r]).map(r => TECHS[r].name);
          h += `<button class="tech tree-${tr} ${done ? 'done' : ''} ${cur ? 'cur' : ''} ${qd ? 'queued' : ''} ${!done && !av ? 'lock' : ''}" data-a="tech" data-t="${t}"${tip(`${T.name}\n${T.desc}\n비용 ${f(SIM.techCost(S, t))}${reqs.length ? '\n선행: ' + reqs.join(', ') : ''}`)}>
            <span class="tn">${done ? '✔ ' : cur ? '▶ ' : qd ? '◷ ' : ''}${T.name}</span>${!done ? ` <span class="dim small">${f(SIM.techCost(S, t))}</span>` : ''}<span class="td">${T.desc}</span></button>`;
        }
      }
      h += '</div>';
    }
    return h + '</div>';
  }

  /* ── 외교 ─────────────────────────────── */
  function dip() {
    const inf = SIM.influence(S);
    let h = `<div class="box"><div class="row"><b>영향력</b><span class="${inf.used > inf.cap ? 'bad' : ''}">${inf.used}/${inf.cap}</span><span class="grow">${bar(inf.used / inf.cap, inf.used > inf.cap ? 'bad' : 'info')}</span></div>
      <p class="note">조약은 상대가 수락해야 맺어집니다(수락 점수 ≥ 0). 거절당하면 관계 −2. 관계 개선은 영향력 6을 쓰며 매주 관계를 올립니다. 조약 기간이 끝나면 자동 갱신(상대가 동의할 때)됩니다.</p></div>`;
    const ns = Object.keys(NATIONS).sort((a, b) => SIM.nationScore(S, b) - SIM.nationScore(S, a));
    for (const n of ns) {
      const D = NATIONS[n], N = S.nations[n], [att, ac] = SIM.attitude(N.rel);
      const rank = (S.ranking || []).findIndex(x => x.n === n) + 1;
      const relW = Math.abs(N.rel) / 2;
      h += `<div class="box nation" style="border-left-color:${D.color}">
        <div class="hd"><span class="nm" style="color:${D.color}">${D.name}</span><span class="dim small">${rank}위 ${SIM.rankTier(rank)} · GDP ${money(N.gdp)} · 군사력 ${f(N.army)} · 해군 ${f(N.navy || 0)} · 인구 ${f(D.pop * Math.pow(1 + D.growth * 0.5, S.week / 52))} · 관세 ${pct(D.tariff)}</span>
          <span class="chip ${ac}">${att} ${N.rel >= 0 ? '+' : ''}${N.rel.toFixed(0)}</span>${N.aiEmbargo ? '<span class="chip bad">우리에게 금수</span>' : ''}${N.embargo ? '<span class="chip bad">금수 조치 중</span>' : ''}${SIM.enemyOf(S, n) ? '<span class="chip bad">⚔ 교전 중</span>' : ''}${(S.plays || []).some(p => p.foe === n) ? '<span class="chip warn">⚖ 분쟁 중</span>' : ''}${(S.truce || {})[n] > S.week ? `<span class="chip">휴전 ~${SIM.dateOf(S.truce[n]).y}</span>` : ''}${SIM.aiWarOf(S, n) ? `<span class="chip warn">⚔ ${NATIONS[SIM.aiWarOf(S, n).a === n ? SIM.aiWarOf(S, n).b : SIM.aiWarOf(S, n).a].name}과 전쟁 중</span>` : ''}${N.openMkt && N.openMkt.until > S.week ? `<span class="chip ${N.openMkt.side === 'us' ? 'good' : 'bad'}">${N.openMkt.side === 'us' ? '시장 개방(우리 이득)' : '시장 개방 강요당함'}</span>` : ''}${N.conc > S.week ? '<span class="chip good">자원 이권</span>' : ''}</div>

        <div class="small" style="margin:2px 0">${N.res ? Object.entries(N.res).filter(([, v]) => v >= 1.35).sort((a, b) => b[1] - a[1]).map(([k]) => `<span class="chip good" style="margin:1px">${RESOURCES[k]}</span>`).join('') + Object.entries(N.res).filter(([, v]) => v < 0.35).map(([k]) => `<span class="chip bad" style="margin:1px">${RESOURCES[k]} 부족</span>`).join('') + (N.crops || []).map(c => `<span class="chip" style="margin:1px">${CROP_NAMES[c]}</span>`).join('') : ''}${Object.keys(N.bans || {}).filter(g => N.bans[g] > S.week).map(g => `<span class="chip bad" style="margin:1px">${GOODS[g].name} 수출 통제</span>`).join('')}</div>
        ${NATION_FAITH[n] ? `<div class="small" style="margin:1px 0"><span class="chip" style="border-color:${FAITHS[NATION_FAITH[n]].color};color:${FAITHS[NATION_FAITH[n]].color}">${FAITHS[NATION_FAITH[n]].icon} ${FAITHS[NATION_FAITH[n]].name}</span>${S.faithNat && SIM.mainFaith(S) === NATION_FAITH[n] ? ' <span class="good small">같은 신앙 (조약 +6)</span>' : ''}</div>` : ''}
        <div class="relbar"><span class="mid"></span><i style="${N.rel >= 0 ? `left:50%;width:${relW}%;background:var(--good)` : `right:50%;width:${relW}%;background:var(--bad)`}"></i></div>`;
      const ts = Object.keys(N.treaties);
      if (ts.length) h += ts.map(t => { const x = N.treaties[t]; return `<div class="treaty"><span class="good">✔ ${TREATIES[t].name}</span><span class="dim small">~${SIM.dateOf(x.until).y}년 · 영향력 ${TREATIES[t].upkeep}</span><span class="grow"></span>
        <button class="btn xs ${x.renew ? 'on' : ''}" data-a="renew" data-n="${n}" data-t="${t}"${tip('만료 시 자동 갱신 시도')}>갱신</button><button class="btn xs danger" data-a="break" data-n="${n}" data-t="${t}"${tip('파기: 관계 −25, 위신 −5')}>파기</button></div>`; }).join('');
      h += `<div class="row" style="margin-top:6px;gap:4px">
        <button class="btn sm ${N.improving ? 'on' : ''}" data-a="improve" data-n="${n}">관계 개선${N.improving ? ' 중' : ''}</button>
        <button class="btn sm ${N.embargo ? 'on' : ''}" data-a="embargo" data-n="${n}"${tip('금수: 이 나라와의 무역로를 막고 관계 −15, 매주 하락')}>금수${N.embargo ? ' 해제' : ''}</button>
        <button class="btn sm danger" data-a="play" data-n="${n}"${tip('외교 분쟁: 요구(전쟁 목표)를 내걸고 대치한다. 상대가 물러서지 않으면 전쟁')}>⚔ 분쟁</button>
        <span class="dim small" style="margin-left:6px">조약 제안:</span>`;
      for (const t in TREATIES) {
        if (N.treaties[t]) continue;
        const T = TREATIES[t];
        if (!SIM.known(S, T.unlock)) { h += `<button class="btn xs off"${tip(`${T.name}: ${TECHS[T.unlock].name} 기술 필요`)}>🔒 ${T.name}</button>`; continue; }
        const ac2 = SIM.acceptance(S, n, t);
        const t2 = `${T.name}: ${T.desc}\n영향력 ${T.upkeep}, ${T.years}년\n수락 점수 ${ac2.total}\n` + ac2.parts.map(p => `  ${p[0]} ${p[1] >= 0 ? '+' : ''}${p[1]}`).join('\n');
        h += `<button class="btn xs ${ac2.total >= 0 ? '' : 'off'}" data-a="propose" data-n="${n}" data-t="${t}"${tip(t2)}>${T.name} <span class="${ac2.total >= 0 ? 'good' : 'bad'}">${ac2.total >= 0 ? '+' : ''}${ac2.total}</span></button>`;
      }
      h += '</div></div>';
    }
    return h;
  }

  /* ── 전쟁 ─────────────────────────────── */
  const natName = n => `<span style="color:${NATIONS[n].color}">${NATIONS[n].name}</span>`;
  const natList = a => a && a.length ? a.map(natName).join(', ') : '<span class="dim">없음</span>';
  function frontBar(v) {
    const w = Math.min(50, Math.abs(v) / 2);
    return `<div class="relbar"><span class="mid"></span><i style="${v >= 0 ? `left:50%;width:${w}%;background:var(--good)` : `right:50%;width:${w}%;background:var(--bad)`}"></i></div>`;
  }
  function war() {
    const st = S.stats, mob = S.mob || 0, W = st.W || 1;
    let h = `<div class="box"><h3>군사력</h3><div class="kv">
      <span class="k">상비군</span><span>${f(st.army)} <span class="dim">(병영 ${S.b.barracks.levels}레벨 · 병사 ${f(st.soldiers || 0)})</span></span>
      <span class="k">동원병</span><span>${f(st.mobilized || 0)}명 → 전투력 ${f(st.mobPower || 0)} <span class="${(st.mobSupply == null ? 1 : st.mobSupply) < 0.7 && st.mobilized ? 'bad' : 'dim'}">(군수품 보급 ${pct(st.mobSupply == null ? 1 : st.mobSupply)})</span></span>
      <span class="k">해군력</span><span>${f(st.navy || 0)} <span class="dim">(해군 기지 ${S.b.naval_base ? S.b.naval_base.levels : 0}레벨 + 수송선)</span></span>
      <span class="k">동원 비용</span><span>${money(st.mobCost || 0)}/주</span>
      <span class="k">악명</span><span class="${S.infamy > 50 ? 'bad' : S.infamy > 25 ? 'warn' : ''}">${(S.infamy || 0).toFixed(1)}</span>
    </div>
    <div class="row" style="margin-top:8px;gap:4px;flex-wrap:wrap"><b class="small" style="margin-right:4px">동원령</b>${MOBILIZATION.map((x, i) => {
      const n = W * x.share, cost = n * BASE_WAGE * S.wageIdx * MOB_PAY + n / 1000 * Object.entries(MOB_GOODS).reduce((a, [g, q]) => a + q * S.prices[g], 0);
      return `<button class="btn sm ${mob === i ? 'on' : ''} ${i === 2 ? 'danger' : ''}" data-a="mob" data-v="${i}"${tip(`${x.name}: ${x.desc}\n징집 약 ${f(n)}명, 전투력 약 +${f(n / 1000 * MOB_POWER)}\n비용 약 ${money(cost)}/주`)}>${x.name}</button>`; }).join('')}</div>
    <p class="note">${MOBILIZATION[mob].desc}. 징집은 몇 주에 걸쳐 늘어납니다 (현재 노동 인구의 ${pct(S.mobF || 0, 1)}). 동원병은 소총·탄약·식료품·의복을 쓰므로 군수 공장이 모자라면 보급률이 떨어져 전투력이 준다. 평시에 동원하면 비용만 듭니다.</p></div>`;

    // 진행 중인 외교 분쟁
    for (const p of S.plays) {
      const sd = SIM.sides(S, p), ratio = sd.us / Math.max(1, sd.them), G = WAR_GOALS[p.goal], mine = p.by === 'me';
      const need = mine ? SIM.backNeed(S, p) : 1.2 + NATIONS[p.foe].temper * 0.3;
      h += `<div class="box nation" style="border-left-color:${NATIONS[p.foe].color}"><div class="hd"><span class="nm">⚖ 외교 분쟁 — ${natName(p.foe)}</span><span class="chip warn">${Math.max(0, p.until - S.week)}주 남음</span></div>
        <p class="small">${mine ? '우리 요구' : '상대 요구'}: <b>${G.name}</b> — ${G.desc}</p>
        <p class="small">우리 편: ${natList(p.ourAllies)} · 상대 편: ${natList(p.foeAllies)}</p>
        <div class="row small"><span>전력 ${f(sd.us)} 대 ${f(sd.them)}</span><span class="grow">${bar(Math.min(1, ratio / need), ratio >= need ? 'good' : 'warn')}</span><span class="${ratio >= need ? 'good' : 'warn'}">×${ratio.toFixed(2)} / ×${need.toFixed(2)}</span></div>
        <p class="note">${mine ? `기한까지 전력비가 약 ×${need.toFixed(2)}를 넘으면 상대가 물러서고, 아니면 전쟁이 납니다.` : `기한까지 전력비가 약 ×${need.toFixed(2)}를 넘으면 상대가 요구를 거두고, 아니면 상대가 쳐들어옵니다.`} 동원을 늘리고 동맹을 맺어 두면 유리합니다.</p>
        <button class="btn sm danger" data-a="backdown" data-v="${p.id}">${mine ? '요구를 거둔다 (위신 −10)' : '요구를 들어준다 (위신 −10)'}</button></div>`;
    }
    // 진행 중인 전쟁
    for (const w of S.wars) {
      const G = WAR_GOALS[w.goal], TG = WAR_GOALS[w.theirGoal], pg = SIM.peaceAccept(S, w, 'goal'), pw = SIM.peaceAccept(S, w, 'white'), nv = w.navy || { ours: 0, theirs: 0 };
      const oc = w.occ > 0 && S.regions[w.occReg] ? `<span class="bad">${esc(S.regions[w.occReg].name)} 생산 −${pct(w.occ)}</span>` : '<span class="dim">없음</span>';
      h += `<div class="box nation" style="border-left-color:${NATIONS[w.foe].color}"><div class="hd"><span class="nm">⚔ 전쟁 — ${natName(w.foe)}</span><span class="chip ${w.attacker === 'me' ? 'warn' : 'bad'}">${w.attacker === 'me' ? '우리가 공격' : '우리가 방어'}</span><span class="dim small">${Math.max(1, Math.round(w.weeks / 4.3))}개월</span></div>
        <p class="small">우리 편: ${natList(w.ourAllies)} · 상대 편: ${natList(w.foeAllies)}</p>
        <div class="kv small">
          <span class="k">우리 목표</span><span>${G.name} <span class="dim">(강화에 필요한 점수 ${G.score})</span></span>
          <span class="k">상대 목표</span><span>${TG.name} <span class="dim">— ${TG.desc}</span></span>
          <span class="k">지상 전력</span><span>${f(w.us || 0)} 대 ${f(w.them || 0)}</span>
          <span class="k">해군</span><span>${f(nv.ours)} 대 ${f(nv.theirs)} ${w.blockUs > 0 ? `<span class="bad">· 우리 항구 봉쇄 ${pct(w.blockUs)} (무역 감소)</span>` : ''}${w.blockThem > 0 ? `<span class="good">· 상대 봉쇄 ${pct(w.blockThem)}</span>` : ''}</span>
          <span class="k">사상자</span><span>우리 ${f(w.cas)}명 · 상대 약 ${f(w.foeCas)}명</span>
          <span class="k">점령</span><span>${oc}</span>
        </div>
        <div class="row small" style="margin-top:6px"><span>전쟁 점수</span><b class="${w.score >= 0 ? 'good' : 'bad'}" style="margin-left:6px">${sgn(Math.round(w.score), x => x)}</b><span class="dim" style="margin-left:6px">(전선 ${sgn(Math.round(w.front), x => x)})</span></div>${frontBar(w.score)}
        <div class="row small"><span style="width:76px">우리 피로</span><span class="grow">${bar(w.exh / 100, w.exh > 70 ? 'bad' : w.exh > 40 ? 'warn' : 'info')}</span><span>${Math.round(w.exh)}%</span></div>
        <div class="row small"><span style="width:76px">상대 피로</span><span class="grow">${bar(w.foeExh / 100, 'info')}</span><span>${Math.round(w.foeExh)}%</span></div>
        <div class="row" style="gap:4px;margin-top:8px;flex-wrap:wrap">
          <button class="btn sm ${pg.ok ? 'pri' : 'off'}" data-a="peace" data-v="${w.id}" data-k="goal"${tip(`${G.name} 요구: ${G.desc}\n상대 수락 점수 ${pg.v} / 필요 ${pg.need}\n(전쟁 점수 + 상대 피로 × 0.3)`)}>강화: ${G.name}</button>
          <button class="btn sm ${pw.ok ? '' : 'off'}" data-a="peace" data-v="${w.id}" data-k="white"${tip(`백지 평화: 아무것도 주고받지 않는다\n상대 수락 점수 ${pw.v} / 필요 ${pw.need}`)}>백지 평화</button>
          <button class="btn sm danger" data-a="peace" data-v="${w.id}" data-k="surrender"${tip(`항복: ${TG.name} — ${TG.desc}`)}>항복</button></div>
        <p class="note">피로가 100%에 이르면 전쟁이 강제로 끝납니다(점수가 지고 있으면 패배). 공세가 진척이 없으면 공격한 쪽이 더 빨리 지칩니다.</p></div>`;
    }
    if (!S.plays.length && !S.wars.length) h += `<div class="box"><p class="small">지금은 평화롭습니다. 외교 탭에서 관계가 나쁜(20 이하) 나라에 <b>외교 분쟁</b>을 걸어 요구를 내걸 수 있습니다. 상대가 물러서면 싸우지 않고 얻고, 버티면 전쟁입니다.</p></div>`;

    // 열강의 전쟁
    h += `<h2 class="sec">열강의 전쟁 <span class="dim">${S.aiWars.length}</span></h2>`;
    if (!S.aiWars.length) h += '<p class="dim small">지금 다른 나라들 사이에 전쟁은 없습니다. 전쟁이 나면 군수품 국제 가격이 오르고 교전국과의 무역이 줄어듭니다.</p>';
    for (const w of S.aiWars) {
      const ch = SIM.mediateChance(S, w), cd = (w.medCd || 0) > S.week, busy = S.wars.length || S.plays.length;
      h += `<div class="box"><div class="hd"><span class="nm">${natName(w.a)} ⚔ ${natName(w.b)}</span><span class="dim small">${Math.max(1, Math.round((S.week - w.start) / 4.3))}개월</span></div>${frontBar(w.front)}
        <div class="row small dim"><span>${NATIONS[w.b].name} 우세</span><span class="grow"></span><span>${NATIONS[w.a].name} 우세</span></div>
        <div class="row" style="gap:4px;margin-top:6px;flex-wrap:wrap">
          <button class="btn sm ${cd ? 'off' : ''}" data-a="mediate" data-v="${w.id}"${tip(`중재: 국고 −주간 세입 2배\n성공 확률 ${pct(ch)} (국가 순위·위신·두 나라와의 관계)\n성공하면 전쟁이 백지 평화로 끝나고 위신 +8, 두 나라 관계 +5`)}>${cd ? '중재 대기' : `중재 (${pct(ch)})`}</button>
          <button class="btn sm ${busy ? 'off' : ''}" data-a="joinwar" data-v="${w.id}" data-n="${w.a}"${tip(`${NATIONS[w.a].name} 편으로 ${NATIONS[w.b].name}과(와) 싸운다`)}>${NATIONS[w.a].name} 편 참전</button>
          <button class="btn sm ${busy ? 'off' : ''}" data-a="joinwar" data-v="${w.id}" data-n="${w.b}"${tip(`${NATIONS[w.b].name} 편으로 ${NATIONS[w.a].name}과(와) 싸운다`)}>${NATIONS[w.b].name} 편 참전</button></div></div>`;
    }
    // 열강 사이의 긴장
    const pairs = Object.entries(S.aiRel || {}).sort((a, b) => a[1] - b[1]).slice(0, 6);
    h += `<h2 class="sec">열강 사이의 관계</h2><table class="t"><tr><th>두 나라</th><th class="r">관계</th><th></th></tr>${pairs.map(([k, v]) => { const [a, b] = k.split(':'); return `<tr><td>${natName(a)} · ${natName(b)}</td><td class="r ${v < -30 ? 'bad' : v < 0 ? 'warn' : 'good'}">${Math.round(v)}</td><td class="small dim">${v < -30 ? '전쟁 위험' : ''}</td></tr>`; }).join('')}</table>`;
    // 잃은 땅·휴전·배상금
    const tr = Object.keys(S.truce || {}).filter(n => S.truce[n] > S.week);
    if (S.lost.length || tr.length || S.reps.length) {
      h += '<div class="box" style="margin-top:10px">';
      if (S.lost.length) h += `<p class="small"><b>빼앗긴 지역</b>: ${S.lost.map(l => `${esc(l.region.name)} → ${natName(l.to)} (${SIM.dateOf(l.week).y}년)`).join(', ')} <span class="dim">— 실지 회복 요구로 되찾을 수 있습니다</span></p>`;
      if (tr.length) h += `<p class="small"><b>휴전</b>: ${tr.map(n => `${natName(n)} ~${SIM.dateOf(S.truce[n]).y}년`).join(', ')}</p>`;
      if (S.reps.length) h += `<p class="small"><b>배상금</b>: ${S.reps.map(r => `${r.dir === 'in' ? '받음' : '지급'} ${natName(r.n)} ${money(r.amt)}/주 ~${SIM.dateOf(r.until).y}년`).join(', ')}</p>`;
      h += '</div>';
    }
    return h;
  }
  function playModal(m) {
    const n = m.n, N = S.nations[n], D = NATIONS[n], join = m.join != null;
    const tmp = D.temper >= 0.6 ? '호전적' : D.temper >= 0.4 ? '보통' : '온건';
    const fr = Object.keys(NATIONS).filter(x => x !== n && SIM.aiRelOf(S, n, x) >= 40), rv = Object.keys(NATIONS).filter(x => x !== n && SIM.aiRelOf(S, n, x) <= -45);
    let h = `<h3>${join ? `참전 — ${natName(m.side)} 편으로 ${natName(n)}과(와) 싸운다` : `외교 분쟁 — ${natName(n)}`}<button class="x" data-a="close">×</button></h3>
      <p class="small">상대: 상비군 ${f(N.army)} · 동원 시 약 ${f(SIM.foePower(S, n, 0.6 + D.temper * 0.6))} · 해군 ${f(N.navy || 0)} · 성향 ${tmp} · 관계 ${Math.round(N.rel)}<br>
      우리: 상비군 ${f(S.stats.army)} · 동원 전력 ${f(S.stats.mobPower || 0)} · 해군 ${f(S.stats.navy || 0)} · 악명 ${(S.infamy || 0).toFixed(1)}</p>
      <p class="small dim">${D.name}의 우방(상대 편에 설 수 있음): ${natList(fr)} · 적대국(우리 편에 설 수 있음): ${natList(rv)}</p>`;
    for (const g in WAR_GOALS) {
      const G = WAR_GOALS[g], c = SIM.canPlay(S, n, g, join);
      const need = join ? 0 : SIM.backNeed(S, { foe: n, goal: g });
      h += `<div class="box" style="margin:6px 0;padding:8px"><div class="row" style="gap:8px"><div class="grow"><b>${G.name}</b> <span class="dim small">강화 점수 ${G.score} · 악명 +${join ? Math.round(G.infamy * 0.5) : G.infamy}</span>
        <div class="small">${G.desc}</div>${join ? '' : `<div class="small dim">상대가 싸우지 않고 물러서려면 전력비 약 ×${need.toFixed(2)}</div>`}${c.ok ? '' : `<div class="small bad">${c.why}</div>`}</div>
        <button class="btn sm ${c.ok ? 'pri' : 'off'}" data-a="${join ? 'joingo' : 'playgo'}" data-n="${n}" data-g="${g}"${join ? ` data-v="${m.join}" data-s="${m.side}"` : ''}>${join ? '참전' : '요구'}</button></div></div>`;
    }
    h += `<p class="note">${join ? '참전하면 바로 전쟁이 시작되고, 편을 든 나라가 우리 동맹으로 싸웁니다.' : `요구를 걸면 ${PLAY_WEEKS}주 동안 대치합니다. 그사이 동원령을 내리고, 기한에 우리 편 전력(동원·동맹 포함)이 충분하면 상대가 물러서며, 아니면 전쟁이 납니다. 분쟁을 걸면 상대와의 관계 −20, 다른 나라와의 관계도 악명에 비례해 떨어집니다.`}</p>`;
    return h;
  }

  /* ── 예산 ─────────────────────────────── */
  function budget() {
    const st = S.stats, B = st.budget, m = SIM.mods(S);
    const ti = sum(B.inc), te = sum(B.exp);
    let h = `<div class="box"><b>세율</b> <span class="dim small">(과세 법 기본 세율 × 단계 배수)</span><div class="row" style="margin-top:6px">${TAX_LEVELS.map((t, i) => `<button class="btn sm ${S.taxLevel === i ? 'on' : ''}" data-a="tax" data-v="${i}"${tip(`세율 ×${t.mult}\n생활 수준 ${t.sol >= 0 ? '+' : ''}${t.sol}, 안정도 ${t.stab >= 0 ? '+' : ''}${t.stab}`)}>${t.name}</button>`).join('')}</div>
      <p class="small" style="margin-top:6px">소득세: 하층 ${pct(st.taxRate.lower, 1)} · 중산층 ${pct(st.taxRate.middle, 1)} · 상류층 ${pct(st.taxRate.upper, 1)} · 배당세 ${pct(st.divTax, 1)} · 소비세 ${pct(0.15 * TAX_LEVELS[S.taxLevel].mult)} · 징수 효율 ${pct(st.taxEff)}</p></div>
      <div class="cols2"><div class="box"><h3>수입 <span class="good small">${money(ti)}/주</span></h3>${Object.entries(B.inc).map(([k, v]) => `<div class="row small"><span class="grow">${k}</span><span>${money(v)}</span></div>`).join('')}</div>
      <div class="box"><h3>지출 <span class="bad small">${money(te)}/주</span></h3>${Object.entries(B.exp).map(([k, v]) => `<div class="row small"><span class="grow">${k}</span><span>${money(v)}</span></div>`).join('')}</div></div>
      <div class="box"><div class="kv"><span class="k">주간 수지</span><span class="${B.net >= 0 ? 'good' : 'bad'}">${sgn(B.net, money)}</span>
        <span class="k">국고</span><span class="${S.treasury < 0 ? 'bad' : 'gold'}">${money(S.treasury)}</span>
        <span class="k">부채 한도</span><span>${money(st.credit)} <span class="dim">(GDP의 25% × 신용 배수, 한도의 125%를 넘으면 채무 불이행)</span></span>
        <span class="k">국채 금리</span><span>${pct(st.bondRate || 0, 1)}/년 <span class="dim">(기준 금리 + 1%p + 위험 가산 ${pct(st.premium || 0, 1)})</span></span>
        <span class="k">차관</span><span>${S.loans.length ? S.loans.map(l => `${NATIONS[l.n].name} ${money(l.amount)}`).join(', ') : '없음'}</span>
        <span class="k">민간 투자 자금</span><span>${money(S.pool)} <span class="dim">(+${money(st.poolIn)}/주, 실효 투자율 ${pct(st.reinvest || 0)}, 민간 건설 몫 ${pct(Math.max(0, m.privShare || 0))})</span></span>
        <span class="k">경기</span><span>${S.cycLabel || '확장'} ${sgn((S.cycle || 0) * 100, x => x.toFixed(0))}% <span class="dim">(투자율 ×${(1 + (S.cycle || 0) * 1.5).toFixed(2)})</span></span>
        <span class="k">금 가치</span><span>${money(GOLD_PRICE * Math.max(0.2, 1 + (m.goldValue || 0)))}/단위 <span class="dim">(통화 제도)</span></span></div></div>`;
    const slots = m.consSlots || 0, used = Object.keys(S.consTax);
    h += `<h2 class="sec">소비세 <span class="dim">${used.length}/${slots}칸 · 과세 법에 따라 칸 수가 달라짐</span></h2><div class="row" style="gap:4px">`;
    for (const g in GOODS) {
      if (!SIM.goodOk(S, g) || GOODS[g].cat === 'raw' || GOODS[g].cat === 'mil') continue;
      const on = !!S.consTax[g];
      h += `<button class="btn xs ${on ? 'on' : ''} ${!on && used.length >= slots ? 'off' : ''}" data-a="constax" data-g="${g}">${GOODS[g].name}</button>`;
    }
    h += '</div>';
    return h;
  }

  /* ── 메시지 ───────────────────────────── */
  const LOGF = [['all', '전체'], ['econ', '경제'], ['build', '건설'], ['pol', '정치'], ['dip', '외교'], ['tech', '기술'], ['event', '사건']];
  function right() {
    const list = S.log.filter(l => V.logF === 'all' || l.cat === V.logF || (V.logF === 'event' && l.cat === 'sys')).slice(-120).reverse();
    return `<div class="log-h"><span class="t">메시지</span><span class="dim small">${S.log.length}</span><span class="grow"></span><button class="btn xs" data-a="logclear">지우기</button></div>
      <div class="log-f">${LOGF.map(([k, n]) => `<button class="${V.logF === k ? 'on' : ''}" data-a="logf" data-v="${k}">${n}</button>`).join('')}</div>
      ${list.map(l => { const d = SIM.dateOf(l.w); return `<div class="msg ${l.c || 'c-' + l.cat}"><span class="w">${d.y}.${String(d.m).padStart(2, '0')}</span>${esc(l.t)}</div>`; }).join('')}`;
  }

  /* ── 모달 ─────────────────────────────── */
  function modal() {
    if (S.pending) {
      const p = S.pending;
      return `<div class="back"><div class="dlg narrow"><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p><div class="opts">${p.opts.map((o, i) => `<button class="btn" data-a="event" data-i="${i}">${esc(o.t)}</button>`).join('')}</div></div></div>`;
    }
    if (!V.modal) return '';
    let inner = '';
    if (V.modal.type === 'bld') inner = `<div class="dlg">${bldModal(V.modal.id)}</div>`;
    if (V.modal.type === 'play') inner = `<div class="dlg narrow">${playModal(V.modal)}</div>`;
    if (V.modal.type === 'settings') inner = `<div class="dlg narrow"><h3>설정<button class="x" data-a="close">×</button></h3>
      <p class="small dim">나라 이름</p><div class="row"><input type="text" id="nm" value="${esc(S.name)}" maxlength="20" style="flex:1"><button class="btn" data-a="rename">바꾸기</button></div>
      <p class="small dim" style="margin-top:10px">진행 상황은 이 브라우저에 자동 저장됩니다(15초마다). 다른 기기로 옮기려면 내보내기 문자열을 복사하세요.</p>
      <div class="row"><button class="btn" data-a="save">지금 저장</button><button class="btn" data-a="export">내보내기</button><button class="btn" data-a="import">불러오기</button><span class="grow"></span><button class="btn danger" data-a="newgame">새 게임</button></div>
      <textarea id="io" placeholder="내보내기 문자열이 여기에 나타납니다. 불러올 때는 여기에 붙여 넣고 [불러오기]를 누르세요." style="margin-top:8px"></textarea>
      <p class="small dim" style="margin-top:8px">단축키: Space 일시 정지 · 1~4 속도 · B 건물 · M 시장 · L 법 · T 기술 · D 외교</p></div>`;
    if (V.modal.type === 'welcome') inner = `<div class="dlg narrow"><h3>산업의 세기</h3>
      <p>1840년, 아직 농업국인 당신의 나라를 산업 강국으로 키우는 경제 전략 게임입니다.</p>
      <p class="small">• <b>건물</b>: 정부 돈으로 공장·광산·철도를 짓고, 건물마다 <b>생산 방식</b>을 고릅니다.<br>
      • <b>시장</b>: 가격은 수요·공급으로 정해집니다. 비싼 상품이 곧 기회입니다.<br>
      • <b>법</b>·<b>정치</b>: 이익 집단의 지지를 얻어 개혁합니다.<br>
      • <b>기술</b>: 대학으로 혁신을 쌓아 새 건물과 생산 방식을 엽니다.<br>
      • <b>무역</b>·<b>외교</b>: 무역로와 조약으로 모자란 상품을 들여오고 동맹을 맺습니다.<br>
      • <b>경기 순환</b>·<b>금융</b>·<b>자원 개발</b>: 호황과 불황, 주가 지수, 개간·탐사로 성장의 한계를 넘깁니다.<br>
      • 목표는 GDP를 키워 <b>열강</b>이 되는 것. 정해진 끝은 없습니다.</p>
      <p class="small" style="margin-top:8px"><b>우리 나라의 자원</b> <span class="dim">(게임마다 다름 — 부족한 자원은 무역으로)</span></p><p class="small">${profileChips()}</p>
      <p class="small dim">지역 ${S.regions.length}곳: ${S.regions.map(g => esc(g.name)).join(', ')}</p>
      <p class="small dim" style="margin-top:8px">나라 이름</p><div class="row"><input type="text" id="nm" value="${esc(S.name)}" maxlength="20" style="flex:1"><button class="btn" data-a="reroll"${tip('자원·지역을 새로 뽑는다')}>다시 뽑기</button><button class="btn pri" data-a="start">시작</button></div></div>`;
    return `<div class="back" data-a="backdrop">${inner}</div>`;
  }

  /* ── 전체 그리기 ──────────────────────── */
  const VIEWS = { war, macro, religion, log: () => `<div class="box logview">${right()}</div>`, overview, build, region, corp, policy, market, trade, pops, politics, laws, tech, dip, budget };
  let lastLogLen = -1, lastLogF = null;
  function render(state) {
    S = state;
    // 지역을 잃어 선택한 지역 번호가 사라졌으면 되돌린다
    if (V.buildRegion != null && !S.regions[V.buildRegion]) V.buildRegion = null;
    if (V.selRegion != null && !S.regions[V.selRegion]) V.selRegion = 0;
    patch($('#top'), top());
    patch($('#left'), left());
    $('#left').classList.toggle('open', !!V.drawer);
    $('#drawerBack').classList.toggle('show', !!V.drawer);
    document.body.dataset.group = groupOf(V.tab).id;
    patch($('#groups'), groupsBar());
    patch($('#tabs'), tabs());
    patch($('#view'), VIEWS[V.tab]());
    const lk = S.log.length + ':' + (S.log.length ? S.log[S.log.length - 1].w : 0);
    if (lk !== lastLogLen || lastLogF !== V.logF) { patch($('#right'), right()); lastLogLen = lk; lastLogF = V.logF; }
    patch($('#modal'), modal());
    if (V.tab === 'overview') drawChart();
    if (V.tab === 'policy') drawPolicyChart();
    refreshTip();
  }

  /* ── 말풍선 ───────────────────────────── */
  const tipEl = () => $('#tip');
  let mx = 0, my = 0;
  function showTip(el) {
    const t = el.getAttribute('data-tip');
    if (!t) { tipEl().hidden = true; return; }
    tipEl().textContent = t; tipEl().hidden = false; placeTip();
  }
  function placeTip() {
    const e = tipEl(); if (e.hidden) return;
    const w = e.offsetWidth, h = e.offsetHeight;
    let x = mx + 14, y = my + 16;
    if (x + w > innerWidth - 6) x = mx - w - 10;
    if (y + h > innerHeight - 6) y = my - h - 10;
    e.style.left = Math.max(4, x) + 'px'; e.style.top = Math.max(4, y) + 'px';
  }
  function refreshTip() {
    if (V.hovered && document.contains(V.hovered)) showTip(V.hovered);
    else if (!tipEl().hidden && V.hovered) { tipEl().hidden = true; V.hovered = null; }
  }
  document.addEventListener('mouseover', e => {
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (el !== V.hovered) { V.hovered = el; if (el) showTip(el); else tipEl().hidden = true; }
  });
  document.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; placeTip(); });
  // 터치: 길게 누르면 말풍선, 손을 떼면 잠시 뒤 닫힘. 길게 눌렀으면 그 탭의 클릭은 무시
  let lpTimer = null, lpShown = false;
  document.addEventListener('touchstart', e => {
    tipEl().hidden = true; V.hovered = null; lpShown = false;
    clearTimeout(lpTimer);
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) return;
    const t = e.touches[0]; mx = t.clientX; my = t.clientY - 40;
    lpTimer = setTimeout(() => { lpShown = true; showTip(el); }, 450);
  }, { passive: true });
  document.addEventListener('touchmove', () => clearTimeout(lpTimer), { passive: true });
  document.addEventListener('touchend', () => { clearTimeout(lpTimer); if (lpShown) setTimeout(() => { tipEl().hidden = true; }, 1800); }, { passive: true });
  document.addEventListener('click', e => { if (lpShown) { e.stopPropagation(); e.preventDefault(); lpShown = false; } }, true);

  function toast(t) {
    const d = document.createElement('div'); d.textContent = t; $('#toast').appendChild(d);
    setTimeout(() => d.remove(), 2600);
  }

  return { render, V, patch, toast, setHooks: h => { hooks = h; }, esc, GROUPS, groupOf };
})();
