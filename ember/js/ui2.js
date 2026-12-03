/* 변경의 불씨 — 화면 2판: 새 개척 순서(행성 만들기 → 착륙지 고르기 → 개척민), 세계·외교 창, 죄수·길들인 동물·길들이기 버튼 */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI;
const $ = s => document.querySelector(s);
const esc = G.esc;
const first = n => String(n).split(' ')[0];
const ACT = UI.ACT;

/* ───────────── 새 개척 ───────────── */
function setupInit() {
  const st = { step: 'title', diff: 'normal', size: 200, name: '잿불 마을', pseed: Math.floor(Math.random() * 1e9), psize: 50, ptemp: 0, pocean: 0.4, site: null, hover: null, cols: [] };
  while (st.cols.length < 3) st.cols.push(G.rollColonist(Math.random, st.cols.map(c => c.name)));
  return st;
}
function planetOf(st) { const P = G.PLANET_SIZES.find(x => x.k === st.psize); return G.genPlanet(st.pseed, P.n, { temp: st.ptemp, ocean: st.pocean }); }
function climText(pl, i) {
  const c = G.tileClimate(pl, i), B = G.BIOMES[G.tileBiome(pl, i)];
  const rain = c.rain < 0.3 ? '매우 적음' : c.rain < 0.6 ? '적음' : c.rain < 1.1 ? '보통' : '많음';
  return { B, c, rain };
}
function siteInfo(st) {
  const pl = planetOf(st), i = st.site != null ? st.site : st.hover;
  if (i == null) return '<p class="dim">지구본을 끌어 돌리고(휠·두 손가락으로 확대), 정착할 곳을 누르세요.</p>';
  const { B, c, rain } = climText(pl, i);
  const why = G.canSettle(pl, i, st.facsPreview ? st.facsPreview.setl : null);
  const lat = pl.lat[i] * 180 / Math.PI, lon = pl.lon[i] * 180 / Math.PI;
  const near = st.facsPreview ? st.facsPreview.setl.map(s => ({ s, d: G.angDist(pl, s.t, i) })).filter(o => o.d < 0.5).sort((a, b) => a.d - b.d).slice(0, 4) : [];
  return `<h3 style="color:${B.col}">${B.name}${B.ocean ? '' : ' · ' + G.HILLS[pl.hill[i]]}</h3>
    <p class="small dim">위도 ${Math.abs(lat).toFixed(1)}°${lat >= 0 ? '북' : '남'} · 경도 ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? '동' : '서'}</p>
    ${B.ocean ? '' : `<p class="small">${esc(B.desc || '')}</p>
    <div class="kv"><span>연평균 기온</span><b>${Math.round(c.mean)}°C</b><span>여름 최고 / 겨울 최저</span><b>${Math.round(c.max)}° / ${Math.round(c.min)}°</b>
    <span>농사철</span><b>${c.grow >= 48 ? '일 년 내내' : c.grow + '일 / 48일'}</b><span>강수</span><b>${rain}</b><span>강</span><b>${pl.river[i] ? '있음' : '없음'}</b><span>난이도</span><b>${B.grade || '-'}</b></div>`}
    ${near.length ? `<p class="small"><b>가까운 정착지</b><br>${near.map(o => { const f = st.facsPreview.facs.find(q => q.id === o.s.f); return `<span style="color:${f.col}">●</span> ${esc(o.s.name)} <span class="dim">(${f.name}, ${G.REL[G.facRel(f)]})</span>`; }).join('<br>')}</p>` : ''}
    ${why ? `<p class="bad small">${why}</p>` : ''}`;
}
let globeCleanup = null;
function mountGlobe(cv, pl, opts) {
  const fit = () => { const r = cv.getBoundingClientRect(); const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.max(200, r.width * d); cv.height = Math.max(200, r.height * d); draw(); };
  let raf = 0;
  const draw = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; G.globe.draw(cv, pl, opts()); }); };
  G.globe.attach(cv, pl, { redraw: draw, onPick: i => { if (opts().onPick) opts().onPick(i); draw(); }, onHover: i => { if (opts().onHover) opts().onHover(i); draw(); } });
  window.addEventListener('resize', fit);
  if (globeCleanup) globeCleanup();
  globeCleanup = () => window.removeEventListener('resize', fit);
  setTimeout(fit, 0);
  return draw;
}
UI.title = function () {
  const el = $('#title'); el.hidden = false; $('#hud').hidden = true;
  if (!UI.setup) UI.setup = setupInit();
  const st = UI.setup, has = !!G.loadRaw();
  el.classList.toggle('wide', st.step === 'site');
  if (st.step === 'title') {
    el.innerHTML = `<div class="tbox"><h1>변경의 불씨</h1><p class="sub">거대한 행성 어딘가, 제국의 끝자락에 마을을 일구는 중세 판타지 개척 시뮬레이션</p>
      <div class="row c">${has ? '<button class="btn primary big" data-a="continue">이어하기</button>' : ''}<button class="btn ${has ? '' : 'primary'} big" data-a="ts" data-v="planet">새 개척</button></div>
      <p class="small dim c" style="margin-top:28px">콜로니 시뮬레이션(림월드류) 장르의 구조를 바탕으로 한 창작물입니다. 이름·그림·설정은 모두 새로 만들었습니다.</p></div>`;
    return;
  }
  if (st.step === 'planet') {
    el.innerHTML = `<div class="tbox"><h1>행성 만들기</h1><p class="sub">씨앗이 같으면 같은 행성이 만들어집니다.</p>
      <div class="opts"><label>행성 씨앗 <input id="pseed" value="${st.pseed}" inputmode="numeric"></label>
      <label>행성 크기 <select id="psize">${G.PLANET_SIZES.map(P => `<option value="${P.k}" ${st.psize === P.k ? 'selected' : ''}>${P.name} · ${P.n.toLocaleString()}칸</option>`).join('')}</select></label>
      <label>전체 기온 <select id="ptemp"><option value="-7" ${st.ptemp === -7 ? 'selected' : ''}>추운 행성</option><option value="0" ${st.ptemp === 0 ? 'selected' : ''}>보통</option><option value="6" ${st.ptemp === 6 ? 'selected' : ''}>더운 행성</option></select></label>
      <label>바다 비율 <select id="pocean"><option value="0.3" ${st.pocean === 0.3 ? 'selected' : ''}>적음(30%)</option><option value="0.4" ${st.pocean === 0.4 ? 'selected' : ''}>보통(40%)</option><option value="0.55" ${st.pocean === 0.55 ? 'selected' : ''}>많음(55%)</option></select></label></div>
      <div class="row c" style="margin-top:18px"><button class="btn" data-a="ts" data-v="title">뒤로</button><button class="btn primary big" data-a="ts-gen">행성 만들기 ▶</button></div></div>`;
    return;
  }
  if (st.step === 'site') {
    const pl = planetOf(st);
    if (!st.facsPreview) st.facsPreview = G.genFactions(st.pseed, pl, null);
    el.innerHTML = `<div class="sitebox"><canvas id="globe"></canvas><aside class="sitepanel"><h2>착륙지 고르기</h2><div id="siteinfo"></div>
      <label class="small">마을 지도 크기 <select id="tsize">${[[100, '작게 100×100'], [150, '보통 150×150'], [200, '크게 200×200'], [250, '아주 크게 250×250']].map(([v, n]) => `<option value="${v}" ${st.size === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <h4>세력</h4><div class="facs">${st.facsPreview.facs.map(f => `<div class="small"><span style="color:${f.col}">●</span> ${esc(f.name)} <span class="dim">${G.FTYPES[f.type].name} · ${G.REL[G.facRel(f)]}</span></div>`).join('')}</div>
      <div class="row"><button class="btn" data-a="ts" data-v="planet">뒤로</button><button class="btn" data-a="ts-random">무작위 온대 지역</button><button class="btn primary" id="sitego" data-a="ts-site">여기에 정착 ▶</button></div></aside></div>`;
    const info = () => { UI.patch($('#siteinfo'), siteInfo(st)); const ok = st.site != null && !G.canSettle(pl, st.site, st.facsPreview.setl); $('#sitego').disabled = !ok; };
    const draw = mountGlobe($('#globe'), pl, () => ({ sel: st.site, hover: st.hover, setl: st.facsPreview.setl, facs: st.facsPreview.facs, onPick: i => { st.site = i; info(); }, onHover: i => { if (st.hover !== i) { st.hover = i; if (st.site == null) info(); } } }));
    UI.siteRedraw = () => { info(); draw(); };
    info();
    return;
  }
  // 개척민
  const card = (c, k) => `<div class="ccard"><div class="ch"><b>${esc(c.name)}</b> <span class="dim">${c.age}세</span><button class="btn sm" data-a="reroll" data-v="${k}">⚄ 다시</button></div>
    <p class="small">${esc(c.story.c)} → <b>${esc(c.story.a)}</b></p><p class="small">${c.traits.map(t => `<span class="tag" title="${esc(G.TRAITS[t].desc)}">${G.TRAITS[t].name}</span>`).join(' ')}</p>${UI.talLine ? UI.talLine(c) : ''}
    <div class="skills mini">${G.SKILLS.map(s => `<div class="sk"><span>${s.name}${c.sk[s.k].pas ? '🔥'.repeat(c.sk[s.k].pas) : ''}</span>${UI.barH(c.sk[s.k].lv / 20, 'sk')}<b>${c.sk[s.k].lv}</b></div>`).join('')}</div>
    ${c.no.length ? `<p class="small warn">못 하는 일: ${c.no.map(k => G.WORKS.find(w => w.k === k).name).join(', ')}</p>` : ''}</div>`;
  const pl = planetOf(st), { B, c } = climText(pl, st.site);
  el.innerHTML = `<div class="tbox"><h1>개척민</h1><p class="sub">${B.name} · ${G.HILLS[pl.hill[st.site]]} · 연평균 ${Math.round(c.mean)}°C · 지도 ${st.size}×${st.size}</p>
    <div class="opts"><label>마을 이름 <input id="tname" value="${esc(st.name)}" maxlength="12"></label>
    <label>난이도 <select id="tdiff"><option value="peace" ${st.diff === 'peace' ? 'selected' : ''}>평화 — 습격이 드물고 약함</option><option value="normal" ${st.diff === 'normal' ? 'selected' : ''}>보통</option><option value="harsh" ${st.diff === 'harsh' ? 'selected' : ''}>혹독 — 잦은 습격, 더 추운 겨울</option></select></label>${G.tellerSelect ? G.tellerSelect(st) : ''}${(G.SETUP_X || []).map(f => f.html(st)).join('')}</div>
    <div class="ccards" style="margin-top:12px">${st.cols.map(card).join('')}</div>
    <div class="row c"><button class="btn" data-a="ts" data-v="site">뒤로</button><button class="btn primary big" data-a="start">개척을 시작한다</button></div></div>`;
};
function readPlanet() {
  const st = UI.setup;
  if ($('#pseed')) st.pseed = (+$('#pseed').value >>> 0) || st.pseed;
  if ($('#psize')) st.psize = +$('#psize').value;
  if ($('#ptemp')) st.ptemp = +$('#ptemp').value;
  if ($('#pocean')) st.pocean = +$('#pocean').value;
  if ($('#tsize')) st.size = +$('#tsize').value;
  if ($('#tname')) st.name = $('#tname').value || st.name;
  if ($('#tdiff')) st.diff = $('#tdiff').value;
  if ($('#tteller')) st.teller = $('#tteller').value;
  for (const f of G.SETUP_X || []) f.read(st, $);
}
Object.assign(ACT, {
  ts: v => { readPlanet(); UI.setup.step = v; UI.title(); },
  'ts-gen': () => { readPlanet(); const st = UI.setup; st.facsPreview = null; st.site = null; const pl = planetOf(st); st.facsPreview = G.genFactions(st.pseed, pl, null); st.step = 'site'; UI.title(); },
  'ts-random': () => {
    const st = UI.setup, pl = planetOf(st), list = [];
    for (let i = 0; i < pl.n; i++) if (G.tileBiome(pl, i) === 'temperate' && pl.hill[i] <= 2 && !G.canSettle(pl, i, st.facsPreview.setl)) list.push(i);
    if (!list.length) return; st.site = list[Math.floor(Math.random() * list.length)]; G.globe.lookAt(pl, st.site); UI.siteRedraw && UI.siteRedraw();
  },
  'ts-site': () => { readPlanet(); const st = UI.setup; if (st.site == null) return; st.step = 'colonists'; UI.title(); },
  reroll: v => { readPlanet(); UI.setup.cols[+v] = G.rollColonist(Math.random, UI.setup.cols.filter((c, k) => k !== +v).map(c => c.name)); UI.title(); },
  start: () => {
    readPlanet(); const st = UI.setup, P = G.PLANET_SIZES.find(x => x.k === st.psize);
    const mapSeed = (Math.imul(st.pseed ^ 0x2545f491, 2654435761) ^ (st.site * 40503)) >>> 0;
    G.newGame(Object.assign({ seed: mapSeed, size: st.size, diff: st.diff, teller: st.teller, name: st.name, colonists: st.cols, planet: { seed: st.pseed, n: P.n, temp: st.ptemp, ocean: st.pocean }, site: st.site }, st.x || {}));
    if (globeCleanup) globeCleanup();
    $('#title').classList.remove('wide');
    UI.setup = null; G.startHud();
  },
  newgame: () => { UI.closeModal(); UI.setup = null; G.stopGame(); UI.title(); },
});

/* ───────────── 세계·외교 창 ───────────── */
function worldSide() {
  const S = G.S;
  let h = `<h4>세력</h4>`;
  for (const f of S.facs) {
    const T = G.FTYPES[f.type], rel = G.facRel(f), n = S.setl.filter(s => s.f === f.id).length;
    h += `<div class="fac"><div><span style="color:${f.col}">●</span> <b>${esc(f.name)}</b> <span class="dim small">${T.name}${n ? ' · 정착지 ' + n : ''}</span></div>
      <div class="need"><span class="${rel === 'hostile' ? 'bad' : rel === 'ally' ? 'good' : ''}">${G.REL[rel]}</span>${UI.barH((f.gw + 100) / 200, rel === 'hostile' ? 'bad' : rel === 'ally' ? 'good' : '')}<b>${f.gw > 0 ? '+' : ''}${Math.round(f.gw)}</b></div>
      ${T.perm ? '<p class="small dim">늘 적대하는 무리입니다.</p>' : `<div class="row"><button class="btn sm" data-a="gift" data-v="${f.id}:100">금화 100 선물</button><button class="btn sm" data-a="gift" data-v="${f.id}:300">금화 300 선물</button>${rel === 'ally' ? `<button class="btn sm primary" data-a="aid" data-v="${f.id}">⚔ 지원군 요청</button>` : ''}</div>`}</div>`;
  }
  h += `<h4>의뢰</h4>`;
  if (!S.quests.length) h += '<p class="dim small">들어온 의뢰가 없습니다. 우호 세력이 가끔 도움을 청합니다.</p>';
  const stock = G.colonyStock();
  for (const q of S.quests) {
    const f = G.fac(q.f), have = stock[q.k] || 0;
    h += `<div class="fac"><b>${esc(f ? f.name : '?')}</b>: ${G.ITEM[q.k].name} ${q.n} <span class="dim small">(가진 것 ${have})</span><br><span class="small">보상 금화 ${q.gold} · 호의 +${q.gw} · 남은 기한 ${G.durText(q.until - S.tick)}</span>
      <div class="row"><button class="btn sm ${have >= q.n ? 'primary' : ''}" data-a="quest" data-v="${q.id}" ${have >= q.n ? '' : 'disabled'}>보내기</button></div></div>`;
  }
  h += `<p class="small dim">금화: ${G.countItem('gold')}</p>`;
  return h;
}
UI.openWorld = function () {
  const S = G.S;
  if (!S.planet) {
    UI.openKind('world', `<h2>세계</h2><p class="small dim">이 저장은 행성이 없던 판에서 만들어졌습니다. 세력과 외교만 볼 수 있습니다.</p><div id="wside">${worldSide()}</div>`, 'wide');
    return;
  }
  const pl = G.genPlanet(S.planet.seed, S.planet.n, S.planet);
  UI.openKind('world', `<h2>세계 — ${G.BIOMES[S.biome].name}에 자리한 ${esc(S.name)}</h2><div class="worldbox"><canvas id="wglobe"></canvas><div id="wside">${worldSide()}</div></div>`, 'wide');
  G.globe.lookAt(pl, S.planet.site);
  const st = { hover: null };
  mountGlobe($('#wglobe'), pl, () => ({ site: S.planet.site, hover: st.hover, setl: S.setl, facs: S.facs, onHover: i => { st.hover = i; } }));
};
UI.refreshWorld = function () { const el = $('#wside'); if (el) UI.patch(el, worldSide()); };
Object.assign(ACT, {
  gift: v => { const [fid, n] = v.split(':').map(Number); const e = G.gift(fid, n); if (e) G.msg(e, 'bad'); UI.refreshWorld(); },
  aid: v => { const e = G.callAid(+v); if (e) G.msg(e, 'warn'); else UI.closeModal(); UI.refreshWorld(); },
  quest: v => { const e = G.fulfillQuest(+v); if (e) G.msg(e, 'bad'); UI.refreshWorld(); },
  prisonbed: v => { const b = G.S.blds.get(+v); if (!b) return; b.prison = !b.prison; for (const p of G.S.pawns) if (p.bed === b.id) p.bed = null; G.C.roomDirty = true; UI.refresh(true); },
  forb: v => { const it = G.S.items.get(+v); if (it) { it.forb = !it.forb; if (!it.forb) it.ruin = false; } UI.refresh(true); },
  cap: v => { const S = G.S, id = +v; if (S.capSet[id]) delete S.capSet[id]; else S.capSet[id] = true; UI.refresh(true); },
  pmode: v => { const [id, m] = v.split(':'); const p = G.pawn(+id); if (p) p.pmode = m; UI.refresh(true); },
  tame1: v => { const S = G.S, id = +v; if (S.tameSet[id]) delete S.tameSet[id]; else { S.tameSet[id] = true; delete S.huntSet[id]; } UI.refresh(true); },
  slaughter: v => { const S = G.S, id = +v; if (S.huntSet[id]) delete S.huntSet[id]; else S.huntSet[id] = true; UI.refresh(true); },
});
const _refresh = UI.refresh; let lastW = 0;
UI.refresh = function (force) { _refresh(force); if (UI.modalKind === 'world' && (force || performance.now() - lastW > 1500)) { lastW = performance.now(); UI.refreshWorld(); } };
/* 살펴보기 창에 덧붙는 버튼 */
UI.extraPawn = function (p) {
  const S = G.S, K = G.KINDS[p.kind];
  let h = '';
  if (p.fac === 'enemy' && p.down && K.humanoid) {
    const beds = [...S.blds.values()].some(b => !b.bp && b.prison && G.BLD[b.t].bed);
    h += `<div class="row"><button class="btn ${S.capSet[p.id] ? 'danger' : 'primary'}" data-a="cap" data-v="${p.id}">${S.capSet[p.id] ? '포획 취소' : '⚯ 포획 지정'}</button></div>${beds ? '' : '<p class="small warn">죄수용 침대가 있어야 데려옵니다(침대를 선택해 지정).</p>'}`;
  }
  if (p.fac === 'prisoner') {
    h += `${UI.barH(Math.max(0, 1 - (p.resist || 0) / 60), 'good')}<p class="small">저항 ${Math.round(p.resist || 0)}${p.resist <= 0 ? ' — 설득하면 합류할 수 있습니다' : ''} · 배부름 ${Math.round(p.food * 100)}%</p>
      <div class="row">${[['recruit', '영입 설득'], ['hold', '가두기만'], ['release', '풀어 주기']].map(([m, n]) => `<button class="btn sm ${p.pmode === m ? 'primary' : ''}" data-a="pmode" data-v="${p.id}:${m}">${n}</button>`).join('')}</div>
      <p class="small dim">교도 작업을 맡은 정착민이 밥을 주고 설득합니다(사교 기술이 높을수록 빠름). 풀어 주면 소속 세력의 호의가 오릅니다.</p>`;
  }
  if (p.fac === 'pet') {
    h += `<p class="small">${p.pname ? '이름: <b>' + esc(p.pname) + '</b> · ' : ''}${K.guard ? '적이 오면 함께 싸웁니다.' : '마을 근처를 돌아다닙니다.'}</p>`;
    if (K.prod) h += `<div class="need"><span>${G.ITEM[K.prod.t].name}</span>${UI.barH((p.prodT || 0) / (K.prod.days * G.DAY), 'good')}<b></b></div>`;
    h += `<div class="row"><button class="btn sm ${S.huntSet[p.id] ? 'danger' : ''}" data-a="slaughter" data-v="${p.id}">${S.huntSet[p.id] ? '도살 취소' : '† 도살 지정'}</button></div>`;
  }
  if (p.fac === 'wild' && K.tame != null) {
    const food = K.eats === 'meat' ? '고기·달걀' : '채소·곡물';
    h += `<div class="row"><button class="btn sm ${S.tameSet[p.id] ? 'danger' : ''}" data-a="tame1" data-v="${p.id}">${S.tameSet[p.id] ? '길들이기 취소' : '♉ 길들이기 지정'}</button></div><p class="small dim">난이도 ${Math.round(K.tame * 100)}% · 먹이: ${food}${K.prod ? ' · 산물: ' + G.ITEM[K.prod.t].name : ''}${K.guard ? ' · 경비 동물' : ''}</p>`;
  }
  return h;
};
})();
