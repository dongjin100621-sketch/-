/* 변경의 불씨 — 화면 확장(3판): 새 체계의 도구·살펴보기 줄·경고.
   UI.TOOLS(그룹: orders·zones) / UI.TILE_INFO / UI.ALERTS 에 등록한다. */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI;
UI.HEALTH_X = UI.HEALTH_X || [];
const first = n => n.split(' ')[0];

/* ───────────── 환경 도구 ───────────── */
const T = UI.TOOLS;
T.homeAdd = { group: 'zones', label: '⌂ 집 구역 +', desc: '청소·소방·자동 지붕이 미치는 범위를 넓힌다', overlay: 'home',
  can: i => !G.S.home[i] && !G.S.rock[i], apply: i => { G.S.home[i] = 1; } };
T.homeDel = { group: 'zones', label: '⌂ 집 구역 −', desc: '집 구역에서 뺀다', overlay: 'home',
  can: i => !!G.S.home[i], apply: i => { G.S.home[i] = 0; } };
T.roofBuild = { group: 'zones', label: '⌂ 지붕 짓기', desc: '벽·바위 6칸 안에서만 받칠 수 있다', overlay: 'roof',
  can: i => !G.S.roof[i] && !G.S.rock[i] && G.S.rdes[i] !== 1, apply: i => { G.S.rdes[i] = 1; } };
T.roofRemove = { group: 'zones', label: '✕ 지붕 걷기', desc: '지은 지붕·얇은 바위 지붕을 걷는다(두꺼운 산 지붕은 불가)', overlay: 'roof',
  can: i => (G.S.roof[i] === 1 || G.S.roof[i] === 2) && G.S.rdes[i] !== 2, apply: i => { G.S.rdes[i] = 2; } };
T.roofCancel = { group: 'zones', label: '↺ 지붕 지정 취소', desc: '지붕 짓기·걷기 지정을 지운다', overlay: 'roof',
  can: i => !!G.S.rdes[i], apply: i => { G.S.rdes[i] = 0; } };

/* 겹쳐 보기 단추(누를 때마다 켜고 끔) */
const OV = [['roof', '⌂ 지붕 보기', '지은 지붕·얇은/두꺼운 바위 지붕'], ['home', '● 집 구역 보기', '집 구역 범위'], ['beauty', '✿ 아름다움 보기', '칸별 아름다움(초록 좋음/빨강 나쁨)'], ['light', '💡 빛 보기', '어두운 곳은 작업이 느려지고 기분이 나빠진다'], ['temp', '℃ 온도 보기', '파랑 추움 · 빨강 더움']];
for (const [k, label, desc] of OV) T['ov_' + k] = { group: 'zones', label, desc, toggle: () => UI.overlay === k, click: () => { UI.overlay = UI.overlay === k ? null : k; } };

/* ───────────── 칸 살펴보기 ───────────── */
UI.TILE_INFO.push(function (i) {
  const S = G.S; if (!S.envReady) return '';
  const rf = S.roof[i], rn = rf ? G.ROOF[rf] : '지붕 없음';
  const lt = G.lightAt(i), b = G.tileBeauty(i);
  let h = `<p class="small">${rn}${S.rdes[i] === 1 ? ' (지붕 짓기 지정)' : S.rdes[i] === 2 ? ' (지붕 걷기 지정)' : ''} · 빛 ${Math.round(lt * 100)}%${lt < 0.3 ? ' <span class="bad">어두움</span>' : ''} · 아름다움 ${b > 0 ? '+' : ''}${Math.round(b * 10) / 10}${S.home[i] ? ' · 집 구역' : ''}</p>`;
  if (S.filth[i]) h += `<p class="small warn">${G.FILTH[S.filthT[i]].name} ×${S.filth[i]}</p>`;
  if (S.fires.has(i)) h += `<p class="small bad">🔥 불타는 중 (세기 ${Math.round(S.fires.get(i) * 100)}%)</p>`;
  return h;
});

/* ───────────── 경고 ───────────── */
UI.ALERTS.push(function (out, S) {
  if (!S.fires || !S.fires.size) return;
  let home = 0, at = -1; for (const i of S.fires.keys()) if (S.home[i]) { home++; if (at < 0) at = i; }
  if (home) out.unshift({ cls: 'danger', t: `🔥 화재 ${home}칸`, at, tip: '작업 → 소방 우선순위가 있는 정착민이 끄러 갑니다.' });
});
UI.ALERTS.push(function (out, S, cs) {
  if (!S.envReady) return;
  const dark = cs.filter(p => !p.down && p.job && p.working != null && G.lightAt(G.ptile(p)) < 0.3);
  if (dark.length) out.push({ cls: 'dim', t: `어둠 속 작업 ${dark.length}명(느림)`, pid: dark[0].id, tip: '횃불·마력등을 세우세요.' });
});
})();

/* ───────────── 건강 탭: 능력치·부위·상처·수술 ───────────── */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, esc = G.esc, barH = UI.barH;
const sevName = (j, hp) => j.perm ? '흉터' : j.stump ? '절단면' : (j.d >= hp * 0.5 ? '깊은 ' : j.d >= hp * 0.2 ? '' : '가벼운 ') + (G.DT[j.dt] || '상처');
UI.healthTab = function (p) {
  const B = G.bodyOf(p), c = G.caps(p), dmg = G.dmgSum(p);
  let h = `<p class="small">상처 ${Math.round(dmg)} / ${G.maxHP(p)} · 통증 ${G.pct(G.pain(p))} · 피 ${G.pct(p.blood)}${p.down ? ' · <span class="bad">쓰러짐</span>' : ''}</p>`;
  h += '<div class="caps">' + Object.keys(G.CAPN).filter(k => B.larm || k === 'con' || k === 'move').map(k => `<div class="need"><span>${G.CAPN[k]}</span>${barH(Math.min(1, c[k]), c[k] < 0.5 ? 'bad' : c[k] < 0.85 ? 'warn' : 'good')}<b>${Math.round(c[k] * 100)}%</b></div>`).join('') + '</div>';
  for (const hd of p.hed) h += `<div class="need"><span>${G.HEDIFF[hd.k].name}${hd.part ? '(' + B[hd.part].name + ')' : ''}</span>${barH(hd.sev, 'bad')}<b>${Math.round(hd.sev * 100)}%</b></div>` + (hd.imm != null && (hd.k === 'plague' || hd.k === 'infect' || hd.k === 'flu') ? `<div class="need"><span>면역</span>${barH(hd.imm, 'good')}<b>${Math.round(hd.imm * 100)}%</b></div>` : '');
  h += '<ul class="lst body">';
  for (const k in B) {
    const d = B[k], miss = p.miss && p.miss[k], pr = p.prost && p.prost[k];
    const js = p.inj.filter(j => j.part === k);
    const coveredByArm = d.of && p.prost && p.prost[d.of] && G.PROST[p.prost[d.of]].arm;
    if (!js.length && !miss && !pr && !(p.ops && p.ops.some(o => o.part === k))) continue;
    const e = G.partEff(p, k);
    h += `<li><b>${d.name}</b> ${coveredByArm ? '<span class="info">의수의 일부</span>' : pr ? `<span class="info">${G.PROST[pr].name}</span>` : miss ? '<span class="bad">잃음</span>' : ''} <span class="dim">${Math.round(e * 100)}%</span>`;
    for (const j of js) h += `<br><small>· ${sevName(j, G.partHP(p, k))} ${Math.round(j.d)}${j.perm ? '' : j.tq ? ` <span class="good">치료 ${Math.round(j.tq * 100)}%</span>` : ' <span class="warn">치료 필요</span>'}${j.bl > 0 ? ' <span class="bad">출혈</span>' : ''}</small>`;
    h += '</li>';
  }
  const loose = p.inj.filter(j => !j.part);
  for (const j of loose) h += `<li>${j.d >= 15 ? '깊은 상처' : '상처'} <b>${Math.round(j.d)}</b> ${j.tq ? `<span class="good">치료됨</span>` : '<span class="warn">치료 필요</span>'}</li>`;
  h += '</ul>';
  if (!p.inj.length && !p.miss) h += '<p class="dim small">다친 곳 없음</p>';
  h += UI.HEALTH_X.map(f => f(p)).join('');
  // 수술
  if (G.KINDS[p.kind].humanoid && (p.fac === 'col' || p.fac === 'prisoner')) {
    h += '<h4>수술</h4>';
    if (p.ops && p.ops.length) h += '<ul class="lst">' + p.ops.map(o => `<li>${B[o.part].name} ${G.OPS[o.op]}${o.item ? ': ' + G.PROST[o.item].name + (G.countItem(o.item) ? '' : ' <span class="warn">(재료 없음)</span>') : ''} <button class="btn sm" data-a="op-del" data-v="${p.id}:${o.id}">취소</button></li>`).join('') + '</ul>';
    const opts = [];
    for (const k in B) for (const o of G.opOptions(p, k)) opts.push(`<option value="${p.id}:${o.op}:${k}:${o.item || ''}">${B[k].name} ${G.OPS[o.op]}${o.item ? ' — ' + G.PROST[o.item].name + ' (' + G.countItem(o.item) + ')' : ''}</option>`);
    h += `<select data-a="op-add"><option value="">＋ 수술 예약…</option>${opts.join('')}</select><p class="small dim">의료 일을 맡은 정착민이 환자가 침대에 누우면 수술합니다. 성공률은 의술·의료용 침대·빛·청결에 달려 있습니다.</p>`;
  }
  return h;
};
Object.assign(UI.ACT, {
  'op-add': (v, e, el) => { const [id, op, part, item] = (el.value || '').split(':'); el.value = ''; const p = G.pawn(+id); if (!p) return; if (!G.addOp(p, op, part, item || null)) G.msg('그 부위에는 이미 수술이 예약되어 있습니다.', 'warn'); UI.refresh(true); },
  'op-del': v => { const [id, oid] = v.split(':'); const p = G.pawn(+id); if (p && p.ops) p.ops = p.ops.filter(o => o.id !== +oid); UI.refresh(true); },
});
UI.ALERTS.push(function (out, S, cs) {
  for (const p of cs) { const h = G.hed(p, 'infect'); if (h && h.sev > 0.3) out.push({ cls: 'bad', t: `${p.name.split(' ')[0]} 상처 감염 ${Math.round(h.sev * 100)}%`, pid: p.id, tip: '치료를 계속 받아야 면역이 이깁니다. 팔다리라면 절단으로 살릴 수도 있습니다.' }); }
});
})();

/* ───────────── 생산: 재료 고르기·건물/물건 정보 ───────────── */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, esc = G.esc, barH = UI.barH;
UI.mat = UI.mat || 'granite';
UI.buildExtra = function (list) {
  if (!list.some(([k, d]) => d.cost.stone)) return '';
  const S = G.S, have = k => G.countItem(G.STONE[k].item);
  return '<div class="mats"><small>석재:</small>' + Object.keys(G.STONE).map(k => `<button class="cat ${UI.mat === k ? 'on' : ''}" data-a="mat" data-v="${k}" title="체력 ×${G.STONE[k].hp} · 작업량 ×${G.STONE[k].work}${G.STONE[k].beauty ? ' · 아름다움 +' + G.STONE[k].beauty : ''}">${G.STONE[k].name} <b>${have(k)}</b></button>`).join('') + '</div>';
};
UI.ACT.mat = v => { UI.mat = v; UI.refresh(true); };
UI.BLD_INFO.push(function (b) {
  const d = G.BLD[b.t]; let h = '';
  const tags = [];
  if (b.q != null) tags.push(`품질 <b>${G.QUAL[b.q]}</b>`);
  if (b.mat) tags.push(`재료 ${G.STONE[b.mat].name}`);
  if (tags.length) h += `<p class="small">${tags.join(' · ')}</p>`;
  if (d.fuel && !b.bp && b.fuel != null) h += `<div class="need"><span>${G.ITEM[d.fuel.item].name}</span>${barH(b.fuel / d.fuel.cap, b.fuel <= 0 ? 'bad' : b.fuel < d.fuel.cap * 0.25 ? 'warn' : 'good')}<b>${Math.floor(b.fuel)}/${d.fuel.cap}</b></div>${b.fuel <= 0 ? '<p class="small bad">연료가 떨어져 꺼져 있습니다.</p>' : `<p class="small dim">하루 ${d.fuel.day} 소모 · 불 관리·운반 일로 채웁니다.</p>`}`;
  if (d.barrel && !b.bp) {
    const f = b.ferm;
    h += f ? `<p class="small">${G.ITEM[f.k].name} ${f.n}/${d.barrel} → ${G.FERM[f.k].name}</p><div class="need"><span>발효</span>${barH(f.prog, f.prog >= 1 ? 'good' : '')}<b>${Math.round(f.prog * 100)}%</b></div>${f.paused ? '<p class="small warn">온도가 맞지 않아 멈춤(7~32°C)</p>' : f.prog === 0 ? '<p class="small dim">절반 넘게 차면 익기 시작합니다.</p>' : ''}` : '<p class="small dim">비어 있음 — 양조통에서 맥아즙·포도즙을 만들면 운반 일로 채웁니다.</p>';
  }
  if (d.art && !b.bp && b.tale) h += `<p class="small"><i>“${esc(b.tale)}”</i>${b.artist ? ` — ${esc(b.artist)} 작` : ''}</p>`;
  if (d.art && b.bp) h += '<p class="small dim">예술 일을 맡은 정착민이 깎습니다. 예술 기술이 높을수록 품질이 좋습니다.</p>';
  return h;
});
UI.ITEM_INFO.push(function (it) {
  let h = '';
  if (it.q != null) h += `<p class="small">품질 <b>${G.QUAL[it.q]}</b> · 가치 ×${G.qMul('val', it.q)}${G.WEAPON[it.t] ? ' · 피해 ×' + G.qMul('dmg', it.q) : ''}${G.APPAREL[it.t] || G.HELM[it.t] ? ' · 방어 ×' + G.qMul('armor', it.q) : ''}</p>`;
  if (it.pois) h += `<p class="small ${it.pois > 0.03 ? 'warn' : 'dim'}">식중독 위험 ${(it.pois * 100).toFixed(1)}%</p>`;
  const d = G.ITEM[it.t];
  if (d.chunkOf) h += '<p class="small dim">석공 작업대에서 벽돌 15개로 다듬을 수 있다.</p>';
  return h;
});
UI.ALERTS.push(function (out, S) {
  let n = 0, at = -1; for (const b of S.blds.values()) { const d = G.BLD[b.t]; if (!b.bp && d.fuel && b.fuel != null && b.fuel <= 0) { n++; if (at < 0) at = b.i; } }
  if (n) out.push({ cls: 'warn', t: `연료 없음 ${n}곳`, at, tip: '목재·마력 결정이 있어야 불 관리 일로 채웁니다.' });
});
})();
