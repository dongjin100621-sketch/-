/* 학교: 부 활동 진로, 자리 뽑기, 신발장·매점 뽑기, 체육제·문화제, 수학여행, 두 번째 단추, 대학.
   규칙 숫자는 RULE, 글은 그 아래에 모았다. 숫자는 전부 [가정]. sim.js가 도우미 함수를 넘겨 준다. */
'use strict';
const SCHOOLING = (() => {
  const RULE = {
    grow: { base: 0.85, extra: 1.05, ref: 34 },            // 한 달에 느는 부 활동 실력. extra = 따로 연습한 칸(제곱근)
    ladder: [38, 57, 80, 90, 99],                          // 여름 대회 점수의 경계: 1회전 | 지역 | 현 | 전국 | 전국 상위 | 우승
    luck: 7, rookie: -14, captain: 4, cond: 6,             // 대회의 운, 1학년, 부장, 컨디션
    fest: { luck: 10, mvp: 15, ok: 0, bad: -13 },          // 체육제·문화제: 능력치 평균 + 운 - 기준
    shoe: 0.11, pan: 0.13, janken: 0.10, rest: 4,          // 한 달에 뽑기 칸이 나올 확률, 다시 나올 때까지의 달 수
    tripPts: 4, seats: { window: 2, front: 2, back: 1.5, middle: 2, beside: 2.2, rival: 1 },
    injury: 0.035, button: { mid: 40, propose: 9 }, reunion: [23, 31], vote: 84,
    scholar: { study: 66, need: 50 }, med: 72
  };
  /* need = 대회와 실력에 쓰는 능력치, sum = 여름 대회의 이름과 단계별 글 */
  const S0 = (a, b, c, d, e, f) => [a, b, c, d, e, f];
  const CLUB = {
    baseball: { sport: 1, need: { power: 2, reflex: 2, trust: 1 }, place: '야구장', cup: ['전국 중학교 야구 대회', '여름 고교 야구 지방 대회'], big: '갑자원',
      res: S0('1회전에서 콜드 게임으로 졌다. 흙 묻은 유니폼으로 도시락을 먹었다.', '3회전까지 갔다. 마지막 타자가 친 공이 담장 앞에서 잡혔다.', '결승까지 갔다. 버스에서 아무도 말하지 않다가 한 명이 훌쩍였다.', '{big}에 나갔다. 사이렌이 울릴 때 무릎이 떨렸다. 첫 경기에서 졌고, 흙을 조금 담아 왔다.', '{big} 8강. 텔레비전으로 본 동네 사람들이 역에 나와 있었다.', '{big}에서 우승했다. 투수 쪽으로 모두 뛰어갔다. 그 뒤 일 분은 기억나지 않는다.') },
    soccer: { sport: 1, need: { reflex: 3, power: 2 }, place: '축구장', cup: ['전국 중학교 축구 대회', '고교 종합 체육 대회 축구'], big: '전국 대회',
      res: S0('0 대 5로 졌다. 상대 팀 골키퍼가 하품을 했다.', '승부차기에서 졌다. 못 넣은 사람을 아무도 보지 않으려고 애썼다.', '현 결승에서 한 점 차로 졌다. 추가 시간 삼 분이 짧았다.', '{big}에 나갔다. 잔디가 진짜였다.', '{big} 4강. 관중석에 모르는 학교의 응원이 섞여 있었다.', '{big}에서 우승했다. 트로피는 생각보다 가벼웠다.') },
    track: { sport: 1, need: { reflex: 2, power: 3, focus: 1 }, place: '육상 경기장', cup: ['중학 육상 지역 대회', '고교 종합 체육 대회 육상'], big: '전국 대회',
      res: S0('예선에서 꼴찌로 들어왔다. 박수는 가장 오래 받았다.', '결승 선을 넷째로 넘었다. 세 명까지만 다음이 있었다.', '현 대회에서 자기 기록을 깼다. 그래도 삼 등이었다.', '{big}에 나갔다. 출발선에서 심장 소리만 들렸다.', '{big} 결승에 섰다. 여덟 명 중 여섯째였다.', '{big}에서 일 등으로 들어왔다. 결승 선 너머가 조용했다.') },
    kendo: { sport: 1, need: { focus: 3, reflex: 2, habit: 1 }, place: '무도관의 마룻바닥', cup: ['중학 검도 지역 대회', '고교 종합 체육 대회 검도'], big: '전국 대회',
      res: S0('삼 초 만에 머리를 맞았다. 인사는 제대로 했다.', '단체전에서 비겼다. 대장전 판정에서 깃발 두 개가 저쪽으로 올라갔다.', '현 결승까지 갔다. 상대가 먼저 고개를 숙였다.', '{big}에 나갔다. 마룻바닥이 차가웠다.', '{big} 8강. 스승이 처음으로 "좋았다"고 했다.', '{big}에서 우승했다. 기뻐하면 안 되는 규칙이라 호면을 벗고 나서 울었다.') },
    brass: { need: { express: 3, focus: 2, trust: 1 }, place: '연주회장의 무대', cup: ['취주악 콩쿠르 지역 대회', '취주악 콩쿠르 현 대회'], big: '전국 대회',
      res: S0('동상을 받았다. 참가한 학교 모두가 받는 상이었다.', '은상을 받았다. 두 마디가 어긋난 것을 모두 알고 있었다.', '금상이지만 다음 대회에는 못 갔다. 그런 금상이 있다.', '{big}에 나갔다. 무대 조명이 더웠다.', '{big} 은상. 마지막 음이 끝나고 일 초 동안 아무도 박수를 치지 않았다. 좋은 일 초였다.', '{big} 금상. 이름이 불리자 튜바를 부는 아이가 가장 먼저 울었다.') },
    drama: { need: { express: 3, talk: 2, empathy: 1 }, place: '막이 내린 무대', cup: ['중학 연극 발표회', '고교 연극 대회'], big: '전국 대회',
      res: S0('대사를 하나 건너뛰었다. 상대가 두 줄을 한꺼번에 말해 주었다.', '지역 대회에서 장려상을 받았다. 심사평은 "성실하다"였다.', '현 대회까지 갔다. 객석 앞줄의 아주머니가 울고 있었다.', '{big}에 나갔다. 막이 오르기 전 어둠이 가장 좋았다.', '{big}에서 우수상. 모르는 사람이 이름을 불러 주었다.', '{big}에서 최우수상을 받았다. 커튼콜에서 어디를 봐야 할지 몰랐다.') },
    art: { need: { create: 3, focus: 1, express: 2 }, place: '전시장의 하얀 벽', cup: ['중학 미술전', '고교 미술 공모전'], big: '전국 공모전',
      res: S0('공모전에서 떨어졌다. 그림은 미술실 뒤에 세워 두었다.', '지역 전시에 걸렸다. 화장실 옆 벽이었다.', '현에서 입상했다. 신문에 이름이 한 글자 틀리게 실렸다.', '{big}에 뽑혔다. 그림 앞에 처음 보는 사람이 삼 분 서 있었다.', '{big}에서 우수상. 심사위원이 "이 파랑은 어디서 봤어요?"라고 물었다.', '{big} 대상. 그림이 돌아오지 않고 미술관에 남았다.') },
    science: { need: { focus: 2, create: 2, culture: 2 }, place: '대회장의 로봇 경기대', cup: ['중학 로봇 대회', '고교 로봇·과학 대회'], big: '전국 대회',
      res: S0('로봇이 출발하지 않았다. 건전지가 반대로 들어 있었다.', '로봇이 반환점까지 갔다. 돌아오지는 않았다.', '현 대회 준우승. 납땜한 자리 하나가 떨어졌다.', '{big}에 나갔다. 다른 학교 로봇을 구경하느라 점심을 걸렀다.', '{big}에서 기술상. 설계 노트를 심사위원이 사진으로 찍어 갔다.', '{big}에서 우승했다. 로봇이 멈춘 뒤에도 손이 조종간을 놓지 못했다.') },
    council: { need: { trust: 2, talk: 2, network: 2 }, place: '학생회실의 긴 책상' }
  };
  const TIER = ['1회전', '지역 대회', '현 대회', '전국 대회', '전국 상위', '전국 우승'];
  const BREAD = { yakisoba: ['야키소바빵', 1], melon: ['메론빵', 3], curry: ['카레빵', 3], korokke: ['고로케빵', 3], egg: ['달걀샌드위치', 4], anpan: ['팥빵', 5], koppe: ['코페빵', 6] };
  const PLACE = {
    kyoto: { name: '교토와 나라', img: '교토역 앞에 줄 선 교복들', souv: ['목도 두 자루', '단풍 모양 책갈피', '사슴 열쇠고리'],
      spots: [['temple', '기요미즈데라', 2, '난간에서 도시를 내려다본다', '난간에 기대어 도시를 보았다. 누군가 "뛰어내리면 소원이 이루어진대"라고 했고 선생님이 달려왔다.'], ['gate', '붉은 문이 이어진 길', 1, '끝까지 걸으면 두 시간', '붉은 문을 삼백 개까지 세고 그만두었다. 돌아보니 뒤에 아무도 없었다.'], ['deer', '나라의 사슴', 1, '과자를 들면 위험하다', '사슴에게 과자를 다 빼앗기고 안내 책자까지 먹혔다.']] },
    tokyo: { name: '도쿄', img: '도쿄역 앞 광장에 앉은 교복들', souv: ['전망대 모형', '바나나 모양 과자 상자', '이름 새긴 열쇠고리'],
      spots: [['tower', '하늘 높은 전망대', 2, '맑으면 후지산이 보인다', '구름 때문에 아무것도 보이지 않았다. 모두 하얀 창 앞에서 사진을 찍었다.'], ['parade', '놀이공원', 2, '줄이 두 시간', '두 시간 줄을 서서 삼 분을 탔다. 줄에서 한 이야기가 더 길고 더 재미있었다.'], ['asakusa', '아사쿠사의 제비뽑기', 1, '흉이 잘 나온다', '제비를 뽑았다. 흉이었다. 묶어 두고 왔는데 친구 것도 흉이었다.']] },
    okinawa: { name: '오키나와', img: '바다가 보이는 비행기 창', souv: ['별 모래가 든 병', '시사 한 쌍', '파란 유리컵'],
      spots: [['sea', '바다', 2, '교복 바지를 걷는다', '발만 담그기로 했는데 십 분 뒤에는 모두 젖어 있었다. 교복은 이틀 동안 소금 냄새가 났다.'], ['cave', '전쟁 때의 동굴', 1, '안내하는 할머니가 있다', '동굴 안에서 불을 껐다. 안내하는 할머니가 "그때 저는 열여섯이었어요"라고 말했다. 돌아오는 버스가 조용했다.'], ['market', '시장', 1, '돼지 얼굴이 걸려 있다', '시장에서 이름 모르는 과일을 샀다. 반은 맛있었고 반은 벌칙이 되었다.']] },
    hokkaido: { name: '홋카이도', img: '눈밭 위에 찍힌 발자국들', souv: ['나무로 깎은 곰', '하얀 초콜릿 과자', '유리 오르골'],
      spots: [['ski', '스키장', 2, '반은 처음 탄다', '스키를 처음 탔다. 내려온 거리보다 굴러온 거리가 길었다.'], ['canal', '운하의 가스등', 1, '해가 네 시에 진다', '운하에 가스등이 켜졌다. 입김 때문에 사진이 전부 흐렸다. 그게 나았다.'], ['ranch', '목장', 1, '소가 생각보다 크다', '갓 짠 우유를 마셨다. 모두 콧수염이 생겼다.']] }
  };
  const MAJOR = {
    lit: ['문학부', '읽고 쓰는 사 년. 취직 때 "무엇을 할 수 있느냐"는 질문을 자주 받는다.', { culture: 6, express: 5, empathy: 2 }], econ: ['경제학부', '가장 큰 강의실. 돈이 움직이는 길을 배운다.', { money: 6, culture: 3, network: 3 }],
    law: ['법학부', '두꺼운 책과 판례. 변호사 시험이나 공무원의 길.', { culture: 5, focus: 4, talk: 3 }], sci: ['이공학부', '실험과 과제로 밤이 짧다. 연구원과 개발자의 길.', { focus: 6, create: 3, skill: 0 }],
    edu: ['교육학부', '교생 실습이 있다. 교사가 되는 길.', { care: 4, talk: 4, trust: 3 }], arts: ['예술학부', '작품으로만 말한다. 디자이너와 작가의 길.', { create: 7, express: 5 }],
    med: ['의학부', '육 년. 외울 것이 끝나지 않는다. 의사가 된다.', { focus: 6, care: 4, culture: 3 }]
  };
  const CIRCLE = { tennis: ['테니스 서클', '공보다 회식이 많다.', { talk: 4, network: 4 }], band: ['밴드', '지하 연습실. 대학 축제에 선다.', { express: 6, create: 3 }], help: ['봉사 동아리', '토요일 아침마다 아이들을 만난다.', { empathy: 5, care: 4 }], walk: ['도보 여행부', '배낭 하나로 걷는다.', { power: 4, culture: 4 }], none: ['들지 않는다', '강의실과 방 사이를 오간다.', { money: 1 }] };
  const WORK = { konbini: ['편의점', '집 앞. 손님이 끊이지 않는다.', 1, { talk: 2, habit: 1 }, '편의점에서 일하기 시작했다. "어서 오세요"가 꿈에서도 나왔다.'], family: ['패밀리레스토랑', '접시 네 개를 한 팔에 얹는다.', 1.08, { trust: 2, power: 1 }, '패밀리레스토랑에서 일하기 시작했다. 접시 네 개를 한 팔에 얹는 법을 배웠다.'], paper: ['신문 배달', '새벽 네 시. 시급이 높고 잠이 모자란다.', 1.3, { habit: 3, power: 2 }, '신문을 돌리기 시작했다. 새벽 네 시의 동네에는 고양이와 {n|이} 있었다.'], book: ['헌책방', '손님이 없어서 책을 읽어도 된다. 시급은 낮다.', 0.85, { culture: 4, focus: 1 }, '헌책방에서 일하기 시작했다. 주인은 하루에 두 마디쯤 했다.'] };

  function make(h) {
    const { R, T, clamp, chance, pick, int, gauss, weighted, josa, fill, name, add, living, byC, partnerOf, crushes, age, ageOf, april, abil, edge, raise, logistic, ask, pair, kin, label, raiseCash, KN } = h;
    const st = S => S.sc || (S.sc = { fame: 20, bread: {}, souv: [], medal: [], black: [], did: {}, path: [], seat: null, cl: null });
    const teen = S => S.school && /middle|high/.test(S.school.t), kid = S => S.school && /primary|middle|high/.test(S.school.t);
    const month = S => (S.birthMonth - 1 + S.age) % 12 + 1, grade = S => kid(S) ? Math.floor((S.age - april(S, 6)) / 12) + 1 : 0;
    const season = S => { const m = month(S); return m >= 3 && m <= 5 ? 'spring' : m <= 8 && m >= 6 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; };
    const mean = (S, w) => { let k = 0, t = 0; for (const id in w) { k += w[id] * abil(S, id); t += w[id]; } return k / t; };
    const once = (S, k) => { const d = st(S).did; return !d[k] && (d[k] = 1); };
    const fame = (S, x) => { const c = st(S); c.fame = clamp(c.fame + x, 0, 100); };
    const cond = S => st(S).good > S.age ? RULE.cond : 0;
    const clubOf = S => { const c = st(S); if (S.club && CLUB[S.club] && (!c.cl || c.cl.id !== S.club)) c.cl = { id: S.club, pt: clamp((age(S) - 12) * 7, 0, 40), best: -1 }; return c.cl; };
    const active = S => !!(teen(S) && S.club && CLUB[S.club] && !clubOf(S).done), extra = S => active(S) && !(st(S).hurt > S.age);
    const pal = (S, x) => { const f = byC(living(S, 'friend'))[0]; if (f) f.c = clamp(f.c + x, 0, 100); return f; };
    const dear = (S, x) => { const q = partnerOf(S) || byC(crushes(S))[0]; if (q) q.c = clamp(q.c + x, 0, 100); return q; };
    const mate = (S, tag, c, same) => { const g = chance(S, 0.6) ? S.gender : S.gender === 'm' ? 'f' : 'm'; return add(S, { role: 'friend', tag, name: name(S, g), g, b: same === undefined ? int(S, -5, 5) : -same, c, met: S.age }); };

    /* ── 부 활동 ── */
    function practice(S, n) {
      const c = clubOf(S); if (!c || !active(S)) return; const C = CLUB[c.id], w = mean(S, C.need), g = RULE.grow;
      if (!(st(S).hurt > S.age)) { c.pt = clamp(c.pt + (g.base + g.extra * Math.sqrt(n.club || 0)) * clamp(w / g.ref, 0.5, 1.6) * KN.grow(S, 'club', c.id) * (1 - c.pt / 108), 0, 100); const G = R.ability.club[c.id]; if (n.club) for (const id in G) raise(S, id, G[id] * Math.sqrt(n.club) / 14); }
    }
    const skillWord = p => p < 18 ? '초보' : p < 34 ? '부원' : p < 50 ? '후보 선수' : p < 66 ? '주전' : p < 82 ? '에이스' : '이름난 선수', skillOf = c => CLUB[c.id].sport ? skillWord(c.pt) : c.pt < 18 ? '초보' : c.pt < 34 ? '부원' : c.pt < 50 ? '믿을 만하다' : c.pt < 66 ? '중심' : c.pt < 82 ? '에이스' : '이름이 알려졌다';
    function contest(S, bold) { // 여름 대회. bold = 마지막 순간을 직접 맡았다
      const c = clubOf(S), C = CLUB[c.id], g = grade(S), hi = g > 9, sc = c.pt * 0.78 + mean(S, C.need) * 0.3 + (c.cap ? RULE.captain : 0) + KN.match(S, c.id) + cond(S) + gauss(S) * RULE.luck * (bold ? 1.7 : 1) + (bold === false ? 1.5 : 0) + (g === 7 || g === 10 ? RULE.rookie : 0);
      let k = RULE.ladder.findIndex(x => sc < x); if (k < 0) k = 5; const cup = C.cup[hi ? 1 : 0], big = hi ? C.big : '전국 대회';
      c.best = Math.max(c.best, k); if (k > (st(S).top === undefined ? -1 : st(S).top)) st(S).top = k;
      if (k >= 2) st(S).medal.push([`${T.clubs[c.id][0]} ${TIER[k]}`, Math.floor(age(S))]);
      S.mind += [-3, -1, 2, 6, 9, 14][k]; fame(S, [0, 1, 4, 10, 16, 26][k]); pal(S, 4);
      return { k, img: `${C.place}. ${cup}`, text: `${cup}. ` + C.res[k].replace('{big}', big) };
    }
    function retire(S, B) { const c = clubOf(S); c.done = true; B.push(['반납한 부실 열쇠', `${T.clubs[c.id][0]}에서 은퇴했다. 다음 날 방과 후, 발이 부실 쪽으로 먼저 갔다. 이제 저녁까지 시간이 있다.`, 0]); }

    /* ── 성적표 ── */
    const LEVEL = { shingaku: 60, inner: 53, normal: 45, technical: 37, fallback: 40 };
    function marks(S, B) {
      const c = st(S), base = S.school.t === 'middle' ? (S.elite ? 52 : 45) : LEVEL[S.school.id] || 45, all = S.school.t === 'middle' ? 148 : 240;
      const p = 1 - logistic((S.study + cond(S) * 0.4 + gauss(S) * 2.5 - base) / 7), rk = clamp(Math.round(p * all), 1, all), was = c.of === all ? c.rank : null; c.rank = rk; c.of = all;
      const d = was ? was - rk : 0, top = rk <= 10; S.mind += top ? 3 : rk > all * 0.85 ? -3 : d > 25 ? 2 : d < -25 ? -3 : 0; if (rk <= 10) fame(S, 5);
      let r = living(S, 'friend').find(f => f.tag === '라이벌'); let tail = '';
      if (!r && rk < all * 0.4 && once(S, 'rival' + S.school.t)) { r = mate(S, '라이벌', 30); tail = ` 바로 앞 등수에 ${r.name}의 이름이 있었다.`; }
      else if (r) tail = chance(S, 0.5 + (S.study - base) / 60) ? ` ${josa(r.name, '을')} 처음으로 앞섰다.`.replace('처음으로 ', once(S, 'beat') ? '처음으로 ' : '') : ` ${josa(r.name, '은')} 이번에도 앞에 있었다.`;
      const word = rk === 1 ? '일 등이었다. 이름이 맨 위에 있는 종이를 두 번 접어 넣었다.' : top ? '열 손가락 안에 들었다. 모르는 선생님이 이름을 알고 있었다.' : d > 25 ? '눈에 띄게 올랐다.' : d < -25 ? '많이 떨어졌다. 성적표를 가방 맨 아래에 넣었다.' : rk > all * 0.85 ? '뒤에서 세는 편이 빨랐다.' : '지난번과 비슷한 자리였다.';
      B.push(['복도 벽에 붙은 등수표', `기말고사 성적표가 나왔다. ${all}명 중 ${rk}등. ` + word.replace('지난번과 비슷한 자리였다.', was ? '지난번과 비슷한 자리였다.' : '이 학교에서의 첫 자리였다.') + tail, rk <= 3 ? 1 : 0]);
    }

    /* ── 한 달마다 ── */
    function step(S, n, B) {
      const c = st(S), m = month(S), g = grade(S), k = g + '.' + m;
      if (kid(S)) {
        if (active(S)) practice(S, n);
        const s = c.seat; if (s && s.until > S.age) {
          const q = s.pid && S.people.find(p => p.id === s.pid && p.alive);
          if (s.kind === 'window') { raise(S, 'create', 0.5); S.mind += 0.4; S.study -= 0.1; } if (s.kind === 'front') { S.study += 0.45; S.mind -= 0.25; } if (s.kind === 'back') { S.mind += 0.3; raise(S, 'talk', 0.2); }
          if (s.kind === 'middle') raise(S, 'trust', 0.25); if (s.kind === 'beside' && q) { q.c = Math.min(100, q.c + (q.role === 'crush' ? 2.2 : 1.6)); } if (s.kind === 'rival' && q) { S.study += 0.4; q.c = Math.min(100, q.c + 1); }
        }
        if (g >= 7 && active(S) && CLUB[S.club].sport && !(c.hurt > S.age) && !S.queue.length && (n.club >= 2 || S.health < 45) && chance(S, RULE.injury * (n.club || 1))) ask(S, 'injury');
      }
      if (n.arbeit && !c.work && (teen(S) || S.school)) { ask(S, 'work'); }
      if (n.arbeit && c.work && WORK[c.work]) { const w = WORK[c.work]; S.money += R.hourly * R.slotHours * n.arbeit * (w[2] - 1) / 12 * (S.indep ? 0.95 : 0.8); for (const id in w[3]) raise(S, id, w[3][id] * Math.sqrt(n.arbeit) / 12);
        if (teen(S) && /shingaku|inner/.test(S.school.id || '') && !c.did.caught && chance(S, 0.03)) { c.did.caught = 1; S.mind -= 5; fame(S, 3); B.push(['교무실 앞에 선 앞치마', '아르바이트가 금지된 학교였다. 계산대에 담임이 물을 사러 왔다. 물값을 받고, 다음 날 교무실에 불려 갔다. "가게에서는 인사를 잘하더라"고 했다.', 1]); } }
      if (g >= 1 && once(S, k)) term(S, g, m, B);
      if (S.school && S.school.t === 'univ') college(S, m, B);
      if (teen(S) && !S.queue.length && B.length < 3 && S.age - (c.gacha || -9) >= RULE.rest) {
        const x = [['shoe', RULE.shoe]]; if (S.school.t === 'high') x.push(['pan', RULE.pan]); else x.push(['janken', RULE.janken]);
        for (const [id, p] of x) if (chance(S, p)) { c.gacha = S.age; ask(S, id); break; }
      }
      grown(S, B);
    }
    function term(S, g, m, B) { // 4월에서 3월까지, 한 해의 칸
      const c = st(S);
      if (g < 7) { if (m === 4 && (g === 3 || g === 5)) ask(S, 'seat'); if (m === 10 && (g === 4 || g === 6)) ask(S, 'sports'); if (m === 12 && g === 5) ask(S, 'janken');
        if (m === 5 && g === 6) { S.mind += 4; pal(S, 6); B.push(['버스 창에 붙은 얼굴들', '소학교 수학여행을 갔다. 하룻밤이었다. 베개 싸움에서 전등을 깨뜨렸고, 아무도 이름을 말하지 않았다.', 1]); }
        if (m === 3 && g === 6) { S.mind += 1; B.push(['졸업 앨범의 "장래 희망" 칸', `소학교를 졸업했다. 앨범의 장래 희망 칸에 ${pick(S, ['"우주 비행사, 안 되면 빵집"', '"큰 개를 키우는 사람"', '"아직 비밀"', '"아빠보다 큰 사람"'])}이라고 적었다.`, 1]); } return; }
      const first = g === 7 || g === 10, last = g === 9 || g === 12, trip = g === 9 ? 5 : g === 11 ? 10 : 0, hi = g > 9;
      if (m === 4) { c.teacher = name(S, chance(S, 0.5) ? 'm' : 'f', true); if (!first) ask(S, 'seat'); if (g === 10) ask(S, 'club'); if (g === 8 || g === 11) { const f = living(S, 'friend').length < 4 && mate(S, '같은 반', 34); if (f) B.push(['반 배정표 앞의 뒤통수들', `새 반이 되었다. 담임은 ${c.teacher} 선생님. 배정표를 같이 올려다보던 ${josa(f.name, '과')} 친구가 되었다.`, 0]); } }
      if (m === 5 && first) ask(S, 'seat'); if (m === trip) { c.trip = { place: hi ? (S.homeRegion === 'naha' ? 'hokkaido' : 'okinawa') : (S.homeRegion === 'kyoto' || S.homeRegion === 'osaka' ? 'tokyo' : 'kyoto'), left: RULE.tripPts, did: [] }; ask(S, 'trip'); }
      if (m === 6) ask(S, 'sports'); if (m === 7) marks(S, B); if (m === 9) ask(S, 'seat'); if (m === 11) ask(S, 'fest'); if (m === 12) marks(S, B);
      if (m === 8 && active(S)) { if (S.club === 'council') { if (last) retire(S, B); else if (g === 8 || g === 11) ask(S, 'captain'); }
        else if (last) ask(S, 'final'); else { const r = contest(S); B.push([r.img, r.text, r.k >= 2 ? 1 : 0]); if (g === 8 || g === 11) ask(S, 'captain'); } }
      if (m === 8 && !active(S) && S.club === 'none' && once(S, 'free' + g)) { S.mind += 3; if (hi) raise(S, 'money', 2); raise(S, 'habit', -1); B.push(['팔월의 빈 달력', pick(S, ['부 활동이 없는 여름은 길었다. 낮 두 시의 하늘을 자세히 본 해였다.', '아무 데도 속하지 않은 여름이었다. 자전거로 갈 수 있는 끝까지 가 보았다.', '모두 연습하러 간 시간에 도서관에서 만화를 읽었다. 조금 이긴 것 같고 조금 진 것 같았다.']), 0]); }
      if (m === 3 && last) ask(S, 'button');
    }
    /* ── 대학 ── */
    function college(S, m, B) {
      const y = Math.floor((S.age - (S.school.until - (S.major === 'med' ? 72 : 48) - (S.school.more || 0))) / 12) + 1, M = MAJOR[S.major]; if (M) for (const id in M[2]) raise(S, id, M[2][id] / 12); const c = st(S), C = CIRCLE[c.circle]; if (C) for (const id in C[2]) raise(S, id, C[2][id] / 12);
      if (S.major === 'med') S.study += 0.5;
      if (!S.major && once(S, 'major')) ask(S, 'major');
      if (y === 1 && m === 5 && once(S, 'circle')) ask(S, 'circle'); if (y === 2 && m === 9 && once(S, 'abroad')) ask(S, 'abroad'); if (y === 3 && m === 7 && once(S, 'intern')) ask(S, 'intern');
      if (y === 2 && m === 11 && once(S, 'ufest')) { S.mind += 4; pal(S, 5); B.push(['연기가 오르는 대학 축제 노점', pick(S, ['대학 축제에서 볶음면 노점을 했다. 사흘 일해서 한 사람에 팔백 엔이 남았다.', '대학 축제에서 야키토리를 구웠다. 머리카락에서 일주일 동안 연기 냄새가 났다.']), 1]); }
      if (S.age === S.school.until - 3 && S.study < 29 && !S.school.more && chance(S, 0.55)) { S.school.until += 12; S.school.more = 12; S.mind -= 9; S.debt += 60; B.push(['학점 수 옆의 빨간 숫자', '졸업 학점이 네 개 모자랐다. 일 년을 더 다니게 되었다. 입학 동기들이 정장을 입고 캠퍼스를 지나갔다.', 1]); }
    }
    /* ── 어른이 된 뒤 ── */
    function grown(S, B) {
      const c = S.sc, a = age(S); if (!c || a < 18) return; const j = S.job && R.jobs[S.job.id], b = c.button;
      if (j && j.quit && a >= j.quit && chance(S, 0.05 + (a - j.quit) * 0.03)) { c.was = S.job.id; S.job = null; S.mind -= 8; S.flags.rej = []; S.flags.rejected = 0; ask(S, 'job'); B.push(['마지막 경기 뒤의 빈 라커', `${j.name}를 그만두었다. ${Math.floor(a)}살. 몸은 아직 새벽에 깼다. 라커에 붙은 이름표를 떼는 데 시간이 걸렸다.`.replace(/를 그만/, (j.name.charCodeAt(j.name.length - 1) - 0xAC00) % 28 ? '을 그만' : '를 그만'), 1]); }
      if (j && !j.own && !S.flags.exec && a >= 48 && a < 60 && S.perf > 48 && /^(big|small|designer|dev)$/.test(S.job.id) && (c.council || S.elite) && chance(S, 0.02)) { S.flags.exec = 1; c.path.push('임원'); B.push(['창이 두 면인 방', c.council ? '임원이 되었다. 취임 인사를 하면서 고등학교 강당의 마이크 냄새가 떠올랐다. 학생회장 때도 첫마디를 더듬었다.' : '임원이 되었다. 첫 회의의 절반이 같은 학교를 나온 얼굴이었다.', 1]); }
      if (S.job && S.job.id === 'founder' && !S.flags.grown && a - S.job.start > 4 && S.perf > 38 && chance(S, 0.012)) { S.flags.grown = 1; S.mind += 8; B.push(['차고를 나온 간판', '회사가 커졌다. 직원이 오십 명이 되던 날, 이름을 못 외운 사람이 처음 생겼다.', 1]); }
      if (b && b.ok && b.love && !c.did.reunion && a >= RULE.reunion[0] && a < RULE.reunion[1] && !partnerOf(S) && crushes(S).length < 3 && !S.queue.length) { const q = S.people.find(p => p.id === b.pid); if (!q || q.died || q.role === 'partner') c.did.reunion = 1; else if (chance(S, 0.035)) { c.did.reunion = 1; ask(S, 'reunion'); } }
    }

    /* ── 축제: 능력치 평균 + 운으로 네 갈래 ── */
    const SPORT = { anchor: ['이어달리기 마지막 주자', '모두가 보는 자리. 운동 신경과 체력', { reflex: 2, power: 1 }, 2], cheer: ['응원단', '목이 쉴 때까지. 표현력과 신뢰', { express: 2, trust: 1 }, 0], kiba: ['기마전', '넷이서 한 마리의 말. 체력과 신뢰', { power: 2, trust: 1 }, 1], watch: ['그늘에서 점수판 넘기기', '아무 일도 없을 것이다. 아마도', null] };
    const FEST = { band: ['강당 무대의 밴드', '세 곡. 표현력과 창의력', { express: 2, create: 1 }, 2], play: ['반 연극의 주역', '대사 이백 줄. 표현력과 말솜씨', { express: 1, talk: 2 }, 2], cafe: ['교실 찻집', '줄이 생기면 이긴다. 말솜씨와 신뢰', { talk: 1, trust: 1, habit: 1 }, 0], show: ['복도 전시', '하나를 끝까지 만든다. 창의력과 집중력', { create: 2, focus: 1 }, 0], prep: ['뒷정리 담당', '골판지와 테이프. 눈에 띄지 않는다', null] };
    const OUT = {
      anchor: ['세 명을 제쳤다. 결승선 앞에서 운동장 소리가 한 덩어리가 되었다. 그날 복도에서 모르는 후배가 인사했다.', '순위를 지켰다. 바통이 손에서 미끄러지지 않은 것만으로 다리가 풀렸다.', '두 명에게 따라잡혔다. 모두 "괜찮아"라고 했다. 괜찮지 않은 목소리였다.', '넘어졌다. 바통은 굴러서 옆 조 자리까지 갔다. 이 영상은 졸업할 때까지 돌았다.'],
      cheer: ['응원상을 받았다. 상대편까지 따라 외쳤다. 다음 날 목소리가 나오지 않아 칠판에 써서 말했다.', '구호가 한 번도 어긋나지 않았다. 해가 지고 나서야 땀이 식었다.', '중간에 박자가 갈라졌다. 북 치는 아이와 눈이 마주쳤고 둘 다 못 본 척했다.', '구호를 거꾸로 외쳤다. 운동장이 조용해졌다가 웃음소리로 가득 찼다. 별명이 하나 생겼다.'],
      kiba: ['마지막까지 남아 머리띠 다섯 개를 빼앗았다. 넷이서 어깨가 아파 젓가락을 못 들었다.', '두 번 이기고 세 번째에 무너졌다. 흙 맛이 났다.', '시작하자마자 머리띠를 빼앗겼다. 삼십 초였다.', '우리 편끼리 부딪혀 무너졌다. 방송으로 이름이 불렸다.'],
      watch: ['', '점수판을 넘겼다. 우리 반은 이 등이었다. 그늘에서 먹은 얼린 귤이 가장 기억난다.', '', ''],
      band: ['앙코르가 나왔다. 준비한 곡이 없어서 첫 곡을 한 번 더 했다. 강당 뒤에서 누가 끝까지 서 있었다.', '두 번째 곡에서 손이 풀렸다. 마지막 곡에서는 웃고 있었다.', '마이크가 안 나왔다. 안 나오는 채로 한 절을 불렀다.', '가사를 잊었다. 전주가 네 번 돌았다. 그 침묵을 아직도 꿈에서 듣는다.'],
      play: ['막이 내려오고 나서 박수가 시작됐다. 담임이 눈을 비비며 먼지 때문이라고 했다.', '한 줄도 잊지 않았다. 소품 문이 떨어졌을 때 대사를 지어냈다.', '목소리가 뒤까지 닿지 않았다. 앞의 세 줄만 울었다.', '상대역의 이름을 진짜 이름으로 불렀다. 강당이 휘파람으로 가득 찼다.'],
      cafe: ['줄이 계단까지 이어졌다. 매상 일 등. 상금으로 반 전체가 아이스크림을 먹었다.', '재료가 두 시에 떨어졌다. 종이컵에 그린 고양이가 인기였다.', '손님의 절반이 학부모였다. 홍차가 싱거웠다.', '소금과 설탕을 바꿔 넣었다. 마흔 잔이 나간 뒤에야 알았다.'],
      show: ['교장이 사진을 찍어 갔다. 졸업한 뒤에도 복도에 걸려 있다고 들었다.', '한 사람이 오래 서 있다가 갔다. 그 한 사람이면 됐다고 생각했다.', '복도 끝이라 아무도 오지 않았다. 지킴이 의자에서 책을 한 권 읽었다.', '전시물이 밤사이 무너져 있었다. 풀이 덜 말라 있었다. "추상 작품"이라고 이름표를 바꿔 붙였다.'],
      prep: ['', '골판지를 접고 또 접었다. 모두 돌아간 교실에서 남은 주스를 나눠 마셨다. 축제에서 가장 조용한 시간이었다.', '', '']
    };
    function fest(S, L, o, img, cl) {
      const F = L[o], g = grade(S); if (!F[2]) { S.mind += 1; pal(S, 3); return { img, text: OUT[o][1], big: false }; }
      const base = 13 + g * 1.9 + F[3] * 2, v = mean(S, F[2]) + gauss(S) * RULE.fest.luck + cond(S) + (cl ? 7 : 0) + KN.fest(S, o) - base, Z = RULE.fest, k = v >= Z.mvp ? 0 : v >= Z.ok ? 1 : v >= Z.bad ? 2 : 3;
      KN.tried(S, o); fame(S, [16, 5, 0, 3][k]); S.mind += [9, 4, -1, -9][k]; pal(S, [8, 6, 3, 3][k]); const q = dear(S, [9, 4, 0, 1][k]); if (k === 0) { st(S).medal.push([F[0] + ' MVP', Math.floor(age(S))]); } if (k === 3) st(S).black.push([F[0], Math.floor(age(S))]);
      const f = k === 3 && byC(living(S, 'friend'))[0]; return { img, text: OUT[o][k] + (k === 0 && q ? ` ${josa(q.name, '이')} 가장 크게 박수를 쳤다.` : f ? ` ${josa(f.name, '은')} 옆에 앉아 아무 말 없이 음료수를 건넸다.` : ''), big: k === 0 || k === 3, rank: ['MVP', '좋았다', '아쉬웠다', '흑역사'][k] };
    }
    const optsOf = L => Object.entries(L).map(([id, x]) => ({ id, label: x[0], desc: x[1] + (x[2] && typeof x[2] === 'object' ? '' : '') }));
    const SEAT = {
      window: ['창가 맨 뒷자리', '주인공들이 앉는다는 자리다. 하늘이 잘 보이고 칠판은 잘 안 보인다.', [5, 0]], front: ['교탁 바로 앞', '선생님의 침이 튀는 거리다. 졸 수가 없다.', [0, 2]], back: ['복도 쪽 뒷자리', '문이 가깝다. 종이 치면 가장 먼저 나간다.', [5, 5]], middle: ['한가운데', '사방이 사람이다. 지우개가 가장 자주 지나가는 자리다.', [2, 3]]
    };
    const ORD = ['첫 번째', '두 번째', '세 번째', '네 번째', '다섯 번째'];

    const forks = {
      club: S => { const c = st(S).cl, hi = S.school && S.school.t === 'high'; return { img: '신입 부원 모집 포스터가 붙은 복도', title: '부 활동', text: hi ? '고등학교의 부는 연습도 대회도 한 단계 크다. 하던 것을 이어 갈 수도, 새로 시작할 수도 있다.' : '중학교 복도에 신입 부원을 찾는 목소리가 가득하다. 들어가면 매달 두 칸을 쓴다. 무엇을 하느냐에 따라 자라는 것도, 나중에 열리는 길도 다르다.',
        options: Object.entries(T.clubs).map(([id, x]) => ({ id, label: x[0] + (hi && c && c.id === id ? ' 계속하기' : ''), desc: x[2] })) }; },
      seat: S => ({ img: '교탁 위의 상자와 접힌 쪽지들', title: '자리 바꾸기', text: grade(S) < 7 ? '자리를 바꾸는 날이다. 상자 안에 접힌 쪽지가 들어 있다.' : '자리 바꾸는 날이다. 손을 모아 비는 아이, 냄새로 고르겠다는 아이가 있다. 다음에 바꿀 때까지 이 자리에 앉는다.', cards: 1, options: ORD.map((x, i) => ({ id: 's' + i, label: x + ' 쪽지', desc: '접혀 있다' })) }),
      sports: S => ({ img: '흰 선을 새로 그은 운동장', title: grade(S) < 7 ? '운동회' : '체육제', text: '칠판에 종목이 적혔다. 손을 들 시간이다.', options: optsOf(SPORT) }),
      fest: S => ({ img: '색종이와 골판지로 덮인 복도', title: '문화제', text: '일 년에 한 번, 학교가 밤늦게까지 불을 켜 두는 날이 온다. 무엇을 맡을까.', options: optsOf(FEST) }),
      shoe: S => ({ img: '아침의 신발장. 실내화 위에 놓인 무언가', title: '신발장', text: '신발장을 열었더니 실내화 위에 무언가 있다. 주위를 둘러보았다. 아무도 이쪽을 보지 않는다.', options: [{ id: 'open', label: '꺼내 본다', desc: '무엇인지는 꺼내 봐야 안다.' }, { id: 'leave', label: '못 본 척 닫는다', desc: '종이 치기 삼 분 전이다.' }] }),
      letter: S => ({ img: '이름이 작게 적힌 편지 봉투', title: '편지', text: `편지였다. ${st(S).from.name}. "방과 후에 체육관 뒤에서 기다릴게요. 안 오셔도 괜찮아요." 괜찮다는 글씨가 조금 떨려 있었다.`, options: [{ id: 'yes', label: '나도 좋아한다고 말한다', desc: '사귀기 시작한다. 다른 썸은 끝난다.' }, { id: 'slow', label: '먼저 서로 알아 가자고 한다', desc: '썸이 시작된다.' }, { id: 'no', label: '고맙다고, 미안하다고 말한다', desc: '직접 가서 말한다.' }] }),
      lost: S => ({ img: '신발장 바닥에 떨어진 지갑', title: '누군가의 지갑', text: '지갑이었다. 만 엔짜리 한 장과 학생증이 들어 있다. 3학년이다.', options: [{ id: 'back', label: '3학년 교실에 가져다준다', desc: '3학년 층 복도는 길다.' }, { id: 'office', label: '교무실에 맡긴다', desc: '가장 빠르다.' }, { id: 'keep', label: '만 엔만 꺼낸다', desc: '아무도 못 봤다.' }] }),
      senior: S => ({ img: '"옥상으로 와라"라고 적힌 쪽지', title: '선배의 호출', text: '쪽지에는 "점심시간, 옥상"이라고만 적혀 있었다. 글씨가 컸다.', options: [{ id: 'go', label: '간다', desc: '좋은 일일 수도, 아닐 수도 있다.' }, { id: 'skip', label: '가지 않는다', desc: '점심은 교실에서 먹는다.' }] }),
      duel: S => { const r = living(S, 'friend').find(f => f.tag === '라이벌'); return { img: '붓글씨로 쓴 도전장', title: '도전장', text: `붓글씨로 "도전장"이라고 쓰여 있었다. 보낸 사람은 ${r ? r.name : '옆 반 아이'}. 다음 쪽지 시험에서 지는 쪽이 주스를 산다.`, options: [{ id: 'take', label: '받아들인다', desc: '학업과 집중력.' }, { id: 'pass', label: '웃고 넘긴다', desc: '주스는 각자 산다.' }] }; },
      pan: S => ({ img: '점심 종이 울리기 삼십 초 전의 매점', title: '매점', text: '사 교시가 끝나기 삼십 초 전이다. 야키소바빵은 하루에 여덟 개만 들어온다.', options: [{ id: 'dash', label: '종과 동시에 달린다', desc: '운동 신경. 늦으면 아무것도 없다.' }, { id: 'line', label: '걸어가서 줄을 선다', desc: '무언가는 남아 있을 것이다.' }, ...(living(S, 'friend').length ? [{ id: 'friend', label: `${josa(byC(living(S, 'friend'))[0].name, '에게')} 부탁한다`, desc: '고르는 것은 그 애 마음이다.' }] : [])] }),
      janken: S => ({ img: '급식차 위에 하나 남은 푸딩', title: '남은 푸딩', text: '결석한 아이의 푸딩이 하나 남았다. 손을 든 사람은 여섯. 가위바위보로 정한다.', cards: 1, options: [{ id: 'g', label: '바위', desc: '처음엔 다들 바위를 낸다' }, { id: 'c', label: '가위', desc: '가장 덜 낸다고 한다' }, { id: 'p', label: '보', desc: '선생님이 늘 내는 것' }] }),
      captain: S => S.club === 'council' ? ({ img: '강당 단상과 마이크', title: '학생회장 선거', text: '학생회장 후보 등록이 시작되었다. 연설은 오 분, 투표는 전교생이 한다.', options: [{ id: 'yes', label: '출마한다', desc: '말솜씨, 신뢰, 인맥. 지면 모두가 안다.' }, { id: 'help', label: '친구의 선거를 돕는다', desc: '포스터를 붙이고 표를 센다.' }, { id: 'no', label: '투표만 한다', desc: '조용히 한 표.' }] })
        : ({ img: '부장이 물려준 낡은 공책', title: '다음 부장', text: `3학년이 은퇴했다. 선배가 낡은 공책을 내밀었다. "${T.clubs[S.club][0]}, 네가 맡아 줄래?"`, options: [{ id: 'yes', label: '부장을 맡는다', desc: '신뢰와 인맥이 자란다. 쉬는 날이 준다.' }, { id: 'help', label: '부부장으로 돕는다', desc: '앞에 서지 않고 뒤를 본다.' }, { id: 'no', label: '연습에만 집중한다', desc: '실력이 는다.' }] }),
      final: S => ({ img: CLUB[S.club].place + '. 마지막 여름', title: '마지막 여름', text: `${CLUB[S.club].cup[S.school.t === 'high' ? 1 : 0]}. 이번이 마지막이다. 승부가 갈리는 순간이 왔고, 모두가 이쪽을 보았다.`, options: [{ id: 'me', label: '내가 하겠다고 한다', desc: '크게 이기거나 크게 진다.' }, { id: 'us', label: '늘 하던 대로 한다', desc: '쌓아 온 만큼 나온다.' }, { id: 'give', label: '한 번도 못 나간 동료에게 자리를 준다', desc: '결과는 조금 나빠질지 모른다.' }] }),
      injury: S => ({ img: '붕대를 감은 발목과 얼음주머니', title: '통증', text: '착지할 때 소리가 났다. 의사는 석 달이라고 했다. 감독은 아무 말도 하지 않았다.', options: [{ id: 'rest', label: '석 달 쉰다', desc: '연습을 못 한다. 몸은 낫는다.' }, { id: 'push', label: '테이프를 감고 뛴다', desc: '버틸 수도, 더 크게 다칠 수도 있다.' }] }),
      work: S => ({ img: '가게 유리문의 "구인" 종이', title: '아르바이트', text: '이력서 사진을 찍었다. 시급 옆의 숫자를 여러 번 보았다. 여기서 쓴 시간만큼 공부나 연습은 줄어든다.', options: Object.entries(WORK).map(([id, w]) => ({ id, label: w[0], desc: w[1] })) }),
      trip: S => { const t = st(S).trip, P = PLACE[t.place], Q = partnerOf(S) ? [partnerOf(S)] : byC(crushes(S)), f = byC(living(S, 'friend'))[0]; const o = [...P.spots.map(x => [x[0], x[1], x[3], x[2]]), ['gift', '기념품 가게', '하나만 고른다', 1], ...(f ? [['secret', '불 끈 방에서 비밀 이야기', `${josa(f.name, '이')} 베개를 끌고 왔다`, 2]] : []), ...Q.map(q => ['walk' + q.id, `${josa(q.name, '과')} 둘이 걷기`, '다른 조인데 어떻게든 만난다', 2]), ['sneak', '소등 뒤에 몰래 나가기', '들키면 복도에서 정좌', 1]];
        return { img: P.img, title: `수학여행, ${P.name}`, text: `자유 행동 시간이다. 남은 발걸음은 ${t.left}. 다 갈 수는 없다.`, pts: t.left, options: [...o.filter(x => !t.did.includes(x[0])).map(x => ({ id: x[0], label: x[1], desc: `${x[2]}. 발걸음 ${x[3]}`, off: x[3] > t.left })), { id: 'sleep', label: '숙소로 돌아간다', desc: '남은 발걸음은 다리를 쉬게 한다.' }] }; },
      button: S => { const p = partnerOf(S), L = [...(p ? [p] : []), ...byC(crushes(S)).slice(0, 2), ...byC(living(S, 'friend')).slice(0, 1)]; return { img: '교복 앞섶. 두 번째 단추', title: '두 번째 단추', text: (S.school.t === 'high' ? '고등학교' : '중학교') + ' 졸업식 날이다. 심장에서 가장 가까운 두 번째 단추는 좋아하는 사람과 나누는 것이라고 한다. 식이 끝나고 교문까지 이백 걸음.',
        options: [...L.map(x => ({ id: 'to' + x.id, label: `${josa(x.name, '과')} 단추를 나눈다`, desc: x.role === 'partner' ? '이미 알고 있다는 얼굴이다.' : x.role === 'crush' ? '받아 줄지는 모른다.' : '웃으면서 하면 웃어 줄 것이다.' })), { id: 'keep', label: '단추를 그대로 둔다', desc: '다섯 개가 다 달린 교복으로 집에 간다.' }] }; },
      major: S => ({ img: '학부 안내 책자와 형광펜', title: '무엇을 배울까', text: S.school.id === 'reco' ? '추천으로 들어왔어도 배우는 것은 스스로 고른다.' : '입학 서류의 학부 칸을 채운다. 앞으로 사 년 동안 무엇을 보며 살지 정하는 칸이다.', options: Object.entries(MAJOR).map(([id, m]) => ({ id, label: m[0], desc: m[1], off: id === 'med' && (S.study < RULE.med || S.school.id === 'reco') })) }),
      circle: S => ({ img: '벚꽃길을 메운 동아리 전단지', title: '동아리', text: '정문에서 강의실까지 전단지를 열네 장 받았다.', options: optsOf(CIRCLE) }),
      abroad: S => ({ img: '교환 유학 설명회 자료', title: '교환 유학', text: '일 년, 다른 나라에서 배울 수 있다. 신청 마감은 금요일이다.', options: [{ id: 'go', label: '간다', desc: '백이십만 엔쯤 든다. 모자라면 빌린다. 가까운 사람들과 멀어진다.' }, { id: 'stay', label: '가지 않는다', desc: '여기에도 할 일이 있다.' }] }),
      intern: S => ({ img: '줄지어 선 검은 구두', title: '취업 준비', text: '3학년 여름. 모두 같은 정장을 샀다. 어디에서 여름을 보낼까.', options: [{ id: 'big', label: '대기업 인턴', desc: '명찰과 사원 식당.' }, { id: 'dev', label: '작은 기술 회사', desc: '첫날부터 일을 준다.' }, ...(S.major === 'edu' ? [{ id: 'teacher', label: '교생 실습', desc: '3주 동안 "선생님"으로 불린다.' }] : []), ...(S.major === 'sci' ? [{ id: 'researcher', label: '연구실에 남기', desc: '여름 내내 같은 온도의 방.' }] : []), { id: 'public', label: '공무원 시험 공부', desc: '도서관 지정석.' }, { id: 'none', label: '긴 여행', desc: '정장은 옷장에 둔다.' }] }),
      reunion: S => { const b = st(S).button; return { img: '동창회 테이블 위에 놓인 단추 하나', title: '단추', text: `동창회에 갔다. ${josa(b.name, '이')} 지갑에서 무언가를 꺼냈다. 그날의 두 번째 단추였다. "버리려고 했는데, 버릴 데가 없더라."`, options: [{ id: 'call', label: '이번 주말에 보자고 한다', desc: '썸이 다시 시작된다.' }, { id: 'laugh', label: '나도 가지고 있다고 말하고 웃는다', desc: '그것으로 충분하다.' }] }; }
    };

    const resolve = {
      club: (S, o) => { const c = st(S), was = c.cl, hi = S.school && S.school.t === 'high'; S.club = o; if (o === 'none') { c.cl = null; c.none = hi ? 2 : 1; return { img: T.clubs.none[1], text: hi ? '귀가부를 골랐다. 종이 치면 학교는 끝난다. 남는 시간은 전부 자기 것이다.' : '아무 부에도 들지 않았다. 오후 세 시 반의 거리는 넓었다.' }; }
        const same = was && was.id === o; c.cl = { id: o, pt: same ? was.pt : was ? was.pt * 0.25 : 0, best: -1 }; if (living(S, 'friend').length < 5) mate(S, '같은 부', 30); return { img: T.clubs[o][1], text: same ? `${josa(T.clubs[o][0], '을')} 이어 가기로 했다. 고등학교의 연습은 첫날부터 두 배였다.` : `${T.clubs[o][0]}에 들어갔다. 첫 한 달은 인사하는 법만 배웠다.` }; },
      seat: S => { const c = st(S), W = RULE.seats, L = Object.keys(W).filter(k => k !== 'rival' || living(S, 'friend').some(f => f.tag === '라이벌')).map(id => ({ id, w: W[id] })); let kind = weighted(S, L).id, q = null; const r = int(S, 1, 4), col = int(S, 1, 4);
        if (kind === 'beside') { q = byC(crushes(S))[0]; if (!q || chance(S, 0.4)) q = byC(living(S, 'friend'))[0] && chance(S, 0.5) ? byC(living(S, 'friend'))[0] : living(S, 'friend').length < 5 ? mate(S, '같은 반', 36) : byC(living(S, 'friend'))[0]; }
        if (kind === 'rival') q = living(S, 'friend').find(f => f.tag === '라이벌');
        c.seat = { kind, pid: q && q.id, until: S.age + (month(S) >= 9 ? 7 : 5), at: SEAT[kind] ? SEAT[kind][2] : [r, col], who: q && q.name };
        const t = SEAT[kind] ? `${SEAT[kind][0]}. ${SEAT[kind][1]}` : kind === 'rival' ? `${q.name}의 옆자리. 서로 답안지를 팔로 가렸다.` : q.role === 'crush' ? `${q.name}의 옆자리. 쪽지를 다시 확인했다. 맞았다. 교과서를 안 가져온 척할지 고민했다.` : `${q.name}의 옆자리. 첫날부터 지우개를 빌려주었고, 돌려받지 못했다.`; if (q) q.c = Math.min(100, q.c + 4);
        return { img: '쪽지에 적힌 번호', text: t, big: false, seat: c.seat }; },
      sports: (S, o) => fest(S, SPORT, o, '흙먼지와 응원 깃발', active(S) && CLUB[S.club].sport), fest: (S, o) => fest(S, FEST, o, '문화제의 마지막 조명', active(S) && ((o === 'band' && S.club === 'brass') || (o === 'play' && S.club === 'drama') || (o === 'show' && /art|science/.test(S.club)) || (o === 'cafe' && S.club === 'council'))),
      shoe: (S, o) => { const c = st(S); if (o === 'leave') { S.mind -= 1; return { img: '닫힌 신발장', text: '못 본 척 닫았다. 하굣길에 다시 열었을 때는 아무것도 없었다. 무엇이었는지는 끝내 모른다.', big: false }; }
        const free = !partnerOf(S) && crushes(S).length < 3, k = weighted(S, [{ id: 'letter', w: free ? 1.2 + c.fame / 22 + abil(S, 'express') / 40 : 0.0001 }, { id: 'lost', w: 2.5 }, { id: 'senior', w: 2.5 }, { id: 'duel', w: living(S, 'friend').some(f => f.tag === '라이벌') ? 2 : 0.0001 }, { id: 'junk', w: 1.6 }]).id;
        if (k === 'junk' || (k === 'letter' && !free)) { S.mind += 1; return { img: '구겨진 종이 한 장', text: pick(S, ['옆 칸 아이의 수학 답안지였다. 이십이 점. 조용히 옆 칸으로 옮겨 주었다.', '도토리가 네 개 들어 있었다. 누가, 왜.', '학교 앞 새로 생긴 라면집의 전단지였다. 달걀 무료 쿠폰이 붙어 있었다.']), big: false }; }
        if (k === 'letter') { const g = S.gender === 'm' ? 'f' : 'm'; c.from = { name: name(S, g), g }; } ask(S, k, true); return { img: { letter: '분홍색 봉투', lost: '검은 지갑', senior: '접힌 쪽지', duel: '두루마리처럼 만 종이' }[k], text: { letter: '봉투였다. 앞뒤로 뒤집어 보았다. 받는 사람은 {n|이} 맞았다.', lost: '지갑이었다. 누군가의 신발에서 떨어진 모양이었다.', senior: '쪽지였다. 접은 모양이 거칠었다.', duel: '종이가 한 뼘 넘게 말려 있었다.' }[k].replace('{n|이}', josa(S.name, '이')), big: false }; },
      letter: (S, o) => { const f = st(S).from; st(S).from = null; if (o === 'no') { raise(S, 'empathy', 3); S.mind -= 2; return { img: '체육관 뒤의 두 그림자', text: `체육관 뒤로 갔다. 고맙다고, 미안하다고 말했다. ${josa(f.name, '은')} "와 줘서 고마워요"라고 했다.` }; }
        const q = add(S, { role: 'crush', name: f.name, g: f.g, b: int(S, -10, 10), c: 47, met: S.age, pay: int(S, 200, 460) }); if (o === 'slow') return { img: '체육관 뒤의 두 그림자', text: `서로 알아 가자고 했다. ${josa(q.name, '은')} 세 번 고개를 끄덕였다. 그날부터 등굣길이 조금 길어졌다.` };
        const B = []; pair(S, q, B); return { img: '체육관 뒤의 두 그림자', text: `나도 좋아한다고 말했다. ${josa(q.name, '은')} 그 자리에 쪼그려 앉아 버렸다. 둘이서 오 분쯤 그러고 있었다.` + (B[1] ? ' ' + B[1][1] : '') }; },
      lost: (S, o) => { if (o === 'keep') { S.money += 1; raise(S, 'trust', -5); S.mind -= 5; return { img: '주머니 속의 만 엔', text: '만 엔을 꺼내고 지갑은 원래 자리에 두었다. 일주일 동안 3학년 층을 지나가지 못했다. 돈은 아직 쓰지 않았다.', big: false }; }
        raise(S, 'trust', o === 'back' ? 6 : 3); fame(S, o === 'back' ? 6 : 1); if (o === 'back' && chance(S, 0.5) && living(S, 'friend').length < 5) { const f = mate(S, '선배', 40, 14); raise(S, 'network', 3); return { img: '3학년 교실 문 앞', text: `3학년 교실에 가져다주었다. 주인은 ${josa(f.name, '이라고')} 했다. 그 뒤로 복도에서 만나면 이름을 불러 주는 선배가 생겼다.`, big: false }; }
        return { img: '교무실의 분실물 상자', text: o === 'back' ? '3학년 교실에 가져다주었다. 선배가 지갑을 열어 보지도 않고 고맙다고 했다.' : '교무실에 맡겼다. 이름을 적으라고 해서 적었다. 다음 날 조회 때 이름이 불렸다.', big: false }; },
      senior: (S, o) => { if (o === 'skip') { S.mind -= 2; return { img: '교실 창으로 본 옥상', text: '가지 않았다. 점심 내내 옥상 쪽을 보았다. 다음 날에는 아무 일도 없었다.', big: false }; }
        if (chance(S, clamp(0.5 + (abil(S, 'talk') - 30) / 120, 0.2, 0.85))) { raise(S, 'network', 6); fame(S, 7); S.friendPt += 0.5; return { img: '옥상의 도시락 네 개', text: '옥상에는 선배들이 도시락을 펴 놓고 있었다. "너 재밌다고 들었어." 그날부터 선배들의 과거 시험지가 손에 들어왔다.', big: false }; }
        S.mind -= 8; return { img: '옥상 문에 기댄 세 사람', text: '삼십 분 동안 인사하는 태도에 대해 들었다. 바람이 세서 절반은 안 들렸다. 들린 절반으로도 충분했다.', big: false }; },
      duel: (S, o) => { const r = living(S, 'friend').find(f => f.tag === '라이벌'), nm = r ? r.name : '그 아이'; if (o === 'pass') return { img: '각자의 주스', text: `웃고 넘겼다. ${josa(nm, '은')} 진심이었는지 며칠 말이 없었다.`, big: false }; if (r) r.c = Math.min(100, r.c + 10); raise(S, 'focus', 4); S.study += 1; const w = chance(S, logistic((S.study + abil(S, 'focus') - 82 + cond(S)) / 14)); S.mind += w ? 5 : 0; return { img: '자판기 앞의 두 사람', text: w ? `이겼다. 두 점 차이였다. ${josa(nm, '이')} 사 준 주스를 천천히 마셨다.` : `졌다. 한 문제였다. ${nm}에게 주스를 사 주었다. "다음에는 네가 이길걸." 놀리는 말이 아니었다.`, big: false }; },
      pan: (S, o) => { const c = st(S), sp = abil(S, 'reflex') + gauss(S) * 18 + cond(S), f = o === 'friend' && byC(living(S, 'friend'))[0]; let id = null;
        if (o === 'dash') id = sp > 62 ? 'yakisoba' : sp > 24 ? pick(S, ['melon', 'curry', 'korokke', 'yakisoba', 'egg']) : null; else if (o === 'line') id = chance(S, 0.14) ? null : pick(S, ['egg', 'anpan', 'koppe', 'koppe', 'anpan', 'melon']); else { id = pick(S, Object.keys(BREAD)); f.c = Math.min(100, f.c + 3); }
        if (!id) { S.health -= 3; S.mind -= 1; return { img: '빈 상자만 남은 매점', text: '아무것도 남지 않았다. 매점 아주머니가 사탕을 하나 주었다. 오 교시 내내 배에서 소리가 났다.', big: false }; }
        const nw = !c.bread[id]; c.bread[id] = (c.bread[id] || 0) + 1; const full = Object.keys(c.bread).length === Object.keys(BREAD).length && once(S, 'breads'); if (id === 'yakisoba') { c.good = S.age + 3; S.health += 3; S.mind += 6; fame(S, 2); } else S.mind += 1; if (full) { S.mind += 8; fame(S, 8); c.medal.push(['매점 빵 전 종류', Math.floor(age(S))]); }
        const t = { yakisoba: '전설의 야키소바빵을 손에 넣었다. 계단참에서 먹었다. 그날 오후에는 무엇이든 할 수 있을 것 같았다.', melon: '메론빵. 겉은 바삭하고 메론 맛은 나지 않는다. 그래서 좋다.', curry: '카레빵. 아직 뜨거웠다. 셔츠에 한 방울 흘렸다.', korokke: '고로케빵. 소스가 빵에 다 스며 있었다.', egg: '달걀샌드위치. 두 조각이라 하나를 나눠 주었다.', anpan: '팥빵. 할머니가 좋아하던 맛이다.', koppe: '코페빵. 아무것도 들어 있지 않다. 정말로 아무것도.' }[id];
        return { img: BREAD[id][0], text: (f ? `${josa(f.name, '이')} 사 왔다. ` : '') + t + (full ? ' 이것으로 매점의 빵을 전부 먹었다. 아주머니가 박수를 쳤다.' : nw ? ' 처음 먹어 보는 빵이다.' : ''), big: id === 'yakisoba' && nw || !!full }; },
      janken: (S, o) => { const c = st(S), w = chance(S, 0.36); if (w) { S.mind += 5; c.good = S.age + 2; return { img: '반짝이는 푸딩 하나', text: '세 번 비기고 이겼다. 다섯 명이 지켜보는 가운데 먹었다. 푸딩은 원래 이런 맛이었나.', big: false }; } S.mind -= 1; return { img: '펼친 손과 주먹 쥔 손', text: { g: '바위를 냈다. 네 명이 보를 냈다.', c: '가위를 냈다. 모두 바위였다. 처음엔 다들 바위를 낸다.', p: '보를 냈다. 하필 가위가 한 명 있었다.' }[o] + ' 푸딩이 멀어졌다.', big: false }; },
      captain: (S, o) => { const c = clubOf(S), sc = st(S); if (S.club === 'council') { if (o === 'yes') { const p = logistic((mean(S, CLUB.council.need) + sc.fame * 0.35 + c.pt * 0.3 - RULE.vote) / 9); if (chance(S, p)) { c.cap = 1; c.best = 3; sc.council = S.school.t === 'high' ? 2 : 1; sc.medal.push(['학생회장', Math.floor(age(S))]); raise(S, 'network', 9); raise(S, 'talk', 5); raise(S, 'trust', 5); fame(S, 18); S.mind += 7; return { img: '당선자 이름이 적힌 칠판', text: '학생회장이 되었다. 연설 첫마디를 더듬었는데, 그게 좋았다고 말한 사람이 있었다.' }; } S.mind -= 8; raise(S, 'talk', 4); fame(S, 4); return { failed: true, img: '개표소의 정(正)자', text: '떨어졌다. 서른한 표 차이였다. 포스터를 직접 떼면서 압정을 세었다. 마흔 개였다.' }; }
          if (o === 'help') { raise(S, 'network', 5); raise(S, 'trust', 3); pal(S, 6); return { img: '풀 냄새 나는 포스터', text: '친구의 선거를 도왔다. 이겼고, 아무도 {n|의} 이름을 부르지 않았고, 친구만 알았다.'.replace('{n|의}', josa(S.name, '의')) }; } return { img: '접은 투표용지', text: '한 표를 넣었다. 누구에게 넣었는지는 말하지 않았다.', big: false }; }
        if (o === 'yes') { c.cap = 1; sc.cap = 1; raise(S, 'trust', 8); raise(S, 'network', 5); fame(S, 8); S.mind -= 2; return { img: '부장의 이름이 줄지어 적힌 공책', text: `부장이 되었다. 공책 맨 아래에 이름을 적었다. 그 위로 스물일곱 명의 이름이 있었다.` }; }
        if (o === 'help') { raise(S, 'empathy', 5); raise(S, 'trust', 4); pal(S, 5); return { img: '공 바구니를 미는 두 사람', text: '부부장을 맡았다. 부장이 큰 소리를 낸 날에는 뒤에서 한 명씩 말을 걸었다.' }; } c.pt = Math.min(100, c.pt + 5); return { img: '혼자 켜진 불', text: '연습에만 집중하기로 했다. 모두 돌아간 뒤의 삼십 분이 매일 생겼다.' }; },
      final: (S, o) => { const c = clubOf(S), r = contest(S, o === 'me' ? true : o === 'us' ? false : undefined), B = []; let t = r.text; if (o === 'give') { S.mind += 5; raise(S, 'empathy', 5); raise(S, 'trust', 5); living(S, 'friend').filter(f => f.tag === '같은 부').forEach(f => { f.c = Math.min(100, f.c + 14); }); t = '삼 년 동안 한 번도 못 나간 동료의 이름을 불렀다. ' + t; } else if (o === 'me') t = '내가 하겠다고 말했다. ' + t; retire(S, B); return { img: r.img, text: t + ' ' + B[0][1], rank: TIER[r.k] }; },
      injury: (S, o) => { const c = st(S), k = clubOf(S); if (o === 'rest') { c.hurt = S.age + 3; S.mind -= 4; S.health += 3; return { img: '벤치에서 본 연습', text: '석 달을 쉬기로 했다. 공을 줍고 기록을 적었다. 벤치에서 보니 보이지 않던 것이 보였다.' }; } if (chance(S, 0.5)) { k.pt = Math.min(100, k.pt + 4); S.health -= 5; return { img: '테이프를 겹겹이 감은 발목', text: '테이프를 감고 뛰었다. 아픈 것은 한 달 만에 익숙해졌다. 익숙해지는 게 좋은 일인지는 몰랐다.' }; } c.hurt = S.age + 8; k.pt *= 0.78; S.health -= 12; S.mind -= 12; return { img: '병원 복도의 목발', text: '더 크게 다쳤다. 여덟 달. 목발로 학교에 가는 길에 연습하는 소리가 들렸다.' }; },
      work: (S, o) => { st(S).work = o; const t = fill(S, WORK[o][4]); return { img: WORK[o][0] + '의 이름표', text: t }; },
      trip: (S, o) => { const c = st(S), t = c.trip, P = PLACE[t.place], end = () => { c.trip = null; c.did['went_' + t.place] = 1; }; if (o === 'sleep') { S.health += 2; end(); return { img: '나란히 깔린 이불들', text: '숙소로 돌아와 가장 먼저 잠들었다. 아침에 얼굴에 낙서가 있었다.', big: false }; }
        const sp = P.spots.find(x => x[0] === o), cost = sp ? sp[2] : { gift: 1, secret: 2, sneak: 1 }[o] || 2; t.left -= cost; t.did.push(o); let r;
        if (sp) { S.mind += 2 * cost; raise(S, 'culture', 2 * cost); pal(S, 2); r = { img: sp[1], text: sp[4] }; }
        if (o === 'gift') { const x = pick(S, P.souv.filter(y => !c.souv.includes(y)).concat(P.souv.every(y => c.souv.includes(y)) ? P.souv : [])); S.money -= 1; if (!c.souv.includes(x)) c.souv.push(x); S.mind += 2; r = { img: x, text: `${josa(x, '을')} 샀다. 집에 돌아가면 왜 샀는지 모를 것을 알면서 샀다.` }; }
        if (o === 'secret') { const f = pal(S, 15), q = byC(crushes(S))[0]; S.mind += 4; raise(S, 'empathy', 3); r = { img: '이불 속의 작은 손전등', text: `불을 끄고 ${josa(f.name, '과')} 이야기했다. ` + (q ? `${josa(q.name, '을')} 좋아한다고 처음으로 소리 내어 말했다. ${josa(f.name, '은')} "다 알아"라고 했다.` : `${josa(f.name, '은')} 집 이야기를 했다. 아무에게도 말하지 않겠다고 했고, 정말로 말하지 않았다.`) }; }
        if (/^walk/.test(o)) { const q = S.people.find(p => p.id === +o.slice(4)); q.c = clamp(q.c + 13, 0, 100); q.sulk = 0; q.datedAt = S.age; S.mind += 5; r = { img: '한 우산 또는 한 가로등 아래의 두 사람', text: `길을 잃은 척하고 ${josa(q.name, '과')} 걸었다. 집합 시간까지 이십 분. 둘 다 시계를 보지 않으려고 했다.` }; }
        if (o === 'sneak') { fame(S, 4); if (chance(S, 0.5)) { S.mind += 6; pal(S, 6); r = { img: '비상구 표시등 아래의 네 사람', text: '비상계단으로 빠져나가 편의점까지 달렸다. 아이스크림을 하나씩 사서 바깥에서 먹었다. 세상에서 가장 먼 편의점이었다.' }; } else { S.mind -= 3; pal(S, 5); r = { img: '복도에 무릎 꿇은 네 사람', text: '일 층에서 담임과 마주쳤다. 복도에서 한 시간 정좌했다. 다리가 저려서 넷이 동시에 쓰러졌고, 담임이 먼저 웃었다.' }; } }
        if (t.left > 0) ask(S, 'trip', true); else { end(); r.text += ' 돌아가는 길에는 모두 잠들었다.'; } r.big = /^walk/.test(o) || o === 'secret'; return r; },
      button: (S, o) => { const c = st(S), hi = S.school && S.school.t === 'high'; let r; if (o === 'keep') { S.mind += 1; const mo = living(S, 'mother')[0]; r = { img: '다섯 개가 다 달린 교복', text: '단추를 그대로 두고 교문을 나왔다. ' + (mo ? `${josa(label(S, mo), '이')} 교복을 접다가 두 번째 단추를 만져 보고는 아무 말도 하지 않았다.` : '교복은 상자에 넣었다.') }; }
        else { const q = S.people.find(p => 'to' + p.id === o), love = q.role !== 'friend', ok = q.role === 'partner' || q.role === 'friend' || chance(S, logistic((q.c + c.fame * 0.1 - RULE.button.mid) / 6)); if (ok) { c.button = { pid: q.id, name: q.name, love, ok: 1, at: S.age }; q.c = Math.min(100, q.c + 10); S.mind += 6; r = { img: '손바닥 위의 단추 두 개', text: love ? `${josa(q.name, '과')} 두 번째 단추를 나눴다. 실밥이 붙어 있었다. 교문까지 이백 걸음을 천천히 걸었다.` : `${josa(q.name, '과')} 단추를 바꿨다. "이거 좋아하는 사람한테 주는 거 아니야?" "그러니까." 둘 다 크게 웃었다.` }; } else { S.mind -= 7; r = { img: '단추가 하나 없는 교복', text: `${josa(q.name, '은')} 이미 단추가 없었다. 누구에게 주었는지 묻지 않았다. 내 단추는 주머니 속에서 하루 종일 따뜻했다.` }; } }
        if (c.fame > 55) { r.text += ' 후배 셋이 뛰어와 남은 단추를 전부 받아 갔다.'; S.mind += 3; } return r; },
      major: (S, o) => { S.major = o; if (o === 'med') { S.school.until += 24; if (S.tier < 2) S.debt += 130; } return { img: '학부 이름이 적힌 학생증', text: `${MAJOR[o][0]}에 들어갔다. ` + { lit: '첫 강의에서 교수가 시를 한 편 읽고 나갔다.', econ: '첫 강의에 사백 명이 있었다.', law: '교과서의 무게로 어깨가 기울었다.', sci: '첫 실험에서 눈썹이 조금 탔다.', edu: '첫 과제는 자신을 가르친 선생님에 대해 쓰는 것이었다.', arts: '첫 과제는 "아무것도 없는 것"을 만들어 오라는 것이었다.', med: '흰 가운이 컸다. 육 년이면 맞는다고 했다.' }[o] }; },
      circle: (S, o) => { st(S).circle = o; if (o !== 'none') { S.friendPt += 0.8; if (living(S, 'friend').length < 5) mate(S, '동아리', 36); } return { img: o === 'none' ? '접어서 버린 전단지 열네 장' : CIRCLE[o][0] + '의 첫 모임', text: { tennis: '테니스 서클에 들었다. 라켓은 세 번째 모임에서 처음 잡았다.', band: '밴드에 들었다. 베이스가 비어 있다는 이유로 베이스가 되었다.', help: '봉사 동아리에 들었다. 아이들이 이름 대신 "선생님"이라고 불렀다.', walk: '도보 여행부에 들었다. 첫 여행에서 사십 킬로미터를 걸었고, 물집에 이름을 붙였다.', none: '어디에도 들지 않았다. 강의실 맨 뒤에서 나가는 길이 가장 빨랐다.' }[o] }; },
      abroad: (S, o) => { if (o === 'stay') return { img: '마감이 지난 신청서', text: '가지 않기로 했다. 금요일 다섯 시가 지나갔다. 창밖은 늘 보던 캠퍼스였다.', big: false }; const rich = S.origin || S.tier === 2, own = Math.max(0, Math.min(S.money, 120)); if (!rich) { S.money -= own; S.debt += 120 - own; } for (const p of S.people) if (p.alive && p.role !== 'ex') p.c = Math.max(0, p.c - (p.role === 'partner' || p.role === 'crush' ? 13 : 6)); raise(S, 'culture', 14); raise(S, 'talk', 9); raise(S, 'network', 5); raise(S, 'empathy', 5); S.mind += 4; st(S).abroad = 1; return { img: '모르는 글자의 도로 표지판', text: '일 년을 다른 나라에서 살았다. 첫 달은 물건을 가리키기만 했고, 마지막 달에는 꿈에서 그 나라 말로 싸웠다.' }; },
      intern: (S, o) => { st(S).intern = o; S.skill += o === 'none' ? 0 : 5; if (o === 'none') { S.mind += 8; raise(S, 'culture', 6); } return { img: { big: '방문자 명찰', dev: '선이 엉킨 책상', teacher: '교탁에서 본 서른두 개의 얼굴', researcher: '온도가 적힌 냉장고', public: '도서관 지정석의 무릎 담요', none: '배낭과 시간표가 없는 역' }[o], text: { big: '대기업에서 여름을 보냈다. 엘리베이터에서 누르는 순서가 있다는 것을 배웠다.', dev: '작은 회사에서 여름을 보냈다. 첫날 만든 것이 셋째 날 손님에게 나갔다.', teacher: '교생 실습을 했다. 마지막 날 아이들이 칠판 가득 글씨를 써 두었다. 틀린 맞춤법을 고치지 않았다.', researcher: '연구실에서 여름을 보냈다. 실험은 마흔한 번 실패했다. 마흔두 번째는 가을에 하기로 했다.', public: '도서관에서 여름을 보냈다. 옆자리 사람의 기침 소리까지 외웠다.', none: '배낭을 메고 떠났다. 모두 정장을 입은 여름에 샌들을 신고 있었다.' }[o] }; },
      reunion: (S, o) => { const b = st(S).button, q = S.people.find(p => p.id === b.pid); if (o === 'laugh') { S.mind += 5; return { img: '나란히 놓인 단추 두 개', text: '나도 가지고 있다고 말하고 웃었다. 단추 두 개를 테이블에 나란히 놓아 보고, 각자 다시 넣었다.' }; } q.alive = true; q.lost = false; q.role = 'crush'; q.c = 56; q.ref = null; S.mind += 6; return { img: '개찰구 앞에서 돌아본 얼굴', text: `이번 주말에 보자고 했다. ${josa(q.name, '은')} "십 년 걸렸네"라고 했다. 정확히는 아니었지만 고치지 않았다.`.replace('십 년', Math.max(2, Math.round((S.age - b.at) / 12)) + '년') }; }
    };
    const still = {}; for (const k of ['club', 'seat', 'sports', 'fest', 'shoe', 'lost', 'senior', 'duel', 'pan', 'janken', 'button']) still[k] = kid; still.letter = S => kid(S) && st(S).from; still.trip = S => st(S).trip; still.captain = still.final = still.injury = active; still.major = still.circle = still.abroad = still.intern = S => S.school && S.school.t === 'univ'; still.reunion = S => !partnerOf(S);

    /* ── 숨은 직업 ── 살아온 길에 따라 구직 목록에 나타난다 */
    const top = (S, L, k) => { const c = S.sc && S.sc.cl; return c && L.includes(c.id) && c.pt >= k; };
    const unlocked = (S, id) => { const c = st(S), cl = c.cl || {}, a = age(S), M = S.major; switch (id) {
      case 'pro': return top(S, ['baseball', 'soccer'], 70) && cl.best >= 3 && a < 25 && c.was !== 'pro'; case 'athlete': return top(S, ['track', 'kendo'], 66) && cl.best >= 3 && a < 25 && c.was !== 'athlete';
      case 'coach': return !!c.was && c.was !== 'x' || (top(S, ['baseball', 'soccer', 'track', 'kendo'], 45) && a >= 22); case 'musician': return (top(S, ['brass'], 60) && cl.best >= 2) || KN.late(S, 'pitch', 'piano'); case 'actor': return top(S, ['drama'], 50) || (c.circle === 'band' && abil(S, 'express') > 70);
      case 'illust': return top(S, ['art'], 48) || KN.late(S, 'color', 'draw') || (M === 'arts' && abil(S, 'create') > 60); case 'designer': return top(S, ['art'], 34) || M === 'arts'; case 'dev': return top(S, ['science'], 34) || M === 'sci' || c.intern === 'dev';
      case 'researcher': return M === 'sci' && S.edu === 'uni'; case 'teacher': return M === 'edu' && S.edu === 'uni'; case 'doctor': return M === 'med' && S.edu === 'uni'; case 'lawyer': return M === 'law' && S.edu === 'uni' && S.study > 48;
      case 'staff': return c.council >= 1 && a >= 20; case 'founder': return (c.none === 2 || c.intern === 'dev' || M === 'econ') && abil(S, 'money') > 28; } return false; };
    const bonus = (S, id) => { const c = S.sc; if (!c) return 0; return (c.intern === id ? 12 : 0) + (id === 'big' ? (c.council ? 9 : 0) + (c.top >= 3 ? 7 : 0) + (c.abroad ? 5 : 0) + (S.major === 'econ' || S.major === 'law' ? 4 : 0) : 0) + (id === 'public' && S.major === 'law' ? 6 : 0) + (c.cap ? 3 : 0); };
    const trial = (S, id) => { const c = S.sc && S.sc.cl; return /^(pro|athlete)$/.test(id) && c ? c.pt + c.best * 6 : null; }; // 선수는 공부가 아니라 실력과 대회 성적으로 뽑힌다
    const reco = S => { const c = S.sc && S.sc.cl; return c && S.sc.top >= 3 && c.pt >= 55; };

    /* ── 화면용 ── */
    const SEASON = { spring: ['봄', '춘추복'], summer: ['여름', '하복'], autumn: ['가을', '춘추복'], winter: ['겨울', '동복'] };
    function board(S) { // 4월부터 3월까지의 칸
      if (!kid(S)) return null; const g = grade(S), now = (month(S) + 8) % 12, L = Array(12).fill(''); const put = (m, t) => { L[(m + 8) % 12] = t; };
      if (g < 7) { if (g === 3 || g === 5) put(4, '자리'); if (g === 4 || g === 6) put(10, '운동회'); if (g === 5) put(12, '푸딩'); if (g === 6) { put(5, '여행'); put(3, '졸업'); } }
      else { const f = g === 7 || g === 10; put(f ? 5 : 4, '자리'); if (f) put(4, '입학'); put(6, '체육제'); put(7, '성적'); if (S.club !== 'council' && S.sc && S.sc.cl && S.sc.cl.id === S.club && CLUB[S.club]) put(8, '대회'); else put(8, S.club === 'council' && (g === 8 || g === 11) ? '선거' : ''); put(9, '자리'); if (g === 9) put(5, '여행'); if (g === 11) put(10, '여행'); put(11, '문화제'); put(12, '성적'); if (g === 9 || g === 12) put(3, '졸업'); }
      const s = SEASON[season(S)]; return { grade: g < 7 ? `소학교 ${g}학년` : g < 10 ? `중학교 ${g - 6}학년` : `고등학교 ${g - 9}학년`, season: s[0], wear: g >= 7 ? s[1] : '', cells: L.map((t, i) => ({ m: (i + 3) % 12 + 1, t, s: i < now ? 'past' : i === now ? 'now' : 'next' })) };
    }
    function scene(S) {
      const s = season(S), t = S.school.t, x = { primary: { spring: '벚꽃잎을 밟으며 걷는 란도셀', summer: '수영 가방을 돌리며 걷는 하굣길', autumn: '도토리로 불룩한 주머니', winter: '장갑 한 짝을 잃어버린 등굣길' }, middle: { spring: '벚꽃이 날리는 교문', summer: '매미 소리와 부채질하는 하복들', autumn: '단풍 든 운동장과 긴 그림자', winter: '난로 옆자리를 다투는 교실' }, high: { spring: '벚꽃이 붙은 자전거 안장', summer: '적란운과 하얀 하복 셔츠', autumn: '노을 든 복도와 문화제 포스터', winter: '입김과 목도리, 단어장' } }[t];
      return x ? `${x[s]}. ${S.name}` : null;
    }
    function book(S) { // 학생 수첩
      const c = S.sc; if (!c || (!kid(S) && !c.path.length && !c.medal.length && !c.teacher)) return null; const cl = c.cl, seat = c.seat && c.seat.until > S.age && kid(S) ? c.seat : null;
      return { teacher: kid(S) && grade(S) > 6 ? c.teacher : null, rank: c.rank && kid(S) ? `${c.of}명 중 ${c.rank}등` : null, seat, seatName: seat && (SEAT[seat.kind] ? SEAT[seat.kind][0] : `${seat.who}의 옆자리`), club: cl ? { name: T.clubs[cl.id][0], word: skillOf(cl), lv: Math.min(5, Math.floor(cl.pt / 17)), cap: cl.cap ? (cl.id === 'council' ? '학생회장' : '부장') : '', done: cl.done || !teen(S), hurt: c.hurt > S.age } : S.club === 'none' ? { none: 1 } : null,
        fame: ['아무도 모른다', '이름은 안다', '꽤 알려졌다', '모두가 안다', '전설이 되었다'][Math.min(4, Math.floor(c.fame / 20))], good: c.good > S.age, medal: c.medal, black: c.black, bread: Object.entries(BREAD).map(([id, b]) => [b[0], c.bread[id] || 0]), eaten: Object.keys(c.bread).length, souv: c.souv, button: c.button, major: S.major ? MAJOR[S.major][0] : null, circle: c.circle && c.circle !== 'none' ? CIRCLE[c.circle][0] : null, work: c.work ? WORK[c.work][0] : null, path: c.path };
    }
    function things(S) { const c = S.sc, L = []; if (!c) return L; if (c.button && c.button.ok) L.push(['두 번째 단추', `${josa(c.button.name, '과')} 나눈 것`]); if (c.medal.length) L.push(['색이 바랜 메달과 상장', c.medal[c.medal.length - 1][0] + (c.medal.length > 1 ? ` 외 ${c.medal.length - 1}개` : '')]); if (c.souv.length) L.push(['수학여행 기념품', c.souv.join(', ')]); return L; }
    function route(S) { const c = S.sc; if (!c) return []; const L = []; if (c.cl) L.push(T.clubs[c.cl.id][0] + (c.top >= 3 ? ` (${TIER[c.top]})` : '')); else if (c.none) L.push('귀가부'); if (S.major) L.push(MAJOR[S.major][0]); return L.concat(c.path); }
    const quit = S => { const c = st(S), k = clubOf(S); S.club = 'none'; c.none = S.school.t === 'high' ? 2 : 1; c.left = k.id; c.cl = Object.assign(k, { done: true }); living(S, 'friend').filter(f => f.tag === '같은 부').forEach(f => { f.c -= 12; }); S.mind += 2; fame(S, -5); return ['사물함에서 꺼낸 신발', `${josa(T.clubs[k.id][0], '을')} 그만두었다. 퇴부서의 이유 칸에 "일신상의 사정"이라고 적었다. 집에 가는 길에 연습하는 소리가 들렸다.`, 1]; };
    const conds = { sporty: S => active(S) && CLUB[S.club].sport, arty: S => active(S) && !CLUB[S.club].sport && S.club !== 'council', council: S => active(S) && S.club === 'council', free: S => teen(S) && S.club === 'none', albeit: S => S.school && S.last && S.last.arbeit > 0 && S.sc && S.sc.work, teen, major: S => S.school && S.school.t === 'univ' && S.major, sci: S => S.school && S.major === 'sci', med: S => S.school && S.major === 'med', edu: S => S.school && S.major === 'edu', arts: S => S.school && S.major === 'arts', pro: S => S.job && /^(pro|athlete)$/.test(S.job.id), teacher: S => S.job && S.job.id === 'teacher', doctor: S => S.job && S.job.id === 'doctor', coach: S => S.job && S.job.id === 'coach', founder: S => S.job && S.job.id === 'founder', stage: S => S.job && /^(actor|musician)$/.test(S.job.id), exclub: S => S.sc && S.sc.cl && !S.school };
    return { RULE, step, forks, resolve, still, unlocked, bonus, trial, reco, board, scene, book, things, route, quit, active, extra, conds, st, month, season, propose: S => { const b = S.sc && S.sc.button, p = partnerOf(S); return b && b.ok && p && b.pid === p.id ? RULE.button.propose : 0; } };
  }
  return { make, CLUB, BREAD };
})();
if (typeof module !== 'undefined') module.exports = SCHOOLING;
