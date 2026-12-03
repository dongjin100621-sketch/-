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
  if (p.inspire && (!p.inspire.until || p.inspire.until > G.S.tick)) { const d = G.INSP[p.inspire.k]; h += `<p class="small good">✨ ${d.name} — ${d.desc}${p.inspire.until ? ` <span class="dim">(${G.durText(p.inspire.until - G.S.tick)})</span>` : ''}</p>`; }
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
  return `<p class="small">🏛 ${G.ROLE[G.roomRole(r)]} · 인상 ${im} (${G.impName(im)}) · ${r.size}칸</p>`;
});

/* 경고 */
UI.ALERTS.push(function (out, S, cs) {
  for (const p of cs) {
    if (p.mental && G.MENTAL[p.mental.k].tier >= 3) out.unshift({ cls: 'bad', t: `${G.MENTAL[p.mental.k].icon} ${first(p.name)}: ${G.MENTAL[p.mental.k].name}`, pid: p.id });
    for (const c in p.addict || {}) if (p.addict[c].need < 0.3) out.push({ cls: 'warn', t: `${first(p.name)} 금단 증상(${G.CHEM[c].name})`, pid: p.id, tip: '중독된 약이 창고에 있으면 스스로 찾아 먹습니다.' });
  }
  const ins = cs.filter(p => p.inspire && (!p.inspire.until || p.inspire.until > S.tick));
  if (ins.length) out.push({ cls: 'info', t: `✨ 영감 ${ins.map(p => first(p.name)).join(', ')}`, pid: ins[0].id, tip: ins.map(p => `${first(p.name)}: ${G.INSP[p.inspire.k].name}`).join('\n') });
});
})();
