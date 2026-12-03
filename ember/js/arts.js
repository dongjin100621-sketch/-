/* 변경의 불씨 — 무예와 마도(2): 검법·마법 스킬트리와 그 효과
   - 트리: G.ART_TREE.sw(검법 5갈래 × 10단 + 극의) · G.ART_TREE.mg(마법 5갈래 × 10단 + 극의)
     단마다 경지(검술)·서클(마법) 조건, 바로 윗단 선행, 점수 비용. 점수는 검술 수치 100마다·마나 수치 60마다 1, 경지·서클이 오를 때 더(재능 7 이상은 더 많이).
   - 경지·마나의 기본 효과(G.swFx): 검술 수치 → 근력·이동·노동·통증, 엑스퍼트 → 오러(관통·피해), 마스터 → 오러 블레이드·화살 쳐내기·검기
     서클·마나 → 주문 위력·열기 한계·집중 회복, 3서클 어둠 감응, 5서클 마나 보호막, 7서클 마나 육체
   - 기술: 일섬·검기 방출·회전베기·검풍·천단·불굴·기세, 무영창·이중 시전 등 */
(function () {
'use strict';
const G = globalThis.G;
const first = n => String(n || '').split(' ')[0];
const S_ = () => G.S;

/* ───────────── 효과 이름(설명용) ───────────── */
G.ART_EFF = {
  mdmg: ['근접 피해', '%'], mhit: ['근접 명중', '%p'], crit: ['치명타 확률', '%p'], critx: ['치명타 배율', 'x'], pen: ['갑옷 관통', '%p'], aura: ['오러 피해', '%'],
  stagger: ['경직 확률', '%p'], dbl: ['연속 베기', '%p'], parry: ['흘려내기(근접 무효)', '%p'], counter: ['반격 확률', '%p'], dodge: ['화살·원거리 쳐내기', '%p'],
  dr: ['받는 피해 감소', '%'], pain: ['통증 무시', '%'], regen: ['상처 회복', '%'], spd: ['이동 속도', '%'], atkspd: ['공격 속도', '%'], slashp: ['검기 위력', '%'], slashr: ['검기 사거리', '칸'],
  trainS: ['검술 수련 속도', '%'], insight: ['벽·돌파 깨달음', '%'], work: ['노동 속도(건설·채굴·재배)', '%'], bld: ['건물 파괴력', '%'],
  spow: ['모든 주문 위력', '%'], fire: ['화염 주문', '%'], storm: ['뇌전 주문', '%'], frost: ['냉기 주문', '%'], light: ['빛 주문(치유·결계)', '%'], mind: ['정신 주문', '%'], space: ['공간 주문', '%'], nature: ['자연 주문', '%'],
  heatc: ['주문 열기 감소', '%'], focc: ['집중 소모 감소', '%'], focr: ['집중 자연 회복', '%'], heatmx: ['열기 한계', '+'], cool: ['열기 식는 속도', '%'], castcd: ['영창 대기 감소', '%'],
  echo: ['무영창(집중 소모 없음)', '%p'], dual: ['이중 시전(대기 없음)', '%p'], range: ['주문 사거리', '%'], aoe: ['주문 범위', '%'], manaG: ['마나 수련 속도', '%'],
  research: ['연구 속도', '%'], arcwork: ['비전 작업 속도', '%'], shieldp: ['마나 보호막', '+'], overres: ['과부하 화상 면역', ''], staff: ['지팡이 피해', '%'],
};
G.TECH_NAME = {
  heaven: '천단 — 25초마다 다음 일격 ×4, 둘레도 함께 가름', unyield: '불굴 — 하루 한 번 쓰러질 상처에도 잠시 버팀', flash: '일섬 — 4칸 안의 적에게 파고드는 ×2.5 일격(15초)',
  flash2: '섬광 — 일섬 대기 절반·피해 두 배', rally: '기세 — 4칸 안 아군 명중 +5%p', slash: '검기 방출 — 오러를 날려 먼 적을 벰(5초)', whirl: '회전베기 — 벨 때 20%로 둘레의 적을 모두 벰',
  storm: '검풍 — 둘레 3칸의 적을 휩쓰는 칼바람(25초)', mentor: '스승의 눈 — 함께 수련하는 동료 검술 수련 +30%',
};
G.effText = function (e) {
  const out = [];
  for (const k in e) {
    if (k === 'tech') { out.push(G.TECH_NAME[e.tech] || e.tech); continue; }
    if (k === 'sp') { const sp = G.SPELLS[e.sp]; if (sp) out.push(`주문 「${sp.name}」 체득(${sp.lv}서클)`); continue; }
    const d = G.ART_EFF[k]; if (!d) continue; const v = e[k];
    out.push(d[1] === '%' ? `${d[0]} +${Math.round(v * 100)}%` : d[1] === '%p' ? `${d[0]} +${Math.round(v * 100)}%p` : d[1] === 'x' ? `${d[0]} +${v}` : d[1] === '' ? d[0] : `${d[0]} +${v}${d[1] === '칸' ? '칸' : ''}`);
  }
  return out.join(', ');
};

/* ───────────── 트리 정의 ───────────── */
// [이름, 효과, 설명, 비용(생략 시 단 기본값)]
const COST = [0, 1, 1, 2, 2, 2, 3, 3, 3, 4, 5];
const SW_REQ = [0, 1, 1, 2, 3, 3, 4, 5, 6, 7, 9];
const MG_REQ = [0, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const SWB = [
  { k: 'A', name: '강검류(剛劍流)', d: '힘으로 베어 넘기는 검. 피해·관통·치명타.', n: [
    ['기본 베기', { mdmg: 0.06 }, '검을 바로 세우고 허리로 벤다.'],
    ['내려찍기', { crit: 0.05 }, '머리 위에서 수직으로 떨어지는 일격.'],
    ['체중 싣기', { mdmg: 0.08, stagger: 0.05 }, '온몸의 무게를 칼끝에 싣는다. 맞은 적이 비틀거린다.'],
    ['갑옷 가르기', { pen: 0.15 }, '이음매를 노려 갑옷을 가른다.'],
    ['강타', { critx: 0.5 }, '치명타가 더 무겁다.'],
    ['오러 집속', { aura: 0.15 }, '칼날 한 점에 오러를 모은다.'],
    ['파쇄참', { pen: 0.15, bld: 1 }, '문과 벽까지 쪼개는 참격.'],
    ['산 가르기', { crit: 0.08, critx: 0.5 }, '산도 가를 기세의 큰 베기.'],
    ['검강(劍罡)', { aura: 0.3, pen: 0.2 }, '오러가 단단히 굳어 강기가 된다.'],
    ['천단(天斷)', { tech: 'heaven' }, '오의. 하늘을 가르는 한 칼.'],
  ] },
  { k: 'B', name: '철벽류(鐵壁流)', d: '막고 흘리고 되받아치는 검. 흘려내기·반격·피해 감소.', n: [
    ['막기 자세', { parry: 0.05 }, '검을 비스듬히 세워 몸을 가린다.'],
    ['흘려내기', { parry: 0.04 }, '힘을 맞받지 않고 옆으로 흘린다.'],
    ['단련된 몸', { dr: 0.06 }, '맞는 법을 아는 몸.'],
    ['반격', { counter: 0.35 }, '흘려낸 틈에 되받아친다.'],
    ['버티기', { pain: 0.15 }, '아픔에 무너지지 않는다.'],
    ['오러 갑주', { dr: 0.1 }, '오러를 몸에 둘러 갑옷처럼 쓴다.'],
    ['화살 쳐내기', { dodge: 0.15 }, '날아오는 화살을 칼등으로 쳐낸다.'],
    ['철벽', { parry: 0.08, counter: 0.2 }, '누구도 지나가지 못한다.'],
    ['불굴', { tech: 'unyield' }, '쓰러질 상처에도 무릎 꿇지 않는다.'],
    ['금강불괴', { dr: 0.15, regen: 1 }, '오의. 부서지지 않는 몸.'],
  ] },
  { k: 'C', name: '질풍류(疾風流)', d: '바람처럼 빠른 검. 이동·공격 속도·연격·일섬.', n: [
    ['보법 기초', { spd: 0.04 }, '발을 끌지 않고 미끄러지듯 걷는다.'],
    ['빠른 손', { atkspd: 0.06 }, '칼을 거두는 시간을 줄인다.'],
    ['연격', { dbl: 0.1 }, '한 번 벨 때 한 번 더.'],
    ['회피 보법', { dodge: 0.06, parry: 0.03 }, '몸을 비틀어 피한다.'],
    ['질주', { spd: 0.06 }, '전장을 가로지르는 발.'],
    ['일섬(一閃)', { tech: 'flash' }, '번개처럼 파고드는 한 칼.'],
    ['삼연격', { dbl: 0.12 }, '세 번의 칼이 한 번처럼.'],
    ['잔상', { dodge: 0.1, parry: 0.05 }, '맞은 것은 그림자뿐.'],
    ['무영검', { atkspd: 0.12, dbl: 0.1 }, '보이지 않는 칼.'],
    ['섬광', { tech: 'flash2' }, '오의. 빛보다 빠른 일섬.'],
  ] },
  { k: 'D', name: '심검류(心劍流)', d: '마음으로 휘두르는 검. 명중·회복·검기·회전베기·검풍.', n: [
    ['호흡법', { regen: 0.2 }, '숨을 고르면 상처도 빨리 아문다.'],
    ['정신 집중', { mhit: 0.04 }, '칼끝에 마음을 모은다.'],
    ['기세', { tech: 'rally' }, '곁의 동료가 덩달아 힘을 낸다.'],
    ['심안(心眼)', { mhit: 0.05, crit: 0.03 }, '눈을 감아도 칼이 보인다.'],
    ['기 순환', { regen: 0.3, pain: 0.1 }, '몸 안의 기를 돌려 회복한다.'],
    ['검기 방출', { tech: 'slash' }, '오러를 칼날 모양으로 날린다.'],
    ['회전베기', { tech: 'whirl' }, '몸을 돌려 둘레를 모두 벤다.'],
    ['검의(劍意)', { slashp: 0.3, slashr: 2 }, '검기가 더 멀리, 더 날카롭게.'],
    ['심검(心劍)', { mhit: 0.08, aura: 0.2 }, '마음이 곧 칼이다.'],
    ['검풍(劍風)', { tech: 'storm' }, '오의. 칼바람이 둘레를 휩쓴다.'],
  ] },
  { k: 'E', name: '수련(修鍊)', d: '검사의 몸과 깨달음. 수련 속도·벽 돌파·노동.', n: [
    ['수련 일지', { trainS: 0.1 }, '매일의 수련을 적어 둔다.'],
    ['근력 단련', { work: 0.08 }, '검을 휘두른 팔은 망치도 잘 휘두른다.'],
    ['깨달음의 씨앗', { insight: 0.25 }, '벽 앞에서 길을 찾는 눈.'],
    ['수련 효율', { trainS: 0.15 }, '헛손질을 줄인다.'],
    ['강철 체력', { pain: 0.1, dr: 0.03 }, '지치지 않는 몸.'],
    ['벽 너머', { insight: 0.35 }, '벽은 넘으라고 있는 것.'],
    ['노련함', { trainS: 0.2, work: 0.1 }, '몸이 먼저 안다.', 2],
    ['검사의 육체', { regen: 0.4, spd: 0.03 }, '단련이 몸을 바꾼다.'],
    ['스승의 눈', { tech: 'mentor' }, '함께 수련하는 동료를 이끈다.', 3],
    ['무념무상', { trainS: 0.3, insight: 0.5, mhit: 0.05 }, '오의. 생각 없이 베는 경지.', 4],
  ] },
];
const MGB = [
  { k: 'A', name: '파괴 — 원소술', d: '불과 번개. 화염·뇌전 주문 강화와 체득.', n: [
    ['불씨 다루기', { fire: 0.1 }, '손바닥 위의 작은 불꽃부터.'],
    ['정전기', { storm: 0.1 }, '머리카락이 곤두서는 감각.'],
    ['불꽃 증폭', { fire: 0.1, spow: 0.03 }, '불길을 키우는 주문식.'],
    ['체득: 화염구', { sp: 'fireball', fire: 0.05 }, ''],
    ['폭발 확장', { aoe: 0.25 }, '터지는 범위를 넓힌다.'],
    ['체득: 하늘의 벼락', { sp: 'storm', storm: 0.05 }, ''],
    ['원소 증폭', { spow: 0.1, storm: 0.1 }, '원소의 힘을 끌어올린다.'],
    ['체득: 유성 낙하', { sp: 'meteor' }, ''],
    ['체득: 연쇄 뇌격', { sp: 'chain', storm: 0.15 }, ''],
    ['멸망의 불꽃', { fire: 0.4, storm: 0.2, aoe: 0.2 }, '오의. 모든 것을 태우는 불.'],
  ] },
  { k: 'B', name: '수호 — 빛의 술', d: '치유와 결계. 빛 주문 강화, 마나 보호막, 소생.', n: [
    ['빛 다루기', { light: 0.1 }, '따뜻한 빛을 손끝에 모은다.'],
    ['보호의 기도', { shieldp: 6 }, '마나 보호막이 두꺼워진다(5서클부터).'],
    ['체득: 치유의 손길', { sp: 'heal' }, ''],
    ['체득: 수호 결계', { sp: 'ward' }, ''],
    ['견고한 결계', { light: 0.15, shieldp: 8 }, '결계가 쉽게 깨지지 않는다.'],
    ['생명의 순환', { regen: 0.3 }, '스스로의 상처도 빨리 아문다.'],
    ['체득: 성역', { sp: 'sanct' }, ''],
    ['체득: 대치유', { sp: 'massheal' }, ''],
    ['체득: 소생', { sp: 'rebirth', light: 0.15 }, ''],
    ['체득: 천벌의 빛', { sp: 'judgment', light: 0.25 }, '오의. 하늘의 심판.'],
  ] },
  { k: 'C', name: '비전 — 마력 운용', d: '마나를 다루는 기술. 집중·열기·영창.', n: [
    ['마나 호흡', { focr: 0.25 }, '숨 쉬듯 마나를 들이쉰다.'],
    ['열기 다스리기', { cool: 0.25 }, '달아오른 회로를 빨리 식힌다.'],
    ['효율 영창', { focc: 0.1 }, '같은 주문을 더 적은 집중으로.'],
    ['회로 강화', { heatmx: 12 }, '회로가 더 많은 열기를 견딘다.'],
    ['빠른 영창', { castcd: 0.3 }, '주문 사이의 숨 고르기가 짧아진다.'],
    ['마력 순환', { manaG: 0.25 }, '명상할 때 마나가 더 빨리 쌓인다.'],
    ['무영창', { echo: 0.12 }, '때로는 집중을 쓰지 않고 시전한다.'],
    ['과부하 저항', { overres: 1, heatc: 0.1 }, '과부하가 머리에 화상을 남기지 않는다.'],
    ['이중 시전', { dual: 0.25 }, '때로는 대기 없이 곧바로 다음 주문.'],
    ['마나 심장', { heatmx: 30, focr: 0.5, spow: 0.1 }, '오의. 심장이 마나를 뿜는다.'],
  ] },
  { k: 'D', name: '신비 — 정신·공간', d: '마음과 공간을 비트는 술. 마비·광란·순간 이동·시간 정지.', n: [
    ['체득: 마비의 손짓', { sp: 'stun' }, ''],
    ['체득: 바람걸음', { sp: 'haste', space: 0.1 }, ''],
    ['체득: 마음 달래기', { sp: 'calm', mind: 0.1 }, ''],
    ['정신 지배', { mind: 0.25 }, '마비·광란이 더 오래 간다.'],
    ['체득: 순간 이동', { sp: 'blink' }, ''],
    ['원거리 영창', { range: 0.25, space: 0.2 }, '더 먼 곳까지 주문이 닿는다.'],
    ['체득: 광란의 저주', { sp: 'frenzy' }, ''],
    ['시공 감각', { range: 0.15, dual: 0.1 }, '공간이 손에 잡힌다.'],
    ['체득: 절대 영도', { sp: 'azero', frost: 0.2 }, ''],
    ['체득: 시간 정지', { sp: 'timestop', mind: 0.3 }, '오의. 흐르는 시간을 붙잡는다.'],
  ] },
  { k: 'E', name: '학식 — 마도학', d: '배우는 마법사. 연구·비전 작업·지팡이·서클 돌파.', n: [
    ['마도 입문서', { research: 0.1 }, '책상 앞의 마법.'],
    ['룬 새김', { arcwork: 0.15 }, '비전 탁자 작업이 빨라진다.'],
    ['지팡이 숙련', { staff: 0.2 }, '지팡이 공격이 세진다.'],
    ['마나 감응', { manaG: 0.15, insight: 0.15 }, '마나의 흐름을 읽는다.'],
    ['지팡이 공명', { staff: 0.25 }, '지팡이와 회로가 함께 운다.'],
    ['체득: 풍요의 축복', { sp: 'bless', nature: 0.2 }, ''],
    ['마탑의 지식', { research: 0.2, arcwork: 0.2 }, '마탑 서고의 지혜.'],
    ['서클 이해', { insight: 0.4 }, '서클 돌파의 성공 확률이 오른다.'],
    ['현자의 통찰', { spow: 0.08, research: 0.2 }, '모든 것은 이어져 있다.'],
    ['대현자의 길', { spow: 0.15, manaG: 0.3, insight: 0.5 }, '오의. 마도의 끝을 향해.'],
  ] },
];
function build(t, branches, req) {
  const nodes = {};
  for (const B of branches) B.n.forEach((a, i) => {
    const r = i + 1, k = B.k + r, sp = a[1].sp && G.SPELLS[a[1].sp];
    nodes[k] = { k, t, b: B.k, r, name: a[0], e: a[1], d: a[2] || (sp ? sp.desc : ''), c: a[3] || COST[r], req: Math.max(req[r], sp ? sp.lv : 0), pre: r > 1 ? [B.k + (r - 1)] : [] };
  });
  return nodes;
}
G.ART_TREE = {
  sw: { name: '검법', unit: '경지', br: SWB.map(b => ({ k: b.k, name: b.name, d: b.d })), nodes: build('sw', SWB, SW_REQ) },
  mg: { name: '마법', unit: '서클', br: MGB.map(b => ({ k: b.k, name: b.name, d: b.d })), nodes: build('mg', MGB, MG_REQ) },
};
G.ART_TREE.sw.nodes.Z = { k: 'Z', t: 'sw', b: 'Z', r: 11, name: '검의 극의(劍之極意)', e: { mdmg: 0.15, parry: 0.05, spd: 0.05, aura: 0.2, mhit: 0.05 }, d: '네 갈래의 검을 하나로 꿰뚫은 자만 닿는 곳.', c: 6, req: 9, pre: ['A8', 'B8', 'C8', 'D8'] };
G.ART_TREE.mg.nodes.Z = { k: 'Z', t: 'mg', b: 'Z', r: 11, name: '마도의 극의(魔道之極意)', e: { spow: 0.2, heatc: 0.15, focc: 0.15 }, d: '네 갈래의 마도를 하나로 꿰뚫은 자만 닿는 곳.', c: 6, req: 9, pre: ['A8', 'B8', 'C8', 'D8'] };
G.artReqName = (t, v) => t === 'sw' ? G.SW_ST[v] : `${v}서클`;

/* ───────────── 점수·익히기 ───────────── */
const stOf = (p, t) => t === 'sw' ? G.swStage(p) : ((p.mag && p.mag.lv) || 0);
const treeOf = (p, t) => t === 'sw' ? (G.swOf(p).tree || (G.swOf(p).tree = {})) : (G.magOf(p).tree || (G.magOf(p).tree = {}));
G.artTreeOf = treeOf;
G.artPts = (p, t) => t === 'sw' ? (G.swOf(p).pts || 0) : ((p.mag && p.mag.mpts) || 0);
G.artCan = function (p, t, k) {
  const n = G.ART_TREE[t].nodes[k]; if (!n) return '없는 기술';
  const tr = treeOf(p, t); if (tr[k]) return '이미 익힘';
  if (stOf(p, t) < n.req) return `${G.artReqName(t, n.req)} 필요`;
  for (const q of n.pre) if (!tr[q]) return `먼저: ${G.ART_TREE[t].nodes[q].name}`;
  if (G.artPts(p, t) < n.c) return `점수 ${n.c} 필요`;
  if (t === 'sw' && !G.isViolent(p)) return '싸우지 않는 사람';
  return null;
};
G.artLearn = function (p, t, k, quiet) {
  const why = G.artCan(p, t, k); if (why) return why;
  const n = G.ART_TREE[t].nodes[k];
  treeOf(p, t)[k] = 1;
  if (t === 'sw') G.swOf(p).pts -= n.c; else G.magOf(p).mpts -= n.c;
  if (n.e.sp) { const m = G.magOf(p); if (!m.known.includes(n.e.sp)) m.known.push(n.e.sp); }
  CACHE.delete(p);
  if (!quiet && p.fac === 'col') G.msg(`${first(p.name)}이(가) ${G.ART_TREE[t].name} 「${n.name}」을(를) 익혔습니다.`, 'good', G.ptile(p));
  return null;
};
/* 자동 배분: 갈래를 골라 깊이 판다(적·원하는 사람) */
G.autoTree = function (p, t, pts) {
  if (pts != null) { if (t === 'sw') G.swOf(p).pts = pts; else G.magOf(p).mpts = pts; }
  const pref = t === 'sw' ? (p.fac === 'col' ? ['D', 'A', 'B', 'C', 'E'] : G.pick([['A', 'B', 'D', 'C'], ['C', 'A', 'D', 'B'], ['B', 'D', 'A', 'C']])) : ['C', 'A', 'B', 'D', 'E'];
  for (let guard = 0; guard < 80; guard++) {
    let done = false;
    for (const b of ['Z'].concat(pref)) {
      const cand = Object.values(G.ART_TREE[t].nodes).filter(n => n.b === b && !G.artCan(p, t, n.k)).sort((a, c) => a.r - c.r)[0];
      if (cand) { G.artLearn(p, t, cand.k, true); done = true; break; }
    }
    if (!done) break;
  }
};

/* ───────────── 효과 합산(캐시) ───────────── */
const CACHE = new WeakMap();
function nodeFx(p) {
  const sw = p.sw && p.sw.tree, mg = p.mag && p.mag.tree;
  const key = (sw ? Object.keys(sw).length : 0) + '|' + (mg ? Object.keys(mg).length : 0);
  let c = CACHE.get(p); if (c && c.key === key) return c.v;
  const v = { techs: new Set() };
  for (const [t, tr] of [['sw', sw], ['mg', mg]]) if (tr) for (const k in tr) {
    const n = G.ART_TREE[t].nodes[k]; if (!n) continue;
    for (const e in n.e) { if (e === 'tech') v.techs.add(n.e.tech); else if (e !== 'sp') v[e] = (v[e] || 0) + n.e[e]; }
  }
  CACHE.set(p, { key, v }); return v;
}
G.artVal = (p, k) => (p ? nodeFx(p)[k] || 0 : 0);
G.artTech = (p, k) => !!(p && nodeFx(p).techs.has(k));
/* 경지·수치에서 오는 기본 효과 + 노드 효과를 합친 검술 효과 */
G.swFx = function (p) {
  const s = p.sw, st = s ? s.st : 0, v = s ? Math.min(1, s.v / 8000) : 0, t = p.tal ? p.tal.sw : 5, n = nodeFx(p);
  const wf = G.swWeaponF(p), melee = !p.weapon || (G.WEAPON[p.weapon] && G.WEAPON[p.weapon].melee);
  const auraB = st >= 7 ? 0.55 + 0.05 * (st - 7) : st >= 4 ? 0.25 + 0.05 * (st - 4) : 0;
  return {
    st, n, wf, melee,
    dmgMul: (1 + (v * 0.4 + 0.03 * (t - 5) + (n.mdmg || 0)) * wf) * (1 + (auraB + (st >= 4 ? n.aura || 0 : 0)) * wf),
    hit: 0.03 * Math.min(st, 3) + 0.015 * (t - 5) + (st >= 4 ? 0.04 : 0) + (st >= 7 ? 0.05 : 0) + (n.mhit || 0),
    pen: ((st >= 7 ? 0.6 : st >= 4 ? 0.3 : 0) + (n.pen || 0)) * wf,
    crit: n.crit || 0, critx: n.critx || 0, stagger: n.stagger || 0, dbl: n.dbl || 0,
    parry: melee ? (0.025 * st + (n.parry || 0)) * Math.max(0.6, wf) : 0, counter: n.counter || 0,
    dodge: (st >= 7 ? 0.2 : 0) + (n.dodge || 0), dr: (n.dr || 0),
    spd: v * 0.12 + (n.spd || 0), work: v * 0.3 + (n.work || 0), pain: Math.min(0.6, v * 0.35 + (n.pain || 0)),
    regen: (st >= 7 ? 0.6 : st >= 4 ? 0.25 : 0) + (n.regen || 0), atkspd: n.atkspd || 0,
  };
};
const hasArts = p => !!(p && (p.sw || (p.mag && p.mag.tree) || p.tal));

/* ───────────── 근접 공격 ───────────── */
const _mm = G.meleeMul;
G.meleeMul = function (p) { const v = _mm ? _mm.apply(this, arguments) : 1; return hasArts(p) ? v * G.swFx(p).dmgMul : v; };
function rallyNear(p) {
  if (p.fac !== 'col' && p.fac !== 'ally') return 0;
  for (const q of G.S.pawns) if (q !== p && !q.dead && !q.down && (q.fac === 'col' || q.fac === 'ally') && q.sw && q.sw.tree && q.sw.tree.D3 && Math.hypot(q.x - p.x, q.y - p.y) <= 4) return 0.05;
  return 0;
}
const _mha = G.meleeHitAdd;
G.meleeHitAdd = function (p) { const v = _mha ? _mha.apply(this, arguments) : 0; return v + (hasArts(p) ? G.swFx(p).hit : 0) + rallyNear(p); };
const _ta = G.tryAttack;
G.tryAttack = function (p, t) {
  if (p.cd > 0) return false;
  const tp = t && t.kind ? t : null, w = G.weaponOf(p), prev = G._atk;
  G._atk = tp && w.melee ? { p, t: tp } : null;
  let r; try { r = _ta.apply(this, arguments); } finally { G._atk = prev; }
  if (r && tp && w.melee && hasArts(p)) { const a = G.swFx(p).atkspd; if (a) p.cd = Math.max(8, Math.round(p.cd * (1 - Math.min(0.45, a)))); }
  return r;
};
const _hb = G.hurtBld;
G.hurtBld = function (b, dmg, src) {
  if (src && src.sw && G.weaponOf(src).melee) dmg *= (1 + G.artVal(src, 'bld')) * (src.sw.st >= 7 ? 1.5 : 1);
  return _hb.call(this, b, dmg, src);
};
const canDefend = p => !p.down && !p.dead && !(p.stunT > G.S.tick) && !p.carriedBy && !p.inBed;
const SLASH_DT = p => (G.dtOf ? G.dtOf(G.weaponOf(p), p) : 'cut');
const _hurt = G.hurt;
G.hurt = function (p, dmg, src, opts) {
  if (!p || p.dead || !(dmg > 0)) return _hurt.apply(this, arguments);
  opts = opts || {};
  const S = G.S, A = G._atk, melee = !!(A && src && A.p === src && A.t === p && !opts._x);
  // 막는 쪽: 흘려내기·반격·쳐내기·피해 감소
  if (src && src !== p && !opts._x && hasArts(p)) {
    const d = G.swFx(p);
    if (melee && d.parry > 0 && canDefend(p) && G.chance(Math.min(0.55, d.parry))) {
      if (G.fxText) G.fxText(p.x, p.y - 0.7, '흘려냄', '#bfe0ff');
      p.hitBy = src.id; p.hitT = S.tick; if (p.swing != null) p.swing = 8;
      if (d.counter && !src.dead && G.chance(Math.min(0.7, d.counter))) {
        const w = G.weaponOf(p);
        if (w.melee) { G.hurt(src, w.dmg * G.rf(0.8, 1.2) * G.meleeMul(p), p, { _x: 1, dtype: SLASH_DT(p), pen: d.pen }); if (G.fxText) G.fxText(p.x, p.y - 1, '반격', '#ffe08a'); }
      }
      return;
    }
    if (!melee && !G._spell && d.dodge > 0 && canDefend(p) && G.chance(Math.min(0.5, d.dodge))) { if (G.fxText) G.fxText(p.x, p.y - 0.7, '쳐냄', '#bfe0ff'); p.hitBy = src.id; p.hitT = S.tick; return; }
    if (d.dr > 0) dmg *= 1 - Math.min(0.55, d.dr);
  }
  if (!melee || !hasArts(src)) return _hurt.call(this, p, dmg, src, opts);
  // 베는 쪽: 관통·치명타·천단
  const a = G.swFx(src), base = dmg, techs = a.n.techs;
  opts = Object.assign({}, opts); opts.pen = (opts.pen != null ? Math.max(opts.pen, opts.pierce || 0) : (opts.pierce || 0)) + a.pen;
  let heaven = false;
  if (techs.has('heaven') && (src.heavenT || 0) <= S.tick) { heaven = true; dmg *= 4; src.heavenT = S.tick + 1500; if (G.fxText) G.fxText(src.x, src.y - 1.1, '천단(天斷)', '#fff6c0'); if (G.fxBolt) G.fxBolt(src.x + 0.5, src.y - 1, p.x + 0.5, p.y + 0.6, '#fff6c0'); }
  else if (a.crit && G.chance(Math.min(0.6, a.crit))) { dmg *= 2 + a.critx; if (G.fxText) G.fxText(p.x, p.y - 1, '치명타', '#ffb84a'); }
  const r = _hurt.call(this, p, dmg, src, opts);
  const x = Object.assign({}, opts, { _x: 1 });
  if (!p.dead && a.stagger && G.chance(a.stagger)) { p.stunT = Math.max(p.stunT || 0, S.tick + 40); if (G.fxText) G.fxText(p.x, p.y - 0.9, '휘청', '#d8e0ff'); }
  if (!p.dead && a.dbl && G.chance(Math.min(0.45, a.dbl))) { G.hurt(p, base * 0.75, src, x); if (G.fxText) G.fxText(src.x, src.y - 1, '연격', '#bfe0ff'); }
  if (heaven || (techs.has('whirl') && G.chance(0.2))) {
    for (const q of S.pawns) if (q !== p && !q.dead && !q.down && G.foeOf(src, q) && Math.hypot(q.x - src.x, q.y - src.y) <= (heaven ? 2.2 : 1.6)) G.hurt(q, base * (heaven ? 2 : 0.7), src, x);
    if (!heaven && G.fxText) G.fxText(src.x, src.y - 1, '회전베기', '#bfe0ff');
  }
  if (src.fac === 'col') G.swGain(src, 0.6 * G.talMul(G.talOf(src, 'sw')));
  return r;
};
// 실전의 깨달음: 근접 무기로 적을 쓰러뜨리면 검술 수치가 크게 오르고 벽을 넘을 수도 있다
const _kill = G.kill;
G.kill = function (p, src) {
  const was = p && !p.dead && (p.fac === 'enemy' || p.fac === 'wild');
  const r = _kill.apply(this, arguments);
  if (was && p.dead && src && src.fac === 'col' && src.sw && G.weaponOf(src).melee) { G.swGain(src, 6 * G.talMul(G.talOf(src, 'sw'))); G.swWallTry(src, 3); }
  return r;
};
/* 불굴: 하루 한 번 쓰러질 상처를 입어도 잠시 버틴다 */
const _check = G.checkHealth;
G.checkHealth = function (p, src) {
  const wasDown = p.down, dr = p.drafted;
  _check.apply(this, arguments);
  if (p.dead || !p.down || wasDown) return;
  const S = G.S;
  if (p.unyUntil > S.tick || (G.artTech(p, 'unyield') && (p.unyT || 0) <= S.tick && G.caps(p).con > 0.05)) {
    if (!(p.unyUntil > S.tick)) { p.unyT = S.tick + G.DAY; p.unyUntil = S.tick + 600; if (G.fxText) G.fxText(p.x, p.y - 1.1, '불굴!', '#ffe08a'); if (p.fac === 'col') G.msg(`${first(p.name)}이(가) 쓰러질 상처에도 무릎 꿇지 않습니다(불굴).`, 'warn', G.ptile(p)); }
    p.down = false; p.drafted = dr;
  }
};

/* ───────────── 몸: 이동·통증·노동·회복 ───────────── */
const _ms = G.moveSpeed;
G.moveSpeed = function (p) { const v = _ms.apply(this, arguments); if (!p.sw) return v; const f = G.swFx(p); return v * (1 + f.spd); };
const _pain = G.pain;
G.pain = function (p) { const v = _pain.apply(this, arguments); if (!p.sw || !v) return v; return v * (1 - G.swFx(p).pain); };
const _ws = G.workSpeed;
G.workSpeed = function (p, sk) {
  let v = _ws.apply(this, arguments); if (!p) return v;
  if (p.sw && (sk === 'build' || sk === 'mine' || sk === 'plant')) v *= 1 + G.swFx(p).work;
  const m = p.mag, mana = (m && m.mana) || 0;
  if (sk === 'intel') v *= 1 + mana / 7500 * 0.25 + G.artVal(p, 'research');
  if (sk === 'arcane') v *= 1 + mana / 7500 * 0.15 + G.artVal(p, 'arcwork');
  return v;
};
const _thh = G.tickHealthHour;
G.tickHealthHour = function (p) {
  const r = _thh.apply(this, arguments);
  if (p.dead || !p.inj.length || !(p.sw || (p.mag && p.mag.tree))) return r;
  const reg = (p.sw ? G.swFx(p).regen : G.artVal(p, 'regen')) + ((p.mag && p.mag.lv >= 7) ? 0.3 : 0);
  if (reg > 0) { for (const j of p.inj) if (!j.perm) j.d -= (j.tq ? 0.35 + j.tq * 0.75 : 0.1) * reg * 0.8; p.inj = p.inj.filter(j => j.d > 0.05 || j.perm); }
  return r;
};

/* ───────────── 기술: 일섬·검기·검풍(싸우는 중에 스스로) ───────────── */
const fighting = p => !p.dead && !p.down && !p.carriedBy && !(p.stunT > G.S.tick) && !p.mental && (p.fac === 'col' ? p.drafted : (p.fac === 'enemy' || p.fac === 'ally'));
G.TICK_HOOKS.push(function () {
  const S = G.S;
  for (const p of S.pawns) {
    if (!p.sw || p.sw.st < 1 || (S.tick + p.id) % 8 || !fighting(p)) continue;
    const f = G.swFx(p), T = f.n.techs, st = f.st, w = G.weaponOf(p);
    if (!w.melee || (!T.size && st < 7) || p.cd > 0) continue;
    const slashR = 5 + (f.n.slashr || 0), from = G.ptile(p);
    let best = null, bd = 99, cnt3 = 0;
    for (const q of S.pawns) {
      if (q.dead || q.down || q.carriedBy || !G.foeOf(p, q) || G.KINDS[q.kind].static) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y); if (d <= 3) cnt3++;
      if (d < bd && d <= slashR + 0.5) { bd = d; best = q; }
    }
    if (!best) continue;
    const md = G.meleeMul(p);
    // 검풍
    if (T.has('storm') && cnt3 >= 2 && (p.stormT || 0) <= S.tick) {
      p.stormT = S.tick + 1500; p.swing = 12; if (G.fxText) G.fxText(p.x, p.y - 1.1, '검풍(劍風)', '#dff4ff');
      for (const q of S.pawns) if (!q.dead && !q.down && G.foeOf(p, q) && Math.hypot(q.x - p.x, q.y - p.y) <= 3) { G.hurt(q, w.dmg * md * 1.6, p, { _x: 1, dtype: 'cut', pen: f.pen }); if (G.fxBurst) G.fxBurst(q.x + 0.5, q.y + 0.5, '#dff4ff'); }
      p.cd = Math.max(p.cd, 30); continue;
    }
    if (bd <= 1.6) continue;
    const ti = G.ptile(best);
    // 일섬
    if ((T.has('flash') || T.has('flash2')) && bd <= 4.6 && (p.flashT || 0) <= S.tick && G.los(from, ti)) {
      let to = null, td = 99;
      for (const n of G.nbrs(ti, true)) { if (!G.standable(n) || G.bldAt(n) && G.BLD[G.bldAt(n).t].block) continue; const d = G.cheb(n, from); if (d < td) { td = d; to = n; } }
      if (to != null) {
        const f2 = T.has('flash2');
        if (G.fxBolt) G.fxBolt(p.x + 0.5, p.y + 0.3, to % S.W + 0.5, ((to / S.W) | 0) + 0.3, '#e8f4ff');
        p.x = to % S.W; p.y = (to / S.W) | 0; p.path = null; p.swing = 12;
        G.hurt(best, w.dmg * md * 2.5 * (f2 ? 2 : 1), p, { _x: 1, dtype: 'cut', pen: f.pen + 0.2 });
        if (G.fxText) G.fxText(p.x, p.y - 1.1, f2 ? '섬광' : '일섬(一閃)', '#e8f4ff');
        p.flashT = S.tick + (f2 ? 450 : 900); p.cd = Math.max(p.cd, 30); continue;
      }
    }
    // 검기 방출(마스터는 노드 없이도)
    if ((T.has('slash') || st >= 7) && (p.slashT || 0) <= S.tick && G.los(from, ti)) {
      S.proj.push({ x: p.x, y: p.y - 0.25, tx: best.x, ty: best.y - 0.1, src: p.id, tgt: best.id, dmg: w.dmg * md * 0.8 * (1 + (f.n.slashp || 0)), hit: G.chance(0.85), kind: 'aura', sfac: p.fac, dt: 'cut', pen: 0.5 + f.pen * 0.5 });
      p.slashT = S.tick + (st >= 7 ? 200 : 300); p.swing = 10; p.cd = Math.max(p.cd, 24);
      if (best.x > p.x) p.dir = 1; else p.dir = -1;
    }
  }
});

/* ───────────── 마법: 위력·소모·사거리·영창 ───────────── */
G.SCHOOL = { stun: 'mind', calm: 'mind', frenzy: 'mind', timestop: 'mind', haste: 'space', blink: 'space', heal: 'light', ward: 'light', sanct: 'light', rebirth: 'light', massheal: 'light', judgment: 'light', fireball: 'fire', meteor: 'fire', storm: 'storm', chain: 'storm', azero: 'frost', bless: 'nature' };
const _sp = G.spellPow;
G.spellPow = function (p) {
  const v = _sp.apply(this, arguments); const K = G.KINDS[p.kind];
  if (K.caster || !p.mag) return v;
  const m = p.mag, sch = G._spk && G.SCHOOL[G._spk];
  return v * (1 + 0.05 * Math.max(0, (m.lv || 0) - 1)) * (1 + (m.mana || 0) / 15000) * (1 + 0.04 * (G.talOf(p, 'mg') - 5)) * (1 + G.artVal(p, 'spow') + (sch ? G.artVal(p, sch) : 0));
};
const _hm = G.heatMax;
G.heatMax = function (p) { return _hm.apply(this, arguments) + G.artVal(p, 'heatmx'); };
function withMods(p, k, fn) {
  const sp = G.SPELLS[k];
  if (G._mods || !p || !p.mag || !sp || G.KINDS[p.kind].caster) return fn();
  const lv = p.mag.lv || 0, o = { focus: sp.focus, heat: sp.heat, range: sp.range, r: sp.r };
  sp.focus *= 1 - Math.min(0.5, G.artVal(p, 'focc'));
  sp.heat *= 1 - Math.min(0.5, G.artVal(p, 'heatc') + (lv >= 9 ? 0.2 : 0));
  sp.range *= 1 + G.artVal(p, 'range'); if (sp.r) sp.r *= 1 + G.artVal(p, 'aoe');
  G._mods = true;
  try { return fn(); } finally { G._mods = false; sp.focus = o.focus; sp.heat = o.heat; sp.range = o.range; if (o.r === undefined) delete sp.r; else sp.r = o.r; }
}
G.withSpellMods = withMods;
const _cb = G.castBlock;
G.castBlock = function (p, k) { return withMods(p, k, () => _cb.call(this, p, k)); };
const _te = G.spellTargetErr;
G.spellTargetErr = function (p, k, i) { return withMods(p, k, () => _te.call(this, p, k, i)); };
const _cs = G.castSpell;
G.castSpell = function (p, k, i) {
  const m = p.mag, f0 = m ? m.focus : 0, prevS = G._spell, prevK = G._spk;
  G._spell = true; G._spk = k;
  let r; try { r = withMods(p, k, () => _cs.call(this, p, k, i)); } finally { G._spell = prevS; G._spk = prevK; }
  if (!r && m && !G.KINDS[p.kind].caster) {
    const S = G.S;
    if (G.artVal(p, 'echo') && G.chance(G.artVal(p, 'echo'))) { m.focus = Math.max(m.focus, f0); if (G.fxText) G.fxText(p.x, p.y - 1.2, '무영창', '#d8c8ff'); }
    const cc = G.artVal(p, 'castcd'); if (cc) p.castCd = S.tick + Math.round(45 * (1 - Math.min(0.8, cc)));
    if (G.artVal(p, 'dual') && G.chance(G.artVal(p, 'dual'))) { p.castCd = S.tick; if (G.fxText) G.fxText(p.x, p.y - 1.4, '이중 시전', '#d8c8ff'); }
  }
  return r;
};
const _rm = G.rangedMul;
G.rangedMul = function (p) {
  const v = _rm ? _rm.apply(this, arguments) : 1; const w = G.weaponOf(p);
  if (!w.magic || !p.mag || G.KINDS[p.kind].caster) return v;
  return v * (1 + G.artVal(p, 'staff') + 0.04 * (G.talOf(p, 'mg') - 5) + ((p.mag.mana || 0) / 15000));
};
/* 마나의 부가 효과: 열기 식힘·집중 회복·보호막·마나 육체·어둠 감응 */
G.TICK_HOOKS.push(function () {
  for (const p of G.S.pawns) { const m = p.mag; if (!m || !m.heat || p.dead || !m.tree) continue; const c = G.artVal(p, 'cool'); if (c) m.heat = Math.max(0, m.heat - 0.025 * c); }
});
G.HOUR_HOOKS.push(function () {
  const S = G.S;
  for (const p of S.pawns) {
    const m = p.mag; if (!m || !m.lv || p.dead || p.fac !== 'col') continue;
    if (m.lv >= 4 || G.artVal(p, 'focr')) m.focus = Math.min(1, m.focus + 0.004 * Math.max(0, m.lv - 3) + 0.01 * G.artVal(p, 'focr'));
    if (m.lv >= 5 && !(p.hitT && S.tick - p.hitT < G.TPH)) { p.ward = Math.max(p.ward || 0, Math.round(6 + m.lv * 3 + G.artVal(p, 'shieldp'))); p.wardT = Math.max(p.wardT || 0, S.tick + Math.round(G.TPH * 1.5)); }
    if (m.lv >= 7) for (const h of p.hed) if (h.k === 'infect' || h.k === 'plague') h.sev = Math.max(0, h.sev - 0.01);
  }
});
if (G.situational) {
  const _sit = G.situational;
  G.situational = function (p) {
    const out = _sit.apply(this, arguments);
    if (p.mag && p.mag.lv >= 3) { const k = out.findIndex(t => t.k === 'in_dark'); if (k >= 0) out.splice(k, 1); }
    return out;
  };
}
/* 스승의 눈: 곁에서 함께 수련하면 +30% */
const _swg = G.swGain;
G.swGain = function (p, amt) {
  if (p && p.job && p.job.type === 'swtrain' && p.fac === 'col') {
    for (const q of G.colonists()) if (q !== p && q.job && q.job.type === 'swtrain' && G.artTech(q, 'mentor') && G.cheb(G.ptile(q), G.ptile(p)) <= 4) { amt *= 1.3; break; }
  }
  return _swg.call(this, p, amt);
};
})();
