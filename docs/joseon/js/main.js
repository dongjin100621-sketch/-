'use strict';
/* 조선 가문기 — 시작 화면·진행·입력·저장·근대 단계 넘기기 */

const Game = {S: null, speed: 0, prevSpeed: 1, last: 0, acc: 0, lastSave: 0, lastRender: 0};
const SPEED_MS = [0, 240, 100, 35, 6]; // 하루에 걸리는 시간(ms). 한 달 = 30일
const HANDOFF_KEY = 'joseon-handoff';
const BGS = [['scholar', '선비', '학문 12 — 과거와 문관의 길'], ['steward', '살림꾼', '정사 12 — 땅과 곳간을 불린다'], ['warrior', '무반', '무예 12 — 무과와 군공'], ['courtier', '세객', '처세 11·모략 9 — 연줄과 정치']];

function titleScreen() {
  const has = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } })();
  const st = {clan: 0, bg: 'scholar'};
  const html = () => `<div class="title">
    <h1>조선 가문기</h1><p class="sub">1394 – 1953 – 2026 · 양반 가문 경영과 근대 경제</p>
    <p class="lead">한양 천도의 해 1394년, 지방 향반 가문의 가주로 시작한다. 땅과 노비를 경영하고, 자식을 가르쳐 과거에 붙이고, 혼맥과 당파로 벼슬길을 넓히며
    사화와 환국, 임진왜란과 병자호란, 대동법과 세도 정치, 개항과 국권 피탈, 광복과 6·25를 가문의 이름으로 넘는다. 1953년 정전 뒤에는 가문의 재산으로 기업을 세워 2026년까지 빅토리아풍 경제 경영 단계를 이어 간다.
    <span class="dim">(인물 중심 대전략 장르(가문·후계·능력치)와 빅토리아 장르의 경제 체계에서 착안한 창작물입니다. 왕·사건·제도는 실제 연도대로 다루되 효과와 수치는 게임용 근사이며, 플레이어 가문과 명문가의 행보는 창작입니다. 조선 건국은 1392년이고, 1394년은 한양 천도의 해입니다.)</span></p>
    ${has ? `<button class="btn big" data-t="continue">이어 하기</button>` : ''}
    <div class="setup">
      <h3>가문(성씨·본관)</h3>
      <div class="seg">${PLAYER_CLANS.map((c, i) => `<button class="btn sm ${st.clan === i ? 'on' : 'ghost'}" data-t="clan" data-v="${i}">${c.bon} ${c.s}씨</button>`).join('')}</div>
      <p class="small dim">종가: ${esc(PLAYER_CLANS[st.clan].seat)} (${DO_INFO[doOf(ridByName(PLAYER_CLANS[st.clan].seat))].n})</p>
      <label>가주 이름(성 빼고 두 글자)<input id="tName" maxlength="3" placeholder="비우면 무작위" autocomplete="off"></label>
      <h3>가주의 자질</h3>
      <div class="cts">${BGS.map(([k, n, d]) => `<button class="ct ${st.bg === k ? 'on' : ''}" data-t="bg" data-v="${k}"><b>${n}</b><span>${d}</span></button>`).join('')}</div>
      <button class="btn big" data-t="start">가문을 일으킨다</button>
      <button class="btn ghost sm" data-t="import">저장 문자열 불러오기</button>
    </div>
    <p class="small dim credit">지도: 통계청 2013년 시군구 경계(남)·geoBoundaries 북한 행정 구역을 조선 8도·권역으로 묶은 근사(조선의 실제 군현 경계와 다르다). 1953년 이후 단계는 이 저장소의 「한강의 기적」 경제 체계를 이어 쓴다.</p>
  </div>`;
  const box = $('#titleBox'); box.hidden = false; box.innerHTML = html();
  box.onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const t = b.dataset.t;
    if (t === 'clan' || t === 'bg') { const nm = $('#tName').value; st[t] = t === 'clan' ? +b.dataset.v : b.dataset.v; box.innerHTML = html(); $('#tName').value = nm; }
    else if (t === 'start') { const nm = ($('#tName').value || '').trim(); Game.S = newGame({clan: st.clan, bg: st.bg, name: nm || undefined, seed: Date.now() % 2147483647}); startGame(true); }
    else if (t === 'continue') { try { Game.S = loadStr(localStorage.getItem(SAVE_KEY)); startGame(false); } catch (err) { toast('저장을 불러오지 못했습니다: ' + err.message); } }
    else if (t === 'import') importDialog();
  };
}
function startGame(fresh) {
  $('#titleBox').hidden = true; $('#game').hidden = false;
  if (!Game.mapReady) {
    MapView.init($('#map'), (r, level) => { if (!DG[r]) return; if (level === 0) MapView.focus(DG[r].z); else if (level === 1) MapView.focus(DG[r].u, 90); UI.region = r; if (UI.tab !== 'estate') UI.tab = 'estate'; renderAll(); });
    Game.mapReady = true;
  }
  UI.ch = Game.S.fam.head; UI.tab = 'person'; Game.speed = 0;
  renderAll();
  setTimeout(() => { MapView.reset(); paintMap(); }, 30);
  if (fresh) helpDialog();
}

/* ── 진행 ── */
function setSpeed(v) { if (v > 0) Game.prevSpeed = v; Game.speed = v; renderTop(); }
function loop(ts) {
  requestAnimationFrame(loop);
  const S = Game.S; if (!S || $('#game').hidden) { Game.last = ts; return; }
  const dt = Math.min(1000, ts - (Game.last || ts)); Game.last = ts;
  if (S.queue.length && !$('#modal').classList.contains('open')) { if (Game.speed) Game.resume = Game.speed; Game.speed = 0; renderEvent(); renderTop(); }
  if (Game.speed > 0 && !S.queue.length && !(S.over && (S.over.go || S.over.end))) {
    Game.acc += dt;
    // 빠른 속도에서는 한 프레임에 여러 날을 진행한다(사건이 생기면 멈춤)
    let n = 0;
    while (Game.acc >= SPEED_MS[Game.speed] && n < 40) { Game.acc -= SPEED_MS[Game.speed]; n++; dayTick(S); if (S.queue.length || S.over) break; }
    if (n) { UI.dirty = true; if (S.queue.length) { Game.acc = 0; Game.resume = Game.speed; Game.speed = 0; renderEvent(); } }
  } else Game.acc = 0;
  if (S.over && S.over.go && !Game.leaving) { Game.leaving = true; goModern(); }
  else if (S.over && S.over.end && !Game.ended) { Game.ended = true; gameOver(); }
  // 달이 바뀌거나 사건이 있을 때만 전체를 다시 그린다. 날짜만 바뀌면 위 막대만
  if (UI.dirty && ts - Game.lastRender > 120) { Game.lastRender = ts; UI.dirty = false; if (S.t !== Game.lastT || UI.force || S.queue.length) { Game.lastT = S.t; UI.force = false; renderAll(); } else renderTop(); }
  if (ts - Game.lastSave > 15000) { Game.lastSave = ts; save(); }
}
function save() { try { if (Game.S) localStorage.setItem(SAVE_KEY, saveStr(Game.S)); } catch (e) { /* 저장 공간 없음 */ } }
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

/* ── 근대 단계로 ── 가문의 재산·가주 능력을 넘긴다 */
function handoffData(S) {
  const H0 = head(S);
  const st = {}; STAT_K.forEach(k => { st[k] = statOf(S, H0, k); });
  return {v: 1, fam: S.fam.n, s: S.fam.s, bon: S.fam.bon, name: fullName(S, H0), age: ageOf(S, H0), st, tr: H0.tr.map(t => TRAITS[t] ? TRAITS[t].n : t),
    wealthSeok: Math.round(wealth(S)), rice: Math.round(S.est.rice), land: totalLand(S), biz: Math.round(bizValue(S)), pres: Math.round(S.fam.pres), gens: S.ach.gens || 1,
    indep: S.flags.indep || 0, collab: S.flags.collab || 0, seat: regionName(S.fam.seat), won: Math.round(wealth(S) * wonPer(1953))};
}
function goModern() {
  const S = Game.S, d = handoffData(S);
  try { localStorage.setItem(HANDOFF_KEY, JSON.stringify(d)); } catch (e) { /* */ }
  save();
  showModal(`<h2>근대 경제 단계</h2><p>${esc(d.fam)} ${d.gens}대 가주 ${esc(jo(d.name, '이', '가'))} 재산 ${esc(fmtWealth(S, wealth(S)))}로 1953년 재건의 시대를 연다.</p><p class="small dim">가문의 재산은 창업 자본으로, 가주의 정사·처세는 경영 능력으로 이어진다.</p><div class="btns"><a class="btn big" href="modern/index.html?from=joseon">1953년으로</a><button class="btn ghost" data-a="close">조선 단계에 머문다</button></div>`);
}
function gameOver() {
  const S = Game.S, d = handoffData(S), R = clanRank(S);
  showModal(`<h2>가문 연대기</h2><div class="kpis"><div><em>대수</em><b>${d.gens}대</b></div><div><em>재산</em><b>${esc(fmtWealth(S, wealth(S)))}</b></div><div><em>명망</em><b>${d.pres}</b></div><div><em>가문 순위</em><b>${R.rank}위</b></div></div>
    <p class="small">문과 급제 ${Object.values(S.chars).filter(c => c.fam === 'p' && c.gw.includes('mun')).length}명 · 무과 ${Object.values(S.chars).filter(c => c.fam === 'p' && c.gw.includes('mu')).length}명 · 정승·판서 ${new Set(S.log.filter(l => l.k === 'off' && /(영의정|좌의정|우의정|판서|대신)/.test(l.m)).map(l => l.m.split(/[이가] /)[0])).size}명</p>
    <div class="btns"><button class="btn" data-a="toModern">그래도 근대 단계로</button><button class="btn ghost" data-a="newgame">새 가문</button></div>`);
}

/* ── 입력 ── */
function act(a, d) {
  const S = Game.S; if (!S) return;
  const c = S.chars[UI.ch] || head(S);
  let err = '';
  switch (a) {
    case 'tab': UI.tab = UI.tab === d.v ? null : d.v; break;
    case 'tabClose': UI.tab = null; break;
    case 'mode': UI.mode = d.v; break;
    case 'speed': setSpeed(+d.v); return;
    case 'menu': menuDialog(); return;
    case 'ts': setTextScale(d.v); menuDialog(); return;
    case 'close': closeModal(); return;
    case 'choose': { resolveChoice(S, +d.v); closeModal(); if (S.queue.length) renderEvent(); else if (Game.resume) { Game.speed = Game.resume; Game.resume = 0; } break; }
    case 'ch': UI.ch = d.v; UI.tab = 'person'; $('#panel').scrollTop = 0; break;
    case 'region': UI.region = d.v; MapView.focus(d.v, 60); break;
    case 'eduK': c.edu.k = d.v; break;
    case 'eduT': c.edu.t = +d.v; break;
    case 'focus': c.focus = d.v; break;
    case 'seek': err = seekOffice(S, c, +d.v, UI.offT || ''); if (!err) { toast('벼슬을 얻었다'); UI.offT = ''; } break;
    case 'offT': UI.offT = d.v; break;
    case 'pol': err = setPolicy(S, c, 's', d.v); break;
    case 'chilsa': err = setPolicy(S, c, 'f', d.v); break;
    case 'offAct': err = officeAct(S, c); if (!err) toast('직무를 수행했다'); break;
    case 'fm': err = setFarm(S, UI.region, d.k, d.v); break;
    case 'rentAll': setAllRent(S, +d.v); break;
    case 'rk': UI.rk = d.v; break;
    case 'rcrew': UI.rcrew = d.v; break;
    case 'reclaim2': err = startReclaim(S, UI.region, UI.rk || 'gaegan', +d.v, UI.rcrew || 'norm'); break;
    case 'hwan': err = borrowHwan(S, +d.v); break;
    case 'bld': err = startBuild(S, UI.region, d.v); break;
    case 'demo': err = demolish(S, UI.region, d.v); break;
    case 'livB': err = buyLiv(S, UI.region, d.v, +d.n); break;
    case 'livS': err = sellLiv(S, UI.region, d.v, +d.n); break;
    case 'tech': err = learnTech(S, d.v); break;
    case 'resign': err = resign(S, c); break;
    case 'petition': err = petition(S, c); break;
    case 'marry': err = marry(S, c, d.v); if (!err) toast('혼인했다'); break;
    case 'rate': setAllRent(S, +d.v); break;
    case 'buy': err = buyLand(S, UI.region, +d.v); break;
    case 'buyMax': err = buyMax(S, UI.region); break;
    case 'farmAll': { const n = farmAll(S, d.k, d.v === 'far' ? 'far' : +d.v); toast(`${n}곳에 적용했다`); break; }
    case 'auto': autoCfg(S)[d.k] = +d.v; if (d.k === 'edu' && +d.v) eduAll(S, +d.v); break;
    case 'seekAll': { const R = seekAll(S, +d.v); toast(R.msg); break; }
    case 'marryAll': { const R = marryAll(S); toast(R.msg); break; }
    case 'sell': err = sellLand(S, UI.region, +d.v); break;
    case 'reclaim': err = reclaimLand(S, UI.region, +d.v); break;
    case 'pond': err = buildPond(S, UI.region); break;
    case 'invest': err = invest(S, d.v, +d.m); break;
    case 'divest': divest(S, d.v); break;
    case 'jesa': S.est.jesa = +d.v; break;
    case 'sadang': err = doSadang(S); break;
    case 'jokbo': err = doJokbo(S); break;
    case 'seowon': err = doSeowon(S); break;
    case 'relief': err = relief(S, +d.v); break;
    case 'facSwitch': if (S.fam.pres < 10) err = '명망이 모자랍니다(10)'; else { S.fam.pres -= 10; S.fam.fac = d.v; logMsg(S, 'fac', `${jo(S.fam.n, '이', '가')} ${jo(facN(d.v), '으로', '로')} 당적을 옮기다.`); } break;
    case 'adopt': err = adoptHeir(S); break;
    case 'logF': UI.logF = d.v; break;
    case 'toModern': closeModal(); S.over = S.over || {}; S.over.end = 0; S.over.go = 1; Game.leaving = false; break;
    case 'newgame': try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ } location.reload(); return;
    default: if (typeof socAct === 'function') { const m = socAct(S, a, d); if (m) toast(m); }
  }
  if (err) toast(err);
  renderAll();
}
function adoptHeir(S) {
  if (heirOf(S)) return '이미 후계가 있습니다';
  if (S.est.rice < 50) return '곳간이 모자랍니다(50석)';
  S.est.rice -= 50;
  const H0 = head(S);
  const a = newChar(S, {b: S.t - 12 * ri(S, 6, 16), st: {hak: ri(S, 4, 10), jeong: ri(S, 4, 10), mu: ri(S, 3, 9), cheo: ri(S, 3, 9), mo: ri(S, 3, 9)}, tr: [], fa: H0.id, loc: S.fam.seat, adopted: 1, kid: 1});
  a.edu = {k: 'hak', t: 1, xp: 0}; H0.kids.push(a.id); H0.adopt = a.id;
  if (ageOf(S, a) >= 16) growUp(S, a);
  logMsg(S, 'fam', `일가에서 ${jo(fullName(S, a), '을', '를')} 양자로 들였다.`);
  return '';
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || $('#game').hidden && !$('#modal').contains(el)) return;
  act(el.dataset.a, el.dataset);
});
document.addEventListener('keydown', e => {
  if (!Game.S || $('#game').hidden || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if ($('#modal').classList.contains('open')) { if (e.key === 'Escape' && !Game.S.queue.length) closeModal(); return; }
  if (e.code === 'Space') { e.preventDefault(); setSpeed(Game.speed ? 0 : Game.prevSpeed || 1); }
  else if (/^[1-4]$/.test(e.key)) setSpeed(+e.key);
  else if (e.key === 'Escape') { UI.tab = null; renderAll(); }
});

/* ── 창 ── */
/* 글자 크기(1 보통 · 2 크게 · 3 아주 크게), 기기마다 기억 */
const TS_KEY = 'joseon-ts';
function textScale() { try { return localStorage.getItem(TS_KEY) || '2'; } catch (e) { return '2'; } }
function setTextScale(v) { try { localStorage.setItem(TS_KEY, v); } catch (e) { /* */ } document.documentElement.dataset.ts = v; if (Game.S) renderAll(); }
document.documentElement.dataset.ts = textScale();
function menuDialog() {
  const prev = Game.speed; setSpeed(0);
  showModal(`<h2>메뉴</h2><div class="menu"><button class="btn" id="mSave">저장</button><button class="btn" id="mHelp">도움말</button><button class="btn" id="mExport">저장 문자열 내보내기</button><button class="btn ghost" id="mNew">새 가문(저장 지움)</button><button class="btn ghost" data-a="close">닫기</button></div>
    <h4>글자 크기</h4><div class="seg">${[['1', '보통'], ['2', '크게'], ['3', '아주 크게']].map(([v, n]) => `<button class="btn sm ${textScale() === v ? 'on' : 'ghost'}" data-a="ts" data-v="${v}">${n}</button>`).join('')}</div>`);
  $('#mSave').onclick = () => { save(); toast('저장했습니다'); closeModal(); setSpeed(prev); };
  $('#mHelp').onclick = () => helpDialog();
  $('#mExport').onclick = () => { showModal(`<h2>내보내기</h2><textarea class="ta" readonly>${esc(btoa(unescape(encodeURIComponent(saveStr(Game.S)))))}</textarea><div class="btns"><button class="btn ghost" data-a="close">닫기</button></div>`); };
  $('#mNew').onclick = () => { if (confirm('저장을 지우고 새로 시작할까요?')) act('newgame', {}); };
}
function importDialog() {
  showModal(`<h2>불러오기</h2><textarea class="ta" id="imp" placeholder="저장 문자열"></textarea><div class="btns"><button class="btn" id="impOk">불러오기</button><button class="btn ghost" data-a="close">닫기</button></div>`);
  $('#impOk').onclick = () => { try { const raw = $('#imp').value.trim(); Game.S = loadStr(raw.startsWith('{') ? raw : decodeURIComponent(escape(atob(raw)))); closeModal(); startGame(false); } catch (e) { toast('불러오지 못했습니다: ' + e.message); } };
}
function helpDialog() {
  showModal(`<h2>도움말</h2><div class="help">
    <p><b>시간</b> — 하루씩 흐른다(한 달 = 30일). 3~9월에는 날마다 도별 날씨가 작황을 바꾼다. Space로 멈추고 1~4로 속도를 바꾼다. 사건이 나면 저절로 멈춘다.</p>
    <p><b>가주</b> — 플레이어는 가주다. 가주가 죽으면 맏아들 → 맏손자 → 다른 아들 → 양자 순으로 잇는다. 대가 끊기지 않게 혼인시키고 자식을 길러라.</p>
    <p><b>능력치</b> — 학문(과거·학자 직무), 정사(수확·지방관), 무예(무과·전란), 처세(천거·혼인), 모략(사화를 피함). 아이는 5~15세에 교육(분야·스승)으로, 어른은 수양으로 키운다.</p>
    <p><b>사유지</b> — 가을(10월)에 거둔다. 소작료율·노비·보와 저수지·흉년·전란이 수확을 바꾼다. 지도에서 군현을 눌러 땅을 사고판다. 지도 오른쪽 <b>입체</b> 단추로 높낮이·고을·포구가 보이는 입체 지도로 바꿀 수 있다(끌어 옮기기, 휠·두 손가락으로 확대, 오른쪽 끌기로 돌리기). 12월에 살림·세금·교육비를 치른다.</p>
    <p><b>과거와 벼슬</b> — 식년시는 3년마다, 별시는 수시로 열린다. 소과·문과·무과에 붙으면 벼슬을 구할 수 있다. 6·12월 포폄에서 상을 받으면 승진 심사, 하를 두 번 받으면 파직. 인물 탭에서 직무 방침(수령칠사 등)을 고르고, 지방관은 임기(과만)가 차면 자리를 옮긴다. 당파 세력이 약하면 탄핵·사화를 당한다.</p>
    <p><b>농사와 조세</b> — 사유지 탭에서 고을마다 경작 방식(병작·도지·직영)·작물·이앙법·마름·거름·은결을 정하고, 개간 종류와 일꾼 규모를 고른다. 세금은 결수로 매겨 12월에 낸다.</p>
    <p><b>유전과 특성</b> — 지력·체격·용모는 타고나며 자식에게 이어진다(부모 평균을 닮되 무작위로 달라진다). 다산·불임·말더듬 같은 단일 특성도 유전된다. 성격은 가풍으로 부모를 닮기도 한다. 혼처를 고를 때 상대의 바탕을 보라.</p>
    <p><b>교유</b> — 교유 탭에서 명문가 종손·자제와 시를 주고받아 벗(지기)을 사귀고, 시회를 열고, 임금께 시를 바치거나 진상해 왕실 호감을 얻는다. 기방(14고을)에서 기생을 골라 출입·시 창화·선물(세 가지)·풍류 연회로 정을 쌓으면 정인·소실(첩)이 되고, 그 자식은 서얼이다. 기생마다 시서·가무·악기·특기·명성이 있고, 이름난 기생(행수기생·명기)일수록 비싸고 마음을 얻기 어렵다. 명문가 자제가 같은 기생에게 마음을 두면 연적이 되어 시로 겨루거나 양보할 수 있다. 정인은 조정·시세 소문을 전해 주고, 시재 높은 소실은 남편의 시를 다듬는다. 글자 크기는 메뉴에서 바꾼다. 명문가 탭에는 가문 관계도가 있다. 가문 탭에서 본가를 옮길 수 있다.</p>
    <p><b>땅의 한계</b> — 고을마다 농지에 끝이 있다. 한 집안은 한 고을 농지의 5%까지, 한 해에는 그 고을 매물(0.5%)만큼만 산다. 많이 가질수록 비싸지고, 큰 살림은 관리비가 들고, 쌓아 둔 곡식은 묵는다. 곡창 지대(호남·호서 평야 등)는 땅이 넓다.</p>
    <p><b>집사</b> — 가문 탭에서 모두 천거·모두 혼담을 한 번에 하고, 과거 응시·천거·혼인·교육·결과 알림을 맡겨 둘 수 있다. 사유지 탭에서 모든 땅에 농법을 한 번에 적용한다.</p>
    <p><b>문중</b> — 제사·사당·족보·서원·구휼로 명망을 쌓는다. 명망은 혼인과 천거를 돕는다.</p>
    <p><b>역사</b> — 왕자의 난부터 6·25까지 실제 사건이 실제 연도에 일어난다. 1953년 8월, 가문의 재산을 가지고 근대 경제 단계(빅토리아풍 기업 경영)로 넘어간다.</p>
    <p class="small dim">게임 속 수치(소출·땅값·확률)는 근사다. 군현 경계는 현대 행정 구역을 바탕으로 한 근사다.</p></div>
    <div class="btns"><button class="btn" data-a="close">시작</button></div>`);
}

/* ── 시작 ── */
titleScreen();
requestAnimationFrame(loop);
