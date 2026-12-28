/* 연애: 성향, 불만, 데이트, 고백의 장소, 계절 행사, 실연, 깊은 사이.
   규칙 숫자는 RULE, 글은 그 아래. 숫자는 전부 [가정]이고 가까움(c)은 0~100. sim.js가 도우미 함수를 넘겨 준다. */
'use strict';
const ROMANCE = (() => {
  const RULE = {
    stage: { some: 44, deep: 60, deepAfter: 12 },            // 눈길 → 썸 → 연인 → 깊은 연인(가까움과 사귄 달 수)
    tell: { mid: 45, wide: 6, miss: 0.13, sulk: 0.004 },     // 고백: 가까움이 mid면 반반, 못 채운 조건마다 -miss
    place: { plain: 0, letter: -0.05, roof: 0.15, fire: 0.3, camp: 0.3, eve: 0.3 },
    need: { teen: 31, adult: 46, rank: 10 },                 // 성향이 바라는 능력치
    sulk: { crush: 4, lover: 8, after: 1, ease: 12, date: 32, dull: 4, stale: 8, far: 6, rival: 12, fight: 55, end: 92, endP: 0.4, fights: 4, rest: 5 }, // 한 달마다
    heart: { mind: 30, letter: 14, breakup: 6, adult: 0.6, floor: 20, min: 2, max: 4, study: 0.6, push: 0.5, need: 3 },                 // 실연: 달 수, 공부, 오기로 더 자라는 몫
    glow: { months: 3, mind: 1 }, buff: 0.18, repeat: 0.6, like: 1.5, dislike: 0.35,
    summer: { cost: 2, wage: 6 }, eve: { cost: 1.5, wage: 4 }, solo: 0.25, vow: 6, button: 8, months: 6
  };
  /* need = 바라는 능력치, up = 함께 있으면 자라는 능력치, like/dis = 데이트 취향, tn/ad = 십대와 어른의 모습 */
  const TYPE = {
    ace: { tn: '운동부 에이스', ad: '주말마다 뛰는 사람', need: { power: 2, reflex: 1 }, up: ['power', 'habit'], like: ['ball', 'park'], dis: ['book', 'movie'], hint: '몸을 움직이는 사람에게 눈이 간다고 했다', memoHint: '응원하러 와 줄 사람을 찾는 눈치다', fun: '함께 있으면 몸이 가벼워진다',
      meet: ['철망 너머로 넘어온 공', '넘어온 공을 던져 주었다. {q|은} 모자를 벗고 인사했다. 그 뒤로 철망 쪽 길로 다녔다.', '강변에서 신발 끈을 묶는 사람', '강변에서 {q|이} 같은 속도로 뛰고 있었다. 세 번째 주말에 처음으로 인사했다.'],
      memo: { tm: 8, am: 5, t: ['지역 대회', '{q}의 지역 대회가 이번 주말이다. 응원석은 그늘이 없다.', '응원하러 간다', '목이 쉴지도 모른다.', '집에서 결과를 기다린다', '메시지 하나면 된다.', '땡볕의 응원석과 메가폰', '응원석에서 이름을 불렀다. {q|은} 졌고, 버스에 타기 전에 이쪽을 보고 모자를 흔들었다.'], a: ['시민 마라톤', '{q|이} 십 킬로미터 대회에 나간다.', '결승선에서 기다린다', '아침 일곱 시다.', '끝나고 밥을 먹자고 한다', '늦잠을 잘 수 있다.', '결승선의 은박 담요', '결승선에서 기다렸다. {q|은} 웃지도 울지도 못하는 얼굴로 들어와서 이쪽부터 찾았다.'] } },
    leader: { tn: '학생회의 우등생', ad: '빈틈없는 사람', need: { culture: 2, focus: 2 }, up: ['focus', 'culture'], like: ['book', 'museum'], dis: ['amuse', 'ball'], hint: '제대로 해내는 사람을 존경한다고 했다', memoHint: '등수표 앞에 오래 서 있었다', fun: '함께 있으면 공부와 일이 덜 외롭다',
      meet: ['도서실의 마지막 빈자리', '마지막 빈자리의 맞은편이 {q}였다. 문을 닫을 때까지 둘 다 일어나지 않았다.', '회의실 화이트보드 앞의 사람', '{q|은} 약속 시간 십 분 전에 와 있었다. 다음에는 십오 분 전에 갔고, 이미 와 있었다.'],
      memo: { am: 6, a: ['자격시험', '{q|이} 자격시험을 같이 보자고 한다. 접수는 오늘까지다.', '같이 본다', '석 달 동안 주말이 없다.', '응원만 한다', '간식을 사다 준다.', '나란히 놓인 수험표', '둘 다 붙었다. {q|은} 처음으로 약속에 오 분 늦었다. 꽃을 사느라 늦었다고 했다.'] } },
    artist: { tn: '미술부 후배', ad: '그림 그리는 사람', need: { create: 1, express: 1 }, up: ['create', 'express'], like: ['museum', 'aqua'], dis: ['ball', 'cafe'], hint: '좋아하는 것을 자기 말로 말하는 사람이 좋다고 했다', memoHint: '전시 준비에 손이 모자라 보인다', fun: '함께 있으면 색이 더 잘 보인다',
      meet: ['물감 묻은 소매', '복도에서 부딪혀 소매에 파란 물감이 묻었다. {q|은} 사과하면서 "색이 어울려요"라고 했다.', '작은 화랑의 방명록', '방명록 바로 윗줄의 이름이 {q}였다. 같은 그림 앞에서 두 번 마주쳤다.'],
      memo: { tm: 10, am: 10, t: ['전시 준비', '문화제 전시가 다음 주인데 {q|은} 아직 벽을 칠하고 있다.', '붓을 하나 달라고 한다', '집에 늦게 간다.', '힘내라고 말한다', '전시는 꼭 보러 간다.', '페인트 묻은 교실 바닥', '아홉 시까지 벽을 칠했다. {q|은} 구석에 두 사람 이름을 아주 작게 적고 그 위를 덧칠했다.'], a: ['첫 전시', '{q}의 첫 전시가 내일이다. 조명 하나가 자꾸 떨어진다.', '사다리를 잡아 준다', '밤이 길 것이다.', '꽃을 보낸다', '카드에 쓸 말을 고른다.', '사다리와 떨어진 조명', '새벽에 조명이 다 달렸다. {q|은} 불을 껐다가 다시 켜고, 처음 보는 사람처럼 그림을 보았다.'] } },
    worker: { tn: '편의점 동료', ad: '손님에게도 웃는 사람', need: { money: 1, habit: 1 }, up: ['money', 'talk'], like: ['cafe', 'home', 'walk'], dis: ['amuse', 'aqua'], hint: '자기 힘으로 버는 사람이 멋있다고 했다', memoHint: '이브에도 근무표에 이름이 있다', fun: '함께 있으면 돈을 허투루 쓰지 않게 된다',
      meet: ['교대 시간의 앞치마 두 개', '교대 시간이 오 분 겹친다. {q|은} 유통 기한이 지나기 직전의 푸딩을 꼭 하나 남겨 두었다.', '계산대 너머의 익숙한 얼굴', '늘 같은 시간에 가는 가게에서 {q|이} 먼저 "오늘은 늦으셨네요"라고 말했다.'], memo: {} },
    quiet: { tn: '도서위원', ad: '말수가 적은 사람', need: { empathy: 2, care: 1 }, up: ['empathy', 'care'], like: ['book', 'walk', 'home'], dis: ['amuse', 'ball'], hint: '말을 끝까지 들어 주는 사람이 편하다고 했다', memoHint: '늘 같은 책을 빌렸다가 반납한다', fun: '함께 있으면 마음이 조용해진다',
      meet: ['대출 카드에 나란히 적힌 이름', '빌리는 책마다 대출 카드에 {q}의 이름이 먼저 있었다. 네 번째 책에서 고개를 들었더니 카운터에 그 이름표가 있었다.', '같은 책을 읽는 전철 맞은편', '전철 맞은편의 {q|이} 같은 책을 읽고 있었다. 이쪽이 두 장 앞서 있었다. 일부러 천천히 읽었다.'],
      memo: { tm: 1, am: 1, t: ['빌린 책', '{q|이} 가장 좋아하는 책을 빌려주었다. 사백 쪽이고 시험이 다음 주다.', '끝까지 읽는다', '밤이 짧아진다.', '시험 뒤에 읽겠다고 한다', '거짓말은 아니다.', '책갈피 대신 끼워진 영수증', '끝까지 읽고 돌려주었다. {q|은} 마지막 장의 접힌 자국을 보고 "여기서 접을 줄 알았어"라고 했다.'], a: ['긴 이야기', '{q|이} 집 이야기를 꺼냈다. 막차까지 이십 분 남았다.', '막차를 보낸다', '첫차까지 네 시간이다.', '다음에 듣겠다고 한다', '내일 일찍 나가야 한다.', '첫차를 기다리는 승강장', '막차를 보내고 이야기를 끝까지 들었다. {q|은} 첫차가 들어올 때 "말하고 나니까 짧네"라고 했다.'] } },
    joker: { tn: '옆 반 장난꾸러기', ad: '잘 웃기는 사람', need: { talk: 2, reflex: 1 }, up: ['talk', 'network'], like: ['amuse', 'movie', 'cafe'], dis: ['museum', 'book'], hint: '같이 웃어 주는 사람이 최고라고 했다', memoHint: '혼자서는 못 할 장난을 꾸미고 있다', fun: '함께 있으면 자꾸 웃게 된다',
      meet: ['칠판에 그린 콧수염', '칠판의 위인 사진에 콧수염을 그리던 {q|과} 눈이 마주쳤다. 말하지 않았고, 그래서 공범이 되었다.', '건배사를 망친 사람', '모임에서 {q|이} 건배사를 하다 자기 잔을 엎었다. 휴지를 건넸더니 "계획된 거예요"라고 했다.'],
      memo: { tm: 4, am: 4, t: ['옥상의 비눗방울', '{q|이} 점심시간에 옥상에서 비눗방울을 불자고 한다. 옥상은 잠겨 있다.', '같이 간다', '들키면 반성문이다.', '망만 봐 준다', '계단에서 기다린다.', '운동장으로 내려가는 비눗방울', '운동장 가득 비눗방울이 내려갔다. 반성문은 둘이 똑같이 써서 다시 썼다. {q|은} 그걸 아직 가지고 있다고 한다.'], a: ['노래자랑', '{q|이} 동네 노래자랑에 둘 이름을 적어 버렸다.', '무대에 선다', '곡도 이미 정해져 있다.', '객석에서 손뼉을 친다', '사진을 찍어 준다.', '종이 두 번 울린 무대', '종이 두 번 만에 울렸다. 탈락이었다. {q|은} 상품인 화장지를 안고 우승한 얼굴로 걸었다.'] } }
  };
  /* 데이트: [이름, 비용(만 엔), 가까움, 마음, 자라는 능력치, 그림, 글 둘] */
  const DATE = {
    walk:   ['공원 산책', 0, 4, 2, { habit: 0.5 }, '나란히 걷는 그림자 두 개', ['공원을 두 바퀴 돌았다. 세 바퀴째는 말하지 않아도 둘 다 돌았다.', '자판기에서 따뜻한 차를 두 개 뽑았다. 하나가 잘못 나와서 바꿔 마셨다.'], '돈이 들지 않는다.'],
    cafe:   ['카페', 0.3, 8, 4, { talk: 1 }, '빨대가 두 개인 크림소다', ['크림소다를 시켰다. 얼음이 다 녹을 때까지 있었다.', '옆자리 이야기가 재미있어서 둘 다 조용히 들었다.'], '앉아서 이야기한다.'],
    movie:  ['영화관', 0.5, 8, 4, { culture: 1 }, '어두운 객석의 팝콘 하나', ['팔걸이가 하나였다. 영화 내용은 절반만 기억난다.', '슬픈 영화였다. 불이 켜질 때 둘 다 천장을 보고 있었다.'], '두 시간 동안 말하지 않아도 된다.'],
    book:   ['서점', 0.3, 8, 2, { culture: 3 }, '서로 고른 책 두 권', ['서로에게 책을 한 권씩 골라 주기로 했다. 계산대에서 같은 책을 들고 만났다.', '만화 칸에서 만나기로 하고 흩어졌다. 둘 다 약속보다 늦게 왔다.'], '조용하고 돈이 덜 든다.'],
    museum: ['박물관과 미술관', 0.4, 9, 2, { culture: 3, create: 2 }, '유리 진열장에 비친 두 얼굴', ['토기 앞에서 "이거 우리 집 컵이랑 비슷해"라고 말했다. 안내원이 웃었다.', '한 그림 앞에 의자가 있어서 앉았다. 삼십 분 뒤에 폐관 방송이 나왔다.'], '천천히 걷는다.'],
    ball:   ['야구 관람', 0.8, 10, 5, { reflex: 1, power: 1 }, '외야석의 풍선들', ['외야석에서 풍선을 날렸다. 이기고 있는지 지고 있는지는 옆 사람에게 물었다.', '파울볼이 바로 옆 사람에게 떨어졌다. 둘 다 삼 초쯤 숨을 안 쉬었다.'], '소리를 지를 수 있다.'],
    aqua:   ['수족관', 1.2, 14, 5, { express: 2, empathy: 1 }, '파란 수조 앞의 두 사람', ['큰 수조 앞에서 말이 없어졌다. 파란빛 때문에 둘 다 다른 사람 같았다.', '펭귄에게 이름을 붙였다. 나올 때는 어느 펭귄인지 못 찾았다.'], '표가 비싸다.'],
    amuse:  ['놀이공원', 2.2, 15, 7, { express: 2, talk: 1 }, '관람차의 작은 창', ['관람차가 꼭대기에서 멈췄다. 고장이었다. 이십 분 동안 할 말을 다 했다.', '무서운 것을 타고 내려와서 안 무서웠다고 했다. 손을 놓는 것을 잊고 있었다.'], '하루 종일, 돈이 많이 든다.'],
    home:   ['집에서 밥 해 먹기', 0.4, 9, 4, { care: 3 }, '냄비 하나와 젓가락 두 벌', ['카레를 끓였다. 삼 인분이 되어서 다음 날에도 만날 이유가 생겼다.', '달걀말이가 스크램블이 되었다. 둘 다 원래 스크램블이었다고 하기로 했다.'], '장을 봐야 한다.']
  };
  const LIKE = ['{q|은} 역에 도착할 때까지 그 이야기만 했다.', '{q|이} 다음 달 달력에 벌써 동그라미를 쳤다.', '{q|이} 이렇게 웃는 것을 처음 보았다.'], DIS = ['{q|은} 하품을 세 번 참았다. 네 번째는 못 참았다.', '{q|은} "재밌었어"라고 했다. 시계를 보면서.', '{q|은} 조금 피곤해 보였다. 다음에는 다른 곳이 나을 것 같다.'];
  const PLACE = {
    plain: ['방과 후의 빈 교실', '퇴근길의 개찰구 앞', '아무 준비 없이, 오늘 그냥.'], letter: ['편지로', '긴 메시지로', '얼굴을 보지 않는다. 거절당해도 덜 아프다.'], roof: ['해 질 녘의 옥상', '강가의 야경 앞', '일부러 불러낸다. 상대도 눈치챈다.'],
    fire: ['불꽃이 터지는 강둑', '불꽃이 터지는 강둑', ''], camp: ['문화제 마지막 밤의 모닥불', '모닥불', ''], eve: ['전구가 켜진 이브의 나무', '전구가 켜진 이브의 나무', '']
  };
  const YES = {
    plain: '{q|에게} 좋아한다고 말했다. {q|은} 가방 끈을 고쳐 매고, 한참 있다가 "나도"라고 했다.', letter: '{q|에게} 편지로 좋아한다고 말했다. 답장은 한 줄이었다. "글씨 못 읽겠어. 직접 말해 줘." 그래서 직접 말했다.', roof: '해가 다 지기 전에 말하려고 했는데 해가 먼저 졌다. 어두워서 얼굴이 안 보였고, "응"이라는 소리만 들렸다.',
    fire: '좋아한다고 말하는 순간 가장 큰 불꽃이 터졌다. {q|이} "뭐라고?" 하고 물었다. 다시 말했다. 이번에는 강둑의 모르는 사람들까지 들었다.', camp: '모닥불이 무너지며 불티가 올랐다. 좋아한다고 말했다. {q|은} 불빛 때문에 얼굴이 빨간 거라고 했다. 불은 거의 꺼져 있었다.', eve: '전구가 한꺼번에 켜지는 순간에 맞춰 말하려고 했는데 일 분 일찍 말해 버렸다. {q|이} "나도"라고 한 뒤에 불이 켜졌다.'
  };
  const CG = { fire: '특별한 그림. 불꽃 아래에서 귀를 가까이 댄 두 사람', camp: '특별한 그림. 모닥불 앞의 두 사람과 올라가는 불티', eve: '특별한 그림. 막 불이 켜진 나무와 두 사람의 입김' };

  function make(h) {
    const { R, clamp, chance, pick, int, weighted, josa, living, byC, partnerOf, crushes, age, abil, edge, raise, logistic, ask, pair, SC } = h;
    const lv = S => S.lv || (S.lv = { did: {}, dates: [], conf: [] }), kid = S => age(S) < 18, month = S => (S.birthMonth - 1 + S.age) % 12 + 1;
    const typeOf = p => p.ty || (p.ty = Object.keys(TYPE)[(p.id * 7 + (p.g === 'f' ? 1 : 3)) % 6]), T = p => TYPE[typeOf(p)];
    const face = (p, S) => { const t = T(p).tn; return p.met >= 216 ? T(p).ad : S && age(S) >= 19 ? t + ((t.charCodeAt(t.length - 1) - 0xAC00) % 28 ? '이었던 사람' : '였던 사람') : t; }, say = (t, q) => t.replace(/\{q(?:\|([^}]+))?\}/g, (_, j) => j ? josa(q.name, j) : q.name);
    const near = (p, x) => { p.c = clamp(p.c + x, 0, 100); }, calm = (p, x) => { p.sulk = clamp((p.sulk || 0) + x, 0, 100); }, by = (S, id) => S.people.find(p => p.id === +id), sweet = p => p && p.alive && /crush|partner/.test(p.role);
    const loves = S => { const p = partnerOf(S); return p ? [p] : byC(crushes(S)); }, once = (S, k) => !lv(S).did[k] && (lv(S).did[k] = 1);
    const deep = (S, p) => p.role === 'partner' && p.c >= RULE.stage.deep && S.age - (p.since || S.age) >= RULE.stage.deepAfter;
    const stage = (S, p) => p.role === 'crush' ? (p.c < RULE.stage.some ? 0 : 1) : p.wed ? 4 : deep(S, p) ? 3 : 2;
    const mean = (S, w) => { let k = 0, t = 0; for (const id in w) { k += w[id] * abil(S, id); t += w[id]; } return k / t; };
    const fits = (S, p) => mean(S, T(p).need) >= RULE.need[kid(S) ? 'teen' : 'adult'], checks = (S, p) => [fits(S, p), p.memo > 0];

    /* 처음 만나는 날. 내가 있는 곳에 따라 어떤 사람을 만나는지가 달라진다 */
    function meet(S, q) {
      const k = kid(S), c = S.club, w = { ace: k && SC.conds.sporty(S) ? 4 : 1.4, leader: c === 'council' && k ? 4 : S.study > 55 ? 2.4 : 1.2, artist: k && /art|drama|brass/.test(c || '') ? 4 : 1.3, worker: S.last && S.last.arbeit ? 5 : k ? 0.0001 : 1.6, quiet: 1.6, joker: 1.6 };
      for (const p of S.people) if (p.ty && (sweet(p) || p.role === 'ex')) w[p.ty] *= 0.4; // 겪어 본 성향은 덜 나온다
      q.ty = weighted(S, Object.entries(w).map(([id, x]) => ({ id, w: x }))).id; q.sulk = 0; if (k && q.ty === 'artist' && age(S) >= 14) q.b = int(S, 4, 12);
      const m = T(q).meet; return k ? [m[0], say(m[1], q), 1] : [m[2], say(m[3], q), 1];
    }
    function hit(S, bad, cause) { const H = RULE.heart, lt = cause === 'letter'; const x = cause === 'breakup' ? H.breakup : lt ? H.letter : H.mind; S.mind = Math.max(Math.min(S.mind, H.floor), S.mind - x * (kid(S) ? 1 : H.adult)); S.heart = { until: S.age + int(S, H.min, H.max), push: 0 }; }
    const odds = (S, q, place) => { const Q = RULE.tell; return clamp(logistic((q.c + edge(S, 'confess') - Q.mid) / Q.wide) - checks(S, q).filter(x => !x).length * Q.miss + RULE.place[place] - (q.sulk || 0) * Q.sulk, 0.03, 0.97); };
    function tell(S, q, place) {
      raise(S, 'express', 1.5);
      if (chance(S, odds(S, q, place))) {
        const B = []; pair(S, q, B); q.sulk = 0; q.told = place; let img = '나란히 놓인 신발 두 켤레'; if (CG[place]) { S.glow = S.age + RULE.glow.months; S.mind += 6; near(q, 6); img = CG[place]; }
        return { img, text: say(YES[place], q) + (B[1] ? ' ' + B[1][1] : ''), rank: CG[place] ? '그날 밤' : undefined };
      }
      const why = q.sulk > 40 ? '"요즘 연락도 잘 안 했잖아."' : q.c < RULE.stage.some ? '"아직 잘 모르겠어. 서로를."' : !fits(S, q) ? '"좋은 사람인 건 아는데…" 그 뒤는 말하지 않았다.' : '"미안해."';
      hit(S, true, place); const stay = chance(S, R.some.toFriend); if (stay) { q.role = 'friend'; q.ref = null; } else { q.alive = false; q.lost = true; }
      return { failed: true, img: '혼자 내려가는 계단', text: say(`{q|에게} 좋아한다고 말했다. ${why} `, q) + (stay ? '친구로 지내기로 했다. ' : '그 뒤로는 멀리서 인사만 했다. ') + '집까지 걸었다. 두 정거장을 더 걸었다.' };
    }

    /* 한 달마다 */
    function step(S, n, B) {
      if (S.dead || age(S) < 12) return; const L = loves(S), a = age(S), m = month(S), k = kid(S), b = S.sc && S.sc.button;
      if (S.heart) { const H = RULE.heart, x = ['move', 'club', 'arbeit', 'hobby', 'skill', 'over'].filter(id => n[id]);
        for (const id of x) { const g = id === 'hobby' ? R.ability.hobby[S.hobbyId] : id === 'club' ? R.ability.club[S.club] : R.ability.acts[id]; for (const s in g || {}) raise(S, s, g[s] * Math.sqrt(n[id]) / 12 * H.push); S.heart.push += n[id]; } // 오기: 평소 몫에 절반을 더 얻는다
        if (S.school) S.study -= H.study;
        if (S.age >= S.heart.until) { const win = S.heart.push >= H.need; S.mind += win ? 12 : 5; S.heart = null; B.push(win ? ['닳은 운동화 또는 굳은살', '울 것 같은 날마다 몸을 움직이고 손을 움직였다. 어느 날 거울을 보니 어깨가 조금 달라져 있었다. 오기도 힘이었다.', 1] : ['걷은 커튼', '아침에 일어나서 그 사람 생각을 하지 않은 것을 점심에 알았다.', 0]); } }
      if (S.glow > S.age) S.mind += RULE.glow.mind; if (b && b.ok && b.love && a >= 18 && a < 26) S.mind += 0.3; // 단추를 가진 사람은 스무 살 무렵을 조금 덜 외롭게 지난다
      const seat = S.sc && S.sc.seat && S.sc.seat.until > S.age && S.sc.seat.pid;
      for (const p of L) {
        const Y = T(p), K = RULE.sulk, t = p.role === 'crush' ? n['love:' + p.id] || 0 : n.partner || 0, s = stage(S, p);
        if (!p.wed) { if (t || p.datedAt >= S.age - 1 || seat === p.id) { p.idle = 0; const st = p.role === 'partner' && S.age - Math.max(p.datedAt || 0, p.since) > K.dull; calm(p, st ? K.stale : -(t ? K.ease * Math.sqrt(t) : K.rest)); } // 곁에 있어도 넉 달 넘게 어디에도 안 가면 서운해한다 else { p.idle = (p.idle || 0) + 1; if (p.idle > K.after) calm(p, (p.role === 'crush' ? K.crush : K.lover) * (p.vow ? 0.5 : 1)); } near(p, -(p.sulk || 0) / 60);
          if (p.role === 'partner' && p.met < 216 && S.region !== S.homeRegion) { calm(p, K.far * (p.vow ? 0.5 : 1)); if (!p.far) { p.far = 1; B.push(['야간 버스 시간표', say('{q|과} 다른 고장에서 살게 되었다. 야간 버스는 일곱 시간 걸린다. 전화를 끊는 사람이 늘 늦게 끊었다.', p), 1]); } } }
        const f = RULE.buff * [0, 0.4, 1, 1.5, 1][s]; if (f) { for (const u of Y.up) raise(S, u, f);
          if (p.ty === 'leader') { if (S.school) S.study += 0.3 * f / RULE.buff; } if (p.ty === 'ace') S.health += 0.15 * f / RULE.buff; if (p.ty === 'quiet') S.mind += 0.35 * f / RULE.buff; if (p.ty === 'joker') { S.mind += 0.2 * f / RULE.buff; S.friendPt += 0.01; } if (p.ty === 'artist') S.hobbyPt += 0.03 * f / RULE.buff; if (p.ty === 'worker' && n.arbeit) S.money += 0.25 * f / RULE.buff; }
        if (p.ty === 'leader' && !p.memo && S.school && S.sc && S.sc.rank <= RULE.need.rank && (m === 7 || m === 12)) { p.memo = 1; near(p, 8); B.push(['등수표 앞의 두 이름', say('등수표에서 {q}의 이름 가까이에 내 이름이 있었다. {q|이} 손가락으로 두 이름 사이를 재 보고 "이만큼 남았네"라고 했다.', p), 1]); }
        if (p.role === 'crush' && p.sulk >= 40 && !p.cold) { p.cold = 1; B.push(['짧아진 답장', say('{q}의 답장이 짧아졌다. "응." 마침표가 있었다.', p), 0]); } if (p.sulk < 20) p.cold = 0;
        if (p.role === 'partner' && !p.wed) {
          if ((p.sulk >= K.end || p.sulk >= K.fight && p.fights >= K.fights) && chance(S, K.endP)) { p.role = 'ex'; hit(S, 1, 'breakup'); S.mind -= 6; B.push(['돌려받은 우산 하나', say('{q|이} 헤어지자고 했다. "싸울 때가 나았어. 지금은 네가 어디 있는지도 모르겠어."', p), 1]); continue; }
          if (p.sulk >= K.fight && S.age - (p.fought || -99) >= 6 && !S.queue.length) { p.fought = S.age; p.fights = (p.fights || 0) + 1; ask(S, 'quarrel'); }
          else if (deep(S, p) && !p.vow && once(S, 'vow' + p.id) && !S.queue.length) ask(S, 'vow');
        }
      }
      if (lv(S).tick !== S.age) { lv(S).tick = S.age; season(S, m, k, L, B); }
    }
    function season(S, m, k, L, B) {
      const d = lv(S).did, p = L[0], sw = L.filter(x => !x.wed), free = !S.queue.some(x => /summer|xmas|memo/.test(x));
      const often = id => { if (!sw.length) return false; if (k) return true; const key = id + sw[0].id; if ((d[key] || 0) >= 2 || (d[id] || 0) >= 6) return false; d[key] = (d[key] || 0) + 1; d[id] = (d[id] || 0) + 1; return true; }; // 어른은 한 사람과 두 번, 평생 여섯 번까지만 멈춘다
      if (free) for (const q of sw) { const M = T(q).memo, mm = q.role === 'crush' && !q.memo && q.c >= 34 && (k ? M.tm : M.am); if (mm === m && (k ? M.t : M.a)) { lv(S).memo = q.id; ask(S, 'memo'); break; } }
      if (m === 8 && age(S) >= 13) { if (often('su')) ask(S, 'summer'); else if (!p && age(S) < 40 && once(S, 'y' + Math.floor(S.age / 12)) && (k || S.last && S.last.love) && chance(S, RULE.solo)) h.spark(S, B, ['불꽃놀이가 끝난 강둑', '불꽃이 끝나고 모두 일어나는데 {q|만} 앉아서 연기를 보고 있었다. 옆에 앉아도 되느냐고 물었다.']); }
      if (m === 12 && often('xm')) ask(S, 'xmas');
      if (m === 2 && p && (k || !p.wed) && p.c >= 38 && (k || !p.choco || p.role === 'crush')) { p.choco = (p.choco || 0) + 1; S.health = clamp(S.health + 14, 0, 98); S.mind += 5; calm(p, -8); near(p, 3);
        B.push([p.role === 'crush' ? '책상 서랍 속의 작은 상자' : '모양이 고르지 않은 초콜릿', say(p.role === 'crush' ? '이월 십사 일, {q|이} 작은 상자를 내밀었다. "의리야." 의리라고 하기에는 리본을 세 번 고쳐 묶은 자국이 있었다. 하나를 먹었더니 겨우내 무겁던 몸이 풀렸다.' : '{q|이} 직접 만든 초콜릿을 주었다. 모양이 전부 달랐다. 가장 못생긴 것이 가장 맛있었다. 삼월에는 사탕으로 갚았다.', p), p.choco === 1 ? 1 : 0]); }
      if (p && p.role === 'partner' && !p.wed && S.age - p.since === 12) { near(p, 4); B.push(['달력의 작은 동그라미', say('{q|과} 사귄 지 일 년이 되었다. 처음 갔던 곳에 다시 갔다. 그때는 무슨 말을 했는지 서로 다르게 기억하고 있었다.', p), 1]); }
    }

    /* 갈림길 */
    const nowDate = S => by(S, lv(S).dates[0]), nowTell = S => by(S, lv(S).conf[0]), W = S => partnerOf(S);
    const open = (S, p, id) => { const s = stage(S, p); return id === 'home' ? S.indep && s >= 2 : /aqua|amuse/.test(id) ? s >= 1 : true; };
    const goers = (S, x) => loves(S).filter(p => !p.wed).slice(0, 3).map(p => ({ id: 'go' + p.id, label: `${josa(p.name, '과')} ${x}`, desc: p.sulk > 40 ? '요즘 답장이 짧다.' : p.role === 'crush' ? '용기를 내서 물어본다.' : '벌써 기다리고 있다.' }));
    const forks = {
      date: S => { const p = nowDate(S), seen = p.likes || {}, Y = T(p); return { img: `약속 장소에 먼저 와 있는 ${p.name}`, title: `${josa(p.name, '과')} 보내는 하루`, text: p.sulk > 40 ? '오랜만이었다. 인사가 조금 딱딱했다. 어디로 갈까.' : '주말이 하루 비었다. 어디로 갈까.',
        options: Object.entries(DATE).filter(([id]) => open(S, p, id)).map(([id, D]) => ({ id, label: D[0], desc: `${D[7]}${D[1] ? ` ${Math.round(D[1] * 10000).toLocaleString('en-US')}엔.` : ''}${seen[id] ? (seen[id] > 0 ? ' 지난번에 좋아했다.' : ' 지난번에 심심해했다.') : ''}`, off: S.money < D[1] && D[1] > 0 })) }; },
      confess: S => { const p = nowTell(S), k = kid(S) ? 0 : 1, m = month(S); return { img: '주머니 속에서 접었다 편 쪽지', title: '어디에서 말할까', text: say(p.sulk > 40 ? '{q|에게} 말하기로 했다. 요즘은 답장이 짧다. 좋은 때인지는 모르겠다.' : '{q|에게} 말하기로 했다. 말은 정했는데 장소를 정하지 못했다.', p), options: ['plain', 'roof', 'letter'].map(id => ({ id, label: PLACE[id][k], desc: PLACE[id][2] })).concat({ id: 'wait', label: '때를 기다린다', desc: m > 8 && m < 12 ? '곧 이브다.' : m <= 8 && m > 3 ? '여름에는 불꽃놀이가 있다.' : '아직 겨울이다. 서두르지 않는다.' }) }; },
      moment: S => { const x = lv(S).mo, p = by(S, x.id); return { img: { fire: '강 건너에서 올라가는 첫 불꽃', camp: '운동장 한가운데의 모닥불', eve: '불이 켜지기 직전의 큰 나무' }[x.at], title: { fire: '불꽃이 터지기 전에', camp: '모닥불', eve: '이브의 나무 아래' }[x.at], text: say({ fire: '{q|이} 강 건너를 보고 있다. 다음 불꽃까지 조용하다.', camp: '문화제가 끝났다. {q|이} 옆에서 불을 보고 있다. 음악이 느린 곡으로 바뀌었다.', eve: '{q|과} 큰 나무 아래에 섰다. 여섯 시가 되면 전구가 켜진다. 일 분 남았다.' }[x.at], p), options: [{ id: 'say', label: '좋아한다고 말한다', desc: '이런 밤은 일 년에 한 번이다.' }, { id: 'hold', label: '말하지 않는다', desc: '지금 이대로도 좋다.' }] }; },
      memo: S => { const p = by(S, lv(S).memo), M = T(p).memo[kid(S) ? 't' : 'a']; return { img: M[6], title: M[0], text: say(M[1], p), options: [{ id: 'yes', label: M[2], desc: M[3] }, { id: 'no', label: M[4], desc: M[5] }] }; },
      summer: S => ({ img: '제등이 줄지어 걸린 강가 길', title: '여름 축제', text: '강가에 노점이 늘어섰다. 여덟 시에 불꽃놀이가 있다.', options: [...goers(S, '유카타를 입고 간다').map(o => Object.assign(o, { off: S.money < RULE.summer.cost, desc: `${o.desc} 유카타와 노점에 2만 엔.` })), { id: 'work', label: '노점에서 볶음면을 굽는다', desc: '하룻밤 벌이가 좋다. 같이 가자던 말에는 답하지 못한다.' }, { id: 'stay', label: '창문으로 소리만 듣는다', desc: '사람이 많은 곳은 피곤하다.' }] }),
      xmas: S => { const w = loves(S).find(p => p.ty === 'worker' && !p.memo && p.role === 'crush'); return { img: '전구가 감긴 역 앞의 나무', title: '크리스마스 이브', text: '케이크 가게 앞에 줄이 길다. 저녁이 비어 있다.', options: [...goers(S, '나무를 보러 간다').map(o => Object.assign(o, { off: S.money < RULE.eve.cost, desc: `${o.desc} 작은 선물에 1만 5천 엔.` })), { id: 'work', label: w ? `${josa(w.name, '과')} 이브 근무를 선다` : '이브 근무를 대신 선다', desc: w ? '빨간 모자를 써야 한다.' : '수당이 붙는다.' }, { id: 'home', label: '집에서 케이크를 먹는다', desc: '딸기가 네 개 올라간 것.' }] }; },
      quarrel: S => { const p = W(S); return { img: '사이에 빈자리를 하나 둔 두 사람', title: '다툼', text: say('{q|이} 말했다. "내가 먼저 연락 안 하면 우리 한 달도 안 보겠더라."', p), options: [{ id: 'sorry', label: '변명하지 않고 사과한다', desc: '다음 주말을 통째로 비운다.' }, { id: 'why', label: '왜 바빴는지 다 말한다', desc: '알아줄지도, 더 화낼지도 모른다.' }, { id: 'back', label: '나도 서운했다고 말한다', desc: '쌓인 것은 서로 있다.' }, { id: 'end', label: '여기까지 하자고 한다', desc: '돌이킬 수 없다.' }] }; },
      vow: S => { const p = W(S), k = kid(S); return { img: '같은 열쇠고리 두 개', title: '약속', text: say(k ? '{q|이} 물었다. "졸업해도 우리, 이대로일까?"' : '{q|이} 물었다. "십 년 뒤에도 이 가게에 올까, 우리?"', p), options: [{ id: 'yes', label: '그러자고 약속한다', desc: '지키지 못할 수도 있는 말이다.' }, { id: 'now', label: '지금이 좋다고 말한다', desc: '거짓말은 하지 않는다.' }] }; }
    };
    const chain = (S, q, at) => { if (q.role === 'crush' && q.c >= 38) { lv(S).mo = { id: q.id, at }; ask(S, 'moment', true); } };
    const others = (S, q) => { for (const o of crushes(S)) if (o !== q) calm(o, RULE.sulk.rival); };
    const resolve = {
      date: (S, o) => { const L = lv(S), p = nowDate(S), D = DATE[o], Y = T(p), like = Y.like.includes(o), dis = Y.dis.includes(o); L.dates.shift(); if (L.dates.length) ask(S, 'date', true);
        const again = p.lastPlace === o; near(p, D[2] * (like ? RULE.like : dis ? RULE.dislike : 1) * (again ? RULE.repeat : 1) * (p.wed ? 0.5 : 1)); calm(p, -RULE.sulk.date); p.datedAt = S.age; p.lastPlace = o; p.dates = (p.dates || 0) + 1; p.know = Math.min(3, (p.know || 0) + 1); (p.likes = p.likes || {})[o] = like ? 1 : dis ? -1 : p.likes[o] || 0;
        S.money -= D[1]; S.health -= o === 'amuse' ? 3 : 1.5; S.mind += D[3] * (dis ? 0.4 : 1); for (const id in D[4]) raise(S, id, D[4][id]); if (p.role === 'crush') others(S, p);
        const hint = p.know === 1 ? ` 돌아오는 길에 {q|은} ${Y.hint}.` : p.know === 2 && !p.memo && p.role === 'crush' ? ` {q|은} 요즘 ${Y.memoHint}.` : '';
        return { img: D[5], text: say(D[6][p.dates % 2] + ' ' + (like ? pick(S, LIKE) : dis ? pick(S, DIS) : '') + hint, p).replace(/ +/g, ' ').trim(), big: p.dates === 1 }; },
      confess: (S, o) => { const L = lv(S), q = nowTell(S); L.conf.shift(); if (L.conf.length) ask(S, 'confess', true); if (o === 'wait') return { img: '다시 접은 쪽지', text: say('오늘은 말하지 않았다. {q|은} "할 말 있었어?"라고 물었다. 없다고 했다.', q), big: false }; return tell(S, q, o); },
      moment: (S, o) => { const x = lv(S).mo, q = by(S, x.id); if (o === 'hold') { near(q, 3); S.mind += 2; return { img: '말없이 앉은 두 사람의 등', text: '말하지 않았다. 대신 끝날 때까지 옆에 있었다. 집에 와서 천장을 보며 그 문장을 소리 내어 연습했다.', big: false }; } return tell(S, q, x.at); },
      memo: (S, o) => { const p = by(S, lv(S).memo), M = T(p).memo[kid(S) ? 't' : 'a']; if (o === 'no') { calm(p, 10); p.memo = 0; return { img: '보낸 뒤에 다시 읽은 메시지', text: say('"힘내"라고 보냈다. {q|은} 고맙다는 그림을 하나 보냈다. 그 뒤로 그 이야기는 나오지 않았다.', p), big: false }; } p.memo = 1; near(p, 9); calm(p, -20); S.health -= 1; return { img: M[6], text: say(M[7], p) }; },
      summer: (S, o) => { const wk = o === 'work'; if (!o.startsWith('go')) { for (const p of loves(S)) calm(p, wk ? 20 : 9); if (wk) { S.money += RULE.summer.wage; raise(S, 'money', 2); return { img: '철판 위의 볶음면과 땀', text: '볶음면을 삼백 그릇 구웠다. 불꽃은 소리로만 들었다. 봉투는 두꺼웠고, 휴대폰에는 읽지 않은 메시지가 하나 있었다.', big: false }; } S.mind += 1; return { img: '창틀에 놓인 수박 한 조각', text: '창문으로 소리만 들었다. 소리가 빛보다 늦게 오는 것을 세었다.', big: false }; }
        const q = by(S, o.slice(2)); S.money -= RULE.summer.cost; near(q, 9); calm(q, -30); others(S, q); S.mind += 3; q.datedAt = S.age; chain(S, q, 'fire'); return { img: '유카타 소매와 사과 사탕', text: say(q.role === 'crush' ? '{q|은} 유카타 띠가 자꾸 풀린다고 했다. 사과 사탕을 하나 사서 번갈아 들었다. 강둑에 자리를 잡았다.' : '{q|과} 작년과 같은 자리를 찾았다. 금붕어 건지기에서 한 마리도 못 건졌는데 주인이 두 마리를 주었다. 불꽃이 끝나고도 한참 앉아 있었다.', q).replace('작년과 같은 자리를 찾았다', once(S, 'fs' + q.id) ? '강둑에 자리를 잡았다' : '작년과 같은 자리를 찾았다'), big: q.role !== 'crush' }; },
      xmas: (S, o) => { if (o === 'work') { const w = loves(S).find(p => p.ty === 'worker' && !p.memo && p.role === 'crush'); S.money += RULE.eve.wage; for (const p of loves(S)) if (p !== w) calm(p, 18); if (w) { w.memo = 1; near(w, 11); calm(w, -30); return { img: '빨간 모자를 쓴 두 점원', text: say('{q|과} 빨간 모자를 쓰고 이브를 보냈다. 자정에 팔다 남은 케이크를 창고에서 나눠 먹었다. 초는 하나, 포크는 나무젓가락이었다.', w) }; } return { img: '자정의 텅 빈 가게', text: '이브 근무를 대신 섰다. 케이크를 아흔 개 팔았다. 집에 가는 길에 휴대폰을 켜기가 조금 무서웠다.', big: false }; }
        if (o === 'home') { S.mind += 3; for (const p of living(S, 'mother', 'father', 'sib')) near(p, 2); for (const p of loves(S)) calm(p, 9); return { img: '딸기가 네 개 올라간 케이크', text: '집에서 케이크를 먹었다. 딸기 하나를 누가 먹느냐로 한참 양보하다가 넷으로 잘랐다.', big: false }; }
        const q = by(S, o.slice(2)); S.money -= RULE.eve.cost; near(q, 9); calm(q, -30); others(S, q); S.mind += 3; q.datedAt = S.age; chain(S, q, 'eve'); return { img: '리본이 비뚤어진 작은 선물', text: say(q.role === 'crush' ? '{q|에게} 장갑을 주었다. {q|이} 준 것도 장갑이었다. 한 짝씩 바꿔 꼈다.' : '{q|과} 선물을 바꿨다. 가격표를 떼지 않은 쪽은 이쪽이었다. 둘 다 못 본 척했다.', q), big: q.role !== 'crush' }; },
      quarrel: (S, o) => { const p = W(S); if (o === 'end') { p.role = 'ex'; hit(S, 1, 'breakup'); return { img: '각자의 방향으로 가는 전철', text: say('여기까지 하자고 말했다. {q|은} 고개를 끄덕이고 "우산 돌려줄게"라고 했다. 비는 오지 않았다.', p) }; }
        if (o === 'sorry') { calm(p, -45); near(p, 3); S.mind -= 2; p.datedAt = S.age; return { img: '일정을 전부 지운 주말', text: say('사과했다. {q|은} "말로만"이라고 했다. 그래서 주말을 통째로 비웠다. 일요일 밤에야 {q|이} 웃었다.', p) }; }
        if (chance(S, clamp(0.5 + (abil(S, o === 'why' ? 'talk' : 'empathy') - 45) / 70, 0.15, 0.9))) { calm(p, -55); near(p, 6); raise(S, 'empathy', 2); return { img: '새벽까지 켜져 있던 전화', text: say(o === 'why' ? '왜 바빴는지 처음부터 말했다. {q|은} 끝까지 듣고 "그걸 왜 이제 말해"라고 했다. 화난 목소리가 아니었다.' : '나도 서운했다고 말했다. 하나씩 번갈아 말했다. 다섯 개쯤에서 둘 다 웃음이 났다.', p) }; }
        calm(p, 12); near(p, -7); S.mind -= 6; return { failed: true, img: '먼저 끊긴 전화', text: say(o === 'why' ? '왜 바빴는지 말했다. {q|은} "알아, 다 중요하지"라고 했다. 거기에 자기가 없다는 뜻이었다.' : '나도 서운했다고 말했다. {q|은} "그럼 왜 만나?"라고 했다. 대답할 말을 전철 안에서 찾았다.', p) }; },
      vow: (S, o) => { const p = W(S); if (o === 'yes') { p.vow = 1; near(p, 5); S.mind += 5; return { img: '손가락을 건 두 손', text: say('그러자고 약속했다. {q|은} 손가락을 걸고도 도장까지 찍어야 한다고 했다. 열쇠에 같은 고리를 달았다.', p) }; } near(p, -1); raise(S, 'trust', 2); return { img: '잠깐 말이 끊긴 테이블', text: say('지금이 좋다고 말했다. {q|은} 잠깐 생각하더니 "그것도 괜찮은 대답이네"라고 했다.', p), big: false }; }
    };
    const still = { date: S => { const L = lv(S); L.dates = L.dates.filter(id => sweet(by(S, id))); return L.dates.length; }, confess: S => { const L = lv(S); L.conf = L.conf.filter(id => { const p = by(S, id); return p && p.alive && p.role === 'crush'; }); return L.conf.length && !W(S); },
      moment: S => { const x = lv(S).mo, p = x && by(S, x.id); return p && p.alive && p.role === 'crush' && !W(S); }, memo: S => sweet(by(S, lv(S).memo || 0)), summer: S => loves(S).some(p => !p.wed), xmas: S => loves(S).some(p => !p.wed), quarrel: S => W(S) && !W(S).wed, vow: S => W(S) && !W(S).wed };
    const plans = (S, P) => { for (const p of loves(S)) P('date:' + p.id, 1, `${josa(p.name, '과')} ${p.wed ? '둘이 외출하기' : '데이트하기'}`, p.wed ? '아이 이야기는 하지 않기로 한다' : p.sulk > 40 ? '오래 못 봤다. 답장이 짧다' : '어디로 갈지는 그날 고른다'); };
    function run(S, id) { const [k, x] = id.split(':'), L = lv(S); if (k === 'date' && sweet(by(S, x))) { L.dates.push(+x); ask(S, 'date'); } if (k === 'confess' && by(S, x)) { L.conf.push(+x); ask(S, 'confess'); } }
    const camp = S => { const q = byC(crushes(S))[0]; if (q && !W(S)) chain(S, q, 'camp'); };

    /* 화면용. 숫자 대신 말로. 데이트를 해야 바라는 것을 알게 된다 */
    function card(S, p) {
      const Y = T(p), s = stage(S, p), kn = p.know || 0, w = p.sulk || 0, likes = Object.entries(p.likes || {}).filter(x => x[1]);
      return { id: p.id, name: p.name, who: face(p, S), stage: ['눈길', '썸', '연인', '깊은 연인', '부부'][s], step: s, mood: p.wed ? '' : w < 15 ? '서운한 것이 없다' : w < 35 ? '조금 심심해한다' : w < 55 ? '답장이 짧다' : w < 80 ? '많이 서운해한다' : '마음이 떠나려 한다', sulk: Math.min(4, Math.floor(w / 20)), fun: s ? Y.fun : '',
        want: p.role === 'crush' ? [{ t: kn > 0 ? Y.hint : '무엇을 좋아하는 사람인지 아직 모른다', ok: kn > 0 && fits(S, p), fit: 1 }, { t: p.memo ? '잊지 못할 하루를 함께 보냈다' : kn > 1 ? Y.memoHint : '', ok: p.memo > 0 }].filter(x => x.t) : [], good: likes.filter(x => x[1] > 0).map(x => DATE[x[0]][0]), bad: likes.filter(x => x[1] < 0).map(x => DATE[x[0]][0]), dates: p.dates || 0, told: p.told && CG[p.told] ? CG[p.told] : null, vow: p.vow };
    }
    const cards = S => loves(S).map(p => card(S, p));
    const propose = S => { const p = W(S); return p ? (p.vow ? RULE.vow : 0) - (p.sulk || 0) * 0.15 : 0; };
    const thaw = S => { const p = W(S); return p && S.sc && S.sc.button && S.sc.button.pid === p.id ? -0.5 : 0; }; // 단추를 나눈 사람과는 쉽게 헤어지지 않는다
    return { RULE, step, forks, resolve, still, plans, run, meet, camp, cards, face, stage: S => { const L = loves(S); return L.length ? Math.max(...L.map(p => stage(S, p))) : -1; }, propose, thaw, tell, ready: (S, p) => checks(S, p).filter(x => !x).length < 2 || p.c > 48, hit, typeOf };
  }
  return { make, TYPE, DATE };
})();
if (typeof module !== 'undefined') module.exports = ROMANCE;
