/* 변경의 불씨 — 화면 확장(4판): 심리·사회 — 욕구 줄, 약물·중독, 관계 탭, 방 정보, 경고 */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, esc = G.esc, barH = UI.barH;
const first = n => String(n || '').split(' ')[0];
const sgn = v => (v > 0 ? '+' : '') + v;
const cls = v => v > 0 ? 'good' : v < 0 ? 'bad' : 'dim';

/* 새 일감 이름 */
const _jt = G.jobText;
G.jobText = function (p) {
  const j = p.job;
  if (j && !p.dead && !p.down && !p.drafted && !p.mental) { if (j.label) return j.label; if (j.type === 'joy' && j.walk) return '산책'; }
  return _jt(p);
};

/* 상태 탭: 편안함·바깥 공기·영감 */
UI.NEEDS.push(function (p, needRow) {
  if (p.cmf == null) return '';
  let h = needRow('편안함', p.cmf, p.cmf < 0.1 ? 'warn' : '') + needRow('바깥 공기', p.outd, p.outd < 0.2 ? 'warn' : '');
  if (p.inspire && (!p.inspire.until || p.inspire.until > G.S.tick)) { const d = G.INSP[p.inspire.k]; h += `<p class="small good">✧ ${d.name} — ${d.desc}${p.inspire.until ? ` <span class="dim">(${G.durText(p.inspire.until - G.S.tick)})</span>` : ''}</p>`; }
  return h;
});

/* 건강 탭: 취기·약 기운·중독 */
UI.HEALTH_X.push(function (p) {
  const d = p.drug || {}, rows = [];
  if (d.drunk > 0.01) rows.push(`<div class="need"><span>취기</span>${barH(d.drunk, 'warn')}<b>${Math.round(d.drunk * 100)}%</b></div>`);
  if (d.smoke > 0.01) rows.push(`<div class="need"><span>파이프잎</span>${barH(d.smoke, 'info')}<b>${Math.round(d.smoke * 100)}%</b></div>`);
  if (d.rage > 0.01) rows.push(`<div class="need"><span>광전사의 분노</span>${barH(d.rage, 'bad')}<b>${Math.round(d.rage * 100)}%</b></div>`);
  for (const c in p.addict || {}) { const a = p.addict[c]; rows.push(`<div class="need"><span>${G.CHEM[c].add}</span>${barH(a.need, a.need < 0.3 ? 'bad' : 'good')}<b>${Math.round(a.need * 100)}%</b></div>`); }
  return rows.length ? '<h4>약 기운·중독</h4>' + rows.join('') + (Object.keys(p.addict || {}).length ? '<p class="small dim">막대는 중독된 약을 얼마나 채웠는지. 30% 밑이면 금단 증상.</p>' : '') : '';
});

/* 관계 탭 */
UI.PTABS.push({
  k: 'social', name: '관계', show: p => p.fac === 'col' && p.rel,
  fn(p) {
    const S = G.S, pt = G.partnerOf(p);
    let h = `<p class="small">${G.SEX[p.sex] || ''} · ${G.ORIENT[p.orient] || ''}${pt ? ` · ${G.RELN[G.relOf(p, pt)]} <b>${esc(first(pt.name))}</b>` : ''}</p>`;
    const others = G.colonists().filter(o => o !== p);
    if (others.length) {
      h += '<h4>다른 사람들</h4><ul class="lst soc">' + others.map(o => {
        const mine = G.opinion(p, o), theirs = G.opinion(o, p), r = G.relOf(p, o);
        const tip = G.opParts(p, o).filter(x => x[1]).map(x => `${x[0]} ${sgn(x[1])}`).join('\n');
        return `<li title="${esc(tip)}"><b>${esc(first(o.name))}</b>${r ? ` <span class="info">${G.RELN[r]}</span>` : ''} — 내 생각 <span class="${cls(mine)}">${sgn(mine)}</span> · 상대 <span class="${cls(theirs)}">${sgn(theirs)}</span></li>`;
      }).join('') + '</ul><p class="small dim">이름에 손을 올리면 의견을 이루는 기억이 보입니다.</p>';
    }
    const dead = Object.keys(p.rel).filter(id => !G.pawn(+id));
    if (dead.length) h += `<p class="small dim">떠나간 이: ${dead.length}명</p>`;
    const tol = Object.entries(p.tol || {}).filter(([, v]) => v > 0.05).sort((a, b) => b[1] - a[1]);
    h += '<h4>여가 내성</h4>' + (tol.length ? `<p class="small">${tol.map(([k, v]) => `${G.JOYK[k] || k} <span class="${v > 0.5 ? 'bad' : v > 0.25 ? 'warn' : ''}">${Math.round(v * 100)}%</span>`).join(' · ')}</p><p class="small dim">같은 여가만 즐기면 내성이 쌓여 덜 즐겁습니다. 여러 종류의 여가 시설을 갖추세요.</p>` : '<p class="small dim">아직 질린 여가가 없습니다.</p>');
    const log = (S.social || []).filter(e => e.a === p.id || e.b === p.id).slice(-8).reverse();
    if (log.length) h += '<h4>최근 일</h4><ul class="lst">' + log.map(e => `<li>${esc(e.txt)} <span class="dim">${G.durText(S.tick - e.t)} 전</span></li>`).join('') + '</ul>';
    return h;
  },
});

/* 살펴보기: 방 */
UI.TILE_INFO.push(function (i) {
  const r = G.roomAt(i); if (!r) return '';
  const im = G.impress(r);
  return `<p class="small">⚜ ${G.ROLE[G.roomRole(r)]} · 인상 ${im} (${G.impName(im)}) · ${r.size}칸</p>`;
});

/* 경고 */
UI.ALERTS.push(function (out, S, cs) {
  for (const p of cs) {
    if (p.mental && G.MENTAL[p.mental.k].tier >= 3) out.unshift({ cls: 'bad', t: `${G.MENTAL[p.mental.k].icon} ${first(p.name)}: ${G.MENTAL[p.mental.k].name}`, pid: p.id });
    for (const c in p.addict || {}) if (p.addict[c].need < 0.3) out.push({ cls: 'warn', t: `${first(p.name)} 금단 증상(${G.CHEM[c].name})`, pid: p.id, tip: '중독된 약이 창고에 있으면 스스로 찾아 먹습니다.' });
  }
  const ins = cs.filter(p => p.inspire && (!p.inspire.until || p.inspire.until > S.tick));
  if (ins.length) out.push({ cls: 'info', t: `✧ 영감 ${ins.map(p => first(p.name)).join(', ')}`, pid: ins[0].id, tip: ins.map(p => `${first(p.name)}: ${G.INSP[p.inspire.k].name}`).join('\n') });
});
})();

/* ───────────── 관리: 일과표·허용 구역·약물 정책·비축소·작업 조건 ───────────── */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, esc = G.esc;
const first = n => String(n || '').split(' ')[0];
const SC = UI.SC = { a: 'sa', w: 'sw', j: 'sj', s: 'ss' };
UI.brush = UI.brush || 'w';
UI.WTABS.push({
  k: 'sched', name: '일과표',
  fn() {
    const cs = G.colonists(), h0 = G.hour();
    let h = `<h2>일과표</h2><p class="small dim">붓을 고르고 칸을 누르세요. 시각 머리를 누르면 모두에게 칠합니다. 잠 시간에는 잠자리에 들고, 여가 시간에는 일을 내려놓고 놀며, 일 시간에는 여가를 미룹니다.</p>
      <div class="row">${Object.entries(G.SLOT).map(([k, n]) => `<button class="btn sm ${UI.brush === k ? 'primary' : ''}" data-a="brush" data-v="${k}"><i class="sdot ${SC[k]}"></i>${n}</button>`).join('')}</div>
      <div class="wtab"><table class="sched"><tr><th></th>${Array.from({ length: 24 }, (_, k) => `<th><button class="hh ${k === h0 ? 'now' : ''}" data-a="sched-col" data-v="${k}">${k}</button></th>`).join('')}<th></th></tr>`;
    for (const p of cs) {
      const s = p.sched || G.defaultSched(p);
      h += `<tr><th class="pn">${esc(first(p.name))}</th>${s.map((v, k) => `<td><button class="sc ${SC[v]}" data-a="sched-cell" data-v="${p.id}:${k}" title="${k}시 ${G.SLOT[v]}"></button></td>`).join('')}<td><button class="btn sm" data-a="sched-def" data-v="${p.id}" title="기본값으로">↺</button></td></tr>`;
    }
    return h + '</table></div>';
  },
});
UI.WTABS.push({
  k: 'area', name: '허용 구역',
  fn() {
    const S = G.S, cs = G.colonists();
    const opt = p => `<select data-a="area-set" data-v="${p.id}"><option value="0" ${!p.area ? 'selected' : ''}>제한 없음</option><option value="-1" ${p.area === -1 ? 'selected' : ''}>집 구역</option>${S.areas.map(a => `<option value="${a.id}" ${p.area === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>`;
    let h = `<h2>허용 구역</h2><p class="small dim">정착민이 그 구역 안에서만 일하고 움직이게 합니다(징집하면 풀림). 구역은 아래 메뉴 '구역' → '허용 구역 칠하기'로 그립니다.</p>
      <div class="row">${S.areas.map(a => `<span class="chip"><i class="sdot" style="background:${a.col}"></i>${esc(a.name)} <button class="btn sm danger" data-a="area-del" data-v="${a.id}">✕</button></span>`).join('')}${S.areas.length < 8 ? '<button class="btn sm" data-a="area-add">＋ 새 구역</button>' : ''}</div>
      <div class="wtab"><table><tr><th></th><th>머무를 곳</th></tr>${cs.map(p => `<tr><th class="pn">${esc(first(p.name))}</th><td>${opt(p)}</td></tr>`).join('')}</table></div>`;
    return h;
  },
});
UI.WTABS.push({
  k: 'drug', name: '약물 정책',
  fn() {
    const S = G.S, cs = G.colonists();
    let h = `<h2>약물 정책</h2><p class="small dim">'여가'는 즐거움을 위해 스스로 찾아 먹는 것, '전투'는 몸에 하나 지니고 다니다 적이 있을 때 징집되면 마시는 것입니다. 중독된 사람은 정책과 상관없이 자기 약을 찾습니다.</p>
      <div class="wtab"><table><tr><th></th>${G.DRUG_KEYS.map(k => `<th>${esc(G.ITEM[k].name)}</th>`).join('')}</tr>`;
    for (const pol of S.dpols) h += `<tr><th class="pn">${esc(pol.name)}</th>${G.DRUG_KEYS.map(k => { const r = pol.r[k] || {}; return `<td><label class="chk"><input type="checkbox" data-a="dpol-r" data-v="${pol.id}:${k}:joy" ${r.joy ? 'checked' : ''}>여가</label>${G.DRUG[k].rage ? `<label class="chk"><input type="checkbox" data-a="dpol-r" data-v="${pol.id}:${k}:combat" ${r.combat ? 'checked' : ''}>전투</label>` : ''}</td>`; }).join('')}</tr>`;
    h += '</table></div><h4>사람별 정책</h4><div class="wtab"><table>' + cs.map(p => `<tr><th class="pn">${esc(first(p.name))}</th><td><select data-a="dpol-set" data-v="${p.id}">${S.dpols.map(pol => `<option value="${pol.id}" ${G.polOf(p) === pol ? 'selected' : ''}>${esc(pol.name)}</option>`).join('')}</select></td><td class="small dim">${Object.entries(p.inv || {}).filter(([, n]) => n > 0).map(([k, n]) => G.ITEM[k].name + ' ' + n).join(', ')}</td></tr>`).join('') + '</table></div>';
    return h;
  },
});
UI.NEEDS.push(p => { const inv = Object.entries(p.inv || {}).filter(([, n]) => n > 0); return inv.length ? `<p class="small">⊞ ${inv.map(([k, n]) => esc(G.ITEM[k].name) + ' ' + n).join(', ')}</p>` : ''; });
Object.assign(UI.ACT, {
  brush: v => { UI.brush = v; UI.refreshModal(); },
  'sched-cell': v => { const [id, h] = v.split(':').map(Number); const p = G.pawn(id); if (!p) return; if (!p.sched) p.sched = G.defaultSched(p); p.sched[h] = UI.brush; UI.refreshModal(); },
  'sched-col': v => { for (const p of G.colonists()) { if (!p.sched) p.sched = G.defaultSched(p); p.sched[+v] = UI.brush; } UI.refreshModal(); },
  'sched-def': v => { const p = G.pawn(+v); if (p) p.sched = G.defaultSched(p); UI.refreshModal(); },
  'area-add': () => { const a = G.addArea(); if (a) { UI.curArea = a.id; G.msg(`${a.name}을(를) 만들었습니다. 구역 메뉴에서 칠하세요.`, 'info'); } UI.refreshModal(); UI.refresh(true); },
  'area-del': v => { G.delArea(+v); if (UI.curArea === +v) UI.curArea = null; UI.refreshModal(); UI.refresh(true); },
  'area-set': (v, e, el) => { const p = G.pawn(+v); if (p) p.area = +el.value; },
  'dpol-set': (v, e, el) => { const p = G.pawn(+v); if (p) p.dpol = +el.value; },
  'dpol-r': (v, e, el) => { const [id, k, w] = v.split(':'); const pol = G.S.dpols.find(x => x.id === +id); if (!pol) return; const r = pol.r[k] || (pol.r[k] = {}); r[w] = el.checked ? 1 : 0; },
  zpri: v => { const [id, p] = v.split(':').map(Number); const z = G.S.zones.get(id); if (z) z.pri = p; UI.refresh(true); },
  zdeny: (v, e, el) => { const [id, k] = v.split(':'); const z = G.S.zones.get(+id); if (z) { z.deny = z.deny || {}; if (el.checked) delete z.deny[k]; else z.deny[k] = 1; } },
  'bill-sk': (v, e, el) => { const [bid, id] = v.split(':').map(Number); const b = G.S.blds.get(bid); const bill = b && b.bills.find(x => x.id === id); if (bill) bill.sk = +el.value || 0; },
  'bill-who': (v, e, el) => { const [bid, id] = v.split(':').map(Number); const b = G.S.blds.get(bid); const bill = b && b.bills.find(x => x.id === id); if (bill) bill.who = +el.value || null; },
});
/* 허용 구역 칠하기 도구 */
const curA = () => { const S = G.S; if (!S.areas.length) return null; if (!S.areas.some(a => a.id === UI.curArea)) UI.curArea = S.areas[0].id; return S.areas.find(a => a.id === UI.curArea); };
UI.TOOLS.areaPick = { group: 'zones', get label() { const a = curA(); return a ? `⚐ ${a.name} ▸` : '⚐ 허용 구역 만들기'; }, desc: '칠할 허용 구역을 고른다(누를 때마다 다음 구역, 없으면 새로 만든다)', toggle: () => false,
  click() { const S = G.S; if (!S.areas.length) { const a = G.addArea(); UI.curArea = a.id; } else { const k = S.areas.findIndex(a => a.id === UI.curArea); UI.curArea = S.areas[(k + 1) % S.areas.length].id; } UI.refresh(true); } };
UI.TOOLS.areaAdd = { group: 'zones', label: '✎ 허용 구역 칠하기', desc: '고른 허용 구역에 칸을 더한다', overlay: 'area', show: () => G.S.areas.length > 0,
  can: i => { const a = curA(); return !!a && !(G.S.areaMap[i] & (1 << (a.id - 1))); }, apply: i => { const a = curA(); G.S.areaMap[i] |= 1 << (a.id - 1); } };
UI.TOOLS.areaDel = { group: 'zones', label: '⌧ 허용 구역 지우기', desc: '고른 허용 구역에서 칸을 뺀다', overlay: 'area', show: () => G.S.areas.length > 0,
  can: i => { const a = curA(); return !!a && !!(G.S.areaMap[i] & (1 << (a.id - 1))); }, apply: i => { const a = curA(); G.S.areaMap[i] &= ~(1 << (a.id - 1)) & 255; } };
if (G.R && G.R.OVL) G.R.OVL.area = (S, i) => { const a = curA(); if (!a || !(S.areaMap[i] & (1 << (a.id - 1)))) return null; return a.col + '55'; };
/* 비축소: 우선순위·품목 */
UI.ZONE_X.push(function (z) {
  if (z.type !== 'stock') return '';
  let h = `<div class="row"><span class="small">우선순위</span>${G.STOCK_PRI.map((n, k) => `<button class="btn sm ${(z.pri || 0) === k ? 'primary' : ''}" data-a="zpri" data-v="${z.id}:${k}">${n}</button>`).join('')}</div>`;
  const byCat = {}; for (const k in G.ITEM) { const c = G.ITEM[k].cat; if (z.filter[c]) (byCat[c] || (byCat[c] = [])).push(k); }
  h += '<details class="small"><summary>품목별로 고르기</summary>' + Object.entries(byCat).map(([c, ks]) => `<div><b>${esc(G.CATS[c] || c)}</b> ${ks.map(k => `<label class="chk"><input type="checkbox" data-a="zdeny" data-v="${z.id}:${k}" ${z.deny && z.deny[k] ? '' : 'checked'}>${esc(G.ITEM[k].name)}</label>`).join('')}</div>`).join('') + '</details>';
  return h;
});
/* 작업 지시: 최소 기술·담당자 */
UI.BILL_X.push(function (b, bill, r) {
  const sk = r.skill ? `<select data-a="bill-sk" data-v="${b.id}:${bill.id}" title="최소 기술">${[0, 4, 6, 8, 10, 12, 15].map(v => `<option value="${v}" ${(bill.sk || 0) === v ? 'selected' : ''}>${v ? G.SK[r.skill].name + ' ' + v + '+' : '누구 솜씨든'}</option>`).join('')}</select>` : '';
  const who = `<select data-a="bill-who" data-v="${b.id}:${bill.id}" title="맡을 사람"><option value="">누구든</option>${G.colonists().map(p => `<option value="${p.id}" ${bill.who === p.id ? 'selected' : ''}>${esc(first(p.name))}</option>`).join('')}</select>`;
  return `<div class="bctl small">${sk}${who}</div>`;
});
})();
