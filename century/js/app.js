'use strict';
/* 산업의 세기 — 진행 루프, 저장, 입력 처리 */
(() => {
  const KEY = 'century-save-v1';
  const RATE = [0, 1, 2, 5, 12];   // 속도별 초당 주 수
  const V = UI.V;
  let S, dirty = true, lastRender = 0, acc = 0, last = performance.now();

  /* ── 저장 ─────────────────────────────── */
  function save(quiet) {
    try { localStorage.setItem(KEY, JSON.stringify(S)); if (!quiet) UI.toast('저장했습니다'); return true; }
    catch (e) { if (!quiet) UI.toast('저장하지 못했습니다'); return false; }
  }
  function migrate(o) {
    if (!o || o.v !== 1 || !o.b || !o.stats || !o.stats.goods) return null;
    // 자료가 늘었을 때 빠진 항목 채우기
    for (const id in BUILDINGS) if (!o.b[id]) o.b[id] = { levels: 0, pm: BUILDINGS[id].groups.map(() => 0), activity: 1, sub: false, stateLv: 0, last: null };
    for (const id in o.b) { if (!BUILDINGS[id]) { delete o.b[id]; continue; } const g = BUILDINGS[id].groups; o.b[id].pm = g.map((x, i) => (o.b[id].pm[i] != null && x.pms[o.b[id].pm[i]]) ? o.b[id].pm[i] : 0); }
    for (const g in GOODS) {
      if (o.prices[g] == null) { o.prices[g] = GOODS[g].base; o.ratio[g] = 1; o.world[g] = 1; }
      if (!o.stats.goods[g]) o.stats.goods[g] = { prod: 0, imp: 0, pop: 0, bld: 0, exp: 0, sup: 0, dem: 0 };
    }
    for (const g in LAWS) if (!o.laws[g] || !LAWS[g].opts[o.laws[g]]) o.laws[g] = START_LAWS[g];
    for (const n in NATIONS) if (!o.nations[n]) o.nations[n] = { rel: NATIONS[n].rel, treaties: {}, improving: false, embargo: false, aiEmbargo: false, gdp: o.startGdp * NATIONS[n].gdpX, army: 50 * NATIONS[n].armyX };
    for (const t in o.techs) if (!TECHS[t]) delete o.techs[t];
    if (o.research && !TECHS[o.research]) o.research = null;
    o.techQueue = (o.techQueue || []).filter(t => TECHS[t]);
    o.queue = o.queue.filter(q => BUILDINGS[q.b]); o.privQueue = o.privQueue.filter(q => BUILDINGS[q.b]);
    for (const r in START_RES) if (o.res[r] == null) o.res[r] = START_RES[r];
    if (!o.companies) { o.companies = []; o.coSeq = 1; }
    if (!o.regions) {
      for (const id in o.b) if (!o.b[id].rl) o.b[id].rl = {};
      o._litBase = true; SIM.setupRegions(o, Object.assign({}, o.res)); delete o._litBase;
    }
    for (const id in o.b) if (!o.b[id].rl) o.b[id].rl = {};
    if (!o.profile) o.profile = Object.fromEntries(PROFILE_KEYS.concat(['arable']).map(k => [k, 1]));
    if (!o.nations.albion.res) SIM.setupNations(o);
    if (o.regions && !o.regions[0].faith) SIM.initFaith(o);
    if (!o.stock) { o.stock = {}; o._rebaseGdp = true; o._oldGdp = o.stats.gdp; }
    if (!o.policy) { o.policy = { rate: 0.05, print: 0, minWage: 0, works: 0 }; o.rateEff = 0.05; o.inflation = 0.015; o.cpi = 100; o.bubble = 0; o.tariffOv = {}; }
    if (!o.devs) o.devs = []; if (!o.devDone) o.devDone = {};
    if (o.cycPh == null) { o.cycPh = Math.random() * Math.PI * 2; o.cycShock = 0; o.cycle = 0; o.cycLabel = '확장'; }
    SIM.initWar(o);
    if (!o.startProfit) { o.startProfit = 1; o._profitSm = 1; o.stockIdx = 100; o._needStockBase = true; }
    o._warm = false;
    return o;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); return raw ? migrate(JSON.parse(raw)) : null; }
    catch (e) { return null; }
  }
  function scrollTop() { const c = document.getElementById('center'); if (c) c.scrollTop = 0; window.scrollTo(0, 0); }
  const enc = s => btoa(unescape(encodeURIComponent(s)));
  const dec = s => decodeURIComponent(escape(atob(s.trim())));

  function newGame(name) {
    S = SIM.create(name);
    S.speed = 0;
    V.tab = 'overview'; V.selGood = null; V.selLaw = null;
  }

  /* ── 행동 ─────────────────────────────── */
  function queuePrereqs(t, out) {
    if (S.techs[t] || out.includes(t)) return;
    for (const r of TECHS[t].req) queuePrereqs(r, out);
    out.push(t);
  }
  const ACT = {
    tab(d) { V.tab = d.v; V.lastTab[UI.groupOf(d.v).id] = d.v; V.drawer = false; scrollTop(); },
    group(d) { const G = UI.GROUPS.find(g => g.id === d.v); const wide = !matchMedia('(max-width: 760px)').matches; let t = V.lastTab[d.v] || G.tabs[0][0]; if (t === 'log' && wide) t = G.tabs[0][0]; V.tab = t; V.drawer = false; scrollTop(); },
    drawer() { V.drawer = !V.drawer; },
    mob(d) { SIM.A.setMob(S, +d.v); },
    play(d) { V.modal = { type: 'play', n: d.n }; },
    playgo(d) { const r = SIM.A.startPlay(S, d.n, d.g); if (r.ok) { V.modal = null; V.tab = 'war'; V.lastTab.world = 'war'; scrollTop(); UI.toast('외교 분쟁을 시작했습니다'); } else UI.toast(r.why || '할 수 없습니다'); },
    joinwar(d) { const w = (S.aiWars || []).find(x => x.id === +d.v); if (!w) return; V.modal = { type: 'play', n: d.n === w.a ? w.b : w.a, join: w.id, side: d.n }; },
    joingo(d) { const r = SIM.A.joinWar(S, +d.v, d.s, d.g); if (r.ok) { V.modal = null; UI.toast('참전했습니다'); } else UI.toast(r.why || '할 수 없습니다'); },
    backdown(d) { if (confirm('정말 물러설까요? 위신이 떨어집니다.')) SIM.A.backDown(S, +d.v); },
    peace(d) {
      const w = (S.wars || []).find(x => x.id === +d.v); if (!w) return;
      if (d.k === 'surrender' && !confirm(`항복하고 ${WAR_GOALS[w.theirGoal].name}을(를) 내줄까요?`)) return;
      const r = SIM.A.peace(S, +d.v, d.k);
      UI.toast(r.ok ? '전쟁이 끝났습니다' : '상대가 강화 제안을 거절했습니다');
    },
    mediate(d) { const r = SIM.A.mediate(S, +d.v); UI.toast(r.ok ? '중재에 성공했습니다! 위신 +8' : (r.why || '중재 실패')); },
    speed(d) { S.speed = +d.v; },
    bld(d) { V.modal = { type: 'bld', id: d.id }; },
    build(d, el, e) {
      const n = e.shiftKey ? 5 : +d.n || 1;
      const reg = d.r != null && d.r !== '' ? +d.r : null;
      const k = SIM.A.build(S, d.id, n, reg);
      if (!k) UI.toast((reg != null ? SIM.canBuildIn(S, d.id, reg).why : SIM.canBuild(S, d.id).why) || '지을 수 없습니다');
      else UI.toast(`${BUILDINGS[d.id].name} ${k}레벨 건설 주문 → ${S.queue.length ? (S.regions[S.queue[S.queue.length - 1].r] || {}).name || '' : ''}`);
    },
    demolish(d) { const reg = d.r != null && d.r !== '' ? d.r : null; if (confirm(`${reg != null ? S.regions[reg].name + '의 ' : ''}${BUILDINGS[d.id].name} 1레벨을 철거할까요? 되돌릴 수 없습니다.`)) SIM.A.demolish(S, d.id, reg); },
    pm(d) {
      const pm = BUILDINGS[d.id].groups[d.g].pms[d.p];
      if (!SIM.known(S, pm.unlock)) return UI.toast(`${TECHS[pm.unlock].name} 기술이 필요합니다`);
      SIM.A.setPM(S, d.id, +d.g, +d.p);
    },
    sub(d) { SIM.A.toggleSub(S, d.id); },
    breg(d) { V.buildRegion = d.v === '' ? null : +d.v; },
    rsel(d) { V.selRegion = +d.v; },
    rmetric(d) { V.rMetric = d.v; },
    focus(d) { const r = SIM.A.toggleFocus(S, +d.v); if (!r.ok && r.why) UI.toast(r.why); },
    buildhere(d) { V.buildRegion = +d.v; V.tab = 'build'; scrollTop(); },
    churchsub(d) { SIM.A.setChurchSub(S, +d.v); },
    misreg(d) { V.misReg = +d.v; },
    misfaith(d) { V.misFaith = d.v; },
    mission() { const r = SIM.A.mission(S, V.misReg, V.misFaith); UI.toast(r.ok ? '선교를 시작했습니다' : r.why); },
    confiscate() { if (confirm('교회 재산을 몰수할까요? 종교계가 격분하고 안정도가 크게 떨어집니다.')) { const r = SIM.A.confiscate(S); if (!r.ok) UI.toast(r.why); } },
    rate(d) { SIM.A.setRate(S, d.d === 'neutral' ? NEUTRAL_RATE : S.policy.rate + +d.d); },
    policy(d) { const r = SIM.A.setPolicy(S, d.k, +d.v); if (!r.ok) UI.toast(r.why); },
    tariff(d) { SIM.A.cycleTariff(S, d.g); },
    found(d) { const r = SIM.A.found(S, d.t, d.v === '1'); UI.toast(r.ok ? `${COMPANY_TYPES[d.t].name} 설립!` : r.why); },
    disband(d) { const c = S.companies.find(x => x.id === +d.id); if (c && confirm(`${c.name}을(를) 해산할까요?`)) SIM.A.disband(S, +d.id); },
    charter(d) { const r = SIM.A.setCharter(S, +d.id, d.v); if (!r.ok && r.why) UI.toast(r.why); },
    develop(d) { const r = SIM.A.develop(S, d.r, d.reg != null && d.reg !== '' ? +d.reg : null); UI.toast(r.ok ? `${DEVELOP[d.r].name} 시작` : r.why); },
    devToggle(d, el, e) { e.preventDefault(); V.devOpen = !V.devOpen; },
    nationalize(d) { const r = SIM.A.nationalize(S, d.id); if (!r.ok) UI.toast(r.why); },
    privatize(d) { const r = SIM.A.privatize(S, d.id); if (!r.ok) UI.toast(r.why); },
    qcancel(d) { SIM.A.cancel(S, +d.i); },
    qup(d) { SIM.A.moveUp(S, +d.i); },
    close() { V.modal = null; },
    backdrop(d, el, e) { if (e.target === el && V.modal && V.modal.type !== 'welcome') V.modal = null; },
    good(d) { V.selGood = d.g || null; if (d.g) { V.tab = 'market'; V.modal = null; V.drawer = false; scrollTop(); } },
    mcat(d) { V.marketCat = d.v; },
    route(d) {
      const r = SIM.A.addRoute(S, d.g, d.n, d.d);
      if (!r) UI.toast('같은 상품을 반대 방향으로 거래하는 무역로가 있습니다');
      else UI.toast(`${GOODS[d.g].name} ${d.d === 'imp' ? '수입' : '수출'} 무역로 ${r.level}레벨`);
    },
    rlv(d) { SIM.A.routeLevel(S, +d.id, +d.d); },
    constax(d) { if (!SIM.A.toggleConsTax(S, d.g)) UI.toast('소비세 칸이 모두 찼습니다 (과세 법으로 늘릴 수 있음)'); },
    lawpick(d) { V.selLaw = V.selLaw && V.selLaw.g === d.g && V.selLaw.o === d.o ? null : { g: d.g, o: d.o }; },
    enact(d) { if (SIM.A.enact(S, d.g, d.o)) { V.selLaw = null; UI.toast('법안 제정을 시작했습니다'); } },
    lawcancel() { if (confirm('제정 중인 법안을 철회할까요?')) SIM.A.cancelLaw(S); },
    gov(d) { if (!SIM.A.toggleGov(S, d.ig)) UI.toast(S.govCooldown > 0 ? `${S.govCooldown}주 뒤에 바꿀 수 있습니다` : '정부에는 최소 한 집단이 있어야 합니다'); },
    tax(d) { SIM.A.setTax(S, +d.v); },
    tech(d) {
      const t = d.t;
      if (S.techs[t] || S.research === t) return;
      if (S.techQueue.includes(t)) { SIM.A.unqueue(S, t); return; }
      if (SIM.techAvailable(S, t)) { SIM.A.setResearch(S, t); return; }
      const list = []; queuePrereqs(t, list);
      for (const x of list) if (!S.techQueue.includes(x) && S.research !== x) S.techQueue.push(x);
      if (!S.research) { const nx = S.techQueue.find(x => SIM.techAvailable(S, x)); if (nx) SIM.A.setResearch(S, nx); }
      UI.toast(`${TECHS[t].name}까지 ${list.length}개 기술을 예약했습니다`);
    },
    improve(d) { if (!SIM.A.toggleImprove(S, d.n)) UI.toast('영향력이 부족합니다'); },
    embargo(d) { SIM.A.toggleEmbargo(S, d.n); },
    propose(d) {
      const r = SIM.A.propose(S, d.n, d.t);
      UI.toast(r.ok ? `${TREATIES[d.t].name} 체결!` : (r.why || '제안할 수 없습니다'));
    },
    break(d) { if (confirm(`${NATIONS[d.n].name}과(와)의 ${TREATIES[d.t].name}을(를) 파기할까요? (관계 −25, 위신 −5)`)) SIM.A.breakTreaty(S, d.n, d.t); },
    renew(d) { SIM.A.toggleRenew(S, d.n, d.t); },
    event(d) { SIM.A.resolve(S, +d.i); },
    logf(d) { V.logF = d.v; },
    logclear() { S.log = []; },
    chart(d) { V.chart = d.v; },
    settings() { V.modal = { type: 'settings' }; },
    save() { save(); },
    export() { const t = document.getElementById('io'); if (t) { t.value = enc(JSON.stringify(S)); t.select(); UI.toast('복사해서 보관하세요'); } },
    import() {
      const t = document.getElementById('io');
      if (!t || !t.value.trim()) return UI.toast('불러올 문자열을 붙여 넣으세요');
      try { const o = migrate(JSON.parse(dec(t.value))); if (!o) throw 0; S = o; S.speed = 0; V.modal = null; save(true); UI.toast('불러왔습니다'); }
      catch (e) { UI.toast('잘못된 문자열입니다'); }
    },
    newgame() { if (confirm('지금 게임을 버리고 새로 시작할까요?')) { newGame(S.name); V.modal = { type: 'welcome' }; save(true); } },
    rename() { const v = (document.getElementById('nm') || {}).value; if (v && v.trim()) { S.name = v.trim().slice(0, 20); UI.toast('나라 이름을 바꿨습니다'); } },
    reroll() { const v = (document.getElementById('nm') || {}).value; newGame(v && v.trim() ? v.trim().slice(0, 20) : S.name); V.modal = { type: 'welcome' }; },
    start() { const v = (document.getElementById('nm') || {}).value; if (v && v.trim()) S.name = v.trim().slice(0, 20); V.modal = null; S.speed = 1; save(true); },
    leftToggle() { V.drawer = !V.drawer; }
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    const fn = ACT[el.dataset.a];
    if (!fn) return;
    if (el.dataset.a !== 'backdrop') e.stopPropagation();
    fn(el.dataset, el, e);
    UI.render(S);
  });
  document.addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test(document.activeElement.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === ' ') { e.preventDefault(); S.speed = S.speed ? 0 : (S._lastSpeed || 1); if (S.speed) S._lastSpeed = S.speed; }
    else if (/^[1-4]$/.test(k)) { S.speed = +k; S._lastSpeed = S.speed; }
    else if (k === 'Escape') { if (V.drawer) V.drawer = false; else if (V.modal && V.modal.type !== 'welcome') V.modal = null; }
    else {
      const tabs = { j: 'region', e: 'policy', c: 'corp', b: 'build', m: 'market', l: 'laws', t: 'tech', d: 'dip', p: 'pops', o: 'overview', g: 'politics', r: 'trade', u: 'budget' };
      if (tabs[k.toLowerCase()]) V.tab = tabs[k.toLowerCase()]; else return;
    }
    UI.render(S);
  });

  /* ── 루프 ─────────────────────────────── */
  function frame(now) {
    const dt = Math.min(1000, now - last); last = now;
    const blocked = S.pending || (V.modal && V.modal.type === 'welcome');
    if (S.speed > 0 && !blocked) {
      acc += dt * RATE[S.speed] / 1000;
      let n = 0;
      while (acc >= 1 && n < 20) { SIM.tick(S); acc -= 1; n++; if (S.pending) { acc = 0; break; } }
      if (n) dirty = true;
    } else acc = 0;
    if (dirty && now - lastRender > (S.speed >= 3 ? 300 : 200)) { UI.render(S); dirty = false; lastRender = now; }
    requestAnimationFrame(frame);
  }

  S = load();
  if (!S) { newGame(); V.modal = { type: 'welcome' }; }
  UI.render(S);
  requestAnimationFrame(frame);
  setInterval(() => save(true), 15000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(true); });
  window.addEventListener('pagehide', () => save(true));
  window.addEventListener('resize', () => UI.render(S));
  window.__century = () => S;
})();
