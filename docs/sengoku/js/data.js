'use strict';
/* 전국 가문기 — 기본 자료
   시대·쇼군과 천하인·다이묘 세력·영지 변천·직책·관위·무가·특성·이름. 연대와 인물은 실제 역사를 따르고,
   영지 변천(TERR)은 령제국 단위로 단순화한 근사, 수치(세력·녹봉·수확 등)는 게임용 근사다.
   인물·가문 경영 장르의 체계에서 착안한 창작 구현이다. 일본어 고유명사는 국립국어원 외래어 표기법을 따른다. */

const START_YEAR = 1467, END_YEAR = 1616;
const yearOf = t => START_YEAR + Math.floor(t / 12);
const yearF = S => START_YEAR + S.t / 12;
const monthOf = t => t % 12 + 1;
const dateStr = t => `${yearOf(t)}년 ${monthOf(t)}월`;
// 간지(연도 → 육십갑자) — 일본에서도 같은 간지를 쓴다
const GAN = '갑을병정무기경신임계', JI = '자축인묘진사오미신유술해';
const ganji = y => GAN[(y - 4) % 10] + JI[(y - 4) % 12];
// 연호(일본 원호) — 실제 개원 연도
const NENGO = [[1467, '오닌'], [1469, '분메이'], [1487, '조쿄'], [1489, '엔토쿠'], [1492, '메이오'], [1501, '분키'], [1504, '에이쇼'], [1521, '다이에이'], [1528, '교로쿠'], [1532, '덴분'], [1555, '고지'], [1558, '에이로쿠'], [1570, '겐키'], [1573, '덴쇼'], [1592, '분로쿠'], [1596, '게이초'], [1615, '겐나']];
const nengo = y => { let n = NENGO[0]; NENGO.forEach(e => { if (y >= e[0]) n = e; }); return `${n[1]} ${y - n[0] + 1 === 1 ? '원' : y - n[0] + 1}년`; };

/* ── 능력치(5) ── 내부 키는 그대로 두고 뜻을 무가에 맞춘다 */
const STATS = [
  {k: 'hak', n: '교양', d: '학문·와카·렌가·다도. 출사 심사, 우필·다도두 직무, 자녀 교육'},
  {k: 'jeong', n: '내정', d: '행정·재정·검지. 영지 수확, 부교·다이칸 직무, 근무 평정'},
  {k: 'mu', n: '무용', d: '창·활·말·병법. 출진의 공, 전란 생존, 무장 직책'},
  {k: 'cheo', n: '처세', d: '사귐·언변. 혼인, 천거, 주군 곁에서의 입지'},
  {k: 'mo', n: '지략', d: '책략·정보. 모반·숙청을 피하고 정적을 견제'}
];
const STAT_K = STATS.map(s => s.k);

/* ── 특성 ── st: 능력치 보정, 그 밖의 효과는 sim에서 이름으로 쓴다 */
const TRAITS = {
  geun: {n: '근면', d: '직무 평정·수확 관리가 좋다', st: {jeong: 2}, opp: 'na'},
  na: {n: '나태', d: '평정이 나쁘다', st: {jeong: -2, hak: -1}, opp: 'geun'},
  cheong: {n: '청렴', d: '뇌물을 받지 않는다. 숙청 위험 감소, 명망 상승', st: {}, opp: 'tam'},
  tam: {n: '탐욕', d: '재물이 늘지만 처벌 위험이 크다', st: {jeong: 1}, opp: 'cheong'},
  gang: {n: '강직', d: '간언이 무겁다. 주군이 바뀔 때 위험', st: {hak: 1, cheo: -1}, opp: 'yu'},
  yu: {n: '유순', d: '다툼에 휩쓸리지 않는다', st: {cheo: 1}, opp: 'gang'},
  on: {n: '온후', d: '영민의 민심이 좋다', st: {cheo: 1}, opp: 'naeng'},
  naeng: {n: '냉혹', d: '수탈이 쉬우나 민심이 나쁘다', st: {mo: 1, cheo: -1}, opp: 'on'},
  yong: {n: '용맹', d: '출진·전란에서 강하다', st: {mu: 2}, opp: 'geop'},
  geop: {n: '겁약', d: '전란을 잘 피하지만 명망이 낮다', st: {mu: -2, mo: 1}, opp: 'yong'},
  hyo: {n: '효성', d: '조상 공양. 가문 명망 상승', st: {}},
  hakgu: {n: '학구', d: '교양이 빨리 는다', st: {hak: 2}},
  oman: {n: '오만', d: '처세가 나쁘다', st: {cheo: -2}, opp: 'gyeom'},
  gyeom: {n: '겸손', d: '처세가 좋다', st: {cheo: 1}, opp: 'oman'},
  // 타고난 것
  chong: {n: '총명', d: '모든 능력치 +1, 교양 +2', st: {hak: 3, jeong: 1, mu: 1, cheo: 1, mo: 1}, born: 1, opp: 'u'},
  u: {n: '우둔', d: '모든 능력치 −1, 교양 −2', st: {hak: -3, jeong: -1, mu: -1, cheo: -1, mo: -1}, born: 1, opp: 'chong'},
  ganggeon: {n: '강건', d: '오래 산다', st: {mu: 1}, born: 1, opp: 'heoyak'},
  heoyak: {n: '허약', d: '병에 약하다', st: {mu: -2}, born: 1, opp: 'ganggeon'},
  // 얻는 것
  byeong: {n: '병환', d: '앓고 있다(사망 위험 증가)', st: {jeong: -1, hak: -1}, temp: 1},
  bu: {n: '부상', d: '싸움터에서 다쳤다', st: {mu: -2}, temp: 1},
  yubae: {n: '칩거 이력', d: '한때 근신·유배를 당했다', st: {cheo: -1}}
};
const PERSONALITY = ['geun', 'na', 'cheong', 'tam', 'gang', 'yu', 'on', 'naeng', 'yong', 'geop', 'hyo', 'hakgu', 'oman', 'gyeom'];
// 교육 등급(자녀가 16세에 얻는다): 분야별 1~4등급
const EDU = {hak: ['절 공부', '아시카가 학교 수학', '와카·렌가의 명수', '당대의 문인'], jeong: ['집안 살림', '다이칸 견문', '능리(能吏)', '명부교감'], mu: ['궁마술', '창술 수련', '병법가', '명장감'], cheo: ['사교', '언변가', '다인(茶人)', '당대의 명사'], mo: ['눈치', '책략가', '군사(軍師)', '모신']};

/* ── 관위(官位) ── idx 1~18. 무가의 관위는 조정에 청해 받는 명예 위계다 */
const RANKS = ['무위', '소초위', '대초위', '종8위', '정8위', '종7위', '정7위', '종6위', '정6위', '종5위하', '종5위상', '정5위하', '정5위상', '종4위하', '종4위상', '정4위', '종3위', '정3위·종2위', '정2위 이상'];
const rankName = r => RANKS[r] || '무위';

/* ── 직책 ── r0~r1: 맡을 수 있는 관위 범위, type mun(가중 행정)/ji(영지 지배)/mu(무장), sal 녹(석/년), duty 직무 종류, pres 달마다 명망
   다이묘 가중(家中)의 직책은 집안마다 이름이 달랐다. 여기서는 널리 쓰인 이름으로 묶은 근사다 */
const OFFICES = [
  // 가중 중신
  {id: 'hitto', n: '필두 가로', r0: 18, r1: 18, type: 'mun', sal: 242, duty: 'court', pres: 6, dept: '가로', top: 1},
  {id: 'karo', n: '가로', r0: 17, r1: 18, type: 'mun', sal: 188, duty: 'court', pres: 5, dept: '가로', top: 1},
  {id: 'shukuro', n: '숙로', r0: 17, r1: 18, type: 'mun', sal: 160, duty: 'court', pres: 4, dept: '가로', top: 1},
  {id: 'kanjo', n: '간조 부교', r0: 16, r1: 17, type: 'mun', sal: 112, duty: 'finance', pres: 4, dept: '부교'},
  {id: 'jisha', n: '지샤 부교', r0: 16, r1: 17, type: 'mun', sal: 102, duty: 'rites', pres: 3, dept: '부교'},
  {id: 'machi', n: '마치 부교', r0: 15, r1: 17, type: 'mun', sal: 102, duty: 'justice', pres: 3, dept: '부교'},
  {id: 'ometsuke', n: '오메쓰케', r0: 15, r1: 16, type: 'mun', sal: 92, duty: 'censor', pres: 4, dept: '감찰'},
  {id: 'yonin', n: '요닌', r0: 14, r1: 16, type: 'mun', sal: 81, duty: 'personnel', pres: 3, dept: '측근', key: 1},
  {id: 'yuhitsu', n: '우필', r0: 12, r1: 15, type: 'mun', sal: 58, duty: 'secretary', pres: 3, dept: '측근'},
  {id: 'sadogashira', n: '다도두', r0: 11, r1: 14, type: 'mun', sal: 54, duty: 'scholar', pres: 3, dept: '측근', from: 1555},
  {id: 'kinju', n: '근습', r0: 8, r1: 12, type: 'mun', sal: 40, duty: 'secretary', pres: 2, dept: '측근'},
  {id: 'metsuke', n: '메쓰케', r0: 8, r1: 12, type: 'mun', sal: 38, duty: 'censor', pres: 2, dept: '감찰'},
  {id: 'tedai', n: '부교 데다이', r0: 6, r1: 10, type: 'mun', sal: 30, duty: 'admin', pres: 1, dept: '부교'},
  {id: 'yuhitsu_s', n: '서기(右筆衆)', r0: 2, r1: 7, type: 'mun', sal: 21, duty: 'scholar', pres: 1, dept: '측근'},
  {id: 'kosho', n: '고쇼(소성)', r0: 1, r1: 4, type: 'mun', sal: 18, duty: 'rites', pres: 1, dept: '측근', eum: 1},
  // 영지 지배
  {id: 'shugodai', n: '슈고다이', r0: 16, r1: 17, type: 'ji', sal: 160, duty: 'province', pres: 4, dept: '구니'},
  {id: 'joshu', n: '성주(지성)', r0: 14, r1: 15, type: 'ji', sal: 112, duty: 'local', pres: 3, dept: '성'},
  {id: 'gundai', n: '군다이', r0: 12, r1: 13, type: 'ji', sal: 81, duty: 'local', pres: 2, dept: '군'},
  {id: 'daikan', n: '다이칸', r0: 9, r1: 11, type: 'ji', sal: 54, duty: 'local', pres: 1, dept: '직할령'},
  {id: 'jito', n: '촌락 지토', r0: 7, r1: 8, type: 'ji', sal: 40, duty: 'local', pres: 1, dept: '촌'},
  // 무장
  {id: 'samuraidaisho', n: '사무라이 대장', r0: 16, r1: 17, type: 'mu', sal: 160, duty: 'military', pres: 4, dept: '군단'},
  {id: 'hatamoto', n: '하타모토 대장', r0: 15, r1: 16, type: 'mu', sal: 120, duty: 'guard', pres: 3, dept: '본진'},
  {id: 'suigun', n: '수군 대장', r0: 14, r1: 16, type: 'mu', sal: 102, duty: 'navy', pres: 3, dept: '수군'},
  {id: 'joban', n: '성번(성대)', r0: 13, r1: 14, type: 'mu', sal: 86, duty: 'border', pres: 2, dept: '지성'},
  {id: 'ashigarudaisho', n: '아시가루 대장', r0: 11, r1: 13, type: 'mu', sal: 64, duty: 'border', pres: 2, dept: '아시가루대'},
  {id: 'teppo', n: '철포 대장', r0: 9, r1: 12, type: 'mu', sal: 54, duty: 'military', pres: 2, dept: '철포대', from: 1550},
  {id: 'umamawari', n: '우마마와리', r0: 2, r1: 8, type: 'mu', sal: 32, duty: 'guard', pres: 1, dept: '본진'},
  {id: 'kogashira', n: '아시가루 고가시라', r0: 1, r1: 2, type: 'mu', sal: 20, duty: 'border', pres: 0, dept: '아시가루대'}
];
const OFF = {}; OFFICES.forEach(o => OFF[o.id] = o);

/* ── 쇼군·천하인 ── t: 정국 성격(사건·출사에 쓴다) */
const RULERS = [
  {n: '아시카가 요시마사', y0: 1449, y1: 1473, t: '난세', d: '8대 쇼군. 후계 다툼이 오닌의 난(1467~77)으로 번졌다', who: '쇼군'},
  {n: '아시카가 요시히사', y0: 1473, y1: 1489, t: '난세', d: '9대 쇼군. 롯카쿠 정벌 진중에서 죽었다', who: '쇼군'},
  {n: '아시카가 요시타네', y0: 1490, y1: 1493, t: '관령', d: '10대 쇼군. 메이오 정변(1493)으로 쫓겨났다', who: '쇼군'},
  {n: '아시카가 요시즈미', y0: 1493, y1: 1508, t: '관령', d: '11대 쇼군. 관령 호소카와 마사모토가 정사를 쥐었다', who: '쇼군'},
  {n: '아시카가 요시타네(재임)', y0: 1508, y1: 1521, t: '관령', d: '오우치 요시오키의 상경으로 쇼군에 복귀', who: '쇼군'},
  {n: '아시카가 요시하루', y0: 1521, y1: 1546, t: '관령', d: '12대 쇼군. 호소카와 다카쿠니·하루모토의 다툼 속에 교토를 들락거렸다', who: '쇼군'},
  {n: '아시카가 요시테루', y0: 1546, y1: 1565, t: '미요시', d: '13대 쇼군. 미요시 나가요시가 기나이를 쥐었다. 에이로쿠의 변(1565)으로 죽었다', who: '쇼군'},
  {n: '아시카가 요시히데', y0: 1565, y1: 1568, t: '미요시', d: '14대 쇼군. 미요시 삼인중이 옹립', who: '쇼군'},
  {n: '아시카가 요시아키', y0: 1568, y1: 1573, t: '상락', d: '15대 쇼군. 오다 노부나가와 함께 상경했다가 대립해 교토에서 쫓겨났다', who: '쇼군'},
  {n: '오다 노부나가', y0: 1573, y1: 1582, t: '천하포무', d: '무로마치 막부를 끝내고 기나이를 평정. 재능을 높이 사고 혁신을 즐긴다', who: '천하인'},
  {n: '하시바(도요토미) 히데요시', y0: 1582, y1: 1598, t: '통일', d: '혼노지의 변 뒤 천하를 이었다. 관백(1585)·다이코 검지·도수령(1588)', who: '천하인'},
  {n: '고다이로·고부교', y0: 1598, y1: 1600, t: '대로', d: '히데요시가 죽고 어린 히데요리를 다섯 대로와 다섯 부교가 받쳤다', who: '정권'},
  {n: '도쿠가와 이에야스', y0: 1600, y1: 1605, t: '막부', d: '세키가하라에서 이기고 정이대장군(1603). 에도 막부를 열었다', who: '쇼군'},
  {n: '도쿠가와 히데타다', y0: 1605, y1: 1623, t: '막부', d: '2대 쇼군. 오고쇼 이에야스가 슨푸에서 실권을 쥐었다. 오사카 전투(1614~15)', who: '쇼군'}
];
const rulerAt = y => RULERS.find(R => y >= R.y0 && y < R.y1) || RULERS[RULERS.length - 1];

/* ── 다이묘 세력 ── c: 색. 영지(TERR)에서 세력값·활동 기간을 계산한다 */
const FACTIONS = {
  bakufu: {n: '아시카가 쇼군가', c: '#8a7a5a'},
  hosokawa: {n: '호소카와', c: '#3f7fb0'},
  yamana: {n: '야마나', c: '#b0433f'},
  ouchi: {n: '오우치', c: '#7a5aa0'},
  shiba: {n: '시바', c: '#6a8a6a'},
  hatakeyama: {n: '하타케야마', c: '#a07a3a'},
  kyogoku: {n: '교고쿠', c: '#5a9a9a'},
  rokkaku: {n: '롯카쿠', c: '#9a6a8a'},
  toki: {n: '도키', c: '#8aa04a'},
  akamatsu: {n: '아카마쓰', c: '#c0604a'},
  kitabatake: {n: '기타바타케', c: '#7aa07a'},
  kofuku: {n: '고후쿠지·야마토 국인', c: '#a08a6a'},
  uesugi_k: {n: '간토 우에스기', c: '#4a6aa0'},
  koga: {n: '고가 공방', c: '#7a8a9a'},
  uesugi: {n: '에치고 나가오·우에스기', c: '#2f5a8f'},
  imagawa: {n: '이마가와', c: '#c09a3a'},
  takeda: {n: '다케다', c: '#b02f2f'},
  hojo: {n: '호조', c: '#3a8a5a'},
  satomi: {n: '사토미', c: '#8a6a4a'},
  satake: {n: '사타케', c: '#6a6ab0'},
  date: {n: '다테', c: '#33336e'},
  ashina: {n: '아시나', c: '#6a4a2f'},
  nanbu: {n: '난부', c: '#4a7a3a'},
  ando: {n: '안도(아키타)', c: '#8a9a6a'},
  mogami: {n: '모가미', c: '#aa7aa0'},
  asakura: {n: '아사쿠라', c: '#4a8a8a'},
  ikko: {n: '혼간지(잇코 잇키)', c: '#9a8a5a'},
  oda: {n: '오다', c: '#d0a020'},
  saito: {n: '사이토', c: '#5a7a2a'},
  asai: {n: '아자이', c: '#3a5a8a'},
  miyoshi: {n: '미요시', c: '#8a3a6a'},
  amago: {n: '아마고', c: '#3a6a3a'},
  mori: {n: '모리', c: '#c03a3a'},
  ukita: {n: '우키타', c: '#a05a8a'},
  chosokabe: {n: '조소카베', c: '#6a3a2a'},
  kono: {n: '고노', c: '#5aa0a0'},
  ichijo: {n: '도사 이치조', c: '#a0a0c0'},
  otomo: {n: '오토모', c: '#3a3a9a'},
  ryuzoji: {n: '쇼니·류조지', c: '#8a5a3a'},
  ito: {n: '이토', c: '#9a9a4a'},
  shimazu: {n: '시마즈', c: '#4a4a4a'},
  so: {n: '소', c: '#7a7a7a'},
  tokugawa: {n: '도쿠가와(마쓰다이라)', c: '#2f6a4a'},
  toyotomi: {n: '하시바·도요토미', c: '#c08a20'},
  maeda: {n: '마에다', c: '#8a4a8a'},
  kobayakawa: {n: '고바야카와', c: '#b06a6a'},
  kuroda: {n: '구로다', c: '#2a2a2a'},
  kato: {n: '가토', c: '#6a6a2a'},
  nabeshima: {n: '나베시마', c: '#9a4a4a'},
  fukushima: {n: '후쿠시마', c: '#4a6a8a'},
  ikeda: {n: '이케다', c: '#8aa0c0'},
  yamauchi: {n: '야마우치', c: '#6a8a4a'},
  hachisuka: {n: '하치스카', c: '#a06a4a'},
  todo: {n: '도도', c: '#5a5a8a'},
  gamo: {n: '가모', c: '#9a6a2a'},
  misc: {n: '여러 국인 세력', c: '#9a9080'}
};

/* ── 영지 변천 ── 연도: '세력:령제국,령제국 세력:…'. 그 해부터 다음 기준 연도 전까지 유지.
   한 구니 안에서도 실제로는 여러 세력이 엇갈렸다. 가장 큰 세력 하나로 단순화한 근사다 */
const TERR_SRC = {
  1467: 'bakufu:yamashiro hosokawa:settsu,tanba,sanuki,awa,tosa,awaji,izumi,bitchu,mikawa yamana:tajima,inaba,hoki,bingo,harima,bizen,mimasaka,iga ouchi:suo,nagato,buzen,chikuzen,aki,iwami shiba:owari,echizen,totomi hatakeyama:kawachi,kii,etchu,noto kyogoku:izumo,oki,hida rokkaku:omi toki:mino kitabatake:ise,shima kofuku:yamato imagawa:suruga takeda:kai uesugi_k:kozuke,musashi,sagami,izu koga:shimotsuke,shimosa,kazusa satomi:awa_b satake:hitachi uesugi:echigo,sado ashina:mutsu_a nanbu:mutsu_n,mutsu_c misc:mutsu_s,shinano,wakasa,tango,kaga,chikugo,higo,iki ando:dewa_n mogami:dewa_s otomo:bungo ryuzoji:hizen ito:hyuga shimazu:satsuma,osumi so:tsushima kono:iyo',
  1495: 'akamatsu:harima,bizen,mimasaka asakura:echizen ikko:kaga amago:izumo hojo:izu',
  1520: 'hosokawa:yamashiro hojo:izu,sagami imagawa:totomi ichijo:tosa amago:izumo,oki date:mutsu_a',
  1532: 'amago:hoki,mimasaka akamatsu:harima,bizen',
  1550: 'miyoshi:yamashiro,settsu,izumi,awa,sanuki,awaji,tanba oda:owari saito:mino imagawa:mikawa hojo:musashi satomi:kazusa misc:etchu,mikawa,shinano amago:bitchu mori:aki otomo:higo,chikugo ashina:mutsu_a',
  1557: 'mori:suo,nagato,bingo otomo:buzen,chikuzen takeda:shinano miyoshi:kawachi',
  1561: 'tokugawa:mikawa miyoshi:yamato hojo:kozuke mori:bitchu',
  1563: 'mori:iwami asai:omi misc:shimotsuke',
  1567: 'mori:izumo,oki,hoki oda:mino',
  1570: 'oda:ise,shima,yamashiro,settsu,izumi tokugawa:totomi takeda:suruga ukita:bizen,mimasaka',
  1574: 'oda:omi,kawachi,yamato,echizen,wakasa misc:tanba ikko:echizen chosokabe:tosa',
  1576: 'oda:echizen,yamato uesugi:etchu ikko:kaga',
  1578: 'uesugi:noto shimazu:hyuga',
  1580: 'oda:harima,tajima,iga,tanba,kaga hosokawa:tango ryuzoji:chikugo',
  1582: 'oda:kai,shinano,inaba,noto,etchu tokugawa:suruga',
  1583: 'toyotomi:yamashiro,settsu,kawachi,izumi,harima,tajima,inaba,tanba,omi,wakasa,echizen,mino,awaji,yamato maeda:kaga,noto oda:owari,ise,iga,shima misc:etchu tokugawa:kai,shinano chosokabe:awa,sanuki shimazu:higo',
  1585: 'toyotomi:kii,etchu,hida,sanuki chosokabe:tosa kobayakawa:iyo hachisuka:awa maeda:etchu shimazu:chikugo',
  1587: 'shimazu:satsuma,osumi misc:hyuga kato:higo kobayakawa:chikuzen,chikugo kuroda:buzen fukushima:iyo',
  1589: 'date:mutsu_a',
  1590: 'tokugawa:izu,sagami,musashi,kozuke,shimosa,kazusa,mikawa toyotomi:totomi,suruga,kai,shinano,owari,ise,iga,mikawa gamo:mutsu_a date:mutsu_s nanbu:mutsu_c nabeshima:hizen satake:hitachi misc:shimotsuke',
  1593: 'toyotomi:bungo',
  1595: 'todo:iyo',
  1598: 'uesugi:mutsu_a toyotomi:echigo uesugi:sado',
  1600: 'tokugawa:owari,mino,omi,yamashiro,ise,iga,shima,totomi,suruga,kai,shinano,hitachi,shimotsuke,echizen,sado,iwami,yamato,mikawa toyotomi:settsu,kawachi,izumi gamo:mutsu_a uesugi:dewa_s fukushima:aki,bingo mori:suo,nagato ikeda:harima kobayakawa:bizen,mimasaka hosokawa:buzen kuroda:chikuzen yamauchi:tosa misc:echigo,izumo,oki,hoki,tajima,inaba,tanba,tango,wakasa,kii,awaji,bitchu,bungo,chikugo,hyuga,sanuki,kaga',
  1602: 'satake:dewa_n mogami:dewa_s ikeda:bizen misc:mimasaka maeda:kaga',
  1615: 'tokugawa:settsu,kawachi,izumi'
};
const TERR = []; // [{y, own:{unit: 세력}}]
(function () {
  const cur = {};
  Object.keys(TERR_SRC).map(Number).sort((a, b) => a - b).forEach(y => {
    TERR_SRC[y].split(/\s+/).forEach(seg => { const [f, us] = seg.split(':'); us.split(',').forEach(u => { cur[u] = f; }); });
    TERR.push({y, own: Object.assign({}, cur)});
  });
})();
const terrAt = y => { let T = TERR[0]; for (const E of TERR) if (y >= E.y) T = E; return T.own; };
const ownerAt = (u, y) => terrAt(y)[u] || 'misc';
// 세력 곡선: 기준 연도마다 영지 몫(구니 크기·소출 가중)으로 0~100. MAP을 읽으므로 처음 쓸 때 계산한다
let _facPw = null;
function facPwTable() {
  if (_facPw) return _facPw;
  _facPw = {};
  const W = {}; let tot = 0;
  MAP.uids.forEach(u => { const Z = MAP.units[u].z; const w = (MAP.units[u].a || 1) * (DO_INFO[Z] ? DO_INFO[Z].yld : 1); W[u] = w; tot += w; });
  Object.keys(FACTIONS).forEach(k => { FACTIONS[k].pw = []; FACTIONS[k].from = 9999; FACTIONS[k].to = 0; });
  TERR.forEach((E, i) => {
    const sh = {}; for (const u in E.own) sh[E.own[u]] = (sh[E.own[u]] || 0) + (W[u] || 0) / tot;
    const yN = i + 1 < TERR.length ? TERR[i + 1].y : END_YEAR;
    Object.keys(FACTIONS).forEach(k => {
      const v = sh[k] ? clamp(18 + sh[k] * 260, 12, 100) : 0;
      FACTIONS[k].pw.push([E.y, v], [yN - 0.01, v]);
      if (sh[k]) { FACTIONS[k].from = Math.min(FACTIONS[k].from, E.y); FACTIONS[k].to = Math.max(FACTIONS[k].to, yN); }
    });
  });
  return _facPw = true;
}
// 이 연도에 영지를 가진 세력
const activeFactions = y => { const o = terrAt(y); return [...new Set(Object.values(o))]; };
// 세력이 사라지면 이어받는 쪽(영지가 넘어간 방향의 근사)
const FAC_HEIR = {bakufu: 'oda', hosokawa: 'miyoshi', yamana: 'mori', ouchi: 'mori', shiba: 'oda', hatakeyama: 'miyoshi', kyogoku: 'amago', rokkaku: 'oda', toki: 'saito', akamatsu: 'ukita', kitabatake: 'oda', kofuku: 'miyoshi', uesugi_k: 'hojo', koga: 'hojo', imagawa: 'tokugawa', takeda: 'tokugawa', hojo: 'tokugawa', saito: 'oda', asai: 'oda', asakura: 'oda', ikko: 'oda', miyoshi: 'oda', amago: 'mori', oda: 'toyotomi', ashina: 'date', ito: 'shimazu', ichijo: 'chosokabe', kono: 'kobayakawa', ryuzoji: 'nabeshima', otomo: 'toyotomi', toyotomi: 'tokugawa', kobayakawa: 'tokugawa', ukita: 'tokugawa', satomi: 'tokugawa', misc: 'tokugawa'};

/* ── 무가(NPC 가문) ── seat: 본거지(지역 이름), fac: [연도, 섬기는 세력]. 실존 가문이지만 게임 속 행보는 근사·창작이다 */
const CLANS = [
  {id: 'kuge', n: '조정·공가(고노에가)', s: '고노에', seat: '교토', fac: [[1467, 'bakufu'], [1573, 'oda'], [1583, 'toyotomi'], [1600, 'tokugawa']], pw: 55, royal: 1, note: '천황과 공가. 관위를 내린다. 공가는 무가의 직책에 나가지 않는다'},
  {id: 'hosokawa_c', n: '호소카와 가문(유사이)', s: '호소카와', seat: '미야즈', fac: [[1467, 'hosokawa'], [1550, 'bakufu'], [1573, 'oda'], [1583, 'toyotomi'], [1600, 'tokugawa']], pw: 50, note: '호소카와 후지타카(유사이)·다다오키'},
  {id: 'akechi', n: '아케치 가문', s: '아케치', seat: '후쿠치야마', fac: [[1467, 'toki'], [1556, 'misc'], [1568, 'oda'], [1583, 'misc']], pw: 35, note: '아케치 미쓰히데. 혼노지의 변(1582)'},
  {id: 'shibata', n: '시바타 가문', s: '시바타', seat: '기타노쇼', fac: [[1467, 'shiba'], [1550, 'oda'], [1584, 'misc']], pw: 40, note: '시바타 가쓰이에. 시즈가타케에서 패했다'},
  {id: 'niwa', n: '니와 가문', s: '니와', seat: '오바마', fac: [[1467, 'shiba'], [1550, 'oda'], [1583, 'toyotomi'], [1600, 'tokugawa']], pw: 35},
  {id: 'sakai', n: '사카이 가문(다다쓰구)', s: '사카이', seat: '오카자키', fac: [[1467, 'misc'], [1520, 'tokugawa'], [1540, 'imagawa'], [1561, 'tokugawa']], pw: 40, note: '도쿠가와 사천왕'},
  {id: 'honda', n: '혼다 가문(다다카쓰)', s: '혼다', seat: '오카자키', fac: [[1467, 'misc'], [1520, 'tokugawa'], [1540, 'imagawa'], [1561, 'tokugawa']], pw: 35, note: '도쿠가와 사천왕'},
  {id: 'ii', n: '이이 가문', s: '이이', seat: '하마마쓰', fac: [[1467, 'imagawa'], [1575, 'tokugawa']], pw: 35, note: '이이 나오마사. 붉은 갑옷 부대'},
  {id: 'sanada', n: '사나다 가문', s: '사나다', seat: '우에다', fac: [[1467, 'misc'], [1550, 'takeda'], [1582, 'misc'], [1585, 'toyotomi'], [1600, 'misc']], pw: 30, note: '사나다 마사유키·노부시게(유키무라)'},
  {id: 'naoe', n: '나오에 가문', s: '나오에', seat: '산조', fac: [[1467, 'uesugi']], pw: 30, note: '나오에 가네쓰구'},
  {id: 'kikkawa', n: '깃카와 가문', s: '깃카와', seat: '기타히로시마', fac: [[1467, 'misc'], [1550, 'mori']], pw: 35, note: '모리 료센(両川)의 하나'},
  {id: 'kobayakawa_c', n: '고바야카와 가문', s: '고바야카와', seat: '미하라', fac: [[1467, 'misc'], [1550, 'mori'], [1585, 'toyotomi'], [1600, 'tokugawa']], pw: 40, note: '고바야카와 다카카게·히데아키'},
  {id: 'kuki', n: '구키 가문', s: '구키', seat: '시마', fac: [[1467, 'kitabatake'], [1569, 'oda'], [1583, 'toyotomi'], [1600, 'tokugawa']], pw: 25, note: '구키 요시타카. 구키 수군'},
  {id: 'murakami', n: '무라카미 가문(노시마)', s: '무라카미', seat: '이마바리', fac: [[1467, 'kono'], [1555, 'mori']], pw: 25, note: '무라카미 수군'},
  {id: 'matsunaga', n: '마쓰나가 가문', s: '마쓰나가', seat: '나라', fac: [[1467, 'misc'], [1550, 'miyoshi'], [1568, 'oda'], [1578, 'misc']], pw: 30, note: '마쓰나가 히사히데'},
  {id: 'tsutsui', n: '쓰쓰이 가문', s: '쓰쓰이', seat: '덴리', fac: [[1467, 'kofuku'], [1568, 'oda'], [1583, 'toyotomi'], [1600, 'tokugawa']], pw: 30},
  {id: 'ishida', n: '이시다 가문', s: '이시다', seat: '사와야마', fac: [[1467, 'rokkaku'], [1574, 'oda'], [1583, 'toyotomi'], [1601, 'misc']], pw: 35, note: '이시다 미쓰나리. 세키가하라 서군'},
  {id: 'otani', n: '오타니 가문', s: '오타니', seat: '쓰루가', fac: [[1467, 'misc'], [1574, 'oda'], [1583, 'toyotomi'], [1601, 'misc']], pw: 25},
  {id: 'konishi', n: '고니시 가문', s: '고니시', seat: '우키', fac: [[1467, 'misc'], [1580, 'toyotomi'], [1601, 'misc']], pw: 25, note: '사카이 상인 출신, 크리스천 다이묘'},
  {id: 'takenaka', n: '다케나카 가문', s: '다케나카', seat: '이나바야마', fac: [[1467, 'toki'], [1542, 'saito'], [1567, 'oda'], [1583, 'toyotomi'], [1600, 'tokugawa']], pw: 20, note: '다케나카 시게하루(한베에)'},
  {id: 'yamagata', n: '야마가타 가문', s: '야마가타', seat: '쓰쓰지가사키', fac: [[1467, 'takeda'], [1583, 'tokugawa']], pw: 30, note: '다케다의 아카조나에(붉은 부대)'},
  {id: 'kakizaki', n: '가키자키 가문', s: '가키자키', seat: '가스가야마', fac: [[1467, 'uesugi']], pw: 20},
  {id: 'tachibana', n: '다치바나 가문', s: '다치바나', seat: '야나가와', fac: [[1467, 'otomo'], [1587, 'toyotomi'], [1601, 'misc'], [1610, 'tokugawa']], pw: 30, note: '다치바나 도세쓰·무네시게'},
  {id: 'katakura', n: '가타쿠라 가문', s: '가타쿠라', seat: '시로이시', fac: [[1467, 'date']], pw: 25, note: '가타쿠라 가게쓰나'}
];
const clanFacAt = (C, y) => { let f = C.fac[0][1]; C.fac.forEach(([y0, k]) => { if (y >= y0) f = k; }); return f; };

/* ── 플레이어 가문으로 고를 수 있는 국인(소영주) ── 위의 무가와 겹치지 않는 가상의 작은 가문 */
const PLAYER_CLANS = [
  {s: '하야시', bon: '오와리', seat: '기요스'}, {s: '마키노', bon: '미카와', seat: '오카자키'}, {s: '오카베', bon: '스루가', seat: '슨푸'}, {s: '다카하시', bon: '사가미', seat: '오다와라'},
  {s: '오쿠보', bon: '가이', seat: '쓰쓰지가사키'}, {s: '이와사', bon: '에치고', seat: '가스가야마'}, {s: '시미즈', bon: '미노', seat: '이나바야마'}, {s: '모치즈키', bon: '오미', seat: '사카모토'},
  {s: '야스다', bon: '에치젠', seat: '기타노쇼'}, {s: '미즈노', bon: '셋쓰', seat: '오사카'}, {s: '나카가와', bon: '야마시로', seat: '교토'}, {s: '무라타', bon: '아키', seat: '요시다코리야마'},
  {s: '오카다', bon: '스오', seat: '야마구치'}, {s: '가와다', bon: '이즈모', seat: '마쓰에'}, {s: '아오키', bon: '분고', seat: '후나이'}, {s: '니시무라', bon: '지쿠젠', seat: '하카타'},
  {s: '도미타', bon: '사쓰마', seat: '가고시마'}, {s: '나가이', bon: '무사시', seat: '에도'}, {s: '세키', bon: '가가', seat: '오야마고보'}, {s: '이누이', bon: '아와(阿波)', seat: '쇼즈이'}
];

/* ── 이름 ── 남자: 이름 앞 글자 + 뒤 글자(이음 꼴), 여자: 흔한 이름 */
const NAME_M1 = ['노부', '이에', '히데', '모토', '마사', '가쓰', '요시', '다카', '시게', '가게', '나가', '도시', '다다', '야스', '가즈', '도모', '스에', '하루', '우지', '구니', '사다', '쓰네', '나오', '유키', '아키', '무네', '데루', '기요', '스케', '미쓰'];
const NAME_M2 = ['나가', '미쓰', '야스', '타다', '토시', '카게', '타카', '쓰나', '마사', '히데', '노부', '모토', '시게', '나리', '하루', '쓰구', '토모', '사다', '카쓰', '요시', '무네', '스케', '테루', '치카', '토키', '유키', '나오', '쓰네', '카즈', '후사'];
const NAME_F = ['이치', '네네', '마쓰', '고', '하쓰', '지요', '기쿠', '쓰루', '다마', '센', '오쓰', '요시', '가메', '하나', '우메', '사와', '도라', '나쓰', '후쿠', '스에'];

/* ── 지역 ── 오기칠도별 땅값(석/단)·수확(석/단, 연공 전) 기본값. 1단 ≈ 300평, 상전 1.5석 안팎(다이코 검지 기준의 근사) */
const DO_INFO = {
  ki: {n: '기나이', land: 16, yld: 1.5}, tk: {n: '도카이도', land: 12, yld: 1.4}, ts: {n: '도산도', land: 8, yld: 1.1}, hk: {n: '호쿠리쿠도', land: 10, yld: 1.4},
  si: {n: '산인도', land: 7, yld: 1.0}, sy: {n: '산요도', land: 11, yld: 1.3}, nk: {n: '난카이도', land: 9, yld: 1.1}, sk: {n: '사이카이도', land: 9, yld: 1.2}
};
const MON_PER_SEOK = 1000; // 쌀 1석 ≈ 동전 1관(1000문)으로 근사(시기·지역에 따라 0.5~1.5관)
const WON_PER_SEOK = [[1467, 0]];

/* ── 문양 표식(지도) ── icons.js의 문양 이름 */
const MARK_ICONS = {home: 'm_home', land: 'm_field', sadang: 'm_shrine', seowon: 'm_academy', office: 'm_office', biz: 'm_shop', war: 'm_war', capital: 'm_palace', clan: 'm_clan'};
