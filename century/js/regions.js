'use strict';
/* 산업의 세기 — 지역 생성기와 지역 자료.
   새 게임마다 시드로 지역 8곳을 만든다: 지형(자원 범위·기본 인프라·인구 비중) + 특성 1~2개 + 이름.
   나라 전체 자원 총량은 맞춰 두어(밸런스 유지) 지역마다 분포만 달라진다. */

const REGION_COUNT = 8;
const TERRAINS = {
  plains:    { name: '평야',        icon: '🌾', infra: 8,  popW: 1.3, cat: { agri: 0.05 }, res: { arable: [8, 14], forest: [1, 3], coal: [0, 2], iron: [0, 2] } },
  river:     { name: '대하천 유역', icon: '🏞', infra: 10, popW: 1.4, cat: { agri: 0.05, srv: 0.05 }, res: { arable: [7, 12], fish: [1, 3], forest: [1, 3] } },
  coast:     { name: '해안',        icon: '⚓', infra: 7,  popW: 1.2, coastal: true, cat: { srv: 0.05 }, res: { arable: [4, 8], fish: [4, 7], forest: [1, 3] } },
  hills:     { name: '구릉',        icon: '⛰', infra: 5,  popW: 1.0, cat: {}, res: { arable: [3, 7], forest: [2, 5], coal: [2, 5], iron: [2, 5], lead: [0, 2], sulfur: [0, 2] } },
  mountains: { name: '산악',        icon: '🏔', infra: 2,  popW: 0.6, cat: { res: 0.1 }, res: { arable: [1, 3], forest: [2, 4], coal: [3, 7], iron: [3, 7], lead: [1, 3], sulfur: [1, 3], gold: [0, 1] } },
  forest:    { name: '삼림',        icon: '🌲', infra: 3,  popW: 0.7, cat: {}, res: { arable: [2, 5], forest: [6, 10], fish: [0, 2] } },
  tropical:  { name: '남부 저지대', icon: '🌴', infra: 3,  popW: 0.9, coastal: true, cat: {}, res: { plantation: [4, 7], arable: [2, 5], fish: [1, 3] } },
  plateau:   { name: '고원',        icon: '🗻', infra: 3,  popW: 0.6, cat: {}, res: { arable: [3, 6], sulfur: [1, 4], lead: [1, 3], gold: [0, 1] } }
};
/* 지역 특성. cat: 그 지역 건물 범주별 생산 배수, infra: 기본 인프라, lit: 문해율 목표, growth: 연 인구 증가,
   sol: 생활 수준, convoys: 나라 수송선, innov: 나라 혁신, need: 조건 */
const REGION_TRAITS = {
  capital:    { name: '수도',        desc: '인프라 +6, 문해율 목표 +8%p, 생활 수준 +0.5', infra: 6, lit: 0.08, sol: 0.5, w: 0 },
  fertile:    { name: '비옥한 토양', desc: '농업 생산 +15%', cat: { agri: 0.15 }, w: 3, not: ['arid'] },
  arid:       { name: '건조 기후',   desc: '농업 생산 −15%', cat: { agri: -0.15 }, w: 2, not: ['fertile'] },
  rich_ore:   { name: '풍부한 광맥', desc: '자원 채취 생산 +15%', cat: { res: 0.15 }, w: 3 },
  harbor:     { name: '천혜의 항구', desc: '수송선 +6, 인프라 +3', convoys: 6, infra: 3, need: 'coastal', w: 3 },
  scholars:   { name: '학문의 도시', desc: '문해율 목표 +10%p, 혁신 +6', lit: 0.1, innov: 6, w: 2 },
  industrial: { name: '공업 전통',   desc: '경공업·중공업 생산 +10%', cat: { ind: 0.1, heavy: 0.1 }, w: 3 },
  malaria:    { name: '풍토병',      desc: '인구 증가 −0.4%p, 생활 수준 −0.8', growth: -0.004, sol: -0.8, w: 2, not: ['mild'] },
  mild:       { name: '온화한 기후', desc: '인구 증가 +0.2%p, 생활 수준 +0.6', growth: 0.002, sol: 0.6, w: 2, not: ['malaria'] },
  frontier:   { name: '변경 지대',   desc: '인프라 −4, 문해율 목표 −5%p, 개척민 유입(이주 매력 +)', infra: -4, lit: -0.05, attract: 2, w: 2 },
  trade_hub:  { name: '교역 중심지', desc: '서비스·기반 시설 생산 +15%, 인프라 +2', cat: { srv: 0.15 }, infra: 2, w: 2 },
  waterway:   { name: '수운의 요지', desc: '인프라 +8', infra: 8, w: 2 },
  annexed:    { name: '편입 지역',   desc: '생활 수준 −1.2, 인프라 −2 (편입 10년 뒤 통합되며 사라짐)', sol: -1.2, infra: -2, w: 0 }
};
const REGION_SYL = {
  a: ['하', '벨', '아', '로', '카', '엘', '미', '세', '토', '바', '레', '누', '오', '가', '실', '라', '무', '펠', '도', '키'],
  b: ['람', '도', '린', '스', '반', '레', '온', '하', '미', '드', '셀', '르', '나', '쿠', '벤', '티', '얀', '로'],
  suffix: { plains: ['평원', '들'], river: ['강변', '하곡'], coast: ['해안', '만'], hills: ['구릉', '언덕'], mountains: ['산맥', '고지'], forest: ['숲', '삼림'], tropical: ['저지', '남안'], plateau: ['고원', '대지'] }
};

const REGION_GEN = (() => {
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  /* targets: 나라 전체 자원 총량(이 값에 맞춰 지역 자원을 늘리거나 줄인다) */
  function generate(seed, targets) {
    const r = rng(seed);
    // 지형: 해안 1·남부 저지대 1은 반드시, 나머지는 무작위
    const pool = ['plains', 'plains', 'river', 'hills', 'hills', 'mountains', 'forest', 'plateau', 'coast'].concat(targets.plantation > 14 ? ['tropical'] : []);
    const ts = ['coast', targets.plantation ? 'tropical' : 'coast'];
    while (ts.length < REGION_COUNT) ts.push(pick(r, pool));
    for (let i = ts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ts[i], ts[j]] = [ts[j], ts[i]]; }
    const used = new Set();
    const regs = ts.map((t, i) => {
      const T = TERRAINS[t];
      let name;
      for (let k = 0; k < 30; k++) { name = pick(r, REGION_SYL.a) + pick(r, REGION_SYL.b) + ' ' + pick(r, REGION_SYL.suffix[t]); if (!used.has(name)) break; }
      used.add(name);
      const res = {};
      for (const k in T.res) res[k] = ri(r, T.res[k][0], T.res[k][1]);
      const g = { id: i, name, terrain: t, coastal: !!T.coastal, traits: [], res, popW: T.popW * (0.7 + r() * 0.6),
        lit: 0.14 + r() * 0.08, oilPot: (t === 'plateau' || t === 'plains' || t === 'tropical' || t === 'hills') && r() < 0.55 ? ri(r, 2, 6) : 0,
        x: i % 4, y: Math.floor(i / 4), focus: false };
      // 특성 1~2개
      const nT = r() < 0.45 ? 2 : 1;
      for (let k = 0; k < nT; k++) {
        const cands = Object.keys(REGION_TRAITS).filter(id => {
          const X = REGION_TRAITS[id];
          if (!X.w || g.traits.includes(id)) return false;
          if (X.need === 'coastal' && !g.coastal) return false;
          if ((X.not || []).some(n => g.traits.includes(n))) return false;
          if (id === 'malaria' && t !== 'tropical' && r() < 0.6) return false;
          return true;
        });
        let tw = cands.reduce((a, id) => a + REGION_TRAITS[id].w, 0), x = r() * tw;
        for (const id of cands) { x -= REGION_TRAITS[id].w; if (x <= 0) { g.traits.push(id); break; } }
      }
      return g;
    });
    // 수도: 인구 비중이 가장 큰 곳
    const cap = regs.reduce((a, g) => g.popW > a.popW ? g : a, regs[0]);
    cap.traits.unshift('capital'); cap.popW *= 1.4; cap.lit += 0.06;
    for (const g of regs) if (g.traits.includes('scholars')) g.lit += 0.06;
    // 자원 총량 맞추기(큰 나머지 방식으로 정수 배분)
    for (const k in targets) {
      if (k === 'oil') { for (const g of regs) g.res.oil = 0; continue; }
      const tot = regs.reduce((a, g) => a + (g.res[k] || 0), 0);
      const want = targets[k];
      if (!want) { for (const g of regs) g.res[k] = 0; continue; }
      if (!tot) { regs.slice().sort((a, b) => b.popW - a.popW)[0].res[k] = want; continue; }
      const raw = regs.map(g => (g.res[k] || 0) * want / tot);
      const fl = raw.map(Math.floor);
      let left = want - fl.reduce((a, b) => a + b, 0);
      const order = raw.map((v, i) => [v - fl[i], i]).sort((a, b) => b[0] - a[0]);
      for (let j = 0; j < left; j++) fl[order[j % order.length][1]]++;
      regs.forEach((g, i) => { g.res[k] = fl[i]; });
    }
    return regs;
  }
  return { generate, rng };
})();
