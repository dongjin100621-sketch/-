'use strict';
/* 기원 — 4단계: 은하 화면
   캔버스 지도(끌어서 이동·휠/두 손가락 확대·누르면 선택) + 위 자원 막대 + 메뉴 + 오른쪽(휴대폰은 아래) 창.
   영토는 격자마다 가장 가까운 성계의 주인으로 칠해(보로노이) 따로 그려 두고, 주인이 바뀔 때만 다시 만든다. */
const SPACE = (() => {
  const DPS = [0, 3, 8, 20, 45];             // 속도별 초당 일수
  const NAV = [['overview', '개요', '◎'], ['planets', '행성', '◍'], ['research', '연구', '⚛'], ['fleets', '함대', '➤'], ['diplo', '외교', '⚑'], ['log', '기록', '☰']];
  let S = null, cv, g, raf = 0, last = 0, acc = 0, uiT = 0, dirty = true;
  const V = { speed: 0, view: null, sel: null, selP: null, selF: null, selE: null, mode: null, cam: { x: 0, y: 0, z: 0.4 }, hits: [], bld: null, logN: 0 };
  let terr = null, terrVer = -1, bgCv = null, sprites = {};
  const P = () => S.emp[S.player];
  const col = (o, a = 1) => o === SS.MONSTER ? `rgba(255,90,90,${a})` : o === SS.CRISIS ? `rgba(200,90,255,${a})` : o < 0 ? `rgba(150,160,180,${a})` : `hsla(${S.emp[o].hue},75%,62%,${a})`;
  const resIcon = r => `<i class="ri" style="color:${SD.RES[r].c}">${SD.RES[r].i}</i>`;
  const costTxt = c => Object.entries(c || {}).map(([r, v]) => `${resIcon(r)}${fmt(v)}`).join(' ');
  const sw = o => `<span class="sw" style="background:${col(o)}"></span>`;

  /* ── 시작 ── */
  function setupDialog() {
    UI.modal(`<h2>은하로</h2><div class="mbody">
      <p>${esc(O.G.lin.name)}의 첫 초광속 함선이 궤도를 떠납니다. 어떤 은하가 기다리고 있을까요?</p>
      <div class="opt"><span>은하 크기</span><div class="seg" data-k="size">${[['small', '작음 60'], ['medium', '보통 100'], ['large', '큼 150']].map(([k, n]) => `<button data-a="s.opt" data-k="size" data-v="${k}" class="${k === 'medium' ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div class="opt"><span>다른 제국</span><div class="seg">${[3, 5, 7].map(n => `<button data-a="s.opt" data-k="ai" data-v="${n}" class="${n === 5 ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div class="opt"><span>난이도</span><div class="seg">${[['0.85', '쉬움'], ['1', '보통'], ['1.3', '어려움']].map(([k, n]) => `<button data-a="s.opt" data-k="diff" data-v="${k}" class="${k === '1' ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div class="opt"><span>위기 도래</span><div class="seg">${[60, 80, 110].map(n => `<button data-a="s.opt" data-k="crisisYear" data-v="${n}" class="${n === 80 ? 'on' : ''}">${n}년</button>`).join('')}</div></div>
    </div><div class="mbtns"><button class="btn primary" data-a="s.start">은하 생성</button></div>`, { noX: true, cls: 'lock' });
  }
  function startGame() {
    const o = {};
    document.querySelectorAll('.seg button.on').forEach(b => { o[b.dataset.k] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; });
    UI._close = null; UI.close();
    O.G.space = SG.generate(O.G.lin, { size: o.size || 'medium', ai: o.ai || 5, diff: o.diff || 1, crisisYear: o.crisisYear || 80 });
    S = O.G.space;
    afterLoad();
    focusCapital(1.15);
    const lt = SD.lineageTraits(O.G.lin);
    UI.modal(`<h2>${esc(P().name)}</h2><div class="mbody">
      <p>고향 행성 <b>${esc(S.planets[P().cap].name)}</b>(${SD.PC[P().pref].n})에서 은하 시대가 열렸습니다.</p>
      ${lt.length ? `<p class="small">계보에서 물려받은 특성</p><ul class="small">${lt.map(t => `<li><b>${t.n}</b> — ${t.d}</li>`).join('')}</ul>` : ''}
      <ul class="small">
        <li><b>탐사선</b>은 스스로 가까운 성계를 탐사합니다. 성계를 눌러 <b>전초 기지</b>를 세워 영토를 넓히세요(건설선, 합금·권위).</li>
        <li>살 만한 행성(초록 표시)에 <b>식민지</b>를 세우고, 행성 창에서 <b>구역</b>과 <b>건물</b>을 지어 일자리를 늘리세요.</li>
        <li><b>연구</b>는 분야마다 카드 셋 중 하나를 고릅니다. <b>합금</b>으로 군함을 만들어 괴물과 적을 상대하세요.</li>
        <li>은하 성계의 <b>절반</b>을 지배하거나 다른 제국을 모두 무너뜨리면 승리합니다. ${S.crisis.year}년 무렵 은하 밖에서 위기가 찾아옵니다.</li>
        <li>스페이스로 멈춤/재개, 1–4로 속도. 지도는 끌어서 옮기고 휠·두 손가락으로 확대합니다.</li></ul></div>
      <div class="mbtns"><button class="btn primary" data-a="s.go">시작 ▶</button></div>`);
  }
  function afterLoad() {
    SS.recalcAll(S);
    S.notes = [];
    terrVer = -1; bgCv = null;
    V.view = null; V.sel = null; V.selP = null; V.selF = null; V.mode = null;
    renderAll();
  }
  function focusCapital(z) {
    const c = S.planets[P().cap]; if (!c) return;
    const sy = S.sys[c.sys];
    V.cam.x = sy.x; V.cam.y = sy.y;
    V.cam.z = (Math.min(cv.clientWidth, cv.clientHeight) / (2.2 * S.R)) * (z || 1);
  }
  function center(sysId, zoomIn) {
    const sy = S.sys[sysId]; V.cam.x = sy.x; V.cam.y = sy.y;
    if (zoomIn) V.cam.z = Math.max(V.cam.z, Math.min(cv.clientWidth, cv.clientHeight) / (2.2 * S.R) * 3);
  }

  /* ── 시간 ── */
  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
    if (S && V.speed && !UI.modalOpen && !S.lost) {
      acc += dt * DPS[V.speed];
      let n = 0;
      while (acc >= 1 && n < 12) { SS.tick(S); acc -= 1; n++; dirty = true; }
      if (acc > 3) acc = 0;
      handleNotes();
    }
    draw(t);
    uiT -= dt;
    if (uiT <= 0) { uiT = 0.25; if (dirty) { renderAll(); dirty = false; } }
  }
  function setSpeed(s) { V.speed = s; renderTop(); }

  /* ── 알림 ── */
  function handleNotes() {
    if (!S.notes || !S.notes.length) return;
    const ns = S.notes.splice(0);
    for (const n of ns) {
      if (n.kind === 'toast') UI.toast(n.m, n.cls);
      else queueModal(n);
    }
  }
  const modalQ = [];
  function queueModal(n) { modalQ.push(n); if (!UI.modalOpen) nextModal(); }
  function nextModal() {
    const n = modalQ.shift(); if (!n) return;
    const done = { onClose: () => setTimeout(nextModal, 50) };
    if (n.kind === 'event') UI.modal(`<h2>${n.title}</h2><div class="mbody">${n.body}</div><div class="mbtns"><button class="btn primary" data-a="ui.close">확인</button></div>`, done);
    else if (n.kind === 'contact') {
      const e = S.emp[n.id];
      UI.modal(`<h2>첫 접촉</h2><div class="mbody"><canvas class="por" id="por2" width="200" height="120"></canvas>
        <p>${sw(e.id)}<b>${esc(e.name)}</b></p><p class="small">이념: ${e.ethos.map(x => SD.ETHOS[x].n).join(' · ')} · 선호 행성: ${SD.PC[e.pref].n} · 특성: ${e.traits.map(t => t.n).join(', ')}</p>
        <p class="small dim">외교 창에서 조약을 맺거나 관계를 살필 수 있습니다.</p></div>
        <div class="mbtns"><button class="btn" data-a="s.emp" data-v="${e.id}">외교 창</button><button class="btn primary" data-a="ui.close">확인</button></div>`, done);
      drawAlien($('#por2'), e);
    } else if (n.kind === 'war') {
      const w = S.wars.find(x => x.id === n.war); if (!w) return nextModal();
      const mine = w.att.includes(S.player) ? w.att : w.def, them = mine === w.att ? w.def : w.att;
      UI.modal(`<h2>⚔ 전쟁</h2><div class="mbody"><p>${w.att[0] === S.player ? '우리가 전쟁을 선포했습니다.' : `<b>${esc(SS.ename(S, w.att[0]))}</b>이(가) 우리에게 전쟁을 선포했습니다!`}</p>
        <p class="small">우리 편: ${mine.map(x => esc(SS.ename(S, x))).join(', ')}<br>상대 편: ${them.map(x => esc(SS.ename(S, x))).join(', ')}</p>
        <p class="small dim">적 기지를 무너뜨리면 성계를 점령하고, 함대를 행성 위에 두고 침공하면 행성을 빼앗습니다. 전쟁 피로가 100%에 이르면 강화가 강제됩니다.</p></div>
        <div class="mbtns"><button class="btn primary" data-a="ui.close">확인</button></div>`, done);
    } else if (n.kind === 'offer') {
      const e = S.emp[n.from];
      UI.modal(`<h2>${SS.TR[n.tr].n} 제안</h2><div class="mbody"><p>${sw(e.id)}<b>${esc(e.name)}</b>이(가) ${SS.TR[n.tr].n}을 맺자고 합니다.</p></div>
        <div class="mbtns"><button class="btn ghost" data-a="s.offer" data-v="no">거절</button><button class="btn primary" data-a="s.offer" data-v="yes:${n.from}:${n.tr}">수락</button></div>`, done);
    } else if (n.kind === 'peace') {
      const e = S.emp[n.from];
      UI.modal(`<h2>강화 제안</h2><div class="mbody"><p>${sw(e.id)}<b>${esc(e.name)}</b>이(가) 현재 점령지를 그대로 두는 강화를 제안합니다.</p></div>
        <div class="mbtns"><button class="btn ghost" data-a="s.peaceans" data-v="no">거절</button><button class="btn primary" data-a="s.peaceans" data-v="${n.war}">수락</button></div>`, done);
    } else if (n.kind === 'crisis') {
      UI.modal(`<h2>☄ ${SD.CRISIS.n}</h2><div class="mbody"><p>은하 가장자리에서 검은 유리 같은 함선들이 쏟아져 나옵니다. 그들은 말이 없고, 지나간 행성에는 재만 남습니다.</p>
        <p><b>${SD.CRISIS.gate}</b> ${S.crisis.gates.length}개를 모두 무너뜨려야 은하가 살아남습니다. 관문은 지도에 보라색 고리로 표시됩니다.</p></div>
        <div class="mbtns"><button class="btn primary" data-a="ui.close">맞선다</button></div>`, done);
    } else if (n.kind === 'victory') {
      const t = { domination: '은하 지배', conquest: '유일한 제국', crisis: '은하의 수호자' }[n.type];
      const d = { domination: '은하 성계의 절반이 우리 깃발 아래 놓였습니다.', conquest: '맞설 제국이 더는 남지 않았습니다.', crisis: `${SD.CRISIS.n}이(가) 무너졌습니다. 은하가 살아남았습니다.` }[n.type];
      if (n.type === 'crisis' && !S.won) S.won = 'crisis';
      UI.modal(`<h2>🏆 승리 — ${t}</h2><div class="mbody"><p>${d}</p><p class="small dim">원시 바다의 세포 하나에서 시작된 계보가 여기에 이르렀습니다.</p></div>
        <div class="mbtns"><button class="btn" data-a="ui.close">계속 플레이</button><button class="btn primary" data-a="s.finish">연대기 마무리</button></div>`, done);
    } else if (n.kind === 'defeat') {
      UI.modal(`<h2>제국의 몰락</h2><div class="mbody"><p>마지막 행성이 무너졌습니다. ${esc(O.G.lin.name)}의 이름은 은하의 기록 속에만 남습니다.</p></div>
        <div class="mbtns"><button class="btn primary" data-a="s.finish">연대기 마무리</button></div>`, { noX: true, cls: 'lock' });
    }
  }

  /* ── 지도 그리기 ── */
  function hsl(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0) * 255, f(8) * 255, f(4) * 255]; }
  function buildTerr() {
    const N = 420, R = S.R * 1.1, step = 2 * R / N;
    let nn = 0; for (const a of S.sys) { let b = 1e9; for (const c of S.sys) if (c !== a) b = Math.min(b, Math.hypot(a.x - c.x, a.y - c.y)); nn += b; }
    const rad = nn / S.sys.length * 1.35;
    const cell = rad, grid = new Map();
    for (const sy of S.sys) { const k = Math.floor(sy.x / cell) + ',' + Math.floor(sy.y / cell); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(sy); }
    const own = new Int16Array(N * N).fill(-1);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = -R + (x + 0.5) * step, wy = -R + (y + 0.5) * step;
      const cx = Math.floor(wx / cell), cy = Math.floor(wy / cell);
      let best = null, bd = rad * rad;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = grid.get((cx + i) + ',' + (cy + j)); if (L) for (const sy of L) { const d = (sy.x - wx) ** 2 + (sy.y - wy) ** 2; if (d < bd) { bd = d; best = sy; } } }
      if (best && best.owner >= 0) own[y * N + x] = best.owner;
    }
    const c = document.createElement('canvas'); c.width = N; c.height = N;
    const cg = c.getContext('2d'), im = cg.createImageData(N, N), d = im.data;
    const cols = S.emp.map(e => hsl(e.hue, 70, 52));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, o = own[i]; if (o < 0) continue;
      const edge = x === 0 || y === 0 || x === N - 1 || y === N - 1 || own[i - 1] !== o || own[i + 1] !== o || own[i - N] !== o || own[i + N] !== o;
      const [r, gg, b] = cols[o];
      d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = edge ? 215 : 46;
    }
    cg.putImageData(im, 0, 0);
    terr = { c, R }; terrVer = S.ver;
  }
  function buildBg() {
    const N = 1024, R = S.R * 1.25;
    const c = document.createElement('canvas'); c.width = N; c.height = N;
    const cg = c.getContext('2d');
    const r = mkRng(S.seed + 3);
    const W = x => (x + R) / (2 * R) * N;
    const core = cg.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N * 0.45);
    core.addColorStop(0, 'rgba(255,230,190,0.35)'); core.addColorStop(0.12, 'rgba(200,170,255,0.14)'); core.addColorStop(0.5, 'rgba(70,60,140,0.07)'); core.addColorStop(1, 'rgba(0,0,0,0)');
    cg.fillStyle = core; cg.fillRect(0, 0, N, N);
    for (let k = 0; k < 14; k++) {
      const a = r() * 6.28, d = (0.2 + r() * 0.7) * S.R, x = W(Math.cos(a) * d), y = W(Math.sin(a) * d), rr = N * (0.05 + r() * 0.12);
      const h = pick([200, 260, 300, 180, 330], r);
      const ng = cg.createRadialGradient(x, y, 0, x, y, rr); ng.addColorStop(0, `hsla(${h},70%,55%,0.10)`); ng.addColorStop(1, 'hsla(0,0%,0%,0)');
      cg.fillStyle = ng; cg.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    for (let k = 0; k < 2600; k++) {
      const a = r() * 6.28, d = Math.pow(r(), 0.6) * S.R * 1.15;
      const x = W(Math.cos(a) * d), y = W(Math.sin(a) * d);
      cg.fillStyle = `rgba(${200 + r() * 55},${200 + r() * 55},255,${0.1 + r() * 0.35})`;
      cg.fillRect(x, y, r() < 0.1 ? 1.6 : 0.9, r() < 0.1 ? 1.6 : 0.9);
    }
    bgCv = { c, R };
  }
  function sprite(color) {
    if (sprites[color]) return sprites[color];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const cg = c.getContext('2d'), gr = cg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.12, color); gr.addColorStop(0.35, color + '55'); gr.addColorStop(1, color + '00');
    cg.fillStyle = gr; cg.fillRect(0, 0, 64, 64);
    return (sprites[color] = c);
  }
  const W2S = (x, y) => [cv.clientWidth / 2 + (x - V.cam.x) * V.cam.z, cv.clientHeight / 2 + (y - V.cam.y) * V.cam.z];
  function fleetPos(f) {
    const a = S.sys[f.sys];
    if (!f.mv) return [a.x, a.y];
    const b = S.sys[f.mv.to], t = clamp(f.mv.p / f.mv.L, 0, 1);
    return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
  }
  function visible(f) { if (f.o === S.player) return true; if (!S.vis) return true; return S.vis[f.sys] || (f.mv && S.vis[f.mv.to]); }
  function draw(t) {
    if (!S || !cv) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#04050b'; g.fillRect(0, 0, w, h);
    const z = V.cam.z;
    if (!bgCv) buildBg();
    { const [x, y] = W2S(-bgCv.R, -bgCv.R); g.drawImage(bgCv.c, x, y, bgCv.R * 2 * z, bgCv.R * 2 * z); }
    if (terrVer !== S.ver || !terr) buildTerr();
    { const [x, y] = W2S(-terr.R, -terr.R); g.imageSmoothingEnabled = true; g.drawImage(terr.c, x, y, terr.R * 2 * z, terr.R * 2 * z); }
    const bit = 1 << S.player;
    // 항로
    g.lineWidth = Math.max(0.6, Math.min(1.6, z * 2));
    for (const a of S.sys) for (const bId of a.lanes) {
      if (bId < a.id) continue;
      const b = S.sys[bId];
      const [x1, y1] = W2S(a.x, a.y), [x2, y2] = W2S(b.x, b.y);
      if (Math.max(x1, x2) < -20 || Math.min(x1, x2) > w + 20 || Math.max(y1, y2) < -20 || Math.min(y1, y2) > h + 20) continue;
      g.strokeStyle = a.owner >= 0 && a.owner === b.owner ? col(a.owner, 0.45) : 'rgba(130,160,220,0.22)';
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    // 선택된 함대 경로
    const sf = V.selF != null ? S.fleets.find(f => f.id === V.selF) : null;
    if (sf && sf.path.length) {
      g.setLineDash([5, 5]); g.strokeStyle = 'rgba(120,255,170,0.8)'; g.lineWidth = 2;
      g.beginPath(); let [x, y] = W2S(...fleetPos(sf)); g.moveTo(x, y);
      for (const id of sf.path) { [x, y] = W2S(S.sys[id].x, S.sys[id].y); g.lineTo(x, y); }
      g.stroke(); g.setLineDash([]);
    }
    // 별
    const starR = clamp(z * 9, 2.2, 9);
    const labels = z * 70 > 26;
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (const sy of S.sys) {
      const [x, y] = W2S(sy.x, sy.y);
      if (x < -40 || y < -40 || x > w + 40 || y > h + 40) continue;
      const ST = SD.STARS[sy.star], surv = sy.surv & bit;
      const s = starR * (sy.star === 'blue' ? 1.3 : sy.star === 'red' ? 0.85 : 1) * 3.2;
      g.globalAlpha = surv ? 1 : 0.45;
      if (sy.star === 'hole') { g.fillStyle = '#000'; g.strokeStyle = '#a78bfa'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, starR * 0.8, 0, 6.28); g.fill(); g.stroke(); }
      else g.drawImage(sprite(ST.col), x - s, y - s, s * 2, s * 2);
      g.globalAlpha = 1;
      // 기지
      if (sy.sb && sy.owner >= 0) {
        g.strokeStyle = col(sy.owner, 0.95); g.lineWidth = 1.4;
        const q = starR + 3 + sy.sb.lvl;
        if (sy.sb.lvl >= 1) g.strokeRect(x - q, y - q, q * 2, q * 2);
        else { g.beginPath(); g.arc(x, y, starR + 3, 0, 6.28); g.stroke(); }
      }
      // 식민지 표시
      let k = 0;
      for (const pid of sy.pl) {
        const p = S.planets[pid];
        if (p.owner >= 0) { g.fillStyle = col(p.owner); g.beginPath(); g.arc(x + starR + 6 + k * 6, y + starR + 3, 2.6, 0, 6.28); g.fill(); k++; }
        else if (surv && p.native) { g.strokeStyle = '#ffd36a'; g.lineWidth = 1.2; g.beginPath(); g.arc(x + starR + 6 + k * 6, y + starR + 3, 2.6, 0, 6.28); g.stroke(); k++; }
        else if (surv && SS.hab(P(), p.cls) >= 0.5 && p.owner < 0) { g.fillStyle = 'rgba(110,255,150,0.9)'; g.fillRect(x + starR + 4 + k * 6, y + starR + 1, 4, 4); k++; }
      }
      if (sy.gate) { g.strokeStyle = `rgba(200,90,255,${0.6 + 0.4 * Math.sin(t / 250)})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, starR + 10, 0, 6.28); g.stroke(); }
      if (sy.mon >= 0 && surv) { g.fillStyle = '#ff6a6a'; g.font = `${Math.round(starR + 8)}px sans-serif`; g.fillText('☠', x - starR - 8, y - starR - 10); }
      if (S.anoms.some(a => a.sys === sy.id && a.emp === S.player && !a.done)) { g.fillStyle = '#7fd6ff'; g.font = 'bold 12px sans-serif'; g.fillText('?', x + starR + 4, y - starR - 12); }
      if (S.battles && S.battles[sy.id] >= S.day - 2 && (!S.vis || S.vis[sy.id])) { g.fillStyle = `rgba(255,120,80,${0.6 + 0.4 * Math.sin(t / 120)})`; g.font = '14px sans-serif'; g.fillText('⚔', x, y - starR - 22); }
      if (V.sel === sy.id) { g.strokeStyle = `rgba(255,230,120,${0.7 + 0.3 * Math.sin(t / 200)})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, starR + 9, 0, 6.28); g.stroke(); }
      if (labels || (sy.owner === S.player && z * 70 > 14)) {
        g.font = `${sy.owner >= 0 ? 600 : 400} ${clamp(Math.round(z * 18), 10, 13)}px "IBM Plex Sans KR",sans-serif`;
        g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(sy.name, x + 1, y + starR + 7);
        g.fillStyle = sy.owner >= 0 ? col(sy.owner, 1) : surv ? '#cfd6e6' : '#7d8597'; g.fillText(sy.name, x, y + starR + 6);
      }
    }
    // 함대
    V.hits = [];
    const stack = {};
    for (const f of S.fleets) {
      if (!visible(f)) continue;
      const [wx, wy] = fleetPos(f);
      let [x, y] = W2S(wx, wy);
      if (x < -30 || y < -30 || x > w + 30 || y > h + 30) continue;
      if (!f.mv) { const k = stack[f.sys] = (stack[f.sys] || 0) + 1; const a = -0.9 - k * 0.55; x += Math.cos(a) * (starR + 10 + k * 2); y += Math.sin(a) * (starR + 10 + k * 2); }
      const civ = SS.isCiv(f);
      const ang = f.mv ? Math.atan2(S.sys[f.mv.to].y - S.sys[f.sys].y, S.sys[f.mv.to].x - S.sys[f.sys].x) : -Math.PI / 2;
      g.save(); g.translate(x, y); g.rotate(ang);
      g.fillStyle = col(f.o); g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 1.2;
      const sz = civ ? 5 : clamp(5 + Math.sqrt(f.ships.length) * 1.6, 6, 13);
      g.beginPath();
      if (civ) { g.moveTo(sz, 0); g.lineTo(0, sz * 0.7); g.lineTo(-sz, 0); g.lineTo(0, -sz * 0.7); }
      else { g.moveTo(sz, 0); g.lineTo(-sz * 0.8, sz * 0.7); g.lineTo(-sz * 0.4, 0); g.lineTo(-sz * 0.8, -sz * 0.7); }
      g.closePath(); g.fill(); g.stroke();
      g.restore();
      if (f.busy > 0) { g.strokeStyle = 'rgba(127,214,255,.9)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 8, 0, 6.28 * ((S.day % 20) / 20)); g.stroke(); }
      if (V.selF === f.id) { g.strokeStyle = '#7dffb0'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 12, 0, 6.28); g.stroke(); }
      if (!civ && z > 0.5 && f.o >= -3) { g.font = '10px sans-serif'; g.fillStyle = col(f.o, 0.9); g.textAlign = 'left'; g.fillText(fmt(SS.fleetPow(S, f)), x + 9, y - 4); g.textAlign = 'center'; }
      V.hits.push({ x, y, f });
    }
    if (V.mode === 'move') { g.fillStyle = 'rgba(125,255,176,0.08)'; g.fillRect(0, 0, w, h); }
  }

  /* ── 지도 입력 ── */
  function bindMap() {
    const ptrs = new Map();
    let drag = null, pinch = null, moved = 0;
    cv.addEventListener('pointerdown', e => {
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { cv.setPointerCapture(e.pointerId); } catch (x) { }
      if (ptrs.size === 1) { drag = { x: e.clientX, y: e.clientY, cx: V.cam.x, cy: V.cam.y }; moved = 0; }
      else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: V.cam.z }; moved = 99; }
    });
    cv.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); setZoom(pinch.z * d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy));
        if (moved > 6) { V.cam.x = drag.cx - dx / V.cam.z; V.cam.y = drag.cy - dy / V.cam.z; clampCam(); }
      }
    });
    const up = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (ptrs.size === 0) { if (drag && moved <= 6) tap(e); drag = null; }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); setZoom(V.cam.z * Math.pow(1.0015, -e.deltaY), e.clientX - cv.getBoundingClientRect().left, e.clientY - cv.getBoundingClientRect().top); }, { passive: false });
  }
  function setZoom(z, sx, sy) {
    const min = Math.min(cv.clientWidth, cv.clientHeight) / (2.6 * S.R), max = min * 14;
    z = clamp(z, min, max);
    const r = cv.getBoundingClientRect();
    if (sx == null) { sx = r.width / 2; sy = r.height / 2; }
    const wx = V.cam.x + (sx - r.width / 2) / V.cam.z, wy = V.cam.y + (sy - r.height / 2) / V.cam.z;
    V.cam.z = z;
    V.cam.x = wx - (sx - r.width / 2) / z; V.cam.y = wy - (sy - r.height / 2) / z;
    clampCam();
  }
  function clampCam() { V.cam.x = clamp(V.cam.x, -S.R * 1.1, S.R * 1.1); V.cam.y = clamp(V.cam.y, -S.R * 1.1, S.R * 1.1); }
  function tap(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let sys = null, bd = 22 * 22;
    for (const sy of S.sys) { const [sx, sy2] = W2S(sy.x, sy.y); const d = (sx - x) ** 2 + (sy2 - y) ** 2; if (d < bd) { bd = d; sys = sy; } }
    if (V.mode === 'move' && V.selF != null) {
      const f = S.fleets.find(q => q.id === V.selF);
      if (f && sys) { const why = SS.moveFleet(S, f, sys.id); if (why) UI.toast(why, 'bad'); else UI.toast(`${f.n} → ${sys.name}`); }
      V.mode = null; dirty = true; renderAll(); return;
    }
    let hit = null, hd = 15 * 15;
    for (const h of V.hits) { const d = (h.x - x) ** 2 + (h.y - y) ** 2; if (d < hd && (h.f.o === S.player || !hit)) { hd = d; hit = h; } }
    if (hit && hit.f.o === S.player && (!sys || hd < bd)) { openFleet(hit.f.id); return; }
    if (sys) { V.sel = sys.id; V.selP = null; V.view = 'sys'; V.selF = null; renderAll(); return; }
    if (hit) { V.sel = hit.f.sys; V.view = 'sys'; renderAll(); return; }
  }
  function openFleet(id) { V.selF = id; V.view = 'fleet'; V.mode = null; renderAll(); }

  /* ── 위 막대 ── */
  function topHtml() {
    const e = P(), n = e.net || {};
    const res = SD.STOCK.map(r => `<button class="res" data-a="s.res" data-v="${r}" title="${SD.RES[r].n}">${resIcon(r)}<b>${fmt(e.res[r])}</b><small class="${(n[r] || 0) >= 0 ? 'good' : 'bad'}">${sfmt(n[r] || 0, 0)}</small></button>`).join('');
    const rs = ['phys', 'soc', 'eng'].map(b => `<span class="res sm" title="${SD.RES[b].n}">${resIcon(b)}<b>${fmt(e.rsch[b] || 0)}</b></span>`).join('');
    const sp = ['⏸', '▶', '▶▶', '▶▶▶', '⏩'];
    return `<div class="s-res">${res}${rs}<span class="res sm" title="해군 한도">➤<b>${e.naval ? e.naval.used + '/' + e.naval.cap : '–'}</b></span></div>
      <div class="s-time"><span class="date">${SS.dateStr(S)}</span><div class="spd">${sp.map((s, i) => `<button class="${V.speed === i ? 'on' : ''}" data-a="s.speed" data-v="${i}" aria-label="속도 ${i}">${s}</button>`).join('')}</div>
      <button class="btn icon" data-a="ui.menu" aria-label="메뉴">☰</button></div>`;
  }
  function renderTop() { patch($('#sTop'), topHtml()); }
  function navHtml() {
    const e = P();
    const badge = { research: ['phys', 'soc', 'eng'].some(b => !e.cur[b]) ? '!' : '', diplo: S.wars.some(w => w.att.includes(S.player) || w.def.includes(S.player)) ? '⚔' : '' };
    return NAV.map(([k, n, i]) => `<button class="${V.view === k ? 'on' : ''}" data-a="s.view" data-v="${k}"><span>${i}</span>${n}${badge[k] ? `<em>${badge[k]}</em>` : ''}</button>`).join('');
  }

  /* ── 창들 ── */
  function panelHtml() {
    switch (V.view) {
      case 'sys': return sysView();
      case 'planet': return planetView();
      case 'fleet': return fleetView();
      case 'overview': return overView();
      case 'planets': return planetsView();
      case 'research': return researchView();
      case 'fleets': return fleetsView();
      case 'diplo': return diploView();
      case 'empire': return empireView();
      case 'log': return logView();
    }
    return '';
  }
  const head = (t, sub, back) => `<div class="ph"><div>${back ? `<button class="back" data-a="s.view" data-v="${back}">‹</button>` : ''}<h2>${t}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div><button class="mx2" data-a="s.close" aria-label="닫기">✕</button></div>`;
  const why = (r, label, a, v, extra = '') => `<button class="btn small ${r ? '' : 'primary'}" data-a="${a}" data-v="${v}" ${r ? `disabled title="${esc(r)}"` : ''} ${extra}>${label}</button>${r ? `<span class="why">${esc(r)}</span>` : ''}`;

  function sysView() {
    const sy = S.sys[V.sel]; if (!sy) return '';
    const e = P(), bit = 1 << S.player, surv = sy.surv & bit;
    const owner = sy.owner >= 0 ? `${sw(sy.owner)}${esc(S.emp[sy.owner].name)}` : '주인 없음';
    let h = head(`${esc(sy.name)} 성계`, `${SD.STARS[sy.star].n} · ${owner}`);
    if (sy.gate) h += `<div class="warnbox">☄ <b>${SD.CRISIS.gate}</b> — 전투력 ${fmt(SS.sbStats(S, sy).pow)} · 내구 ${fmt(sy.gate.hull)}</div>`;
    if (sy.mon >= 0 && surv) { const M = S.fleets.find(f => f.id === sy.mon); if (M) h += `<div class="warnbox">☠ <b>${esc(M.n)}</b>이(가) 버티고 있습니다 · 전력 ${fmt(SS.fleetPow(S, M))}</div>`; }
    if (!surv) {
      const busy = S.fleets.some(f => f.o === S.player && ((f.ord && f.ord.k === 'survey' && f.ord.tgt === sy.id) || f.q.some(o => o.k === 'survey' && o.tgt === sy.id)));
      h += `<p class="dim">아직 탐사하지 않은 성계입니다.</p>${busy ? '<p class="info small">탐사선이 향하고 있습니다.</p>' : why(null, '🔭 탐사선 보내기', 's.survey', sy.id)}`;
    }
    // 기지
    if (sy.sb && sy.owner >= 0) {
      const sb = SS.sbStats(S, sy), L = SD.STARBASE[sy.sb.lvl], nx = SD.STARBASE[sy.sb.lvl + 1];
      h += `<div class="box"><div class="row"><b>${L.n}</b><span class="dim small">공격 ${fmt(sb.atk)} · 내구 ${fmt(sb.hp)}/${fmt(sb.maxhp)}</span></div>${bar(sb.hp / sb.maxhp, 'hull')}`;
      if (sy.owner === S.player) {
        if (sy.sb.q) h += `<p class="small">${SD.STARBASE[sy.sb.q.lvl].n}(으)로 강화 중 ${bar(1 - sy.sb.q.left / sy.sb.q.tot)}</p>`;
        else if (nx) h += `<div class="act">${why(nx.tech && !e.tech[nx.tech] ? '기술: ' + SD.TECHS[nx.tech].n : !SS.costOk(e, nx.cost) ? '자원이 모자랍니다' : null, `${nx.n}(으)로 강화 ${costTxt(nx.cost)}`, 's.sbup', sy.id)}</div>`;
      }
      h += '</div>';
    } else if (surv) {
      const r = SS.canOutpost(S, e, sy.id), c = SS.outpostCost(e);
      h += `<div class="act">${why(r || (!SS.civShips(S, e, 'construct').length ? '건설선이 없습니다' : !SS.costOk(e, c) ? '자원이 모자랍니다' : null), `🛰 전초 기지 ${costTxt(c)}`, 's.outpost', sy.id)}</div>`;
    }
    // 행성
    if (surv) {
      h += `<h3>행성 ${sy.pl.length}</h3><div class="plist">`;
      for (const pid of sy.pl) {
        const p = S.planets[pid], PC = SD.PC[p.cls], hb = SS.hab(e, p.cls);
        let info = `${PC.n} · 크기 ${p.size}`;
        if (PC.g) info += ` · <span class="${hb >= 0.6 ? 'good' : hb >= 0.3 ? 'warn' : 'bad'}">적합도 ${pct(hb)}</span>`;
        if (p.dep) info += ` · ${Object.entries(p.dep).map(([r, v]) => `${resIcon(r)}${v}`).join('')}${p.st >= 0 ? ` <span class="${p.st === S.player ? 'good' : 'dim'}">기지</span>` : ''}`;
        let act = '';
        if (p.owner === S.player) act = `<button class="btn small" data-a="s.planet" data-v="${p.id}">${p.col > 0 ? '건설 중' : '관리'}</button>`;
        else if (p.owner >= 0) info += ` · ${sw(p.owner)}인구 ${p.pops}`;
        else if (p.native) {
          info += ` · <span class="gold">원시 문명 ${esc(p.native.n)}</span> (${['석기', '철기', '산업', '원자'][p.native.lvl]} 시대, 인구 ${p.native.pops})`;
          if (p.uplift) act = `<span class="small info">계몽 중 ${Math.ceil(p.uplift.left / 30)}개월</span>`;
          else if (p.obs === S.player) act = why(e.res.authority < 150 ? '권위 150 필요' : null, '계몽 통합 ✦150', 's.uplift', p.id);
          else if (p.obs == null) act = why(null, '관찰 기지', 's.observe', p.id);
        } else if (p.dep && p.st < 0) {
          const r = SS.canStation(S, e, p);
          act = why(r || (!SS.costOk(e, SD.STATION) ? '자원이 모자랍니다' : null), `기지 ${costTxt(SD.STATION)}`, 's.station', p.id);
        } else if (hb > 0 && p.owner < 0) {
          const r = SS.canColonize(S, e, p);
          act = why(r || (!SS.costOk(e, SD.SHIPS.colony.cost) ? '자원이 모자랍니다' : null), `식민 ${costTxt(SD.SHIPS.colony.cost)}`, 's.colonize', p.id);
        }
        const an = S.anoms.find(a => a.pl === p.id && a.emp === S.player && !a.done);
        if (an) {
          const busy = S.fleets.some(f => f.o === S.player && ((f.ord && f.ord.k === 'anom' && f.ord.tgt === an.id) || f.q.some(o => o.k === 'anom' && o.tgt === an.id)));
          act += busy ? '<span class="small info">조사 중</span>' : why(null, `? ${SD.ANOMALIES[an.type].n} 조사`, 's.anom', an.id);
        }
        h += `<div class="pl"><i class="pdot" style="background:${PC.col}"></i><div class="pli"><b>${esc(p.name)}</b><div class="small">${info}</div></div><div class="pla">${act}</div></div>`;
      }
      h += '</div>';
    }
    // 함대
    const fl = S.fleets.filter(f => f.sys === sy.id && !f.mv && visible(f));
    if (fl.length) h += `<h3>함대</h3>${fl.map(f => `<button class="frow" data-a="${f.o === S.player ? 's.fleet' : 's.noop'}" data-v="${f.id}">${sw(f.o)}<b>${esc(f.n)}</b><span class="small">${SS.isCiv(f) ? SD.SHIPS[f.ships[0].t].n : `${f.ships.length}척 · 전력 ${fmt(SS.fleetPow(S, f))}`}</span></button>`).join('')}`;
    // 이동 명령 단축
    const mine = S.fleets.filter(f => f.o === S.player && SS.isMil(f) && f.sys !== sy.id);
    if (mine.length) h += `<h3>함대 보내기</h3><div class="chips">${mine.map(f => `<button class="btn small" data-a="s.sendhere" data-v="${f.id}">${esc(f.n)} (${fmt(SS.fleetPow(S, f))})</button>`).join('')}</div>`;
    return h;
  }
  function planetView() {
    const p = S.planets[V.selP]; if (!p) return '';
    const e = P(), PC = SD.PC[p.cls], sy = S.sys[p.sys];
    let h = head(esc(p.name), `${PC.n} · 크기 ${p.size} · 적합도 ${pct(SS.hab(e, p.cls))} · <a data-a="s.sys" data-v="${sy.id}">${esc(sy.name)} 성계</a>`);
    if (p.owner !== S.player) return h + '<p class="dim">우리 행성이 아닙니다.</p>';
    if (p.col > 0) return h + `<p>식민지를 세우는 중입니다… ${Math.ceil(p.col / 30)}개월 남음</p>${bar(1 - p.col / 180)}`;
    const pe = p._e = SS.planetEcon(S, p);
    const stc = pe.stab >= 60 ? 'good' : pe.stab < 35 ? 'bad' : 'warn';
    h += `<div class="kv"><span>인구 <b>${p.pops}</b>/${pe.housing} 주거</span><span>안정도 <b class="${stc}">${Math.round(pe.stab)}</b></span><span>수비 ${fmt(pe.garrison)}</span></div>
      <div class="kv small"><span>인구 증가</span>${bar(p.grow / 100, 'grow')}${pe.housing <= p.pops ? '<span class="warn">주거 부족</span>' : ''}</div>`;
    const outs = {};
    for (const r in pe.out) outs[r] = (outs[r] || 0) + pe.out[r];
    for (const r in pe.inp) outs[r] = (outs[r] || 0) - pe.inp[r];
    for (const r in pe.up) outs[r] = (outs[r] || 0) - pe.up[r];
    h += `<div class="outs">${Object.entries(outs).filter(([, v]) => Math.abs(v) > 0.05).map(([r, v]) => `<span>${resIcon(r)}<b class="${v >= 0 ? 'good' : 'bad'}">${sfmt(v)}</b></span>`).join('')}</div>`;
    // 일자리
    h += `<h3>일자리 ${pe.unemployed > 0 ? `<span class="warn small">실업 ${pe.unemployed}</span>` : ''}</h3><div class="jobs">${Object.entries(pe.slots).map(([j, n]) => `<span class="job">${SD.JOBS[j].n} <b>${pe.filled[j] || 0}</b>/${n}</span>`).join('')}</div>`;
    // 구역
    const tot = p.dist.city + p.dist.gen + p.dist.mine + p.dist.farm;
    h += `<h3>구역 <span class="dim small">${tot}/${p.size}</span></h3><div class="dists">`;
    for (const k in SD.DISTRICTS) {
      const D = SD.DISTRICTS[k], cap = k === 'city' ? '' : '/' + p.dcap[SD.DIST_IDX[k]];
      const r = SS.canDistrict(S, p, k) || (!SS.costOk(e, D.cost) ? '자원이 모자랍니다' : null);
      h += `<div class="dist"><div><b>${D.i} ${D.n}</b> <span class="pips">${p.dist[k]}${cap}</span></div><div class="small dim">주거 ${k === 'city' ? 5 + (e.mods.cityHousing || 0) : 2} · ${Object.entries(D.jobs).map(([j, n]) => SD.JOBS[j].n + ' ' + n).join(', ')}</div>
        <button class="btn small ${r ? '' : 'primary'}" data-a="s.dist" data-v="${k}" ${r ? `disabled title="${esc(r)}"` : ''}>+ ${costTxt(D.cost)}</button></div>`;
    }
    h += '</div>';
    // 건물
    const slots = pe.slotsMax, used = p.bld.length + SS.queued(p, 'b');
    h += `<h3>건물 <span class="dim small">${used}/${slots}칸 (인구 5명마다 1칸)</span></h3><div class="blds">`;
    for (const b of p.bld) h += `<div class="bld"><b>${SD.BUILDINGS[b].n}</b><span class="small dim">${SD.BUILDINGS[b].d}</span>${SD.BUILDINGS[b].noBuild ? '' : `<button class="x" data-a="s.demolish" data-v="${b}" title="철거">✕</button>`}</div>`;
    if (used < slots) h += `<button class="bld add" data-a="s.bldmenu">+ 건물 짓기</button>`;
    h += '</div>';
    if (V.bld === p.id) {
      h += `<div class="bmenu">${Object.entries(SD.BUILDINGS).filter(([, B]) => !B.noBuild).map(([k, B]) => {
        const r = SS.canBuilding(S, p, k) || (!SS.costOk(e, B.cost) ? '자원이 모자랍니다' : null);
        if (B.tech && !e.tech[B.tech]) return '';
        return `<button class="bopt" data-a="s.bld" data-v="${k}" ${r ? 'disabled' : ''}><b>${B.n}</b><span class="small">${B.d}</span><span class="small">${costTxt(B.cost)}${B.up && B.up.energy ? ` · 유지 ${resIcon('energy')}${B.up.energy}` : ''}</span>${r ? `<span class="why">${esc(r)}</span>` : ''}</button>`;
      }).join('')}</div>`;
    }
    // 대기열
    if (p.q.length) h += `<h3>건설 중</h3><div class="queue">${p.q.map((it, i) => `<div class="qi"><span>${it.k === 'd' ? SD.DISTRICTS[it.id].n : it.k === 'b' ? SD.BUILDINGS[it.id].n : SD.SHIPS[it.id].n}${it.then ? ' (식민 예정)' : ''}</span>${bar(1 - it.left / it.tot)}<button class="x" data-a="s.cancel" data-v="${i}" title="취소">✕</button></div>`).join('')}</div>`;
    // 조선소
    if (p.bld.includes('shipyard')) h += `<h3>조선소</h3><div class="ships">${shipButtons(p)}</div>`;
    return h;
  }
  function shipButtons(p) {
    const e = P();
    return Object.entries(SD.SHIPS).map(([t, D]) => {
      if (D.tech && !e.tech[D.tech]) return '';
      const r = SS.shipAllowed(S, e, t) || (!SS.costOk(e, D.cost) ? '자원이 모자랍니다' : null);
      const st = D.civ ? '' : `<span class="small dim">공격 ${D.atk} · 선체 ${D.hull} · 지휘 ${D.cmd}</span>`;
      return `<button class="sopt" data-a="s.ship" data-v="${p.id}:${t}" ${r ? `disabled title="${esc(r)}"` : ''}><b>${D.n}</b>${st}<span class="small">${costTxt(D.cost)}</span></button>`;
    }).join('');
  }
  function fleetView() {
    const f = S.fleets.find(x => x.id === V.selF);
    if (!f) return head('함대', '사라졌습니다') + '';
    const st = SS.fleetStats(S, f), civ = SS.isCiv(f), sy = S.sys[f.sys];
    const dest = f.path.length ? S.sys[f.path[f.path.length - 1]].name : null;
    const cnt = {}; for (const s of f.ships) cnt[s.t] = (cnt[s.t] || 0) + 1;
    let h = head(esc(f.n), `${f.mv ? '이동 중' : esc(sy.name)}${dest ? ' → ' + esc(dest) : ''}${f.busy > 0 ? ` · 작업 중 ${f.busy}일` : ''}`);
    const mine = S.fleets.filter(x => x.o === S.player), idx = mine.indexOf(f);
    h += `<div class="cyc"><button class="btn small" data-a="s.fleet" data-v="${mine[(idx - 1 + mine.length) % mine.length].id}">◀</button><span class="small dim">${idx + 1}/${mine.length}</span><button class="btn small" data-a="s.fleet" data-v="${mine[(idx + 1) % mine.length].id}">▶</button><button class="btn small" data-a="s.focus" data-v="${f.sys}">지도에서 보기</button></div>`;
    if (!civ) h += `<div class="kv"><span>전력 <b>${fmt(st.pow)}</b></span><span>공격 ${fmt(st.atk)}</span><span>병력 ${fmt(st.troops)}</span><span>속도 ${SS.fleetSpeed(S, f).toFixed(1)}</span></div>${bar(st.hp / st.maxhp, 'hull')}`;
    h += `<p class="small">${Object.entries(cnt).map(([t, n]) => `${SD.SHIPS[t].n} ${n}`).join(' · ')}</p>`;
    h += `<div class="acts"><button class="btn ${V.mode === 'move' ? 'primary' : ''}" data-a="s.move">➤ 이동${V.mode === 'move' ? ' (성계를 누르세요)' : ''}</button><button class="btn" data-a="s.stop">정지</button>`;
    if (!civ) {
      const capSys = P().cap >= 0 ? S.planets[P().cap].sys : null;
      h += `<button class="btn" data-a="s.merge">합류</button><button class="btn" data-a="s.split" ${f.ships.length < 2 ? 'disabled' : ''}>나누기</button>${capSys != null ? `<button class="btn" data-a="s.home" data-v="${capSys}">수도로</button>` : ''}`;
    } else if (f.ships[0].t === 'science') h += `<button class="btn ${f.auto ? 'primary' : ''}" data-a="s.auto">자동 탐사 ${f.auto ? '켜짐' : '꺼짐'}</button>`;
    h += '</div>';
    // 침공
    if (!civ && !f.mv) {
      const tg = sy.pl.map(id => S.planets[id]).filter(p => p.native || (p.owner >= 0 && p.owner !== S.player && SS.atWar(S, S.player, p.owner)));
      if (tg.length) {
        h += '<h3>침공</h3>';
        for (const p of tg) {
          const G = SS.garrisonOf(S, p), ok = SS.canInvade(S, f, p);
          const cur = f.ord && f.ord.k === 'invade' && f.ord.tgt === p.id;
          h += `<div class="pl"><div class="pli"><b>${esc(p.name)}</b><div class="small">병력 <b class="${st.troops > G ? 'good' : 'bad'}">${fmt(st.troops)}</b> vs 수비 ${fmt(G)}${p.native ? ' · 원시 문명' : ''}</div></div><div class="pla">${cur ? `<span class="info small">포위 중 ${f.siege || 0}/10일</span>` : why(ok ? null : '적 기지·함대를 먼저 무너뜨리세요', '침공', 's.invade', p.id)}</div></div>`;
        }
      }
    }
    if (civ && (f.ord || f.q.length)) {
      const nm = o => ({ survey: '탐사', anom: '이상 현상 조사', outpost: '전초 기지', station: '자원 기지', colonize: '식민', obs: '관찰 기지', move: '이동' }[o.k] || o.k);
      const tgtName = o => o.k === 'survey' || o.k === 'outpost' ? S.sys[o.tgt].name : o.k === 'anom' ? (S.anoms.find(a => a.id === o.tgt) ? S.planets[S.anoms.find(a => a.id === o.tgt).pl].name : '') : o.k === 'move' ? '' : S.planets[o.tgt] ? S.planets[o.tgt].name : '';
      h += `<h3>할 일</h3><ol class="small">${f.ord ? `<li><b>${nm(f.ord)}</b> ${esc(tgtName(f.ord))} (진행 중)</li>` : ''}${f.q.map(o => `<li>${nm(o)} ${esc(tgtName(o))}</li>`).join('')}</ol>`;
    }
    return h;
  }
  function overView() {
    const e = P(), lin = O.G.lin;
    let h = head(esc(e.name), `${e.ethos.map(x => `<span style="color:${SD.ETHOS[x].col}">${SD.ETHOS[x].n}</span>`).join(' · ')} · ${SS.dateStr(S)}`);
    h += `<div class="por-row"><canvas class="por" id="por" width="220" height="130"></canvas><div class="small">
      <p>종족 <b>${esc(lin.name)}</b> · 선호 행성 <b>${SD.PC[e.pref].n}</b></p>
      <p>${SD.ETHOS[e.ethos[0]].n}: ${SD.ETHOS[e.ethos[0]].d}</p><p class="dim">${SD.ETHOS[e.ethos[1]].n}(절반): ${SD.ETHOS[e.ethos[1]].d}</p></div></div>`;
    const sysN = S.sys.filter(s => s.owner === e.id).length, cols = SS.colonies(S, e);
    const rivals = S.emp.filter(o => o.alive && o !== e && o.lord !== e.id).length;
    h += `<h3>승리</h3><div class="kv"><span>은하 지배 <b>${pct(S.domin || 0)}</b>/50%</span><span>남은 경쟁 제국 <b>${rivals}</b></span><span>위기: ${S.crisis.state === 'none' ? `${S.crisis.year}년 무렵` : S.crisis.state === 'active' ? `<b class="bad">진행 중 · 관문 ${S.crisis.gates.length}</b>` : '<b class="good">물리침</b>'}</span></div>${bar((S.domin || 0) / 0.5, 'dom')}`;
    h += `<h3>제국</h3><div class="kv"><span>성계 <b>${sysN}</b></span><span>행성 <b>${cols.length}</b></span><span>인구 <b>${fmt(e.pops || 0)}</b></span><span>함대 전력 <b>${fmt(e.fleetPow)}</b></span>
      <span title="통치 부담이 한도를 넘으면 연구 비용이 오릅니다">통치 ${e.size}/${e.admin}${e.size > e.admin ? ` <b class="warn">연구 +${Math.round((e.size - e.admin) * 0.5)}%</b>` : ''}</span><span>전쟁 피로 ${pct(e.exh)}</span></div>`;
    h += `<h3>정책 <span class="dim small">켜 두면 달마다 권위 1</span></h3><div class="pols">${Object.entries(SD.POLICIES).map(([k, p]) => `<button class="pol ${e.pol[k] ? 'on' : ''}" data-a="s.pol" data-v="${k}"><b>${p.n}</b><span class="small">${p.d}</span></button>`).join('')}</div>`;
    const lt = e.traits;
    if (lt.length) h += `<h3>계보 특성</h3><ul class="traits">${lt.map(t => `<li><b>${t.n}</b> <span class="small dim">${{ cell: '원시 바다', evo: '진화', civ: '문명' }[t.src] || ''}</span><br><span class="small">${t.d}</span></li>`).join('')}</ul>`;
    const cap = S.planets[e.cap];
    if (cap && cap.owner === e.id) h += `<h3>민간선</h3><div class="ships">${['science', 'construct'].map(t => `<button class="sopt" data-a="s.ship" data-v="${cap.id}:${t}" ${SS.costOk(e, SD.SHIPS[t].cost) ? '' : 'disabled'}><b>${SD.SHIPS[t].n} 건조</b><span class="small">보유 ${SS.civShips(S, e, t).length} · ${costTxt(SD.SHIPS[t].cost)}</span></button>`).join('')}</div>`;
    return h;
  }
  function planetsView() {
    const e = P();
    let h = head('행성', `식민지 ${SS.colonies(S, e).length}`);
    h += '<div class="tbl">' + SS.owned(S, e).sort((a, b) => b.pops - a.pops).map(p => {
      const pe = p._e || SS.planetEcon(S, p);
      return `<button class="trow" data-a="s.planet" data-v="${p.id}"><i class="pdot" style="background:${SD.PC[p.cls].col}"></i><b>${esc(p.name)}</b>
        <span class="small">${p.col > 0 ? '건설 중' : `인구 ${p.pops}/${pe.housing} · 안정 <span class="${pe.stab < 35 ? 'bad' : pe.stab >= 60 ? 'good' : ''}">${Math.round(pe.stab)}</span>${pe.unemployed ? ` · <span class="warn">실업 ${pe.unemployed}</span>` : ''}${p.q.length ? ' · 건설 ' + p.q.length : ''}`}</span></button>`;
    }).join('') + '</div>';
    const bit = 1 << S.player;
    const cand = S.planets.filter(p => p.owner < 0 && !p.native && (S.sys[p.sys].surv & bit) && SS.hab(e, p.cls) >= 0.3).map(p => [p, SS.canColonize(S, e, p)]).sort((a, b) => (a[1] ? 1 : 0) - (b[1] ? 1 : 0) || SS.hab(e, b[0].cls) - SS.hab(e, a[0].cls));
    if (cand.length) h += `<h3>개척할 만한 행성</h3><div class="tbl">${cand.slice(0, 14).map(([p, r]) => `<div class="trow2"><button class="lnk" data-a="s.sys" data-v="${p.sys}"><i class="pdot" style="background:${SD.PC[p.cls].col}"></i>${esc(p.name)}</button><span class="small">${SD.PC[p.cls].n} ${p.size} · ${pct(SS.hab(e, p.cls))}</span>${why(r, '식민', 's.colonize', p.id)}</div>`).join('')}</div>`;
    return h;
  }
  function researchView() {
    const e = P();
    let h = head('연구', `통치 부담 ${e.size}/${e.admin}${e.size > e.admin ? ` · 비용 +${Math.round((e.size - e.admin) * 0.5)}%` : ''}`);
    h += '<div class="rcols">';
    for (const b of ['phys', 'soc', 'eng']) {
      const cur = e.cur[b];
      h += `<div class="rcol"><div class="rh" style="--c:${SD.RES[b].c}">${resIcon(b)} <b>${SD.BRANCH[b]}</b> <span class="small">월 ${fmt(e.rsch[b] || 0, 1)}</span>
        <button class="tg ${e.autoR && e.autoR[b] ? 'on' : ''}" data-a="s.autor" data-v="${b}" title="다 끝나면 알아서 고르기">자동</button></div>`;
      if (cur) { const c = SS.techCost(S, e, cur); h += `<div class="rcur"><b>${SS.techName(cur)}</b><span class="small">${SS.techDesc(cur)}</span>${bar(e.prog[b] / c)}<span class="small dim">${fmt(e.prog[b])}/${fmt(c)} · 약 ${Math.max(0, Math.ceil((c - e.prog[b]) / Math.max(0.1, e.rsch[b] || 0)))}개월</span></div>`; }
      else h += `<div class="rcur none">고를 연구 <span class="small dim">(쌓인 진척 ${fmt(e.prog[b])})</span></div>`;
      h += e.opts[b].map(id => { const T = id.startsWith('rep_') ? null : SD.TECHS[id]; return `<button class="rcard ${cur === id ? 'on' : ''}" data-a="s.tech" data-v="${b}:${id}"><span class="tier">${T ? '단계 ' + T.tier : '반복'}</span><b>${SS.techName(id)}</b><span class="small">${SS.techDesc(id)}</span><span class="small dim">${fmt(SS.techCost(S, e, id))}</span></button>`; }).join('');
      const doneN = Object.keys(e.tech).filter(t => SD.TECHS[t].b === b).length;
      h += `<p class="small dim">완료 ${doneN}${e.rep[b] ? ` + 개량 ${e.rep[b]}` : ''}</p></div>`;
    }
    h += '</div>';
    const done = Object.keys(e.tech);
    if (done.length) h += `<details><summary>완료한 기술 ${done.length}</summary><p class="small">${done.map(t => SD.TECHS[t].n).join(' · ')}</p></details>`;
    return h;
  }
  function fleetsView() {
    const e = P();
    const mil = S.fleets.filter(f => f.o === e.id && SS.isMil(f)), civ = S.fleets.filter(f => f.o === e.id && SS.isCiv(f));
    let h = head('함대', `해군 ${e.naval ? e.naval.used + '/' + e.naval.cap : '-'} · 전력 ${fmt(e.fleetPow)}`);
    h += mil.map(f => { const st = SS.fleetStats(S, f); return `<button class="frow" data-a="s.fleet" data-v="${f.id}"><b>${esc(f.n)}</b><span class="small">${f.ships.length}척 · 전력 ${fmt(st.pow)} · ${f.mv || f.path.length ? '→ ' + esc(S.sys[f.path[f.path.length - 1] ?? f.sys].name) : esc(S.sys[f.sys].name)}</span>${bar(st.hp / st.maxhp, 'hull')}</button>`; }).join('') || '<p class="dim">군함이 없습니다.</p>';
    h += `<h3>민간선</h3>` + civ.map(f => `<button class="frow" data-a="s.fleet" data-v="${f.id}"><b>${esc(f.n)}</b><span class="small">${f.busy > 0 ? '작업 중' : f.ord || f.path.length ? '이동 중' : f.auto ? '자동 탐사 대기' : '대기'}${f.q.length ? ' · 할 일 ' + f.q.length : ''} · ${esc(S.sys[f.sys].name)}</span></button>`).join('');
    const ys = SS.yards(S, e);
    if (ys.length) {
      const y = ys.find(p => p.id === V.yard) || ys[0];
      h += `<h3>함선 건조</h3>${ys.length > 1 ? `<div class="chips">${ys.map(p => `<button class="btn small ${p === y ? 'primary' : ''}" data-a="s.yard" data-v="${p.id}">${esc(p.name)}</button>`).join('')}</div>` : `<p class="small dim">${esc(y.name)}</p>`}<div class="ships">${shipButtons(y)}</div>`;
      const q = ys.flatMap(p => p.q.filter(x => x.k === 's').map(x => [p, x]));
      if (q.length) h += `<div class="queue">${q.map(([p, x]) => `<div class="qi"><span>${SD.SHIPS[x.id].n} <span class="dim small">${esc(p.name)}</span></span>${bar(1 - x.left / x.tot)}</div>`).join('')}</div>`;
    }
    return h;
  }
  function relLabel(e) {
    const r = P().rel[e.id];
    if (SS.atWar(S, S.player, e.id)) return '<span class="bad">⚔ 전쟁</span>';
    const tr = Object.keys(SS.TR).filter(k => r.tr[k]).map(k => SS.TR[k].n);
    return (e.lord === S.player ? '<span class="good">종속국</span> ' : P().lord === e.id ? '<span class="warn">종주국</span> ' : '') + (tr.length ? `<span class="good">${tr.join(', ')}</span>` : '<span class="dim">조약 없음</span>');
  }
  function diploView() {
    const me = P();
    let h = head('외교', '');
    const known = S.emp.filter(e => e !== me && me.rel[e.id].contact);
    if (!known.length) h += '<p class="dim">아직 다른 제국과 접촉하지 않았습니다. 탐사선을 보내 은하를 넓게 살피세요.</p>';
    for (const e of known) {
      const op = Math.round(e.rel[S.player].op), ratio = e.fleetPow / Math.max(1, me.fleetPow);
      h += `<button class="erow ${e.alive ? '' : 'dead'}" data-a="s.emp" data-v="${e.id}"><span class="sw big" style="background:${col(e.id)}"></span><div><b>${esc(e.name)}</b>${e.alive ? '' : ' <span class="dim">(멸망)</span>'}
        <div class="small">${e.ethos.map(x => SD.ETHOS[x].n).join('·')} · 우리를 보는 태도 <b class="${op >= 30 ? 'good' : op < 0 ? 'bad' : ''}">${op}</b> · 함대 ${ratio > 1.5 ? '<span class="bad">압도적</span>' : ratio > 1.1 ? '<span class="warn">우세</span>' : ratio > 0.7 ? '비슷' : '<span class="good">열세</span>'}</div>
        <div class="small">${relLabel(e)}</div></div></button>`;
    }
    const wars = S.wars.filter(w => w.att.includes(S.player) || w.def.includes(S.player));
    if (wars.length) h += `<h3>전쟁</h3>${wars.map(w => { const them = w.att.includes(S.player) ? w.def : w.att; return `<div class="box small">상대: ${them.map(x => esc(SS.ename(S, x))).join(', ')} · ${Math.floor((S.day - w.start) / 360)}년째 · 우리 전과 ${w.gain[S.player] || 0} / 상대 전과 ${w.gain[them[0]] || 0}<br>전쟁 피로 우리 ${pct(me.exh)} · 상대 ${pct(S.emp[them[0]].exh)}</div>`; }).join('')}`;
    return h;
  }
  function empireView() {
    const e = S.emp[V.selE], me = P(); if (!e) return '';
    let h = head(`${sw(e.id)}${esc(e.name)}`, `${e.ethos.map(x => SD.ETHOS[x].n).join(' · ')} · 선호 ${SD.PC[e.pref].n} · ${e.traits.map(t => t.n).join(', ')}`, 'diplo');
    h += `<div class="por-row"><canvas class="por" id="por3" width="200" height="120"></canvas><div class="small">
      <p>성계 ${S.sys.filter(s => s.owner === e.id).length} · 행성 ${SS.colonies(S, e).length} · 함대 전력 ${fmt(e.fleetPow)} (우리 ${fmt(me.fleetPow)})</p>
      <p>기술 ${Object.keys(e.tech).length} (우리 ${Object.keys(me.tech).length}) · 전쟁 피로 ${pct(e.exh)}</p><p>${relLabel(e)}</p></div></div>`;
    if (!e.alive) return h + '<p class="dim">멸망한 제국입니다.</p>';
    const parts = SS.opinionParts(S, e.id, S.player);
    h += `<h3>우리를 보는 태도 <b>${Math.round(e.rel[S.player].op)}</b> <span class="dim small">(목표 ${parts.reduce((s, x) => s + x[1], 0)})</span></h3><ul class="parts">${parts.map(([n, v]) => `<li><span>${n}</span><b class="${v >= 0 ? 'good' : 'bad'}">${v >= 0 ? '+' : ''}${Math.round(v)}</b></li>`).join('')}</ul>`;
    const war = SS.warOf(S, S.player, e.id);
    if (war) {
      h += '<h3>강화</h3>';
      for (const t of ['status', 'subject']) {
        const a = SS.peaceAcceptance(S, war, S.player, t);
        h += `<div class="treaty"><div><b>${t === 'status' ? '현상 유지 강화' : '종속 요구'}</b> <span class="small ${a.score >= 0 ? 'good' : 'bad'}">수락 점수 ${a.score}</span><div class="small dim">${a.parts.map(([n, v]) => `${n} ${v >= 0 ? '+' : ''}${v}`).join(' · ')}</div></div><button class="btn small ${a.score >= 0 ? 'primary' : ''}" data-a="s.peace" data-v="${war.id}:${t}">제안</button></div>`;
      }
      return h;
    }
    h += '<h3>조약</h3>';
    for (const k of Object.keys(SS.TR)) {
      const has = me.rel[e.id].tr[k];
      if (has) { h += `<div class="treaty"><div><b>${SS.TR[k].n}</b> <span class="good small">맺음</span></div><button class="btn small ghost" data-a="s.break" data-v="${e.id}:${k}">파기</button></div>`; continue; }
      const a = SS.acceptance(S, S.player, e.id, k);
      h += `<div class="treaty"><div><b>${SS.TR[k].n}</b> <span class="small ${a.score >= 0 ? 'good' : 'bad'}">수락 점수 ${a.score}</span><div class="small dim">${a.parts.map(([n, v]) => `${n} ${v >= 0 ? '+' : ''}${v}`).join(' · ')}</div></div><button class="btn small ${a.score >= 0 ? 'primary' : ''}" data-a="s.treaty" data-v="${e.id}:${k}">제안</button></div>`;
    }
    const gc = SS.giftCost(S), dw = SS.canDeclare(S, S.player, e.id);
    h += `<div class="acts"><button class="btn" data-a="s.gift" data-v="${e.id}" ${me.res.energy >= gc ? '' : 'disabled'}>선물 ${resIcon('energy')}${gc}</button>
      <button class="btn danger" data-a="s.war" data-v="${e.id}" ${dw ? `disabled title="${esc(dw)}"` : ''}>선전 포고 ${resIcon('authority')}${SS.warCost(S, me)}</button></div>${dw ? `<p class="why">${esc(dw)}</p>` : ''}`;
    return h;
  }
  function logView() {
    return head('기록', '') + `<div class="slog">${S.log.slice(0, 120).map(l => `<p class="${l.cls}" ${l.sys >= 0 ? `data-a="s.focus" data-v="${l.sys}"` : ''}><span class="dim">${1 + Math.floor(l.d / 360)}.${1 + Math.floor(l.d % 360 / 30)}</span> ${l.m}</p>`).join('')}</div>`;
  }

  function renderAll() {
    if (!S) return;
    renderTop();
    patch($('#sNav'), navHtml());
    const pn = $('#sPanel');
    if (V.view) {
      pn.hidden = false;
      patch(pn, panelHtml());
      const pc = $('#por'); if (pc && !pc._d) { pc._d = 1; drawPortrait(pc); }
      const pc3 = $('#por3'); if (pc3 && pc3._d !== V.selE) { pc3._d = V.selE; drawAlien(pc3, S.emp[V.selE]); }
    } else pn.hidden = true;
    $('#sHint').hidden = V.mode !== 'move';
  }
  function drawPortrait(c) {
    const g2 = c.getContext('2d'), lin = O.G.lin;
    const gr = g2.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, '#1b2140'); gr.addColorStop(1, '#0a0d1c');
    g2.fillStyle = gr; g2.fillRect(0, 0, c.width, c.height);
    if (lin.evo && lin.evo.length) EVO.drawCreature(g2, c.width / 2, c.height * 0.55, c.height * 0.55, lin.evo, lin.hue, 1.2);
    else CELL.drawCell(g2, c.width / 2, c.height / 2, c.height * 0.3, 0, { hue: lin.hue, parts: lin.cellParts || {}, seed: 1 }, 1);
  }
  function drawAlien(c, e) {
    if (!c || !e) return;
    const g2 = c.getContext('2d');
    const gr = g2.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, '#1b2140'); gr.addColorStop(1, '#0a0d1c');
    g2.fillStyle = gr; g2.fillRect(0, 0, c.width, c.height);
    const r = mkRng(e.id * 977 + S.seed);
    const pool = ['spine', 'fin2', 'lungs', 'limbs', 'grasp', 'thumb', 'brain', 'bigbrain', 'fur', 'scales', 'shell', 'biolum', 'camo', 'fangs', 'tentacles', 'fine_tent', 'big', 'eyes2', 'cortex', 'runner'];
    const tr = pool.filter(() => r() < 0.5);
    if (SD.PC[e.pref].g !== 'wet' || r() < 0.6) tr.push('lungs', 'limbs');
    EVO.drawCreature(g2, c.width / 2, c.height * 0.55, c.height * 0.55, tr, e.hue, 1.2);
  }

  /* ── 키 ── */
  function onKey(ev) {
    if (UI.modalOpen || !S) return;
    if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA') return;
    if (ev.key === ' ') { setSpeed(V.speed ? 0 : (V.lastSpeed || 1)); if (V.speed) V.lastSpeed = V.speed; ev.preventDefault(); }
    else if (/^[1-4]$/.test(ev.key)) { setSpeed(+ev.key); V.lastSpeed = +ev.key; }
    else if (ev.key === 'Escape') { if (V.mode) V.mode = null; else V.view = null; renderAll(); }
  }

  function finish() {
    const lin = O.G.lin, e = P();
    const sysN = S.sys.filter(s => s.owner === e.id).length;
    const outcome = S.lost ? `그러나 ${SS.year(S)}년, 제국은 무너졌다.` : S.won === 'domination' ? '은하 성계의 절반을 지배하며 은하의 주인이 되었다.' : S.won === 'conquest' ? '맞설 제국이 하나도 남지 않았다.' : S.won === 'crisis' ? `${SD.CRISIS.n}을(를) 물리쳐 은하를 지켜 냈다.` : '은하의 한 자리를 지켰다.';
    UI._close = null; UI.close();
    O.complete('space', {
      title: '은하의 시대',
      text: `${esc(e.name)}은(는) 은하력 ${SS.year(S)}년까지 성계 ${sysN}곳, 행성 ${SS.colonies(S, e).length}곳, 인구 ${fmt(e.pops || 0)}을(를) 거느렸고 기술 ${Object.keys(e.tech).length}가지를 익혔다. ${outcome}`,
      gains: [],
    });
  }

  /* ── 클릭 ── */
  function act(a, el) {
    const v = el.dataset.v, e = S ? P() : null;
    const err = r => { if (r) UI.toast(r, 'bad'); dirty = true; renderAll(); };
    switch (a) {
      case 's.opt': el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
      case 's.start': startGame(); break;
      case 's.go': UI.close(); setSpeed(1); break;
      case 's.speed': setSpeed(+v); if (+v) V.lastSpeed = +v; break;
      case 's.view': V.view = V.view === v && !['diplo'].includes(v) ? null : v; V.mode = null; renderAll(); break;
      case 's.close': V.view = null; V.mode = null; V.selF = null; renderAll(); break;
      case 's.sys': V.sel = +v; V.view = 'sys'; center(+v); renderAll(); break;
      case 's.focus': center(+v, true); V.sel = +v; if (innerWidth < 760) V.view = 'sys'; renderAll(); break;
      case 's.planet': V.selP = +v; V.view = 'planet'; V.bld = null; renderAll(); break;
      case 's.fleet': openFleet(+v); break;
      case 's.emp': UI.close(); V.selE = +v; V.view = 'empire'; renderAll(); break;
      case 's.survey': err(SS.cmdSurvey(S, e, +v)); break;
      case 's.outpost': err(SS.cmdOutpost(S, e, +v)); break;
      case 's.station': err(SS.cmdStation(S, e, S.planets[+v])); break;
      case 's.colonize': { const r = SS.cmdColonize(S, e, S.planets[+v]); err(r); if (!r) UI.toast('조선소에서 식민선을 건조합니다. 완성되면 스스로 날아갑니다'); break; }
      case 's.observe': err(SS.cmdObserve(S, e, S.planets[+v])); break;
      case 's.uplift': err(SS.cmdUplift(S, e, S.planets[+v])); break;
      case 's.anom': err(SS.cmdAnom(S, e, +v)); break;
      case 's.sbup': err(SS.upgradeStarbase(S, S.sys[+v])); break;
      case 's.dist': err(SS.buildDistrict(S, S.planets[V.selP], v)); break;
      case 's.bldmenu': V.bld = V.bld === V.selP ? null : V.selP; renderAll(); break;
      case 's.bld': { const r = SS.buildBuilding(S, S.planets[V.selP], v); if (!r) V.bld = null; err(r); break; }
      case 's.demolish': UI.confirm('철거', `${SD.BUILDINGS[v].n}을(를) 철거할까요? 비용은 돌려받지 못합니다.`, '철거', () => { SS.demolish(S, S.planets[V.selP], v); renderAll(); }, { danger: true }); break;
      case 's.cancel': SS.cancelQ(S, S.planets[V.selP], +v); renderAll(); break;
      case 's.ship': { const [pid, t] = v.split(':'); err(SS.buildShip(S, S.planets[+pid], t)); break; }
      case 's.yard': V.yard = +v; renderAll(); break;
      case 's.move': V.mode = V.mode === 'move' ? null : 'move'; renderAll(); if (V.mode && innerWidth < 760) UI.toast('지도에서 목적지 성계를 누르세요'); break;
      case 's.stop': { const f = S.fleets.find(x => x.id === V.selF); if (f && !f.busy) { if (f.mv) { f.path = [f.mv.to]; } else f.path = []; f.ord = null; f.q = []; f.auto = false; } renderAll(); break; }
      case 's.merge': { const f = S.fleets.find(x => x.id === V.selF); if (f) { const n = SS.mergeHere(S, f); UI.toast(n ? `${n}개 함대를 합쳤습니다` : '같은 성계에 합칠 함대가 없습니다'); } renderAll(); break; }
      case 's.split': { const f = S.fleets.find(x => x.id === V.selF); if (f) { const g2 = SS.splitFleet(S, f); if (g2) openFleet(g2.id); } break; }
      case 's.home': { const f = S.fleets.find(x => x.id === V.selF); if (f) err(SS.moveFleet(S, f, +v)); break; }
      case 's.sendhere': { const f = S.fleets.find(x => x.id === +v); if (f) { const r = SS.moveFleet(S, f, V.sel); if (!r) UI.toast(`${f.n} → ${S.sys[V.sel].name}`); err(r); } break; }
      case 's.auto': { const f = S.fleets.find(x => x.id === V.selF); if (f) { f.auto = !f.auto; } renderAll(); break; }
      case 's.invade': { const f = S.fleets.find(x => x.id === V.selF); if (f) err(SS.invade(S, f, S.planets[+v])); break; }
      case 's.tech': { const [b, id] = v.split(':'); SS.chooseTech(S, e, b, id); renderAll(); break; }
      case 's.autor': { e.autoR = e.autoR || {}; e.autoR[v] = !e.autoR[v]; if (e.autoR[v] && !e.cur[v]) SS.chooseTech(S, e, v, e.opts[v][0]); renderAll(); break; }
      case 's.pol': { if (!e.pol[v] && e.res.authority < 1) return err('권위가 모자랍니다'); e.pol[v] = !e.pol[v]; SS.recalcMods(S, e); renderAll(); break; }
      case 's.treaty': { const [id, k] = v.split(':'); const r = SS.proposeTreaty(S, S.player, +id, k); if (!r) UI.toast(`${SS.TR[k].n}을(를) 맺었습니다`, 'good'); err(r); break; }
      case 's.break': { const [id, k] = v.split(':'); UI.confirm('조약 파기', `${SS.TR[k].n}을(를) 파기하면 상대의 호감이 크게 떨어집니다.`, '파기', () => { SS.breakTreaty(S, S.player, +id, k); renderAll(); }, { danger: true }); break; }
      case 's.gift': err(SS.gift(S, S.player, +v)); break;
      case 's.war': UI.confirm('선전 포고', `<b>${esc(S.emp[+v].name)}</b>에 전쟁을 선포할까요? 그들과 방위 조약을 맺은 제국도 참전합니다.`, '선전 포고', () => { const r = SS.declareWar(S, S.player, +v); if (r) UI.toast(r, 'bad'); handleNotes(); renderAll(); }, { danger: true }); break;
      case 's.peace': { const [wid, t] = v.split(':'); const w = S.wars.find(x => x.id === +wid); if (!w) return; const r = SS.proposePeace(S, w, S.player, t); if (!r) { UI.toast('강화가 이루어졌습니다', 'good'); handleNotes(); } err(r); break; }
      case 's.offer': { if (v !== 'no') { const [, id, k] = v.split(':'); SS.setTreaty(S, +id, S.player, k, true); } UI.close(); renderAll(); break; }
      case 's.peaceans': { if (v !== 'no') { const w = S.wars.find(x => x.id === +v); if (w) SS.endWar(S, w, 'status'); } UI.close(); handleNotes(); renderAll(); break; }
      case 's.finish': finish(); break;
      case 's.res': {
        const r = v, inc = e.inc[r] || 0, ex = e.exp[r] || 0;
        const rows = SS.colonies(S, e).map(p => { const pe = p._e || SS.planetEcon(S, p); return [p, (pe.out[r] || 0) - (pe.inp[r] || 0) - (pe.up[r] || 0)]; }).filter(x => Math.abs(x[1]) > 0.05).sort((a, b) => b[1] - a[1]);
        UI.modal(`<h2>${resIcon(r)} ${SD.RES[r].n}</h2><div class="mbody"><p>보유 <b>${fmt(e.res[r])}</b> · 수입 <b class="good">${fmt(inc, 1)}</b> · 지출 <b class="bad">${fmt(ex, 1)}</b> (월)</p>
          ${rows.length ? `<ul class="parts">${rows.slice(0, 12).map(([p, x]) => `<li><span>${esc(p.name)}</span><b class="${x >= 0 ? 'good' : 'bad'}">${sfmt(x)}</b></li>`).join('')}</ul>` : ''}
          <p class="small dim">${{ energy: '함선·기지·건물 유지비로 나갑니다. 모자라면 생산이 줄고 안정도가 떨어집니다.', minerals: '구역·건물·민간선을 짓는 데 씁니다. 제련소가 합금으로 바꿉니다.', food: '인구 1명이 달마다 1씩 먹습니다. 모자라면 인구가 줄고 안정도가 떨어집니다.', alloys: '군함과 기지, 전초 기지에 씁니다.', authority: '전초 기지·정책·선전 포고·계몽에 씁니다. 행정 수도와 관료가 만듭니다.' }[r]}</p></div>`);
        break;
      }
    }
  }

  return {
    enter() {
      $('#app').innerHTML = `<div class="stage space" id="space"><canvas id="gx"></canvas>
        <header class="s-top" id="sTop"></header><nav class="s-nav" id="sNav"></nav>
        <aside class="s-panel" id="sPanel" hidden></aside>
        <div class="s-hint" id="sHint" hidden>➤ 목적지 성계를 누르세요 <button class="btn small" data-a="s.move">취소</button></div></div>`;
      cv = $('#gx'); g = cv.getContext('2d');
      bindMap();
      addEventListener('keydown', onKey);
      V.speed = 0;
      raf = requestAnimationFrame(loop);
      if (!O.G.space) { S = null; setupDialog(); }
      else { S = O.G.space; afterLoad(); focusCapital(1.15); UI.toast('일시 정지 상태입니다. ▶ 또는 스페이스로 시작하세요'); }
    },
    leave() { cancelAnimationFrame(raf); removeEventListener('keydown', onKey); },
    beforeSave() {
      if (!S) return;
      for (const p of S.planets) delete p._e;
      delete S.vis;
      S.notes = [];
      setTimeout(() => { if (S) for (const p of S.planets) if (p.owner >= 0) p._e = SS.planetEcon(S, p); }, 0);
    },
    pause(on) { if (on) setSpeed(0); },
    act,
    quick() { },
  };
})();
O.stages.space = SPACE;
