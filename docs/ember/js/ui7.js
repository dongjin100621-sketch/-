/* 변경의 불씨 — 화면 확장(7판): 신앙 — 신앙 창(신·계율·사제·의식·기적), 인물 신앙심, 제단·성유물함 그림, 경고 */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, R = G.R, esc = G.esc, barH = UI.barH;
const first = n => String(n || '').split(' ')[0];
const { circ, ell, rr } = R;

function faithModal() {
  const S = G.S, F = G.faith(), g = G.god(), cs = G.colonists();
  let h = `<h2>${g.icon} 신앙 — ${esc(g.name)}</h2><p class="small">${esc(g.desc)} <span class="good">${esc(g.bonus)}</span></p>`;
  h += `<div class="need"><span>신앙의 힘</span>${barH(Math.min(1, F.pts / 300), 'mag')}<b>${Math.floor(F.pts)}</b></div><p class="small dim">기도·의식·믿음 깊은 정착민에게서 쌓입니다. 기적에 씁니다.</p>`;
  // 사제
  h += `<h4>사제</h4><div class="row"><select data-a="fpriest"><option value="">(없음)</option>${cs.map(p => `<option value="${p.id}" ${F.priest === p.id ? 'selected' : ''}>${esc(first(p.name))} — 사교 ${p.sk.social.lv}</option>`).join('')}</select><span class="small dim">사제는 의식을 이끌고, 곁에 있는 사람의 신앙심을 북돋습니다.</span></div>`;
  // 의식
  const alt = G.altarOf(), fb = G.ritualBlock('feast');
  h += `<h4>의식</h4>`;
  if (F.rit) h += `<p class="small good">${F.rit.k === 'feast' ? '축일' : '장례'} 진행 중 — 참석 ${F.rit.att.length}명, ${G.durText(F.rit.until - S.tick)} 남음</p>`;
  h += `<div class="row"><button class="btn ${fb ? 'dis' : 'primary'}" data-a="ffeast" title="${esc(fb || '사제가 제단 앞에서 축일을 이끕니다. 모두가 모여 기분과 신앙심이 오릅니다.')}">🕯 축일 열기</button><span class="small dim">${fb ? esc(fb) : '열 수 있음'} · ${alt ? '제단: ' + esc(G.BLD[alt.t].name) : '제단 없음(「전례서」 연구)'}</span></div>`;
  h += '<p class="small dim">장례는 동료를 계율대로 보내면 제안됩니다. 사제와 제단이 있으면 결혼식도 신의 축복을 받습니다.</p>';
  // 계율
  h += '<h4>계율</h4><table class="small trn">' + Object.entries(G.PRECEPTS).map(([k, P]) => `<tr><td>${P.name}</td><td><select data-a="fpre" data-v="${k}">${Object.entries(P.opts).map(([o, n]) => `<option value="${o}" ${F.pre[k] === o ? 'selected' : ''}>${n}</option>`).join('')}</select></td></tr>`).join('') + '</table>';
  h += '<p class="small dim">계율을 어기면 모두가 괴로워하고, 지키면 흐뭇해합니다. 신마다 기본 계율이 다릅니다.</p>';
  // 기적
  h += '<h4>기적</h4><div class="row" style="flex-wrap:wrap;gap:6px">' + g.miracles.map(k => { const M = G.MIRACLES[k], why = G.miracleBlock(k); return `<button class="btn ${why ? 'dis' : 'primary'}" data-a="fmir" data-v="${k}" title="${esc(M.desc + (why ? '\n— ' + why : ''))}">${M.icon} ${esc(M.name)} <small>${M.cost}</small></button>`; }).join('') + '</div>';
  h += `<p class="small dim">${g.miracles.map(k => `${G.MIRACLES[k].icon} ${esc(G.MIRACLES[k].desc)}`).join('<br>')}</p>`;
  // 신앙심
  h += '<h4>신앙심</h4>' + cs.map(p => `<div class="need"><span>${esc(first(p.name))}</span>${barH(G.devOf(p), p.dev >= 0.8 ? 'good' : p.dev < 0.15 ? 'bad' : 'mag')}<b>${Math.round(G.devOf(p) * 100)}</b></div>`).join('');
  h += '<p class="small dim">성소·제단에서 기도하면(여가) 깊어지고, 시간이 지나면 조금씩 옅어집니다. 80 이상이면 기분 +4, 15 밑이면 −4.</p>';
  return h;
}
UI.BAR_X.push({ k: 'faith', icon: '✝', name: '신앙', fn: faithModal });

Object.assign(UI.ACT, {
  fpriest: (v, e, el) => { G.faith().priest = +el.value || null; UI.refreshModal(); },
  fpre: (v, e, el) => { G.faith().pre[v] = el.value; G.msg(`계율을 바꿨습니다: ${G.PRECEPTS[v].name} — ${G.PRECEPTS[v].opts[el.value]}`, 'info'); UI.refreshModal(); },
  ffeast: () => { const why = G.startRitual('feast'); if (why) G.msg('축일을 열 수 없습니다: ' + why, 'warn'); UI.refreshModal(); },
  fmir: v => { const why = G.castMiracle(v); if (why) G.msg(`${G.MIRACLES[v].name}: ${why}`, 'warn'); UI.refreshModal(); UI.refresh(true); },
});

/* 인물 창: 신앙심 */
UI.NEEDS.push(function (p, needRow) {
  if (p.fac !== 'col' || !G.S.faith) return '';
  const F = G.faith();
  return needRow('신앙심', G.devOf(p), p.dev < 0.15 ? 'bad' : 'mag') + (F.priest === p.id ? `<p class="small good">${G.god().icon} ${esc(G.god().short)}의 사제</p>` : '');
});

/* 경고 */
UI.ALERTS.push(function (out, S) {
  if (!S.faith) return; const F = S.faith;
  if (F.rit) out.push({ cls: 'info', t: `${F.rit.k === 'feast' ? '축일' : '장례'} 진행 중`, tip: `참석 ${F.rit.att.length}명` });
  const weak = G.colonists().filter(p => p.dev != null && p.dev < 0.15);
  if (weak.length) out.push({ cls: 'warn', t: `믿음이 흔들림 ${weak.length}`, tip: weak.map(p => first(p.name)).join(', ') + ' — 기도하게 하거나 사제 곁에 두세요', pid: weak[0].id });
  const g = G.GODS[F.god]; if (g && g.miracles.some(k => !G.miracleBlock(k))) out.push({ cls: 'good', t: '기적을 청할 수 있음', tip: '신앙 창에서 기적을 고르세요' });
});

/* 의식 그림: 제단 둘레 촛불 */
R.OVER.push(function ritualFx(x, S, scr, ts, x0, y0, x1, y1, lights) {
  const F = S.faith; if (!F || !F.rit) return;
  const W = S.W, at = F.rit.at, cx = at % W + 0.5, cy = ((at / W) | 0) + 0.5;
  lights.push([cx, cy, 4]);
  const [sx, sy] = scr(cx, cy);
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2 + S.tick / 200, px = sx + Math.cos(a) * ts * 1.6, py = sy + Math.sin(a) * ts * 1.0;
    x.fillStyle = '#f0e0b0'; x.fillRect(px - ts * 0.04, py - ts * 0.12, ts * 0.08, ts * 0.16);
    x.fillStyle = `rgba(255,200,90,${0.7 + 0.3 * Math.sin(S.tick / 4 + k)})`; x.beginPath(); x.arc(px, py - ts * 0.16, ts * 0.06, 0, 7); x.fill();
  }
});

R.BLD_ART.altar = x => {
  ell(x, 32, 56, 26, 6, 'rgba(0,0,0,0.3)');
  x.fillStyle = '#8a8478'; x.fillRect(8, 30, 48, 24); x.fillStyle = '#a8a294'; x.fillRect(6, 24, 52, 9); x.fillStyle = '#c8c2b4'; x.fillRect(6, 24, 52, 3);
  x.fillStyle = '#7a1a2a'; x.fillRect(20, 26, 24, 26); x.fillStyle = '#d8b050'; x.fillRect(20, 46, 24, 3); x.fillRect(30, 30, 4, 12); x.fillRect(26, 34, 12, 3);
  for (const cx of [12, 52]) { x.fillStyle = '#f0e8d0'; x.fillRect(cx - 2, 12, 4, 12); circ(x, cx, 10, 3, '#ffc860'); }
};
R.BLD_ART.reliquary = x => {
  ell(x, 32, 56, 20, 5, 'rgba(0,0,0,0.3)');
  x.fillStyle = '#5a3a1a'; x.fillRect(16, 46, 32, 8);
  rr(x, 14, 22, 36, 26, 3); x.fillStyle = '#c8a040'; x.fill(); x.fillStyle = '#e8c860'; x.fillRect(14, 22, 36, 4);
  x.fillStyle = '#c8a040'; x.beginPath(); x.moveTo(12, 24); x.lineTo(32, 8); x.lineTo(52, 24); x.fill();
  circ(x, 32, 34, 5, '#c83a4a'); circ(x, 22, 38, 2.5, '#5ab8f0'); circ(x, 42, 38, 2.5, '#5ab8f0'); x.fillStyle = '#fff0b0'; x.fillRect(31, 2, 2, 8); x.fillRect(28, 4, 8, 2);
};

G.UI.HELP_X.push(`<h4>신앙</h4><p>새 게임에서 섬길 신을 고릅니다(아래 ✝ 신앙 창에서 계율·사제·기적 관리). 신마다 은총과 기적, 기본 계율이 다릅니다. 성소·제단에서 기도하면 신앙심과 「신앙의 힘」이 쌓이고, 그 힘으로 기적을 청합니다. 사제가 제단 앞에서 축일을 열면 모두의 기분이 크게 오르고, 동료를 계율대로 보내면 장례를 치를 수 있습니다.</p>`);
})();
