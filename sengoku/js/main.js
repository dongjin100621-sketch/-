'use strict';
/* 전국 가문기 — 시작 화면·진행·입력·저장 */

const Game = {S: null, speed: 0, prevSpeed: 1, last: 0, acc: 0, lastSave: 0, lastRender: 0};
const SPEED_MS = [0, 240, 100, 35, 6]; // 하루에 걸리는 시간(ms). 한 달 = 30일
const BGS = [['scholar', '문인', '교양 12 — 와카·렌가와 우필(서기)의 길'], ['steward', '살림꾼', '내정 12 — 영지와 곳간을 불린다'], ['warrior', '무사', '무용 12 — 창과 말, 출진의 공'], ['courtier', '책사', '처세 11·지략 9 — 연줄과 계략']];

function titleScreen() {
  const has = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } })();
  const st = {clan: 0, bg: 'scholar'};
  const html = () => `<div class="title">
    <h1>전국 가문기</h1><p class="sub">1467 – 1615 · 무사 가문 경영과 난세</p>
    <p class="lead">오닌의 난이 터진 1467년, 지방 국인(國人) 무사 가문의 가주로 시작한다. 영지와 게닌을 경영하고, 자식을 절과 학교에서 가르쳐 가중에 등용시키고, 혼인과 주군의 총애로 출사 길을 넓히며
    하극상과 잇키, 철포 전래, 오다·도요토미의 천하 통일, 다이코 검지와 조선 출병, 세키가하라와 오사카 전투를 가문의 이름으로 넘는다. 1615년 겐나 엔부(元和偃武)로 난세가 끝날 때 가문이 어디에 서 있는지가 결과다.
    <span class="dim">(인물 중심 대전략 장르(가문·후계·능력치)에서 착안한 창작물입니다. 다이묘·사건·제도는 실제 연도대로 다루되 영역 변화·효과·수치는 게임용 근사이며, 플레이어 가문과 작은 가문의 행보는 창작입니다.)</span></p>
    ${has ? `<button class="btn big" data-t="continue">이어 하기</button>` : ''}
    <div class="setup">
      <h3>가문(성씨·출신 지역)</h3>
      <div class="seg">${PLAYER_CLANS.map((c, i) => `<button class="btn sm ${st.clan === i ? 'on' : 'ghost'}" data-t="clan" data-v="${i}">${c.s} <span class="dim">(${c.bon})</span></button>`).join('')}</div>
      <p class="small dim">본거지: ${esc(PLAYER_CLANS[st.clan].seat)} (${DO_INFO[doOf(ridByName(PLAYER_CLANS[st.clan].seat))].n})</p>
      <label>가주 이름(성 빼고)<input id="tName" maxlength="6" placeholder="비우면 무작위" autocomplete="off"></label>
      <h3>가주의 자질</h3>
      <div class="cts">${BGS.map(([k, n, d]) => `<button class="ct ${st.bg === k ? 'on' : ''}" data-t="bg" data-v="${k}"><b>${n}</b><span>${d}</span></button>`).join('')}</div>
      <button class="btn big" data-t="start">가문을 일으킨다</button>
      <button class="btn ghost sm" data-t="import">저장 문자열 불러오기</button>
    </div>
    <p class="small dim credit">지도: 국토수치정보 N03 행정구역(2021, 국토교통성)의 시정촌을 옛 령제국(令制国)·오기칠도로 묶은 근사(전국시대의 실제 영역 경계와 다르다). 지형: 지리원·SRTM 계열 고도 자료를 줄인 그림.</p>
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
  if (S.over && S.over.end && !Game.ended) { Game.ended = true; gameOver(); }
  // 달이 바뀌거나 사건이 있을 때만 전체를 다시 그린다. 날짜만 바뀌면 위 막대만
  if (UI.dirty && ts - Game.lastRender > 120) { Game.lastRender = ts; UI.dirty = false; if (S.t !== Game.lastT || UI.force || S.queue.length) { Game.lastT = S.t; UI.force = false; renderAll(); } else renderTop(); }
  if (ts - Game.lastSave > 15000) { Game.lastSave = ts; save(); }
}
function save() { try { if (Game.S) localStorage.setItem(SAVE_KEY, saveStr(Game.S)); } catch (e) { /* 저장 공간 없음 */ } }
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

/* ── 끝 ── 1615년 겐나 엔부 */
function gameOver() {
  const S = Game.S, R = clanRank(S), H0 = head(S);
  const fam = Object.values(S.chars).filter(c => c.fam === 'p');
  const kar = new Set(S.log.filter(l => l.k === 'off' && /(가로|슈쿠로|부교|성주|쇼시다이)/.test(l.m)).map(l => l.m.split(/[이가] /)[0])).size;
  showModal(`<h2>가문 연대기</h2><div class="kpis"><div><em>대수</em><b>${S.ach.gens || 1}대</b></div><div><em>재산</em><b>${esc(fmtWealth(S, wealth(S)))}</b></div><div><em>명망</em><b>${Math.round(S.fam.pres)}</b></div><div><em>가문 순위</em><b>${R.rank}위</b></div></div>
    <p class="small">가주 ${H0 ? esc(fullName(S, H0)) : '-'} · 섬기는 세력 ${esc(facN(S.fam.fac))} · 땅 ${totalLand(S).toLocaleString()}단</p>
    <p class="small">문관 등용 ${fam.filter(c => c.gw.includes('mun')).length}명 · 무사 등용 ${fam.filter(c => c.gw.includes('mu')).length}명 · 중신(가로·부교·성주) ${kar}명</p>
    <div class="btns"><button class="btn" data-a="close">계속 둘러본다</button><button class="btn ghost" data-a="newgame">새 가문</button></div>`);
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
    case 'seek': err = seekOffice(S, c, +d.v, UI.offT || ''); if (!err) { toast('직책을 얻었다'); UI.offT = ''; } break;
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
    case 'facSwitch': if (S.fam.pres < 10) err = '명망이 모자랍니다(10)'; else { S.fam.pres -= 10; S.fam.fac = d.v; logMsg(S, 'fac', `${jo(S.fam.n, '이', '가')} ${jo(facN(d.v), '으로', '로')} 주군을 바꾸다.`); } break;
    case 'adopt': err = adoptHeir(S); break;
    case 'logF': UI.logF = d.v; break;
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
  logMsg(S, 'fam', `일족에서 ${jo(fullName(S, a), '을', '를')} 양자로 들였다.`);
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
const TS_KEY = 'sengoku-ts';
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
    <p><b>시간</b> — 하루씩 흐른다(한 달 = 30일). 3~9월에는 날마다 지역별 날씨가 작황을 바꾼다. Space로 멈추고 1~4로 속도를 바꾼다. 사건이 나면 저절로 멈춘다.</p>
    <p><b>가주</b> — 플레이어는 가주다. 가주가 죽으면 맏아들 → 맏손자 → 다른 아들 → 양자 순으로 잇는다. 대가 끊기지 않게 혼인시키고 자식을 길러라.</p>
    <p><b>능력치</b> — 교양(등용·우필 직무), 내정(수확·다이칸), 무용(무사 등용·출진), 처세(등용·혼인), 지략(모반·숙청을 피함). 아이는 5~15세에 교육(분야·스승)으로, 어른은 수련으로 키운다.</p>
    <p><b>영지</b> — 가을(10월)에 거둔다. 연공률·게닌·보와 저수지·흉년·전란이 수확을 바꾼다. 지도에서 지역을 눌러 땅을 사고판다. 지도 오른쪽 <b>입체</b> 단추로 높낮이·성·마을이 보이는 입체 지도로 바꿀 수 있다(끌어 옮기기, 휠·두 손가락으로 확대, 가까이 갈수록 색칠이 옅어지고 건물이 또렷해진다).</p>
    <p><b>주군과 출사</b> — 우리 가문은 본거지를 다스리는 다이묘를 섬긴다. 영주가 바뀌면 새 주군을 따르거나 낭인이 된다. 홀수 해 봄의 가중 등용(문관·무사)에 뽑히거나 수학 이력이 있으면 직책을 구할 수 있다. 6·12월 평정에서 상을 받으면 승진 심사, 하를 두 번 받으면 파면.</p>
    <p><b>농사와 조세</b> — 영지 탭에서 지역마다 경작 방식(정률·정액 연공·직영)·작물·모내기·다이칸·거름·숨긴 논밭을 정하고, 개간 종류와 일꾼 규모를 고른다. 단전·군역·부역을 12월에 낸다. 다이코 검지(1582~) 뒤에는 석고에 따라 매긴다.</p>
    <p><b>유전과 특성</b> — 지력·체격·용모는 타고나며 자식에게 이어진다(부모 평균을 닮되 무작위로 달라진다). 다산·불임·말더듬 같은 단일 특성도 유전된다. 혼처를 고를 때 상대의 바탕을 보라.</p>
    <p><b>교유</b> — 교유 탭에서 이름난 가문의 자제와 와카를 주고받아 벗을 사귀고, 렌가회를 열고, 주군께 와카를 바치거나 헌상해 주군가 호감을 얻는다. 유곽·유녀옥(교토·사카이·하카타 등)에서 유녀와 정을 쌓으면 정인·측실로 들일 수도 있다.</p>
    <p><b>땅의 한계</b> — 지역마다 농지에 끝이 있다. 한 집안은 한 지역 농지의 5%까지, 한 해에는 그 지역 매물만큼만 산다. 많이 가질수록 비싸지고, 큰 살림은 관리비가 들고, 쌓아 둔 곡식은 묵는다. 곡창 지대(노비·간토·에치고 평야 등)는 땅이 넓다.</p>
    <p><b>집사</b> — 가문 탭에서 모두 등용 청원·모두 혼담을 한 번에 하고, 가중 등용·혼인·교육·결과 알림을 맡겨 둘 수 있다. 영지 탭에서 모든 땅에 농법을 한 번에 적용한다.</p>
    <p><b>군사</b> — 주군이 싸움에 나서면 군역으로 불려 간다(군역 동원·게닌·가신의 종자·상비 아시가루·일족 무사). 승패는 역사대로 흐르지만 우리 공훈·사상자·은상은 병력·철포·무구·훈련·군마와 대장의 무예로 정해진다. 전력으로 나가기·절반만 보내기·농성·내통·핑계 중에서 고르고, 군역을 거듭 피하면 개역을 당할 수 있다. 성을 쌓고(해자·산성·이시가키·천수), 낭인을 가신으로 들여 가로·간조 부교·대장·군다이를 맡기며, 1587년 전에는 이웃 국인을 칠 수 있다. 약탈 위험은 전란 때 커진다.</p>
    <p><b>다스림</b> — 성 아래에 성하정을 키워 상인 세금을 거두고, 라쿠이치·관소·순찰을 정하며, 분국법·길 닦기·스스로 검지·사사 기진으로 영지를 다스린다. 광산(이와미·이쿠노 등)은 그 지역 땅을 30단 넘게 가지면 개발할 수 있다. 다스림이 좋을수록 수확 손실이 줄고 민심이 오른다.</p>
    <p><b>일족</b> — 조상 공양·보리사·계보·학문소·구휼로 명망을 쌓는다. 명망은 혼인과 등용을 돕는다.</p>
    <p><b>역사</b> — 오닌의 난부터 오사카 여름 전투까지 실제 사건이 실제 연도에 일어나고, 지도의 다이묘 세력도 해마다 바뀐다(근사). 1615년 말에 가문 연대기가 끝난다.</p>
    <p class="small dim">게임 속 수치(소출·땅값·확률)와 세력 범위는 근사다. 지역 경계는 현대 시정촌을 옛 령제국으로 묶은 근사다.</p></div>
    <div class="btns"><button class="btn" data-a="close">시작</button></div>`);
}

/* ── 시작 ── */
titleScreen();
requestAnimationFrame(loop);
