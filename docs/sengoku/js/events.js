'use strict';
/* 전국 가문기 — 역사 사건·직무 사건·집안 사건.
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
// 몰락·패전: 진 세력을 섬기던 우리 집안 사람이 화를 입는다
function purge(S, losers, sev, name) {
  if (!losers.includes(S.fam.fac)) return '';
  const out = [];
  famChars(S).filter(c => c.off || (c.gw.includes('mun') && ageOf(S, c) >= 20)).forEach(c => {
    const p = sev * (c.tr.includes('gang') ? 1.4 : 1) * (c.tr.includes('yu') ? 0.6 : 1) / (1 + statOf(S, c, 'mo') * 0.05) * (c.off ? 1 : 0.4);
    if (rnd(S) >= p) return;
    if (rnd(S) < 0.18) { kill(S, c, name + '(전사·할복)'); out.push(`${fullName(S, c)} 죽음`); }
    else { const was = c.off; if (was) dismiss(S, c, name, ri(S, 24, 72)); else { c.ex = S.t + ri(S, 24, 60); if (!c.tr.includes('yubae')) c.tr.push('yubae'); } out.push(`${fullName(S, c)} 낭인·칩거`); }
  });
  addPres(S, -3);
  return out.length ? `우리 집안도 화를 입었다: ${out.join(', ')}.` : '다행히 우리 집안은 화를 면했다.';
}
function winFac(S, winners, d) { if (winners.includes(S.fam.fac)) { famOff(S).forEach(c => { c.merit += d; }); addPres(S, 2); return '우리 주군이 이겼다. 출세의 길이 넓어진다.'; } return ''; }
function setFac(S, k) { const o = S.fam.fac; S.fam.fac = k; if (o !== k) logMsg(S, 'fac', `${jo(S.fam.n, '이', '가')} ${facN(k)}에 몸담다.`); return `${facN(k)}에 몸담았다.`; }
function famine(S, dos, sev) { dos.forEach(z => { S.famine[z] = Math.max(S.famine[z] || 0, sev); }); }
const has = (S, z) => Object.keys(S.est.land).some(r => doOf(r) === z);
const inWar = (S, c) => S.war && S.war.dos.includes(doOf(c.loc || S.fam.seat));
const OK = [['알겠다', '', () => '']];

/* ── 역사 사건 ── y, m: 실제 연·월. on: 일어날 때 효과, ch: [글, 설명, fn, 막힘(S)] */
const HIST = [
  {y: 1467, m: 5, id: 'onin', t: '오닌의 난', x: '쇼군 후계와 하타케야마·시바 가문의 상속 다툼이 얽혀, 관령 호소카와 가쓰모토의 동군과 야마나 소젠의 서군이 교토에서 맞붙었다. 전국의 슈고 다이묘가 군세를 이끌고 상경한다. 우리 집안은 어느 편에 서는가?',
    on: S => startWar(S, '오닌의 난', ['ki'], 126, 0.35, 0.02),
    ch: [['동군(호소카와)에 가담한다', '주군이 동군이면 공, 서군이면 처벌 위험', S => sideJoin(S, EAST_ONIN, '동군')], ['서군(야마나)에 가담한다', '주군이 서군이면 공, 동군이면 처벌 위험', S => sideJoin(S, WEST_ONIN, '서군')], ['영지를 지킨다', '난이 길어지면 슈고의 힘이 약해지고 국인이 자란다', S => { S.est.mood += 3; return '본거지에 머물며 영지를 다졌다.'; }]]},
  {y: 1477, m: 11, id: 'oninEnd', t: '오닌의 난이 끝나다', x: '11년을 끈 싸움 끝에 서군이 흩어지고 다이묘들이 영국으로 돌아갔다. 교토는 잿더미가 되었고, 막부의 권위는 땅에 떨어졌다. 영국에서는 슈고다이와 국인이 슈고를 밀어내기 시작한다 — 하극상(下剋上)의 시대다.', lg: 1, on: S => { S.war = null; addPres(S, 1); }},
  {y: 1485, m: 12, id: 'yamashiroIkki', t: '야마시로 구니 잇키', x: '남야마시로의 국인과 농민이 하타케야마 두 군세를 몰아내고 8년 동안 스스로 다스렸다(1485~93).', lg: 1, on: S => { if (DG[S.fam.seat] && DG[S.fam.seat].u === 'yamashiro') S.est.mood += 6; }},
  {y: 1488, m: 6, id: 'kagaIkki', t: '가가 잇코 잇키', x: '정토진종(잇코슈) 문도들이 가가 슈고 도가시 마사치카를 공격해 자결로 몰았다. 이후 약 90년 동안 가가는 "백성이 다스리는 나라"가 된다.', lg: 1, on: S => startWar(S, '가가 잇코 잇키', ['hk'], 3, 0.25, 0.02)},
  {y: 1493, m: 4, id: 'meio', t: '메이오 정변', x: '관령 호소카와 마사모토가 쇼군 요시타네를 폐하고 요시즈미를 세웠다. 쇼군은 이제 관령의 손에 놓인 꼭두각시다. 같은 해 이세 소즈이(호조 소운)가 이즈를 차지했다.', lg: 1, on: S => { const w = winFac(S, ['hosokawa'], 4); if (w) S.queue.push({k: 'msg', title: '메이오 정변', text: w}); }},
  {y: 1507, m: 6, id: 'eisho', t: '에이쇼의 착란', x: '호소카와 마사모토가 양자 다툼 끝에 가신에게 살해되었다. 호소카와 가문이 다카쿠니와 스미모토로 갈라져 기나이가 다시 어지럽다.', lg: 1, on: S => { const r = purge(S, ['hosokawa'], 0.15, '에이쇼의 착란'); if (r) S.queue.push({k: 'msg', title: '에이쇼의 착란', text: r}); }},
  {y: 1523, m: 5, id: 'ningbo', t: '닝보의 난', x: '명의 닝보에서 오우치와 호소카와의 견명선이 감합 무역을 두고 칼부림을 벌였다. 이후 대명 무역은 오우치 가문이 쥔다.', lg: 1, on: S => { facAdj(S, 'ouchi', 4); }},
  {y: 1533, m: 3, id: 'haibuki', t: '이와미 은광과 회취법', x: '하카타 상인 가미야 주테이가 조선에서 들어온 회취법(灰吹法)으로 이와미 은광의 은을 대량으로 뽑아내기 시작했다. 일본 은이 동아시아 교역을 움직인다. 은광 출자가 가능해진다.', lg: 1},
  {y: 1543, m: 8, id: 'teppo', t: '철포 전래', x: '다네가시마에 표착한 배의 포르투갈 사람이 화승총을 전했다. 영주 다네가시마 도키타카가 두 자루를 사들였고, 곧 사카이·구니토모·네고로에서 만들기 시작한다.',
    ch: [['철포를 사들인다(150석)', '집안 무장의 출진 공이 늘어난다', S => { S.est.rice -= 150; S.flags.teppo = 1; return '사카이 상인을 통해 철포 몇 자루와 화약을 마련했다.'; }, S => S.est.rice < 150 && '곳간이 모자란다'], ['아직 쓸모를 모르겠다', '', () => '']]},
  {y: 1546, m: 4, id: 'kawagoe', t: '가와고에 야전', x: '호조 우지야스가 밤 기습으로 간토 관령 우에스기와 고가 공방의 연합군을 깨뜨렸다. 오기가야쓰 우에스기가 멸망하고 호조가 무사시를 쥔다.', lg: 1, on: S => { startWar(S, '가와고에 야전', ['tk'], 2, 0.15, 0.015); const r = purge(S, ['uesugi_k', 'koga'], 0.15, '가와고에 패전'); if (r) S.queue.push({k: 'msg', title: '가와고에 야전', text: r}); }},
  {y: 1549, m: 8, id: 'xavier', t: '하비에르의 도래', x: '예수회 선교사 프란치스코 하비에르가 가고시마에 왔다. 그리스도교(기리시탄)가 서국에 퍼지고, 남만선이 들어오며 무역의 길이 열린다.',
    ch: [['선교사를 맞아들인다', '남만 무역 쪽 수익 +, 절과 사이가 나빠질 수 있다', S => { S.flags.kirishitan = 1; addPres(S, 1); return '선교사를 맞아 이야기를 들었다. 남만 상인과 줄이 닿았다.'; }], ['거리를 둔다', '', () => '']]},
  {y: 1551, m: 9, id: 'taineiji', t: '다이네이지의 변', x: '오우치 요시타카가 중신 스에 하루카타의 모반으로 자결했다. 서국 최대의 다이묘가 무너진다.', lg: 1, on: S => { const r = purge(S, ['ouchi'], 0.3, '다이네이지의 변'); if (r) S.queue.push({k: 'msg', title: '다이네이지의 변', text: r}); }},
  {y: 1553, m: 8, id: 'kawanakajima', t: '가와나카지마 전투', x: '시나노를 두고 다케다 하루노부(신겐)와 나가오 가게토라(우에스기 겐신)가 맞붙었다. 12년에 걸쳐 다섯 차례 싸운다.', lg: 1, on: S => startWar(S, '가와나카지마 전투', ['ts'], 3, 0.15, 0.015)},
  {y: 1555, m: 10, id: 'itsukushima', t: '이쓰쿠시마 전투', x: '모리 모토나리가 이쓰쿠시마로 스에 하루카타를 끌어들여 기습으로 무찔렀다. 모리가 오우치의 옛 영토를 삼킨다.', lg: 1, on: S => { startWar(S, '이쓰쿠시마 전투', ['sy'], 3, 0.2, 0.02); winFac(S, ['mori'], 6); }},
  {y: 1560, m: 5, id: 'okehazama', t: '오케하자마 전투', x: '2만 대군으로 오와리에 들어온 이마가와 요시모토가 오케하자마에서 오다 노부나가의 기습에 목숨을 잃었다. 이마가와 아래 있던 마쓰다이라 모토야스(도쿠가와 이에야스)가 오카자키에서 자립한다.',
    on: S => { const r = purge(S, ['imagawa'], 0.15, '오케하자마 패전'); if (r) S.queue.push({k: 'msg', title: '오케하자마 패전', text: r}); },
    ch: [['오다에게 사람을 보내 축하한다(60석)', '오다·마쓰다이라 쪽 관계', S => { S.est.rice -= 60; S.flags.odaFriend = 1; addPres(S, 1); return '기요스에 축하 사절을 보냈다.'; }, S => S.est.rice < 60 && '곳간이 모자란다'], ['지켜본다', '', () => '']]},
  {y: 1561, m: 9, id: 'kawanakajima4', t: '제4차 가와나카지마 전투', x: '하치만바라에서 다케다와 우에스기가 정면으로 부딪쳤다. 다케다 노부시게·야마모토 간스케가 전사하는 등 양쪽 모두 크게 다쳤다.', lg: 1, on: S => { if (['takeda', 'uesugi'].includes(S.fam.fac)) famOff(S).filter(c => OFF[c.off].type === 'mu').forEach(c => { if (rnd(S) < 0.08) kill(S, c, '하치만바라 전사'); else c.merit += 5; }); }},
  {y: 1565, m: 5, id: 'eiroku', t: '에이로쿠의 변', x: '미요시 삼인중과 마쓰나가 히사미치가 니조 저택을 덮쳐 쇼군 아시카가 요시테루를 죽였다. 무가의 우두머리가 가신의 가신에게 죽는 세상이다.', lg: 1, on: S => { addPres(S, 0); }},
  {y: 1567, m: 8, id: 'inabayama', t: '이나바야마 성 함락', x: '오다 노부나가가 사이토 다쓰오키를 몰아내고 미노를 얻었다. 성 아래를 기후로 고치고 "천하포무(天下布武)" 인장을 쓰기 시작한다.', lg: 1, on: S => { const r = purge(S, ['saito'], 0.2, '미노 함락'); if (r) S.queue.push({k: 'msg', title: '이나바야마 성 함락', text: r}); }},
  {y: 1568, m: 9, id: 'joraku', t: '노부나가 상경', x: '오다 노부나가가 아시카가 요시아키를 받들고 교토로 들어갔다. 롯카쿠는 달아나고 미요시 삼인중은 기나이에서 밀려난다. 요시아키가 15대 쇼군이 되었다.',
    on: S => startWar(S, '오다 상경전', ['ki'], 3, 0.15, 0.015),
    ch: [['오다 쪽에 예물을 보낸다(100석)', '오다 세력에서 출사가 쉬워진다', S => { S.est.rice -= 100; S.flags.odaFriend = 1; addPres(S, 2); return '교토의 오다 진영에 예물을 보냈다.'; }, S => S.est.rice < 100 && '곳간이 모자란다'], ['지켜본다', '', () => '']]},
  {y: 1570, m: 6, id: 'anegawa', t: '아네가와 전투', x: '오다·도쿠가와 연합군이 아자이·아사쿠라 연합군을 아네가와에서 깨뜨렸다. 그러나 노부나가 포위망은 이제 시작이다.', lg: 1, on: S => startWar(S, '아네가와 전투', ['ts'], 2, 0.15, 0.015)},
  {y: 1570, m: 9, id: 'ishiyama', t: '이시야마 전투', x: '혼간지의 겐뇨가 문도들에게 오다와 싸우라고 일렀다. 오사카 이시야마 혼간지를 둘러싼 싸움이 10년 동안 이어진다.', lg: 1, on: S => startWar(S, '이시야마 전투', ['ki'], 30, 0.1, 0.008)},
  {y: 1571, m: 9, id: 'hieizan', t: '히에이잔 불태우기', x: '오다 노부나가가 아자이·아사쿠라를 도운 엔랴쿠지를 불태웠다. 수많은 승려와 백성이 죽었다.', lg: 1, on: S => { if (S.flags.kirishitan) addPres(S, 0); }},
  {y: 1572, m: 12, id: 'mikatagahara', t: '미카타가하라 전투', x: '서쪽으로 진군한 다케다 신겐이 하마마쓰 북쪽에서 도쿠가와 이에야스를 크게 무찔렀다. 그러나 신겐은 이듬해 봄 진중에서 병으로 죽는다.', lg: 1, on: S => { startWar(S, '다케다 서상작전', ['tk'], 5, 0.2, 0.02); const r = purge(S, ['tokugawa'], 0.08, '미카타가하라 패전'); if (r) S.queue.push({k: 'msg', title: '미카타가하라 전투', text: r}); }},
  {y: 1573, m: 7, id: 'bakufuEnd', t: '무로마치 막부의 끝', x: '노부나가와 맞선 쇼군 요시아키가 교토에서 쫓겨났다. 240년 가까이 이어진 무로마치 막부가 사실상 끝났다. 8월에는 아사쿠라·아자이가 잇달아 멸망한다.', lg: 1, on: S => { const r = purge(S, ['bakufu', 'asakura', 'asai'], 0.3, '막부·아사쿠라·아자이 몰락'); if (r) S.queue.push({k: 'msg', title: '무로마치 막부의 끝', text: r}); }},
  {y: 1575, m: 5, id: 'nagashino', t: '나가시노 전투', x: '오다·도쿠가와 연합군이 방책 뒤에 철포대를 세워 다케다 가쓰요리의 기마 군단을 무너뜨렸다. 다케다의 숙장들이 줄줄이 전사했다.', lg: 1, on: S => {
    const r = purge(S, ['takeda'], 0.15, '나가시노 패전'); let w = '';
    if (['oda', 'tokugawa'].includes(S.fam.fac)) { famOff(S).filter(c => OFF[c.off].type === 'mu').forEach(c => { c.merit += S.flags.teppo ? 10 : 5; }); w = S.flags.teppo ? '우리 집안 철포대가 큰 공을 세웠다.' : '아군이 크게 이겼다.'; }
    if (r || w) S.queue.push({k: 'msg', title: '나가시노 전투', text: (r || '') + ' ' + w}); }},
  {y: 1576, m: 2, id: 'azuchi', t: '아즈치 성과 라쿠이치', x: '노부나가가 오미 아즈치에 다섯 층 일곱 겹의 천수를 올리기 시작했다. 성 아래에서는 좌(座)의 특권을 없앤 라쿠이치·라쿠자로 누구나 장사할 수 있다.', lg: 1, on: S => { S.flags.rakuichi = 1; }},
  {y: 1578, m: 3, id: 'kenshin', t: '우에스기 겐신의 죽음', x: '겐신이 가스가야마 성에서 쓰러져 죽었다. 두 양자 가게카쓰와 가게토라가 집안을 두고 싸운다(오다테의 난).', lg: 1, on: S => { const r = purge(S, ['uesugi'], 0.1, '오다테의 난'); if (r) S.queue.push({k: 'msg', title: '오다테의 난', text: r}); }},
  {y: 1578, m: 11, id: 'mimigawa', t: '미미가와 전투', x: '휴가로 내려간 오토모 소린의 대군이 미미가와에서 시마즈에게 크게 졌다. 규슈의 판도가 시마즈 쪽으로 기운다.', lg: 1, on: S => { startWar(S, '미미가와 전투', ['sk'], 2, 0.2, 0.02); purge(S, ['otomo'], 0.12, '미미가와 패전'); }},
  {y: 1580, m: 8, id: 'ishiyamaEnd', t: '혼간지 퇴거', x: '천황의 중재로 겐뇨가 이시야마를 넘기고 기이로 물러났다. 10년 싸움이 끝나고, 가가의 잇코 잇키도 곧 평정된다.', lg: 1, on: S => { if (S.war && S.war.n === '이시야마 전투') S.war = null; }},
  {y: 1582, m: 3, id: 'takedaEnd', t: '다케다 멸망', x: '오다·도쿠가와·호조가 한꺼번에 다케다 영지로 쳐들어갔다. 가쓰요리는 덴모쿠잔에서 자결하고 가이 겐지의 명문이 끊겼다.', lg: 1, on: S => { const r = purge(S, ['takeda'], 0.35, '다케다 멸망'); if (r) S.queue.push({k: 'msg', title: '다케다 멸망', text: r}); }},
  {y: 1582, m: 6, id: 'honnoji', t: '혼노지의 변', x: '6월 2일 새벽, 아케치 미쓰히데가 교토 혼노지를 덮쳤다. 오다 노부나가와 장남 노부타다가 죽었다. 주고쿠에서 모리와 싸우던 하시바 히데요시는 서둘러 강화하고 군을 돌린다(주고쿠 대회군). 천하가 다시 흔들린다.',
    ch: [['하시바 히데요시에게 붙는다', '지략으로 판단. 야마자키 전투에서 이기는 쪽', S => { const c = H(S); S.flags.hashiba = 1; if (roll(S, c, 'mo', 10)) { addPres(S, 4); c.merit += 8; S.est.rice += 120; return '하시바 진영에 서둘러 합류했다(쌀 120석, 명망 +4).'; } return '하시바 쪽에 섰지만 공은 크지 않았다.'; }], ['아케치 미쓰히데에게 붙는다', '위험하다. 실패하면 처벌', S => { if (rnd(S) < 0.75) { addPres(S, -6); famOff(S).forEach(c => dismiss(S, c, '아케치에 가담', 24)); loseRice(S, 0.25); return '야마자키에서 아케치가 졌다. 가담한 죄로 집안이 큰 화를 입었다.'; } addPres(S, 2); return '용케 살아남았다.'; }], ['형세를 지켜본다(호라가토게)', '', () => '형세를 지켜보았다.']]},
  {y: 1582, m: 7, id: 'kenchi', t: '다이코 검지', x: '히데요시가 정복한 땅마다 검지(토지 조사)를 벌인다. 논밭의 넓이를 새 기준으로 재고, 석고(石高)로 수확을 매기며, 실제로 짓는 농민을 장부에 올린다. 숨긴 논은 드러나고, 중간 영주의 몫은 줄어든다.',
    ch: [['정직하게 신고한다', '명망 +3, 연공 부담이 조금 는다', S => { addPres(S, 3); S.flags.kenchi = 1; return '검지 관리에게 장부를 그대로 내보였다.'; }], ['논 일부를 숨긴다', '지략으로 판단. 들키면 땅을 잃는다', S => { const c = H(S); S.flags.kenchi = 1; if (roll(S, c, 'mo', 12)) { S.est.rice += 80; return '숨긴 논이 들키지 않았다(쌀 80석).'; } const r = Object.keys(S.est.land)[0]; if (r) { const n = Math.ceil(S.est.land[r] * 0.15); S.est.land[r] -= n; } addPres(S, -4); return '숨긴 논이 들켜 땅 일부를 몰수당했다.'; }]]},
  {y: 1583, m: 4, id: 'shizugatake', t: '시즈가타케 전투', x: '오다 가문의 뒤를 두고 하시바 히데요시와 시바타 가쓰이에가 오미 북쪽에서 맞붙었다. 가쓰이에는 기타노쇼 성에서 오이치와 함께 자결했다. 히데요시가 오사카 성을 쌓기 시작한다.', lg: 1, on: S => startWar(S, '시즈가타케 전투', ['ts', 'hk'], 2, 0.15, 0.015)},
  {y: 1584, m: 3, id: 'komaki', t: '고마키·나가쿠테 전투', x: '오다 노부카쓰와 도쿠가와 이에야스가 하시바 히데요시에 맞섰다. 나가쿠테에서 이에야스가 이겼으나 결국 화의를 맺는다.', lg: 1, on: S => startWar(S, '고마키·나가쿠테 전투', ['tk'], 8, 0.15, 0.015)},
  {y: 1585, m: 7, id: 'kanpaku', t: '관백 히데요시와 시코쿠 정벌', x: '히데요시가 관백에 오르고(이듬해 도요토미 성을 받는다) 대군을 보내 시코쿠의 조소카베 모토치카를 굴복시켰다. 모토치카는 도사 한 구니만 남긴다.', lg: 1, on: S => { startWar(S, '시코쿠 정벌', ['nk'], 3, 0.2, 0.02); const r = purge(S, ['chosokabe'], 0.2, '시코쿠 정벌'); if (r) S.queue.push({k: 'msg', title: '시코쿠 정벌', text: r}); }},
  {y: 1587, m: 4, id: 'kyushu', t: '규슈 정벌', x: '20만이 넘는 도요토미 군이 규슈로 내려가 시마즈 요시히사를 항복시켰다. 6월에는 하카타에서 바테렌(선교사) 추방령이 나왔다.', lg: 1, on: S => { startWar(S, '규슈 정벌', ['sk'], 3, 0.2, 0.02); if (S.flags.kirishitan) S.queue.push({k: 'msg', title: '바테렌 추방령', text: '선교사 추방령이 내려졌다. 남만 상인과의 거래는 아직 이어진다.'}); }},
  {y: 1588, m: 7, id: 'katanagari', t: '도수령(刀狩)', x: '농민이 칼·창·활·철포를 갖지 못하게 하는 명이 내려졌다. 무사와 농민의 신분이 갈라지기 시작한다. 마을에 사는 집안 사람들의 처지를 정해야 한다.',
    ch: [['무사로서 성 아래로 옮긴다', '명망 +2, 땅과 거리가 멀어져 민심 −', S => { addPres(S, 2); S.est.mood -= 4; S.flags.heino = 1; return '가족과 가신을 조카마치로 옮겼다.'; }], ['마을에 남아 지주로 산다', '민심 +, 직책 기회 −', S => { S.est.mood += 6; addPres(S, -2); S.flags.goushi = 1; return '마을의 큰 농가(고시)로 남았다.'; }]]},
  {y: 1590, m: 4, id: 'odawara', t: '오다와라 정벌', x: '상경을 거부한 호조 가문을 치려 도요토미 군 20만이 오다와라 성을 에워쌌다. 석 달 만에 성이 열리고 호조가 망했다. 다테 마사무네도 늦게나마 참진했다. 천하 통일이다. 이에야스는 간토로 옮겨 에도에 들어간다.', lg: 1, on: S => { startWar(S, '오다와라 정벌', ['tk'], 4, 0.2, 0.02); const r = purge(S, ['hojo'], 0.35, '호조 멸망'); if (r) S.queue.push({k: 'msg', title: '오다와라 정벌', text: r}); }},
  {y: 1592, m: 4, id: 'bunroku', t: '조선 출병(분로쿠의 역)', x: '히데요시가 명을 치겠다며 조선을 침략했다. 서국 다이묘를 중심으로 15만이 넘는 군세가 바다를 건넜다. 처음에는 한성·평양까지 밀고 갔으나, 조선 수군과 의병, 명군의 반격으로 보급이 끊기고 전쟁은 수렁에 빠진다. 다이묘마다 군역 부담이 무겁다.',
    ch: [['집안 무사를 보낸다', '무용으로 판단. 공을 세우기도 하지만 많이 죽는다', S => { const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0]; if (!c) return '보낼 사람이 없다.'; loseRice(S, 0.15); if (rnd(S) < 0.25) { kill(S, c, '조선 출병 중'); return `${jo(fullName(S, c), '이', '가')} 바다 건너에서 돌아오지 못했다.`; } if (roll(S, c, 'mu', 13)) { c.merit += 8; addPres(S, 2); return `${jo(fullName(S, c), '이', '가')} 살아 돌아왔다. 공을 인정받았다.`; } return `${jo(fullName(S, c), '이', '가')} 지친 몸으로 돌아왔다.`; }], ['군역을 쌀로 대신 낸다', '곳간 25%', S => { loseRice(S, 0.25); return '군량미를 바쳐 군역을 메웠다.'; }]]},
  {y: 1597, m: 2, id: 'keicho', t: '게이초의 역', x: '강화 교섭이 깨지고 다시 조선으로 군을 보냈다. 이듬해 8월 히데요시가 후시미 성에서 죽자 모든 군이 물러났다. 7년 전쟁은 조선 땅에 큰 상처를 남기고, 출병한 다이묘들도 지쳤다.', lg: 1, on: S => { loseRice(S, 0.08); }},
  {y: 1598, m: 8, id: 'hideyoshiDeath', t: '히데요시의 죽음', x: '다이코 히데요시가 죽고 여섯 살 히데요리가 남았다. 다섯 대로(이에야스·마에다 도시이에·모리 데루모토·우키타 히데이에·우에스기 가게카쓰)와 다섯 부교가 정권을 받친다. 이듬해 도시이에가 죽자 이에야스가 힘을 키운다.', lg: 1},
  {y: 1600, m: 9, id: 'sekigahara', t: '세키가하라 전투', x: '9월 15일, 미노 세키가하라에서 도쿠가와 이에야스의 동군과 이시다 미쓰나리의 서군이 맞붙었다. 고바야카와 히데아키가 돌아서면서 반나절 만에 동군이 이겼다. 서군 다이묘는 영지를 몰수당하거나 줄어든다.',
    ch: [['동군(도쿠가와)에 가담한다', '이긴 쪽. 공을 세우면 땅과 명망', S => { const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0]; addPres(S, 4); if (c && roll(S, c, 'mu', 12)) { c.merit += 10; const r = S.fam.seat; S.est.land[r] = (S.est.land[r] || 0) + 60; return '동군으로 싸워 공을 세웠다. 은상으로 땅 60단을 받았다.'; } return '동군에 가담했다.'; }], ['서군(이시다)에 가담한다', '진 쪽. 땅을 잃는다', S => { addPres(S, -5); for (const r in S.est.land) S.est.land[r] = Math.floor(S.est.land[r] * 0.6); famOff(S).forEach(c => dismiss(S, c, '서군 가담', 36)); return '서군이 졌다. 영지가 크게 줄고 집안 사람들이 직책에서 쫓겨났다.'; }], ['어느 편에도 서지 않는다', '', () => '형세를 지켜보았다.']]},
  {y: 1603, m: 2, id: 'edo', t: '에도 막부', x: '도쿠가와 이에야스가 정이대장군에 올라 에도에 막부를 열었다. 다이묘들은 에도 성과 시가지 공사(덴카 부신)에 동원된다.', lg: 1, on: S => { if (S.fam.fac === 'tokugawa') addPres(S, 2); }},
  {y: 1612, m: 3, id: 'kinkyo', t: '기리시탄 금교령', x: '막부가 직할령에, 이듬해 전국에 그리스도교 금지령을 내렸다. 선교사는 추방되고 신자는 개종을 강요받는다.', lg: 1, on: S => { if (S.flags.kirishitan) { addPres(S, -2); S.queue.push({k: 'msg', title: '기리시탄 금교령', text: '선교사와 가까웠던 일이 문제가 되어 몸을 낮췄다.'}); } }},
  {y: 1614, m: 10, id: 'osakaWinter', t: '오사카 겨울 전투', x: '호코지 종명 사건을 구실로 막부가 오사카를 쳤다. 도요토미 쪽은 낭인 10만을 모아 오사카 성에 들어갔다. 사나다 노부시게(유키무라)가 사나다마루에서 막부군을 크게 막았다. 12월 화의로 바깥 해자가 메워진다.',
    on: S => startWar(S, '오사카 전투', ['ki'], 8, 0.25, 0.02),
    ch: [['막부 편으로 참진한다', '이긴 쪽. 무용으로 판단', S => { const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0]; if (c && roll(S, c, 'mu', 12)) { c.merit += 8; addPres(S, 3); return '막부군으로 참진해 공을 인정받았다.'; } addPres(S, 1); return '막부군에 참진했다.'; }], ['오사카 성에 들어간다', '의리. 거의 확실히 진다', S => { addPres(S, 3); S.flags.osakaJoin = 1; return '도요토미 가문의 은혜를 갚으려 오사카 성에 들어갔다.'; }], ['영지를 지킨다', '', () => '']]},
  {y: 1615, m: 5, id: 'osakaSummer', t: '오사카 여름 전투', x: '해자를 잃은 오사카 성이 다시 공격받아 불탔다. 사나다 노부시게가 이에야스 본진까지 쳐들어갔으나 전사했고, 도요토미 히데요리와 요도도노가 자결했다. 도요토미 가문이 끝났다.', lg: 1, on: S => {
    let t = ''; if (S.flags.osakaJoin) { famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 16).forEach(c => { if (rnd(S) < 0.3) kill(S, c, '오사카 낙성'); }); for (const r in S.est.land) S.est.land[r] = Math.floor(S.est.land[r] * 0.4); addPres(S, -4); t = '오사카 성에 들어갔던 집안은 큰 화를 입었다. 땅 대부분을 잃었다.'; }
    const r = purge(S, ['toyotomi'], 0.4, '도요토미 멸망'); if (r || t) S.queue.push({k: 'msg', title: '오사카 여름 전투', text: t + ' ' + (r || '')}); }},
  {y: 1615, m: 7, id: 'genna', t: '겐나 엔부와 무가제법도', x: '연호를 겐나로 바꾸고 "무기를 거둔다(元和偃武)"고 했다. 일국일성령으로 다이묘 영지의 성은 하나만 남기고 허물며, 무가제법도로 다이묘를 묶는다. 150년 가까운 전국의 세상이 끝났다.', lg: 1}
];
// 오닌의 난 편: 주군이 어느 쪽이었는가(근사)
const EAST_ONIN = ['hosokawa', 'kyogoku', 'akamatsu', 'takeda', 'imagawa', 'uesugi_k', 'uesugi', 'bakufu'];
const WEST_ONIN = ['yamana', 'ouchi', 'shiba', 'hatakeyama', 'rokkaku', 'toki', 'kitabatake', 'misc'];
function sideJoin(S, side, nm) {
  const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0];
  if (side.includes(S.fam.fac)) { addPres(S, 3); if (c) c.merit += 6; return `주군과 함께 ${nm}에 서서 교토로 올라갔다.`; }
  addPres(S, -1); if (rnd(S) < 0.4) { loseRice(S, 0.15); return `주군과 다른 ${nm}에 서는 바람에 영지 일부를 빼앗겼다.`; } return `${nm}에 섰다. 주군의 눈 밖에 날지 모른다.`;
}
const EXTRA_EV = {};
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
  if (monthOf(S.t) === 1) { const R = rulerAt(y); if (S.lastRuler !== R.n) { if (S.lastRuler) logMsg(S, 'hist', `${R.who} ${R.n} — ${R.d}`); S.lastRuler = R.n; } }
  // 전후 땅값 할인
}

/* ── 직무 사건 ── 관직에 있는 집안 사람에게 일어난다 */
const DUTY = {
  local: [
    {t: '흉년 구휼', x: '맡은 땅에 흉년이 들어 영민이 굶는다. 성의 곳간만으로는 모자란다.', ch: [['사재를 털어 보탠다(80석)', '명망·평정 상승', (S, c) => { S.est.rice -= 80; c.merit += 6; addPres(S, 3); return '영민이 은혜를 잊지 않겠다고 했다.'; }], ['연공을 늦춰 준다', '평정 조금 상승', (S, c) => { c.merit += 2; return ''; }], ['그대로 거둔다', '평정 유지, 민심 하락', (S, c) => { c.merit += 1; S.est.mood -= 3; return ''; }]]},
    {t: '다이칸의 비리', x: '아래 다이칸이 연공 장부를 고쳐 쌀을 빼돌린다는 고발이 들어왔다.', ch: [['엄히 다스린다', '내정으로 판단', (S, c) => { if (roll(S, c, 'jeong', 11)) { c.merit += 5; return '비리를 바로잡았다.'; } return '증거를 찾지 못했다.'; }], ['눈감아 주고 몫을 받는다(+60석)', '처벌 위험', (S, c) => { S.est.rice += 60; if (rnd(S) < 0.2) dismiss(S, c, '부정 연루'); return ''; }, (S, c) => c.tr.includes('cheong') && '청렴한 성품이라 할 수 없다']]},
    {t: '용수 다툼', x: '두 마을이 가뭄에 냇물을 두고 낫과 몽둥이를 들고 맞섰다. 재판을 청해 온다.', ch: [['공정하게 나눈다', '명망 +, 평정 +', (S, c) => { c.merit += 3; addPres(S, 2); return ''; }], ['뒷돈을 낸 마을 편을 든다(+80석)', '', (S, c) => { S.est.rice += 80; S.est.mood -= 2; return ''; }]]},
    {t: '덕정 잇키', x: '빚에 시달린 농민들이 덕정(빚 탕감)을 외치며 사카야·도소를 에워쌌다.', ch: [['덕정령을 내린다', '민심 +, 상인 원한', (S, c) => { c.merit += 2; S.est.mood += 4; return ''; }], ['무력으로 흩어 버린다', '무용으로 판단', (S, c) => { if (roll(S, c, 'mu', 11)) { c.merit += 4; return '잇키를 흩어 버렸다.'; } c.merit -= 3; return '진압에 애를 먹었다.'; }]]}
  ],
  border: [
    {t: '국경의 작은 싸움', x: '이웃 세력의 군사가 국경 마을을 불태우고 벼를 베어 갔다.', ch: [['나가 싸운다', '무용으로 판단. 공을 세우면 승진', (S, c) => { if (roll(S, c, 'mu', 13)) { c.merit += 10; addPres(S, 3); return '적을 쫓아내고 목을 베었다.'; } if (rnd(S) < 0.15) { kill(S, c, '국경 싸움에서 전사'); return '싸우다 전사했다.'; } c.merit -= 2; return '물리치지 못했다.'; }], ['성을 굳게 지킨다', '', (S, c) => { c.merit += 2; return ''; }]]},
    {t: '적의 매수', x: '이웃 다이묘의 사자가 몰래 찾아와 성을 넘기면 큰 영지를 주겠다고 한다.', ch: [['사자를 베고 주군께 알린다', '충성. 평정 +', (S, c) => { c.merit += 8; addPres(S, 2); return '주군이 칼 한 자루를 내렸다.'; }], ['돌려보낸다', '', (S, c) => ''], ['넘어간다', '배반. 지략으로 판단', (S, c) => { if (roll(S, c, 'mo', 14)) { S.est.rice += 200; dismiss(S, c, '이웃 세력으로 넘어감'); addPres(S, -5); return '쌀 200석을 받고 성문을 열었다. 이름에 먹칠을 했다.'; } dismiss(S, c, '내통 발각', 48); addPres(S, -8); return '내통이 발각되었다.'; }]]}
  ],
  navy: [
    {t: '해적 출몰', x: '바다에 해적선이 보인다. 상선이 털리고 있다.', ch: [['수군을 이끌고 나간다', '무용으로 판단', (S, c) => { if (roll(S, c, 'mu', 12)) { c.merit += 9; return '해적선을 불태웠다.'; } c.merit -= 2; return '놓쳤다.'; }], ['통행료를 받고 길을 내준다(+50석)', '', (S, c) => { S.est.rice += 50; return ''; }]]}
  ],
  censor: [
    {t: '중신의 비리', x: '권세 있는 중신이 연공을 빼돌린다는 증거를 잡았다. 주군께 아뢰겠는가?', ch: [['아뢴다', '교양·주군 세력으로 판단. 실패하면 밀려난다', (S, c) => { const ok = statOf(S, c, 'hak') + facPow(S, S.fam.fac) / 10 + ri(S, 0, 8) >= 16; if (ok) { c.merit += 10; addPres(S, 3); return '중신이 물러났다.'; } dismiss(S, c, '역공을 맞음', 0); return '도리어 밀려났다.'; }], ['덮어 둔다', '', (S, c) => { c.merit -= 1; return ''; }]]}
  ],
  scholar: [
    {t: '렌가회·다회', x: '주군이 손님을 맞아 렌가회와 다회를 연다. 자리를 꾸밀 차례다.', ch: [['정성껏 준비한다', '교양으로 판단', (S, c) => { if (roll(S, c, 'hak', 13)) { c.merit += 8; c.pres += 2; return '손님들이 자리의 멋을 칭찬했다.'; } return '무난했다.'; }], ['명물 다기를 빌려 온다(60석)', '평정 +', (S, c) => { S.est.rice -= 60; c.merit += 6; return ''; }]]}
  ],
  personnel: [
    {t: '가신 추천 청탁', x: '여러 집안에서 자리를 부탁해 온다. 주군 곁 요닌의 말은 힘이 세다.', ch: [['가까운 집안 사람을 심는다', '주군 세력 안 입지 +, 원한', (S, c) => { facAdj(S, S.fam.fac, 2); c.merit += 2; return ''; }], ['사례를 받는다(+120석)', '처벌 위험', (S, c) => { S.est.rice += 120; if (rnd(S) < 0.25) dismiss(S, c, '뇌물로 처벌', 18); return ''; }, (S, c) => c.tr.includes('cheong') && '청렴한 성품이라 할 수 없다'], ['공정하게 한다', '명망 +', (S, c) => { addPres(S, 2); c.merit += 3; return ''; }]]}
  ],
  finance: [
    {t: '군비 조달', x: '출진을 앞두고 군량과 철포·화약 값이 모자란다. 마련할 방안을 내라는 명이다.', ch: [['상인에게 빌리고 연공으로 갚는다', '내정으로 판단', (S, c) => { if (roll(S, c, 'jeong', 13)) { c.merit += 8; return '방안이 채택되었다.'; } return '채택되지 않았다.'; }], ['사재를 보탠다(100석)', '평정 +', (S, c) => { S.est.rice -= 100; c.merit += 7; return ''; }]]}
  ],
  court: [
    {t: '가중의 다툼', x: '중신들이 출진과 화친을 두고 맞선다. 가로로서 가중을 다잡아야 한다.', ch: [['양쪽을 아우른다', '처세로 판단', (S, c) => { if (roll(S, c, 'cheo', 14)) { c.merit += 8; addPres(S, 3); return '가중을 잘 다잡았다.'; } return '다툼이 이어졌다.'; }], ['내 뜻을 관철한다', '입지 +, 위험', (S, c) => { facAdj(S, S.fam.fac, 4); if (rnd(S) < 0.15) dismiss(S, c, '반대파의 참언', 0); return ''; }]]}
  ]
};
['admin', 'rites', 'justice', 'secretary', 'province', 'military', 'guard'].forEach(k => { DUTY[k] = k === 'province' ? DUTY.local : k === 'military' || k === 'guard' ? DUTY.border : k === 'justice' ? DUTY.local.slice(2) : k === 'secretary' || k === 'rites' ? DUTY.scholar.concat(DUTY.personnel) : DUTY.finance; });
function dutyEvent(S, c) {
  if (S.queue.some(q => q.k === 'duty')) return;
  const o = OFF[c.off]; const L = DUTY[o.duty]; if (!L) return;
  S.queue.push({k: 'duty', c: c.id, d: o.duty, i: Math.floor(rnd(S) * L.length)});
}

/* ── 집안 사건(무작위) ── */
const RAND = [
  {id: 'sansong', w: 1, t: '경계 다툼', x: '이웃 국인이 산의 나무와 꼴 베는 땅이 자기 것이라며 사람을 보냈다. 경계 다툼은 체면과 생계가 걸린 일이다.', ch: [['주군께 재판을 청한다', '내정·처세로 판단', S => { const c = H(S); if (roll(S, c, 'jeong', 11) || roll(S, c, 'cheo', 12)) { addPres(S, 2); return '이겼다. 상대가 물러났다.'; } addPres(S, -2); return '졌다.'; }], ['좋게 타협한다', '', S => { S.est.rice -= 20; return ''; }], ['힘으로 쫓아낸다', '무용으로 판단', S => { const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0]; if (c && roll(S, c, 'mu', 11)) { addPres(S, 1); return '상대를 쫓아냈다.'; } loseRice(S, 0.05); return '싸움 끝에 손해를 보았다.'; }]]},
  {id: 'domang', w: 1, t: '게닌 도망', x: '집안 게닌(하인) 몇이 달아났다. 이웃 영지로 넘어간 것 같다.', when: S => S.est.nobi > 5, ch: [['데려오라고 이웃에 청한다(30석)', '되찾지만 민심 하락', S => { S.est.rice -= 30; S.est.mood -= 4; return ''; }], ['놓아준다', '', S => { S.est.nobi -= ri(S, 2, 5); addPres(S, 1); return ''; }]]},
  {id: 'dojeok', w: 1, t: '노부시 떼', x: '싸움에서 흩어진 노부시(들무사) 떼가 마을 곳간을 노린다는 소문이 돈다.', ch: [['장정을 모아 지킨다', '무용으로 판단', S => { const c = adultMen(S).sort((a, b) => statOf(S, b, 'mu') - statOf(S, a, 'mu'))[0]; if (c && roll(S, c, 'mu', 10)) return '노부시를 쫓아냈다.'; const v = loseRice(S, 0.12); return `곳간을 털렸다(${fmtRice(S, v)}).`; }], ['곡식을 조금 내주고 달랜다', '', S => { loseRice(S, 0.04); return ''; }]]},
  {id: 'myeongsa', w: 1, t: '떠돌이 렌가시의 방문', x: '여러 지방을 떠도는 이름난 렌가시(連歌師)가 하룻밤 묵기를 청한다. 교토의 소식과 다른 다이묘의 형편을 잘 안다.', ch: [['극진히 대접한다(30석)', '명망 +, 자녀 교양 +', S => { S.est.rice -= 30; addPres(S, 2); famChars(S).forEach(c => { if (ageOf(S, c) < 16 && c.edu) c.edu.xp = (c.edu.xp || 0) + 10; }); return ''; }], ['정중히 사양한다', '', () => '']]},
  {id: 'munjip', w: 0.6, t: '가훈·군기 편찬', x: '집안 어른의 무공과 가르침을 모아 가훈과 군기(軍記)로 엮자는 의견이 나왔다.', when: S => famChars(S).some(c => statOf(S, c, 'hak') >= 13), ch: [['엮는다(80석)', '명망 +4', S => { S.est.rice -= 80; addPres(S, 4); return ''; }], ['다음에', '', () => '']]},
  {id: 'bit', w: 1, t: '일가의 빚', x: '먼 일가가 사카야에서 빌린 빚에 몰려 도움을 청한다.', ch: [['갚아 준다(60석)', '일가 결속, 명망 +', S => { S.est.rice -= 60; addPres(S, 2); return ''; }], ['거절한다', '', S => { addPres(S, -1); return ''; }]]},
  {id: 'pungsu', w: 0.6, t: '절에 땅 기진', x: '보리사 주지가 집안의 무운을 빌어 주겠다며 논 몇 단을 기진(寄進)해 달라고 한다.', ch: [['기진한다(논 10단)', '명망 +3', S => { const r = Object.keys(S.est.land).sort((a, b) => S.est.land[b] - S.est.land[a])[0]; if (r) { S.est.land[r] -= Math.min(10, S.est.land[r] - 1); } addPres(S, 3); return ''; }], ['시주만 한다(20석)', '', S => { S.est.rice -= 20; addPres(S, 1); return ''; }]]},
  {id: 'hwajae', w: 0.6, t: '곳간 화재', x: '밤사이 곳간에 불이 났다.', ch: [['수습한다', '', S => { const v = loseRice(S, 0.12); return `${fmtRice(S, v)}이 탔다.`; }]]},
  {id: 'gamyeon', w: 1, t: '연공 감면 청원', x: '농민들이 마을 요리아이에서 뜻을 모아 올해 연공을 깎아 달라고 청한다. 들어주지 않으면 마을을 버리고 달아나겠다(逃散)고 한다.', ch: [['받아들인다', '올해 수입 감소, 민심 상승', S => { loseRice(S, 0.05); S.est.mood += 8; return ''; }], ['거절한다', '민심 하락', S => { S.est.mood -= 6; return ''; }]]},
  {id: 'hyangyak', w: 0.5, t: '마을 규약(惣掟)', x: '마을 사람들이 모여 공동 산림과 물을 쓰는 규약을 정하자고 한다. 앞장서면 마을에서 이름이 선다.', ch: [['앞장선다(40석)', '명망 +3, 민심 +5', S => { S.est.rice -= 40; addPres(S, 3); S.est.mood += 5; return ''; }], ['참여만 한다', '', S => { addPres(S, 1); return ''; }]]},
  {id: 'seuseung', w: 0.7, t: '명사 초빙', x: '이름난 병법가·학승을 집안 자제의 스승으로 모실 기회가 생겼다.', when: S => famChars(S).some(c => ageOf(S, c) >= 5 && ageOf(S, c) < 16 && c.edu), ch: [['모신다(해마다 40석)', '자녀 교육 최고 등급', S => { famChars(S).forEach(c => { if (ageOf(S, c) >= 5 && ageOf(S, c) < 16 && c.edu) c.edu.t = 3; }); return '명사 문하에서 배운다.'; }], ['형편이 안 된다', '', () => '']]},
  {id: 'honsa', w: 0.8, t: '혼담', x: '이름난 무가에서 혼담이 들어왔다. 혼인은 곧 동맹이다.', when: S => famChars(S).some(c => !c.sp && ageOf(S, c) >= 15 && ageOf(S, c) <= 25), ch: [['받아들인다', '가문 결속', S => { const c = famChars(S).find(c => !c.sp && ageOf(S, c) >= 15 && ageOf(S, c) <= 25); if (!c) return '그새 혼처가 정해져 혼담이 흐지부지되었다.'; const m = matchList(S, c).filter(x => x.p > 0.4)[0] || matchList(S, c).slice(-1)[0]; const r = marry(S, c, m.id, true); return r || ''; }], ['거절한다', '', () => '']]},
  {id: 'yeokbyeong', w: 0.5, t: '역병', x: '마을에 돌림병(포창·이질)이 돈다.', ch: [['다른 곳으로 피한다(30석)', '', S => { S.est.rice -= 30; return ''; }], ['집에 머문다', '병을 얻을 수 있다', S => { famChars(S).forEach(c => { if (rnd(S) < 0.15) c.tr.push('byeong'); }); return ''; }]]},
  {id: 'ronin', w: 0.6, t: '낭인의 의탁', x: '주가를 잃은 낭인 무사가 찾아와 거두어 달라고 한다. 솜씨는 좋아 보인다.', ch: [['거둔다(40석)', '집안 무력 +(게닌 +3)', S => { S.est.rice -= 40; S.est.nobi += 3; return '낭인을 가신으로 거두었다.'; }], ['돌려보낸다', '', () => '']]},
  {id: 'meibutsu', w: 0.4, t: '명물 다기', x: '사카이 상인이 이름난 찻잔(명물)을 팔겠다고 한다. 다도가 무가의 교양이 된 세상이라 명물 하나가 성 하나 값이라는 말도 있다.', when: S => yearF(S) >= 1560, ch: [['산다(200석)', '명망 +5', S => { S.est.rice -= 200; addPres(S, 5); S.flags.meibutsu = (S.flags.meibutsu || 0) + 1; return '명물 찻잔을 손에 넣었다.'; }, S => S.est.rice < 200 && '곳간이 모자란다'], ['사양한다', '', () => '']]}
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
  const KN = {so: '학문 수학(아시카가 학교·고잔)', mun: '문관 등용', mu: '무사 등용'};
  const pick2 = c => { const o = best(c); if (!o.length) return null; const mun = o.find(x => x[0] === 'mun'), so = o.find(x => x[0] === 'so'), mu = o.find(x => x[0] === 'mu'); if (mu && mu[1] > Math.max(mun ? mun[1] : 0, so ? so[1] * 0.6 : 0) + 0.05) return mu; if (mun && (!so || mun[1] >= 0.08)) return mun; return so || mun || mu; };
  const lines = cand.map(c => { const p = pick2(c); return `${fullName(S, c)}(${ageOf(S, c)}세) — ${KN[p[0]]} 가능성 ${Math.round(p[1] * 100)}%`; });
  const text = `${dateStr(S.t)} ${FACTIONS[S.fam.fac] ? FACTIONS[S.fam.fac].n : '주군'} 쪽에서 ${q.n}이 있다. 전국 일본에는 과거가 없다. 젊은이는 절이나 아시카가 학교에서 배우고(수학), 장성한 이는 주군 앞에서 문(서기·계산·법도)이나 무(궁마·창술)의 재주를 보여 가신으로 등용된다. 등용되면 관위에 준하는 격을 얻는다(게임 근사).` + (lines.length ? '\n\n나설 수 있는 사람:\n' + lines.join('\n') : '\n\n나설 사람이 없다.');
  const go = (filter) => () => {
    const res = [];
    cand.forEach(c => { const p = pick2(c); if (!p || !filter(c, p)) return; S.est.rice -= 10; const r = sitExam(S, c, p[0]); res.push(r.ok ? `${fullName(S, c)}: ${r.g}${r.rank ? ` — ${rankName(r.rank)}격` : ''}` : `${fullName(S, c)}: ${KN[p[0]]} 실패`); if (r.ok) logMsg(S, 'off', `${jo(fullName(S, c), '이', '가')} ${q.n}에서 ${r.g}을 받다.`); });
    return res.join('\n') || '아무도 나서지 않았다.';
  };
  return {title: q.n, text, hist: false, choices: lines.length ? [{t: '모두 내보낸다', d: `한 사람에 예물 10석`, fn: go(() => true)}, {t: '가능성 20% 넘는 사람만', d: '', fn: go((c, p) => p[1] >= 0.2)}, {t: '이번에는 보내지 않는다', d: '', fn: () => ''}] : [{t: '알겠다', fn: () => ''}]};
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
  if (q.k === 'exam') return examView(S, q);
  if (q.k === 'lord') {
    const A = FACTIONS[q.from], B = FACTIONS[q.to]; if (!A || !B || S.fam.fac !== q.from) return null;
    return {title: '주군을 고르다', text: `${regionName(S.fam.seat)} 일대가 ${B.n}의 손에 들어갔다. 옛 주군 ${A.n}은 아직 건재하다. 땅을 지키려면 새 주인에게 귀순해야 하고, 의리를 지키려면 옛 주군을 따라야 한다.`, choices: [
      {t: `${B.n}에 귀순한다`, d: '영지를 지킨다. 집안 사람 일부가 직책을 잃는다', fn: () => { S.fam.fac = q.to; S.fam.lordAsk = null; famOff(S).forEach(c => { if (rnd(S) < 0.5) dismiss(S, c, '주군이 바뀜'); }); logMsg(S, 'fac', `${jo(S.fam.n, '이', '가')} ${B.n}에 귀순하다.`); return `${B.n}에 귀순했다.`; }},
      {t: `${A.n}을 따른다`, d: '의리. 명망 +3, 본거지 영지의 수입 일부를 잃는다', fn: () => { addPres(S, 3); loseRice(S, 0.15); logMsg(S, 'fac', `${jo(S.fam.n, '이', '가')} 옛 주군 ${A.n}을 따르다.`); return '옛 주군을 따르기로 했다. 본거지는 적의 손에 있어 연공이 제대로 들어오지 않는다.'; }}]};
  }
  if (q.k === 'riot') return {title: '쓰치잇키', text: `농민들이 무거운 연공(${Math.round(S.est.rate * 100)}%)과 수탈에 항의해 들고일어났다.`, choices: [
    {t: '연공을 낮춘다', d: '연공 −10%p, 민심 +15', fn: () => { S.est.rate = Math.max(0.3, S.est.rate - 0.1); S.est.mood += 15; return ''; }},
    {t: '주군에게 진압을 청한다', d: '처세로 판단', fn: () => { if (roll(S, H(S), 'cheo', 11)) { S.est.mood -= 5; return '진압되었다.'; } loseRice(S, 0.15); S.est.mood -= 5; addPres(S, -2); return '곳간이 털렸다.'; }}]};
  if (q.k === 'succ') {
    const n = S.chars[q.nw], o = S.chars[q.old];
    return {title: '가주의 대가 바뀌다', text: `${o ? jo(fullName(S, o), '이', '가') + ' 세상을 떠났다. ' : ''}${S.fam.n}의 새 가주: ${fullName(S, n)}(${ageOf(S, n)}세). 능력치 — ${STATS.map(s => s.n + ' ' + statOf(S, n, s.k)).join(' · ')}.`, choices: [{t: '가문을 잇는다', fn: () => ''}]};
  }
  if (q.k === 'end') return {title: '겐나 엔부 — 전국의 끝', text: `1615년, 전국의 세상이 끝났다. ${jo(S.fam.n, '은', '는')} ${ANCESTRY(S)}대에 걸쳐 난세를 건넜다. 남은 재산 ${fmtWealth(S, wealth(S))}(땅 ${totalLand(S)}단), 가문 명망 ${Math.round(S.fam.pres)}, 섬기는 세력 ${FACTIONS[S.fam.fac] ? FACTIONS[S.fam.fac].n : '없음'}. 이제 에도 막부 아래 태평의 시대가 온다.`, hist: true, year: 1615, choices: [{t: '가문 연대기를 마무리한다', d: '결과를 본다', fn: () => { S.over.end = 1; return ''; }}, {t: '조금 더 지켜본다', d: '1616년까지 이어서 진행한다(사건은 더 없다)', fn: () => ''}]};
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

