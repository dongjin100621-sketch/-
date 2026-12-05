'use strict';
/* 자본의 대륙 — 기술 나무
   빅토리아 3의 기술 나무에서 착안했다: 분야마다 시대 열(I~V)로 나눈 나무이고, 모든 기술에 선행 기술이 있으며(다른 분야 선행도 있음),
   연구 가능 연도보다 최대 TECH_AHEAD년 일찍 연구할 수 있지만 그만큼 비싸다. 연구 대기열과 "경로 연구"(잠긴 기술까지 빠진 선행 기술을 차례로)를 쓴다.
   선행 관계는 실제 기술사의 대략적인 계보를 게임용으로 단순화한 것이다. */

const TECH_ERAS = [
  {n: 'I', d: '증기와 운하', y0: 1836, y1: 1870},
  {n: 'II', d: '철강과 전기', y0: 1870, y1: 1914},
  {n: 'III', d: '대량 생산', y0: 1914, y1: 1946},
  {n: 'IV', d: '전자와 우주', y0: 1946, y1: 1991},
  {n: 'V', d: '정보와 AI', y0: 1991, y1: 2100}
];
const TECH_AHEAD = 10; // 연구 가능 연도보다 이만큼 일찍 연구할 수 있다
const TECH_AHEAD_COST = 0.12; // 1년 앞설 때마다 연구비 +12%

// 선행 기술(배열). 여기 적은 것이 data.js/data2.js의 req를 대신한다.
const TECH_REQS = {
  // 경영
  expmkt: [], brand: ['expmkt', 'telegraph'], holding: ['expmkt'], mform: ['holding', 'tabulator'], hollywood: ['brand', 'broadcast'],
  multinational: ['mform'], esg: ['multinational'],
  // 생산 공정
  steamengine: [], mech: [], interchange: ['mech'], taylor: ['interchange'], qc: ['taylor'], auto: ['qc', 'assembly'],
  robot: ['auto', 'ic'], lean: ['auto'], sixsigma: ['qc'], smartfac: ['robot', 'cloud'],
  // 기계·교통·국방
  steamboat: ['steamengine'], sewing: ['interchange'], bessemer: ['steamengine'], steelrail: ['bessemer'], steelship: ['bessemer', 'steamboat'],
  bonsack: ['mech'], skyscraper: ['bessemer'], openhearth: ['bessemer'], airbrake: ['steelrail'], draper: ['mech'],
  assembly: ['interchange', 'electricity'], allmetal: ['assembly'], diesel: ['steelrail'], welded: ['steelship'], jet: ['allmetal'],
  bof: ['openhearth'], nuclearship: ['welded'], missile: ['jet'], interstate: ['diesel', 'portland'], space: ['missile'],
  cnc: ['assembly', 'mainframe'], widebody: ['jet'], minimill: ['bof'], stealth: ['missile', 'micro'], hybrid: ['lean'],
  ev: ['hybrid'], reusable: ['space'], adas: ['ev', 'aichip'],
  // 소재·화학
  vulcan: [], dynamite: ['vulcan'], portland: [], bakelite: ['vulcan'], haber: ['dynamite'], nylon: ['bakelite'],
  plastics: ['nylon', 'catcrack'], carbon: ['plastics'], cathode: ['gigafactory'],
  // 정보 통신·미디어
  telegraph: [], telephone: ['telegraph'], tabulator: ['telegraph'], movies: ['film'], broadcast: ['movies', 'radio'],
  mainframe: ['tabulator', 'transistor'], pc: ['mainframe', 'micro'], cellular: ['telephone', 'ic'], erp: ['mainframe'],
  search: ['pc'], fintech: ['search'], cloud: ['search'], streaming: ['broadcast', 'search'], dx: ['erp', 'cloud'],
  g5: ['cellular'], aiplat: ['cloud', 'aichip'],
  // 물류·유통
  canning: [], refrig: ['canning'], mailorder: ['canning'], coldchain: ['refrig', 'electricity'], container: ['welded'],
  franchise: ['coldchain'], bigbox: ['mailorder', 'interstate'], barcode: ['bigbox', 'ic'], scm: ['container', 'barcode'],
  ecommerce: ['bigbox', 'search'], smartlog: ['scm'],
  // 전기·전자
  electricity: ['steamengine'], film: [], acpower: ['electricity'], radio: ['electricity'], tv: ['radio'], transistor: ['radio'],
  xerography: ['film'], ic: ['transistor'], micro: ['ic'], foundry: ['micro'], lcd: ['transistor'], smart: ['pc', 'cellular', 'lcd'],
  finfet: ['micro'], aichip: ['finfet'], euv: ['finfet'],
  // 에너지·자원
  steamshovel: ['steamengine'], rotary: ['steamengine'], openpit: ['steamshovel'], cracking: ['rotary'], explore: ['rotary'],
  catcrack: ['cracking'], offshore: ['rotary', 'explore'], contminer: ['steamshovel'], taconite: ['steamshovel'], nuclear: ['electricity'],
  cogen: ['acpower'], deepsea: ['offshore'], fracking: ['offshore'], re100: ['cogen'], gigafactory: ['ev'],
  // 바이오
  antibiotic: ['haber'], vaccine: ['antibiotic'], biotech: ['antibiotic'], cdmo: ['biotech'], altprotein: ['coldchain'], mrna: ['biotech']
};
(function () {
  const ids = new Set(TECHS.map(T => T.id));
  TECHS.forEach(T => {
    let r = TECH_REQS[T.id];
    if (!r) r = T.req ? [T.req] : []; // 표에 없는 기술(나중에 추가된 것)은 원래 req를 쓴다
    T.reqs = r.filter(x => ids.has(x));
    T.req = T.reqs[0] || null; // 옛 코드 호환
    T.era = TECH_ERAS.findIndex(E => T.y >= E.y0 && T.y < E.y1);
  });
})();
function techEra(T) { return TECH_ERAS[T.era]; }
function techMissing(C, id) { return TK[id].reqs.filter(r => C.techs[r] == null); }
function techAheadYears(S, id) { return Math.max(0, TK[id].y - yearF(S)); }
// 잠긴 기술까지 빠진 선행 기술을 연구 순서대로(선행이 먼저)
function techPath(C, id) {
  const out = [], seen = new Set();
  const walk = x => {
    if (seen.has(x) || C.techs[x] != null) return;
    seen.add(x);
    TK[x].reqs.slice().sort((a, b) => TK[a].y - TK[b].y).forEach(walk);
    out.push(x);
  };
  walk(id);
  return out;
}
// 이 기술을 선행으로 삼는 기술(나무 화면의 "다음 기술")
function techNext(id) { return TECHS.filter(T => T.reqs.includes(id)); }
// 연구 대기열: 앞에서부터 지금 연구할 수 있는 것을 꺼낸다
function techQueueNext(S, C) {
  const q = C.rnd.q || (C.rnd.q = []);
  for (let i = 0; i < q.length; i++) {
    const id = q[i];
    if (C.techs[id] != null) { q.splice(i, 1); i--; continue; }
    if (!techBlock(S, C, id)) { q.splice(i, 1); return id; }
  }
  return null;
}
