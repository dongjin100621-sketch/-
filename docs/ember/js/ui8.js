/* 변경의 불씨 — 화면 확장(8판): 제국과 작위 — 제국 창(가문 서열·주군·천거·명예·작위 7단계·요구 조건·특권·공물·황실 의뢰), 인물 작위 표시, 왕좌·깃발 그림 */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, R = G.R, esc = G.esc, barH = UI.barH;
const first = n => String(n || '').split(' ')[0];
const { circ, ell, rr } = R;

function housesView() {
  const E = G.empire && G.empire(); if (!E || !E.houses.length) return '';
  const S = G.S, L = G.liege(), ord = { emperor: 0, duke: 1, marquis: 2, count: 3 };
  const hs = E.houses.slice().sort((a, b) => ord[a.rank] - ord[b.rank] || b.att - a.att);
  const top = Math.max(0, ...G.colonists().map(p => p.title || 0));
  let h = `<h4>제국의 가문</h4><p class="small">우리 마을의 주군: <b>${L ? esc(G.houseTitle(L)) : '없음'}</b>${top >= 4 ? ` · 우리 마을도 이제 <b>${G.TITLES[top].name}가</b>로 제국 귀족의 반열에 올랐습니다` : ''}</p>`;
  h += '<table class="small trn"><tr><th>작위</th><th>가문·영주</th><th>영지</th><th>태도</th><th>거리</th></tr>' + hs.map(o => {
    const s = S.setl.find(x => x.house === o.id), dd = s && G.planetOn() ? G.etaFromHome(s.t).toFixed(1) + '일' : '-';
    const cls = o.fallen ? 'dim' : o.att <= -25 ? 'bad' : o.att >= 40 ? 'good' : '';
    return `<tr class="${o.fallen ? 'dim' : ''}"><td>${o.rank === 'emperor' ? '<b class="gold">황제</b>' : G.RANKS[o.rank].name}</td><td>${esc(o.name)}<br><span class="dim">${esc(o.lord)}</span>${L === o ? ' <span class="info">주군</span>' : ''}</td><td>${o.fallen ? '몰락' : s ? esc(s.name) : '-'}</td><td class="${cls}">${o.fallen ? '-' : `${o.att} ${G.houseRel(o)}`}</td><td>${dd}</td></tr>`;
  }).join('') + '</table><p class="small dim">가문의 태도가 좋으면 그 영지에서 원정 교역 값이 좋아집니다. 봉신 분쟁에서 편을 들거나, 마상 시합·연회·징세에 응하면 태도가 바뀝니다.</p>';
  return h;
}
function realmModal() {
  const S = G.S, Rm = G.realm(), K = G.kingdom(), cs = G.colonists();
  if (!K) return '<h2>♛ 제국</h2><p class="dim">이 땅에는 섬길 제국이 없습니다.</p>';
  const rel = G.facRel(K), cand = G.candidate();
  let h = `<h2>♛ ${esc(K.name)}</h2><p class="small">호의 <b>${Math.round(K.gw)}</b> (${G.REL[rel]}) — 행성에서 가장 큰 나라. 제국에 공을 세운 사람은 명예를 얻고, 명예가 쌓이면 작위(종자·기사·남작·백작·후작·공작)를 받습니다.</p>`;
  if (rel === 'hostile') h += '<p class="small bad">제국이 우리를 적으로 여깁니다. 작위와 특권을 쓸 수 없습니다.</p>';
  h += housesView();
  h += `<h4>천거</h4><div class="row"><select data-a="rcand">${cs.map(p => `<option value="${p.id}" ${cand && cand.id === p.id ? 'selected' : ''}>${esc(first(p.name))} — ${G.titleOf(p).name}, 명예 ${p.honor || 0}</option>`).join('')}</select><span class="small dim">공물과 황실 의뢰의 명예는 천거된 사람에게 갑니다.</span></div>`;
  // 작위 표
  h += '<h4>작위</h4><table class="small trn">' + cs.map(p => {
    const t = p.title || 0, nx = G.TITLES[t + 1];
    return `<tr><td><b>${esc(first(p.name))}</b></td><td>${G.TITLES[t].name}</td><td style="width:120px">${nx ? barH(((p.honor || 0) - G.TITLES[t].honor) / (nx.honor - G.TITLES[t].honor), 'sk') : barH(1, 'good')}</td><td>${p.honor || 0}${nx ? ' / ' + nx.honor + ' → ' + nx.name : ''}</td></tr>`;
  }).join('') + '</table>';
  // 요구 조건
  const titled = cs.filter(p => p.title);
  if (titled.length) {
    h += '<h4>귀족의 요구</h4>';
    for (const p of titled) {
      const reqs = G.titleReqs(p);
      h += `<p class="small"><b>${esc(first(p.name))}</b> (${G.titleOf(p).name})</p><ul class="lst small">${reqs.map(r => `<li class="${r.ok ? 'good' : 'bad'}">${r.ok ? '✔' : '✘'} ${esc(r.name)} <span class="dim">— ${esc(r.cur)}</span></li>`).join('')}</ul>`;
    }
  }
  // 특권
  const P = [['aid', '⛨ 황실 기사단 소환', '판금 기사들이 하루 반 동안 마을을 지킨다 (기사 이상)'], ['caravan', '♞ 황실 상단 부르기', '상단이 곧 찾아온다 (남작 이상)'], ['charter', '✉ 칙허장 청원', '왕이 개척 칙허장을 내린다 — 대봉화탑을 지을 수 있다 (백작 이상)']];
  h += '<h4>특권</h4><div class="row" style="flex-wrap:wrap;gap:6px">' + P.map(([k, n, d]) => { const why = G.realmBlock(k); return `<button class="btn ${why ? 'dis' : 'primary'}" data-a="rpriv" data-v="${k}" title="${esc(d + (why ? '\n— ' + why : ''))}">${n}</button>`; }).join('') + '</div>';
  h += `<p class="small dim">${P.map(([k, n]) => `${n}: ${esc(G.realmBlock(k) || '쓸 수 있음')}`).join('<br>')}<br>남작부터는 계절마다 봉록(금화)이 나옵니다.</p>`;
  // 공물
  h += `<h4>공물</h4><div class="row"><button class="btn" data-a="rtrib" data-v="100">금화 100 바치기</button><button class="btn" data-a="rtrib" data-v="250">금화 250 바치기</button><span class="small dim">금화 25마다 명예 1 (${cand ? esc(first(cand.name)) : '-'}에게)</span></div>`;
  // 의뢰
  const q = Rm.quest;
  h += '<h4>황실 의뢰</h4>';
  if (!q) h += '<p class="small dim">진행 중인 의뢰가 없습니다. 황실 전령이 가끔 의뢰를 가져옵니다.</p>';
  else {
    const left = G.durText(Math.max(0, q.until - S.tick));
    if (q.k === 'deliver') { const have = G.colonyStock()[q.item] || 0; h += `<p class="small">${esc(G.ITEM[q.item].name)} ${q.n}개 바치기 (가진 것 ${have}) · ${left} 남음 · 명예 +${q.honor}</p><div class="row"><button class="btn ${have >= q.n ? 'primary' : 'dis'}" data-a="rdeliver">바친다</button></div>`; }
    else if (q.k === 'guest') h += `<p class="small">귀빈을 지켜 주기 · ${left} 남음 · 명예 +${q.honor}</p>`;
    else h += `<p class="small">괴수 「피송곳니」 처치 · ${left} 남음 · 명예 +${q.honor}</p>`;
  }
  h += '<p class="small dim">왕좌가 놓인 방이 왕좌의 방입니다. 작위를 받은 정착민은 여가 시간에 왕좌에서 정무를 봅니다.</p>';
  return h;
}
UI.BAR_X.push({ k: 'realm', icon: '♛', name: '제국', fn: realmModal, show: () => !!G.kingdom() });

Object.assign(UI.ACT, {
  rcand: (v, e, el) => { G.realm().cand = +el.value || null; UI.refreshModal(); },
  rpriv: v => { const why = G.usePrivilege(v); if (why) G.msg(why, 'warn'); UI.refreshModal(); UI.refresh(true); },
  rtrib: v => { const why = G.tribute(+v); if (why) G.msg(why, 'warn'); UI.refreshModal(); },
  rdeliver: () => { const why = G.deliverQuest(); if (why) G.msg(why, 'warn'); UI.refreshModal(); },
});

UI.NEEDS.push(function (p) {
  if (p.fac !== 'col' || !p.title) return '';
  const bad = G.titleReqs(p).filter(r => !r.ok);
  return `<p class="small"><span style="color:#e8c860">♛ ${G.titleOf(p).name}</span> · 명예 ${p.honor || 0}${bad.length ? ` · <span class="bad">요구 못 채움: ${bad.map(r => esc(r.name.split(' (')[0])).join(', ')}</span>` : ''}</p>`;
});
UI.ALERTS.push(function (out, S) {
  const R = S.realm; if (!R) return;
  const unhappy = G.colonists().filter(p => p.title && G.titleReqs(p).some(r => !r.ok));
  if (unhappy.length) out.push({ cls: 'warn', t: `귀족의 불만 ${unhappy.length}`, tip: unhappy.map(p => `${first(p.name)}: ${G.titleReqs(p).filter(r => !r.ok).map(r => r.name).join(', ')}`).join('\n'), pid: unhappy[0].id });
  if (R.quest) out.push({ cls: 'info', t: '황실 의뢰', tip: { deliver: '공물 바치기', guest: '귀빈 지키기', beast: '괴수 처치' }[R.quest.k] + ' — ♛ 제국 창' });
});

R.BLD_ART.throne = x => {
  ell(x, 32, 58, 20, 5, 'rgba(0,0,0,0.3)');
  rr(x, 16, 4, 32, 34, 6); x.fillStyle = '#c8a040'; x.fill(); rr(x, 20, 8, 24, 28, 4); x.fillStyle = '#8a1a2a'; x.fill();
  circ(x, 32, 6, 4, '#e8c860'); circ(x, 32, 6, 2, '#c83a4a');
  x.fillStyle = '#c8a040'; x.fillRect(12, 34, 40, 10); x.fillStyle = '#9a1a2a'; x.fillRect(16, 34, 32, 8);
  x.fillStyle = '#a07a2a'; x.fillRect(14, 44, 6, 14); x.fillRect(44, 44, 6, 14); x.fillStyle = '#c8a040'; x.fillRect(10, 30, 8, 4); x.fillRect(46, 30, 8, 4);
};
R.BLD_ART.banner = x => {
  ell(x, 32, 58, 10, 3, 'rgba(0,0,0,0.3)'); x.fillStyle = '#5a3d22'; x.fillRect(30, 4, 4, 54); circ(x, 32, 4, 3, '#e8c860');
  x.fillStyle = '#2a4a9a'; x.beginPath(); x.moveTo(34, 8); x.lineTo(54, 8); x.lineTo(54, 38); x.lineTo(44, 32); x.lineTo(34, 38); x.fill();
  x.fillStyle = '#e8c860'; x.beginPath(); x.moveTo(44, 14); x.lineTo(48, 22); x.lineTo(44, 28); x.lineTo(40, 22); x.fill();
};

G.UI.HELP_X.push(`<h4>제국과 작위</h4><p>♛ 제국 창에서 한 사람을 천거하고, 공물(금화)이나 황실 의뢰(공물·귀빈 지키기·괴수 처치)로 명예를 쌓으면 종자 → 기사 → 남작 → 백작 → 후작 → 공작의 작위를 받습니다. 기사는 황실 기사단을 부르고, 남작은 봉록과 황실 상단, 백작은 칙허장 청원(대봉화탑으로 가는 지름길)을 쓸 수 있습니다. 대신 귀족은 근사한 침실·왕좌의 방(「문장학」 연구 → 왕좌)·귀족 예복·좋은 음식을 바라고, 운반과 청소는 하지 않습니다.</p>`);
})();
