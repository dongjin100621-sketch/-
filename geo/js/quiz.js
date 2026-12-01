'use strict';
// 나라: Natural Earth 이름 → [한국어, 대륙, 등급(1 = 잘 알려진 곳)]
const KO = {
  "South Korea":["대한민국","AS",1],"North Korea":["북한","AS",1],"Japan":["일본","AS",1],"China":["중국","AS",1],
  "Taiwan":["타이완","AS",1],"Mongolia":["몽골","AS",1],"India":["인도","AS",1],"Pakistan":["파키스탄","AS",1],
  "Bangladesh":["방글라데시","AS",1],"Nepal":["네팔","AS",1],"Bhutan":["부탄","AS",2],"Sri Lanka":["스리랑카","AS",1],
  "Myanmar":["미얀마","AS",1],"Thailand":["태국","AS",1],"Laos":["라오스","AS",2],"Cambodia":["캄보디아","AS",1],
  "Vietnam":["베트남","AS",1],"Malaysia":["말레이시아","AS",1],"Singapore":["싱가포르","AS",2],"Brunei":["브루나이","AS",2],
  "Indonesia":["인도네시아","AS",1],"Philippines":["필리핀","AS",1],"Timor-Leste":["동티모르","AS",2],
  "Afghanistan":["아프가니스탄","AS",1],"Iran":["이란","AS",1],"Iraq":["이라크","AS",1],"Syria":["시리아","AS",1],
  "Lebanon":["레바논","AS",2],"Israel":["이스라엘","AS",1],"Palestine":["팔레스타인","AS",2],"Jordan":["요르단","AS",2],
  "Saudi Arabia":["사우디아라비아","AS",1],"Yemen":["예멘","AS",2],"Oman":["오만","AS",2],"United Arab Emirates":["아랍에미리트","AS",1],
  "Qatar":["카타르","AS",2],"Bahrain":["바레인","AS",2],"Kuwait":["쿠웨이트","AS",2],"Turkey":["튀르키예","AS EU",1],
  "Cyprus":["키프로스","AS",2],"Georgia":["조지아","AS",2],"Armenia":["아르메니아","AS",2],"Azerbaijan":["아제르바이잔","AS",2],
  "Kazakhstan":["카자흐스탄","AS",1],"Uzbekistan":["우즈베키스탄","AS",2],"Turkmenistan":["투르크메니스탄","AS",2],
  "Kyrgyzstan":["키르기스스탄","AS",2],"Tajikistan":["타지키스탄","AS",2],
  "Russia":["러시아","EU AS",1],"United Kingdom":["영국","EU",1],"Ireland":["아일랜드","EU",1],"France":["프랑스","EU",1],
  "Spain":["스페인","EU",1],"Portugal":["포르투갈","EU",1],"Italy":["이탈리아","EU",1],"Germany":["독일","EU",1],
  "Netherlands":["네덜란드","EU",1],"Belgium":["벨기에","EU",1],"Luxembourg":["룩셈부르크","EU",2],"Switzerland":["스위스","EU",1],
  "Austria":["오스트리아","EU",1],"Denmark":["덴마크","EU",1],"Norway":["노르웨이","EU",1],"Sweden":["스웨덴","EU",1],
  "Finland":["핀란드","EU",1],"Iceland":["아이슬란드","EU",1],"Poland":["폴란드","EU",1],"Czechia":["체코","EU",1],
  "Slovakia":["슬로바키아","EU",2],"Hungary":["헝가리","EU",2],"Slovenia":["슬로베니아","EU",2],"Croatia":["크로아티아","EU",1],
  "Bosnia and Herz.":["보스니아 헤르체고비나","EU",2],"Serbia":["세르비아","EU",2],"Montenegro":["몬테네그로","EU",2],
  "Kosovo":["코소보","EU",2],"Albania":["알바니아","EU",2],"Macedonia":["북마케도니아","EU",2],"Greece":["그리스","EU",1],
  "Bulgaria":["불가리아","EU",2],"Romania":["루마니아","EU",2],"Moldova":["몰도바","EU",2],"Ukraine":["우크라이나","EU",1],
  "Belarus":["벨라루스","EU",2],"Lithuania":["리투아니아","EU",2],"Latvia":["라트비아","EU",2],"Estonia":["에스토니아","EU",2],
  "Malta":["몰타","EU",2],
  "Egypt":["이집트","AF",1],"Libya":["리비아","AF",1],"Tunisia":["튀니지","AF",2],"Algeria":["알제리","AF",1],
  "Morocco":["모로코","AF",1],"Mauritania":["모리타니","AF",2],"Mali":["말리","AF",2],"Niger":["니제르","AF",2],
  "Chad":["차드","AF",2],"Sudan":["수단","AF",1],"S. Sudan":["남수단","AF",2],"Eritrea":["에리트레아","AF",2],
  "Ethiopia":["에티오피아","AF",1],"Djibouti":["지부티","AF",2],"Somalia":["소말리아","AF",1],"Kenya":["케냐","AF",1],
  "Uganda":["우간다","AF",2],"Rwanda":["르완다","AF",2],"Burundi":["부룬디","AF",2],"Tanzania":["탄자니아","AF",1],
  "Senegal":["세네갈","AF",2],"Gambia":["감비아","AF",2],"Guinea-Bissau":["기니비사우","AF",2],"Guinea":["기니","AF",2],
  "Sierra Leone":["시에라리온","AF",2],"Liberia":["라이베리아","AF",2],"Côte d'Ivoire":["코트디부아르","AF",2],
  "Burkina Faso":["부르키나파소","AF",2],"Ghana":["가나","AF",2],"Togo":["토고","AF",2],"Benin":["베냉","AF",2],
  "Nigeria":["나이지리아","AF",1],"Cameroon":["카메룬","AF",2],"Central African Rep.":["중앙아프리카공화국","AF",2],
  "Eq. Guinea":["적도기니","AF",2],"Gabon":["가봉","AF",2],"Congo":["콩고 공화국","AF",2],"Dem. Rep. Congo":["콩고민주공화국","AF",1],
  "Angola":["앙골라","AF",2],"Zambia":["잠비아","AF",2],"Malawi":["말라위","AF",2],"Mozambique":["모잠비크","AF",2],
  "Zimbabwe":["짐바브웨","AF",2],"Botswana":["보츠와나","AF",2],"Namibia":["나미비아","AF",2],"South Africa":["남아프리카공화국","AF",1],
  "Lesotho":["레소토","AF",2],"eSwatini":["에스와티니","AF",2],"Madagascar":["마다가스카르","AF",1],
  "Canada":["캐나다","NA",1],"United States of America":["미국","NA",1],"Mexico":["멕시코","NA",1],"Greenland":["그린란드","NA",1],
  "Guatemala":["과테말라","NA",2],"Belize":["벨리즈","NA",2],"Honduras":["온두라스","NA",2],"El Salvador":["엘살바도르","NA",2],
  "Nicaragua":["니카라과","NA",2],"Costa Rica":["코스타리카","NA",2],"Panama":["파나마","NA",2],"Cuba":["쿠바","NA",1],
  "Jamaica":["자메이카","NA",2],"Haiti":["아이티","NA",2],"Dominican Rep.":["도미니카 공화국","NA",2],"Bahamas":["바하마","NA",2],
  "Puerto Rico":["푸에르토리코","NA",2],"Trinidad and Tobago":["트리니다드 토바고","NA",2],
  "Brazil":["브라질","SA",1],"Argentina":["아르헨티나","SA",1],"Chile":["칠레","SA",1],"Peru":["페루","SA",1],
  "Colombia":["콜롬비아","SA",1],"Venezuela":["베네수엘라","SA",1],"Ecuador":["에콰도르","SA",2],"Bolivia":["볼리비아","SA",2],
  "Paraguay":["파라과이","SA",2],"Uruguay":["우루과이","SA",2],"Guyana":["가이아나","SA",2],"Suriname":["수리남","SA",2],
  "Australia":["오스트레일리아","OC",1],"New Zealand":["뉴질랜드","OC",1],"Papua New Guinea":["파푸아뉴기니","OC",1],
  "Fiji":["피지","OC",2],"Solomon Is.":["솔로몬 제도","OC",2],"Vanuatu":["바누아투","OC",2],"New Caledonia":["뉴칼레도니아","OC",2]
};
// 한자 문화권 나라: 한자음·한자
const KO_CJK = {
  "China": { hz: "中國" }, "Japan": { hz: "日本" }, "South Korea": { hz: "大韓民國" },
  "Taiwan": { kr: "대만", hz: "臺灣" }, "Vietnam": { kr: "월남", hz: "越南" }
};
const CONT = { AS:"아시아", EU:"유럽", AF:"아프리카", NA:"북중미", SA:"남아메리카", OC:"오세아니아", AN:"남극" };
const TOPIC = { mix:"모두 섞기", city:"도시", river:"강", range:"산맥", peak:"산·화산", water:"물 지형", land:"땅 지형", country:"나라" };
// 세부 종류: id → [한국어, 영어]  (그림 속 지형 이름 대응)
const SUB = {
  city:["도시","City"], river:["강","River"], range:["산맥","Mountain range"], mountain:["산","Mountain"], volcano:["화산","Volcano"],
  sea:["바다","Sea"], bay:["만","Bay"], gulf:["만","Gulf"], strait:["해협","Strait"], channel:["해협","Channel"], sound:["사운드","Sound"],
  fjord:["피오르","Fjord"], lake:["호수","Lake"], lagoon:["석호","Lagoon"], waterfall:["폭포","Waterfall"], delta:["삼각주","Delta"],
  ice:["빙붕·빙산","Ice shelf · Iceberg"], swamp:["늪","Swamp"], marsh:["습지","Marsh"],
  desert:["사막","Desert"], oasis:["오아시스","Oasis"], dune:["사구","Dune"], plain:["평야","Plain"], prairie:["초원","Prairie"],
  plateau:["고원","Plateau"], mesa:["메사","Mesa"], butte:["뷰트","Butte"], basin:["분지","Basin"], valley:["계곡","Valley"],
  canyon:["협곡","Canyon"], hill:["언덕","Hill"], cliff:["절벽","Cliff"], cave:["동굴","Cave"], geyser:["간헐천","Geyser"],
  glacier:["빙하","Glacier"], tundra:["툰드라","Tundra"], forest:["숲","Forest"], rainforest:["열대우림","Rain forest"],
  jungle:["정글","Jungle"], coast:["해안","Coast"], beach:["해변","Beach"], cape:["곶","Cape"], peninsula:["반도","Peninsula"],
  island:["섬","Island"], archipelago:["제도·군도","Archipelago"], atoll:["환초","Atoll"], region:["지역","Region"], country:["나라","Country"]
};
const subName = id => SUB[id] ? `${SUB[id][0]} (${SUB[id][1]})` : id;
const ROUNDS = 10;
const S = 600;                 // 조각 SVG 한 변(px)
const EARTH_KM = 6371;
const POINT_KM = 800;
// 문제의 시작 화면은 150km보다 좁히지 않는다 (더 가까이는 직접 확대해서 본다)
const S_MAX = 600 / (150 / 6371);          // 점(도시·산) 문제의 기준 조각 폭(km)
const reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

// 난이도별 시야 단계: 기준 배율(k0 = 대상이 조각에 꼭 맞는 배율)에 곱하는 값. 첫 칸이 시작 화면, 나머지는 힌트.
const LEVELS = {
  easy:   [{ m: .5 }, { m: .22 }, { m: .09 }],
  normal: [{ m: .95 }, { m: .42 }, { m: .16 }],
  hard:   [{ m: 3.2, edge: true }, { m: .95 }, { m: .4 }, { m: .15 }]
};

const $ = id => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let countries = [], items = [], graticule, bgRivers, borderMesh, miniLand = "", miniProj, miniPath;
const proj = d3.geoOrthographic().translate([S / 2, S / 2]).clipAngle(90).precision(.4);
const path = d3.geoPath(proj);
let view = { c: [127, 37], s: 900 };
let animId = 0;
let labelItem = null;   // 정답 공개 뒤 이름표를 붙일 항목

let settings = {
  topic: store.get("mpq-topic") || "mix",
  sub: store.get("mpq-sub") || "all",
  diff: store.get("mpq-diff") || "easy",
  region: store.get("mpq-region") || "ALL"
};
if (!TOPIC[settings.topic]) settings.topic = "mix";
if (settings.sub !== "all" && !SUB[settings.sub]) settings.sub = "all";
let game = null;

/* ---------- 데이터 준비 ---------- */
function ringsOf(g) {
  if (g.type === "Polygon") return [g.coordinates];
  if (g.type === "MultiPolygon") return g.coordinates;
  return [];
}
function verticesOf(g) {
  if (g.type === "Point") return [g.coordinates];
  if (g.type === "LineString") return g.coordinates;
  if (g.type === "MultiLineString") return g.coordinates.flat();
  return ringsOf(g).map(p => p[0]).flat();
}
// 중심과 경계 반경(라디안)
function measure(o, g) {
  o.c = g.type === "Point" ? g.coordinates.slice() : d3.geoCentroid(g);
  let r = 0;
  const v = verticesOf(g);
  for (let i = 0; i < v.length; i += 3) r = Math.max(r, d3.geoDistance(o.c, v[i]));
  o.r = r;
}
// 해외 영토 등 멀리 떨어진 조각은 빼고 본체 주변만 "핵심 영역"으로 묶는다
function prepCore(o) {
  const g = o.feat.geometry;
  if (o.kind === "point") { o.core = null; o.edgePts = [g.coordinates]; o.labelAt = g.coordinates; return; }
  if (o.kind === "line") {
    o.core = o.feat; o.edgePts = verticesOf(g);
    // 이름표 위치: 가장 긴 선의 가운데 꼭짓점
    const lines = g.type === "LineString" ? [g.coordinates] : g.coordinates;
    const L = lines.reduce((a, b) => (b.length > a.length ? b : a));
    o.labelAt = L[Math.floor(L.length / 2)];
    return;
  }
  const parts = ringsOf(g).map(coords => {
    const pg = { type: "Polygon", coordinates: coords };
    return { coords, a: d3.geoArea(pg), c: d3.geoCentroid(pg) };
  }).filter(p => p.a < 2 * Math.PI);
  parts.sort((a, b) => b.a - a.a);
  if (!parts.length) throw new Error("빈 영역");
  const L = parts[0];
  const lim = Math.max(2.6 * Math.sqrt(L.a / Math.PI), 0.07);
  const keep = parts.filter(p => d3.geoDistance(p.c, L.c) < lim);
  o.core = { type: "Feature", geometry: { type: "MultiPolygon", coordinates: keep.map(p => p.coords) } };
  o.labelAt = d3.geoCentroid(o.core);
  o.edgePts = L.coords[0];
}
const conts = o => o.ct.split(" ");
// 한자음이 한국어 표기와 같으면(황산·아소산 등) 괄호 병기를 생략
const krOf = o => (o.kr && o.kr !== o.ko) ? o.kr : null;
const choiceName = o => krOf(o) ? `${o.ko} (${krOf(o)})` : o.ko;

/* ---------- 조각 그리기 ---------- */
function visibleRadius(s) {
  const t = (S * 0.72) / s;
  return t >= 1 ? Math.PI / 2 : Math.asin(t);
}
function render(v, it) {
  proj.rotate([-v.c[0], -v.c[1]]).scale(v.s);
  const vr = visibleRadius(v.s);
  const near = [];
  for (const f of countries) {
    if (it && it.kind === "country" && f === it.feat) continue;
    if (d3.geoDistance(f.c, v.c) < f.r + vr + 0.05) near.push(f);
  }
  view = { c: v.c.slice(), s: v.s };
  Globe.draw(view);
  const detail = S / v.s * EARTH_KM < 120;   // 아주 가까이 보면 거친 국경·경위선은 감춘다
  $("pGrat").setAttribute("d", detail ? "" : path(graticule));
  $("pLand").setAttribute("d", detail ? "" : (path(borderMesh) || ""));
  const t = $("pTarget"), m = $("gMark");
  m.innerHTML = "";
  const under = it && it.u ? (path(it.feat) || "") : "";
  $("pUnder").setAttribute("d", under);
  $("pLandMask").setAttribute("d", under ? (path({ type: "FeatureCollection", features: near }) || "") : "");
  $("pHalo").setAttribute("d", it && !it.u && it.kind !== "point" ? (path(it.feat) || "") : "");
  if (!it || it.u) { t.setAttribute("d", ""); }
  else if (it.kind === "point") {
    t.setAttribute("d", "");
    if (d3.geoDistance(it.c, v.c) < Math.PI / 2 - 0.01) {
      const [x, y] = proj(it.c);
      m.innerHTML = it.k === "peak"
        ? `<path class="mark" d="M${x},${y - 13}L${x + 12},${y + 9}L${x - 12},${y + 9}Z"></path>`
        : it.k === "city"
        ? `<circle class="mark-ring" cx="${x}" cy="${y}" r="13"></circle><circle class="mark" cx="${x}" cy="${y}" r="6.5"></circle>`
        : `<path class="mark" d="M${x},${y - 12}L${x + 12},${y}L${x},${y + 12}L${x - 12},${y}Z"></path>`;
    }
  } else {
    t.setAttribute("class", it.kind === "line" ? "t-line" : it.kind === "area" ? "t-area" : "target");
    t.setAttribute("d", path(it.feat) || "");
  }
  view = { c: v.c.slice(), s: v.s };
  // 정답 공개 뒤에는 이름표가 화면을 따라 움직인다
  const L = $("pLabel");
  if (labelItem && d3.geoDistance(labelItem.labelAt, v.c) < Math.PI / 2 - 0.02) {
    const p = proj(labelItem.labelAt);
    const dy = labelItem.kind === "point" ? -30 : -4;
    L.setAttribute("x", Math.max(110, Math.min(S - 110, p[0])));
    L.setAttribute("y", Math.max(40, Math.min(S - 40, p[1] + dy)));
    L.textContent = choiceName(labelItem);
  } else L.textContent = "";
  // 조각 가로 폭(km): 정사영 중심부에서 px당 각도 = 1/scale
  const km = Math.min(S / v.s, Math.PI) * EARTH_KM;
  $("width").textContent = km >= 100 ? (Math.round(km / 10) * 10).toLocaleString("ko-KR") : km >= 10 ? Math.round(km) : km.toFixed(1);
}
let animating = false;
function animateTo(to, it, dur = 750) {
  const id = ++animId;
  const from = { c: view.c.slice(), s: view.s };
  if (reduceMotion || dur === 0) { animating = false; render(to, it); return Promise.resolve(); }
  const ic = d3.geoInterpolate(from.c, to.c);
  const ls0 = Math.log(from.s), ls1 = Math.log(to.s);
  const t0 = performance.now();
  return new Promise(res => {
    function step(now) {
      if (id !== animId) return res();
      const t = Math.min(1, (now - t0) / dur);
      const e = d3.easeCubicInOut(t);
      // 움직이는 동안은 위성 영상을 절반 해상도로, 멈추면 전체 해상도로 그린다
      animating = t < 1;
      render({ c: ic(e), s: Math.exp(ls0 + (ls1 - ls0) * e) }, it);
      if (t < 1) requestAnimationFrame(step); else res();
    }
    requestAnimationFrame(step);
  });
}

// 찢어낸 종이 가장자리: 네 변을 따라 들쭉날쭉한 다각형
function tearShape() {
  const pts = [];
  const edge = (x0, y0, x1, y1, nx, ny) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 13);
    let off = 8;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      off = Math.max(2, Math.min(20, off + (Math.random() - .5) * 9));
      pts.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
    }
  };
  edge(4, 4, 596, 4, 0, 1);
  edge(596, 4, 596, 596, -1, 0);
  edge(596, 596, 4, 596, 0, -1);
  edge(4, 596, 4, 4, 1, 0);
  const fmt = p => p.map(v => v.toFixed(1)).join(",");
  $("tearPaper").setAttribute("points", pts.map(fmt).join(" "));
  $("tearClip").setAttribute("points", pts.map(([x, y]) => fmt([300 + (x - 300) * .978, 300 + (y - 300) * .978])).join(" "));
  $("globe").style.clipPath = "polygon(" + pts.map(([x, y]) => `${((300 + (x - 300) * .978) / 6).toFixed(2)}% ${((300 + (y - 300) * .978) / 6).toFixed(2)}%`).join(",") + ")";
  $("pieceStack").style.transform = `rotate(${(Math.random() * 5 - 2.5).toFixed(2)}deg)`;
}

/* ---------- 게임 ---------- */
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const inRegion = (o, r) => r === "ALL" || conts(o).includes(r);
const inTopic = (o, t) => t === "mix" ? o.k !== "country" : o.k === t;
const inSub = (o, s) => s === "all" || o.s === s;

function buildViews(o) {
  let k0, center;
  if (o.kind === "point") {
    k0 = S * 0.8 / (POINT_KM / EARTH_KM);
    center = o.c;
  } else {
    // 핵심 영역이 조각에 꼭 맞는 배율과 그 화면 중심
    const c0 = d3.geoCentroid(o.core);
    proj.rotate([-c0[0], -c0[1]]).scale(1).translate([S / 2, S / 2]);
    proj.fitExtent([[60, 60], [S - 60, S - 60]], o.core);
    k0 = proj.scale();
    center = proj.invert([S / 2, S / 2]) || c0;
    proj.translate([S / 2, S / 2]);
  }
  const views = LEVELS[settings.diff].map(L => {
    let c = center;
    if (L.edge && o.kind !== "point") c = o.edgePts[Math.floor(Math.random() * o.edgePts.length)];
    return { c, s: Math.min(S_MAX, Math.max(235, k0 * L.m)) };
  });
  // 정답 공개용 시야: 대상이 또렷이 보이면서 주변 맥락도 보이는 정도
  views.reveal = { c: center, s: Math.min(S_MAX, Math.max(235, k0 * 0.4)) };
  return views;
}

// 보기: 같은 분류에서 가까운 것 2개 + 같은 대륙 1개 (지명은 같은 세부 분류 우선)
function pickChoices(o) {
  let same = items.filter(x => x !== o && x.k === o.k);
  const sub = same.filter(x => x.s === o.s);
  // 같은 종류가 충분하면 그 안에서만, 부족하면 같은 분류에서 채움
  if (sub.length >= 4) same = sub;
  const near = same.slice().sort((a, b) => d3.geoDistance(a.c, o.c) - d3.geoDistance(b.c, o.c)).slice(0, 7);
  const set = new Set();
  shuffle(near).slice(0, 2).forEach(x => set.add(x));
  const sameCont = shuffle(same.filter(x => conts(x)[0] === conts(o)[0] && !set.has(x)));
  if (sameCont[0]) set.add(sameCont[0]);
  const rest = shuffle(same.filter(x => !set.has(x)));
  while (set.size < 3 && rest.length) set.add(rest.pop());
  return shuffle([o, ...set]);
}

function questionOf(o) {
  const n = SUB[o.s] ? SUB[o.s][0] : "곳";
  if (o.k === "country") return "주황색으로 칠해진 나라는 어디일까요?";
  if (o.k === "city") return "● 표시된 도시는 어디일까요?";
  if (o.k === "peak") return `▲ 표시된 ${n}의 이름은?`;
  if (o.kind === "point") return `◆ 표시된 ${n}의 이름은?`;
  if (o.kind === "line") return `주황색 선으로 표시된 ${n}의 이름은?`;
  return `주황색으로 칠해진 ${n}의 이름은?`;
}

function newGame() {
  const base = items.filter(o => inTopic(o, settings.topic) && inSub(o, settings.sub) && inRegion(o, settings.region));
  let pool = settings.diff === "easy" ? base.filter(o => o.t === 1) : base;
  if (pool.length < ROUNDS) pool = base; // 쉬움 + 좁은 범위면 범위를 넓힘
  let order;
  if (settings.topic === "mix") {
    // 섞기: 분류가 한쪽으로 쏠리지 않게 분류별로 돌아가며 뽑는다
    const by = {};
    shuffle(pool.slice()).forEach(o => (by[o.k] = by[o.k] || []).push(o));
    const keys = shuffle(Object.keys(by));
    order = [];
    for (let i = 0; order.length < Math.min(ROUNDS, pool.length); i++) {
      const b = by[keys[i % keys.length]];
      if (b.length) order.push(b.pop());
    }
    shuffle(order);
  } else {
    order = shuffle(pool.slice()).slice(0, ROUNDS);
  }
  game = { order, i: 0, score: 0, log: [] };
  $("result").hidden = true;
  $("quiz").hidden = false;
  $("maxScore").textContent = order.length * 3;
  if (!order.length) {
    $("question").textContent = "이 조건에 맞는 문제가 없습니다. 지역이나 주제를 바꿔 주세요.";
    $("choices").innerHTML = ""; $("hintBtn").disabled = true;
    return;
  }
  startRound();
}

function startRound() {
  $("zoomReset").disabled = true;
  const o = game.order[game.i];
  const views = buildViews(o);
  game.cur = { o, views, level: 0, answered: false, choices: pickChoices(o) };
  tearShape();
  labelItem = null;
  $("pLabel").textContent = "";
  render(views[0], o);
  $("question").textContent = questionOf(o);
  $("qnum").textContent = `문제 ${game.i + 1} / ${game.order.length} · ${SUB[o.s] ? SUB[o.s][0] : TOPIC[o.k]}`;
  $("score").textContent = game.score;
  $("reveal").hidden = true;
  $("contChip").hidden = true;
  $("elevChip").hidden = true;
  drawProgress();
  updateWorth();
  const box = $("choices");
  box.innerHTML = "";
  game.cur.choices.forEach((c, idx) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "choice"; b.id = "choice-" + idx;
    b.innerHTML = `<span class="k">${idx + 1}</span><span>${esc(choiceName(c))}</span>`;
    b.addEventListener("click", () => answer(idx));
    box.appendChild(b);
  });
}

function points() { return Math.max(1, 3 - game.cur.level); }
function updateWorth() {
  const cur = game.cur;
  $("worth").textContent = points();
  const more = cur.level < cur.views.length - 1;
  $("hintBtn").disabled = cur.answered || !more;
  $("hintBtn").firstChild.textContent = more ? (points() > 1 ? "더 넓게 보기 −1점" : "더 넓게 보기 (1점 유지)") : "더 넓힐 수 없음";
  if (cur.level >= 1 || cur.answered) {
    $("contChip").hidden = false;
    $("cont").textContent = conts(cur.o).map(k => CONT[k]).join("·");
    if (cur.o.e != null) { $("elevChip").hidden = false; $("elev").textContent = cur.o.e.toLocaleString("ko-KR"); }
  }
}
function hint() {
  const cur = game && game.cur;
  if (!cur || cur.answered || cur.level >= cur.views.length - 1) return;
  cur.level++;
  updateWorth();
  animateTo(cur.views[cur.level], cur.o);
}

function drawProgress() {
  $("progress").innerHTML = game.order.map((_, k) => {
    const L = game.log[k];
    const cls = L ? (L.pts > 0 ? "ok" : "no") : (k === game.i ? "now" : "");
    return `<i class="${cls}"></i>`;
  }).join("");
}

function fmtCoord(c) {
  const lat = c[1], lon = c[0];
  return `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`;
}

function answer(idx) {
  const cur = game && game.cur;
  if (!cur || cur.answered) return;
  const picked = cur.choices[idx];
  if (!picked) return;
  cur.answered = true;
  const o = cur.o;
  const ok = picked === o;
  const pts = ok ? points() : 0;
  game.score += pts;
  game.log[game.i] = { o, pts };
  $("score").textContent = game.score;
  cur.choices.forEach((c, k) => {
    const b = $("choice-" + k);
    b.disabled = true;
    if (c === o) b.classList.add("correct");
    else if (k === idx) b.classList.add("wrong");
    else b.classList.add("dim");
  });
  updateWorth();
  drawProgress();
  const v = $("verdict");
  v.className = "verdict " + (ok ? "ok" : "no");
  v.textContent = ok ? `정답! +${pts}점` : `아쉽네요. 고른 답은 ${choiceName(picked)}`;
  $("answer").innerHTML = `${esc(o.ko)}<small>${esc(o.en)}</small>`;
  // 이름 병기: 한자음 · 한자 · 다른 이름
  const parts = [];
  if (o.kr) parts.push(`한자음 ${o.kr}`);
  if (o.hz) parts.push(o.hz);
  if (o.alt) parts.push(`다른 이름 ${o.alt}`);
  $("names").textContent = parts.join(" · ");
  $("names").hidden = !parts.length;
  const facts = [subName(o.s), conts(o).map(k => CONT[k]).join("·")];
  if (o.e != null) facts.push(`해발 ${o.e.toLocaleString("ko-KR")} m`);
  facts.push(fmtCoord(o.labelAt));
  if (o.ap) facts.push("원본 데이터가 없어 모양·위치를 근사로 그림");
  $("facts").textContent = facts.join(" · ");
  drawMini(o);
  $("reveal").hidden = false;
  $("nextBtn").textContent = game.i + 1 < game.order.length ? "다음 문제" : "결과 보기";
  const kb = document.createElement("span"); kb.className = "kbd"; kb.textContent = "Enter"; $("nextBtn").appendChild(kb);
  // 정답 공개: 가장 넓은 시야로 물러나며 이름 표시
  const now = cur.views[cur.level];
  const to = now.s < cur.views.reveal.s ? now : cur.views.reveal;
  animateTo(to, o, 900).then(() => {
    if (game.cur !== cur) return;
    labelItem = o;
    render(view, o);
  });
  $("nextBtn").focus({ preventScroll: true });
}

function next() {
  if (!game || !game.cur || !game.cur.answered) return;
  game.i++;
  if (game.i < game.order.length) startRound(); else showResult();
}

function showResult() {
  $("quiz").hidden = true;
  $("result").hidden = false;
  const max = game.order.length * 3;
  const correct = game.log.filter(l => l.pts > 0).length;
  $("finalScore").innerHTML = `${game.score}<small> / ${max}점</small>`;
  const key = `mpq-best-${settings.topic}-${settings.sub}-${settings.diff}-${settings.region}`;
  const prev = +store.get(key) || 0;
  const best = Math.max(prev, game.score);
  store.set(key, best);
  const diffName = { easy: "쉬움", normal: "보통", hard: "어려움" }[settings.diff];
  const regName = settings.region === "ALL" ? "전 세계" : CONT[settings.region];
  const subLabel = settings.sub === "all" ? "" : " · " + subName(settings.sub);
  $("finalMeta").innerHTML = `<span class="chip">정답 <b>${correct}/${game.order.length}</b></span><span class="chip">${TOPIC[settings.topic]}${subLabel} · ${diffName} · ${regName}</span><span class="chip">최고 기록 <b>${best}</b>${game.score > prev && prev > 0 ? " (신기록)" : ""}</span>`;
  $("log").innerHTML = game.log.map(l => `<li><span>${esc(choiceName(l.o))}</span><span class="p ${l.pts ? "ok" : "no"}">${l.pts ? "+" + l.pts : "×"}</span></li>`).join("");
  $("againBtn").focus({ preventScroll: true });
}

/* ---------- 미니 세계지도 ---------- */
function drawMini(o) {
  const p = miniProj(o.labelAt);
  let t = "";
  if (o.kind === "line") t = `<path class="mtarget" fill="none" stroke-width="2" style="fill:none;stroke:var(--target)" d="${miniPath(o.feat) || ""}"></path>`;
  else if (o.kind !== "point") t = `<path class="mtarget" d="${miniPath(o.core) || ""}"></path>`;
  const land = `<path class="mland" d="${miniLand}"></path>`;
  $("mini").innerHTML = (o.u ? t + land : land + t) +
    (p ? `<circle class="mring" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${o.kind === "point" ? 6 : 11}"></circle>` : "");
}

/* ---------- 조작 ---------- */
function syncControls() {
  document.querySelectorAll("#diff button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.d === settings.diff)));
  $("region").value = settings.region;
  $("topic").value = settings.topic;
  // 종류 목록: 현재 주제에 있는 세부 종류만
  const subs = [...new Set(items.filter(o => inTopic(o, settings.topic)).map(o => o.s))];
  const order = Object.keys(SUB);
  subs.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  if (settings.sub !== "all" && !subs.includes(settings.sub)) settings.sub = "all";
  const sel = $("sub");
  sel.innerHTML = `<option value="all">모든 종류 (${subs.length})</option>` +
    subs.map(id => `<option value="${id}">${subName(id)}</option>`).join("");
  sel.value = settings.sub;
  sel.hidden = subs.length < 2;
}
document.querySelectorAll("#diff button").forEach(b => b.addEventListener("click", () => {
  settings.diff = b.dataset.d; store.set("mpq-diff", settings.diff); syncControls(); if (items.length) newGame();
}));
$("region").addEventListener("change", e => {
  settings.region = e.target.value; store.set("mpq-region", settings.region); if (items.length) newGame();
});
$("topic").addEventListener("change", e => {
  settings.topic = e.target.value; settings.sub = "all";
  store.set("mpq-topic", settings.topic); store.set("mpq-sub", "all"); syncControls(); if (items.length) newGame();
});
$("sub").addEventListener("change", e => {
  settings.sub = e.target.value; store.set("mpq-sub", settings.sub); if (items.length) newGame();
});
$("hintBtn").addEventListener("click", hint);
$("nextBtn").addEventListener("click", next);
$("againBtn").addEventListener("click", newGame);
document.addEventListener("keydown", e => {
  if (!game || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target && e.target.tagName === "SELECT") return;
  if (!$("result").hidden) { if (e.key === "Enter") { e.preventDefault(); newGame(); } return; }
  if (/^[1-4]$/.test(e.key)) answer(+e.key - 1);
  else if (e.key === "h" || e.key === "H" || e.key === "ㅗ") hint();
  else if (e.key === "Enter" && game.cur && game.cur.answered) { e.preventDefault(); next(); }
});

/* ---------- 시작 ---------- */
async function boot() {
  syncControls();
  if (!Globe.init($("globe"))) $("loading").textContent = "이 브라우저는 WebGL을 지원하지 않아 위성 지도를 그릴 수 없습니다.";
  try {
    const [topo, extra] = await Promise.all([
      fetch("data/world.json").then(r => r.json()),
      fetch("data/places.json").then(r => r.json())
    ]);
    countries = topojson.feature(topo, topo.objects.countries).features;
    countries.forEach(f => measure(f, f.geometry));
    bgRivers = extra.bgRivers;
    borderMesh = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
    graticule = d3.geoGraticule10();

    // 나라 문항
    for (const f of countries) {
      const k = KO[f.properties.name];
      if (!k) continue;
      const o = { k: "country", s: "country", ko: k[0], ct: k[1], t: k[2], en: f.properties.name, feat: f, kind: "country", c: f.c, r: f.r, ...(KO_CJK[f.properties.name] || {}) };
      prepCore(o);
      items.push(o);
    }
    // 지명·강·산맥·산 문항
    for (const d of extra.items) {
      const o = { ...d, feat: { type: "Feature", properties: {}, geometry: d.g } };
      o.kind = d.g.type === "Point" ? "point" : d.g.type.includes("Line") ? "line" : "area";
      // 한 항목의 데이터가 잘못돼도 나머지는 계속 불러온다
      try { measure(o, d.g); prepCore(o); } catch (e) { console.warn("건너뜀:", d.ko, e); continue; }
      if (o.kind === "area" && !o.core.geometry.coordinates.length) continue;
      items.push(o);
    }

    miniProj = d3.geoNaturalEarth1().fitExtent([[6, 6], [354, 179]], { type: "Sphere" });
    miniPath = d3.geoPath(miniProj);
    const land = topojson.merge(topo, topo.objects.countries.geometries.filter(g => g.properties.name !== "Antarctica"));
    miniLand = miniPath(land);
    $("loading").hidden = true;
    syncControls();
    newGame();
  } catch (err) {
    $("loading").textContent = "지도 데이터를 불러오지 못했습니다. 새로고침해 주세요.";
    console.error(err);
  }
}
boot();

/* ---------- 직접 확대·이동 (마우스 휠·끌기·두 손가락) ----------
   문제를 푸는 동안: 지금 보이는 범위 안에서 더 가까이 확대·이동만 (넓게 보기는 힌트로)
   정답 공개 뒤: 자유롭게 확대·축소·이동 */
const MIN_KM = 5;                                  // 가장 가까이: 조각 폭 5km (영상 원본 약 10m/화소 → 화면 화소당 원본 1~2화소, 늘려 보이지 않음)
const S_ZOOM_MAX = S / (MIN_KM / EARTH_KM);
function zoomLimits() {
  const cur = game && game.cur;
  if (!cur || cur.answered) return { min: 235, base: null };
  return { min: cur.views[cur.level].s, base: cur.views[cur.level] };
}
function clampView(v) {
  const L = zoomLimits();
  v.s = Math.max(L.min, Math.min(S_ZOOM_MAX, v.s));
  if (L.base) {
    const maxAng = Math.asin(Math.min(1, (S / 2) / L.base.s));   // 처음 화면의 반폭(라디안)
    const d = d3.geoDistance(v.c, L.base.c);
    if (d > maxAng) v.c = d3.geoInterpolate(L.base.c, v.c)(maxAng / d);
  }
  return v;
}
function userView(v) {
  animId++;                                       // 진행 중인 자동 이동은 멈춘다
  render(clampView(v), game && game.cur ? game.cur.o : null);
  $("zoomReset").disabled = false;
}
function piecePoint(e) {
  const svg = $("piece"), pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(svg.getScreenCTM().inverse());   // 조각이 기울어져 있어도 정확히
  return [q.x, q.y];
}
function geoAt(px, py, v) {
  proj.rotate([-v.c[0], -v.c[1]]).scale(v.s);
  const g = proj.invert([px, py]);
  return g && d3.geoDistance(g, v.c) < Math.PI / 2 ? g : null;
}
// 화면의 한 점(px,py)을 고정한 채 배율을 k배
function zoomAround(px, py, k) {
  const v = { c: view.c.slice(), s: view.s };
  const g = geoAt(px, py, v);
  const ns = Math.max(zoomLimits().min, Math.min(S_ZOOM_MAX, v.s * k));
  if (g) v.c = d3.geoInterpolate(v.c, g)(1 - v.s / ns);
  v.s = ns;
  userView(v);
}
function panBy(dx, dy) {
  const v = { c: view.c.slice(), s: view.s };
  const cl = Math.max(0.05, Math.cos(v.c[1] * Math.PI / 180));
  v.c[0] -= dx / v.s / cl * 180 / Math.PI;
  v.c[1] = Math.max(-89, Math.min(89, v.c[1] + dy / v.s * 180 / Math.PI));
  userView(v);
}
(function bindZoom() {
  const el = $("pieceStack"), pts = new Map();
  let pinch0 = null;
  el.addEventListener("wheel", e => {
    if (!game) return;
    e.preventDefault();
    const [x, y] = piecePoint(e);
    zoomAround(x, y, Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018)));
  }, { passive: false });
  el.addEventListener("pointerdown", e => {
    if (!game) return;
    el.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, piecePoint(e));
    pinch0 = null;
  });
  el.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId), cur = piecePoint(e);
    pts.set(e.pointerId, cur);
    if (pts.size === 1) panBy(cur[0] - prev[0], cur[1] - prev[1]);
    else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch0) zoomAround((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinch0);
      pinch0 = d;
    }
  });
  const up = e => { pts.delete(e.pointerId); pinch0 = null; };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("dblclick", e => { const [x, y] = piecePoint(e); zoomAround(x, y, 2); });
  $("zoomIn").addEventListener("click", () => zoomAround(S / 2, S / 2, 2));
  $("zoomOut").addEventListener("click", () => zoomAround(S / 2, S / 2, 0.5));
  $("zoomReset").addEventListener("click", () => {
    const cur = game && game.cur; if (!cur) return;
    const to = cur.answered ? (cur.views[cur.level].s < cur.views.reveal.s ? cur.views[cur.level] : cur.views.reveal) : cur.views[cur.level];
    animateTo(to, cur.o, 500);
  });
  document.addEventListener("keydown", e => {
    if (!game || e.metaKey || e.ctrlKey || e.altKey || (e.target && /SELECT|INPUT/.test(e.target.tagName))) return;
    if (e.key === "+" || e.key === "=") zoomAround(S / 2, S / 2, 1.6);
    else if (e.key === "-" || e.key === "_") zoomAround(S / 2, S / 2, 1 / 1.6);
  });
  // 색감 전환 (참고 사진 같은 겨울 톤 ↔ 원본)
  const g = $("gradeToggle");
  let on = store.get("geo-grade") !== "0";
  const apply = () => { Globe.setGrade(on); g.setAttribute("aria-pressed", String(on)); g.textContent = on ? "색감: 겨울 톤" : "색감: 원본"; };
  g.addEventListener("click", () => { on = !on; store.set("geo-grade", on ? "1" : "0"); apply(); });
  apply();
})();
