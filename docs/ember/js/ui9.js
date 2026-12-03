/* 변경의 불씨 — 화면 확장(9판): 원정대 — 원정 창(원정대 목록·정착지 행동·원정 교역·새 원정대 꾸리기), 지구본 위 원정대·임무 지역 표시, 경고, 도움말 */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI, esc = G.esc, barH = UI.barH;
const first = n => String(n || '').split(' ')[0];
const relCls = r => r === 'hostile' ? 'bad' : r === 'ally' ? 'good' : '';
const CATS = ['gold', 'food', 'med', 'magic', 'mat', 'prod', 'weapon', 'apparel', 'misc', 'joy'];
const cf = () => UI.cf || (UI.cf = { pids: [], items: {}, dest: null });
const injPct = p => Math.round(p.inj.reduce((s, j) => s + (j.perm ? 0 : j.d), 0) / G.maxHP(p) * 100);

function stateText(car) {
  if (car.state === 'form') return '채비 중 — 마을 가장자리로 모이는 중';
  if (car.state === 'at') return `${esc(G.destName(car.dest))}에 머무는 중`;
  const t = car.dest.k === 'home' ? G.S.planet.site : car.dest.k === 'setl' ? car.dest.t : (G.siteOf(car.dest.sid) || { t: car.at }).t;
  return `${esc(G.destName(car.dest))}(으)로 가는 중 · 약 ${G.carEtaDays(car, t).toFixed(1)}일 남음`;
}
function destOptions(cur, from) {
  const S = G.S, d = t => G.carDist(from, t);
  const ss = S.setl.map(s => ({ s, f: G.fac(s.f), dd: d(s.t) })).sort((a, b) => a.dd - b.dd).slice(0, 14);
  const sites = S.sites.map(s => ({ s, dd: d(s.t) })).sort((a, b) => a.dd - b.dd);
  const key = cur ? (cur.k === 'setl' ? 'setl:' + cur.t : cur.k === 'site' ? 'site:' + cur.sid : 'home') : '';
  return `<option value="">(목적지)</option>` +
    sites.map(({ s, dd }) => { const T = G.SITE_T[s.k]; return `<option value="site:${s.id}" ${key === 'site:' + s.id ? 'selected' : ''}>${T.icon} ${esc(T.name)}${s.f ? ' (의뢰)' : ''} — ${dd.toFixed(0)}칸${T.foe ? ' · 위험 ' + s.pts : ''}</option>`; }).join('') +
    ss.map(({ s, f, dd }) => `<option value="setl:${s.t}" ${key === 'setl:' + s.t ? 'selected' : ''}>${f && G.facRel(f) === 'hostile' ? '⚔ ' : '♜ '}${esc(s.name)} (${f ? esc(f.name) + ', ' + G.REL[G.facRel(f)] : '?'}) — ${dd.toFixed(0)}칸</option>`).join('');
}
const parseDest = v => !v ? null : v === 'home' ? { k: 'home' } : v.startsWith('setl:') ? { k: 'setl', t: +v.slice(5) } : { k: 'site', sid: +v.slice(5) };

function carCard(car) {
  const S = G.S, hum = G.carHumans(car), pets = G.carPets(car), pw = car.pawns.reduce((s, p) => s + G.pawnPts(p), 0);
  const load = G.carLoad(car), cap = G.carCap(car), fd = G.carFoodDays(car);
  let h = `<div class="fac"><div><b>♞ ${esc(car.name)}</b> <span class="small dim">${stateText(car)}</span></div>`;
  h += `<p class="small">${hum.map(p => `${esc(first(p.name))}${injPct(p) > 5 ? ` <span class="${injPct(p) > 40 ? 'bad' : 'warn'}">(부상 ${injPct(p)}%)</span>` : ''}`).join(', ')}${pets.length ? ' · ' + pets.map(p => esc(p.pname || G.KINDS[p.kind].name)).join(', ') : ''} · 전력 <b>${Math.round(pw)}</b></p>`;
  h += `<div class="need"><span>짐</span>${barH(Math.min(1, load / Math.max(1, cap)), load > cap ? 'bad' : '')}<b>${Math.round(load)}/${cap}</b></div>`;
  h += `<div class="need"><span>식량</span>${barH(Math.min(1, fd / 8), fd < 1.5 ? 'bad' : 'good')}<b>${fd >= 99 ? '-' : fd.toFixed(1) + '일'}</b></div>`;
  if (car.hunger > 1) h += `<p class="small bad">굶주림 ${Math.round(car.hunger)}시간째</p>`;
  h += `<p class="small dim">${Object.entries(car.items).map(([k, n]) => `${esc(G.ITEM[k].name)} ${n}`).join(', ') || '짐 없음'}</p>`;
  if (car.state !== 'form') {
    const here = G.carHere(car);
    if (here) {
      const f = G.fac(here.f), rel = f ? G.facRel(f) : 'neutral', I = G.setlInfo(here);
      h += `<p class="small">♜ <b>${esc(here.name)}</b> — <span class="${relCls(rel)}">${f ? esc(f.name) + ' · ' + G.REL[rel] + ' ' + Math.round(f.gw) : ''}</span> · 수비 약 ${I.def}점</p><div class="row" style="flex-wrap:wrap;gap:6px">`;
      if (rel !== 'hostile' && f && G.FTYPES[f.type].trader) h += `<button class="btn sm primary" data-a="ctrade" data-v="${car.id}">⚖ 교역</button>`;
      if (f && !G.FTYPES[f.type].perm) h += `<button class="btn sm ${(car.items.gold || 0) >= 100 ? '' : 'dis'}" data-a="cgift" data-v="${car.id}">❖ 금화 100 선물</button>`;
      const hb = G.carHireBlock(car), ab = G.carAskBlock(car);
      if (rel !== 'hostile' && f && !G.FTYPES[f.type].perm) h += `<button class="btn sm ${hb ? 'dis' : ''}" data-a="chire" data-v="${car.id}" title="${esc(hb || '쓸 만한 용병 한 명을 고용한다')}">† 용병 고용 (${G.HIRE_COST})</button><button class="btn sm ${ab ? 'dis' : ''}" data-a="cask" data-v="${car.id}" title="${esc(ab || '근처의 골칫거리를 치워 달라는 의뢰를 받는다')}">✉ 의뢰 묻기</button>`;
      h += `<button class="btn sm danger" data-a="cattack" data-v="${car.id}" title="${rel === 'hostile' ? '정착지를 공격한다' : '기습하면 이 세력과 적이 된다'}">⚔ 공격${rel === 'hostile' ? '' : ' (적대하게 됨)'}</button></div>`;
    }
    h += `<div class="row" style="margin-top:4px"><select data-a="csend" data-v="${car.id}">${destOptions(car.dest, car.v || car.at)}<option value="home" ${car.dest.k === 'home' ? 'selected' : ''}>⌂ 마을로 돌아가기</option></select>${car.dest.k !== 'home' || car.state === 'at' ? `<button class="btn sm" data-a="chome" data-v="${car.id}">⌂ 돌아오기</button>` : ''}</div>`;
  }
  if (car.log.length) h += `<p class="small dim">${car.log.slice(-4).map(esc).join('<br>')}</p>`;
  return h + '</div>';
}

function tradeView(car) {
  const s = G.carHere(car); if (!s) { UI.ctrade = null; return ''; }
  const I = G.setlInfo(s), deal = UI.cdeal || (UI.cdeal = {}), net = G.carDealValue(car, deal);
  const keys = [...new Set([...Object.keys(car.items), ...Object.keys(I.stock)])].filter(k => k !== 'gold' && G.ITEM[k]).sort((a, b) => G.ITEM[a].cat.localeCompare(G.ITEM[b].cat) || G.ITEM[a].name.localeCompare(G.ITEM[b].name));
  let h = `<h2>⚖ 교역 — ${esc(s.name)}</h2><p class="small dim">${esc(car.name)} · 우리 금화 <b class="gold">${car.items.gold || 0}</b> · 정착지 금화 <b>${I.gold}</b> · 짐 ${Math.round(G.carLoad(car))}/${G.carCap(car)}</p><div class="trade"><table><tr><th>물건</th><th>우리</th><th>팔 값</th><th></th><th>살 값</th><th>정착지</th></tr>`;
  for (const k of keys) {
    const n = deal[k] || 0, m = car.items[k] || 0, t = I.stock[k] || 0; if (!m && !t) continue;
    h += `<tr><td><canvas class="ri" width="20" height="20" data-ic="${k}"></canvas> ${esc(G.ITEM[k].name)}</td><td>${m}</td><td class="dim">${Math.floor(G.carPrice(car, k, false) * 10) / 10}</td>
      <td class="tq"><button class="btn sm" data-a="ctq" data-v="${k}:-10">«</button><button class="btn sm" data-a="ctq" data-v="${k}:-1">‹</button><b class="${n > 0 ? 'good' : n < 0 ? 'warn' : 'dim'}">${n > 0 ? '+' + n : n}</b><button class="btn sm" data-a="ctq" data-v="${k}:1">›</button><button class="btn sm" data-a="ctq" data-v="${k}:10">»</button></td>
      <td class="dim">${Math.ceil(G.carPrice(car, k, true) * 10) / 10}</td><td>${t}</td></tr>`;
  }
  h += `</table></div><p>‹ 팔기 · 사기 › &nbsp; 정산: <b class="${net >= 0 ? 'good' : 'bad'}">${net >= 0 ? '+' : ''}${net} 금화</b></p><div class="row end"><button class="btn" data-a="ctq-back">← 원정 창</button><button class="btn" data-a="ctq-reset">초기화</button><button class="btn primary" data-a="ctq-ok">거래</button></div>`;
  return h;
}

function formView() {
  const S = G.S, F = cf(), stock = G.colonyStock();
  F.pids = F.pids.filter(id => { const p = G.pawn(id); return p && !p.down && !p.carF; });
  for (const k in F.items) if (!(stock[k] > 0)) delete F.items[k]; else F.items[k] = Math.min(F.items[k], stock[k]);
  const cs = G.colonists().filter(p => !p.carF), pets = S.pawns.filter(p => p.fac === 'pet' && !p.dead && !p.carF && (G.CARRY[p.kind] || G.KINDS[p.kind].carry || G.KINDS[p.kind].guard));
  const sel = F.pids.map(G.pawn).filter(Boolean), fake = { pawns: sel, items: F.items };
  const hum = sel.filter(p => p.fac === 'col').length, pw = sel.reduce((s, p) => s + G.pawnPts(p), 0), cap = G.carCap(fake), load = G.carLoad(fake), fd = hum ? G.carFood(fake) / (hum * 1.6) : 0;
  let h = '<h4>새 원정대 꾸리기</h4><p class="small dim">떠난 사람은 돌아올 때까지 마을 일을 하지 않습니다. 오가는 길의 식량을 넉넉히 챙기세요(한 사람이 하루 행군 식량 2개꼴).</p>';
  h += '<p class="small"><b>사람·동물</b></p><div class="row" style="flex-wrap:wrap;gap:4px">' + cs.map(p => `<button class="btn sm ${F.pids.includes(p.id) ? 'primary' : ''} ${p.down || p.mental ? 'dis' : ''}" data-a="cfm" data-v="${p.id}">${esc(first(p.name))}${injPct(p) > 5 ? ' ♦' : ''}</button>`).join('') +
    pets.map(p => `<button class="btn sm ${F.pids.includes(p.id) ? 'primary' : ''}" data-a="cfm" data-v="${p.id}">♉ ${esc(p.pname || G.KINDS[p.kind].name)}${G.CARRY[p.kind] ? ' (짐 ' + G.CARRY[p.kind] + ')' : ''}</button>`).join('') + '</div>';
  const keys = Object.keys(stock).filter(k => G.ITEM[k] && CATS.includes(G.ITEM[k].cat) && stock[k] > 0).sort((a, b) => CATS.indexOf(G.ITEM[a].cat) - CATS.indexOf(G.ITEM[b].cat) || G.ITEM[a].name.localeCompare(G.ITEM[b].name));
  h += '<p class="small"><b>짐</b></p><div class="trade" style="max-height:220px;overflow-y:auto"><table>' + keys.map(k => { const n = F.items[k] || 0; return `<tr><td><canvas class="ri" width="20" height="20" data-ic="${k}"></canvas> ${esc(G.ITEM[k].name)} <span class="dim">(${stock[k]})</span></td><td class="tq"><button class="btn sm" data-a="cfq" data-v="${k}:-10">«</button><button class="btn sm" data-a="cfq" data-v="${k}:-1">‹</button><b class="${n ? 'good' : 'dim'}">${n}</b><button class="btn sm" data-a="cfq" data-v="${k}:1">›</button><button class="btn sm" data-a="cfq" data-v="${k}:10">»</button><button class="btn sm" data-a="cfq" data-v="${k}:all">전부</button></td></tr>`; }).join('') + '</table></div>';
  const dest = F.dest, dt = dest ? (dest.k === 'setl' ? dest.t : (G.siteOf(dest.sid) || {}).t) : null;
  const eta = dt != null ? G.carDist(S.planet.site, dt) / (G.carSpeed(fake) * 0.82) * 1.5 : 0;
  h += `<p class="small"><b>목적지</b></p><div class="row"><select data-a="cfd">${destOptions(dest, S.planet.site)}</select></div>`;
  if (dest && dest.k === 'site') { const s = G.siteOf(dest.sid); if (s) { const T = G.SITE_T[s.k]; h += `<p class="small">${T.icon} ${esc(T.desc)}${T.foe ? ` <span class="${pw >= s.pts ? 'good' : 'bad'}">위험 ${s.pts}점 (우리 ${Math.round(pw)})</span>` : ''} · ${G.durText(s.until - S.tick)} 뒤 사라짐</p>`; } }
  if (dest && dest.k === 'setl') { const s = G.setlAt(dest.t), f = s && G.fac(s.f); if (s) h += `<p class="small">♜ ${esc(s.name)} — <span class="${relCls(f ? G.facRel(f) : '')}">${f ? esc(f.name) + ' (' + G.REL[G.facRel(f)] + ')' : ''}</span>${f && G.facRel(f) === 'hostile' ? ` · 수비 약 ${G.setlInfo(s).def}점` : ''}</p>`; }
  h += `<p class="small">사람 ${hum} · 전력 <b>${Math.round(pw)}</b> · 짐 <b class="${load > cap ? 'bad' : ''}">${Math.round(load)}/${cap}</b>${load > cap ? ' (짐이 무거워 느려짐)' : ''} · 식량 <b class="${fd < eta * 2 ? 'bad' : 'good'}">${fd.toFixed(1)}일분</b>${dest ? ` · 가는 데 약 <b>${eta.toFixed(1)}일</b>${fd < eta * 2 ? ' — 오갈 식량이 모자랍니다!' : ''}` : ''}</p>`;
  const why = G.carFormBlock(F.pids, F.items, dest);
  h += `<div class="row end"><button class="btn" data-a="cf-reset">초기화</button><button class="btn ${why ? 'dis' : 'primary'}" data-a="cf-go" title="${esc(why || '')}">♞ 출발</button></div>${why ? `<p class="small dim">${esc(why)}</p>` : ''}`;
  return h;
}

function caravanModal() {
  const S = G.S;
  if (!G.planetOn()) return '<h2>♞ 원정</h2><p class="dim">행성이 없는 판에서는 원정을 떠날 수 없습니다.</p>';
  if (UI.ctrade) { const car = S.cars.find(c => c.id === UI.ctrade); if (car) { const v = tradeView(car); if (v) return v; } UI.ctrade = null; }
  let h = '<h2>♞ 원정</h2><p class="small">원정대를 꾸려 행성 위의 다른 정착지와 교역하고, 의뢰를 받고, 임무 지역을 치고, 적의 거점을 무너뜨립니다. ♁ 세계 창의 지구본에서 원정대(♞)와 임무 지역의 위치를 볼 수 있습니다.</p>';
  if (S.cars.length) h += '<h4>떠나 있는 원정대</h4>' + S.cars.map(carCard).join('');
  if (S.sites.length) h += '<h4>알려진 임무 지역</h4><ul class="lst small">' + S.sites.map(s => { const T = G.SITE_T[s.k]; return `<li>${T.icon} <b>${esc(T.name)}</b>${s.f ? ` <span class="good">(${esc((G.fac(s.f) || {}).name || '')}의 의뢰${s.gold ? ', 보수 ' + s.gold : ''})</span>` : ''}${s.captive ? ` — ${esc(first(s.captive.name))}이(가) 붙잡혀 있음` : ''} · 걸어서 약 ${G.etaFromHome(s.t).toFixed(1)}일${T.foe ? ' · 위험 ' + s.pts : ''} · ${G.durText(Math.max(0, s.until - S.tick))} 남음</li>`; }).join('') + '</ul>';
  return h + formView();
}
UI.BAR_X.push({ k: 'caravan', icon: '♞', name: '원정', fn: caravanModal, wide: true, show: () => G.planetOn() });

const carOf = v => G.S.cars.find(c => c.id === +v);
const done = why => { if (why) G.msg(why, 'warn'); UI.refreshModal(); UI.refresh(true); };
Object.assign(UI.ACT, {
  cfm: v => { const F = cf(), id = +v; F.pids = F.pids.includes(id) ? F.pids.filter(x => x !== id) : F.pids.concat(id); UI.refreshModal(); },
  cfq: v => { const F = cf(), [k, d] = v.split(':'), have = G.colonyStock()[k] || 0; F.items[k] = d === 'all' ? ((F.items[k] || 0) >= have ? 0 : have) : G.clamp((F.items[k] || 0) + +d, 0, have); if (!F.items[k]) delete F.items[k]; UI.refreshModal(); },
  cfd: (v, e, el) => { cf().dest = parseDest(el.value); UI.refreshModal(); },
  'cf-reset': () => { UI.cf = null; UI.refreshModal(); },
  'cf-go': () => { const F = cf(), why = G.formCaravan(F.pids, F.items, F.dest); if (!why) UI.cf = null; done(why); },
  csend: (v, e, el) => { const car = carOf(v), d = parseDest(el.value); if (car && d) done(G.carSend(car, d)); },
  chome: v => { const car = carOf(v); if (car) done(G.carHome(car)); },
  ctrade: v => { UI.ctrade = +v; UI.cdeal = {}; UI.refreshModal(); },
  cgift: v => { const car = carOf(v); if (!car) return; const s = G.carHere(car), f = s && G.fac(s.f); if ((car.items.gold || 0) < 100) return done('금화가 모자랍니다'); done(G.carGift(car, 'gold', 100)); if (f) G.msg(`${f.name}에 금화 100을 선물했습니다.`, 'good'); },
  chire: v => { const car = carOf(v); if (car) done(G.carHire(car)); },
  cask: v => { const car = carOf(v); if (car) done(G.carAsk(car)); },
  cattack: v => { const car = carOf(v); if (car) done(G.carAttack(car)); },
  ctq: v => { const car = carOf(UI.ctrade); if (!car) return; const s = G.carHere(car); if (!s) return; const I = G.setlInfo(s), [k, d] = v.split(':'), deal = UI.cdeal; deal[k] = G.clamp((deal[k] || 0) + +d, -(car.items[k] || 0), I.stock[k] || 0); if (!deal[k]) delete deal[k]; UI.refreshModal(); },
  'ctq-reset': () => { UI.cdeal = {}; UI.refreshModal(); },
  'ctq-back': () => { UI.ctrade = null; UI.refreshModal(); },
  'ctq-ok': () => { const car = carOf(UI.ctrade); if (!car) return; const why = G.carTrade(car, UI.cdeal); if (!why) UI.cdeal = {}; done(why); },
});

/* 지구본: 임무 지역과 원정대 */
const _draw = G.globe.draw;
G.globe.draw = function (cv, pl, o) {
  _draw.call(this, cv, pl, o);
  const S = G.S; if (!S || !o || o.site == null || !S.planet) return;
  const P = this._p, x = cv.getContext('2d'), fs = Math.max(12, Math.min(cv.width, cv.height) / 40);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${fs}px EmberGlyph, sans-serif`;
  for (const s of S.sites || []) if (P.vis[s.t]) { x.fillStyle = 'rgba(0,0,0,0.55)'; x.beginPath(); x.arc(P.sx[s.t], P.sy[s.t], fs * 0.75, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillText(G.SITE_T[s.k].icon, P.sx[s.t], P.sy[s.t] + 1); }
  for (const c of S.cars || []) if (c.state !== 'form' && P.vis[c.at]) {
    const px = P.sx[c.at], py = P.sy[c.at];
    x.strokeStyle = '#ffd860'; x.lineWidth = 2; x.fillStyle = 'rgba(30,20,10,0.8)'; x.beginPath(); x.arc(px, py, fs * 0.8, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.fillText('♞', px, py + 1);
  }
};
UI.ALERTS.push(function (out, S) {
  if (!S.cars) return;
  const away = S.cars.reduce((s, c) => s + G.carHumans(c).length, 0);
  if (away) out.push({ cls: 'info', t: `원정 중 ${away}명`, tip: S.cars.map(c => `${c.name}: ${G.destName(c.dest)}`).join('\n') });
  const hungry = S.cars.filter(c => c.hunger > 1 || (c.state === 'go' && G.carFoodDays(c) < 1));
  if (hungry.length) out.push({ cls: 'danger', t: '원정대 식량 부족', tip: hungry.map(c => c.name).join(', ') });
  const waiting = S.cars.filter(c => c.state === 'at');
  if (waiting.length) out.push({ cls: 'warn', t: `원정대 대기 ${waiting.length}`, tip: '정착지에 도착했습니다 — ♞ 원정 창에서 할 일을 고르세요' });
});

G.UI.HELP_X.push(`<h4>원정</h4><p>♞ 원정 창에서 정착민·짐 동물·짐(식량·금화·교역품)을 골라 원정대를 꾸립니다. 원정대는 낮에만 행성 위를 걷고(지형·눈·짐 무게에 따라 속도가 다름) 하루에 한 사람이 행군 식량 2개꼴을 먹습니다. 우호 정착지에서는 교역·선물·용병 고용·의뢰 묻기를, 적대 정착지는 공격(능력치 기반 추상 전투)할 수 있습니다. 소문으로 알려지는 임무 지역(산적 야영지·유적·괴수의 굴·버려진 수레·붙잡힌 사람·옛 성소)은 기한 안에 가야 합니다. 싸움에서 지면 쓰러진 사람이 붙잡혀 갈 수 있고, 구출 임무가 생깁니다.</p>`);
})();
