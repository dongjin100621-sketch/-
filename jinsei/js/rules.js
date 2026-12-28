'use strict';
/* 어느 인생 — 규칙 파일.
   여기 있는 숫자는 전부 "임시 규칙"이다. 이 파일만 고쳐도 게임이 바뀐다.
   [통계] 표시는 공개 통계에서 가져온 값, [가정] 표시는 돌아가게 하려고 넣은 값.
   돈 단위는 만 엔, 물가는 2024~2025년에 멈춰 있다고 본다. */
const RULES = {
  /* 1. 인생 단계. 한 턴은 어느 나이에나 한 달. cap = 하루의 칸 수,
        scene·event = 1년에 평상시 장면과 우연한 일이 몇 번쯤 나오는가. [가정]
        소학생, 십대, 청년은 생일이 아니라 그 나이가 된 뒤의 4월(입학·졸업)에 바뀐다. */
  stages: [
    { id: 'baby',   name: '젖먹이',       from: 0,  months: 1, cap: 3,  scene: 0.7, event: 0.35 },
    { id: 'infant', name: '유아',         from: 3,  months: 1, cap: 4,  scene: 0.7, event: 0.35 },
    { id: 'child',  name: '소학생',       from: 6,  months: 1, cap: 10, scene: 2,   event: 0.9, april: true },
    { id: 'teen',   name: '십대',         from: 12, months: 1, cap: 12, scene: 3,   event: 1.2, april: true },
    { id: 'youth',  name: '청년',         from: 18, months: 1, cap: 12, scene: 3,   event: 1.2, april: true },
    { id: 'adult',  name: '장년',         from: 30, months: 1, cap: 12, scene: 2,   event: 0.9 },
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
           floor: { mother: 24, father: 18, gran: 20, sib: 14, friend: 4, partner: 8, child: 22, grandchild: 12 } },
  study: { base: 22, study: 17, juku: 13, book: 12, talent: 24, pull: 0.45 },

  /* 5. 학교 [통계: 국립대 표준액 / 사립대 2023년도 평균] */
  tuition: {
    national: { enter: 28.2, year: 53.6 },
    private:  { enter: 24.1, year: 112.4 },   // 수업료 95.9 + 시설비 16.5
    senmon:   { enter: 20, year: 105 }        // [가정]
  },
  exam: { shingaku: 58, normal: 34, technical: 24, national: 66, private: 46, senmon: 22, spread: 7 }, // [가정]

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
    freeter: { name: '아르바이트',         mult: 0.80, months: 12,   slots: 4, risk: 0.03,  swing: 0.05, need: 0,  retire: 0, desc: '편의점, 이자카야, 창고. 시간은 남고 월급은 오르지 않는다.' }
  },
  hourly: 0.11,          // 아르바이트 시급, 만 엔 [가정: 전국 평균 최저임금 근처]
  slotHours: 300,        // 한 칸 = 1년에 몇 시간 일한 셈인가 [가정]
  leavePay: 0.67,        // 육아휴직 급여 비율 [통계: 처음 180일 기준을 전체에 적용]

  /* 7. 살림 (만 엔/년) [가정] */
  living: { single: 120, nest: 95, partner: 80, ease: 25, spend: 0.78, rich: 2000, richSpend: 0.06, thrift: 0.25,   // ease를 넘는 여윳돈의 spend만큼은 더 쓰고, 모자라면 thrift까지 줄인다. rich를 넘는 재산은 해마다 richSpend만큼 쓴다
             child: 45, high: 30, univ: 115, childAllowance: 12, facility: 130, houseTax: 18 },
  wedding: 340, funeral: 110, trip: 14,
  invest: { mean: 0.035, sd: 0.16 },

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

  /* 10. 사랑과 아이 [가정]. 임신 확률은 1년 기준, 여성 쪽 나이로 본다 */
  love: { meet: 0.55, crushTeen: 0.45, breakBelow: 27, divorceBelow: 20, breakP: 0.5, divorceP: 0.18, proposeMid: 48 },
  conceive: [[20, 0.60], [30, 0.55], [35, 0.38], [40, 0.14], [45, 0]],

  /* 11. 연금 [통계: 노령기초연금 만액 월 69,308엔(2025년도)] 후생연금 비율은 5.481/1000 */
  pension: { basic: 83.2, rate: 0.005481, from: 65 },

  /* 12. 죽음 [통계: 2024년 간이생명표의 65·90세 생존율(남 89.6/25.8, 여 94.4/50.2%)에 맞춘 곰페르츠 곡선]
         몸 상태가 또래보다 나쁘면 위험이 커진다(이 부분은 가정) */
  death: { m: { a: 1.613e-4, b: 0.1004 }, f: { a: 9.06e-5, b: 0.0993 }, safeUntil: 18, spread: 24, min: 0.45, max: 3.0 }
};
if (typeof module !== 'undefined') module.exports = RULES;
