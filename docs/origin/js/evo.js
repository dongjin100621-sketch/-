'use strict';
/* 기원 — 2단계: 진화 (턴제)
   한 턴은 수백만~수천만 년. 변이 점수로 형질을 얻고, 생물군계마다 경쟁 종과 자리를 다툰다.
   적합도 f와 경쟁 종의 적합도 g로 그 군계에서 차지할 몫(f²/(f²+g²))이 정해지고, 개체군은 그 목표로 천천히 다가간다.
   언어 + 손(또는 정교한 촉수) + 지능 10 → 지성 획득 → 문명 단계. 가장 큰 개체군이 사는 군계가 은하 시대의 선호 행성이 된다. */
const EVO = (() => {
  const BIOMES = {
    deep: { n: '심해', x: 50, y: 72, water: 1, pc: 'ocean', K: 90, col: '#173f75' },
    shallow: { n: '얕은 바다', x: 50, y: 50, water: 1, pc: 'ocean', K: 130, col: '#2a7fb8' },
    marsh: { n: '해안 습지', x: 24, y: 44, water: 2, pc: 'continental', K: 100, col: '#4f8f72' },
    jungle: { n: '밀림', x: 10, y: 27, pc: 'jungle', K: 115, col: '#2f8f40' },
    forest: { n: '온대 숲', x: 34, y: 25, pc: 'continental', K: 115, col: '#58a24f' },
    grass: { n: '초원', x: 64, y: 30, pc: 'savanna', K: 110, col: '#b3ae4f' },
    desert: { n: '사막', x: 88, y: 42, pc: 'desert', K: 60, col: '#d6b06a', dry: 1 },
    tundra: { n: '툰드라', x: 78, y: 12, pc: 'tundra', K: 70, col: '#9cbab2', cold: 1 },
    alpine: { n: '고산', x: 46, y: 8, pc: 'alpine', K: 60, col: '#9496a8', cold: 1, high: 1 },
  };
  const EDGES = [['deep', 'shallow'], ['shallow', 'marsh'], ['shallow', 'desert'], ['shallow', 'grass'], ['marsh', 'jungle'], ['marsh', 'forest'], ['jungle', 'forest'], ['forest', 'grass'], ['forest', 'alpine'], ['grass', 'desert'], ['grass', 'tundra'], ['tundra', 'alpine']];
  const ADJ = {}; for (const b in BIOMES) ADJ[b] = [];
  for (const [a, b] of EDGES) { ADJ[a].push(b); ADJ[b].push(a); }

  const LINES = { body: '몸·이동', skin: '피부·체온', mind: '신경', soc: '사회', life: '번식·섭식' };
  // b: 군계별 적합도 보너스, all: 모든 군계, intel/soc: 지능·사회성, sp: 은하 시대 보너스(SD.lineageTraits에서 읽음)
  const T = {
    fin2: { n: '근육질 지느러미', line: 'body', cost: 3, b: { shallow: 0.4, deep: 0.3, marsh: 0.2 }, d: '물속에서 빠르게 헤엄칩니다.' },
    spine: { n: '척추', line: 'body', cost: 3, all: 0.1, d: '단단한 등뼈. 큰 몸과 다리의 바탕입니다.' },
    lungs: { n: '원시 폐', line: 'body', cost: 4, req: ['spine'], d: '공기를 마십니다. 다리와 함께라면 뭍에 오를 수 있습니다.', land: 1 },
    limbs: { n: '네 다리', line: 'body', cost: 5, req: ['spine', 'fin2'], b: { marsh: 0.3, forest: 0.2, grass: 0.2 }, d: '지느러미가 다리가 되었습니다. 폐가 있으면 뭍에서 살 수 있습니다.', land: 1 },
    runner: { n: '날랜 다리', line: 'body', cost: 4, req: ['limbs'], b: { grass: 0.5, desert: 0.2 }, d: '탁 트인 땅에서 빨리 달립니다.', sp: { shipSpeed: 0.05 } },
    climber: { n: '나무 타기', line: 'body', cost: 4, req: ['limbs'], b: { jungle: 0.5, forest: 0.4 }, d: '나무 위에서 먹이를 찾고 몸을 숨깁니다.' },
    lungs2: { n: '효율적인 폐', line: 'body', cost: 4, req: ['lungs'], b: { alpine: 0.5, grass: 0.1 }, d: '희박한 공기에서도 숨 쉽니다. 고산에 필요합니다.' },
    tentacles: { n: '촉수', line: 'body', cost: 4, req: ['fin2'], b: { shallow: 0.3, deep: 0.2 }, d: '물속에서 물건을 휘감아 쥡니다.' },
    fine_tent: { n: '정교한 촉수', line: 'body', cost: 6, req: ['tentacles', 'brain'], intel: 1, manip: 1, d: '섬세하게 도구를 다루는 촉수. 손을 대신합니다.' },
    grasp: { n: '쥐는 앞발', line: 'body', cost: 5, req: ['limbs'], b: { jungle: 0.2, forest: 0.2 }, intel: 1, d: '앞발로 먹이를 붙잡습니다.' },
    thumb: { n: '마주 보는 엄지', line: 'body', cost: 6, req: ['grasp', 'brain'], intel: 1, manip: 1, d: '도구를 만들 수 있는 손.' },
    big: { n: '거대한 몸집', line: 'body', cost: 5, req: ['spine'], all: 0.15, b: { grass: 0.2 }, d: '포식자가 쉽게 덤비지 못합니다. 대멸종에는 약합니다.', sp: { army: 0.2 } },
    scales: { n: '비늘', line: 'skin', cost: 3, b: { desert: 0.5, marsh: 0.1 }, d: '물을 아끼고 몸을 지킵니다. 사막에 필요합니다.', sp: { army: 0.1 } },
    shell: { n: '갑각', line: 'skin', cost: 4, all: 0.1, b: { shallow: 0.2 }, d: '단단한 껍데기.', sp: { hull: 0.08 } },
    fur: { n: '털', line: 'skin', cost: 3, b: { tundra: 0.5, alpine: 0.4 }, d: '추위를 막습니다.' },
    warm: { n: '항온성', line: 'skin', cost: 5, req: ['spine'], all: 0.1, b: { tundra: 0.4, alpine: 0.3 }, d: '스스로 체온을 지킵니다. 추운 땅에 필요합니다.', sp: { hab: 0.1 } },
    biolum: { n: '생물 발광', line: 'skin', cost: 3, b: { deep: 0.7 }, soc: 1, d: '어둠 속에서 빛으로 대화합니다.', sp: { soc: 0.1 } },
    camo: { n: '위장 무늬', line: 'skin', cost: 3, all: 0.12, d: '주변에 녹아들어 몸을 숨깁니다.', sp: { stabFlat: 2 } },
    venom: { n: '독', line: 'skin', cost: 4, all: 0.1, d: '물거나 찔러 독을 넣습니다.', sp: { shipAtk: 0.04 } },
    ganglia: { n: '신경절', line: 'mind', cost: 2, intel: 1, d: '흩어진 신경이 모여 반응이 빨라집니다.' },
    brain: { n: '뇌', line: 'mind', cost: 4, req: ['ganglia'], intel: 2, all: 0.05, d: '배우고 기억합니다.' },
    bigbrain: { n: '큰 뇌', line: 'mind', cost: 6, req: ['brain'], intel: 3, all: 0.05, d: '문제를 풀고 앞일을 내다봅니다.' },
    cortex: { n: '대뇌 피질', line: 'mind', cost: 8, req: ['bigbrain'], intel: 3, d: '추상적인 생각. 은하 시대 연구 +8%.', sp: { research: 0.08 } },
    eyes2: { n: '예리한 눈', line: 'mind', cost: 3, all: 0.08, b: { grass: 0.15 }, d: '멀리 봅니다.', sp: { survey: 0.15 } },
    herd: { n: '무리 짓기', line: 'soc', cost: 3, soc: 1, all: 0.08, d: '여럿이 모여 포식자를 막습니다.' },
    family: { n: '가족 단위', line: 'soc', cost: 4, req: ['herd'], soc: 1, all: 0.05, d: '새끼를 함께 돌봅니다.', sp: { growth: 0.08 } },
    coop: { n: '협동', line: 'soc', cost: 5, req: ['family', 'brain'], soc: 2, all: 0.1, d: '역할을 나눠 함께 사냥하고 모읍니다.', sp: { authorityFlat: 1 } },
    language: { n: '언어', line: 'soc', cost: 7, req: ['coop', 'bigbrain'], intel: 2, soc: 2, d: '생각을 말로 나눕니다. 지성의 문턱입니다.' },
    eggs: { n: '대량 산란', line: 'life', cost: 3, all: 0.05, d: '개체군이 목표에 더 빨리 다가갑니다.', sp: { growth: 0.1 }, fast: 1 },
    live: { n: '태생', line: 'life', cost: 4, req: ['warm'], all: 0.05, b: { tundra: 0.2, alpine: 0.2 }, d: '새끼를 몸속에서 키웁니다.', sp: { stabFlat: 2 } },
    rumen: { n: '되새김 위', line: 'life', cost: 3, diet: ['herb', 'omni'], b: { grass: 0.3, forest: 0.1 }, d: '질긴 풀도 소화합니다.', sp: { food: 0.1 } },
    fangs: { n: '송곳니', line: 'life', cost: 3, diet: ['carn', 'omni'], all: 0.12, d: '사냥이 쉬워집니다.', sp: { shipAtk: 0.05 } },
    omni_gut: { n: '잡식 소화관', line: 'life', cost: 3, diet: ['omni'], all: 0.1, d: '무엇이든 먹습니다.', sp: { growth: 0.05 } },
  };
  const EVENTS = {
    ice: { n: '빙하기', d: '얼음이 대륙을 덮었습니다. 추운 군계는 넓어지고 따뜻한 군계는 줄어듭니다. 추위를 막지 못하는 뭍의 개체군이 줄어듭니다.', dur: 3 },
    impact: { n: '소행성 충돌', d: '하늘에서 불덩이가 떨어졌습니다. 거의 모든 생물이 큰 피해를 입습니다. 경쟁 종도 크게 줄어 빈자리가 생깁니다.', dur: 4, choice: true },
    volcano: { n: '대규모 화산 활동', d: '화산재가 하늘을 가렸습니다. 뭍의 개체군이 줄어듭니다. 심해는 무사합니다.', dur: 0 },
    oxygen: { n: '산소 농도 급증', d: '대기에 산소가 넘칩니다. 뭍 생물의 적합도가 오릅니다.', dur: 4 },
    plague: { n: '전염병', d: '빽빽한 개체군 사이로 병이 퍼졌습니다.', dur: 0 },
    predator: { n: '새로운 포식자', d: '무서운 포식자가 나타나 한 군계의 경쟁이 치열해졌습니다.', dur: 6 },
    bloom: { n: '풍요의 시대', d: '먹이가 넘쳐 납니다. 모든 군계가 넓어지고 변이 점수를 더 얻습니다.', dur: 3 },
  };

  let E = null, sel = null;
  const has = id => E.traits.includes(id);
  const intel = () => E.traits.reduce((s, t) => s + (T[t].intel || 0), 0);
  const social = () => E.traits.reduce((s, t) => s + (T[t].soc || 0), 0);
  const onLand = () => has('lungs') && has('limbs');
  const manip = () => E.traits.some(t => T[t].manip);
  const sapient = () => has('language') && manip() && intel() >= 10;

  function fresh() {
    const lin = O.G.lin;
    const pop = {}; for (const b in BIOMES) pop[b] = 0;
    pop.shallow = 30;
    const comp = {}; for (const b in BIOMES) comp[b] = 1.5 + Math.random() * 0.3;
    const traits = [];
    // 세포 시절의 흔적
    if ((lin.cellParts.poison || 0) > 0) traits.push('venom');
    if ((lin.cellParts.eye || 0) >= 2) traits.push('ganglia');
    return { turn: 0, pts: 4, traits, pop, comp, fx: [], log: [], name: lin.name };
  }
  function viable(b) {
    const B = BIOMES[b];
    if (B.water === 1) return true;
    if (B.water === 2) return true;
    if (!onLand()) return false;
    if (B.high && !has('lungs2')) return false;
    return true;
  }
  function fitness(b) {
    const B = BIOMES[b];
    if (!viable(b)) return 0;
    let f = 1;
    for (const t of E.traits) { const x = T[t]; f += (x.all || 0) + ((x.b && x.b[b]) || 0); }
    if (B.cold && !has('warm') && !has('fur')) f *= 0.35;
    if (B.dry && !has('scales')) f *= 0.45;
    if (B.water === 2 && !B.water1 && !onLand() && b === 'marsh') f *= 0.8;
    for (const e of E.fx) {
      if (e.id === 'oxygen' && !B.water) f += 0.25;
      if (e.id === 'ice' && B.cold) f += 0.2;
    }
    return f;
  }
  function compFit(b) {
    let g = E.comp[b];
    for (const e of E.fx) {
      if (e.id === 'impact') g -= 0.45;
      if (e.id === 'predator' && e.b === b) g += 0.7;
    }
    return Math.max(0.4, g);
  }
  function capK(b) {
    const B = BIOMES[b]; let k = B.K;
    for (const e of E.fx) {
      if (e.id === 'ice') k *= B.cold ? 1.4 : (B.water ? 1 : 0.7);
      if (e.id === 'bloom') k *= 1.25;
    }
    return k;
  }
  function target(b) {
    const f = fitness(b); if (!f) return 0;
    const g = compFit(b);
    return capK(b) * f * f / (f * f + g * g);
  }
  const totalPop = () => Object.values(E.pop).reduce((a, b) => a + b, 0);
  function income() { return 1.5 + totalPop() / 70 + (E.fx.some(e => e.id === 'bloom') ? 1.5 : 0); }
  function yearsAgo(turn) {
    const y = 4e8 * Math.pow(0.915, turn);
    return y >= 1e8 ? (y / 1e8).toFixed(1) + '억 년 전' : y >= 1e4 ? Math.round(y / 1e4).toLocaleString('ko-KR') + '만 년 전' : '현재';
  }

  /* ── 한 시대 진행 ── */
  function nextTurn() {
    E.turn++;
    E.pts += income();
    // 경쟁 종도 진화한다
    for (const b in E.comp) E.comp[b] += 0.035 + Math.random() * 0.02;
    const rate = has('eggs') ? 0.5 : 0.35;
    const before = Object.assign({}, E.pop);
    for (const b in BIOMES) {
      const tg = target(b);
      if (before[b] > 0) {
        E.pop[b] = before[b] + (tg - before[b]) * rate;
        if (!viable(b)) E.pop[b] *= 0.5;
        if (E.pop[b] < 1) E.pop[b] = 0;
      }
    }
    // 퍼져 나가기
    for (const b in BIOMES) if (before[b] >= 8) for (const n of ADJ[b]) if (E.pop[n] === 0 && target(n) >= 3) { E.pop[n] = 4; say(`개체군이 <b>${BIOMES[n].n}</b>(으)로 퍼졌습니다.`); }
    // 사건
    E.fx = E.fx.filter(e => --e.left > 0);
    if (E.turn > 3 && Math.random() < 0.28) fireEvent();
    if (totalPop() < 5) {
      const best = Object.keys(BIOMES).filter(viable).sort((a, b) => fitness(b) - fitness(a))[0];
      E.pop[best] = Math.max(E.pop[best], 6);
      say('멸종 직전에서 소수가 살아남았습니다.', 'warn');
    }
    render();
    if (sapient() && !E.sapNote) { E.sapNote = 1; UI.toast('지성의 문턱에 섰습니다! 위쪽 버튼으로 문명을 시작할 수 있습니다', 'good'); }
  }
  function fireEvent() {
    const ids = Object.keys(EVENTS).filter(id => !E.fx.some(e => e.id === id) && E.lastEv !== id);
    const id = pick(ids);
    E.lastEv = id;
    const ev = EVENTS[id];
    const land = Object.keys(BIOMES).filter(b => !BIOMES[b].water);
    let extra = '';
    if (id === 'ice') {
      for (const b of land) if (!BIOMES[b].cold && !has('warm') && !has('fur')) E.pop[b] *= 0.7;
      E.fx.push({ id, left: ev.dur });
    } else if (id === 'impact') {
      E.fx.push({ id, left: ev.dur });
      UI.modal(`<h2>☄ ${ev.n}</h2><div class="mbody"><p>${ev.d}</p></div><div class="mbtns col">
        <button class="btn" data-a="e.impact" data-v="burrow" ${E.pts >= 2 ? '' : 'disabled'}>땅과 바다 밑에 숨는다 <span class="dim">(변이 −2, 피해 절반)</span></button>
        <button class="btn primary" data-a="e.impact" data-v="endure">버틴다 <span class="dim">(살아남으면 변이 +3)</span></button></div>`, { noX: true, cls: 'lock' });
      return;
    } else if (id === 'volcano') {
      for (const b of land) E.pop[b] *= 0.75;
      E.pop.shallow *= 0.9;
    } else if (id === 'oxygen') { E.fx.push({ id, left: ev.dur }); E.pts += 1; extra = ' 변이 +1.'; }
    else if (id === 'plague') {
      const b = Object.keys(E.pop).sort((a, c) => E.pop[c] - E.pop[a])[0];
      E.pop[b] *= has('family') ? 0.75 : 0.5; extra = ` ${BIOMES[b].n}의 개체군이 크게 줄었습니다.`;
    } else if (id === 'predator') {
      const lived = Object.keys(E.pop).filter(b => E.pop[b] > 0);
      const b = pick(lived); E.fx.push({ id, left: ev.dur, b }); extra = ` 대상: <b>${BIOMES[b].n}</b>.`;
    } else if (id === 'bloom') E.fx.push({ id, left: ev.dur });
    say(`<b>${ev.n}</b> — ${ev.d}${extra}`, 'ev');
    UI.modal(`<h2>${ev.n}</h2><div class="mbody"><p>${ev.d}${extra}</p></div><div class="mbtns"><button class="btn primary" data-a="ui.close">계속</button></div>`);
  }
  function say(m, cls = '') { E.log.unshift({ t: E.turn, m, cls }); E.log.length = Math.min(E.log.length, 40); }

  /* ── 생물 그리기 ── */
  function drawCreature(g, cx, cy, s, traits, hue, t) {
    const H = id => traits.includes(id);
    const land = H('lungs') && H('limbs');
    const k = s * (H('big') ? 1.2 : 1);
    const body = `hsl(${hue},55%,52%)`, dark = `hsl(${hue},50%,32%)`, light = `hsl(${hue},60%,72%)`;
    g.save(); g.translate(cx, cy);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const bob = Math.sin(t * 3) * k * 0.03;
    // 다리
    if (H('limbs')) {
      const legL = k * (H('runner') ? 0.62 : 0.45);
      g.strokeStyle = dark; g.lineWidth = k * 0.1;
      for (const [x, ph] of [[-0.35, 0], [0.3, 1.6], [-0.2, 3.1], [0.45, 4.7]]) {
        const sw = Math.sin(t * 5 + ph) * 0.25;
        g.beginPath(); g.moveTo(x * k, k * 0.12 + bob); g.lineTo(x * k + Math.sin(sw) * legL * 0.5, k * 0.12 + legL * 0.6); g.lineTo(x * k + Math.sin(sw) * legL, k * 0.12 + legL); g.stroke();
      }
    }
    // 꼬리
    g.fillStyle = dark;
    if (!land) {
      const w = Math.sin(t * 6) * 0.25;
      g.beginPath(); g.moveTo(-k * 0.6, bob); g.lineTo(-k * 1.05, -k * 0.3 + w * k); g.lineTo(-k * 1.0, k * 0.3 + w * k); g.closePath(); g.fill();
    } else {
      g.strokeStyle = dark; g.lineWidth = k * 0.09;
      g.beginPath(); g.moveTo(-k * 0.55, bob - k * 0.05); g.quadraticCurveTo(-k * 0.95, -k * 0.1 + Math.sin(t * 2) * k * 0.1, -k * 1.1, -k * 0.35); g.stroke();
    }
    // 촉수
    if (H('tentacles')) {
      g.strokeStyle = light; g.lineWidth = k * (H('fine_tent') ? 0.06 : 0.08);
      for (let i = 0; i < (H('fine_tent') ? 6 : 4); i++) {
        g.beginPath(); g.moveTo(k * 0.45, k * 0.15 + bob);
        for (let u = 1; u <= 8; u++) { const q = u / 8; g.lineTo(k * (0.45 + q * 0.25 + i * 0.05), k * (0.15 + q * 0.6) + Math.sin(t * 4 + i + q * 4) * k * 0.08 + bob); }
        g.stroke();
      }
    }
    // 몸통
    g.fillStyle = body;
    g.beginPath(); g.ellipse(0, bob, k * 0.65, k * (land ? 0.3 : 0.34), 0, 0, 6.28); g.fill();
    if (H('fur')) {
      g.strokeStyle = light; g.lineWidth = k * 0.025;
      for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28, x = Math.cos(a) * k * 0.65, y = Math.sin(a) * k * 0.3 + bob; g.beginPath(); g.moveTo(x, y); g.lineTo(x * 1.08, y * 1.18); g.stroke(); }
    }
    if (H('scales')) { g.strokeStyle = dark; g.lineWidth = k * 0.015; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { g.beginPath(); g.arc(-k * 0.4 + i * k * 0.15, bob - k * 0.05 + j * k * 0.13, k * 0.06, 0, Math.PI); g.stroke(); } }
    if (H('camo')) { g.fillStyle = dark; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(-k * 0.35 + i * k * 0.2, bob - k * 0.12, k * 0.04, k * 0.14, 0.3, 0, 6.28); g.fill(); } }
    if (H('shell')) { g.fillStyle = `hsl(${(hue + 30) % 360},30%,40%)`; g.beginPath(); g.ellipse(-k * 0.05, bob - k * 0.18, k * 0.5, k * 0.2, 0, Math.PI, 6.28); g.fill(); }
    if (!land) { g.fillStyle = light; g.beginPath(); g.moveTo(-k * 0.1, bob - k * 0.3); g.lineTo(k * 0.15, bob - k * (H('fin2') ? 0.62 : 0.48)); g.lineTo(k * 0.25, bob - k * 0.3); g.fill(); }
    if (H('biolum')) { for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(140,255,240,${0.5 + 0.5 * Math.sin(t * 3 + i)})`; g.beginPath(); g.arc(-k * 0.4 + i * k * 0.18, bob + k * 0.12, k * 0.035, 0, 6.28); g.fill(); } }
    // 앞발·손
    if (H('grasp')) {
      g.strokeStyle = body; g.lineWidth = k * 0.08;
      g.beginPath(); g.moveTo(k * 0.45, bob + k * 0.1); g.lineTo(k * 0.7, bob + k * 0.05); g.lineTo(k * 0.82, bob - k * 0.12); g.stroke();
      if (H('thumb')) { g.lineWidth = k * 0.035; g.beginPath(); g.moveTo(k * 0.82, bob - k * 0.12); g.lineTo(k * 0.9, bob - k * 0.2); g.moveTo(k * 0.82, bob - k * 0.12); g.lineTo(k * 0.78, bob - k * 0.22); g.stroke(); }
    }
    // 머리
    const brain = H('cortex') ? 0.36 : H('bigbrain') ? 0.32 : H('brain') ? 0.28 : 0.24;
    const hx = k * 0.72, hy = bob - k * (land ? 0.22 : 0.05);
    g.fillStyle = body; g.beginPath(); g.arc(hx, hy, k * brain, 0, 6.28); g.fill();
    if (H('fangs')) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(hx + k * 0.12, hy + k * brain * 0.6); g.lineTo(hx + k * 0.16, hy + k * brain * 1.15); g.lineTo(hx + k * 0.2, hy + k * brain * 0.6); g.fill(); }
    const ey = H('eyes2') ? 0.12 : 0.09;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(hx + k * 0.1, hy - k * 0.06, k * ey, 0, 6.28); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(hx + k * 0.13, hy - k * 0.06, k * ey * 0.5, 0, 6.28); g.fill();
    if (H('venom')) { g.fillStyle = 'rgba(190,100,240,.9)'; g.beginPath(); g.arc(hx - k * 0.05, hy + k * 0.12, k * 0.05, 0, 6.28); g.fill(); }
    g.restore();
  }

  /* ── 화면 ── */
  function mapSvg() {
    const lin = O.G.lin;
    const lines = EDGES.map(([a, b]) => `<line x1="${BIOMES[a].x}" y1="${BIOMES[a].y}" x2="${BIOMES[b].x}" y2="${BIOMES[b].y}"/>`).join('');
    const nodes = Object.entries(BIOMES).map(([id, B]) => {
      const p = E.pop[id], v = viable(id), tg = target(id), R = 3 + B.K / 36;
      const fr = clamp(p / capK(id), 0, 1);
      return `<g class="bn ${v ? '' : 'nv'} ${sel === id ? 'sel' : ''}" data-a="e.sel" data-v="${id}">
        <circle class="bg" cx="${B.x}" cy="${B.y}" r="${R}" fill="${B.col}"/>
        ${p > 0 ? `<circle cx="${B.x}" cy="${B.y}" r="${(R * Math.sqrt(fr)).toFixed(2)}" fill="hsl(${lin.hue},70%,62%)" opacity=".9"/>` : ''}
        <text x="${B.x}" y="${B.y + R + 3.2}" class="lab">${B.n}</text>
        <text x="${B.x}" y="${B.y + 1.1}" class="num">${p > 0 ? Math.round(p) : v ? (tg >= 3 ? '·' : '') : '✕'}</text>
      </g>`;
    }).join('');
    return `<svg viewBox="0 -2 100 84" class="emap-svg"><g class="edges">${lines}</g>${nodes}</svg>`;
  }
  function biomeInfo(b) {
    const B = BIOMES[b], v = viable(b), f = fitness(b), g2 = compFit(b);
    const why = [];
    if (!B.water && !onLand()) why.push('뭍에 오르려면 <b>원시 폐</b>와 <b>네 다리</b>가 필요합니다.');
    if (B.high && !has('lungs2')) why.push('고산에는 <b>효율적인 폐</b>가 필요합니다.');
    if (B.cold && !has('warm') && !has('fur')) why.push('<b>항온성</b>이나 <b>털</b>이 없으면 적합도가 크게 깎입니다.');
    if (B.dry && !has('scales')) why.push('<b>비늘</b>이 없으면 적합도가 크게 깎입니다.');
    const helps = Object.entries(T).filter(([id, t]) => !has(id) && t.b && t.b[b]).map(([id, t]) => t.n);
    return `<div class="binfo"><h3>${B.n} <span class="dim small">· 은하 시대 선호 행성: ${SD.PC[B.pc].n}</span></h3>
      <p>개체군 <b>${Math.round(E.pop[b])}</b> / 수용력 ${Math.round(capK(b))} · 목표 ${Math.round(target(b))}</p>
      <p>우리 적합도 <b class="${f >= g2 ? 'good' : 'warn'}">${f.toFixed(2)}</b> · 경쟁 종 ${g2.toFixed(2)}</p>
      ${why.length ? `<p class="warn small">${why.join('<br>')}</p>` : v ? '' : ''}
      ${helps.length ? `<p class="dim small">도움이 되는 형질: ${helps.join(', ')}</p>` : ''}</div>`;
  }
  function traitCard(id) {
    const t = T[id], own = has(id);
    const reqOk = (t.req || []).every(has), dietOk = !t.diet || t.diet.includes(O.G.lin.diet);
    if (!dietOk) return '';
    const can = !own && reqOk && E.pts >= t.cost;
    const eff = [];
    if (t.all) eff.push(`모든 군계 +${t.all}`);
    if (t.b) eff.push(Object.entries(t.b).map(([b, x]) => `${BIOMES[b].n} +${x}`).join(' · '));
    if (t.intel) eff.push(`지능 +${t.intel}`); if (t.soc) eff.push(`사회성 +${t.soc}`);
    if (t.sp) eff.push('<span class="violet">은하 보너스</span>');
    return `<div class="tcard ${own ? 'own' : reqOk ? '' : 'lock'}">
      <div class="th"><b>${t.n}</b>${own ? '<span class="good small">보유</span>' : `<button class="btn small ${can ? 'primary' : ''}" data-a="e.buy" data-v="${id}" ${can ? '' : 'disabled'}>● ${t.cost}</button>`}</div>
      <p>${t.d}</p><p class="eff">${eff.join(' · ')}</p>
      ${!own && !reqOk ? `<p class="dim small">필요: ${t.req.filter(r => !has(r)).map(r => T[r].n).join(', ')}</p>` : ''}
    </div>`;
  }
  function html() {
    const lin = O.G.lin, iq = intel(), sap = sapient();
    const groups = Object.entries(LINES).map(([k, n]) => {
      const ids = Object.keys(T).filter(id => T[id].line === k);
      ids.sort((a, b) => (has(a) - has(b)) || ((T[a].req || []).every(has) ? 0 : 1) - ((T[b].req || []).every(has) ? 0 : 1) || T[a].cost - T[b].cost);
      return `<div class="tline"><h4>${n}</h4><div class="tcards">${ids.map(traitCard).join('')}</div></div>`;
    }).join('');
    const chk = (ok, s) => `<li class="${ok ? 'good' : 'dim'}">${ok ? '✔' : '○'} ${s}</li>`;
    return `<header class="ehead">
        <div class="et"><b>진화</b><span class="dim">${yearsAgo(E.turn)} · ${E.turn}번째 시대</span></div>
        <div class="ept">변이 <b class="gold">● ${Math.floor(E.pts)}</b><span class="dim small"> (+${income().toFixed(1)}/시대)</span></div>
        <div class="eb">${sap ? '<button class="btn primary glow" data-a="e.sapient">지성 획득 ▶</button>' : ''}<button class="btn primary" data-a="e.next">다음 시대 ▶</button><button class="btn icon" data-a="ui.menu" aria-label="메뉴">☰</button></div>
      </header>
      <div class="ebody">
        <section class="ecol1">
          <div class="emap">${mapSvg()}</div>
          ${sel ? biomeInfo(sel) : '<p class="dim small c">군계를 누르면 자세히 봅니다. 동그라미 안 색이 우리 개체군입니다.</p>'}
          ${E.fx.length ? `<div class="efx">${E.fx.map(e => `<span class="chip">${EVENTS[e.id].n} ${e.left}</span>`).join('')}</div>` : ''}
        </section>
        <section class="ecol2">
          <div class="crt"><canvas id="crt" width="300" height="190"></canvas>
            <div class="cst"><h3>${esc(lin.name)}</h3>
              <p>개체군 <b>${Math.round(totalPop())}</b> · 지능 <b>${iq}</b>/10 · 사회성 <b>${social()}</b></p>
              <ul class="chk">${chk(has('language'), '언어')}${chk(manip(), '손 또는 정교한 촉수')}${chk(iq >= 10, '지능 10')}</ul>
            </div></div>
          <div class="elog">${E.log.slice(0, 8).map(l => `<p class="${l.cls}"><span class="dim">${l.t}</span> ${l.m}</p>`).join('') || '<p class="dim">얕은 바다에서 첫 다세포 생물이 헤엄칩니다.</p>'}</div>
        </section>
        <section class="ecol3">${groups}</section>
      </div>`;
  }
  let raf = 0;
  function render() { patch($('#evo'), html()); }
  function anim(t) {
    raf = requestAnimationFrame(anim);
    const c = $('#crt'); if (!c) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 300, 190);
    const land = onLand();
    const gr = g.createLinearGradient(0, 0, 0, 190);
    if (land) { gr.addColorStop(0, '#2a3f55'); gr.addColorStop(0.72, '#36506a'); gr.addColorStop(0.72, '#3a5a35'); gr.addColorStop(1, '#253a22'); }
    else { gr.addColorStop(0, '#1d5f86'); gr.addColorStop(1, '#0b2a40'); }
    g.fillStyle = gr; g.fillRect(0, 0, 300, 190);
    drawCreature(g, 150, land ? 112 : 95, 95, E.traits, O.G.lin.hue, t / 1000);
  }
  function finish() {
    const lin = O.G.lin;
    const home = Object.keys(E.pop).sort((a, b) => E.pop[b] - E.pop[a])[0];
    lin.evo = E.traits.slice();
    lin.homeBiome = home;
    lin.biome = BIOMES[home].pc;
    const gains = SD.lineageTraits(lin).filter(x => x.src === 'evo').map(x => `<b>${x.n}</b> — ${x.d}`);
    gains.unshift(`<b>고향: ${BIOMES[home].n}</b> — 은하 시대에 <b>${SD.PC[lin.biome].n}</b> 행성을 가장 살기 좋게 여깁니다.`);
    O.complete('evo', {
      title: '지성의 새벽',
      text: `${E.turn}번의 시대(${yearsAgo(0)}부터 ${yearsAgo(E.turn)}까지)를 거치며 ${esc(lin.name)}은(는) ${E.traits.length}가지 형질을 얻었다. ${Object.keys(E.pop).filter(b => E.pop[b] > 0).map(b => BIOMES[b].n).join('·')}에 퍼져 살았고, 가장 번성한 곳은 ${BIOMES[home].n}이었다. 마침내 말과 도구를 얻어 스스로를 돌아보기 시작했다.`,
      gains,
    });
  }

  return {
    T, BIOMES, drawCreature,
    enter() {
      if (!O.G.evo) O.G.evo = fresh();
      E = O.G.evo; sel = null;
      $('#app').innerHTML = '<div class="stage evo" id="evo"></div>';
      render();
      raf = requestAnimationFrame(anim);
      if (E.turn === 0 && !E.intro) {
        E.intro = 1;
        UI.modal(`<h2>진화</h2><div class="mbody"><p>세포들이 뭉쳐 작은 생물이 되었습니다. 이제 한 번에 수백만 년씩 흐릅니다.</p>
          <ul><li><b>변이 점수(●)</b>로 형질을 얻습니다. 개체군이 클수록 점수가 많이 쌓입니다.</li>
          <li>군계마다 우리와 경쟁 종의 <b>적합도</b>를 겨뤄 차지할 몫이 정해집니다.</li>
          <li>뭍에 오르려면 <b>원시 폐</b>와 <b>네 다리</b>가 필요합니다.</li>
          <li><b>언어</b>, <b>손(또는 정교한 촉수)</b>, <b>지능 10</b>을 갖추면 지성을 얻어 문명을 엽니다.</li></ul></div>
          <div class="mbtns"><button class="btn primary" data-a="ui.close">시작</button></div>`);
      }
    },
    leave() { cancelAnimationFrame(raf); },
    act(a, el) {
      const v = el.dataset.v;
      if (a === 'e.next') nextTurn();
      else if (a === 'e.sel') { sel = sel === v ? null : v; render(); }
      else if (a === 'e.buy') {
        const t = T[v];
        if (has(v) || E.pts < t.cost || !(t.req || []).every(has)) return;
        E.pts -= t.cost; E.traits.push(v);
        say(`형질 <b>${t.n}</b>을(를) 얻었습니다.`);
        if ((v === 'lungs' || v === 'limbs') && onLand()) { say('<b>뭍으로 올라갈 수 있게 되었습니다!</b>', 'good'); UI.toast('뭍에 오를 수 있습니다! 다음 시대부터 습지 주변 땅으로 퍼집니다', 'good'); }
        render();
      }
      else if (a === 'e.impact') {
        const mult = v === 'burrow' ? 0.72 : 0.45;
        if (v === 'burrow') E.pts -= 2;
        for (const b in E.pop) E.pop[b] *= has('big') ? mult * 0.75 : mult;
        if (v === 'endure') E.pts += 3;
        say(`<b>소행성 충돌</b> — 개체군이 크게 줄었습니다.${v === 'endure' ? ' 살아남은 자들 사이에서 변이가 폭발했습니다(+3).' : ''}`, 'ev');
        UI._close = null; UI.close(); render();
      }
      else if (a === 'e.sapient') {
        if (!sapient()) return;
        UI.confirm('지성 획득', `${esc(O.G.lin.name)}이(가) 말과 도구를 얻었습니다. 문명의 시대로 넘어갈까요?<br><span class="dim small">남은 변이 점수는 사라집니다.</span>`, '문명으로', finish);
      }
    },
    quick(lin) {
      const land = Math.random() < 0.8;
      const pathL = ['spine', 'fin2', 'lungs', 'limbs', 'grasp', 'ganglia', 'brain', 'thumb', 'bigbrain', 'herd', 'family', 'coop', 'language'];
      const pathW = ['spine', 'fin2', 'tentacles', 'ganglia', 'brain', 'fine_tent', 'bigbrain', 'herd', 'family', 'coop', 'language', 'biolum'];
      const extra = shuffle(['warm', 'fur', 'scales', 'camo', 'eggs', 'eyes2', 'cortex', 'big', 'runner', 'climber']).slice(0, 3);
      lin.evo = (land ? pathL : pathW).concat(land ? extra : extra.filter(x => !['runner', 'climber'].includes(x)));
      const homes = land ? ['jungle', 'forest', 'grass', 'desert', 'tundra', 'marsh'] : ['shallow', 'deep'];
      lin.homeBiome = pick(homes);
      lin.biome = BIOMES[lin.homeBiome].pc;
      lin.chron.push({ stage: 'evo', title: '지성의 새벽', text: `${esc(lin.name)}은(는) ${BIOMES[lin.homeBiome].n}에서 지성을 얻었다. (건너뛴 단계)`, gains: [] });
    },
  };
})();
O.stages.evo = EVO;
