'use strict';
/* 어느 인생 — 규칙 파일.
   여기 있는 숫자는 전부 "임시 규칙"이다. 이 파일만 고쳐도 게임이 바뀐다.
   [통계] 표시는 공개 통계에서 가져온 값, [가정] 표시는 돌아가게 하려고 넣은 값.
   돈 단위는 만 엔, 물가는 2024~2025년에 멈춰 있다고 본다. */
const RULES = {
  /* 1. 인생 단계. 한 턴은 어느 나이에나 한 달. cap = 하루의 칸 수,
        scene·event = 1년에 평상시 장면과 우연한 일이 몇 번쯤 나오는가. [가정]
        glide = 일이 생겨도 멈추지 않고 이만큼(달)을 한 번에 넘기고, 그동안의 일을 모아서 보여 준다.
        소학생, 십대, 청년은 생일이 아니라 그 나이가 된 뒤의 4월(입학·졸업)에 바뀐다. */
  stages: [
    { id: 'baby',   name: '젖먹이',       from: 0,  months: 1, cap: 3,  glide: 36, scene: 0.7, event: 0.35 },
    { id: 'infant', name: '유아',         from: 3,  months: 1, cap: 4,  glide: 24, scene: 0.7, event: 0.35 },
    { id: 'child',  name: '소학생',       from: 6,  months: 1, cap: 10, scene: 2,   event: 0.9, april: true },
    { id: 'teen',   name: '십대',         from: 12, months: 1, cap: 12, scene: 3, event: 3, april: true },
    { id: 'youth',  name: '청년',         from: 18, months: 1, cap: 12, scene: 3.2, event: 3.2, april: true },
    { id: 'adult',  name: '장년',         from: 30, months: 1, cap: 12, scene: 2.2, event: 2.6 },
    { id: 'middle', name: '중년',         from: 45, months: 1, cap: 12, scene: 1,   event: 0.7 },
    { id: 'old',    name: '노년',         from: 65, months: 1, cap: 12, scene: 1,   event: 0.7 },
    { id: 'late',   name: '만년',         from: 80, months: 1, cap: 10, scene: 1,   event: 0.7 }
  ],
  runMax: 12,                                  // "일이 생길 때까지"가 한 번에 넘기는 최대 달 수 [가정]
  again: { propose: 6, trip: 6, jobchange: 6 }, // 같은 계획을 다시 꺼낼 수 있을 때까지의 달 수 [가정]

  /* 2. 피할 수 없는 시간 (칸) [가정] */
  fixed: { school: 5, univ: 4, senmon: 5, club: 2, commute: 1, care: 3, hospital: 1,
           baby: 3, toddler: 2, pupil: 1, extraKid: 1 },

  /* 3. 시간을 쓰는 일. cost = 한 칸에 1년 동안 드는 돈(어른일 때만 냄), max = 최대 칸 수 [가정] */
  acts: {
    play:    { cat: '놀이',        max: 4, cost: 0 },
    nap:     { cat: '쉼',          max: 3, cost: 0 },
    book:    { cat: '배움',        max: 3, cost: 0 },
    study:   { cat: '배움',        max: 5, cost: 0 },
    club:    { cat: '좋아하는 것', max: 3, cost: 0 },
    juku:    { cat: '배움',        max: 2, cost: 0 },
    arbeit:  { cat: '일',          max: 4, cost: 0 },
    over:    { cat: '일',          max: 4, cost: 0 },
    skill:   { cat: '배움',        max: 3, cost: 6 },
    hobby:   { cat: '좋아하는 것', max: 5, cost: 7 },
    friend:  { cat: '친구',        max: 4, cost: 9 },
    love:    { cat: '사랑',        max: 3, cost: 8 },
    partner: { cat: '사랑',        max: 4, cost: 9 },
    family:  { cat: '부모와 형제', max: 4, cost: 3 },
    kid:     { cat: '아이',        max: 5, cost: 4 },
    grand:   { cat: '손주',        max: 4, cost: 6 },
    move:    { cat: '몸',          max: 3, cost: 3 },
    rest:    { cat: '쉼',          max: 4, cost: 0 },
    town:    { cat: '동네',        max: 2, cost: 1 }
  },

  /* 4. 몸과 마음(pull은 1년 기준). 매달 '지금 생활이 향하는 값'으로 조금씩 끌려간다.
        칸의 효과는 제곱근이라 한곳에 몰아 쓸수록 덜 는다. [가정] */
  body:  { base: 88, ageFrom: 25, agePerYear: 0.62, move: 7, rest: 3, over: -4.5, work: -1.2, pull: 0.35 },
  mind:  { base: 40, rest: 6, play: 10, hobby: 8, friend: 6, move: 2, town: 3, love: 1,
           over: -5, work: -1.6, study: -2, debt: -14, bond: 0.17, lonely: -10, pull: 0.55 },
  /* 관계: 함께 쓴 칸만큼 가까워지고, 두면 멀어진다 [가정] */
  bond:  { gain: 26, pull: 0.42, home: 30,
           floor: { mother: 24, father: 18, gran: 20, sib: 14, friend: 4, partner: 8, child: 22, grandchild: 12, crush: 19, colleague: 24 },
           crushPull: 2.2 },   // 썸은 다른 관계보다 빨리 달아오르고 빨리 식는다
  skillUp: { learn: 5, arbeit: 2, over: 1.8, job: 3.6, senmon: 5 },   // 1년에 느는 일솜씨
  study: { base: 22, study: 17, juku: 13, book: 12, talent: 24, pull: 0.45 },

  /* 5. 학교 [통계: 국립대 표준액 / 사립대 2023년도 평균] */
  tuition: {
    national: { enter: 28.2, year: 53.6 },
    private:  { enter: 24.1, year: 112.4 },   // 수업료 95.9 + 시설비 16.5
    senmon:   { enter: 20, year: 105 }        // [가정]
  },
  exam: { shingaku: 58, normal: 34, technical: 24, national: 66, private: 46, senmon: 22, spread: 7 }, // [가정]

  /* 태생 [전부 가정]. p = 태어날 확률(%). bar = 집안이 바라는 성적(크면서 올라간다), strain = 못 미친 만큼 마음에 얹히는 무게, strainMax = 그 한도, heavy = 집안의 일을 할 때 마음에 얹히는 무게
     juken = 명문 소학교에 붙을 확률, inner = 그 학교에서 그대로 올라가는 데 필요한 성적 [고등학교, 대학], alum = 동창 덕에 대기업에 뽑힐 때 더하는 점수
     cold = 정략결혼 초기에 두 사람 사이가 먼 정도(10년에 걸쳐 옅어진다). match = 1년에 혼담이 오는 정도, cut = 몇 번 거절하면 집에서 밀려나는가, fall = 1년에 집안이 무너지거나 추문이 터질 확률 [평소, 불황], will = 물려주는 재산, cutWill = 밀려난 뒤에 남는 몫 */
  origin: {
    p: { plain: 92, zaibatsu: 4, politic: 4 }, bar: { zaibatsu: 58, politic: 55, eased: 40, elite: 44 }, strain: 0.5, strainMax: 11, heavy: 6,
    juken: { zaibatsu: 0.88, politic: 0.8, plain: 0.3 }, inner: [38, 46], alum: 12,
    match: 0.55, cut: 3, gift: 600, cold: 26, fall: { zaibatsu: [0.004, 0.02], politic: [0.01, 0.01] }, will: { zaibatsu: 9000, politic: 2800 }, house: { zaibatsu: 3.5, politic: 1.8 }, cutWill: 0.3,
    run: { base: 0.15, cost: 250, term: 42, minAge: 30, wait: 48 }   // 선거: 첫 유리함, 드는 돈, 임기(달), 나갈 수 있는 나이, 다시 나가기까지(달)
  },

  /* 6. 월급표: 학력과 나이별 소정내 급여, 천 엔 [통계: 2024년 임금구조기본통계조사 남녀계] */
  wage: {
    ages: [18, 22, 27, 32, 37, 42, 47, 52, 57, 62, 67],
    hs:  [200, 217, 243, 265, 283, 301, 317, 328, 331, 273, 242],
    sen: [215, 231, 256, 276, 297, 316, 337, 350, 356, 305, 271],
    uni: [220, 251, 284, 325, 373, 406, 459, 492, 527, 405, 350]
  },
  /* mult = 월급 배수, months = 상여 포함 몇 달치, slots = 묶이는 칸, risk = 1년 동안 일자리를 잃을 확률,
     swing = 수입이 흔들리는 폭, need = 합격 난이도 [전부 가정] */
  jobs: {
    big:     { name: '대기업 사원',        mult: 1.18, months: 16.5, slots: 6, risk: 0.006, swing: 0,    need: 62, edu: ['uni'], retire: 1900, desc: '종합직. 어디로 전근 갈지는 회사가 정한다.' },
    small:   { name: '중소기업 사원',      mult: 0.94, months: 14.5, slots: 6, risk: 0.025, swing: 0.03, need: 34, retire: 800,  desc: '사장 얼굴이 보이는 회사. 이 일 저 일 다 한다.' },
    public:  { name: '시청 공무원',        mult: 0.98, months: 16.5, slots: 5, risk: 0.001, swing: 0,    need: 58, retire: 1900, desc: '시험을 쳐서 들어간다. 창구 일부터 시작한다.' },
    nurse:   { name: '간호사',             mult: 1.18, months: 15,   slots: 6, risk: 0.004, swing: 0,    need: 10, edu: ['sen'], lic: 'nurse', retire: 900, desc: '야간 근무가 있다. 어느 동네에서나 일할 수 있다.' },
    tech:    { name: '공장 기술자',        mult: 1.05, months: 15.5, slots: 6, risk: 0.015, swing: 0,    need: 24, retire: 1000, desc: '교대 근무. 손에 기술이 남는다.' },
    craft:   { name: '요리사',             mult: 0.92, months: 12.5, slots: 7, risk: 0.02,  swing: 0.05, need: 16, retire: 0, own: true, desc: '설거지부터 시작한다. 언젠가 자기 가게를 꿈꾼다.' },
    care:    { name: '요양보호사',         mult: 0.95, months: 14,   slots: 6, risk: 0.008, swing: 0,    need: 8,  retire: 400, desc: '늘 사람이 모자란 일터. 노인들의 하루를 돕는다.' },
    creator: { name: '프리랜서 작가',      mult: 0.70, months: 12,   slots: 5, risk: 0.03,  swing: 0.45, need: 60, retire: 0, own: true, hobby: true, desc: '좋아하는 것으로 먹고살아 본다. 수입은 들쭉날쭉하다.' },
    shop:    { name: '작은 가게 주인',     mult: 1.05, months: 12,   slots: 7, risk: 0.04,  swing: 0.30, need: 0,  retire: 0, own: true, capital: 500, desc: '모은 돈 500만 엔이 든다. 문을 여는 날도 닫는 날도 내가 정한다.' },
    /* 숨은 직업: key = 살아온 길에 따라 나타난다(school.js의 unlocked). quit = 몸이 말리는 나이 [전부 가정] */
    pro:     { name: '프로 선수',          payAt: [[18, 600], [23, 1500], [30, 3600], [36, 1800]], slots: 8, risk: 0.045, swing: 0.15, need: 118, miss: ['울리지 않은 전화', '지명 회의가 있던 날, 전화기 앞에 정장을 입고 앉아 있었다. 전화는 울리지 않았다.'], retire: 0, own: true, key: 1, quit: 34, img: '이름이 새겨진 등번호', first: '프로 선수가 되었다. 등에 적힌 이름을 거울로 보면 거꾸로였다.', gone: ['전력 외 통보 전화', '구단에서 전화가 왔다. 내년 명단에 이름이 없다고 했다.'], desc: '구단에서 온 전화. 몸으로 버는 동안만 할 수 있는 일이다.' },
    athlete: { name: '실업팀 선수',        mult: 1.08, months: 16, slots: 7, risk: 0.015, swing: 0, need: 93, miss: ['입단 시험의 번호표', '입단 시험에서 떨어졌다. 등에 붙인 번호표를 떼다가 옷핀에 손가락을 찔렸다.'], retire: 400, key: 1, quit: 32, img: '회사 이름이 적힌 유니폼', first: '실업팀에 들어갔다. 오전에는 사무실, 오후에는 경기장이다.', desc: '회사에 다니며 뛴다. 은퇴하면 다시 일자리를 찾는다.' },
    coach:   { name: '지도자',             mult: 1.02, months: 15.5, slots: 6, risk: 0.012, swing: 0, need: 14, retire: 900, key: 1, img: '목에 건 호루라기', first: '아이들을 가르치게 되었다. 첫날, 자기를 가르친 사람의 말투가 입에서 나왔다.', desc: '뛰던 사람이 가르치는 사람이 된다.' },
    musician: { name: '악단 단원',         mult: 1.02, months: 15, slots: 6, risk: 0.012, swing: 0.05, need: 66, retire: 700, key: 1, img: '무대 뒤의 검은 옷들', first: '악단에 들어갔다. 자리가 하나 나는 데 십 년이 걸린다는 자리였다.', desc: '오디션이 있다. 자리는 하나다.' },
    actor:   { name: '배우',               mult: 0.78, months: 12, slots: 6, risk: 0.035, swing: 0.75, need: 40, retire: 0, own: true, key: 1, img: '작은 극장의 분장실 거울', first: '배우가 되었다. 첫 역은 "지나가는 사람 2"였다. 어디서 왔는지까지 정해 두었다.', gone: ['걸리지 않은 전화', '부르는 곳이 없어졌다. 대본 없이 맞는 아침이 이어졌다.'], desc: '작은 극장에서 시작한다. 수입은 하늘에 달렸다.' },
    illust:  { name: '일러스트레이터',     mult: 0.92, months: 12, slots: 5, risk: 0.025, swing: 0.4, need: 34, retire: 0, own: true, key: 1, img: '창가의 태블릿과 식은 차', first: '그림으로 먹고살기 시작했다. 첫 의뢰는 두부 가게 간판의 고양이였다.', gone: ['답이 없는 메일함', '의뢰가 끊겼다. 메일함을 새로 고치는 것이 일이 되었다.'], desc: '의뢰를 받아 그린다. 마감이 곧 달력이다.' },
    designer: { name: '디자이너',          mult: 1.03, months: 15, slots: 6, risk: 0.018, swing: 0, need: 34, retire: 800, key: 1, img: '벽에 붙은 시안 서른 장', first: '디자이너가 되었다. "조금만 더 심플하게"라는 말을 첫 주에 열한 번 들었다.', desc: '남의 생각을 눈에 보이게 만든다.' },
    dev:     { name: '개발자',             mult: 1.14, months: 15.5, slots: 6, risk: 0.018, swing: 0, need: 38, retire: 900, key: 1, img: '세 개의 화면과 고무 오리', first: '개발자가 되었다. 첫 주에 고친 한 줄이 다음 날 다른 다섯 줄을 부쉈다.', desc: '안 되는 이유를 찾는 일. 되면 그것도 이유를 모른다.' },
    researcher: { name: '연구원',          mult: 1.12, months: 16, slots: 6, risk: 0.012, swing: 0, need: 54, retire: 1200, key: 1, img: '빼곡한 실험 노트', first: '연구원이 되었다. 답이 있는 문제를 푸는 일은 끝났다.', desc: '모르는 것을 직업으로 삼는다.' },
    teacher: { name: '교사',               mult: 1.08, months: 16.5, slots: 7, risk: 0.002, swing: 0, need: 38, retire: 1900, key: 1, img: '교탁에서 본 교실', first: '교사가 되었다. 첫 조회에서 이름을 부르다가 한 명을 빼먹었다. 그 아이 이름을 가장 먼저 외웠다.', desc: '이번에는 칠판을 등지고 선다. 방과 후까지 길다.' },
    doctor:  { name: '의사',               payAt: [[24, 480], [30, 950], [40, 1500], [60, 1700]], slots: 8, risk: 0.002, swing: 0, need: 0, retire: 1500, key: 1, img: '목에 건 청진기', first: '의사가 되었다. 수련의 첫 달에 신발을 두 번 갈았다.', desc: '당직이 있다. 쉬는 날에도 전화가 온다.' },
    lawyer:  { name: '변호사',             payAt: [[23, 500], [30, 850], [40, 1300], [60, 1400]], slots: 7, risk: 0.008, swing: 0.1, need: 60, retire: 0, key: 1, img: '해바라기 배지', first: '변호사가 되었다. 첫 의뢰인은 옆집과 감나무 가지로 다투고 있었다.', desc: '사법 시험이 있다. 남의 싸움을 대신 정리한다.' },
    staff:   { name: '정당 직원',          mult: 1.0, months: 15, slots: 7, risk: 0.01, swing: 0, need: 24, retire: 700, key: 1, img: '전화기 여덟 대가 놓인 책상', first: '정당에서 일하게 되었다. 첫 일은 전단지 이만 장을 접는 것이었다.', desc: '학생회장의 다음 책상. 언젠가 선거에 나갈지도 모른다.' },
    founder: { name: '창업가',             mult: 0.85, months: 12, slots: 8, risk: 0.05, swing: 0.45, need: 0, retire: 0, own: true, capital: 120, key: 1, img: '차고의 접이식 책상', first: '회사를 만들었다. 직원은 한 명, 자기 자신이었다. 명함에 대표라고 적는 데 하루를 고민했다.', gone: ['정리한 사무실의 화분', '회사를 접었다. 화분 하나를 들고 나왔다. 그것만 자라고 있었다.'], desc: '120만 엔이 든다. 대부분 망하고, 가끔 커진다.' },
    /* 집안의 일: origin = 그 집에서 태어나야 고를 수 있다. payAt = [나이, 1년 수입] [가정]. 의원 수입은 세비와 기말수당을 더한 어림값 */
    heir:    { name: '그룹 회사 후계자',   payAt: [[22, 520], [30, 900], [40, 1900], [50, 3200], [60, 4000]], slots: 7, risk: 0, swing: 0, need: 0, retire: 0, own: true, origin: 'zaibatsu', until: 45, desc: '사원에서 시작하지만 모두가 누구인지 안다. 마음이 무거운 일이다.' },
    aide:    { name: '의원 비서',          mult: 1.12, months: 15.5, slots: 7, risk: 0.008, swing: 0, need: 0, retire: 700, origin: 'politic', until: 55, desc: '아버지의 사무실에서 배운다. 언젠가 선거에 나갈 사람의 자리다.' },
    diet:    { name: '국회의원',           payAt: [[25, 2100], [75, 2300]], slots: 7, risk: 0, swing: 0, need: 0, retire: 0, own: true, vote: true, desc: '선거에서 이긴 동안만 하는 일.' },
    freeter: { name: '아르바이트',         mult: 0.80, months: 12,   slots: 4, risk: 0.03,  swing: 0.05, need: 0,  retire: 0, desc: '편의점, 이자카야, 창고. 시간은 남고 월급은 오르지 않는다.' }
  },
  hourly: 0.11,          // 아르바이트 시급, 만 엔 [가정: 전국 평균 최저임금 근처]
  slotHours: 300,        // 한 칸 = 1년에 몇 시간 일한 셈인가 [가정]
  leavePay: 0.67,        // 육아휴직 급여 비율 [통계: 처음 180일 기준을 전체에 적용]

  /* 7. 살림 (만 엔/년) [가정] */
  living: { single: 120, nest: 95, partner: 80, ease: 25, spend: 0.78, rich: 2000, richSpend: 0.06, thrift: 0.25,   // ease를 넘는 여윳돈의 spend만큼은 더 쓰고, 모자라면 thrift까지 줄인다. rich를 넘는 재산은 해마다 richSpend만큼 쓴다
             child: 45, high: 30, univ: 115, childAllowance: 12, facility: 130, houseTax: 18 },
  wedding: 340, funeral: 110, trip: 14,
  /* 재산 [가정: 실제 수익률을 예측하는 값이 아니다]. mean = 1년 수익률, sd = 1년 흔들림, mk = 시장 전체와 함께 움직이는 정도, eye = 돈 감각과 재능(use.invest)이 먹히는 정도,
     boom·slump = 경기가 좋을 때와 나쁠 때 1년 수익률에 더하는 값. tax = 판 이익에 붙는 세금 [통계: 20.315%를 반올림],
     nisa = 비과세 계좌(NISA)에 넣을 수 있는 원금 한도 [통계: 2024년부터 평생 1,800만 엔]. keep = 자동으로 넣기 전에 남겨 두는 생활비(년) */
  invest: {
    deposit: 0.002, tax: 0.2, nisa: 1800, keep: 0.5, autoStep: 1, autoMax: 20,
    turn: { boom: 0.25, slump: 0.12, boomEnd: 0.4, slumpEnd: 0.8 },   // 1년에 경기가 바뀌는 정도
    kinds: {
      bond:  { name: '국채',             risk: '거의 흔들리지 않는다', desc: '나라에 빌려주고 이자를 받는다', mean: 0.012, sd: 0.02, mk: 0,    eye: 0,   boom: -0.004, slump: 0.01 },
      fund:  { name: '세계 주식 펀드',   risk: '흔들린다',             desc: '온 세상 회사를 조금씩 산다. 비과세 계좌라 이익에 세금이 없다', mean: 0.04, sd: 0.15, mk: 0.95, eye: 0.5, boom: 0.06, slump: -0.18, free: 1 },
      stock: { name: '개별 주식',        risk: '크게 흔들린다',        desc: '고른 회사 몇 곳에 건다. 돈 감각이 중요하다', mean: 0.035, sd: 0.3, mk: 0.6, eye: 1, boom: 0.09, slump: -0.26 },
      gold:  { name: '금',               risk: '흔들린다',             desc: '이자는 없다. 세상이 불안할 때 오르는 편이다', mean: 0.02, sd: 0.15, mk: -0.15, eye: 0, boom: -0.02, slump: 0.09 }
    },
    /* 세를 놓는 부동산. price = 만 엔(고장의 집값 배수를 곱함), rent = 1년 집세 비율, keep = 1년 관리비 비율, empty = 1년에 방이 빌 확률 */
    rooms: {
      studio: { name: '역 근처 원룸',   price: 900,  rent: 0.066, keep: 0.016, fade: 0.010, sd: 0.04, empty: 0.22, desc: '학생과 사회 초년생이 들고 난다.' },
      flat:   { name: '교외 아파트 한 채', price: 1900, rent: 0.060, keep: 0.014, fade: 0.012, sd: 0.05, empty: 0.12, desc: '가족이 들어오면 오래 산다.' },
      shop:   { name: '상점가의 점포',   price: 3200, rent: 0.080, keep: 0.018, fade: 0.008, sd: 0.08, empty: 0.25, slump: 2.5, desc: '집세가 높다. 불황에는 셔터가 내려간다.' }
    },
    roomMax: 5, roomFee: 0.05, roomBoom: 0.02, roomSlump: -0.04
  },
  /* 편지와 선물 [가정]. lover·wed = 1년에 오는 정도, gift = 그중 선물의 비율, near = 거리 단계의 경계(친밀도), feel·bond = 단계별로 마음과 친밀도에 더하는 값 */
  mail: { lover: 1.8, wed: 0.7, gift: 0.35, near: [72, 52, 32], feel: [4, 3, 0, -2], bond: [1, 1.5, 1, 0], again: 180 },

  /* 8. 집 [통계: 플랫35 이용자 조사 2025년도 전국 평균 구입가] */
  homes: {
    mansion: { name: '역 앞 새 맨션',     price: 5882, commute: 0, keep: 38, fade: 0.008, low: 0.60, desc: '역에서 걸어서 6분. 창문 너머로 옆 동이 보인다.' },
    suburb:  { name: '교외 신축 단독',    price: 4215, commute: 1, keep: 18, fade: 0.018, low: 0.45, desc: '작은 마당과 주차장. 출근길이 한 시간 반이 된다.' },
    old:     { name: '중고 단독주택',     price: 2783, commute: 0, keep: 42, fade: 0.012, low: 0.45, desc: '마루가 삐걱거리고 감나무가 있다. 고칠 곳이 많다.' }
  },
  loan: { rate: 0.019, years: 35, until: 80, maxRatio: 0.33, downMax: 0.2 },

  /* 9. 태어나는 곳. rent = 1년 집세, price = 집값 배수, pay = 월급 배수 [가정] */
  regions: {
    tokyo:    { name: '도쿄',         rent: 105, price: 1.40, pay: 1.10, w: 11, place: '세타가야의 오래된 상점가' },
    osaka:    { name: '오사카',       rent: 78,  price: 1.00, pay: 1.02, w: 8,  place: '쓰루하시 골목' },
    kyoto:    { name: '교토',         rent: 72,  price: 1.00, pay: 0.98, w: 4,  place: '가모가와 가까운 주택가' },
    sapporo:  { name: '삿포로',       rent: 55,  price: 0.80, pay: 0.92, w: 5,  place: '눈이 처마까지 쌓이는 동네' },
    fukuoka:  { name: '후쿠오카',     rent: 60,  price: 0.85, pay: 0.94, w: 6,  place: '포장마차 불빛이 보이는 강가' },
    kanazawa: { name: '가나자와',     rent: 52,  price: 0.72, pay: 0.94, w: 3,  place: '비가 잦은 옛 성 아랫마을' },
    nagano:   { name: '나가노',       rent: 46,  price: 0.62, pay: 0.92, w: 3,  place: '사과밭 사이 마을' },
    naha:     { name: '나하',         rent: 52,  price: 0.85, pay: 0.86, w: 3,  place: '바다 냄새가 나는 언덕길' }
  },

  /* 동료 [가정]. [부르는 말, 나보다 몇 달 위인가(최소, 최대), 들어온 지 몇 달 뒤에 생기나].
     일을 그만두면 stay보다 가까운 사람만 친구로 남는다. help = 동료와의 가까움이 승진에 미치는 크기 */
  crew: {
    stay: 50, help: 0.12, gain: 1,
    coach: [['주장', -240, -120, 0]], dev: [['옆자리 개발자', -24, 60, 0], ['팀장', 60, 160, 0], ['신입', -80, -36, 36]], designer: [['팀장', 60, 200, 0], ['영업 담당', -24, 80, 0]], teacher: [['교감', 200, 320, 0], ['옆 반 담임', -12, 90, 0], ['신규 교사', -100, -36, 48]], doctor: [['지도 의사', 120, 260, 0], ['수간호사', 60, 240, 0], ['수련의', -90, -36, 48]], researcher: [['연구실장', 120, 260, 0], ['같은 조 연구원', -24, 60, 0]], pro: [['감독', 200, 400, 0], ['같은 방 동기', -10, 10, 0]], athlete: [['감독', 160, 320, 0], ['팀 동료', -36, 36, 0]], musician: [['수석 연주자', 100, 260, 0]], lawyer: [['선배 변호사', 80, 240, 0]], staff: [['지역 책임자', 120, 300, 0]], founder: [['첫 직원', -48, 48, 10]], actor: [['연출가', 60, 260, 0]],
    heir: [['비서실장', 180, 300, 0], ['같은 층 이사', 60, 180, 0], ['현장 출신 부장', 100, 220, 30]], aide: [['선임 비서', 120, 260, 0], ['지역 사무실 직원', -24, 120, 0]], diet: [['정책 비서', -120, 60, 0], ['같은 당 의원', -20, 180, 0]],
    big: [['상사', 120, 240, 0], ['입사 동기', -10, 10, 0], ['후배', -70, -30, 36]], small: [['사장', 180, 330, 0], ['선배', 24, 90, 0], ['후배', -70, -30, 36]], public: [['계장', 120, 220, 0], ['입사 동기', -10, 10, 0], ['후배', -70, -30, 36]],
    nurse: [['수간호사', 140, 240, 0], ['같은 병동 동료', -24, 36, 0], ['후배', -70, -30, 36]], tech: [['반장', 140, 260, 0], ['같은 조 동료', -24, 48, 0], ['후배', -70, -30, 36]], craft: [['주방장', 140, 260, 0], ['주방 동료', -24, 48, 0], ['수습생', -100, -40, 48]],
    care: [['선배', 60, 200, 0], ['같은 층 동료', -48, 60, 0]], creator: [['담당 편집자', -24, 96, 0]], shop: [['거래처 사람', 0, 150, 0], ['단골손님', 60, 240, 6]], freeter: [['점장', 24, 160, 0], ['같은 시간대 동료', -40, 40, 0]]
  },

  /* 10. 사랑과 아이 [가정]. 임신 확률은 1년 기준, 여성 쪽 나이로 본다 */
  // max = 동시에 썸을 탈 수 있는 사람 수, crowd = 이미 있는 썸 한 명마다 새 썸이 생길 확률에 곱하는 값.
  // 썸이 둘 이상일 때 고백받으면 고를 수 있다. 미루면 wait만큼 멀어진다.
  // meet·crushTeen = 1년에 썸이 생기는 정도. 썸은 고백(confessMid에서 반반)하거나 고백받아야(asked) 연인이 되고,
  // 가까움이 fadeBelow 아래면 흐지부지된다(1년에 fadeP). 거절당해도 toFriend만큼은 친구로 남는다
  some: { max: 3, crowd: 2, wait: 7, start: 36, confessMid: 40, asked: 1.2, askedMid: 44, fadeBelow: 23, fadeP: 1.5, toFriend: 0.4 },
  love: { meet: 1.2, crushTeen: 0.8, breakBelow: 27, divorceBelow: 20, breakP: 0.5, divorceP: 0.18, proposeMid: 48 },
  conceive: [[20, 0.60], [30, 0.55], [35, 0.38], [40, 0.14], [45, 0]],

  /* 11. 연금 [통계: 노령기초연금 만액 월 69,308엔(2025년도)] 후생연금 비율은 5.481/1000 */
  pension: { basic: 83.2, rate: 0.005481, from: 65 },

  /* 12. 죽음 [통계: 2024년 간이생명표의 65·90세 생존율(남 89.6/25.8, 여 94.4/50.2%)에 맞춘 곰페르츠 곡선]
         몸 상태가 또래보다 나쁘면 위험이 커진다(이 부분은 가정) */
  death: { m: { a: 1.613e-4, b: 0.1004 }, f: { a: 9.06e-5, b: 0.0993 }, safeUntil: 18, spread: 24, min: 0.45, max: 3.0 },

  /* 13. 능력치 [전부 가정]. 큰 능력치의 등급은 그 안의 세부 능력치를 평균 낸 값으로 매긴다.
         값은 0~100. 하는 일마다 1년에 (수치 × 칸의 제곱근)만큼 오르고, 높을수록 덜 오르고, 안 쓰면 fade만큼 준다. */
  ability: {
    grades: [['F', 0], ['E', 15], ['D', 30], ['C', 45], ['B', 60], ['A', 75], ['S', 90]],
    slack: 2,          // 경계에서 등급이 오락가락하지 않게, 이만큼 더 떨어져야 내려간다
    fade: 0.02,
    big: {
      body:   { name: '신체', subs: ['power', 'reflex', 'habit'] },
      head:   { name: '지성', subs: ['study', 'focus', 'culture'] },
      sense:  { name: '감성', subs: ['create', 'express', 'empathy'] },
      social: { name: '사교', subs: ['talk', 'trust', 'network'] },
      life:   { name: '생활', subs: ['skill', 'money', 'care'] }
    },
    /* from이 있으면 이미 있는 값을 그대로 쓴다. ageFrom이 있으면 그 나이부터 해마다 age만큼 준다 */
    sub: {
      power:   { name: '체력',      desc: '오래 버티는 힘', ageFrom: 40, age: 0.5 },
      reflex:  { name: '운동 신경', desc: '몸을 뜻대로 움직이기', ageFrom: 35, age: 0.7 },
      habit:   { name: '생활 습관', desc: '자고, 먹고, 쉬는 버릇' },
      study:   { name: '학업',      desc: '학교 공부', from: 'study' },
      focus:   { name: '집중력',    desc: '한자리에 앉아 있는 힘' },
      culture: { name: '교양',      desc: '세상일을 두루 아는 정도' },
      create:  { name: '창의력',    desc: '없던 것을 떠올리기' },
      express: { name: '표현력',    desc: '속에 있는 것을 꺼내 보이기' },
      empathy: { name: '공감',      desc: '남의 마음을 알아채기' },
      talk:    { name: '말솜씨',    desc: '처음 보는 사람과도 말하기' },
      trust:   { name: '신뢰',      desc: '맡겨도 되는 사람이라는 평판' },
      network: { name: '인맥',      desc: '전화 한 통 걸 수 있는 사람들' },
      skill:   { name: '일솜씨',    desc: '일을 해내는 기술', from: 'skill' },
      money:   { name: '돈 감각',   desc: '벌고, 쓰고, 불리는 눈' },
      care:    { name: '돌봄',      desc: '누군가의 하루를 챙기기' }
    },
    /* 고르면 오른다: 시간 칸 */
    acts: {
      play:    { power: 2.5, reflex: 2.5, create: 4, talk: 1.5 },
      nap:     { habit: 4, power: 1 },
      book:    { culture: 3.5, focus: 2.5, create: 2, express: 1.5 },
      study:   { focus: 3, culture: 1.5 },
      juku:    { focus: 3 },
      club:    { focus: 1.5, trust: 1, habit: 1 },
      arbeit:  { talk: 3, money: 3.5, trust: 1.5 },
      over:    { network: 1.8, focus: 1, habit: -2.5, power: -0.8 },
      skill:   { culture: 2.2, focus: 2 },
      hobby:   { focus: 1 },
      friend:  { talk: 2.8, network: 2.8, empathy: 1.6 },
      love:    { express: 2.4, talk: 2 },
      partner: { empathy: 2.6, trust: 2, express: 1.5 },
      family:  { empathy: 1.6, trust: 1.6, care: 1.6, habit: 1 },
      kid:     { care: 3.5, empathy: 1.8, create: 0.8 },
      grand:   { care: 2.4, empathy: 1.6, create: 0.8 },
      move:    { power: 4, reflex: 3, habit: 2 },
      rest:    { habit: 2.8 },
      town:    { network: 2.8, trust: 2.4, talk: 1.2 }
    },
    /* 고르면 오른다: 갈림길에서 고른 것이 매달 이어진다. hobby는 취미에 쓴 칸의 제곱근을 곱한다 */
    hobby: {
      baseball: { power: 2.5, reflex: 3.5, trust: 1 }, draw: { create: 3.5, express: 3 }, piano: { express: 3.8, focus: 1.8 }, insect: { culture: 2.5, focus: 2, create: 1 },
      game: { reflex: 2.2, focus: 1.5, create: 1.2 }, story: { create: 3.8, express: 2.8 }, train: { culture: 3.5, network: 1 }, cook: { care: 2.8, create: 2, habit: 1.2 }
    },
    club: { baseball: { power: 5, reflex: 5, trust: 2 }, brass: { express: 5, focus: 3, trust: 2 }, track: { power: 6, reflex: 4, focus: 1.5 }, art: { create: 6, express: 4 },
      soccer: { reflex: 6, power: 4, trust: 2 }, kendo: { focus: 5, habit: 4, reflex: 3 }, drama: { express: 6, talk: 4, empathy: 2 }, science: { focus: 5, create: 4, culture: 3 }, council: { network: 5, trust: 4, talk: 4 }, none: { habit: 0.5, money: 1.5 } },
    school: { primary: { talk: 1.5, culture: 2, focus: 1.5, trust: 1, power: 1, reflex: 1 }, middle: { culture: 1.8, focus: 1.8, talk: 1, power: 1 }, high: { culture: 1.8, focus: 1.8, talk: 1 }, univ: { culture: 4.5, talk: 1.5, network: 2 }, senmon: { focus: 2, trust: 1.5, care: 1 } },
    job: {
      big: { network: 2.6, trust: 1.4, talk: 1.2, money: 1.2 }, small: { trust: 2.4, talk: 1.6, network: 1.2, money: 1.2 }, public: { trust: 3, culture: 1.4, empathy: 0.8 }, nurse: { care: 3.6, empathy: 2.4, trust: 1.6 },
      tech: { focus: 2.8, power: 1.6, trust: 1.2 }, craft: { create: 2.2, focus: 2, power: 1, care: 1 }, care: { care: 4, empathy: 2.8 }, creator: { create: 3.8, express: 3.6 }, shop: { money: 3.8, talk: 2.6, network: 1.6 }, freeter: { talk: 1.6, money: 1 },
      pro: { power: 3, reflex: 3 }, athlete: { power: 3, trust: 2 }, coach: { trust: 3, talk: 2, empathy: 1.5 }, musician: { express: 4, focus: 2 }, actor: { express: 4.5, empathy: 2 }, illust: { create: 4.5, express: 2 }, designer: { create: 3.5, trust: 1.5 }, dev: { focus: 3.5, create: 2 }, researcher: { focus: 3, culture: 3 }, teacher: { care: 2.6, talk: 2.4, trust: 1.6 }, doctor: { care: 3, focus: 2.4, trust: 1 }, lawyer: { talk: 3, culture: 2, network: 1.4 }, staff: { network: 3.4, talk: 2, trust: 1.4 }, founder: { money: 3.6, network: 2, create: 1.6 },
      heir: { network: 3.4, money: 3, talk: 1.4 }, aide: { network: 3.4, trust: 1.8, talk: 1.6 }, diet: { network: 3, talk: 2.6, express: 2 }
    },
    elite: { network: 2.4, culture: 1.2 }, tutor: { culture: 1.4, focus: 1 },   // 명문 학교에 다닐 때, 집안의 수업을 받을 때
    childcare: { care: 3, empathy: 1 }, nursing: { care: 3, empathy: 1.5 }, investing: { money: 1.5 }, alone: { money: 0.8, habit: 0.5, care: 0.5 },   // 아이를 키울 때, 부모를 돌볼 때, 투자할 때, 제 살림을 꾸릴 때
    /* 고르면 오른다: 한 번에 오르는 것. '갈림길.선택지' 또는 '계획.이름' */
    once: {
      'juken.elite': { culture: 3, network: 3 }, 'juken.public': { empathy: 2 }, 'high.inner': { network: 3 }, 'path.inner': { network: 3 }, 'tell.tell': { express: 4, empathy: 2 }, 'tell.hold': { habit: 2 },
      'match.meet': { network: 5 }, 'match.bring': { express: 3, trust: 3 }, 'match.no': { express: 2 }, 'run.yes': { talk: 3, network: 3 },
      'high.shingaku': { focus: 4 }, 'high.technical': { create: 2, focus: 2 }, 'path.work': { money: 3, trust: 2 }, 'path.ronin': { focus: 5 },
      'leaveTown.tokyo': { talk: 3, network: 2 }, 'leaveTown.osaka': { talk: 4 }, 'leaveTown.fukuoka': { talk: 3, culture: 2 }, 'leaveTown.stay': { trust: 2 },
      'wedding.party': { network: 3, express: 2 }, 'wedding.paper': { money: 2 }, 'leave.me': { care: 7, empathy: 3 }, 'leave.partner': { trust: 1 }, 'leave.nursery': { focus: 1 },
      'house.mansion': { money: 2 }, 'house.suburb': { money: 2 }, 'house.old': { money: 2, create: 2 }, 'house.no': { money: 1 },
      'care.home': { care: 5, empathy: 3 }, 'care.facility': { money: 1 }, 'care.sib': { talk: 1 }, 'sixty.stay': { trust: 2 }, 'sixtyfive.part': { trust: 1 },
      'plan.trip': { culture: 1.5, empathy: 0.5 }, 'plan.job': { talk: 1 }, 'plan.house': { money: 1 }, 'plan.ending': { express: 3 }, 'plan.silver': { trust: 2 }, 'plan.propose': { express: 1.5 }, 'plan.confess': { express: 2 }
    },
    /* 성공 확률을 바꾼다. 비중(w)대로 평균 낸 값이 ref(보통 사람)보다 높으면 유리하고 낮으면 불리하다.
       power = 50 차이가 날 때의 크기. 시험과 합격은 점수, 나머지는 확률이 몇 배(e의 거듭제곱)로 바뀌는지 */
    use: {
      exam:    { w: { focus: 3, culture: 1 }, ref: 40, power: 10 },
      hire:    { ref: 40, power: 22 },                    // 비중은 아래 jobNeed
      promote: { ref: 45, power: 14 },
      keepjob: { ref: 45, power: -0.8 },
      meet:    { w: { talk: 2, express: 2, empathy: 1 }, ref: 40, power: 0.8 },
      confess: { w: { express: 2, empathy: 1, talk: 1 }, ref: 40, power: 14 },
      propose: { w: { trust: 2, empathy: 2, express: 1 }, ref: 45, power: 14 },
      breakup: { w: { empathy: 2, trust: 1 }, ref: 45, power: -0.9 },
      friend:  { w: { talk: 2, empathy: 1 }, ref: 35, power: 0.9 },
      invest:  { w: { money: 3, culture: 1 }, ref: 40, power: 0.02 },   // 1년 평균 수익률에 더한다
      health:  { w: { habit: 2, power: 2, reflex: 1 }, ref: 40, power: 8 },  // 몸 상태가 향하는 값에 더한다
      vote:    { w: { talk: 2, network: 2, trust: 1 }, ref: 48, power: 1.6 },  // 선거
      raise:   { w: { care: 2, empathy: 1 }, ref: 40, power: 0.4 }      // 아이와 가까워지는 정도
    },
    jobNeed: {
      big: { talk: 2, culture: 1, network: 1 }, small: { talk: 1, trust: 2 }, public: { culture: 2, trust: 2, focus: 1 }, nurse: { care: 2, empathy: 2, power: 1 }, tech: { focus: 2, power: 1 },
      craft: { create: 1, focus: 1, power: 1 }, care: { care: 2, empathy: 2 }, creator: { create: 2, express: 2 }, shop: { money: 2, talk: 1, network: 1 }, freeter: { talk: 1, power: 1 }, heir: { money: 2, network: 2, trust: 1 },
      pro: { power: 2, reflex: 2, focus: 1 }, athlete: { power: 2, reflex: 1, trust: 1 }, coach: { trust: 2, talk: 1 }, musician: { express: 2, focus: 1 }, actor: { express: 2, talk: 1 }, illust: { create: 2, express: 1 }, designer: { create: 2, trust: 1 }, dev: { focus: 2, create: 1 }, researcher: { focus: 2, culture: 1 }, teacher: { care: 1, talk: 2, trust: 1 }, doctor: { focus: 1, care: 2 }, lawyer: { talk: 2, culture: 2 }, staff: { network: 2, talk: 1 }, founder: { money: 2, network: 1, create: 1 }, aide: { network: 2, trust: 2, talk: 1 }, diet: { talk: 2, network: 2 }
    }
  },

  /* 14. 타고난 재능 [전부 가정]. 태어날 때 무작위로 정해지고 평생 바뀌지 않는다.
         count = 몇 개를 타고나는가(개수: 비중), w = 나올 비중(없으면 3).
         grow = 그 능력치가 오르는 속도의 배수. all은 모든 능력치, [나이, 전, 후]면 그 나이 전과 후의 배수.
         grade = 재능의 등급. [이름, 나올 비중, 세기]. 아래 list의 값이 C등급이고, 배수에서 1을 넘는 만큼과 odds에 세기를 곱한다.
                 예) grow 1.6인 재능이 S등급이면 1 + 0.6 × 3.5 = 3.1배. 1보다 작은 배수(대기만성의 젊은 때)는 등급과 상관없이 그대로다.
         odds = 13번 use의 확률 보정에 더하는 값. 1이면 능력치가 50 높은 것과 같다. all은 모든 확률 */
  gifts: {
    count: { 1: 5, 2: 4, 3: 1 },
    grade: [['C', 45, 1], ['B', 30, 1.6], ['A', 18, 2.4], ['S', 7, 3.5]],
    list: {
      strong:   { name: '튼튼한 몸',        desc: '체력이 빨리 붙고, 잘 앓지 않는다', grow: { power: 1.6 }, odds: { health: 0.3 } },
      nimble:   { name: '날랜 몸놀림',      desc: '운동 신경이 빨리 는다', grow: { reflex: 1.8, power: 1.2 } },
      steady:   { name: '흐트러지지 않는 하루', desc: '좋은 버릇이 쉽게 들고, 몸이 오래간다', grow: { habit: 1.7 }, odds: { health: 0.25 } },
      memory:   { name: '밝은 기억력',      desc: '공부가 빨리 늘고, 시험에 강하다', grow: { study: 1.35, culture: 1.2 }, odds: { exam: 0.4 } },
      sit:      { name: '엉덩이 힘',        desc: '집중력이 빨리 늘고, 시험에 강하다', grow: { focus: 1.7 }, odds: { exam: 0.3 } },
      curious:  { name: '끝없는 호기심',    desc: '교양과 창의력이 빨리 는다', grow: { culture: 1.7, create: 1.2 } },
      dream:    { name: '딴생각의 명수',    desc: '창의력이 아주 빨리 는다', grow: { create: 1.9 } },
      stage:    { name: '무대 체질',        desc: '표현력이 빨리 늘고, 면접과 첫 만남에 강하다', grow: { express: 1.7 }, odds: { hire: 0.2, meet: 0.25, confess: 0.25 } },
      listen:   { name: '귀 기울이는 귀',   desc: '공감이 빨리 늘고, 사랑이 쉽게 깨지지 않는다', grow: { empathy: 1.6 }, odds: { propose: 0.25, breakup: 0.35 } },
      tongue:   { name: '타고난 넉살',      desc: '말솜씨가 빨리 늘고, 면접과 친구 사귀기에 강하다', grow: { talk: 1.7 }, odds: { hire: 0.3, friend: 0.3 } },
      loyal:    { name: '굳은 의리',        desc: '신뢰가 빨리 쌓이고, 일자리를 잘 잃지 않는다', grow: { trust: 1.7 }, odds: { keepjob: 0.4, propose: 0.2 } },
      wide:     { name: '마당발',           desc: '인맥이 빨리 늘고, 승진에 강하다', grow: { network: 1.8 }, odds: { promote: 0.25, friend: 0.25 } },
      hands:    { name: '야무진 손끝',      desc: '일솜씨가 빨리 늘고, 승진에 강하다', grow: { skill: 1.5 }, odds: { promote: 0.3 } },
      count:    { name: '밝은 셈속',        desc: '돈 감각이 빨리 늘고, 투자에 강하다', grow: { money: 1.8 }, odds: { invest: 0.5 } },
      warm:     { name: '돌보는 손',        desc: '돌봄이 빨리 늘고, 아이와 쉽게 가까워진다', grow: { care: 1.7 }, odds: { raise: 0.4 } },
      late:     { name: '대기만성',         desc: '서른 전에는 더디지만, 그 뒤로는 무엇이든 빨리 는다', w: 2, grow: { all: [30, 0.85, 1.5] } },
      lucky:    { name: '운 좋은 별',       desc: '무슨 일이든 조금 더 잘 풀린다', w: 1, odds: { all: 0.2 } },
      allround: { name: '무엇이든 곧잘',    desc: '모든 능력치가 조금 더 빨리 는다', w: 1, grow: { all: 1.2 } }
    }
  }
};
if (typeof module !== 'undefined') module.exports = RULES;
