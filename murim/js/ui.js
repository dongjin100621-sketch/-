/* 화면 글자와 단추 */
import { THREE, clamp } from './util.js';
import { G } from './game.js';
import { CFG, RANK, STATS, SKILL, TIPS } from './data.js';
import { play, Snd, volume } from './sound.js';
const $ = (s) => document.querySelector(s), el = (c, h = '') => { const e = document.createElement('div'); e.className = c; e.innerHTML = h; return e; };
const _v = new THREE.Vector3();
export class UI {
  constructor() { this.bars = Array.from({ length: 6 }, () => { const e = el('fbar', '<i></i><u></u>'); $('#world').append(e); return e; }); this.lastQ = ''; this.nextT = 0; $('#talk').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) this.adv(); }); }
  proj(p) { _v.copy(p).project(G.cam); return [(_v.x * .5 + .5) * innerWidth, (-_v.y * .5 + .5) * innerHeight, _v.z < 1 && _v.z > -1]; }
  toast(t) { const e = el('toast', t); $('#toasts').append(e); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => e.remove(), 2900); }
  brush(t, p, c = '#fff') { const [x, y, v] = this.proj(p); if (!v) return; const e = el('brush', t); e.style.cssText = `left:${x}px;top:${y - 60}px;color:${c}`; $('#world').append(e); setTimeout(() => e.remove(), 900); }
  banner(a, b, big) { const e = el('banner' + (big ? ' big' : ''), `<small>${a}</small><b>${b}</b>`); $('#banner').replaceChildren(e); setTimeout(() => e.remove(), big ? 3400 : 3900); }
  sub(w, t) { const e = el('subt', `<b>${w}</b> ${t}`); $('#banner').replaceChildren(e); setTimeout(() => e.remove(), 4200); }
  hint(t, id) { const f = G.S.hints = G.S.hints || {}; if (f[id]) return; f[id] = 1; const e = $('#hint'); e.textContent = t; e.className = 'on'; clearTimeout(this.ht); this.ht = setTimeout(() => { e.className = ''; }, 7500); }
  tip(k) { this.hint(TIPS[G.touch ? 'touch' : 'key'][k], k); }
  level(l) { this.banner('경지가 올랐다', RANK[l]); this.hint(`수련 점수를 얻었다. ${G.touch ? '메뉴' : 'Tab'}에서 수련하자`, 'lvl'); }
  /* 대화 */
  say(who, text) {
    return new Promise((r) => { const T = $('#talk'); T.className = 'on'; $('#who').textContent = who; const me = who === '나'; T.classList.toggle('me', me); $('#opts').replaceChildren(); const b = $('#line'); b.textContent = ''; let i = 0; clearInterval(this.tt); this.full = () => { clearInterval(this.tt); b.textContent = text; this.typing = false; }; this.typing = true; this.res = r; this.tt = setInterval(() => { b.textContent = text.slice(0, ++i); if (i % 4 === 0) play('page'); if (i >= text.length) this.full(); }, G.fast ? 1 : 26); });
  }
  adv() { if (!this.res) return; if (this.typing) return this.full(); const r = this.res; this.res = null; r(); }
  ask(o) { return new Promise((r) => { const B = $('#opts'); B.replaceChildren(...o.map((t, i) => { const b = document.createElement('button'); b.innerHTML = `<kbd>${i + 1}</kbd>${t}`; b.onclick = () => { this.opt = null; play('ui'); B.replaceChildren(); r(i); }; return b; })); this.opt = B; this.res = null; }); }
  pickOpt(i) { this.opt?.children[i]?.click(); }
  closeTalk() { $('#talk').className = ''; clearInterval(this.tt); this.res = this.opt = null; }
  /* 상태 */
  hud() { const S = G.S; $('#rank').textContent = RANK[S.lvl]; $('#pot b').textContent = S.pot; $('#ptsDot').hidden = !S.pts; for (const k in SKILL) { const e = $(`#sk-${k}`), t = $(`#t-${k}`); for (const q of [e, t]) if (q) { q.classList.toggle('off', !S.sk[k]); q.classList.toggle('low', G.player.mp < SKILL[k].mp); } } }
  update(dt, near) {
    const P = G.player, S = G.S; $('#hp i').style.width = P.hp / P.hpM * 100 + '%'; this.hpL = Math.max(P.hp, (this.hpL ?? P.hp) - dt * 28); $('#hp u').style.width = this.hpL / P.hpM * 100 + '%'; $('#mp i').style.width = P.mp / P.mpM * 100 + '%'; const po = $('#post'); po.style.opacity = P.post > 2 ? 1 : 0; po.firstChild.style.width = P.post + '%';
    $('#hp').style.width = 200 + S.st.body * 16 + 'px'; $('#mp').style.width = 160 + S.st.qi * 14 + 'px';
    if ((this.nextT -= dt) < 0) { this.nextT = .25; this.hud(); const q = G.quest(), h = q.map((x, i) => `<p class="${i ? 'side' : ''}">${x[0]}</p>`).join(''); if (h !== this.lastQ) { $('#quest').innerHTML = h; this.lastQ = h; } this.tgt = q[0][1]; }
    /* 목표 방향 */
    const m = $('#mark'); if (this.tgt && G.mode === 'play' && !G.boss) { const t = this.tgt, d = Math.hypot(t.x - P.pos.x, t.z - P.pos.z); _v.set(t.x, t.y + 2.6, t.z).project(G.cam); let x = _v.x, y = _v.y; const back = _v.z > 1; if (back) { x = -x; y = -1; } const k = Math.max(Math.abs(x) / .84, Math.abs(y) / .62); if (k > 1 || back) { x /= k || 1; y /= k || 1; } m.style.transform = `translate(${(x * .5 + .5) * innerWidth}px,${(-y * .5 + .5) * innerHeight}px)`; m.hidden = d < 5; m.lastChild.textContent = Math.round(d) + '보'; } else m.hidden = true;
    const n = $('#near'); if (near && G.mode === 'play') { n.hidden = false; $('#near b').textContent = near.name ? `${near.name} · ${near.label}` : near.label; } else n.hidden = true;
    let i = 0; for (const e of G.enemies) { if (i >= 6) break; if (e.dead || e.pass || e.boss || e.state === 'idle' || !e.a.root.visible || Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) > 22) continue; _v.set(e.pos.x, e.pos.y + 2.05 * e.a.look.scale, e.pos.z); const [x, y, v] = this.proj(_v.clone()); if (!v) continue; const b = this.bars[i++]; b.style.display = ''; b.style.transform = `translate(${x}px,${y}px)`; b.classList.toggle('lock', P.lock === e); b.children[0].style.width = Math.max(0, e.hp / e.hpM * 100) + '%'; b.children[1].style.width = (e.state === 'broken' ? 100 : e.post / e.postM * 100) + '%'; b.classList.toggle('brk', e.state === 'broken'); }
    for (; i < 6; i++) this.bars[i].style.display = 'none';
    const B = $('#boss'); if (G.boss && G.mode !== 'dialog') { const e = G.boss; B.hidden = false; $('#boss b').textContent = e.T.name; $('#boss small').textContent = e.T.title; $('#bhp').style.width = e.hp / e.hpM * 100 + '%'; $('#bpo').style.width = (e.state === 'broken' ? 100 : e.post / e.postM * 100) + '%'; B.classList.toggle('brk', e.state === 'broken'); } else B.hidden = true;
  }
  /* 차림표 */
  menu() {
    const S = G.S, nx = CFG.xp[S.lvl], pv = CFG.xp[S.lvl - 1] || 0, o = G.opt, h = (k, n, v) => `<button data-o="${k}">${n} <b>${v}</b></button>`;
    $('#menu').innerHTML = `<div class="sheet"><header><h2>묵검행</h2><button data-a="close">닫기</button></header><div class="cols"><section><h3>${RANK[S.lvl]} <small>${nx ? `다음 경지까지 ${nx - S.xp}` : '더 오를 경지가 없다'}</small></h3><div class="xp"><i style="width:${nx ? clamp((S.xp - pv) / (nx - pv)) * 100 : 100}%"></i></div><p class="pts">수련 점수 <b>${S.pts}</b></p>${Object.entries(STATS).map(([k, s]) => `<div class="stat"><div><b>${s.name}</b> <em>${'●'.repeat(S.st[k])}${'○'.repeat(Math.max(0, 6 - S.st[k]))}</em><small>${s.desc}</small></div><button data-s="${k}" ${S.pts && S.st[k] < 6 ? '' : 'disabled'}>수련</button></div>`).join('')}</section>
    <section><h3>무공</h3>${Object.entries(SKILL).map(([k, s]) => `<div class="stat ${S.sk[k] ? '' : 'dim'}"><div><b>${S.sk[k] ? s.name : '???'}</b> <em>${S.sk[k] ? `내력 ${s.mp}` : ''}</em><small>${S.sk[k] ? s.desc : k === 'whirl' ? '호수 가운데 섬에 무언가 새겨져 있다고 한다.' : '물가의 거지 영감이 알고 있을지도 모른다.'}</small></div></div>`).join('')}<h3>설정</h3><div class="opts">${h('snd', '소리', Snd.on ? '켬' : '끔')}${h('q', '화질', { low: '낮음', mid: '보통', high: '높음' }[o.q])}${h('sens', '시점 속도', o.sens.toFixed(1))}${h('shake', '화면 흔들림', o.shake ? '켬' : '끔')}</div>${G.touch ? '' : '<p class="keys">WASD 이동 · 마우스 시점 · 왼쪽 버튼 공격 · E 강공 · 오른쪽 버튼 막기 · Shift 회피/달리기 · Space 뛰기(두 번) · 1 2 3 무공 · R 금창약 · Q 겨누기 · F 말 걸기 · Tab 차림표</p>'}<div class="opts"><button data-a="title">첫 화면으로</button></div></section></div></div>`;
    $('#menu').className = 'on'; $('#menu').onclick = (e) => { const b = e.target.closest('button'); if (!b) { if (e.target.id === 'menu') G.toggleMenu(); return; } play('ui'); if (b.dataset.s) { S.pts--; S.st[b.dataset.s]++; if (b.dataset.s === 'body') G.player.hp += 18; play('learn'); G.save(); this.menu(); } else if (b.dataset.o) { G.setOpt(b.dataset.o); this.menu(); } else if (b.dataset.a === 'close') G.toggleMenu(); else if (b.dataset.a === 'title') location.reload(); };
  }
}
