/* 화면 글자와 단추 */
import { THREE, clamp } from './util.js';
import { G } from './game.js';
import { CFG, RANK, STATS, SKILL, ARTS, TIPS } from './data.js';
import { rankOf, ultReady } from './arts.js';
import { play, Snd } from './sound.js';
import { ACT, bind, label, keyOf, fill, setKey, resetKeys } from './keys.js';
import { inkMap } from './map.js';
import { brushes, icon } from './brush.js';
const TABS = [['train', '수련', 'menu'], ['arts', '무공', 'arts'], ['map', '지도', 'map'], ['log', '여정'], ['keys', '조작', 'help'], ['set', '설정']];
const $ = (s) => document.querySelector(s), el = (c, h = '') => { const e = document.createElement('div'); e.className = c; e.innerHTML = h; return e; };
const _v = new THREE.Vector3();
export class UI {
  constructor() { brushes(); document.querySelectorAll('[data-i]').forEach((e) => { e.innerHTML = icon(e.dataset.i); }); this.guide(); this.bars = Array.from({ length: 6 }, () => { const e = el('fbar', '<i></i><u></u>'); $('#world').append(e); return e; }); this.warns = Array.from({ length: 4 }, () => { const e = el('warn'); $('#world').append(e); return e; }); this.keys(); this.lastQ = ''; this.nextT = 0; $('#talk').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) this.adv(); }); }
  guide() { document.body.classList.toggle('noguide', G.opt?.guide === false); }
  proj(p) { _v.copy(p).project(G.cam); return [(_v.x * .5 + .5) * innerWidth, (-_v.y * .5 + .5) * innerHeight, _v.z < 1 && _v.z > -1]; }
  toast(t) { const e = el('toast', t); $('#toasts').append(e); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => e.remove(), 2900); }
  brush(t, p, c = '#fff') { const [x, y, v] = this.proj(p); if (!v) return; const e = el('brush', t); e.style.cssText = `left:${x}px;top:${y - 60}px;color:${c}`; $('#world').append(e); setTimeout(() => e.remove(), 900); }
  ult(t, c) { const e = el('ultname', t); e.style.color = c; $('#banner').replaceChildren(e); setTimeout(() => e.remove(), 1500); }
  school() { this.nextT = 0; this.hud(); const e = $('#school'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  banner(a, b, big) { if (!a && $('#banner .chap')) return; const e = el('banner' + (big ? ' big' : ''), `<small>${a}</small><b>${b}</b>`); $('#banner').replaceChildren(e); setTimeout(() => e.remove(), big ? 3400 : 3900); }
  chapter(n, t, s) { const e = el('chap', `<small>제${n}장</small><b>${t}</b><p>${s}</p>`); $('#banner').replaceChildren(e); play('gong'); setTimeout(() => e.remove(), 5200); const H = $('#hint'); if (H.className) { H.className = ''; clearTimeout(this.ht); this.ht = setTimeout(() => this.showHint(), 5300); } }
  showHint() { const e = $('#hint'); e.className = 'on'; clearTimeout(this.ht); this.ht = setTimeout(() => { e.className = ''; }, 7500); }
  sub(w, t) { const e = el('subt', `<b>${w}</b> ${t}`); $('#banner').replaceChildren(e); setTimeout(() => e.remove(), 4200); }
  hint(t, id) { const f = G.S.hints = G.S.hints || {}; if (f[id]) return; f[id] = 1; $('#hint').textContent = t; clearTimeout(this.ht); if ($('#banner .chap')) this.ht = setTimeout(() => this.showHint(), 5300); else this.showHint(); }
  tip(k) { this.hint(fill(TIPS[G.touch ? 'touch' : 'key'][k]), k); }
  keys() { document.querySelectorAll('[data-key]').forEach((k) => { k.textContent = keyOf(k.dataset.key); }); }
  level(l) { this.banner('경지가 올랐다', RANK[l]); this.hint(`수련 점수를 얻었다. ${G.touch ? '차림표' : keyOf('menu')}에서 수련하자`, 'lvl'); }
  /* 대화 */
  say(who, text) {
    return new Promise((r) => { const T = $('#talk'); T.className = 'on'; $('#who').textContent = who; const me = who === '나'; T.classList.toggle('me', me); $('#opts').replaceChildren(); const b = $('#line'); b.textContent = ''; let i = 0; clearInterval(this.tt); this.full = () => { clearInterval(this.tt); b.textContent = text; this.typing = false; T.classList.add('rdy'); }; this.typing = true; this.res = r; this.tt = setInterval(() => { b.textContent = text.slice(0, ++i); if (i % 4 === 0) play('page'); if (i >= text.length) this.full(); }, G.fast ? 1 : 26); });
  }
  adv() { if (!this.res) return; if (this.typing) return this.full(); const r = this.res; this.res = null; r(); }
  ask(o) { return new Promise((r) => { const B = $('#opts'); $('#talk').classList.remove('rdy'); B.replaceChildren(...o.map((t, i) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${i + 1}</kbd><span>${t}</span>`; b.onclick = () => { this.opt = null; play('ui'); B.replaceChildren(); r(i); }; return b; })); if (!G.touch) B.firstChild.focus(); this.opt = B; this.res = null; }); }
  pickOpt(i) { this.opt?.children[i]?.click(); }
  closeTalk() { $('#talk').className = ''; clearInterval(this.tt); this.res = this.opt = null; }
  /* 상태 */
  hud() { const S = G.S; $('#rank').textContent = RANK[S.lvl]; $('#pot b').textContent = $('#potN').textContent = S.pot; $('#ptsDot').hidden = !S.pts; const T = ARTS[S.school], up = ultReady(), P = G.player;
    for (const k in SKILL) { const A = ARTS[SKILL[k].art], n = S.sk[k] ? SKILL[k].name : A.short; for (const q of [$(`#sk-${k}`), $(`#t-${k}`)]) { q.querySelector('span').textContent = n; q.style.setProperty('--c', A.col2); q.classList.toggle('now', SKILL[k].art === S.school); q.classList.toggle('low', !!S.sk[k] && P.mp < SKILL[k].mp * (P.linkT > 0 && P.last !== k ? .5 : 1)); } }
    $('#school b').textContent = T.name; $('#school small').textContent = rankOf(S.school) + '성'; $('#school').style.setProperty('--c', T.col2); $('#sk-ult').hidden = !up; $('#t-ult').hidden = !up; $('#sk-ult span').textContent = $('#t-ult span').textContent = T.ult[0]; }
  update(dt, near) {
    const P = G.player, S = G.S; $('#hp i').style.width = P.hp / P.hpM * 100 + '%'; this.hpL = Math.max(P.hp, (this.hpL ?? P.hp) - dt * 28); $('#hp u').style.width = this.hpL / P.hpM * 100 + '%'; $('#mp i').style.width = P.mp / P.mpM * 100 + '%'; const po = $('#post'); po.style.opacity = P.post > 2 ? 1 : 0; po.firstChild.style.width = P.post + '%';
    $('#hp').style.setProperty('--n', 250 + S.st.body * 14); $('#mp').style.setProperty('--n', 190 + S.st.qi * 14);
    if ((this.nextT -= dt) < 0) { this.nextT = .25; this.hud(); const q = G.quest(), h = q.map((x, i) => `<p class="${i ? 'side' : ''}">${x[0]}</p>`).join(''); if (h !== this.lastQ) { $('#quest').innerHTML = h; this.lastQ = h; } this.tgt = q[0][1]; }
    if (this.fl !== P.flow) { this.fl = P.flow; [...$('#flow').children].forEach((e, i) => e.classList.toggle('on', i < P.flow)); $('#school').classList.toggle('full', P.flow >= CFG.flow); this.hud(); }
    const ch = $('#chain'); if (this.ch !== P.hits) { this.ch = P.hits; ch.hidden = P.hits < 3; ch.firstChild.textContent = P.hits; }
    /* 목표 방향 */
    const m = $('#mark'); if (this.tgt && G.mode === 'play' && !G.boss) { const t = this.tgt, d = Math.hypot(t.x - P.pos.x, t.z - P.pos.z); _v.set(t.x, t.y + 2.6, t.z).project(G.cam); let x = _v.x, y = _v.y; const back = _v.z > 1; if (back) { x = -x; y = -1; } const k = Math.max(Math.abs(x) / .84, Math.abs(y) / .62); if (k > 1 || back) { x /= k || 1; y /= k || 1; } m.style.transform = `translate(${(x * .5 + .5) * innerWidth}px,${(-y * .5 + .5) * innerHeight}px)`; m.hidden = d < 5; m.lastChild.textContent = Math.round(d) + '보'; } else m.hidden = true;
    const n = $('#near'); if (near && G.mode === 'play') { n.hidden = false; $('#near b').textContent = near.name ? `${near.name} · ${near.label}` : near.label; } else n.hidden = true;
    let i = 0; for (const e of G.enemies) { if (i >= 6) break; if (e.dead || e.pass || e.boss || e.state === 'idle' || !e.a.root.visible || Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) > 22) continue; _v.set(e.pos.x, e.pos.y + 2.05 * e.a.look.scale, e.pos.z); const [x, y, v] = this.proj(_v.clone()); if (!v) continue; const b = this.bars[i++]; b.style.display = ''; b.style.transform = `translate(${x}px,${y}px)`; b.classList.toggle('lock', P.lock === e); b.children[0].style.width = Math.max(0, e.hp / e.hpM * 100) + '%'; b.children[1].style.width = (e.state === 'broken' ? 100 : e.post / e.postM * 100) + '%'; b.classList.toggle('brk', e.state === 'broken'); }
    for (; i < 6; i++) this.bars[i].style.display = 'none';
    /* 화면 밖에서 들어오는 공격 */
    let w = 0; if (G.mode === 'play') for (const e of G.enemies) { if (w >= 4) break; const A = e.atk; if (e.state !== 'attack' || !A || A.hit || e.dead) continue; _v.copy(e.pos); _v.y += 1.2; _v.applyMatrix4(G.cam.matrixWorldInverse); const cx = _v.x, cy = _v.z; _v.applyMatrix4(G.cam.projectionMatrix); if (cy < 0 && Math.abs(_v.x) < .96) continue; const n = this.warns[w++], s = cx < 0 ? -1 : 1, back = cy > 0 && Math.abs(cx) < cy; n.style.display = 'block'; n.classList.toggle('red', !!A.a.red); n.style.transform = `translate(${back ? innerWidth * (.5 + s * .16) : s < 0 ? 34 : innerWidth - 34}px,${back ? innerHeight * .7 : innerHeight * .5}px) rotate(${back ? 180 : s * 90}deg)`; }
    for (; w < 4; w++) this.warns[w].style.display = 'none';
    const B = $('#boss'); if (G.boss && G.mode !== 'dialog') { const e = G.boss; B.hidden = false; $('#boss b').textContent = e.T.name; $('#boss small').textContent = e.T.title; $('#bhp').style.width = e.hp / e.hpM * 100 + '%'; $('#bpo').style.width = (e.state === 'broken' ? 100 : e.post / e.postM * 100) + '%'; B.classList.toggle('brk', e.state === 'broken'); } else B.hidden = true;
  }
  /* 차림표 */
  menu(tab = this.tab || 'train') {
    const M = $('#menu'), top = tab === this.tab ? M.querySelector('.page')?.scrollTop || 0 : 0, f = document.activeElement, keep = tab === this.tab && M.contains(f) && ['a', 's', 'o', 't', 'k', 'w', 'c'].map((k) => f.dataset[k] && `[data-${k}="${f.dataset[k]}"]${f.dataset.v ? `[data-v="${f.dataset.v}"]` : ''}`).find(Boolean); this.tab = tab; this.wait = null;
    const tabs = TABS.map(([k, n, key]) => `<button data-t="${k}" class="${k === tab ? 'now' : ''}"><b>${n}</b>${k === 'train' && G.S.pts ? '<u></u>' : ''}${key ? `<kbd>${keyOf(key)}</kbd>` : ''}</button>`).join(''), page = { train: 'train', arts: 'artSheet', map: 'mapSheet', log: 'log', keys: 'keySheet', set: 'setSheet' }[tab];
    M.innerHTML = `<div class="sheet"><nav><h2>묵검행</h2>${tabs}<button data-a="close"><b>닫기</b><kbd>Esc</kbd></button></nav><div class="page p-${tab}">${this[page]()}</div></div>`; M.className = 'on'; M.querySelector('.page').scrollTop = top; if (tab === 'map') inkMap($('#map'), this.tgt);
    if (!G.touch) ((keep && M.querySelector(keep)) || M.querySelector('.now')).focus({ preventScroll: true });
    M.onclick = (e) => { const b = e.target.closest('button'); if (!b) { if (e.target === M) G.toggleMenu(); return; } const D = b.dataset, S = G.S; play('ui');
      if (D.t) this.menu(D.t); else if (D.s) { S.pts--; S.st[D.s]++; if (D.s === 'body') G.player.hp += 18; play('learn'); G.save(); this.menu(); } else if (D.w) { if (G.player.combat > 0) this.toast('싸우는 중에는 갈래를 바꿀 수 없다'); else { const [k, i] = D.w.split('-'); S.way[k] = +i; G.save(); this.menu(); } } else if (D.o) { G.setOpt(D.o, D.v); this.guide(); this.menu(); } else if (D.c) { this.sel = D.c; this.menu(); }
      else if (D.k) { this.menu(); this.wait = D.k; const q = M.querySelector(`[data-k="${D.k}"]`); q.textContent = '키를 눌러'; q.classList.add('now'); } else if (D.a === 'keys') { resetKeys(); this.keys(); this.menu(); } else if (D.a === 'close') G.toggleMenu(); else if (D.a === 'title') location.reload(); };
  }
  /* 바꿀 키를 기다리는 중이면 그 키를 받는다 */
  capture(code) { if (!this.wait) return false; const a = this.wait; if (code !== 'Escape' && !setKey(a, code)) this.toast('그 키는 쓸 수 없다'); this.wait = null; this.keys(); this.menu(); return true; }
  keySheet() {
    const row = (a) => `<div class="key"><span>${ACT[a][0]}</span><i>${bind[a].slice(1).map((c) => `<kbd>${label(c)}</kbd>`).join('')}</i><button data-k="${a}">${keyOf(a)}</button></div>`, sec = (t, ...A) => `<h3>${t}</h3>${A.map(row).join('')}`;
    return `<p class="lead">${G.touch ? '키보드를 연결하면 이 키로 할 수 있어. ' : ''}키를 누르고 새 키를 누르면 바뀌어. 이미 쓰는 키면 서로 맞바꿔.</p><div class="keys"><section>${sec('움직임', 'up', 'down', 'left', 'right', 'jump', 'dodge', 'run')}<h3>마우스</h3><p>왼쪽 버튼 공격, 오른쪽 버튼 막기, 가운데 버튼 겨누기, 휠 거리 조절</p></section><section>${sec('싸움', 'light', 'heavy', 'block', 'lock', 'potion')}${sec('무공', 'wave', 'whirl', 'flash', 'ult', 'school')}</section><section>${sec('시점', 'camL', 'camR', 'camU', 'camD', 'camB')}${sec('화면', 'act', 'arts', 'map', 'menu', 'help')}</section></div><button class="btn" data-a="keys">처음 키로 되돌리기</button>`;
  }
  /* 무공: 위에서 심법을 고르면 아래에 그 심법의 다섯 성취가 펼쳐진다 */
  artSheet() {
    const S = G.S, k = ARTS[this.sel] ? this.sel : S.school, where = { whirl: '호수 가운데 섬의 비석', flash: '물가의 거지 영감' }, bar = (q) => { const r = rankOf(q), lo = CFG.art[r - 1], hi = CFG.art[r]; return hi ? (S.art[q] - lo) / (hi - lo) * 100 : 100; };
    const A = ARTS[k], r = rankOf(k), K = SKILL[A.skill], has = S.sk[A.skill], step = (n, on, t, d, x = '') => `<li class="${on ? 'on' : ''}"><em>${n}성</em><div><b>${t}</b><p>${d}</p>${x}</div></li>`;
    return `<div class="trio">${Object.entries(ARTS).map(([q, B]) => `<button data-c="${q}" style="--c:${B.col}" class="${q === k ? 'now' : ''}"><i>${icon(B.skill)}</i><b>${B.name}</b><small>${rankOf(q)}성${S.school === q ? ', 지금 쓰는 중' : ''}</small><span class="xp"><i style="width:${bar(q)}%"></i></span></button>`).join('')}</div>
      <div class="art" style="--c:${A.col}"><section><p class="lead">${A.desc}</p><dl><dt>기세가 오르는 때</dt><dd>${A.way}. 파훼하거나 강공으로 막기를 깨면 어느 심법이든 오른다.</dd><dt>기세 셋</dt><dd>절초를 쓸 수 있다. 하나마다 피해가 6% 늘고, 크게 맞으면 하나 잃는다.</dd><dt>연환</dt><dd>서로 다른 무공을 잇달아 쓰면 내력이 절반만 들고 25% 더 세진다.</dd></dl></section>
      <ol>${step(1, has, has ? `${K.name} <small>내력 ${K.mp}</small>` : '아직 배우지 못한 초식', has ? K.desc : `${where[A.skill]}에서 배울 수 있을지도 모른다.`)}
        ${step(2, r >= 2, '갈래', r >= 2 ? '하나를 고른다. 싸우지 않을 때 언제든 바꿀 수 있다.' : '두 갈래 가운데 하나를 고른다.', `<div class="ways">${A.forks.map(([n, d], i) => `<button data-w="${k}-${i}" class="${r >= 2 && S.way[k] === i ? 'now' : ''}" ${r >= 2 ? '' : 'disabled'}><b>${n}</b><small>${d}</small></button>`).join('')}</div>`)}
        ${step(3, r >= 3, `절초 ${A.ult[0]}`, A.ult[1])}${step(4, r >= 4, '심화', A.deep)}${step(5, r >= 5, '극의', '절초를 쓰고도 기세 하나가 남는다.')}</ol></div>`;
  }
  mapSheet() { return `<canvas id="map"></canvas><div class="legend"><p><i class="me"></i>나<i class="go"></i>목표<i class="al"></i>향로</p>${G.quest().map(([t], i) => `<p class="${i ? 'side' : ''}">${t}</p>`).join('')}</div>`; }
  log() { return G.journal().map(([t, L]) => { const [n, ...m] = t.split(' '); return `<section class="ch"><h3><small>${n}</small>${m.join(' ')}</h3><div>${L.map((l) => `<p>${l}</p>`).join('')}</div></section>`; }).join(''); }
  train() {
    const S = G.S, nx = CFG.xp[S.lvl], pv = CFG.xp[S.lvl - 1] || 0;
    return `<section class="me"><b class="rk">${RANK[S.lvl]}</b><div class="xp"><i style="width:${nx ? clamp((S.xp - pv) / (nx - pv)) * 100 : 100}%"></i></div><p>${nx ? `다음 경지까지 ${nx - S.xp}` : '더 오를 경지가 없다'}</p><ol>${RANK.map((n, i) => `<li class="${i === S.lvl ? 'now' : i < S.lvl ? 'on' : ''}">${n}</li>`).join('')}</ol></section>
    <section><p class="pts ${S.pts ? 'has' : ''}"><b>${S.pts}</b>${S.pts ? '수련 점수가 남았다. 무엇을 닦을까?' : '수련 점수. 경지가 오르면 얻는다.'}</p>${Object.entries(STATS).map(([k, s]) => `<div class="stat"><b>${s.name}</b><div><span class="pips">${Array.from({ length: 6 }, (_, i) => `<i class="${i < S.st[k] ? 'on' : ''}"></i>`).join('')}</span><small>${s.desc}</small></div><button class="btn" data-s="${k}" ${S.pts && S.st[k] < 6 ? '' : 'disabled'}>${S.st[k] < 6 ? '수련' : '다 닦음'}</button></div>`).join('')}</section>`;
  }
  setSheet() {
    const o = G.opt, seg = (k, V, cur) => `<div class="seg">${V.map(([v, n]) => `<button data-o="${k}" data-v="${v}" class="${String(cur) === v ? 'now' : ''}">${n}</button>`).join('')}</div>`, onoff = [['true', '켬'], ['false', '끔']], row = (n, d, h) => `<div class="set"><div><b>${n}</b><small>${d}</small></div>${h}</div>`;
    return row('소리', '음악과 효과음', seg('snd', onoff, Snd.on)) + row('화질', '느리면 낮음으로. 게임을 다시 열 때 바뀐다', seg('q', [['low', '낮음'], ['mid', '보통'], ['high', '높음']], o.q)) + row('시점 속도', '마우스나 손가락으로 둘러보는 빠르기', `<div class="seg"><button data-o="sens" data-v="-1" ${o.sens <= .4 ? 'disabled' : ''}>느리게</button><output>${o.sens.toFixed(1)}</output><button data-o="sens" data-v="1" ${o.sens >= 2 ? 'disabled' : ''}>빠르게</button></div>`) + row('시점 따라가기', '움직이는 쪽으로 화면이 따라 돈다', seg('follow', [['on', '보통'], ['soft', '약하게'], ['off', '끔']], o.follow)) + row('화면 흔들림', '크게 맞거나 칠 때', seg('shake', onoff, !!o.shake)) + row('키 안내', '화면 오른쪽 아래의 키 목록', seg('guide', onoff, o.guide !== false)) + '<button class="btn" data-a="title">첫 화면으로</button>';
  }
}
