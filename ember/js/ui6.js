/* 변경의 불씨 — 화면 확장(6판): 마법 — 마법 탭, 주문 겨냥 도구, 주문 효과 그림, 명상 일과, 마력 샘·명상 방석·주문서 그림 */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, R = G.R, esc = G.esc, barH = UI.barH;
const first = n => String(n || '').split(' ')[0];
const { circ, ell, rr } = R;

/* 일과 「명상」 색 */
if (UI.SC) UI.SC.m = 'smd';

/* ───────────── 주문 버튼 ───────────── */
function spellBtns(p, compact) {
  const m = p.mag; if (!m || !m.lv) return '';
  const ks = m.known.slice().sort((a, b) => G.SPELLS[a].lv - G.SPELLS[b].lv);
  if (!ks.length) return '<p class="small dim">아직 아는 주문이 없습니다.</p>';
  return `<div class="row spells">${ks.map(k => {
    const sp = G.SPELLS[k], why = G.castBlock(p, k), on = UI.tool && UI.tool.k === 'spell' && UI.tool.sp === k && UI.tool.pid === p.id;
    const tip = `${sp.name} (${sp.lv}서클)\n${sp.desc}\n집중 ${Math.round(sp.focus * 100)}% · 열기 ${sp.heat} · 사거리 ${sp.range}${why ? '\n— ' + why : ''}`;
    return `<button class="btn sm ${on ? 'primary' : ''} ${why ? 'dis' : ''}" data-a="cast" data-v="${p.id}:${k}" title="${esc(tip)}">${sp.icon}${compact ? '' : ' ' + esc(sp.name)}</button>`;
  }).join('')}</div>`;
}
function magBars(p, needRow) {
  const m = p.mag, mx = G.heatMax(p), o = G.magOver(p);
  return needRow('마력 집중', m.focus, m.focus < 0.15 ? 'bad' : 'mag') +
    `<div class="need" title="주문을 쓰면 열기가 오르고 천천히 식습니다. 한계를 넘으면 정신이 흐려지고, 크게 넘으면 머리에 화상이 남을 수 있습니다."><span>마력 열기</span>${barH(Math.min(1, m.heat / mx), o > 0 ? 'bad' : m.heat > mx * 0.7 ? 'warn' : '')}<b>${Math.round(m.heat)}/${Math.round(mx)}</b></div>`;
}
UI.NEEDS.push(function (p, needRow) {
  if (!G.isMage(p)) return '';
  return magBars(p, needRow) + spellBtns(p, true);
});

/* ───────────── 마법 탭 ───────────── */
UI.PTABS.push({
  k: 'magic', name: '마법', show: p => p.fac === 'col',
  fn(p) {
    const S = G.S, m = G.magOf(p), cap = G.magMaxLv(p);
    let h = UI.magHead ? UI.magHead(p) : '';
    if (!m.lv) {
      h += `<p class="small">${esc(first(p.name))}의 마력 회로는 아직 잠들어 있습니다.</p>`;
      if (!S.research.done.awaken) h += '<p class="small dim">「마력 각성」 연구를 마치고 마력 샘을 지으면, 그 곁에서 명상해 마나를 모으고 1서클을 깨울 수 있습니다.</p>';
      else h += `<div class="row"><label class="chk"><input type="checkbox" data-a="magtrain" data-v="${p.id}" ${m.train ? 'checked' : ''}>마법 수련(마나 수치를 쌓고 마력 샘에서 각성)</label></div>
        <p class="small dim">일과표에 「마법 수련」을 칠하면 그 시간에 명상합니다(명상 방석·마력 샘 곁에서 더 빠름). 마나 수치가 ${G.CIRCLE_MANA[1]}에 이르면 마력 샘 곁에서 각성에 도전합니다.</p>`;
      if (G.trait(p, 'mageborn')) h += '<p class="small good">마력 친화: 회로가 쉽게 깨어나고 열기가 덜 쌓입니다.</p>';
      return h;
    }
    h += magBars(p, UI.needRow || ((n, v, c) => `<div class="need"><span>${n}</span>${barH(v, c)}<b>${Math.round(v * 100)}%</b></div>`));
    if (m.lv < 9) {
      h += `<div class="row"><label class="chk"><input type="checkbox" data-a="magtrain" data-v="${p.id}" ${m.train ? 'checked' : ''}>마법 수련(서클 돌파 도전)</label></div>`;
      if (m.train && m.att) h += `${barH(m.att || 0, 'mag')}<p class="small dim">돌파 집중 ${Math.round((m.att || 0) * 100)}% · 공물: 마력 결정 ${m.lv * 5}개</p>`;
    }
    if (UI.magTreeBtn) h += UI.magTreeBtn(p);
    h += '<h4>주문</h4>' + spellBtns(p, false);
    h += '<ul class="lst small">' + Object.entries(G.SPELLS).map(([k, sp]) => {
      const kn = m.known.includes(k);
      return `<li class="${kn ? '' : 'dim'}">${sp.icon} <b>${esc(sp.name)}</b> <span class="dim">${sp.lv}서클</span> — ${kn ? esc(sp.desc) : sp.lv <= m.lv ? '주문서·마법 트리로 배울 수 있음' : '더 높은 서클이 필요함'}</li>`;
    }).join('') + '</ul>';
    h += '<p class="small dim">주문 단추를 누른 뒤 지도에서 대상을 고르세요(오른쪽 단추·Esc로 취소). 마력 집중은 명상으로 채웁니다 — 일과표에 「명상」을 칠하거나, 집중이 25% 밑이면 스스로 명상합니다. 명상 방석·마력 샘 곁에서 더 빠릅니다.</p>';
    return h;
  },
});

/* ───────────── 겨냥 도구 ───────────── */
UI.TOOLS.spell = {
  get hint() { const t = UI.tool, p = t && G.pawn(t.pid), sp = t && G.SPELLS[t.sp]; return p && sp ? `${first(p.name)}: ${sp.name} — ${{ pawn: '대상을 누르세요', foe: '적을 누르세요', ally: '아군을 누르세요', tile: '땅을 누르세요', corpse: '동료의 시신을 누르세요', self: '' }[sp.tgt]} (사거리 ${sp.range})` : ''; },
  can(i, t) { const p = G.pawn(t.pid); return !!(p && !G.spellTargetErr(p, t.sp, i)); },
  applyAll(tiles, t) {
    const p = G.pawn(t.pid); if (!p) { UI.tool = null; return 0; }
    const i = UI.hover >= 0 ? UI.hover : tiles[0];
    const why = G.castSpell(p, t.sp, i);
    if (why) { G.msg(`${G.SPELLS[t.sp].name}: ${why}`, 'warn'); return 0; }
    UI.tool = null; return 1;
  },
};

/* ───────────── 동작 ───────────── */
Object.assign(UI.ACT, {
  cast: v => {
    const [id, k] = v.split(':'); const p = G.pawn(+id), sp = G.SPELLS[k]; if (!p || !sp) return;
    if (UI.tool && UI.tool.k === 'spell' && UI.tool.pid === p.id && UI.tool.sp === k) { UI.tool = null; UI.refresh(true); return; }
    const why = G.castBlock(p, k); if (why) { G.msg(`${sp.name}: ${why}`, 'warn'); return; }
    if (sp.tgt === 'self') { const w2 = G.castSpell(p, k, G.ptile(p)); if (w2) G.msg(`${sp.name}: ${w2}`, 'warn'); UI.refresh(true); return; }
    UI.tool = { k: 'spell', pid: p.id, sp: k }; UI.refresh(true);
  },
  magtrain: (v, e, el) => { const p = G.pawn(+v); if (!p) return; G.magOf(p).train = !!el.checked; if (el.checked && !G.S.blds.size) return; if (el.checked && ![...G.S.blds.values()].some(b => !b.bp && G.BLD[b.t].well)) G.msg('명상으로 마나는 쌓이지만, 서클 돌파는 마력 샘(마법 건물) 곁에서만 됩니다.', 'info'); UI.refresh(true); },
});

/* 적 주술사 정보 */
const _extra = UI.extraPawn;
UI.extraPawn = function (p) {
  let h = _extra ? _extra(p) : '';
  if (p.mag && p.mag.lv && p.fac !== 'col') h += `<p class="small warn">주문을 씁니다: ${p.mag.known.map(k => G.SPELLS[k].icon + ' ' + esc(G.SPELLS[k].name)).join(', ')}</p>`;
  const S = G.S;
  if (p.stunT > S.tick) h += '<p class="small info">마비됨</p>';
  if (p.frenzyT > S.tick) h += '<p class="small bad">광란 — 가까운 누구든 공격합니다</p>';
  return h;
};

/* 경고 */
UI.ALERTS.push(function (out, S) {
  const ov = G.colonists().filter(p => G.magOver(p) > 0);
  if (ov.length) out.push({ cls: 'danger', t: `마력 과부하 ${ov.length}`, tip: ov.map(p => first(p.name)).join(', ') + ' — 열기가 식을 때까지 주문을 쉬세요', pid: ov[0].id });
  const casters = S.pawns.filter(p => p.fac === 'enemy' && !p.dead && !p.down && G.KINDS[p.kind].caster);
  if (casters.length) out.push({ cls: 'danger', t: `적 주술사 ${casters.length}`, tip: casters.map(p => G.KINDS[p.kind].name).join(', '), pid: casters[0].id });
});

/* ───────────── 그림: 효과 ───────────── */
R.OVER.push(function magicFx(x, S, scr, ts, x0, y0, x1, y1, lights, ui) {
  const now = S.tick;
  for (const p of S.pawns) {
    if (p.dead || p.x < x0 - 1 || p.x > x1 + 1 || p.y < y0 - 1 || p.y > y1 + 1) continue;
    const [sx, sy] = scr(p.x + 0.5, p.y + 0.5);
    if (p.ward > 0 && p.wardT > now) {
      x.strokeStyle = `rgba(150,215,255,${0.45 + 0.2 * Math.sin(now / 8)})`; x.lineWidth = Math.max(1, ts / 16);
      x.beginPath(); x.arc(sx, sy - ts * 0.1, ts * 0.55, 0, 7); x.stroke();
      x.fillStyle = 'rgba(150,215,255,0.10)'; x.fill();
    }
    if (p.stunT > now && ts >= 10) {
      x.fillStyle = '#e8ecff'; x.font = `${Math.round(ts * 0.3)}px EmberGlyph, sans-serif`; x.textAlign = 'center';
      for (let k = 0; k < 3; k++) { const a = now / 10 + k * 2.1; x.fillText('✦', sx + Math.cos(a) * ts * 0.3, sy - ts * 0.75 + Math.sin(a) * ts * 0.08); }
    }
    if (p.frenzyT > now) { x.fillStyle = `rgba(255,40,40,${0.18 + 0.1 * Math.sin(now / 5)})`; x.beginPath(); x.arc(sx, sy, ts * 0.5, 0, 7); x.fill(); }
    if (p.hasteT > now) { x.strokeStyle = 'rgba(190,240,255,0.55)'; x.lineWidth = Math.max(1, ts / 24); for (let k = 0; k < 3; k++) { const yy = sy - ts * 0.3 + k * ts * 0.22; x.beginPath(); x.moveTo(sx - ts * 0.55, yy); x.lineTo(sx - ts * 0.3, yy); x.stroke(); } }
    const m = p.mag;
    if (m && m.lv && m.heat > 0) { const o = G.magOver(p); if (o > 0 || (p.job && p.job.type === 'meditate')) { x.fillStyle = o > 0 ? `rgba(255,120,60,${0.25 + 0.15 * Math.sin(now / 4)})` : 'rgba(170,140,255,0.18)'; x.beginPath(); x.arc(sx, sy - ts * 0.55, ts * 0.18, 0, 7); x.fill(); } }
    if (m && p.job && p.job.type === 'meditate' && ts >= 10) {
      x.strokeStyle = `rgba(180,150,255,${0.35 + 0.2 * Math.sin(now / 15 + p.id)})`; x.lineWidth = Math.max(1, ts / 22);
      x.beginPath(); x.ellipse(sx, sy + ts * 0.3, ts * 0.45, ts * 0.15, 0, 0, 7); x.stroke();
      lights.push([p.x + 0.5, p.y + 0.5, 1.5]);
    }
  }
  // 겨냥 중: 사거리와 대상
  const t = ui.tool;
  if (t && t.k === 'spell') {
    const p = G.pawn(t.pid), sp = G.SPELLS[t.sp]; if (!p || !sp) return;
    const [sx, sy] = scr(p.x + 0.5, p.y + 0.5);
    x.strokeStyle = 'rgba(190,160,255,0.55)'; x.lineWidth = Math.max(1, ts / 20); x.setLineDash([ts / 5, ts / 7]);
    x.beginPath(); x.arc(sx, sy, sp.range * ts, 0, 7); x.stroke(); x.setLineDash([]);
    if (ui.hover >= 0 && sp.r) { const W = S.W, [hx, hy] = scr(ui.hover % W + 0.5, ((ui.hover / W) | 0) + 0.5); x.fillStyle = 'rgba(255,170,90,0.16)'; x.beginPath(); x.arc(hx, hy, sp.r * ts, 0, 7); x.fill(); }
  }
});

/* ───────────── 그림: 건물·물건 ───────────── */
R.BLD_ART.medmat = x => { ell(x, 32, 40, 22, 14, 'rgba(0,0,0,0.25)'); ell(x, 32, 36, 21, 13, '#5a3a7a'); ell(x, 32, 34, 18, 10, '#7a52a0'); x.strokeStyle = '#d8b860'; x.lineWidth = 2; x.beginPath(); x.ellipse(32, 34, 12, 6, 0, 0, 7); x.stroke(); circ(x, 32, 34, 3, '#d8b860'); };
R.BLD_ART.manawell = x => {
  ell(x, 32, 50, 28, 12, 'rgba(0,0,0,0.3)');
  x.fillStyle = '#7a7a84'; x.beginPath(); x.ellipse(32, 40, 26, 14, 0, 0, 7); x.fill();
  x.fillStyle = '#9a9aa4'; for (let a = 0; a < 10; a++) { const an = a / 10 * Math.PI * 2; rr(x, 32 + Math.cos(an) * 22 - 4, 40 + Math.sin(an) * 11 - 3, 8, 6, 2); x.fill(); }
  ell(x, 32, 38, 18, 9, '#2a6a9a'); ell(x, 32, 37, 14, 6, '#5ab8f0'); ell(x, 30, 36, 6, 2, '#c8f0ff');
  x.fillStyle = 'rgba(140,220,255,0.35)'; x.beginPath(); x.moveTo(24, 36); x.lineTo(32, 4); x.lineTo(40, 36); x.fill();
  circ(x, 32, 14, 3, '#e8fbff'); circ(x, 26, 22, 1.6, '#c8f0ff'); circ(x, 38, 18, 1.6, '#c8f0ff');
};
R.ITEM_ART.tome = x => { x.fillStyle = '#4a2a5a'; rr(x, 16, 16, 32, 36, 3); x.fill(); x.fillStyle = '#e8dcc0'; x.fillRect(46, 18, 3, 32); x.fillStyle = '#6a3a7a'; rr(x, 16, 14, 30, 36, 3); x.fill(); x.strokeStyle = '#d8b860'; x.lineWidth = 2; x.strokeRect(20, 18, 22, 28); x.fillStyle = '#8fe3ff'; x.beginPath(); x.moveTo(31, 24); x.lineTo(36, 32); x.lineTo(31, 40); x.lineTo(26, 32); x.fill(); };
})();
G.UI.HELP_X.push(`<h4>위협과 이야기꾼</h4><p>새 게임을 시작할 때 이야기꾼을 고릅니다 — 고르게 점점 거세지는 오르덴, 긴 평화 뒤 큰 위협의 미라벨, 무엇이든 언제든인 주사위 굴리는 자. 습격은 돌격 말고도 공성 진지(투석기 포격), 공병(벽을 부숨), 땅굴 기습, 비룡 기수로 옵니다. 거미 둥지와 저주 오벨리스크는 핵심을 부수면 무리가 흩어집니다.</p>
<h4>마법</h4><p>「마력 각성」 연구 → 마력 샘을 짓고, 인물 창 「마법」 탭에서 수련을 켜면 명상으로 마나 수치를 쌓고 마력 샘 곁에서 서클을 돌파합니다(1~9서클 — 마력 재능과 비전 기술이 한계를 정하고, 돌파마다 마력 결정 공물·성공 확률). 서클이 오를 때마다 주문을 하나 깨치고, 나머지는 주문서와 마법 트리로 배웁니다.<br>주문 단추를 누르고 지도에서 대상을 고르면 시전합니다. 마력 집중을 쓰고 열기가 오릅니다 — 열기가 한계를 넘으면 정신이 흐려지고, 크게 넘으면 머리에 화상이 남습니다. 집중은 명상(일과표 「명상」, 명상 방석·마력 샘)으로 채웁니다. 적 주술사·흑마법사는 먼저 쓰러뜨리세요.</p>`);
