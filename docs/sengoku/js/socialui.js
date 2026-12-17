'use strict';
/* 전국 가문기 — 교유 화면: 주군가·노래 벗·유곽, 이름난 가문 관계도, 인물의 타고난 바탕 */

const tierTxt = t => t > 0 ? '+' + t : String(t);
const relCls = v => v >= 40 ? 'good' : v <= -15 ? 'bad' : '';
const shortClan = C => C.royal ? '조정(공가)' : C.n.replace(/ 가문.*$/, '').replace(/\(.*\)/, '');

// 인물 탭에 덧붙이는 바탕·교유 요약
function personSocial(S, c) {
  if (!c.gn) return '';
  const fr = npcList(S).filter(n => relOf(c, n) >= 40);
  const lovers = Object.values(S.soc.gi || {}).flat().map(i => S.chars[i]).filter(g => g && g.af && g.af[c.id] >= 50);
  const ch = (c.cheops || []).map(i => S.chars[i]).filter(x => x && isAlive(x));
  let h = `<p class="small dim" title="숨은 유전 값이 단계(−3~+3)로 드러난다. 자식은 부모 평균을 닮되 무작위로 달라진다">타고난 바탕: ${GENE_K.map(k => `${GENE[k].n} <b class="${gTier(c, k) > 0 ? 'good' : gTier(c, k) < 0 ? 'bad' : ''}">${tierTxt(gTier(c, k))}</b>`).join(' · ')}</p>`;
  if (c.sex === 'm' && ageOf(S, c) >= 16) {
    h += `<p class="small">시재 <b>${Math.round(poemQ(S, c, true))}</b> <span class="dim">(노래 ${c.px || 0}수)</span>${fr.length ? ` · 벗 ${fr.map(n => esc(fullName(S, n))).join(', ')}` : ''}${lovers.length ? ` · 정인 ${lovers.map(g => esc(g.n)).join(', ')}` : ''}${ch.length ? ` · 소실 ${ch.map(x => esc(x.n)).join(', ')}` : ''}${c.fav ? ` · 총애 ${Math.round(c.fav)}` : ''}</p>`;
  }
  return h;
}

// 가문 탭: 본가 카드
function seatCard(S) {
  const fx = seatFx(S, S.fam.seat);
  const dest = [CAPITAL].concat([playerFacOk(S) ? facSeat(S, S.fam.fac) : null, '사카이', '나라', '야마구치', '하카타', '오다와라', '슨푸', '니가타']).map(n => typeof n === 'string' && !DG[n] ? ridByName(n) : n).filter((r, i, a) => r && DG[r] && r !== S.fam.seat && a.indexOf(r) === i);
  if (S.fam.bonSeat && S.fam.bonSeat !== S.fam.seat && !dest.includes(S.fam.bonSeat)) dest.unshift(S.fam.bonSeat);
  if (UI.region && DG[UI.region] && UI.region !== S.fam.seat && !dest.includes(UI.region)) dest.unshift(UI.region);
  return `<div class="card"><h3>본거지 <span class="dim small">${esc(regionName(S.fam.seat))}${S.fam.bonSeat && S.fam.bonSeat !== S.fam.seat ? ` · 옛 본거지 ${esc(regionName(S.fam.bonSeat))}` : ''}</span></h3>
    <p class="small dim">출신 지역은 바뀌지 않는다. 본거지를 옮기면 식구와 위패가 함께 옮긴다. 본거지와 먼 땅은 대관의 누수가 커진다. 15년에 한 번.</p>
    ${fx.length ? `<p class="small">${fx.map(([a, b]) => `<b>${esc(a)}</b> — ${esc(b)}`).join('<br>')}</p>` : '<p class="small dim">특별한 위치 효과 없음(주군의 성하 +5%p, 주군 영지 안 +2.5%p 천거)</p>'}
    <table class="tbl small"><tr><th>옮길 곳</th><th class="r">비용</th><th>효과</th><th></th></tr>${dest.map(r => { const b = seatMoveBlock(S, r); return `<tr><td>${esc(regionName(r))}${r === UI.region ? ' <span class="dim">(지도에서 고름)</span>' : ''}${r === S.fam.bonSeat ? ' <span class="dim">(옛 본거지)</span>' : ''}</td><td class="r">${fmtRice(S, seatMoveCost(S, r))}</td><td class="small dim">${esc(seatFx(S, r).map(x => x[0]).join(', ') || '-')}</td><td><button class="btn xs" data-a="moveSeat" data-v="${r}" ${b ? `disabled title="${esc(b)}"` : ''}>옮긴다</button></td></tr>`; }).join('')}</table>
    <p class="small dim">다른 지역은 지도에서 누른 뒤 영지 탭의 지역 카드에서 옮길 수 있다.</p></div>`;
}

/* ── 이름난 가문 관계도 ── 가운데가 우리 가문, 둘레가 이름난 가문. 선: 초록 우호·빨강 불화(굵을수록 강함), 금색 고리: 혼맥 */
function relDiagram(S) {
  const y = yearF(S), W = 360, Hh = 330, cx = 180, cy = 165, R = 118;
  const L = CLANS.slice().sort((a, b) => (b.royal ? 1 : 0) - (a.royal ? 1 : 0) || String(clanFacAt(a, y)).localeCompare(clanFacAt(b, y)) || S.clans[b.id].pw - S.clans[a.id].pw);
  let lines = '', nodes = '';
  L.forEach((C, i) => {
    const ang = -Math.PI / 2 + i / L.length * Math.PI * 2, x = cx + Math.cos(ang) * R, yy = cy + Math.sin(ang) * R;
    const rel = S.fam.rel[C.id] || 0, f = clanFacAt(C, y), col = FACTIONS[f] && y < 1905 ? FACTIONS[f].c : '#8a8a8a';
    if (Math.abs(rel) >= 8) lines += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${yy.toFixed(1)}" stroke="${rel > 0 ? 'var(--good)' : 'var(--bad)'}" stroke-width="${(0.6 + Math.abs(rel) / 22).toFixed(2)}" stroke-opacity="${clamp(0.35 + Math.abs(rel) / 80, 0.35, 1).toFixed(2)}" ${rel < 0 ? 'stroke-dasharray="4 3"' : ''}/>`;
    const r0 = 3 + S.clans[C.id].pw / 14, ties = S.fam.ties[C.id] || 0;
    nodes += `<g><title>${esc(C.n)} — 관계 ${Math.round(rel)}(${clanRelN(rel)}) · 세력 ${Math.round(S.clans[C.id].pw)}${ties ? ` · 혼맥 ${ties}` : ''}</title>${ties ? `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="${(r0 + 3).toFixed(1)}" fill="none" stroke="var(--gold)" stroke-width="1.4"/>` : ''}<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="${r0.toFixed(1)}" fill="${col}" stroke="var(--bg)" stroke-width="1"/>`;
    const lx = cx + Math.cos(ang) * (R + r0 + 9), ly = cy + Math.sin(ang) * (R + r0 + 9), anc = Math.abs(Math.cos(ang)) < 0.25 ? 'middle' : Math.cos(ang) > 0 ? 'start' : 'end';
    nodes += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="${anc}" font-size="9.5" fill="var(--text)">${esc(shortClan(C))}</text></g>`;
  });
  const fc = FACTIONS[S.fam.fac] && y < 1905 ? FACTIONS[S.fam.fac].c : 'var(--gold)';
  nodes += `<circle cx="${cx}" cy="${cy}" r="17" fill="var(--panel2)" stroke="${fc}" stroke-width="2"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--gold)">${esc(S.fam.s)}</text>`;
  return `<svg class="reldia" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="가문 관계도">${lines}${nodes}</svg>
    <div class="legend small"><span><i class="sw" style="background:var(--good)"></i>우호</span><span><i class="sw" style="background:var(--bad)"></i>불화(점선)</span><span><i class="sw" style="background:none;border:1.5px solid var(--gold);border-radius:50%"></i>혼맥</span><span class="dim">점 색: 당파 · 크기: 세력</span></div>`;
}
tabClans = function () {
  const S = Game.S, R = clanRank(S), y = yearF(S);
  let h = `<div class="card hl"><h3>가문 관계도</h3>${relDiagram(S)}
    <p class="small dim">관계(−100~100)는 같은 주군 밑·혼맥·벗이면 좋아지고 적대하는 다이묘 밑이면 나빠진다. 우호 가문(25 이상)은 혼담과 천거를 돕고, 원수(−35 이하) 가문은 참소·경계 다툼으로 괴롭힌다.</p></div>`;
  h += `<div class="card"><h3>가문별 관계</h3><table class="tbl"><tr><th>가문</th><th>주군</th><th class="r">세력</th><th class="r">관계</th><th class="r">혼맥</th><th>당주</th><th></th></tr>
    ${CLANS.slice().sort((a, b) => (S.fam.rel[b.id] || 0) - (S.fam.rel[a.id] || 0)).map(C => { const K = S.clans[C.id], rel = S.fam.rel[C.id] || 0, hd = S.chars[K.hd]; return `<tr><td>${esc(C.n)}</td><td class="small">${esc(facN(clanFacAt(C, y)) || '-')}</td><td class="r">${Math.round(K.pw)}</td><td class="r"><b class="${relCls(rel * 1.6)}">${Math.round(rel)}</b><br><span class="small dim">${clanRelN(rel)}</span></td><td class="r">${S.fam.ties[C.id] || ''}</td><td class="small">${hd ? `${esc(fullName(S, hd))} <span class="dim">${ageOf(S, hd)}세 ${rankName(hd.rank)}</span>` : '-'}</td><td><button class="btn xs ghost" data-a="cGift" data-v="${C.id}" title="예물(${clanGiftCost(S, C.id)}석, 반년에 한 번)">예물</button>${rel <= -15 ? `<button class="btn xs ghost" data-a="cMend" data-v="${C.id}" title="80석, 가주의 처세로 판단">화해</button>` : ''}</td></tr>`; }).join('')}</table></div>`;
  h += `<div class="card"><h3>가문 순위</h3><p class="small dim">실존 가문이지만 게임 속 세력과 행보는 근사·창작이다. 우리 가문의 점수는 명망 + 재산/800.</p>
    <table class="tbl"><tr><th>#</th><th>가문</th><th class="r">세력</th></tr>${R.list.map((x, i) => { const C = CLANS.find(c => c.id === x.id); return `<tr class="${x.id === 'p' ? 'mine' : ''}"><td>${i + 1}</td><td>${esc(x.n)}${C && C.note ? ` <span class="dim small">${esc(C.note)}</span>` : ''}</td><td class="r">${Math.round(x.v)}</td></tr>`; }).join('')}</table></div>`;
  return h;
};

/* ── 탭: 교유 ── */
function tabSocial() {
  const S = Game.S, y = yearF(S);
  if (!S.soc) socInit(S);
  const men = famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 16).sort((a, b) => a.b - b.b);
  let A = S.chars[UI.sa]; if (!A || !men.includes(A)) { A = men[0] || head(S); UI.sa = A ? A.id : null; }
  if (!A) return '<div class="card"><p class="small dim">교유할 성인 남자가 없다.</p></div>';
  let h = `<div class="card hl"><h3>교유하는 사람</h3><div class="seg">${men.map(c => `<button class="btn xs ${c.id === A.id ? 'on' : 'ghost'}" data-a="sa" data-v="${c.id}">${esc(fullName(S, c))} ${ageOf(S, c)}</button>`).join('')}</div>
    <p class="small">시재 <b>${Math.round(poemQ(S, A, true))}</b> <span class="dim">— 교양×0.6 + 처세×0.25 + 가인 3 / 명가인 6 + 운(0~8). 지은 노래가 쌓이면 가인(8수)·이름난 가인(25수·교양 14)이 된다. 지금 ${A.px || 0}수</span></p>
    <p class="small dim">${esc(A.tr.map(t => trName(A, t)).join(' · '))}</p></div>`;
  // 주군가
  if (monarchy(S)) {
    const R = rulerAt(y), oe = S.fam.oecheok && S.t - S.fam.oecheok < 12 * 40;
    const hb = (() => { if (A.ex && S.t < A.ex) return '추방 중'; if (!A.off && !A.rank && !A.gw.length) return '직책·위계·등용 이력이 있어야'; if (!coolOk(S, 'k' + A.id)) return '1년에 한 번'; return ''; })();
    h += `<div class="card"><h3>주군가 <span class="dim small">${esc(facN(S.fam.fac))} · 천하 ${esc(R.n)}(${esc(R.t)})</span></h3>
      <div class="facrow"><span>주군가 호감</span><span class="bar"><i style="width:${S.fam.roy}%;background:var(--violet)"></i></span><b>${Math.round(S.fam.roy)}</b></div>
      <p class="small dim">주군가 호감은 천거(최대 +12%p)와 주군가 혼담에 쓰인다. 정권이 바뀌면 많이 잊힌다.${oe ? ' <b class="gold">우리 집안은 주군의 인척이다</b> — 권세가 크지만 새 정권이 견제한다.' : ''}${famChars(S).some(c => c.buma) ? ' 집안에 주군의 사위가 있다.' : ''}</p>
      <div class="btns"><button class="btn sm" data-a="heonsi" ${hb ? `disabled title="${esc(hb)}"` : ''}>주군께 와카를 올린다 (${Math.round(heonsiP(S, A) * 100)}%)</button><button class="btn sm ghost" data-a="jinsang" ${coolOk(S, 'jin') ? '' : 'disabled'}>특산물 헌상(80석)</button></div>
      <p class="small dim">와카 헌상: 성공하면 그 사람의 총애(승진·천거·문책 방어)와 주군가 호감이 오르고, 직책이 없으면 특별히 등용될 수도 있다. 문화를 아끼는 정권(관령·통일)일수록 잘 통하고, 천하포무 시기에는 위험하다.${hb ? ` <span class="bad">${esc(hb)}</span>` : ''}</p></div>`;
  } else h += `<div class="card"><h3>주군가</h3><p class="small dim">${'섬길 주군이 없는 낭인 신세라 주군가와의 교유가 끊겼다.'}</p></div>`;
  // 노래 벗
  const ns = npcList(S);
  const sortK = UI.npcSort || 'rel';
  const L = ns.slice().sort((a, b) => sortK === 'rank' ? b.rank - a.rank : sortK === 'hak' ? statOf(S, b, 'hak') - statOf(S, a, 'hak') : relOf(A, b) - relOf(A, a) || b.rank - a.rank);
  h += `<div class="card"><h3>노래 벗 <span class="dim small">이름난 가문의 당주·자제 ${ns.length}명</span></h3>
    <p class="small dim">와카를 주고받으면(석 달에 한 번) 정이 쌓인다. 상대의 교양보다 노래가 크게 처지면 웃음거리가 된다. 성격이 같으면 더 잘 맞고, 반대면 어긋난다. 벗(40)·지기(75)가 중신(종3위 이상)이면 천거를 돕는다.</p>
    <div class="seg"><span class="small dim">정렬</span>${[['rel', '정'], ['rank', '위계'], ['hak', '교양']].map(([k, n]) => `<button class="btn xs ${sortK === k ? 'on' : 'ghost'}" data-a="npcSort" data-v="${k}">${n}</button>`).join('')}<button class="btn xs" data-a="sihoe" ${coolOk(S, 'sh' + A.id) ? '' : 'disabled'} title="40석, 반년에 한 번. 정이 깊은 다섯 사람을 부른다(렌가는 여럿이 구를 이어 짓는 노래)">렌가회를 연다(40석)</button></div>
    <table class="tbl"><tr><th>이름</th><th>가문</th><th class="r">위계</th><th class="r">교양</th><th class="r">궁합</th><th class="r">정</th><th></th></tr>
    ${L.slice(0, 24).map(n => { const v = relOf(A, n), C = clanOf(n), cp = compat(A, n), ok = coolOk(S, 'p' + A.id + n.id); return `<tr><td><span class="pt-name">${portraitFace(S, n)}<span>${esc(fullName(S, n))} <span class="dim small">${ageOf(S, n)}${n.np === 'h' ? ' 종손' : ''}</span><br><span class="small dim">${esc(n.tr.filter(t => PERSONALITY.includes(t) || t === 'siin').map(t => trName(n, t)).join('·'))}</span></span></span></td><td class="small">${esc(shortClan(C))}</td><td class="r small">${n.rank ? rankName(n.rank) : '-'}</td><td class="r">${statOf(S, n, 'hak')}</td><td class="r ${cp > 0 ? 'good' : cp < 0 ? 'bad' : ''}">${cp > 0 ? '+' : ''}${cp}</td><td class="r"><b class="${relCls(v)}">${Math.round(v)}</b><br><span class="small dim">${relN(v)}</span></td><td><button class="btn xs ${ok ? '' : 'ghost'}" data-a="poemN" data-v="${n.id}" ${ok ? '' : 'disabled title="석 달에 한 번"'}>시</button></td></tr>`; }).join('')}</table></div>`;
  // 유곽(gibang.js가 있으면 자세한 카드)
  if (typeof gibangCard === 'function') h += gibangCard(S, A);
  else {
  const towns = giTowns();
  let T = UI.gtown && towns.includes(UI.gtown) ? UI.gtown : (towns.includes(A.off && A.post) ? A.post : towns.slice().sort((p, q) => { const r0 = A.loc || S.fam.seat; const d = r => DG[r0] && DG[r] ? Math.hypot(DG[r0].lx - DG[r].lx, DG[r0].ly - DG[r].ly) : 0; return d(p) - d(q); })[0]);
  UI.gtown = T;
  const G = giRoster(S, T), gb = actorBlock(S, A, 1);
  h += `<div class="card"><h3>${gibangN(S)} <span class="dim small">${esc(regionName(T))}</span></h3>
    <div class="seg">${towns.map(r => `<button class="btn xs ${r === T ? 'on' : 'ghost'}" data-a="gtown" data-v="${r}">${esc(regionName(r))}</button>`).join('')}</div>
    <p class="small dim">노래와 춤을 즐기고(출입), 노래를 지어 주고, 선물을 보내 정(0~100)을 쌓는다. 노래는 유녀의 시재보다 나아야 마음을 얻는다. 정 50이면 정인(아이를 볼 수 있다), 60이면 몸값을 치러 측실로 들인다. 출입이 잦으면 난봉 소문이 난다.</p>
    ${gb ? `<p class="small bad">${esc(gb)}</p>` : ''}
    <table class="tbl"><tr><th>이름</th><th class="r">나이</th><th>용모</th><th class="r">시재</th><th class="r">춤</th><th class="r">정</th><th></th></tr>
    ${G.map(g => { const v = affOf(g, A), yt = gTier(g, 'yong'); return `<tr><td><span class="pt-name">${portraitFace(S, g)}<span>${esc(g.n)}<br><span class="small dim">${esc(g.tr.filter(t => PERSONALITY.includes(t)).map(t => TRAITS[t].n).join('·'))}</span></span></span></td><td class="r">${ageOf(S, g)}</td><td class="small">${yt ? esc(trName(g, GENE.yong.ids[yt])) : '보통'}</td><td class="r">${g.si}</td><td class="r">${g.ga}</td><td class="r"><b class="${v >= 50 ? 'violet' : ''}">${Math.round(v)}</b>${v >= 50 ? '<br><span class="small violet">정인</span>' : ''}</td><td class="nowrap"><button class="btn xs" data-a="gVisit" data-v="${g.id}" title="출입 ${giVisitCost(S, A, g)}석(거리 포함)" ${gb ? 'disabled' : ''}>출입 ${giVisitCost(S, A, g)}</button><button class="btn xs ghost" data-a="gPoem" data-v="${g.id}" ${gb ? 'disabled' : ''}>시</button><button class="btn xs ghost" data-a="gGift" data-v="${g.id}" title="${giGiftCost(g)}석" ${gb ? 'disabled' : ''}>선물</button>${v >= 60 ? `<button class="btn xs ghost" data-a="gTake" data-v="${g.id}" title="속량가 ${giTakeCost(g)}석">속량</button>` : ''}</td></tr>`; }).join('')}</table></div>`;
  }
  const cheops = famChars(S).filter(c => c.cheop), seo = famChars(S).filter(c => c.seoeol);
  if (cheops.length || seo.length) h += `<div class="card"><h3>측실·서자녀</h3>${cheops.length ? `<p class="small">측실: ${cheops.map(c => `${esc(c.n)}(${esc(fullName(S, S.chars[c.cheop]))})`).join(', ')}</p>` : ''}${seo.length ? `<p class="small">서자녀: ${seo.map(c => clink(S, c) + ` ${ageOf(S, c)}`).join(', ')}</p>` : ''}<p class="small dim">측실 소생은 적자가 있으면 대를 잇지 못하고 혼담에서 불리하다. 일본 무가에는 조선의 서얼 금고 같은 출사 제한은 없었다.</p></div>`;
  return h;
}
