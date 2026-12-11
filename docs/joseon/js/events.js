'use strict';
/* 조선 가문기 — 역사 사건·직무 사건·집안 사건.
   사건은 S.queue에 쌓이고, evView(S, q)가 {title, text, choices:[{t, d, dis, fn}]}를 돌려준다.
   선택지 fn(S)이 글을 돌려주면 결과 창(msg)으로 보여 준다. 사건의 연도는 실제 연도, 게임 속 효과는 근사·창작이다. */

const H = S => head(S);
const T = (y, m) => (y - START_YEAR) * 12 + (m - 1);
const addPres = (S, d) => { S.fam.pres = Math.max(0, S.fam.pres + d); };
const loseRice = (S, f) => { const v = Math.max(0, S.est.rice) * f; S.est.rice -= v; return v; };
const facAdj = (S, k, d) => { (S.facAdj = S.facAdj || {})[k] = ((S.facAdj || {})[k] || 0) + d; };
const famOff = S => famChars(S).filter(c => c.off);
const adultMen = S => famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 16);
const facN = k => FACTIONS[k] ? FACTIONS[k].n : k;
function roll(S, c, k, dc) { return statOf(S, c, k) + ri(S, 0, 10) >= dc; }
function startWar(S, n, dos, months, sev, risk) {
  S.war = {n, dos, end: S.t + months, sev, risk};
  logMsg(S, 'hist', `${n}: ${jo(dos.map(z => DO_INFO[z].n).join('·'), '이', '가')} 전란에 휩싸이다.`);
}
// 사화·옥사·환국: 진 당파에 속한 우리 집안 관원이 화를 입는다
function purge(S, losers, sev, name) {
  if (!losers.includes(S.fam.fac)) return '';
  const out = [];
  famChars(S).filter(c => c.off || (c.gw.includes('mun') && ageOf(S, c) >= 20)).forEach(c => {
    const p = sev * (c.tr.includes('gang') ? 1.4 : 1) * (c.tr.includes('yu') ? 0.6 : 1) / (1 + statOf(S, c, 'mo') * 0.05) * (c.off ? 1 : 0.4);
    if (rnd(S) >= p) return;
    if (rnd(S) < 0.18) { kill(S, c, name + '(사사)'); out.push(`${fullName(S, c)} 사사`); }
    else { const was = c.off; if (was) dismiss(S, c, name, ri(S, 24, 72)); else { c.ex = S.t + ri(S, 24, 60); if (!c.tr.includes('yubae')) c.tr.push('yubae'); } out.push(`${fullName(S, c)} 유배`); }
  });
  addPres(S, -3);
  return out.length ? `우리 집안도 화를 입었다: ${out.join(', ')}.` : '다행히 우리 집안은 화를 면했다.';
}
function winFac(S, winners, d) { if (winners.includes(S.fam.fac)) { famOff(S).forEach(c => { c.merit += d; }); addPres(S, 2); return '우리 당파가 조정을 잡았다. 벼슬길이 넓어진다.'; } return ''; }
function setFac(S, k) { const o = S.fam.fac; S.fam.fac = k; if (o !== k) logMsg(S, 'fac', `${jo(S.fam.n, '이', '가')} ${facN(k)}에 몸담다.`); return `${facN(k)}에 몸담았다.`; }
function famine(S, dos, sev) { dos.forEach(z => { S.famine[z] = Math.max(S.famine[z] || 0, sev); }); }
const has = (S, z) => Object.keys(S.est.land).some(r => doOf(r) === z);
const inWar = (S, c) => S.war && S.war.dos.includes(doOf(c.loc || S.fam.seat));
const southOnly = r => DG[r] && DG[r].sk;
const OK = [['알겠다', '', () => '']];

/* ── 역사 사건 ── y, m: 실제 연·월. on: 일어날 때 효과, ch: [글, 설명, fn, 막힘(S)] */
const HIST = [
  {y: 1394, m: 10, id: 'hanyang', t: '한양 천도', x: '태조가 도읍을 개경에서 한양으로 옮긴다. 새 궁궐(경복궁)과 종묘·사직을 짓는 공사가 이어진다. 개국 공신과 관료들이 조정을 이끌고, 지방의 향반은 과거로 벼슬길을 노린다.',
    ch: [['한양에 집을 마련한다(60석)', '도성에 거처를 두면 벼슬 구하기가 조금 쉬워진다', S => { S.est.rice -= 60; S.flags.seoulHouse = 1; addPres(S, 2); return '도성 북촌에 작은 집을 마련했다.'; }, S => S.est.rice < 60 && '곳간이 모자란다'], ['본관에 머문다', '땅을 돌보며 자식 공부에 힘쓴다', S => { S.est.mood += 3; return ''; }]]},
  {y: 1398, m: 8, id: 'wangja1', t: '제1차 왕자의 난', x: '이방원이 정도전과 세자 방석을 제거했다. 개국 공신 사이에 피바람이 분다. 줄을 잘 서야 한다.',
    ch: [['정안군(이방원) 쪽에 선다', '모략으로 판단. 성공하면 공훈', S => { const c = H(S); if (roll(S, c, 'mo', 10)) { c.merit += 10; addPres(S, 4); S.est.rice += 150; return '정안군 쪽에 붙어 공을 인정받았다(쌀 150석, 명망 +4).'; } addPres(S, -2); return '어설프게 끼어들었다가 눈 밖에 났다.'; }], ['어느 편에도 서지 않는다', '', () => '조용히 지켜보았다.']]},
  {y: 1400, m: 11, id: 'taejong', t: '태종 즉위', x: '제2차 왕자의 난 뒤 이방원이 즉위했다. 사병을 혁파하고 6조 직계제로 왕권을 세운다. 공신 가문의 사병은 해산된다.', lg: 1, on: S => { if (S.est.nobi > 60) { S.est.nobi -= 10; logMsg(S, 'est', '사병 혁파로 거느리던 장정 일부를 내보냈다.'); } }},
  {y: 1413, m: 9, id: 'hopae', t: '호패법', x: '16세 이상 남자는 호패를 차야 한다. 호구가 드러나 군역과 세금 부담이 분명해진다.', lg: 1, on: S => { S.est.rice -= 10; }},
  {y: 1419, m: 6, id: 'daemado', t: '대마도 정벌', x: '상왕 태종의 명으로 이종무가 왜구의 소굴 대마도를 친다. 무예에 자신 있는 자제라면 공을 세울 기회다.',
    ch: [['무예가 뛰어난 자제를 종군시킨다', '무예로 판단. 공을 세우면 명망과 무관 길', S => { const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0]; if (!c) return '보낼 사람이 없다.'; if (roll(S, c, 'mu', 13)) { c.pres += 4; addPres(S, 3); if (!c.gw.includes('mu') && !c.gw.includes('mun')) { c.gw.push('mu'); c.rank = Math.max(c.rank, 1); } return `${jo(fullName(S, c), '이', '가')} 공을 세워 무관으로 발탁되었다.`; } if (rnd(S) < 0.25) { kill(S, c, '대마도 정벌 중'); return `${jo(fullName(S, c), '이', '가')} 돌아오지 못했다.`; } return `${jo(fullName(S, c), '이', '가')} 무사히 돌아왔다.`; }, S => !adultMen(S).length && '성인 남자가 없다'], ['보내지 않는다', '', () => '']]},
  {y: 1420, m: 3, id: 'jiphyeon', t: '집현전 설치', x: '세종이 집현전을 열어 젊은 학자를 모은다. 학문이 뛰어난 자가 크게 쓰이는 시대다.', lg: 1, on: S => { famOff(S).forEach(c => { if (statOf(S, c, 'hak') >= 13) c.merit += 4; }); }},
  {y: 1433, m: 4, id: 'sagun', t: '4군 6진 개척과 사민', x: '압록강·두만강 유역에 4군 6진을 두고, 남쪽 백성을 북방으로 옮겨 산다(사민). 북방에 땅을 얻을 기회지만 거칠고 위험한 땅이다.',
    ch: [['함경도 북쪽에 땅을 얻는다(100마지기, 200석)', '땅값이 싸지만 소출이 낮다', S => { const r = ridByName('회령') || RIDS.find(x => DG[x].z === 'hg'); S.est.rice -= 200; S.est.land[r] = (S.est.land[r] || 0) + 100; return `${regionName(r)}에 100마지기를 얻었다.`; }, S => S.est.rice < 200 && '곳간이 모자란다'], ['관심 없다', '', () => '']]},
  {y: 1443, m: 12, id: 'hunmin', t: '훈민정음 창제', x: '세종이 백성을 위한 새 글자 스물여덟 자를 만들었다(1446년 반포). 최만리 등은 상소로 반대했다.',
    ch: [['새 글자를 반긴다', '집안 아녀자·아전에게 가르친다(관리 효율)', S => { S.est.mood += 3; return '집안과 소작인에게 새 글자를 가르쳤다.'; }], ['반대 상소에 이름을 올린다', '학문 +1, 명망은 그대로', S => { const c = H(S); c.st.hak += 1; return '언문 반대 상소에 동참했다.'; }]]},
  {y: 1444, m: 11, id: 'gongbeop', t: '공법(전분 6등·연분 9등)', x: '땅의 등급과 해마다의 풍흉에 따라 세금을 매기는 공법이 시행된다. 세 부담이 고르게 된다.', lg: 1, on: S => { S.est.mood += 2; }},
  {y: 1453, m: 10, id: 'gyeyu', t: '계유정난', x: '수양대군이 김종서·황보인을 죽이고 권력을 잡았다. 어린 단종의 처지가 위태롭다. 공신이 될 것인가, 절의를 지킬 것인가.',
    ch: [['수양대군을 따른다', '훈구파가 된다. 공신 책봉 가능(모략·처세)', S => { setFac(S, 'hun'); const c = H(S); if (roll(S, c, 'cheo', 11) || roll(S, c, 'mo', 11)) { S.est.rice += 300; addPres(S, 8); c.rank = Math.max(c.rank, 9); S.flags.gongsin = 1; return '정난 공신에 이름을 올렸다(쌀 300석, 명망 +8, 종5품).'; } return '수양대군 편에 섰지만 큰 공은 없었다.'; }], ['단종에게 절의를 지킨다', '사림파가 된다. 1456년 위험, 후대의 명망', S => { setFac(S, 'sa'); S.flags.jeorui = 1; addPres(S, 2); return '벼슬을 멀리하고 절의를 지키기로 했다.'; }], ['낙향해 몸을 사린다', '사림파가 된다', S => { setFac(S, 'sa'); famOff(S).forEach(c => dismiss(S, c, '낙향')); return '고향으로 내려갔다.'; }]]},
  {y: 1456, m: 6, id: 'sayuksin', t: '단종 복위 운동(사육신)', x: '성삼문·박팽년 등이 단종 복위를 꾀하다 발각되었다. 연루자가 줄줄이 처형된다.', on: S => { if (S.flags.jeorui) { const r = purge(S, [S.fam.fac], 0.5, '단종 복위 사건'); S.queue.push({k: 'msg', title: '단종 복위 사건', text: r + ' 절의의 이름은 후대에 남는다.'}); addPres(S, 6); } }, lg: 1},
  {y: 1467, m: 5, id: 'isiae', t: '이시애의 난', x: '함경도 토호 이시애가 반란을 일으켰다. 함경도가 전란에 휩싸인다.', lg: 1, on: S => startWar(S, '이시애의 난', ['hg'], 4, 0.3, 0.03)},
  {y: 1485, m: 1, id: 'gyeongguk', t: '경국대전 반포', x: '성종 때 조선의 기본 법전 경국대전이 완성되어 시행된다. 관제와 과거 제도가 법으로 굳어진다. 사림이 중앙에 진출하기 시작한다.', lg: 1, on: S => { facAdj(S, 'sa', 3); }},
  {y: 1498, m: 7, id: 'muo', t: '무오사화', x: '김일손이 사초에 실은 김종직의 「조의제문」이 세조의 찬탈을 비판했다는 이유로 사림이 화를 입는다.', on: S => { const r = purge(S, ['sa'], 0.35, '무오사화'); S.queue.push({k: 'msg', title: '무오사화', text: r}); }, lg: 1},
  {y: 1504, m: 3, id: 'gapja', t: '갑자사화', x: '연산군이 생모 폐비 윤씨의 죽음에 관련된 이들을 가리지 않고 벌한다. 훈구와 사림이 함께 화를 입는다.', on: S => { const r = purge(S, ['sa', 'hun'], 0.25, '갑자사화'); S.queue.push({k: 'msg', title: '갑자사화', text: r}); }, lg: 1},
  {y: 1506, m: 9, id: 'jungjong', t: '중종반정', x: '박원종·성희안 등이 연산군을 몰아내고 진성대군(중종)을 세웠다. 반정 공신이 조정을 잡는다.',
    ch: [['반정에 가담한다', '모략으로 판단. 성공하면 공신', S => { const c = H(S); if (roll(S, c, 'mo', 11)) { S.est.rice += 200; addPres(S, 6); c.merit += 10; return '반정 공신에 이름을 올렸다.'; } return '가담했지만 공신 명단에는 들지 못했다.'; }], ['지켜본다', '', () => '']]},
  {y: 1510, m: 4, id: 'sampo', t: '삼포왜란', x: '부산포·제포·염포에 살던 왜인들이 대마도 왜인과 함께 난을 일으켰다. 경상도 해안이 어지럽다. 난 뒤 삼포는 닫히고 왜와의 교역이 줄어든다.', on: S => { startWar(S, '삼포왜란', ['gs'], 2, 0.15, 0.015); if (has(S, 'gs')) S.queue.push({k: 'msg', title: '삼포왜란', text: '경상도에 있는 우리 땅도 소출이 줄 것이다.'}); }, ch: [['의병을 모아 돕는다', '무예로 판단(경상도에 땅이 있으면 피해 감소)', S => { const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0]; if (c && roll(S, c, 'mu', 12)) { addPres(S, 4); S.war.sev *= 0.6; return `${jo(fullName(S, c), '이', '가')} 관군을 도와 공을 세웠다.`; } return '힘을 보탰으나 큰 공은 없었다.'; }], ['피해를 줄이는 데 힘쓴다', '곡식을 옮겨 둔다', S => { S.war.sev *= 0.8; return ''; }]]},
  {y: 1519, m: 11, id: 'gimyo', t: '기묘사화', x: '조광조가 현량과·위훈 삭제 등 급진 개혁을 밀어붙이다 훈구 대신들의 반격을 받았다(주초위왕 사건). 사림이 크게 꺾인다.', on: S => { const r = purge(S, ['sa'], 0.4, '기묘사화'); S.queue.push({k: 'msg', title: '기묘사화', text: r}); }, lg: 1},
  {y: 1543, m: 1, id: 'baegun', t: '백운동 서원', x: '풍기 군수 주세붕이 백운동 서원을 세웠다(1550년 사액, 소수 서원). 이제 사족 가문이 서원을 세워 학문과 향촌을 이끌 수 있다.', lg: 1},
  {y: 1545, m: 8, id: 'eulsa', t: '을사사화', x: '명종이 어린 나이로 즉위하고 외척 윤원형(소윤)이 윤임(대윤) 일파를 숙청했다. 사림도 함께 화를 입는다.', on: S => { const r = purge(S, ['sa'], 0.3, '을사사화'); S.queue.push({k: 'msg', title: '을사사화', text: r}); }, lg: 1},
  {y: 1555, m: 5, id: 'eulmyo', t: '을묘왜변', x: '왜구가 전라도 영암·강진 일대를 노략질했다. 이 일로 비변사가 상설 기구가 된다.', on: S => startWar(S, '을묘왜변', ['jl'], 2, 0.15, 0.015), lg: 1},
  {y: 1559, m: 3, id: 'imkkeok', t: '임꺽정의 난', x: '황해도 일대에서 백정 출신 임꺽정의 무리가 관아와 창고를 털었다(1562년 진압). 흉년과 수탈에 시달린 백성이 따른다.', on: S => { if (has(S, 'hh') || has(S, 'gg')) { S.est.mood -= 5; loseRice(S, 0.05); } }, lg: 1},
  {y: 1575, m: 7, id: 'dongseo', t: '동서 분당', x: '이조 전랑 자리를 두고 김효원(신진 사림)과 심의겸(외척 출신 기성 사림)이 맞섰다. 사림이 동인과 서인으로 갈라진다. 우리 집안은?',
    ch: [['동인(영남 학파·이황·조식 계열)', '신진 사림. 지금은 동인이 우세', S => setFac(S, 'dong')], ['서인(기호 학파·이이·성혼 계열)', '기성 사림', S => setFac(S, 'seo')]], when: S => ['sa', 'hun', 'gong'].includes(S.fam.fac)},
  {y: 1589, m: 10, id: 'gichuk', t: '기축옥사(정여립 모반 사건)', x: '동인 정여립의 모반 고변을 계기로 서인 정철이 옥사를 주관했다. 3년 가까이 동인 1천여 명이 화를 입는다.', on: S => { const r = purge(S, ['dong'], 0.35, '기축옥사'); const w = winFac(S, ['seo'], 6); S.queue.push({k: 'msg', title: '기축옥사', text: (r || '') + ' ' + w}); }, lg: 1},
  {y: 1591, m: 3, id: 'namsplit', t: '건저의 사건과 남북 분당', x: '정철이 광해군을 세자로 세우자고 건의했다가 쫓겨났다. 정철 처벌을 두고 동인이 온건한 남인(류성룡)과 강경한 북인(이산해)으로 갈라진다.',
    ch: [['남인(류성룡·김성일 계열)', '', S => setFac(S, 'nam')], ['북인(이산해·정인홍 계열)', '광해군 때 집권', S => setFac(S, 'buk')]], when: S => S.fam.fac === 'dong'},
  {y: 1592, m: 4, id: 'imjin', t: '임진왜란', x: '4월 13일, 도요토미 히데요시의 군대가 부산포에 상륙했다. 동래성이 함락되고 20일 만에 한양이 떨어진다. 선조는 의주로 피란한다. 8도가 전란에 휩싸였다.',
    on: S => startWar(S, '임진왜란', ['gs', 'jl', 'cc', 'gg', 'gw', 'hh', 'pa', 'hg'], 13, 0.5, 0.06),
    ch: [['의병을 일으킨다', '곡식 20%를 쓰고 무예로 판단. 공이 크면 명망과 벼슬, 실패하면 목숨이 위험', S => { loseRice(S, 0.2); const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') + statOf(S, b, 'cheo') - statOf(S, a, 'mu') - statOf(S, a, 'cheo'))[0]; if (!c) return '나설 사람이 없다.'; S.flags.uibyeong = 1; if (roll(S, c, 'mu', 13)) { addPres(S, 15); c.pres += 10; c.merit += 15; if (!c.gw.includes('mu')) c.gw.push('mu'); c.rank = Math.max(c.rank, 9); S.est.mood += 10; return `${jo(fullName(S, c), '이', '가')} 의병장으로 이름을 떨쳤다(명망 +15, 종5품).`; } if (rnd(S) < 0.35) { kill(S, c, '의병 활동 중 전사'); addPres(S, 8); return `${jo(fullName(S, c), '이', '가')} 의병을 이끌다 전사했다. 집안의 충절이 기려진다.`; } addPres(S, 6); return `${jo(fullName(S, c), '이', '가')} 의병을 이끌고 싸웠다.`; }],
      ['가족을 이끌고 피란한다', '곡식 30%를 잃지만 인명 피해가 준다', S => { loseRice(S, 0.3); S.war.risk *= 0.5; famChars(S).forEach(c => { c.loc = ridByName('의주') || c.loc; }); S.flags.piran = 1; return '산골로 피란했다.'; }],
      ['집을 지킨다', '', S => { S.est.mood += 3; return ''; }]]},
  {y: 1593, m: 5, id: 'imjin2', t: '휴전 협상', x: '조·명 연합군이 평양을 되찾고(1593.1) 권율이 행주산성에서 이겼다(1593.2). 왜군은 경상도 남해안으로 물러나 강화 협상이 이어진다.', lg: 1, on: S => { S.war = {n: '임진왜란', dos: ['gs'], end: S.t + 44, sev: 0.3, risk: 0.02}; }},
  {y: 1597, m: 1, id: 'jeongyu', t: '정유재란', x: '강화가 깨지고 왜군이 다시 쳐들어왔다. 칠천량에서 수군이 무너지고 전라·충청까지 전화가 번진다. 이순신이 명량에서 13척으로 적을 막는다(9월).', on: S => startWar(S, '정유재란', ['gs', 'jl', 'cc'], 22, 0.45, 0.05), lg: 1},
  {y: 1598, m: 12, id: 'imjinEnd', t: '7년 전쟁이 끝나다', x: '노량 해전을 끝으로 왜군이 물러갔다. 경작지가 크게 줄고 호적·양안이 불타 국가 재정이 무너졌다. 땅값이 싸고 주인 없는 땅이 많다.',
    on: S => { S.war = null; S.flags.postwar = S.t + 60; if (S.flags.uibyeong) addPres(S, 4); },
    ch: [['주인 없는 땅을 사들인다', '땅값이 쌀 때 땅을 늘린다(경상·전라 땅값 할인, 5년)', S => { S.flags.cheapLand = S.t + 60; return '전후 5년 동안 경상·전라 땅값이 크게 싸다.'; }], ['개간에 힘쓴다', '개간 비용 절반(5년)', S => { S.flags.cheapReclaim = S.t + 60; return ''; }]]},
  {y: 1608, m: 5, id: 'daedong_gg', t: '대동법(경기도)', x: '광해군 즉위년, 이원익의 건의로 선혜청을 두고 경기도에서 대동법을 시행한다. 집집마다 바치던 공물을 땅 1결에 쌀 12두로 바꾼다. 땅이 많은 집은 부담이 늘고, 땅 없는 농민은 가벼워진다. 1708년 황해도까지 100년에 걸쳐 확대된다.',
    ch: [['시행을 지지한다', '처세 상승, 민심 상승. 경기도 땅 세금 증가', S => { S.est.mood += 6; addPres(S, 2); return ''; }], ['지주로서 반대한다', '훈구·서인 일부와 함께 반대', S => { S.est.mood -= 4; return '지주들과 함께 반대 의견을 냈다.'; }]]},
  {y: 1613, m: 4, id: 'gyechuk', t: '계축옥사', x: '대북 정권이 영창대군과 그 외조부 김제남을 역모로 몰았다. 서인·남인이 밀려난다.', on: S => { const r = purge(S, ['seo', 'nam'], 0.15, '계축옥사'); S.queue.push({k: 'msg', title: '계축옥사', text: r}); }, lg: 1},
  {y: 1623, m: 3, id: 'injo', t: '인조반정', x: '서인이 광해군을 몰아내고 능양군(인조)을 세웠다. 북인은 몰락하고 서인이 남인을 끌어안아 정권을 이끈다.', on: S => { const r = purge(S, ['buk'], 0.6, '인조반정'); const w = winFac(S, ['seo'], 8); S.queue.push({k: 'msg', title: '인조반정', text: (S.fam.fac === 'buk' ? r + ' 북인은 이제 설 자리가 없다.' : '') + w}); }, lg: 1},
  {y: 1624, m: 1, id: 'igwal', t: '이괄의 난', x: '반정 공신 이괄이 논공에 불만을 품고 평안도에서 군사를 일으켜 한양까지 점령했다. 인조는 공주로 피란했다.', on: S => startWar(S, '이괄의 난', ['pa', 'hh', 'gg'], 2, 0.15, 0.015), lg: 1},
  {y: 1627, m: 1, id: 'jeongmyo', t: '정묘호란', x: '후금(뒤의 청)이 평안도로 쳐들어왔다. 정봉수·이립 등 의병이 맞서고, 조선은 후금과 형제 관계를 맺는다.', on: S => startWar(S, '정묘호란', ['pa', 'hh'], 3, 0.3, 0.03), lg: 1},
  {y: 1636, m: 12, id: 'byeongja', t: '병자호란', x: '청 태종이 12만 대군으로 압록강을 건넜다. 인조는 남한산성으로 들어가 45일을 버틴다. 주화(최명길)냐, 척화(김상헌)냐.',
    on: S => startWar(S, '병자호란', ['pa', 'hh', 'gg'], 3, 0.4, 0.05),
    ch: [['척화를 주장한다', '절의. 명망 +, 화친 뒤 벼슬길이 막힐 수 있다', S => { addPres(S, 5); S.flags.cheokhwa = 1; famOff(S).forEach(c => { if (rnd(S) < 0.3) dismiss(S, c, '척화론으로 밀려남'); }); return '척화의 뜻을 굽히지 않았다.'; }], ['주화를 지지한다', '실리. 화친 뒤 벼슬길 유지', S => { famOff(S).forEach(c => { c.merit += 4; }); return ''; }], ['가족을 강화도로 피란시킨다', '곡식 20%. 강화도도 안전하지 않다(1637.1 함락)', S => { loseRice(S, 0.2); S.war.risk *= rnd(S) < 0.5 ? 0.4 : 1.4; return '강화도로 피란했다.'; }]]},
  {y: 1637, m: 2, id: 'samjeondo', t: '삼전도의 굴욕', x: '인조가 삼전도에서 청 태종에게 항복했다. 소현세자·봉림대군이 볼모로 끌려가고, 수많은 백성이 포로가 되어 심양으로 끌려갔다. 속환(몸값을 치르고 데려옴)이 이어진다.',
    on: S => { S.war = null; S.flags.qingVassal = 1; },
    ch: [['끌려간 이웃의 속환을 돕는다(150석)', '명망·민심 상승', S => { S.est.rice -= 150; addPres(S, 6); S.est.mood += 10; return '속환 비용을 보태 이웃 몇 사람을 데려왔다.'; }, S => S.est.rice < 150 && '곳간이 모자란다'], ['집안 일에 힘쓴다', '', () => '']]},
  {y: 1649, m: 5, id: 'bukbeol', t: '효종과 북벌', x: '볼모로 갔던 봉림대군(효종)이 즉위해 청을 치려는 북벌을 준비한다. 송시열 등 서인 산림이 중용되고 무예가 높이 평가된다.', lg: 1, on: S => { facAdj(S, 'seo', 5); }},
  {y: 1659, m: 5, id: 'gihae', t: '기해예송', x: '효종이 죽자 자의대비가 상복을 몇 년 입을지를 두고 서인(1년)과 남인(3년)이 맞섰다. 서인의 기년설이 받아들여진다.', lg: 1, on: S => { const w = winFac(S, ['seo'], 3); if (S.fam.fac === 'nam') addPres(S, -1); }},
  {y: 1670, m: 5, id: 'gyeongsin', t: '경신 대기근', x: '1670~71년 가뭄·냉해·홍수·전염병이 겹쳐 8도에 큰 기근이 들었다. 수십만이 굶어 죽었다는 기록이 있다. 곳간을 여느냐 지키느냐.',
    on: S => { famine(S, Object.keys(DO_INFO), 0.5); S.epidemic = S.t + 14; },
    ch: [['곳간을 열어 진휼한다(곳간의 30%)', '명망·민심 크게 상승', S => { const v = loseRice(S, 0.3); addPres(S, Math.min(8, v / 60) + 4); S.est.mood += 20; return `${fmtRice(S, v)}을 풀어 굶주린 이웃을 살렸다.`; }], ['헐값에 나온 땅을 사들인다', '땅값이 크게 내려간 틈을 탄다. 민심 하락', S => { S.flags.cheapLand = S.t + 24; S.est.mood -= 10; return '기근으로 헐값에 나온 땅을 사들일 수 있다(2년).'; }], ['곳간을 지킨다', '', S => { S.est.mood -= 5; return ''; }]]},
  {y: 1674, m: 7, id: 'gapin', t: '갑인예송', x: '효종비 인선왕후의 상에 대비의 복상을 두고 다시 맞섰다. 이번에는 남인의 기년설이 이겨 남인이 정권을 잡는다.', lg: 1, on: S => { winFac(S, ['nam'], 4); }},
  {y: 1678, m: 1, id: 'sangpyeong', t: '상평통보 유통', x: '숙종 때 상평통보를 법화로 삼아 전국에 유통시킨다. 장시와 상업이 커지고 객주·여각 같은 상인이 성장한다.', lg: 1},
  {y: 1680, m: 3, id: 'gyeongsinHwan', t: '경신환국', x: '남인 영수 허적이 궁중 천막을 허락 없이 썼다는 일(유악 사건)과 허견의 역모 고변으로 남인이 대거 쫓겨나고 서인이 정권을 잡았다.', on: S => { const r = purge(S, ['nam'], 0.35, '경신환국'); const w = winFac(S, ['seo'], 6); S.queue.push({k: 'msg', title: '경신환국', text: (S.fam.fac === 'nam' ? r : '') + w}); }, lg: 1},
  {y: 1683, m: 5, id: 'noso', t: '노론·소론 분당', x: '남인 처벌의 강도와 송시열·윤증의 사제 갈등(회니시비)을 두고 서인이 노론(송시열)과 소론(윤증)으로 갈라진다.',
    ch: [['노론(송시열 계열)', '강경. 이후 오래 집권', S => setFac(S, 'no')], ['소론(윤증·박세채 계열)', '온건', S => setFac(S, 'so')]], when: S => S.fam.fac === 'seo'},
  {y: 1689, m: 2, id: 'gisa', t: '기사환국', x: '희빈 장씨 소생(뒤의 경종)을 원자로 정하는 데 반대한 서인이 쫓겨나고, 송시열이 사사되었다. 남인이 다시 집권한다.', on: S => { const r = purge(S, ['no', 'so', 'seo'], 0.4, '기사환국'); const w = winFac(S, ['nam'], 6); S.queue.push({k: 'msg', title: '기사환국', text: (['no', 'so'].includes(S.fam.fac) ? r : '') + w}); }, lg: 1},
  {y: 1694, m: 4, id: 'gapsul', t: '갑술환국', x: '인현왕후 복위 운동을 탄압하던 남인이 도리어 쫓겨났다. 남인은 이후 오랫동안 정권에서 멀어진다.', on: S => { const r = purge(S, ['nam'], 0.4, '갑술환국'); const w = winFac(S, ['no', 'so'], 6); S.queue.push({k: 'msg', title: '갑술환국', text: (S.fam.fac === 'nam' ? r : '') + w}); }, lg: 1},
  {y: 1695, m: 5, id: 'eulbyeong', t: '을병 대기근', x: '1695~96년에 큰 기근이 다시 들었다.', on: S => famine(S, Object.keys(DO_INFO), 0.4), lg: 1},
  {y: 1708, m: 1, id: 'daedong_all', t: '대동법 확대 완료', x: '황해도까지 대동법이 시행되어 평안·함경을 뺀 전국에서 공물이 쌀·포·돈으로 걷힌다. 공물을 대신 사서 바치는 공인이 생겨나 상업이 커진다.', lg: 1},
  {y: 1721, m: 12, id: 'sinim', t: '신임옥사', x: '연잉군(영조)의 세제 책봉과 대리청정을 추진하던 노론 4대신이 소론의 공격으로 사사되었다(1721~22).', on: S => { const r = purge(S, ['no'], 0.35, '신임옥사'); const w = winFac(S, ['so'], 5); S.queue.push({k: 'msg', title: '신임옥사', text: (S.fam.fac === 'no' ? r : '') + w}); }, lg: 1},
  {y: 1728, m: 3, id: 'iinjwa', t: '이인좌의 난', x: '영조 즉위에 불만을 품은 소론 강경파와 남인 일부가 청주에서 난을 일으켰다. 진압 뒤 소론은 크게 약해진다. 영조는 탕평책을 굳힌다.', on: S => { startWar(S, '이인좌의 난', ['cc'], 2, 0.15, 0.01); if (S.fam.fac === 'so') { const r = purge(S, ['so'], 0.2, '무신란 연루'); S.queue.push({k: 'msg', title: '이인좌의 난', text: r}); } }, lg: 1},
  {y: 1750, m: 7, id: 'gyunyeok', t: '균역법', x: '군포를 2필에서 1필로 줄이고, 모자란 재정은 결작(땅 1결에 쌀 2두)·어염세·선무군관포로 메운다. 양반 지주의 부담이 조금 늘어난다.', lg: 1, on: S => { S.est.mood += 3; S.est.rice -= totalLand(S) * 0.05; }},
  {y: 1762, m: 5, id: 'imo', t: '임오화변', x: '영조가 사도세자를 뒤주에 가두어 죽게 했다. 이를 두고 시파와 벽파가 갈린다.', lg: 1},
  {y: 1776, m: 3, id: 'jeongjo', t: '정조 즉위와 규장각', x: '정조가 즉위해 규장각을 세우고 초계문신제로 젊은 인재를 기른다. 서얼 출신 학자(박제가·이덕무 등)도 검서관으로 쓴다. 학문이 높으면 크게 쓰인다.', lg: 1, on: S => { famOff(S).forEach(c => { if (statOf(S, c, 'hak') >= 14) c.merit += 6; }); }},
  {y: 1791, m: 1, id: 'sinhae', t: '신해통공', x: '육의전을 뺀 시전 상인의 금난전권(독점권)을 없앴다. 사상(자유 상인)의 활동이 넓어진다. 상업에 손대기 좋은 때다.', lg: 1, on: S => { S.flags.tonggong = 1; }},
  {y: 1801, m: 1, id: 'sinyu', t: '신유박해', x: '정조 사후 정순왕후와 벽파가 천주교를 탄압하며 남인 시파를 몰아냈다. 이승훈 등이 처형되고 정약용·정약전은 유배된다.', on: S => { const r = purge(S, ['nam'], 0.3, '신유박해'); S.queue.push({k: 'msg', title: '신유박해', text: S.fam.fac === 'nam' ? r : '남인이 크게 꺾였다.'}); }, lg: 1},
  {y: 1801, m: 2, id: 'gongnobi', t: '공노비 해방', x: '순조 때 내시노비(관청 노비) 6만 6천여 명을 해방했다. 사노비는 그대로지만 도망하는 노비가 늘어난다.', lg: 1, on: S => { S.est.nobi = Math.round(S.est.nobi * 0.9); }},
  {y: 1804, m: 1, id: 'sedo', t: '세도 정치', x: '순조의 장인 김조순을 중심으로 안동 김씨가 비변사와 요직을 장악했다. 매관매직이 퍼지고 삼정(전정·군정·환곡)이 문란해진다. 이제 벼슬은 줄과 돈으로 산다.',
    ch: [['안동 김씨와 줄을 댄다(200석)', '벼슬 구하기 쉬워짐. 명망 조금 하락', S => { S.est.rice -= 200; S.fam.rel.andong_kim = (S.fam.rel.andong_kim || 0) + 30; addPres(S, -2); return '세도가의 문객이 되었다.'; }, S => S.est.rice < 200 && '곳간이 모자란다'], ['세도에 기대지 않는다', '청렴. 명망 유지, 벼슬길은 좁다', S => { addPres(S, 2); return ''; }]]},
  {y: 1811, m: 12, id: 'hong', t: '홍경래의 난', x: '평안도 차별과 세도 정치에 반발한 홍경래가 가산 다복동에서 봉기했다. 청천강 북쪽을 휩쓸었으나 정주성에서 넉 달 만에 진압된다.', on: S => startWar(S, '홍경래의 난', ['pa'], 5, 0.3, 0.02), lg: 1},
  {y: 1821, m: 8, id: 'cholera', t: '콜레라 유행', x: '괴질(콜레라)이 청에서 들어와 평안도부터 전국으로 번졌다. 수십만이 죽었다는 기록이 있다.', on: S => { S.epidemic = S.t + 6; }, lg: 1},
  {y: 1862, m: 2, id: 'imsul', t: '임술 농민 봉기', x: '경상우병사 백낙신의 수탈에 맞서 진주에서 농민이 일어났다(유계춘). 봉기가 70여 고을로 번진다. 조정은 삼정이정청을 두어 수습에 나선다.',
    on: S => { if (S.est.mood < 50 || S.est.rate > 0.5) S.queue.push({k: 'riot'}); },
    ch: [['소작료를 낮추고 환곡 빚을 탕감한다', '소작료 40%로, 민심 크게 상승', S => { S.est.rate = Math.min(S.est.rate, 0.4); S.est.mood += 15; return ''; }], ['관아에 기대어 버틴다', '민심 하락', S => { S.est.mood -= 10; return ''; }]]},
  {y: 1863, m: 12, id: 'daewongun', t: '흥선대원군 집권', x: '고종이 열두 살에 즉위하고 아버지 흥선대원군이 실권을 잡았다. 세도 가문을 누르고 호포법·사창제·경복궁 중건(원납전)·서원 정리를 밀어붙인다.',
    on: S => { S.flags.hopo = 1; },
    ch: [['원납전을 낸다(300석)', '경복궁 중건 기부. 대원군의 눈에 든다', S => { S.est.rice -= 300; famOff(S).forEach(c => c.merit += 6); addPres(S, 2); return ''; }, S => S.est.rice < 300 && '곳간이 모자란다'], ['내지 않는다', '', S => { if (S.fam.rel.andong_kim > 0) addPres(S, -2); return ''; }]]},
  {y: 1866, m: 9, id: 'byeongin', t: '병인양요', x: '병인박해(프랑스 신부 처형)를 구실로 프랑스 함대가 강화도를 점령했다. 양헌수가 정족산성에서 이겨 물러나게 했지만 외규장각 도서가 약탈된다.', lg: 1},
  {y: 1871, m: 4, id: 'sinmi', t: '신미양요와 서원 철폐', x: '미국 함대가 강화도를 공격하고 물러갔다. 대원군은 전국에 척화비를 세운다. 같은 해 사액 서원 47곳만 남기고 서원을 모두 없앴다.',
    on: S => { S.flags.seowonBan = 1; if (S.est.seowon) { const r = S.est.seowon; S.est.seowon = null; addPres(S, -6); S.queue.push({k: 'msg', title: '서원 철폐', text: `${regionName(r.r)}의 우리 서원도 철폐령으로 헐렸다(명망 −6).`}); } }, lg: 1},
  {y: 1876, m: 2, id: 'gaehang', t: '강화도 조약(개항)', x: '운요호 사건 뒤 일본과 조일 수호 조규를 맺었다. 부산·원산·인천이 열리고 쌀이 일본으로 팔려 나간다. 쌀값이 오르고, 정미소·포목점 같은 새 장사가 생긴다.',
    ch: [['개항장 장사에 뛰어든다', '상업 사업 해금(포목점·정미소)', S => { S.flags.gaehang = 1; return '개항장 상인과 거래를 텄다.'; }], ['척사(외세 배척)를 지지한다', '최익현의 지부복궐 척사 상소. 명망 +', S => { addPres(S, 3); return ''; }]]},
  {y: 1880, m: 9, id: 'gaehwa', t: '개화와 척사', x: '김홍집이 가져온 『조선책략』을 두고 조정이 갈린다. 개화 정책(통리기무아문·별기군)과 이만손 등의 영남 만인소가 맞선다. 붕당은 개화파와 척사·수구파로 재편된다.',
    ch: [['개화파', '신식 학문·사업. 갑신정변(1884)의 위험', S => setFac(S, 'gae')], ['척사·수구파', '전통 질서', S => setFac(S, 'su')]]},
  {y: 1882, m: 6, id: 'imogun', t: '임오군란', x: '밀린 녹봉으로 썩은 쌀을 받은 구식 군인이 봉기했다. 대원군이 잠시 재집권하지만 청군이 개입해 그를 청으로 압송한다. 청의 내정 간섭이 시작된다.', lg: 1},
  {y: 1884, m: 10, id: 'gapsin', t: '갑신정변', x: '김옥균·박영효 등 급진 개화파가 우정총국 개국 축하연에서 정변을 일으켰으나 청군의 개입으로 사흘 만에 실패했다.', on: S => { const r = purge(S, ['gae'], 0.5, '갑신정변'); S.queue.push({k: 'msg', title: '갑신정변', text: S.fam.fac === 'gae' ? r : '개화파가 크게 꺾였다.'}); }, lg: 1},
  {y: 1886, m: 3, id: 'nobiSe', t: '노비 세습 폐지', x: '노비의 신분 세습을 없앴다(사노비 세습 폐지). 노비의 자식은 더는 노비가 아니다.', lg: 1, on: S => { S.est.nobi = Math.round(S.est.nobi * 0.8); }},
  {y: 1894, m: 2, id: 'donghak', t: '동학 농민 운동', x: '고부 군수 조병갑의 수탈에 맞서 전봉준이 봉기했다. 농민군이 전주성을 점령하고 집강소를 두어 폐정 개혁을 한다. 청·일 군대가 들어오고 우금치에서 농민군이 패한다(11월).',
    on: S => startWar(S, '동학 농민 운동·청일 전쟁', ['jl', 'cc', 'gs', 'gg', 'pa'], 11, 0.3, 0.025),
    ch: [['농민군의 폐정 개혁 요구를 받아들인다', '소작료 낮춤·노비 문서 소각. 민심 크게 상승', S => { S.est.rate = Math.min(S.est.rate, 0.4); S.est.mood += 25; S.est.nobi = Math.round(S.est.nobi * 0.5); return '노비 문서를 불사르고 소작료를 낮췄다.'; }], ['민보군을 조직해 맞선다', '무예로 판단', S => { const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0]; S.est.mood -= 15; if (c && roll(S, c, 'mu', 12)) return '집과 곳간을 지켰다.'; loseRice(S, 0.3); return '농민군에게 곳간을 털렸다.'; }], ['피신한다', '곡식 20%를 잃는다', S => { loseRice(S, 0.2); return ''; }]]},
  {y: 1894, m: 7, id: 'gabo', t: '갑오개혁', x: '군국기무처가 개혁을 단행한다. 과거제를 폐지하고 신분제(양반·상민·노비의 구분)를 없앴다. 노비 매매가 금지되고 조세는 돈으로 낸다. 이제 벼슬은 신식 관리 임용으로 얻는다.',
    on: S => { S.flags.nobiFree = 1; S.flags.examEnd = 1; const n = S.est.nobi; S.est.nobi = 0; logMsg(S, 'hist', `갑오개혁: 노비 ${n}명이 해방되었다. 과거제 폐지.`); },
    ch: [['해방된 노비를 머슴·소작인으로 붙잡는다', '일손 유지. 소작 면적이 늘어 수입 일부 유지', S => { S.est.mood -= 5; return ''; }], ['풀어 주고 땅 일부를 나눠 준다', '땅 10%를 내주고 명망·민심 상승', S => { Object.keys(S.est.land).forEach(r => { S.est.land[r] = Math.round(S.est.land[r] * 0.9); }); addPres(S, 6); S.est.mood += 15; return ''; }]]},
  {y: 1895, m: 11, id: 'eulmi', t: '을미사변과 단발령', x: '일본 공사 미우라가 일으킨 명성황후 시해(10월)와 단발령(11월)에 분노해 유인석·이소응 등이 을미의병을 일으켰다.',
    ch: [['의병에 참여한다', '무예로 판단. 명망 +', S => { const c = adultMen(S)[0]; if (!c) return ''; if (rnd(S) < 0.15) { kill(S, c, '을미의병'); addPres(S, 6); return `${jo(fullName(S, c), '이', '가')} 의병으로 싸우다 전사했다.`; } addPres(S, 5); return '의병에 참여했다.'; }], ['단발령을 따른다', '', S => { famOff(S).forEach(c => c.merit += 3); return ''; }], ['상투를 지키며 은거한다', '', S => { addPres(S, 2); return ''; }]]},
  {y: 1897, m: 10, id: 'daehan', t: '대한제국 선포', x: '고종이 환구단에서 황제에 즉위하고 국호를 대한제국으로 바꿨다. 광무개혁으로 양전 사업(지계 발급)과 식산흥업을 추진한다.', lg: 1, on: S => { S.flags.gwangmu = 1; }},
  {y: 1905, m: 11, id: 'eulsa', t: '을사늑약', x: '일본이 군대로 궁궐을 에워싸고 외교권을 빼앗는 조약을 강요했다. 장지연이 「시일야방성대곡」을 쓰고, 민영환이 자결했다. 최익현·신돌석 등이 의병을 일으킨다.',
    ch: [['벼슬을 버리고 항거한다', '관직 사임, 명망 크게 상승', S => { famOff(S).forEach(c => dismiss(S, c, '을사늑약에 항거')); addPres(S, 8); S.flags.indep = (S.flags.indep || 0) + 1; return '벼슬을 내던졌다.'; }], ['의병을 돕는다(곳간 15%)', '명망 +, 위험', S => { loseRice(S, 0.15); addPres(S, 6); S.flags.indep = (S.flags.indep || 0) + 1; if (rnd(S) < 0.2) { const c = adultMen(S)[0]; if (c) { c.ex = S.t + 24; return `의병을 도운 일로 ${jo(fullName(S, c), '이', '가')} 붙잡혀 옥고를 치렀다.`; } } return ''; }], ['자리를 지킨다', '', () => '']]},
  {y: 1907, m: 2, id: 'gukchae', t: '국채 보상 운동', x: '대구의 서상돈·김광제가 일본에 진 나랏빚 1,300만 원을 국민이 모아 갚자고 했다. 금연·금주로 돈을 모으고 부녀자는 비녀·가락지를 낸다.',
    ch: [['큰돈을 낸다(곳간의 10%)', '명망 +', S => { const v = loseRice(S, 0.1); addPres(S, 5 + Math.min(5, v / 200)); S.flags.indep = (S.flags.indep || 0) + 1; return ''; }], ['조금 낸다(30석)', '', S => { S.est.rice -= 30; addPres(S, 1); return ''; }], ['내지 않는다', '', () => '']]},
  {y: 1907, m: 8, id: 'jeongmi', t: '군대 해산과 정미의병', x: '헤이그 특사 사건을 구실로 고종이 강제 퇴위되고 군대가 해산되었다. 해산 군인이 의병에 합류해 13도 창의군이 서울 진공을 꾀한다(1908).', lg: 1, on: S => { if (rnd(S) < 0.5) startWar(S, '정미의병 전투', ['gg', 'gw', 'cc', 'gs', 'jl', 'hh'], 18, 0.08, 0.004); }},
  {y: 1910, m: 8, id: 'gyeongsul', t: '국권 피탈(경술국치)', x: '8월 29일, 일제가 대한제국을 강제로 병합했다. 조선총독부가 들어서고 조선 왕조의 관직은 모두 사라진다. 총독부는 일부 양반에게 작위와 은사금을 주어 회유했다. 가문은 어디에 설 것인가?',
    on: S => { S.flags.colonial = 1; famOff(S).forEach(c => dismiss(S, c, '나라를 잃음')); },
    ch: [['총독부에 협력한다', '재산과 사업 기회. 해방 뒤 친일 청산의 대상이 될 수 있다', S => { S.flags.collab = (S.flags.collab || 0) + 2; S.est.rice += 400; addPres(S, -6); return '총독부의 은사금을 받았다.'; }], ['낙향해 은거한다', '땅과 집안을 지킨다', S => { addPres(S, 2); return ''; }], ['몰래 독립운동을 돕는다(곳간의 20%)', '해외 독립운동 자금. 발각되면 옥고·재산 손실', S => { loseRice(S, 0.2); S.flags.indep = (S.flags.indep || 0) + 2; addPres(S, 6); if (rnd(S) < 0.25) { const c = adultMen(S)[0]; if (c) { c.ex = S.t + 36; c.tr.push('byeong'); return `${jo(fullName(S, c), '이', '가')} 군자금 모집 혐의로 붙잡혀 옥고를 치렀다.`; } } return '서간도 독립운동 기지(신흥 강습소)에 자금을 보냈다.'; }]]},
  {y: 1912, m: 8, id: 'tojijosa', t: '토지 조사 사업', x: '조선총독부가 토지 조사령을 내려 모든 땅을 정해진 기간 안에 신고하게 했다(1910~18). 신고하지 않은 땅이나 공유지·역둔토는 총독부 소유가 되어 동양척식주식회사 등에 넘어갔다. 소작농의 관습적 경작권은 인정되지 않았다.',
    ch: [['꼼꼼히 신고한다(40석)', '땅을 모두 지킨다', S => { S.est.rice -= 40; return '모든 땅을 신고해 소유권을 인정받았다.'; }], ['대충 신고한다', '일부 땅을 잃을 수 있다', S => { let lost = 0; Object.keys(S.est.land).forEach(r => { if (rnd(S) < 0.25) { const n = Math.round(S.est.land[r] * 0.3); S.est.land[r] -= n; lost += n; } }); return lost ? `신고가 빠진 땅 ${lost}마지기를 잃었다.` : '다행히 잃은 땅은 없었다.'; }]]},
  {y: 1918, m: 10, id: 'flu', t: '무오년 독감', x: '세계를 휩쓴 독감(스페인 독감)이 조선에도 번져 14만 명 가까이 죽었다는 기록이 있다.', on: S => { S.epidemic = S.t + 5; }, lg: 1},
  {y: 1919, m: 3, id: 'samil', t: '3·1 운동', x: '고종 인산을 앞둔 3월 1일, 민족 대표 33인이 독립 선언서를 낭독하고 전국에서 만세 운동이 일어났다. 일제는 무력으로 진압했다(제암리 학살). 4월 상하이에 대한민국 임시 정부가 세워진다.',
    ch: [['자제가 만세 운동에 나선다', '명망 크게 상승, 체포·부상 위험', S => { const c = adultMen(S).sort((a, b) => a.b - b.b).pop(); S.flags.indep = (S.flags.indep || 0) + 2; addPres(S, 8); if (c && rnd(S) < 0.3) { c.ex = S.t + 24; return `${jo(fullName(S, c), '이', '가')} 붙잡혀 서대문 형무소에서 옥고를 치렀다.`; } return '고을 장터 만세 시위를 이끌었다.'; }], ['임시 정부에 자금을 보낸다(곳간의 15%)', '', S => { loseRice(S, 0.15); S.flags.indep = (S.flags.indep || 0) + 2; addPres(S, 4); return ''; }], ['나서지 않는다', '', () => '']]},
  {y: 1920, m: 12, id: 'sanmi', t: '산미 증식 계획', x: '일제가 일본의 쌀 부족을 메우려 수리 시설·종자 개량으로 쌀 생산을 늘리고 그보다 많은 쌀을 일본으로 가져갔다. 수리 조합비가 소작인에게 떠넘겨지고 지주는 수출로 이익을 본다.',
    ch: [['수리 조합에 들어 땅을 늘린다', '수확 증가, 민심 하락', S => { Object.keys(S.est.land).forEach(r => { S.est.pond[r] = Math.max(S.est.pond[r] || 0, 1); }); S.est.mood -= 10; return ''; }], ['조합비를 지주가 부담한다(100석)', '민심 유지', S => { S.est.rice -= 100; S.est.mood += 5; return ''; }]]},
  {y: 1923, m: 1, id: 'mulsan', t: '물산 장려 운동', x: '조만식 등이 평양에서 시작한 "내 살림 내 것으로" 운동. 토산품을 쓰고 민족 기업을 키우자고 했다. 민족 자본 회사에 투자할 수 있다.', lg: 1, on: S => { S.flags.mulsan = 1; }},
  {y: 1923, m: 8, id: 'amtae', t: '암태도 소작 쟁의', x: '전남 신안 암태도 소작인들이 7~8할에 이르는 소작료에 맞서 1년 가까이 싸워 4할로 낮췄다. 소작 쟁의가 전국으로 번진다.',
    ch: [['소작료를 4할로 낮춘다', '민심 크게 상승', S => { S.est.rate = Math.min(S.est.rate, 0.4); S.est.mood += 15; return ''; }], ['버틴다', '쟁의 위험', S => { S.est.mood -= 10; if (S.est.rate >= 0.5) S.queue.push({k: 'riot'}); return ''; }]]},
  {y: 1929, m: 11, id: 'gwangju', t: '광주 학생 항일 운동', x: '광주에서 한·일 학생의 충돌로 시작된 항일 시위가 전국으로 번졌다. 3·1 운동 뒤 가장 큰 민족 운동이다.', lg: 1},
  {y: 1930, m: 6, id: 'daegong', t: '세계 대공황과 쌀값 폭락', x: '세계 대공황으로 쌀값이 반 토막 났다. 빚진 자작농·지주가 땅을 잃고 땅이 큰 지주에게 몰린다.', on: S => { loseRice(S, 0.15); S.flags.cheapLand = S.t + 24; }, lg: 1},
  {y: 1937, m: 7, id: 'junil', t: '중일 전쟁과 전시 체제', x: '일제가 중국을 침략했다. 황국 신민 서사 암송, 신사 참배가 강요되고 이듬해 국가 총동원법(1938)으로 물자·사람이 전쟁에 동원된다. 쌀은 공출로 빼앗긴다.', on: S => { S.flags.gongchul = 1; }, lg: 1},
  {y: 1940, m: 2, id: 'changssi', t: '창씨개명', x: '조선총독부가 조선인에게 일본식 씨를 만들어 신고하게 했다. 거부하면 자녀 입학·취직·식량 배급에 불이익을 주었다. 거부하고 자결한 이도 있었다.',
    ch: [['거부한다', '명망 상승, 사업 손실(곳간의 10%)', S => { loseRice(S, 0.1); addPres(S, 5); S.flags.indep = (S.flags.indep || 0) + 1; return ''; }], ['불이익을 피하려 따른다', '', S => { S.flags.collab = (S.flags.collab || 0) + 0.5; return ''; }]]},
  {y: 1944, m: 4, id: 'jingbyeong', t: '징병·징용', x: '1944년 징병제가 시행되고 국민 징용령으로 수많은 청년이 전쟁터와 탄광·공장으로 끌려갔다. 집안 젊은이가 대상이다.',
    ch: [['숨기거나 피하게 한다(100석)', '', S => { S.est.rice -= 100; return '자식을 산속 절로 숨겼다.'; }], ['어쩔 수 없다', '집안 젊은이가 끌려갈 수 있다', S => { const c = famChars(S).filter(x => x.sex === 'm' && ageOf(S, x) >= 18 && ageOf(S, x) <= 30 && x.id !== S.fam.head)[0]; if (c) { if (rnd(S) < 0.25) { kill(S, c, '징병'); return `${jo(fullName(S, c), '이', '가')} 끌려가 돌아오지 못했다.`; } return `${jo(fullName(S, c), '이', '가')} 끌려갔다가 해방 뒤 돌아왔다.`; } return ''; }]]},
  {y: 1945, m: 8, id: 'haebang', t: '광복', x: '8월 15일, 일본이 항복했다. 35년 만의 해방이다. 그러나 38도선을 경계로 북에는 소련군, 남에는 미군이 들어와 군정을 편다. 북쪽 땅과 오가기 어려워진다.',
    on: S => { S.flags.colonial = 0; S.flags.northLost = 1; if (S.flags.indep) addPres(S, 4 * S.flags.indep); S.flags.gongchul = 0; },
    ch: [['건국 준비에 힘을 보탠다', '명망 +', S => { addPres(S, 3); return ''; }], ['집안을 추스른다', '', () => '']]},
  {y: 1946, m: 3, id: 'bukto', t: '북한의 토지 개혁', x: '북조선 임시 인민 위원회가 무상 몰수·무상 분배 토지 개혁을 단행했다. 5정보 넘는 지주의 땅은 보상 없이 몰수되고 지주는 고향을 떠나야 했다. 많은 지주와 종교인이 월남한다.',
    on: S => { let lost = 0; Object.keys(S.est.land).forEach(r => { if (!southOnly(r)) { lost += S.est.land[r]; delete S.est.land[r]; delete S.est.pond[r]; } }); if (lost) S.queue.push({k: 'msg', title: '북한 토지 개혁', text: `북쪽에 있던 우리 땅 ${lost}마지기를 모두 잃었다.`}); if (!southOnly(S.fam.seat)) S.queue.push({k: 'ev', id: 'wollam'}); }, lg: 1},
  {y: 1948, m: 8, id: 'jeongbu', t: '대한민국 정부 수립', x: '5·10 총선거로 제헌 국회가 구성되고, 8월 15일 대한민국 정부가 수립되었다. 이승만이 초대 대통령이 되었다. 9월에는 북에 조선민주주의인민공화국이 세워졌다.',
    ch: [['가주가 국회의원 선거에 나선다(200석)', '명망·처세로 판단', S => { const c = H(S); S.est.rice -= 200; if (statOf(S, c, 'cheo') + S.fam.pres / 10 + ri(S, 0, 10) >= 16) { c.off = null; c.mp = 1; addPres(S, 8); return `${jo(fullName(S, c), '이', '가')} 국회의원에 당선되었다.`; } return '낙선했다.'; }, S => S.est.rice < 200 && '곳간이 모자란다'], ['지켜본다', '', () => '']]},
  {y: 1949, m: 1, id: 'banmin', t: '반민족 행위 특별 조사 위원회', x: '제헌 국회가 반민족 행위 처벌법을 만들고 반민특위가 친일 행위자 조사에 나섰다. 그러나 경찰의 특위 습격(6·6 사건) 등으로 1949년 8월 사실상 해체되었다.',
    on: S => { if ((S.flags.collab || 0) >= 2) { addPres(S, -8); S.queue.push({k: 'msg', title: '반민특위', text: '총독부에 협력한 일로 조사를 받았다. 처벌은 흐지부지되었지만 집안의 이름에 흠이 남았다(명망 −8).'}); } }, lg: 1},
  {y: 1950, m: 3, id: 'nongji', t: '농지 개혁', x: '농지 개혁법(1949.6, 1950.3 개정)에 따라 정부가 3정보(약 45마지기)를 넘는 농지와 부재지주의 땅을 사들여 소작농에게 나눴다. 지주는 한 해 소출의 1.5배를 5년에 나눠 받는 지가 증권을 받았다. 지가 증권으로 귀속 재산(일본인이 남긴 기업)을 사들일 수 있다.',
    on: S => { S.flags.landReform = 1; let take = 0, comp = 0; Object.keys(S.est.land).forEach(r => { const n = S.est.land[r]; const keep = Math.min(n, Math.round(45 * n / Math.max(1, totalLand(S)))); take += n - keep; comp += (n - keep) * DO_INFO[doOf(r)].yld * 1.5; S.est.land[r] = keep; }); S.flags.bond = comp; S.queue.push({k: 'msg', title: '농지 개혁', text: `땅 ${take}마지기를 내놓고 지가 증권(쌀 ${Math.round(comp).toLocaleString()}석 상당)을 받았다. 가문에 남은 땅은 ${totalLand(S)}마지기다.`}); },
    ch: [['지가 증권으로 귀속 기업체를 불하받는다', '처세로 판단. 성공하면 증권의 대부분이 기업 지분이 된다', S => { const c = H(S), b = S.flags.bond || 0; const ok = statOf(S, c, 'cheo') + S.fam.pres / 15 + ri(S, 0, 10) >= 13; const v = b * (ok ? 0.9 : 0.4); S.est.biz.push({k: 'gwisok', amt: v, t: S.t}); S.flags.bond = 0; return ok ? `귀속 기업체를 불하받았다(지분 ${fmtWealth(S, v)}).` : `불하 경쟁에서 밀려 작은 공장 지분만 얻었다(${fmtWealth(S, v)}).`; }], ['증권을 들고 있는다', '전쟁과 물가 상승으로 값어치가 크게 떨어진다', S => { const v = (S.flags.bond || 0) * 0.3; S.est.rice += v; S.flags.bond = 0; return `물가가 오르며 증권의 값어치는 ${fmtWealth(S, v)}로 줄었다.`; }]]},
  {y: 1950, m: 6, id: 'yugio', t: '6·25 전쟁', x: '6월 25일 새벽, 북한군이 38도선 전역에서 남침했다. 사흘 만에 서울이 함락되고 국군은 낙동강까지 밀린다. 9월 인천 상륙 작전으로 전세가 뒤집히지만 10월 중국군이 개입한다.',
    on: S => startWar(S, '6·25 전쟁', ['gg', 'gw', 'cc', 'jl', 'gs', 'hh', 'pa', 'hg'], 37, 0.45, 0.05),
    ch: [['가족을 데리고 부산으로 피란한다', '곳간의 30%를 잃지만 인명 피해가 크게 준다', S => { loseRice(S, 0.3); S.war.risk *= 0.35; famChars(S).forEach(c => { c.loc = ridByName('동래') || c.loc; }); return '부산으로 피란했다.'; }], ['집을 지킨다', '인명 피해 위험이 크다', () => '']]},
  {y: 1951, m: 1, id: 'ilsa', t: '1·4 후퇴', x: '중국군의 공세로 서울이 다시 함락되었다. 3월에 서울을 되찾고, 전선은 38도선 언저리에서 굳어진다. 7월부터 휴전 회담이 시작된다.', lg: 1, on: S => { if (S.war) { S.war.dos = ['gg', 'gw', 'hh', 'pa', 'hg']; S.war.sev = 0.3; } }},
  {y: 1953, m: 7, id: 'hyujeon', t: '정전 협정', x: '7월 27일 판문점에서 정전 협정이 맺어졌다. 국토는 폐허가 되었고 수백만이 죽거나 다쳤다. 이제 재건의 시대 — 가문의 재산과 사람으로 근대 기업을 일으킬 때다.', on: S => { S.war = null; }}
];
// 월남(북쪽 본관 가문)
const EXTRA_EV = {
  wollam: {t: '월남', x: '북쪽 본관의 땅을 모두 잃었다. 고향에 남으면 지주 출신으로 핍박받는다. 집안은 38도선을 넘어 남쪽으로 내려간다.', ch: [['서울로 내려간다', '', S => { S.fam.seat = CAPITAL; famChars(S).forEach(c => { c.loc = CAPITAL; }); addPres(S, -3); return '서울에 새 터를 잡았다.'; }]]}
};
HIST.forEach(E => { E.t0 = T(E.y, E.m); });
HIST.sort((a, b) => a.t0 - b.t0);
const HIST_ID = {}; HIST.forEach(E => HIST_ID[E.id] = E);

function histMonth(S) {
  S.hi = S.hi || 0;
  while (S.hi < HIST.length && HIST[S.hi].t0 <= S.t) {
    const E = HIST[S.hi++];
    if (E.when && !E.when(S)) continue;
    if (E.on) E.on(S);
    logMsg(S, 'hist', `${E.t}${E.lg ? '' : ''}`);
    if (!E.lg || E.ch) S.queue.push({k: 'ev', id: E.id});
  }
  // 즉위
  const y = yearOf(S.t);
  if (monthOf(S.t) === 1) { const R = rulerAt(y); if (S.lastRuler !== R.n) { if (S.lastRuler) logMsg(S, 'hist', `${R.n}${R.y0 >= 1910 ? '' : ' 즉위'} — ${R.d}`); S.lastRuler = R.n; } }
  // 전후 땅값 할인
}

/* ── 직무 사건 ── 관직에 있는 집안 사람에게 일어난다 */
const DUTY = {
  local: [
    {t: '흉년 구휼', x: '고을에 흉년이 들어 백성이 굶는다. 관아 창고(환곡)만으로는 모자란다.', ch: [['사재를 털어 보탠다(80석)', '명망·고과 상승', (S, c) => { S.est.rice -= 80; c.merit += 6; addPres(S, 3); return '백성이 공덕비를 세웠다.'; }], ['환곡을 풀고 상부에 감세를 청한다', '정사로 판단', (S, c) => { if (roll(S, c, 'jeong', 12)) { c.merit += 5; return '감세를 허락받았다.'; } c.merit -= 2; return '청이 받아들여지지 않았다.'; }], ['장부대로 걷는다', '고과는 그대로, 원성', (S, c) => { c.merit -= 2; return ''; }]]},
    {t: '아전의 비리', x: '향리가 세금 장부를 조작해 착복하고 있다는 고발이 들어왔다.', ch: [['엄히 다스린다', '정사로 판단', (S, c) => { if (roll(S, c, 'jeong', 11)) { c.merit += 5; return '비리를 바로잡았다.'; } return '증거를 찾지 못했다.'; }], ['눈감고 몫을 받는다', '재물 +60석, 탄핵 위험', (S, c) => { S.est.rice += 60; c.merit -= 3; if (rnd(S) < (c.tr.includes('cheong') ? 0.5 : 0.25)) { dismiss(S, c, '탐오로 탄핵', 12); return '암행어사에게 들켰다.'; } return ''; }, (S, c) => c.tr.includes('cheong') && '청렴한 성품이라 할 수 없다']]},
    {t: '토호의 산송', x: '고을의 세력가가 남의 선산을 빼앗으려 소송을 걸었다. 세력가가 뒷돈을 건넨다.', ch: [['법대로 판결한다', '명망 +, 세력가의 원한', (S, c) => { c.merit += 3; addPres(S, 2); return ''; }], ['뒷돈을 받는다(+80석)', '', (S, c) => { S.est.rice += 80; c.merit -= 2; if (rnd(S) < 0.2) dismiss(S, c, '뇌물로 탄핵', 12); return ''; }, (S, c) => c.tr.includes('cheong') && '청렴한 성품이라 할 수 없다']]}
  ],
  border: [
    {t: '변경의 침입', x: '국경 너머 무리가 진을 넘보고 있다.', ch: [['나가 싸운다', '무예로 판단. 공을 세우면 승진', (S, c) => { if (roll(S, c, 'mu', 13)) { c.merit += 10; addPres(S, 3); return '적을 물리쳤다.'; } if (rnd(S) < 0.15) { kill(S, c, '변경 전투'); return '전사했다.'; } c.tr.push('bu'); return '다쳤다.'; }], ['성을 굳게 지킨다', '', (S, c) => { c.merit += 2; return ''; }]]}
  ],
  navy: [
    {t: '왜구 출몰', x: '바다에 왜구의 배가 보인다.', ch: [['수군을 이끌고 나간다', '무예로 판단', (S, c) => { if (roll(S, c, 'mu', 12)) { c.merit += 9; return '왜선을 격침했다.'; } c.merit -= 2; return '놓쳤다.'; }], ['포구를 지킨다', '', (S, c) => { c.merit += 1; return ''; }]]}
  ],
  censor: [
    {t: '탄핵 상소', x: '권세 있는 대신의 비리를 알게 되었다. 대간으로서 탄핵하겠는가?', ch: [['탄핵한다', '학문·당파 세력으로 판단. 실패하면 좌천', (S, c) => { const ok = statOf(S, c, 'hak') + facPow(S, S.fam.fac) / 10 + ri(S, 0, 8) >= 16; if (ok) { c.merit += 10; addPres(S, 3); return '탄핵이 받아들여졌다.'; } dismiss(S, c, '탄핵이 역풍을 맞음', 0); return '도리어 밀려났다.'; }], ['덮어 둔다', '', (S, c) => { c.merit -= 1; return ''; }]]}
  ],
  scholar: [
    {t: '경연', x: '임금 앞에서 경전을 강론할 차례다.', ch: [['성심껏 강론한다', '학문으로 판단', (S, c) => { if (roll(S, c, 'hak', 13)) { c.merit += 8; c.pres += 2; return '임금이 크게 칭찬했다.'; } return '무난했다.'; }]]}
  ],
  personnel: [
    {t: '인사 청탁', x: '여러 집안에서 자리를 부탁해 온다. 이조의 자리는 힘이 세다.', ch: [['우리 당파 사람을 심는다', '당파 세력 +, 반대파의 원한', (S, c) => { facAdj(S, S.fam.fac, 2); c.merit += 2; return ''; }], ['청탁 값을 받는다(+120석)', '탄핵 위험', (S, c) => { S.est.rice += 120; if (rnd(S) < 0.25) dismiss(S, c, '매관매직으로 탄핵', 18); return ''; }, (S, c) => c.tr.includes('cheong') && '청렴한 성품이라 할 수 없다'], ['공정하게 한다', '명망 +', (S, c) => { addPres(S, 2); c.merit += 3; return ''; }]]}
  ],
  finance: [
    {t: '국고 부족', x: '나라 곳간이 비었다. 재원을 마련할 방안을 내라는 명이다.', ch: [['절약과 감세를 함께 아뢴다', '정사로 판단', (S, c) => { if (roll(S, c, 'jeong', 13)) { c.merit += 8; return '방안이 채택되었다.'; } return '채택되지 않았다.'; }]]}
  ],
  court: [
    {t: '조정의 갈등', x: '대신들이 큰 정책을 두고 맞선다. 수상으로서 조정해야 한다.', ch: [['양쪽을 아우른다', '처세로 판단', (S, c) => { if (roll(S, c, 'cheo', 14)) { c.merit += 8; addPres(S, 3); return '조정을 잘 이끌었다.'; } return '갈등이 이어졌다.'; }], ['우리 당파의 뜻을 관철한다', '당파 세력 +, 위험', (S, c) => { facAdj(S, S.fam.fac, 4); if (rnd(S) < 0.15) dismiss(S, c, '반대파의 공격', 0); return ''; }]]}
  ]
};
['admin', 'rites', 'justice', 'secretary', 'province', 'military', 'guard'].forEach(k => { DUTY[k] = k === 'province' ? DUTY.local : k === 'military' || k === 'guard' ? DUTY.border : k === 'justice' ? DUTY.local.slice(2) : DUTY.finance; });
function dutyEvent(S, c) {
  if (S.queue.some(q => q.k === 'duty')) return;
  const o = OFF[c.off]; const L = DUTY[o.duty]; if (!L) return;
  S.queue.push({k: 'duty', c: c.id, d: o.duty, i: Math.floor(rnd(S) * L.length)});
}

/* ── 집안 사건(무작위) ── */
const RAND = [
  {id: 'sansong', w: 1, t: '산송(묘지 다툼)', x: '이웃 가문이 우리 선산 가까이에 몰래 묘를 썼다. 조선에서 산송은 가문의 체면이 걸린 일이다.', ch: [['관아에 소송한다', '정사·처세로 판단', S => { const c = H(S); if (roll(S, c, 'jeong', 11) || roll(S, c, 'cheo', 12)) { addPres(S, 2); return '이겼다. 상대가 묘를 옮겼다.'; } addPres(S, -2); return '졌다.'; }], ['좋게 타협한다', '', S => { S.est.rice -= 20; return ''; }]]},
  {id: 'domang', w: 1, t: '노비 도망', x: '집안 노비 몇이 달아났다.', when: S => !S.flags.nobiFree && S.est.nobi > 5, ch: [['추쇄한다(30석)', '되찾지만 민심 하락', S => { S.est.rice -= 30; S.est.mood -= 4; return ''; }], ['놓아준다', '', S => { S.est.nobi -= ri(S, 2, 5); addPres(S, 1); return ''; }]]},
  {id: 'dojeok', w: 1, t: '화적 떼', x: '화적 떼가 마을 곳간을 노린다는 소문이 돈다.', ch: [['장정을 모아 지킨다', '무예로 판단', S => { const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0]; if (c && roll(S, c, 'mu', 10)) return '화적을 쫓아냈다.'; const v = loseRice(S, 0.12); return `곳간을 털렸다(${fmtRice(S, v)}).`; }], ['곡식을 조금 내주고 달랜다', '', S => { loseRice(S, 0.04); return ''; }]]},
  {id: 'myeongsa', w: 1, t: '이름난 선비의 방문', x: '이름난 선비가 고을을 지나다 하룻밤 묵기를 청한다.', ch: [['극진히 대접한다(30석)', '명망 +, 자녀 학문 +', S => { S.est.rice -= 30; addPres(S, 2); famChars(S).forEach(c => { if (ageOf(S, c) < 16 && c.edu) c.edu.xp = (c.edu.xp || 0) + 10; }); return ''; }], ['정중히 사양한다', '', () => '']]},
  {id: 'munjip', w: 0.6, t: '문집 간행', x: '집안 어른의 시문을 모아 문집으로 펴내자는 의견이 나왔다.', when: S => famChars(S).some(c => statOf(S, c, 'hak') >= 13), ch: [['펴낸다(80석)', '명망 +4', S => { S.est.rice -= 80; addPres(S, 4); return ''; }], ['다음에', '', () => '']]},
  {id: 'bit', w: 1, t: '일가의 빚', x: '먼 일가가 빚에 몰려 도움을 청한다.', ch: [['갚아 준다(60석)', '문중 결속, 명망 +', S => { S.est.rice -= 60; addPres(S, 2); return ''; }], ['거절한다', '', S => { addPres(S, -1); return ''; }]]},
  {id: 'pungsu', w: 0.6, t: '명당 자리', x: '지관이 큰 인물이 날 명당 자리를 찾았다며 조상 묘를 옮기자고 한다.', ch: [['산을 사서 이장한다(100석)', '명망 +3', S => { S.est.rice -= 100; addPres(S, 3); S.flags.myeongdang = 1; return ''; }], ['헛소리다', '', () => '']]},
  {id: 'hwajae', w: 0.6, t: '곳간 화재', x: '밤사이 곳간에 불이 났다.', ch: [['수습한다', '', S => { const v = loseRice(S, 0.12); return `${fmtRice(S, v)}이 탔다.`; }]]},
  {id: 'gamyeon', w: 1, t: '소작료 감면 청원', x: '소작인들이 올해 소작료를 깎아 달라고 청한다.', ch: [['받아들인다', '올해 수입 감소, 민심 상승', S => { loseRice(S, 0.05); S.est.mood += 8; return ''; }], ['거절한다', '민심 하락', S => { S.est.mood -= 6; return ''; }]]},
  {id: 'hyangyak', w: 0.5, t: '향약', x: '고을 사족이 모여 향약(마을 자치 규약)을 만들자고 한다. 주도하면 향촌에서 이름이 선다.', when: S => yearF(S) >= 1517 && yearF(S) < 1894, ch: [['향약을 주도한다(40석)', '명망 +3, 민심 +5', S => { S.est.rice -= 40; addPres(S, 3); S.est.mood += 5; return ''; }], ['참여만 한다', '', S => { addPres(S, 1); return ''; }]]},
  {id: 'seuseung', w: 0.7, t: '스승 초빙', x: '이름난 학자를 집안 자제의 스승으로 모실 기회가 생겼다.', when: S => famChars(S).some(c => ageOf(S, c) >= 5 && ageOf(S, c) < 16 && c.edu), ch: [['모신다(해마다 40석)', '자녀 교육 최고 등급', S => { famChars(S).forEach(c => { if (ageOf(S, c) >= 5 && ageOf(S, c) < 16 && c.edu) c.edu.t = 3; }); return '대학자 문하에서 배운다.'; }], ['형편이 안 된다', '', () => '']]},
  {id: 'honsa', w: 0.8, t: '혼담', x: '이름난 가문에서 혼담이 들어왔다.', when: S => famChars(S).some(c => !c.sp && ageOf(S, c) >= 15 && ageOf(S, c) <= 25), ch: [['받아들인다', '가문 결속', S => { const c = famChars(S).find(c => !c.sp && ageOf(S, c) >= 15 && ageOf(S, c) <= 25); if (!c) return '그새 혼처가 정해져 혼담이 흐지부지되었다.'; const m = matchList(S, c).filter(x => x.p > 0.4)[0] || matchList(S, c).slice(-1)[0]; const r = marry(S, c, m.id, true); return r || ''; }], ['거절한다', '', () => '']]},
  {id: 'yeokbyeong', w: 0.5, t: '역병', x: '고을에 돌림병(두창·이질)이 돈다.', ch: [['피접(다른 곳으로 피신)한다(30석)', '', S => { S.est.rice -= 30; return ''; }], ['집에 머문다', '병을 얻을 수 있다', S => { famChars(S).forEach(c => { if (rnd(S) < 0.15) c.tr.push('byeong'); }); return ''; }]]}
];
function randMonth(S) {
  if (S.queue.length || rnd(S) > 1 / 11) return;
  const list = RAND.filter(E => !E.when || E.when(S));
  let tot = list.reduce((a, E) => a + E.w, 0), r = rnd(S) * tot;
  for (const E of list) { r -= E.w; if (r <= 0) { S.queue.push({k: 'rand', id: E.id}); return; } }
}

/* ── 사건 보기 ── 모든 대기열 항목을 같은 모양으로 */
function wrapCh(S, ch, arg) {
  return ch.map(([t, d, fn, block]) => ({t, d, dis: block ? block(S, arg) || '' : '', fn: () => fn(S, arg)}));
}
function examView(S, q) {
  const cand = famChars(S).filter(c => examEligible(S, c, 'so') || examEligible(S, c, 'mun') || examEligible(S, c, 'mu'));
  const best = c => { const o = []; ['so', 'mun', 'mu'].forEach(k => { if (examEligible(S, c, k)) o.push([k, examChance(S, c, k)]); }); return o; };
  const KN = {so: '소과(생원·진사)', mun: '문과(대과)', mu: '무과'};
  const pick2 = c => { const o = best(c); if (!o.length) return null; const mun = o.find(x => x[0] === 'mun'), so = o.find(x => x[0] === 'so'), mu = o.find(x => x[0] === 'mu'); if (mu && mu[1] > Math.max(mun ? mun[1] : 0, so ? so[1] * 0.6 : 0) + 0.05) return mu; if (mun && (!so || mun[1] >= 0.08)) return mun; return so || mun || mu; };
  const lines = cand.map(c => { const p = pick2(c); return `${fullName(S, c)}(${ageOf(S, c)}세) — ${KN[p[0]]} 합격 가능성 ${Math.round(p[1] * 100)}%`; });
  const text = `${dateStr(S.t)} ${q.n}가 열린다. 과거는 소과(생원·진사시)와 문과(대과)·무과로 나뉜다. 문과 급제자는 바로 품계를 받는다(갑과 정7품~병과 정9품, 게임에서는 근사).` + (lines.length ? '\n\n응시할 수 있는 사람:\n' + lines.join('\n') : '\n\n응시할 사람이 없다.');
  const go = (filter) => () => {
    const res = [];
    cand.forEach(c => { const p = pick2(c); if (!p || !filter(c, p)) return; S.est.rice -= 10; const r = sitExam(S, c, p[0]); res.push(r.ok ? `${fullName(S, c)}: ${r.g} 합격${r.rank ? ` — ${rankName(r.rank)}` : ''}` : `${fullName(S, c)}: ${KN[p[0]]} 낙방`); if (r.ok) logMsg(S, 'off', `${jo(fullName(S, c), '이', '가')} ${q.n}에서 ${r.g}에 합격하다.`); });
    return res.join('\n') || '아무도 응시하지 않았다.';
  };
  return {title: q.n, text, hist: false, choices: lines.length ? [{t: '모두 응시시킨다', d: `한 사람에 응시 비용 10석`, fn: go(() => true)}, {t: '가능성 20% 넘는 사람만', d: '', fn: go((c, p) => p[1] >= 0.2)}, {t: '이번에는 보내지 않는다', d: '', fn: () => ''}] : [{t: '알겠다', fn: () => ''}]};
}
function evView(S, q) {
  if (q.k === 'msg') return {title: q.title, text: q.text, choices: [{t: '알겠다', fn: () => ''}]};
  if (q.k === 'ev') {
    const E = HIST_ID[q.id] || EXTRA_EV[q.id]; if (!E) return null;
    return {title: E.t, text: E.x, hist: true, year: E.y || yearOf(S.t), choices: wrapCh(S, E.ch || OK)};
  }
  if (q.k === 'rand') { const E = RAND.find(x => x.id === q.id); return E ? {title: E.t, text: E.x, choices: wrapCh(S, E.ch)} : null; }
  if (q.k === 'duty') {
    const c = S.chars[q.c]; if (!c || !isAlive(c) || !c.off) return null;
    const E = DUTY[q.d][q.i] || DUTY[q.d][0];
    return {title: `${E.t} — ${fullName(S, c)}(${offName(S, OFF[c.off])})`, text: E.x, choices: wrapCh(S, E.ch, c)};
  }
  if (q.k === 'exam') { if (yearF(S) >= 1894) return null; return examView(S, q); }
  if (q.k === 'riot') return {title: '소작 쟁의', text: `소작인들이 무거운 소작료(${Math.round(S.est.rate * 100)}%)와 수탈에 항의해 들고일어났다.`, choices: [
    {t: '소작료를 낮춘다', d: '소작료 −10%p, 민심 +15', fn: () => { S.est.rate = Math.max(0.3, S.est.rate - 0.1); S.est.mood += 15; return ''; }},
    {t: '관아에 진압을 청한다', d: '처세로 판단', fn: () => { if (roll(S, H(S), 'cheo', 11)) { S.est.mood -= 5; return '진압되었다.'; } loseRice(S, 0.15); S.est.mood -= 5; addPres(S, -2); return '곳간이 털렸다.'; }}]};
  if (q.k === 'succ') {
    const n = S.chars[q.nw], o = S.chars[q.old];
    return {title: '가주의 대가 바뀌다', text: `${o ? jo(fullName(S, o), '이', '가') + ' 세상을 떠났다. ' : ''}${S.fam.n}의 새 가주: ${fullName(S, n)}(${ageOf(S, n)}세). 능력치 — ${STATS.map(s => s.n + ' ' + statOf(S, n, s.k)).join(' · ')}.`, choices: [{t: '가문을 잇는다', fn: () => ''}]};
  }
  if (q.k === 'handoff') return {title: '근대 경제의 시대', text: `1953년, 전쟁이 멈췄다. ${jo(S.fam.n, '은', '는')} ${ANCESTRY(S)}대를 이어 왔다. 남은 재산 ${fmtWealth(S, wealth(S))}(땅 ${totalLand(S)}마지기, 사업 ${fmtWealth(S, bizValue(S))})과 가주 ${fullName(S, H(S))}의 능력으로 이제 근대 기업을 세운다. 여기서부터는 빅토리아풍 경제 경영 단계다.`, hist: true, year: 1953, choices: [{t: '근대 경제 단계로 넘어간다', d: '가문 재산이 창업 자본이 된다', fn: () => { S.over.go = 1; return ''; }}, {t: '가문 연대기를 마무리한다', d: '여기서 끝내고 결과를 본다', fn: () => { S.over.end = 1; return ''; }}]};
  return null;
}
const ANCESTRY = S => S.ach.gens || 1;
function resolveChoice(S, i) {
  const q = S.queue[0]; const v = evView(S, q);
  S.queue.shift();
  if (!v) return '';
  const c = v.choices[i] || v.choices[0];
  if (c.dis) return '';
  const r = c.fn() || '';
  if (r && q.k !== 'msg') S.queue.unshift({k: 'msg', title: v.title.replace(/ — .*/, ''), text: r});
  return r;
}

/* ── 전후 할인 ── sim의 landPrice에 덧붙임 */
const _landPrice = landPrice;
landPrice = function (S, r) { let p = _landPrice(S, r); if (S.flags.cheapLand > S.t) p *= 0.65; return Math.round(p * 10) / 10; };
const _reclaim = reclaimLand;
reclaimLand = function (S, r, n) { if (S.flags.cheapReclaim > S.t) S.est.rice += n * 2; const e = _reclaim(S, r, n); if (e && S.flags.cheapReclaim > S.t) S.est.rice -= n * 2; return e; };
BIZ.gwisok = {n: '귀속 기업체 지분', y0: 1950, y1: 1960, r: 0.08, v: 0.2, d: '일본인이 남기고 간 공장·회사(귀속 재산)를 불하받은 지분', hidden: 1};
