'use strict';
/* 조선 가문기 — 기본 자료
   시대·왕·붕당·관직·품계·명문가·특성·이름. 연대는 실제 역사를 따르고, 수치(세력·녹봉·수확 등)는 게임용 근사다.
   인물 중심 단계(1394~1953)는 대전략 게임의 인물·가문 경영 장르에서 착안한 창작 구현이다. */

const START_YEAR = 1394, HANDOFF_YEAR = 1953, END_YEAR = 2026;
const yearOf = t => START_YEAR + Math.floor(t / 12);
const yearF = S => START_YEAR + S.t / 12;
const monthOf = t => t % 12 + 1;
const dateStr = t => `${yearOf(t)}년 ${monthOf(t)}월`;
// 간지(연도 → 갑자)
const GAN = '갑을병정무기경신임계', JI = '자축인묘진사오미신유술해';
const ganji = y => GAN[(y - 4) % 10] + JI[(y - 4) % 12];

/* ── 능력치(5) ── 학문·정사·무예·처세·모략 */
const STATS = [
  {k: 'hak', n: '학문', d: '경전·문장. 과거 합격, 홍문관·예조 직무, 자녀 교육'},
  {k: 'jeong', n: '정사', d: '행정·재정. 사유지 수확, 지방관·호조 직무, 근무 평정'},
  {k: 'mu', n: '무예', d: '활쏘기·병법. 무과, 전란 생존, 의병·군직'},
  {k: 'cheo', n: '처세', d: '사귐·언변. 혼인, 천거, 붕당 안에서의 입지'},
  {k: 'mo', n: '모략', d: '책략·정보. 탄핵·사화를 피하고 정적을 견제'}
];
const STAT_K = STATS.map(s => s.k);

/* ── 특성 ── st: 능력치 보정, 그 밖의 효과는 sim에서 이름으로 쓴다 */
const TRAITS = {
  geun: {n: '근면', d: '직무 평정·수확 관리가 좋다', st: {jeong: 2}, opp: 'na'},
  na: {n: '나태', d: '평정이 나쁘다', st: {jeong: -2, hak: -1}, opp: 'geun'},
  cheong: {n: '청렴', d: '뇌물을 받지 않는다. 탄핵 위험 감소, 명망 상승', st: {}, opp: 'tam'},
  tam: {n: '탐욕', d: '재물이 늘지만 탄핵 위험이 크다', st: {jeong: 1}, opp: 'cheong'},
  gang: {n: '강직', d: '상소가 무겁다. 사화·환국 때 위험', st: {hak: 1, cheo: -1}, opp: 'yu'},
  yu: {n: '유순', d: '정쟁에 휩쓸리지 않는다', st: {cheo: 1}, opp: 'gang'},
  on: {n: '온후', d: '소작인·노비의 민심이 좋다', st: {cheo: 1}, opp: 'naeng'},
  naeng: {n: '냉혹', d: '수탈이 쉬우나 민심이 나쁘다', st: {mo: 1, cheo: -1}, opp: 'on'},
  yong: {n: '용맹', d: '전란·의병에서 강하다', st: {mu: 2}, opp: 'geop'},
  geop: {n: '겁약', d: '전란을 잘 피하지만 명망이 낮다', st: {mu: -2, mo: 1}, opp: 'yong'},
  hyo: {n: '효성', d: '제사·시묘. 문중 명망 상승', st: {}},
  hakgu: {n: '학구', d: '학문이 빨리 는다', st: {hak: 2}},
  oman: {n: '오만', d: '처세가 나쁘다', st: {cheo: -2}, opp: 'gyeom'},
  gyeom: {n: '겸손', d: '처세가 좋다', st: {cheo: 1}, opp: 'oman'},
  // 타고난 것
  chong: {n: '총명', d: '모든 능력치 +1, 학문 +2', st: {hak: 3, jeong: 1, mu: 1, cheo: 1, mo: 1}, born: 1, opp: 'u'},
  u: {n: '우둔', d: '모든 능력치 −1, 학문 −2', st: {hak: -3, jeong: -1, mu: -1, cheo: -1, mo: -1}, born: 1, opp: 'chong'},
  ganggeon: {n: '강건', d: '오래 산다', st: {mu: 1}, born: 1, opp: 'heoyak'},
  heoyak: {n: '허약', d: '병에 약하다', st: {mu: -2}, born: 1, opp: 'ganggeon'},
  // 얻는 것
  byeong: {n: '병환', d: '앓고 있다(사망 위험 증가)', st: {jeong: -1, hak: -1}, temp: 1},
  bu: {n: '부상', d: '전란에서 다쳤다', st: {mu: -2}, temp: 1},
  yubae: {n: '유배 이력', d: '한때 귀양을 갔다', st: {cheo: -1}}
};
const PERSONALITY = ['geun', 'na', 'cheong', 'tam', 'gang', 'yu', 'on', 'naeng', 'yong', 'geop', 'hyo', 'hakgu', 'oman', 'gyeom'];
// 교육 등급(자녀가 16세에 얻는다): 분야별 1~4등급
const EDU = {hak: ['서당 공부', '향교 수학', '성균관 유생', '대학자'], jeong: ['집안 살림', '고을 아전 견문', '경세가', '명재상감'], mu: ['활쏘기', '무예 수련', '병법가', '명장감'], cheo: ['사교', '언변가', '명사', '당대의 명사'], mo: ['눈치', '책략가', '모사', '음모가']};

/* ── 품계 ── idx 1(종9품)~18(정1품) */
const RANKS = ['무품', '종9품', '정9품', '종8품', '정8품', '종7품', '정7품', '종6품', '정6품', '종5품', '정5품', '종4품', '정4품', '종3품', '정3품 당하', '정3품 당상', '종2품', '정2품', '정1품'];
const rankName = r => RANKS[r] || '무품';

/* ── 관직 ── r0~r1: 맡을 수 있는 품계 범위, type 문/무/지방, sal 녹봉(석/년), duty 직무 종류, pres 달마다 명망 */
const OFFICES = [
  // 문관 경관직
  {id: 'yeonguijeong', n: '영의정', r0: 18, r1: 18, type: 'mun', sal: 160, duty: 'court', pres: 6, dept: '의정부', top: 1},
  {id: 'jwauijeong', n: '좌의정', r0: 18, r1: 18, type: 'mun', sal: 150, duty: 'court', pres: 5, dept: '의정부', top: 1},
  {id: 'uuijeong', n: '우의정', r0: 18, r1: 18, type: 'mun', sal: 140, duty: 'court', pres: 5, dept: '의정부', top: 1},
  {id: 'ijopanseo', n: '이조판서', r0: 17, r1: 17, type: 'mun', sal: 120, duty: 'personnel', pres: 4, dept: '이조'},
  {id: 'hojopanseo', n: '호조판서', r0: 17, r1: 17, type: 'mun', sal: 120, duty: 'finance', pres: 4, dept: '호조'},
  {id: 'byeongjopanseo', n: '병조판서', r0: 17, r1: 17, type: 'mun', sal: 120, duty: 'military', pres: 4, dept: '병조'},
  {id: 'yejopanseo', n: '예조판서', r0: 17, r1: 17, type: 'mun', sal: 110, duty: 'rites', pres: 3, dept: '예조'},
  {id: 'hyeongjopanseo', n: '형조판서', r0: 17, r1: 17, type: 'mun', sal: 110, duty: 'justice', pres: 3, dept: '형조'},
  {id: 'daesaheon', n: '대사헌', r0: 16, r1: 16, type: 'mun', sal: 100, duty: 'censor', pres: 4, dept: '사헌부'},
  {id: 'champ', n: '참판', r0: 16, r1: 16, type: 'mun', sal: 95, duty: 'admin', pres: 3, dept: '육조'},
  {id: 'doseungji', n: '도승지', r0: 15, r1: 15, type: 'mun', sal: 85, duty: 'secretary', pres: 4, dept: '승정원'},
  {id: 'daesagan', n: '대사간', r0: 15, r1: 15, type: 'mun', sal: 80, duty: 'censor', pres: 3, dept: '사간원'},
  {id: 'buje', n: '부제학', r0: 15, r1: 15, type: 'mun', sal: 80, duty: 'scholar', pres: 3, dept: '홍문관'},
  {id: 'chamui', n: '참의', r0: 14, r1: 14, type: 'mun', sal: 70, duty: 'admin', pres: 2, dept: '육조'},
  {id: 'jip', n: '사간원 사간·집의', r0: 11, r1: 12, type: 'mun', sal: 55, duty: 'censor', pres: 2, dept: '삼사'},
  {id: 'eungyo', n: '홍문관 응교', r0: 11, r1: 12, type: 'mun', sal: 55, duty: 'scholar', pres: 2, dept: '홍문관'},
  {id: 'jeongrang', n: '이조 정랑', r0: 10, r1: 10, type: 'mun', sal: 45, duty: 'personnel', pres: 3, dept: '이조', key: 1},
  {id: 'jangryeong', n: '사헌부 장령·지평', r0: 8, r1: 12, type: 'mun', sal: 42, duty: 'censor', pres: 2, dept: '사헌부'},
  {id: 'gyori', n: '홍문관 교리·수찬', r0: 8, r1: 10, type: 'mun', sal: 40, duty: 'scholar', pres: 2, dept: '홍문관'},
  {id: 'jwarang', n: '육조 좌랑', r0: 8, r1: 8, type: 'mun', sal: 36, duty: 'admin', pres: 1, dept: '육조'},
  {id: 'jeonjeok', n: '성균관 전적', r0: 8, r1: 8, type: 'mun', sal: 34, duty: 'scholar', pres: 1, dept: '성균관'},
  {id: 'yesigwan', n: '예문관 검열·봉교', r0: 2, r1: 6, type: 'mun', sal: 26, duty: 'scholar', pres: 2, dept: '예문관'},
  {id: 'jeongja', n: '승문원 정자·저작', r0: 2, r1: 5, type: 'mun', sal: 24, duty: 'secretary', pres: 1, dept: '승문원'},
  {id: 'chambong', n: '능참봉(음직)', r0: 1, r1: 2, type: 'mun', sal: 18, duty: 'rites', pres: 1, dept: '능', eum: 1},
  // 지방관
  {id: 'gwanchal', n: '관찰사', r0: 16, r1: 17, type: 'ji', sal: 110, duty: 'province', pres: 4, dept: '감영'},
  {id: 'moksa', n: '목사', r0: 14, r1: 15, type: 'ji', sal: 80, duty: 'local', pres: 2, dept: '목'},
  {id: 'busa', n: '부사', r0: 13, r1: 13, type: 'ji', sal: 70, duty: 'local', pres: 2, dept: '부'},
  {id: 'gunsu', n: '군수', r0: 11, r1: 11, type: 'ji', sal: 55, duty: 'local', pres: 1, dept: '군'},
  {id: 'hyeollyeong', n: '현령', r0: 9, r1: 9, type: 'ji', sal: 45, duty: 'local', pres: 1, dept: '현'},
  {id: 'hyeongam', n: '현감', r0: 7, r1: 7, type: 'ji', sal: 40, duty: 'local', pres: 1, dept: '현'},
  // 무관
  {id: 'hullyeon', n: '훈련대장', r0: 16, r1: 16, type: 'mu', sal: 100, duty: 'military', pres: 3, dept: '훈련도감', from: 1594},
  {id: 'byeongsa', n: '병마절도사', r0: 16, r1: 16, type: 'mu', sal: 95, duty: 'border', pres: 3, dept: '병영'},
  {id: 'susa', n: '수군절도사', r0: 15, r1: 15, type: 'mu', sal: 85, duty: 'navy', pres: 3, dept: '수영'},
  {id: 'cheomsa', n: '첨절제사', r0: 13, r1: 13, type: 'mu', sal: 60, duty: 'border', pres: 1, dept: '진'},
  {id: 'manho', n: '만호', r0: 9, r1: 9, type: 'mu', sal: 40, duty: 'navy', pres: 1, dept: '진'},
  {id: 'seonjeon', n: '선전관', r0: 2, r1: 8, type: 'mu', sal: 28, duty: 'guard', pres: 1, dept: '선전관청'},
  {id: 'gwonnwan', n: '권관', r0: 1, r1: 1, type: 'mu', sal: 20, duty: 'border', pres: 0, dept: '진'}
];
const OFF = {}; OFFICES.forEach(o => OFF[o.id] = o);
// 1894 갑오개혁 이후 근대 관제(이름만 바꾼다)
const MODERN_OFF = {yeonguijeong: '총리대신', jwauijeong: '내부대신', uuijeong: '법부대신', ijopanseo: '궁내부대신', hojopanseo: '탁지부대신', byeongjopanseo: '군부대신', yejopanseo: '학부대신', hyeongjopanseo: '법부협판', daesaheon: '중추원 의관', champ: '협판', doseungji: '비서원승', chamui: '참서관', jeongrang: '주사', jwarang: '주사', gwanchal: '관찰사', moksa: '군수', busa: '군수', gunsu: '군수', hyeollyeong: '군수', hyeongam: '군수'};

/* ── 왕·통치자 ── trait: 정치 성향(사건·관직에 쓴다) */
const RULERS = [
  {n: '태조', y0: 1392, y1: 1398, t: '개국', d: '한양 천도(1394)와 개국 공신의 시대'},
  {n: '정종', y0: 1398, y1: 1400, t: '과도', d: '왕자의 난 뒤의 짧은 치세'},
  {n: '태종', y0: 1400, y1: 1418, t: '왕권', d: '사병 혁파·호패법·6조 직계제로 왕권을 굳혔다'},
  {n: '세종', y0: 1418, y1: 1450, t: '문치', d: '집현전·훈민정음·4군 6진·공법. 학문을 높이 산다'},
  {n: '문종', y0: 1450, y1: 1452, t: '문치', d: '병약한 학자 군주'},
  {n: '단종', y0: 1452, y1: 1455, t: '어린 왕', d: '대신이 정사를 좌우했다'},
  {n: '세조', y0: 1455, y1: 1468, t: '왕권', d: '계유정난으로 즉위. 공신(훈구)의 시대'},
  {n: '예종', y0: 1468, y1: 1469, t: '과도', d: ''},
  {n: '성종', y0: 1469, y1: 1494, t: '문치', d: '경국대전 완성, 사림 등용'},
  {n: '연산군', y0: 1494, y1: 1506, t: '폭정', d: '무오·갑자 사화. 직언이 위험하다'},
  {n: '중종', y0: 1506, y1: 1544, t: '반정', d: '중종반정. 조광조의 개혁과 기묘사화'},
  {n: '인종', y0: 1544, y1: 1545, t: '과도', d: ''},
  {n: '명종', y0: 1545, y1: 1567, t: '외척', d: '을사사화와 외척(윤원형)의 시대'},
  {n: '선조', y0: 1567, y1: 1608, t: '사림', d: '사림 정치와 붕당의 시작, 임진왜란'},
  {n: '광해군', y0: 1608, y1: 1623, t: '실리', d: '대동법(경기)·중립 외교, 북인 정권'},
  {n: '인조', y0: 1623, y1: 1649, t: '반정', d: '인조반정, 정묘·병자호란'},
  {n: '효종', y0: 1649, y1: 1659, t: '북벌', d: '북벌 준비, 무예를 높이 산다'},
  {n: '현종', y0: 1659, y1: 1674, t: '예송', d: '두 차례 예송'},
  {n: '숙종', y0: 1674, y1: 1720, t: '환국', d: '잦은 환국으로 붕당이 엎치락뒤치락한다'},
  {n: '경종', y0: 1720, y1: 1724, t: '과도', d: '신임옥사'},
  {n: '영조', y0: 1724, y1: 1776, t: '탕평', d: '탕평책·균역법. 붕당보다 능력을 본다'},
  {n: '정조', y0: 1776, y1: 1800, t: '탕평', d: '규장각·화성·신해통공. 학문을 높이 산다'},
  {n: '순조', y0: 1800, y1: 1834, t: '세도', d: '안동 김씨 세도 정치'},
  {n: '헌종', y0: 1834, y1: 1849, t: '세도', d: '풍양 조씨와 안동 김씨의 세도'},
  {n: '철종', y0: 1849, y1: 1863, t: '세도', d: '세도 정치의 절정과 삼정의 문란'},
  {n: '고종', y0: 1863, y1: 1907, t: '개항', d: '흥선대원군 섭정(1863~73), 개항·갑오개혁·대한제국(1897)'},
  {n: '순종', y0: 1907, y1: 1910, t: '망국', d: '대한제국 마지막 황제'},
  {n: '조선총독부', y0: 1910, y1: 1945, t: '식민', d: '일제 강점기. 조선 왕조의 관직은 없다'},
  {n: '미군정', y0: 1945, y1: 1948, t: '군정', d: '해방과 미·소 분할 점령'},
  {n: '이승만 정부', y0: 1948, y1: 1960, t: '정부', d: '대한민국 정부 수립, 농지 개혁, 6·25 전쟁'}
];
const rulerAt = y => RULERS.find(R => y >= R.y0 && y < R.y1) || RULERS[RULERS.length - 1];

/* ── 붕당 ── pw: [연도, 세력 0~100] 기준점(직선 보간). from/to 활동 기간, next: 갈라질 때 고를 당파 */
const FACTIONS = {
  gong: {n: '관료(공신)', c: '#8f8a7a', from: 1392, to: 1455, pw: [[1392, 100], [1455, 100]]},
  hun: {n: '훈구파', c: '#b0753c', from: 1455, to: 1575, pw: [[1455, 85], [1498, 80], [1506, 75], [1519, 70], [1545, 78], [1565, 40], [1575, 20]]},
  sa: {n: '사림파', c: '#5b8f5a', from: 1455, to: 1575, pw: [[1455, 15], [1470, 20], [1498, 12], [1506, 25], [1519, 15], [1545, 15], [1565, 60], [1575, 80]], split: 1575, into: ['dong', 'seo']},
  dong: {n: '동인', c: '#4f7fb5', from: 1575, to: 1591, pw: [[1575, 55], [1589, 35], [1591, 50]], split: 1591, into: ['nam', 'buk']},
  seo: {n: '서인', c: '#b5524f', from: 1575, to: 1683, pw: [[1575, 45], [1589, 62], [1592, 40], [1608, 15], [1623, 75], [1659, 60], [1674, 40], [1680, 65], [1683, 70]], split: 1683, into: ['no', 'so']},
  nam: {n: '남인', c: '#3f9a9a', from: 1591, to: 1900, pw: [[1591, 40], [1608, 20], [1623, 25], [1674, 55], [1680, 20], [1689, 60], [1694, 15], [1776, 28], [1800, 10], [1863, 15], [1900, 10]]},
  buk: {n: '북인', c: '#7a6bb0', from: 1591, to: 1623, pw: [[1591, 60], [1608, 80], [1623, 0]], fall: 1623},
  no: {n: '노론', c: '#a8423f', from: 1683, to: 1880, pw: [[1683, 55], [1694, 60], [1721, 40], [1724, 58], [1762, 70], [1800, 85], [1863, 55], [1880, 50]]},
  so: {n: '소론', c: '#d08a5a', from: 1683, to: 1880, pw: [[1683, 45], [1721, 62], [1728, 30], [1755, 12], [1800, 10], [1880, 8]]},
  su: {n: '척사·수구파', c: '#8a6a3a', from: 1880, to: 1905, pw: [[1880, 65], [1884, 70], [1894, 30], [1897, 45], [1905, 0]]},
  gae: {n: '개화파', c: '#3a7ad0', from: 1880, to: 1905, pw: [[1880, 20], [1884, 10], [1894, 65], [1896, 30], [1905, 0]]}
};
// 이 연도에 활동 중인 당파
const activeFactions = y => Object.keys(FACTIONS).filter(k => y >= FACTIONS[k].from && y < FACTIONS[k].to);
// 당파 계보(자동 승계): 사라진 당파 → 이어받는 당파
const FAC_HEIR = {gong: 'hun', hun: 'seo', buk: 'seo', dong: 'nam', no: 'su', so: 'gae', nam: 'su'};

/* ── 명문가(NPC 가문) ── seat: 본관(군현 이름), fac: [연도, 당파] 기준. 실존 성씨·본관이지만 게임 속 행보는 근사·창작이다 */
const CLANS = [
  {id: 'andong_kim', n: '안동 김씨', s: '김', seat: '안동', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'seo'], [1683, 'no']], pw: 55, note: '19세기 세도 가문'},
  {id: 'pungyang_jo', n: '풍양 조씨', s: '조', seat: '남양주', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'no']], pw: 40},
  {id: 'yeoheung_min', n: '여흥 민씨', s: '민', seat: '여주', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'no'], [1880, 'su']], pw: 40},
  {id: 'gwangsan_kim', n: '광산 김씨', s: '김', seat: '광주(전라)', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'seo'], [1683, 'no']], pw: 45},
  {id: 'eunjin_song', n: '은진 송씨', s: '송', seat: '논산', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'seo'], [1683, 'no']], pw: 40},
  {id: 'papyeong_yun', n: '파평 윤씨', s: '윤', seat: '파주', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'so']], pw: 50},
  {id: 'cheongsong_sim', n: '청송 심씨', s: '심', seat: '청송', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'so']], pw: 40},
  {id: 'dongrae_jeong', n: '동래 정씨', s: '정', seat: '동래', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'so']], pw: 45},
  {id: 'hansan_yi', n: '한산 이씨', s: '이', seat: '서천', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'dong'], [1591, 'buk'], [1623, 'nam']], pw: 40},
  {id: 'jinju_ha', n: '진주 하씨', s: '하', seat: '진주', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'dong'], [1591, 'buk'], [1623, 'nam']], pw: 25},
  {id: 'pungsan_ryu', n: '풍산 류씨', s: '류', seat: '안동', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'dong'], [1591, 'nam']], pw: 35, note: '류성룡의 가문'},
  {id: 'jinseong_yi', n: '진성 이씨', s: '이', seat: '안동', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'dong'], [1591, 'nam']], pw: 30, note: '이황의 가문'},
  {id: 'deoksu_yi', n: '덕수 이씨', s: '이', seat: '개성', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'seo'], [1683, 'no']], pw: 35, note: '이이·이순신의 가문'},
  {id: 'yeonan_yi', n: '연안 이씨', s: '이', seat: '연안', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'no']], pw: 40},
  {id: 'bannam_park', n: '반남 박씨', s: '박', seat: '나주', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'so'], [1800, 'no'], [1880, 'gae']], pw: 40},
  {id: 'daegu_seo', n: '대구 서씨', s: '서', seat: '대구', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'no']], pw: 35},
  {id: 'gyeongju_yi', n: '경주 이씨', s: '이', seat: '경주', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'so']], pw: 35},
  {id: 'yeoyang_jin', n: '여양 진씨', s: '진', seat: '홍성', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'dong'], [1591, 'nam']], pw: 20},
  {id: 'jeonju_yi', n: '전주 이씨(종친)', s: '이', seat: '전주', fac: [[1394, 'gong']], pw: 60, royal: 1, note: '왕실. 종친은 관직에 나가지 않는다'},
  {id: 'cheongju_han', n: '청주 한씨', s: '한', seat: '청주', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'no']], pw: 50, note: '한명회의 가문'},
  {id: 'goryeong_sin', n: '고령 신씨', s: '신', seat: '고령', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'no']], pw: 40, note: '신숙주의 가문'},
  {id: 'yangju_jo', n: '한양 조씨', s: '조', seat: '양주', fac: [[1394, 'gong'], [1455, 'sa'], [1575, 'seo'], [1683, 'no']], pw: 30, note: '조광조의 가문'},
  {id: 'uiryeong_nam', n: '의령 남씨', s: '남', seat: '의령', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'dong'], [1591, 'nam']], pw: 25},
  {id: 'pyeongsan_sin', n: '평산 신씨', s: '신', seat: '평산', fac: [[1394, 'gong'], [1455, 'hun'], [1575, 'seo'], [1683, 'no']], pw: 30}
];
const clanFacAt = (C, y) => { let f = C.fac[0][1]; C.fac.forEach(([y0, k]) => { if (y >= y0) f = k; }); return f; };

/* ── 플레이어 가문으로 고를 수 있는 성씨·본관 ── 위의 명문가와 겹치지 않는 가상의 소가문(향반) */
const PLAYER_CLANS = [
  {s: '김', bon: '선산', seat: '구미'}, {s: '이', bon: '성주', seat: '성주'}, {s: '박', bon: '밀양', seat: '밀양'}, {s: '최', bon: '경주', seat: '경주'},
  {s: '정', bon: '진양', seat: '진주'}, {s: '강', bon: '진주', seat: '진주'}, {s: '조', bon: '함안', seat: '함안'}, {s: '윤', bon: '해남', seat: '해남'},
  {s: '장', bon: '인동', seat: '구미'}, {s: '임', bon: '나주', seat: '나주'}, {s: '한', bon: '곡산', seat: '곡산'}, {s: '오', bon: '해주', seat: '해주'},
  {s: '서', bon: '이천', seat: '이천'}, {s: '권', bon: '예천', seat: '예천'}, {s: '황', bon: '장수', seat: '장수'}, {s: '송', bon: '여산', seat: '익산'},
  {s: '홍', bon: '남양', seat: '화성'}, {s: '유', bon: '문화', seat: '신천'}, {s: '노', bon: '교하', seat: '파주'}, {s: '신', bon: '영산', seat: '창녕'}
];

/* ── 이름 ── 두 글자 이름(남), 여자는 "○씨"로 부르되 족보용 이름을 둔다 */
const NAME_M1 = '경계광국규근기길남대덕도동득만명무문민백범병봉사상서석선성세수순승시신양언여연영옥용우원유윤의익인일장재정종주준중지진창천철충치태택필학한해헌현형호홍화효후흥희';
const NAME_M2 = '겸경계관구국규근기길년노눌담대덕도돈동래량렬로룡륜립만명모무문미민백범보복봉빈상서석선설성세소수숙순술승시식신악안약양언엽영예오옥온완용우욱원위유윤응의익인일임장재전정조종주준중지직진집징찬창채철청초춘충치탁태택필하학한항해행헌혁현협형호홍화환황회효후훈휘흠흥희';
const NAME_F = ['정숙', '순덕', '말순', '옥분', '귀덕', '복례', '정임', '덕희', '순례', '연이', '봉선', '숙희', '경숙', '영애', '월선', '은덕', '보배', '분이', '금례', '신애'];

/* ── 지역 ── 8도별 땅값(석/마지기)·수확(석/마지기, 소작료 전) 기본값과 시대 배율 */
const DO_INFO = {
  gg: {n: '경기도', land: 14, yld: 1.5}, cc: {n: '충청도', land: 12, yld: 1.7}, jl: {n: '전라도', land: 11, yld: 2.0}, gs: {n: '경상도', land: 11, yld: 1.8},
  gw: {n: '강원도', land: 7, yld: 1.1}, hh: {n: '황해도', land: 9, yld: 1.6}, pa: {n: '평안도', land: 8, yld: 1.3}, hg: {n: '함경도', land: 6, yld: 1.0}
};
// 쌀값 배율(석 → 그 시대의 체감 가치): 게임 안 재산은 계속 "석"으로 센다. 1910년부터는 "원"을 같이 보여 준다(1석 ≈ 15원 근사, 1940년대 물가 급등)
const WON_PER_SEOK = [[1910, 15], [1920, 35], [1930, 20], [1940, 30], [1945, 300], [1950, 3000], [1953, 12000]];

/* ── 문양 표식(지도) ── icons.js의 문양 이름 */
const MARK_ICONS = {home: 'm_home', land: 'm_field', sadang: 'm_shrine', seowon: 'm_academy', office: 'm_office', biz: 'm_shop', war: 'm_war', capital: 'm_palace', clan: 'm_clan'};
