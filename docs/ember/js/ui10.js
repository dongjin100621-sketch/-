/* 변경의 불씨 — 화면 확장(10판): 무예와 마도 — 「검술」 탭(재능·경지·검술 수치·부가 효과), 스킬트리 창(검법·마법), 개척민 재능 표시,
   오러 빛·검기 그림, 허수아비·수련 기둥·오러 결정 그림, 일과 「검술 수련」 */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, R = G.R, esc = G.esc, barH = UI.barH;
const first = n => String(n || '').split(' ')[0];
const { circ, ell, rr } = R;
const pct = v => Math.round(v * 100);

if (UI.SC) UI.SC.k = 'skt';

/* ───────────── 재능 표시 ───────────── */
G.talText = t => `${t} · ${G.TAL_NAME[t]}`;
UI.talLine = function (c) {
  if (!c || !c.tal) return '';
  const t = c.tal, cls = v => v >= 8 ? 'gold' : v >= 6 ? 'good' : v <= 2 ? 'bad' : '';
  return `<p class="small tal" title="재능은 평생 바뀌지 않습니다. 1 차이마다 성장 속도 ×1.42, 오를 수 있는 경지 +1.">무재 <b class="${cls(t.sw)}">${G.talText(t.sw)}</b> · 마력 재능 <b class="${cls(t.mg)}">${G.talText(t.mg)}</b></p>`;
};
function talBox(p) {
  const sw = G.talOf(p, 'sw'), mg = G.talOf(p, 'mg'), row = (n, t, cap) => `<div class="need" title="성장 속도 ×${G.talMul(t).toFixed(2)} · 한계 ${cap}"><span>${n}</span>${barH(t / 10, t >= 8 ? 'good' : t <= 2 ? 'bad' : 'sk')}<b>${t}</b></div><p class="small dim" style="margin:-2px 0 4px">${G.TAL_NAME[t]} — 성장 ×${G.talMul(t).toFixed(2)}, 한계: ${cap}</p>`;
  return row('무재(武才)', sw, G.SW_ST[G.TAL_SWCAP[sw]]) + row('마력 재능', mg, G.TAL_MGCAP[mg] + '서클');
}

/* ───────────── 「검술」 탭 ───────────── */
function swTab(p) {
  const s = G.swOf(p), st = s.st, cap = G.swCap(p), f = G.swFx(p), nx = st < 9 ? G.SW_TH[st + 1] : null;
  let h = `<p><b class="gold">${G.SW_ST[st]}</b> <span class="dim small">· 검술 수치 ${Math.floor(s.v)}</span></p>`;
  h += talBox(p);
  const lo = G.SW_TH[st] || 0;
  if (nx != null && st < cap) h += `<div class="need" title="다음 경지까지"><span>다음 경지</span>${barH((s.v - lo) / (nx - lo), s.wall ? 'warn' : 'sk')}<b>${Math.floor(s.v)}/${nx}</b></div>`;
  if (s.wall) h += `<p class="small warn">벽: ${esc(G.SW_WALL[st + 1])}. 수련 한 시간마다 깨달을 확률 ${(Math.min(0.7, 0.035 * G.talMul(G.talOf(p, 'sw')) * (1 + G.artVal(p, 'insight'))) * 100).toFixed(1)}% (오러 결정 곁 2배, 실전에서 적을 베면 3배).</p>`;
  if (st >= cap) h += `<p class="small dim">${st >= 9 ? '검의 끝에 이르렀습니다.' : `무재의 한계 — ${esc(G.SW_ST[cap])}보다 높이 오를 수 없습니다. 수치는 계속 쌓여 부가 효과가 커집니다.`}</p>`;
  const tr = G.SW_TIER[G.swTier(st)];
  h += '<h4>부가 효과</h4><ul class="lst small">';
  const li = (ok, t) => `<li class="${ok ? '' : 'dim'}">${t}</li>`;
  h += li(true, `근접 피해 ×${f.dmgMul.toFixed(2)} · 명중 +${pct(f.hit)}%p${f.pen ? ` · 갑옷 관통 +${pct(f.pen)}%p` : ''}`);
  h += li(f.parry > 0 || f.dodge > 0, `흘려내기 ${pct(Math.min(0.55, f.parry))}%${f.counter ? ` (반격 ${pct(Math.min(0.7, f.counter))}%)` : ''} · 원거리 쳐내기 ${pct(Math.min(0.5, f.dodge))}%${f.dr ? ` · 받는 피해 -${pct(Math.min(0.55, f.dr))}%` : ''}`);
  h += li(true, `이동 +${pct(f.spd)}% · 노동(건설·채굴·재배) +${pct(f.work)}% · 통증 -${pct(f.pain)}%${f.regen ? ` · 상처 회복 +${pct(f.regen)}%` : ''}`);
  h += li(st >= 4, `오러(엑스퍼트): 칼날에 오러가 맺혀 관통 +30%p, 피해 +25%`);
  h += li(st >= 7, `오러 블레이드(마스터): 관통 +60%p, 피해 +55%, 화살 쳐내기 +20%p, 검기 방출`);
  const T = [...f.n.techs];
  if (T.length) h += `<li><b>기술</b>: ${T.map(k => esc((G.TECH_NAME[k] || k).split(' — ')[0])).join(', ')}</li>`;
  h += '</ul>';
  if (G.swWeaponF(p) < 1) h += `<p class="small warn">검이 아닌 무기(${p.weapon ? esc(G.WEAPON[p.weapon].name) : '맨손'}) — 검술 효과와 수련이 ${pct(G.swWeaponF(p))}%만 나옵니다. 장검·은검·레이피어를 쥐어 주세요.</p>`;
  h += `<div class="row"><button class="btn primary" data-a="arts-open" data-v="${p.id}:sw">⚔ 검법 트리 <b>(점수 ${s.pts})</b></button>`;
  h += G.isViolent(p) ? `<label class="chk"><input type="checkbox" data-a="swtrain" data-v="${p.id}" ${s.train !== false ? 'checked' : ''}>스스로 수련</label>` : '<span class="small bad">싸우지 않는 사람은 검을 익히지 않습니다</span>';
  h += '</div><p class="small dim">일과표에 「검술 수련」을 칠하면 그 시간에 훈련 허수아비·수련 기둥(「수련」 건축) 곁에서 수련합니다. 「아무거나」 시간에도 할 일이 없으면 스스로 수련합니다. 실전에서 베고 쓰러뜨려도 수치가 오릅니다. 두 사람이 곁에서 함께 수련하면 ×1.25.</p>';
  return h;
}
UI.PTABS.push({ k: 'sword', name: '검술', show: p => p.fac === 'col', fn: swTab });

/* ───────────── 마법 탭(서클·마나) ───────────── */
UI.magHead = function (p) {
  const m = G.magOf(p), lv = m.lv, mana = m.mana || 0, nx = lv < 9 ? G.CIRCLE_MANA[lv + 1] : null, lo = G.CIRCLE_MANA[lv] || 0;
  let h = `<p><b class="gold">${lv ? esc(G.MAG_LV[lv]) : '잠든 회로'}</b> <span class="dim small">· 마나 수치 ${Math.floor(mana)}${lv ? ` · 주문 위력 ×${G.spellPow(p).toFixed(2)}` : ''}</span></p>`;
  h += `<div class="need" title="마력 재능 ${G.talOf(p, 'mg')}"><span>마력 재능</span>${barH(G.talOf(p, 'mg') / 10, 'mag')}<b>${G.talOf(p, 'mg')}</b></div><p class="small dim" style="margin:-2px 0 4px">${G.TAL_NAME[G.talOf(p, 'mg')]} — 마나 수련 ×${G.talMul(G.talOf(p, 'mg')).toFixed(2)}, 한계 ${G.TAL_MGCAP[G.talOf(p, 'mg')]}서클</p>`;
  if (nx != null) {
    h += `<div class="need" title="다음 서클의 문턱"><span>마나 수치</span>${barH((mana - lo) / (nx - lo), mana >= nx ? 'warn' : 'mag')}<b>${Math.floor(mana)}/${nx}</b></div>`;
    const why = G.magCapWhy(p);
    if (mana >= nx) h += why ? `<p class="small warn">${lv + 1}서클로 나아갈 수 없음 — ${esc(why)}</p>` : `<p class="small info">${lv + 1}서클 돌파 준비 — 마력 샘 곁 수련에서 ${2 + lv}시간 집중한 뒤 마력 결정 ${lv * 5}개를 바치고 도전합니다(성공 ${pct(G.clamp(0.45 * G.talMul(G.talOf(p, 'mg')) * (1 - 0.05 * lv) * (1 + G.artVal(p, 'insight')), 0.06, 0.97))}%).</p>`;
  }
  const fx = [];
  if (mana) fx.push(`열기 한계 +${Math.round(mana * 0.006)}`, `연구 +${Math.round(mana / 7500 * 25)}%`);
  if (lv >= 3) fx.push('어둠 감응(어둠이 거슬리지 않음)'); if (lv >= 4) fx.push('집중 자연 회복'); if (lv >= 5) fx.push('마나 보호막'); if (lv >= 7) fx.push('마나 육체(병·상처 회복)'); if (lv >= 9) fx.push('대현자: 주문 열기 -20%');
  if (fx.length) h += `<p class="small">부가 효과: ${fx.join(' · ')}</p>`;
  return h;
};
UI.magTreeBtn = p => `<div class="row"><button class="btn primary" data-a="arts-open" data-v="${p.id}:mg">✦ 마법 트리 <b>(점수 ${(p.mag && p.mag.mpts) || 0})</b></button></div>`;

/* ───────────── 스킬트리 창 ───────────── */
function artsModal() {
  const p = G.pawn(UI.artsP), t = UI.artsT || 'sw'; if (!p) return '<p class="dim">사람이 없습니다.</p>';
  const T = G.ART_TREE[t], tr = G.artTreeOf(p, t), pts = G.artPts(p, t), cur = t === 'sw' ? G.SW_ST[G.swStage(p)] : (p.mag && p.mag.lv ? G.MAG_LV[p.mag.lv] : '잠든 회로');
  let h = `<h2>${t === 'sw' ? '⚔ 검법' : '✦ 마법'} — ${esc(first(p.name))}</h2>
    <div class="tabs"><button class="${t === 'sw' ? 'on' : ''}" data-a="arts-t" data-v="sw">검법 (${G.swOf(p).pts})</button><button class="${t === 'mg' ? 'on' : ''}" data-a="arts-t" data-v="mg">마법 (${(p.mag && p.mag.mpts) || 0})</button></div>
    <p class="small">${esc(cur)} · 남은 점수 <b class="gold">${pts}</b> · 익힌 ${Object.keys(tr).length}/${Object.keys(T.nodes).length} <span class="dim">— 점수는 ${t === 'sw' ? '검술 수치 100마다 1, 경지가 오를 때' : '마나 수치 60마다 1, 서클이 오를 때'} 더 받습니다(재능 7 이상은 더 많이).</span></p>
    <div class="row"><button class="btn sm" data-a="arts-auto" data-v="${p.id}:${t}">남은 점수 자동 배분</button></div><div class="atree">`;
  for (const b of T.br) {
    const ns = Object.values(T.nodes).filter(n => n.b === b.k).sort((a, c) => a.r - c.r);
    h += `<div class="abr"><h5>${esc(b.name)}</h5><p class="small dim">${esc(b.d)}</p>` + ns.map(n => node(p, t, n, tr)).join('') + '</div>';
  }
  h += '</div>' + node(p, t, T.nodes.Z, tr, true);
  return h;
}
function node(p, t, n, tr, wide) {
  const on = !!tr[n.k], why = on ? null : G.artCan(p, t, n.k), can = !on && !why;
  const tip = `${n.name}\n조건: ${G.artReqName(t, n.req)}${n.pre.length ? ' · 선행: ' + n.pre.map(q => G.ART_TREE[t].nodes[q].name).join(', ') : ''}\n비용: ${n.c}점\n효과: ${G.effText(n.e)}${n.d ? '\n' + n.d : ''}${why ? '\n— ' + why : ''}`;
  return `<button class="anode ${on ? 'on' : can ? 'can' : 'lock'}${wide ? ' wide' : ''}" data-a="arts-learn" data-v="${p.id}:${t}:${n.k}" title="${esc(tip)}"><b>${n.r <= 10 ? n.r + '. ' : '✦ '}${esc(n.name)}</b> <span class="c">${on ? '✔' : n.c + '점'}</span><small>${esc(G.effText(n.e))}</small><small class="rq">${on ? '익힘' : esc(why || G.artReqName(t, n.req))}</small></button>`;
}
UI.BAR_X.push({ k: 'arts', icon: '⚔', name: '스킬트리', fn: artsModal, show: () => false, wide: true });
Object.assign(UI.ACT, {
  'arts-open': v => { const [id, t] = v.split(':'); UI.artsP = +id; UI.artsT = t; UI.openKind('arts', artsModal(), 'wide'); },
  'arts-t': v => { UI.artsT = v; UI.refreshModal(); },
  'arts-learn': v => { const [id, t, k] = v.split(':'); const p = G.pawn(+id); if (!p) return; const why = G.artLearn(p, t, k); if (why && why !== '이미 익힘') G.msg(why, 'warn'); UI.refreshModal(); UI.refresh(true); },
  'arts-auto': v => { const [id, t] = v.split(':'); const p = G.pawn(+id); if (!p) return; G.autoTree(p, t); UI.refreshModal(); UI.refresh(true); },
  swtrain: (v, e, el) => { const p = G.pawn(+v); if (p) G.swOf(p).train = !!el.checked; UI.refresh(true); },
});

/* 상태 탭 요약 */
UI.NEEDS.push(function (p) {
  if (p.fac !== 'col') return '';
  const s = p.sw, m = p.mag, out = [];
  if (s && s.st) out.push(`<span class="gold">⚔ ${G.SW_ST[s.st]}</span>`);
  if (m && m.lv) out.push(`<span style="color:#c8a8ff">✦ ${m.lv}서클</span>`);
  const pts = (s ? s.pts : 0) + ((m && m.mpts) || 0);
  if (pts >= 2) out.push(`<span class="info">익힐 점수 ${pts}</span>`);
  return out.length ? `<p class="small">${out.join(' · ')}</p>` : '';
});
UI.ALERTS.push(function (out) {
  const cs = G.colonists().filter(p => (p.sw && p.sw.pts >= 3) || (p.mag && p.mag.mpts >= 3));
  if (cs.length) out.push({ cls: 'info', t: `익힐 검법·마법 ${cs.length}`, tip: cs.map(p => `${first(p.name)}: 검법 ${(p.sw && p.sw.pts) || 0} · 마법 ${(p.mag && p.mag.mpts) || 0}`).join('\n') + '\n인물 창 「검술」·「마법」 탭에서 트리를 여세요', pid: cs[0].id });
  const walls = G.colonists().filter(p => p.sw && p.sw.wall);
  if (walls.length) out.push({ cls: 'warn', t: `검의 벽 ${walls.length}`, tip: walls.map(p => `${first(p.name)}: ${G.SW_WALL[p.sw.st + 1].split(' — ')[0]}`).join('\n') + '\n수련·실전으로 깨달음을 얻어야 합니다', pid: walls[0].id });
});
/* 적 정보: 경지 */
const _extra = UI.extraPawn;
UI.extraPawn = function (p) {
  let h = _extra ? _extra(p) : '';
  if (p.sw && p.sw.st && p.fac !== 'col') h += `<p class="small ${p.sw.st >= 4 ? 'bad' : 'warn'}">⚔ ${G.SW_ST[p.sw.st]}${p.sw.st >= 4 ? ' — 오러를 두른 검사. 갑옷을 꿰뚫습니다.' : ''}</p>`;
  return h;
};

/* ───────────── 그림: 오러·검기 ───────────── */
R.OVER.push(function auraFx(x, S, scr, ts, x0, y0, x1, y1, lights) {
  const now = S.tick;
  for (const p of S.pawns) {
    const s = p.sw; if (!s || s.st < 4 || p.dead || p.down || p.x < x0 - 1 || p.x > x1 + 1 || p.y < y0 - 1 || p.y > y1 + 1) continue;
    const w = G.weaponOf(p); if (!w.melee || !p.weapon) continue;
    const show = p.drafted || p.fac !== 'col' || (p.job && p.job.type === 'swtrain') || p.swing > 0; if (!show) continue;
    const [sx, sy] = scr(p.x + 0.5, p.y + 0.5), m = s.st >= 7, d = p.dir || 1;
    const hx = sx + d * ts * 0.3, hy = sy - ts * 0.25, a = 0.35 + 0.2 * Math.sin(now / 6 + p.id);
    const g = x.createRadialGradient(hx, hy, 0, hx, hy, ts * (m ? 0.55 : 0.4));
    g.addColorStop(0, m ? `rgba(255,250,220,${a + 0.2})` : `rgba(140,200,255,${a + 0.15})`); g.addColorStop(1, 'rgba(120,180,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(hx, hy, ts * (m ? 0.55 : 0.4), 0, 7); x.fill();
    x.strokeStyle = m ? `rgba(255,246,200,${0.7 + 0.2 * Math.sin(now / 4)})` : `rgba(150,210,255,${0.55 + 0.2 * Math.sin(now / 5)})`; x.lineWidth = Math.max(1, ts / (m ? 12 : 16));
    x.beginPath(); x.moveTo(sx + d * ts * 0.18, sy - ts * 0.05); x.lineTo(sx + d * ts * 0.46, sy - ts * 0.62); x.stroke();
    lights.push([p.x + 0.5, p.y + 0.3, m ? 1.6 : 1.1]);
  }
  for (const pr of S.proj) {
    if (pr.kind !== 'aura') continue;
    const [sx, sy] = scr(pr.x + 0.5, pr.y + 0.5), an = Math.atan2(pr.ty - pr.y, pr.tx - pr.x);
    x.strokeStyle = 'rgba(200,235,255,0.9)'; x.lineWidth = Math.max(2, ts / 9);
    x.beginPath(); x.arc(sx, sy, ts * 0.38, an - 1.1, an + 1.1); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = Math.max(1, ts / 22); x.beginPath(); x.arc(sx, sy, ts * 0.34, an - 0.9, an + 0.9); x.stroke();
    lights.push([pr.x + 0.5, pr.y + 0.5, 1.6]);
  }
});
R.BLD_ART.dummy = x => {
  ell(x, 32, 58, 14, 4, 'rgba(0,0,0,0.3)');
  x.fillStyle = '#6a4a2a'; x.fillRect(30, 26, 4, 32); x.fillRect(14, 28, 36, 4);
  x.fillStyle = '#c8a860'; rr(x, 22, 22, 20, 22, 6); x.fill(); x.strokeStyle = '#8a6a30'; x.lineWidth = 1.5; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(24, 26 + k * 5); x.lineTo(40, 25 + k * 5); x.stroke(); }
  circ(x, 32, 14, 8, '#d8b870'); x.fillStyle = '#5a3a1a'; x.fillRect(28, 12, 2, 2); x.fillRect(34, 12, 2, 2);
  x.strokeStyle = '#a02a2a'; x.lineWidth = 2; x.beginPath(); x.moveTo(25, 30); x.lineTo(39, 38); x.stroke();
};
R.BLD_ART.pell = x => {
  ell(x, 32, 58, 14, 4, 'rgba(0,0,0,0.3)');
  x.fillStyle = '#7a5a36'; rr(x, 24, 8, 16, 50, 3); x.fill();
  x.fillStyle = '#9aa0a8'; for (const y of [14, 28, 42]) { x.fillRect(22, y, 20, 6); x.fillStyle = '#c4cad4'; x.fillRect(22, y, 20, 2); x.fillStyle = '#9aa0a8'; }
  x.fillStyle = '#5a5f68'; x.fillRect(18, 54, 28, 5);
  x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 1; x.beginPath(); x.moveTo(26, 22); x.lineTo(38, 36); x.stroke();
};
R.BLD_ART.aurastone = x => {
  ell(x, 32, 56, 18, 5, 'rgba(0,0,0,0.3)');
  x.fillStyle = '#5a5f68'; x.beginPath(); x.moveTo(14, 56); x.lineTo(50, 56); x.lineTo(44, 46); x.lineTo(20, 46); x.fill();
  const g = x.createLinearGradient(32, 4, 32, 48); g.addColorStop(0, '#e8f6ff'); g.addColorStop(1, '#4a8ad8');
  x.fillStyle = g; x.beginPath(); x.moveTo(32, 4); x.lineTo(44, 26); x.lineTo(36, 48); x.lineTo(28, 48); x.lineTo(20, 26); x.fill();
  x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.moveTo(32, 8); x.lineTo(36, 24); x.lineTo(32, 40); x.fill();
};

UI.HELP_X.push(`<h4>재능과 무예·마도</h4><p>사람마다 <b>무재</b>(검의 재능)와 <b>마력 재능</b>을 1~10으로 타고나며 평생 바뀌지 않습니다. 1 차이마다 성장 속도가 1.42배, 오를 수 있는 경지가 한 단계씩 달라집니다(무재 5는 소드 엑스퍼트 상급까지, 6부터 소드 마스터 / 마력 재능 n은 n서클까지).</p>
<p><b>검술</b>: 일과표에 「검술 수련」을 칠하고 훈련 허수아비·수련 기둥(「수련」 건축)을 지으면 검술 수치가 쌓입니다. 소드 유저(하·중·상) → <i>오러의 벽</i> → 소드 엑스퍼트 → <i>마스터의 벽</i> → 소드 마스터. 벽은 수련 중 깨달음(재능·오러 결정·실전)으로 넘습니다. 수치가 오를수록 근력·이동·노동·통증 내성이, 엑스퍼트부터는 오러(관통)가, 마스터는 오러 블레이드와 검기가 붙습니다.</p>
<p><b>마법</b>: 일과 「마법 수련」에 명상하면 마나 수치가 쌓이고, 문턱에 이르면 마력 샘 곁에서 마력 결정을 바쳐 다음 서클에 도전합니다(1~9서클, 7~9서클 주문: 유성 낙하·대치유·절대 영도·연쇄 뇌격·천벌의 빛·시간 정지).</p>
<p><b>스킬트리</b>: 검법 5갈래(강검·철벽·질풍·심검·수련)와 마법 5갈래(파괴·수호·비전·신비·학식), 각 10단에 극의. 점수는 수치가 쌓일 때와 경지·서클이 오를 때 받습니다. 적도 경지를 가진 검사가 섞이고, 흑기사는 소드 엑스퍼트입니다.</p>`);
})();
