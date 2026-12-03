'use strict';
/* 노바 — 화면: 제목·새 게임, 은하 지도(끌기·확대·누르기), 자원 막대, 메뉴, 성계·함대·연구·영웅·외교·정책·기록 창, 전투(전술 선택·재생), 턴 종료 */
const APP = (() => {
  const KEY = 'nova-save-v1';
  let S = null, cv, g, raf = 0, busy = false, dirty = true;
  const V = { view: null, sel: null, selF: null, selE: null, cam: { x: 0, y: 0, z: 0.4 }, hits: [], bmenu: false, wpn: null };
  let terr = null, terrVer = -1, bgCv = null, sprites = {};
  const P = () => S.emp[0];
  const col = (o, a = 1) => o < 0 ? `rgba(160,170,190,${a})` : `hsla(${S.emp[o].hue},75%,62%,${a})`;
  const ri = r => `<i class="ri" style="color:${D.RES[r].c}">${D.RES[r].i}</i>`;
  const sw = o => `<span class="sw" style="background:${col(o)}"></span>`;
  const sv = (n, d = 0) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n), d);

  /* ── 저장 ── */
  function save(quiet) { if (!S) return; try { const vis = S.vis; delete S.vis; for (const sy of S.sys) delete sy._y; localStorage.setItem(KEY, JSON.stringify(S)); S.vis = vis; if (!quiet) UI.toast('저장했습니다'); } catch (e) { UI.toast('저장하지 못했습니다', 'bad'); } }
  function load() { try { const r = localStorage.getItem(KEY); const s = r && JSON.parse(r); return s && s.v === 1 ? s : null; } catch (e) { return null; } }

  /* ── 제목 ── */
  function title() {
    cancelAnimationFrame(raf); S = null;
    document.body.dataset.stage = 'title';
    const has = !!load();
    $('#app').innerHTML = `<div class="title"><canvas id="bg"></canvas><div class="title-in">
      <div class="logo"><span>✦</span></div><h1>노바</h1><p class="sub">은하의 계승자 — 턴제 우주 전략</p>
      <div class="tbtns">${has ? '<button class="btn primary big" data-a="continue">이어하기</button>' : ''}
        <button class="btn ${has ? '' : 'primary'} big" data-a="new">새 게임</button>
        <button class="btn ghost" data-a="import">불러오기</button><button class="btn ghost" data-a="help">도움말</button></div>
      <ul class="feat"><li>세력 6종 · 성계마다 생산 대기열</li><li>4분면 × 5시대 기술 바퀴 60개</li><li>전술 카드를 고르는 3단계 함대 전투</li><li>영웅·소수 문명·외교·정책</li><li>과학·경제·확장·정복·점수 승리</li></ul>
      <p class="foot dim">기록은 이 브라우저에만 저장됩니다.</p></div></div>`;
    starfield($('#bg'));
  }
  function starfield(c) {
    const r = mkRng(5), pts = Array.from({ length: 300 }, () => [r(), r(), r()]);
    const loop = t => {
      if (!c.isConnected) return;
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const gr = x.createRadialGradient(w * 0.6, h * 0.35, 0, w * 0.6, h * 0.35, Math.max(w, h));
      gr.addColorStop(0, '#26193f'); gr.addColorStop(0.5, '#0b0c1c'); gr.addColorStop(1, '#04050b'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      for (const [a, b, z] of pts) { x.fillStyle = `rgba(255,255,255,${(0.2 + z * 0.6) * (0.7 + 0.3 * Math.sin(t / 700 + a * 40))})`; x.fillRect(((a + t * 0.000003 * (z + 0.2)) % 1) * w, b * h, 0.6 + z * 1.4, 0.6 + z * 1.4); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  function newDialog() {
    UI.modal(`<h2>새 게임</h2><div class="mbody">
      <div class="facs">${Object.entries(D.FACTIONS).map(([k, F], i) => `<button class="fac ${i === 0 ? 'on' : ''}" data-a="pickfac" data-v="${k}" style="--h:${F.hue}"><b>${F.n}</b><span>${F.d}</span><span class="dim small">고향: ${D.PLANETS[F.home].n}</span></button>`).join('')}</div>
      <div class="opt"><span>은하 크기</span><div class="seg">${[['small', '작음 40'], ['medium', '보통 70'], ['large', '큼 110']].map(([k, n]) => `<button data-a="seg" data-k="size" data-v="${k}" class="${k === 'medium' ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div class="opt"><span>경쟁 세력</span><div class="seg">${[2, 4, 6].map(n => `<button data-a="seg" data-k="ai" data-v="${n}" class="${n === 4 ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div class="opt"><span>난이도</span><div class="seg">${[['0.85', '쉬움'], ['1', '보통'], ['1.25', '어려움']].map(([k, n]) => `<button data-a="seg" data-k="diff" data-v="${k}" class="${k === '1' ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    </div><div class="mbtns"><button class="btn ghost" data-a="ui.close">취소</button><button class="btn primary" data-a="start">은하 생성 ▶</button></div>`, { cls: 'wide' });
  }
  function start() {
    const o = { fac: ($('.fac.on') || {}).dataset?.v || 'aurel' };
    document.querySelectorAll('.seg button.on').forEach(b => { o[b.dataset.k] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; });
    UI.close();
    S = GEN.generate({ fac: o.fac, size: o.size || 'medium', ai: o.ai || 4, diff: o.diff || 1 });
    enterGame();
    const F = D.FACTIONS[P().fac];
    UI.modal(`<h2>${F.n}</h2><div class="mbody"><p>${F.d}</p><ul class="small">
      <li>성계를 눌러 <b>생산 대기열</b>을 채우세요. 같은 성계의 다른 행성에 <b>정착</b>하거나 시설·함선을 만듭니다.</li>
      <li><b>식민선</b>을 고르고 빈 성계를 누르면 그곳으로 가서 전초 기지를 세웁니다. 몇 턴 뒤 식민지가 됩니다.</li>
      <li>성계가 많아질수록 <b>만족도</b>가 떨어집니다. 사치 자원·여가 돔·정책으로 메우세요. 만족도가 낮으면 모든 산출이 줄어듭니다.</li>
      <li><b>연구</b>는 군사·과학·경제·확장 네 분면의 기술 바퀴에서 고릅니다. 한 시대의 기술을 ${D.ERA_NEED}개 익히면 다음 시대가 열립니다.</li>
      <li>전투가 벌어지면 <b>전술 카드</b>를 고릅니다. 장거리·중거리·근접 세 단계로 싸우며 카드끼리 서로 상성이 있습니다.</li>
      <li>승리: 차원 관문 완성(과학) · 크레딧 ${fmt(NOVA.econTarget(S))} 벌기(경제) · 성계 55% 차지(확장) · 다른 세력 정복 · ${S.maxTurn}턴 최고 점수.</li></ul></div>
      <div class="mbtns"><button class="btn primary" data-a="ui.close">시작</button></div>`);
  }
  function enterGame() {
    cancelAnimationFrame(raf);
    document.body.dataset.stage = 'game';
    $('#app').innerHTML = `<div class="game"><canvas id="gx"></canvas><header id="top"></header><nav id="nav"></nav><aside id="panel" hidden></aside>
      <div id="endw"><button id="endBtn" class="endbtn" data-a="end"></button></div><div id="hint" hidden></div></div>`;
    cv = $('#gx'); g = cv.getContext('2d');
    NOVA.recalc(S);
    terrVer = -1; bgCv = null; V.view = null; V.sel = null; V.selF = null;
    bindMap();
    focus(S.emp[0].cap, 2.4);
    raf = requestAnimationFrame(loop);
    renderAll();
  }
  function focus(sysId, zf) { const sy = S.sys[sysId]; V.cam.x = sy.x; V.cam.y = sy.y; if (zf) V.cam.z = Math.min(cv.clientWidth, cv.clientHeight) / (2.2 * S.R) * zf; }

  /* ── 지도 ── */
  function hsl(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0) * 255, f(8) * 255, f(4) * 255]; }
  function buildTerr() {
    const N = 380, R = S.R * 1.1, step = 2 * R / N;
    let nn = 0; for (const a of S.sys) { let b = 1e9; for (const c of S.sys) if (c !== a) b = Math.min(b, Math.hypot(a.x - c.x, a.y - c.y)); nn += b; }
    const rad = nn / S.sys.length * 1.4, grid = new Map();
    for (const sy of S.sys) { const k = Math.floor(sy.x / rad) + ',' + Math.floor(sy.y / rad); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(sy); }
    const own = new Int16Array(N * N).fill(-1);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = -R + (x + 0.5) * step, wy = -R + (y + 0.5) * step, cx = Math.floor(wx / rad), cy = Math.floor(wy / rad);
      let best = null, bd = rad * rad;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = grid.get((cx + i) + ',' + (cy + j)); if (L) for (const sy of L) { const d = (sy.x - wx) ** 2 + (sy.y - wy) ** 2; if (d < bd) { bd = d; best = sy; } } }
      if (best) own[y * N + x] = best.owner >= 0 ? best.owner : best.minor ? 99 : -1;
    }
    const c = document.createElement('canvas'); c.width = c.height = N;
    const cg = c.getContext('2d'), im = cg.createImageData(N, N), d = im.data;
    const cols = S.emp.map(e => hsl(e.hue, 70, 52));
    for (let i = 0; i < N * N; i++) {
      const o = own[i]; if (o < 0) continue;
      const x = i % N, edge = x === 0 || x === N - 1 || i < N || i >= N * N - N || own[i - 1] !== o || own[i + 1] !== o || own[i - N] !== o || own[i + N] !== o;
      const [r, gg, b] = o === 99 ? [200, 200, 160] : cols[o];
      d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = o === 99 ? (edge ? 120 : 18) : edge ? 220 : 48;
    }
    cg.putImageData(im, 0, 0);
    terr = { c, R }; terrVer = S.ver;
  }
  function buildBg() {
    const N = 1024, R = S.R * 1.25, c = document.createElement('canvas'); c.width = c.height = N;
    const cg = c.getContext('2d'), r = mkRng(S.seed + 3), W = x => (x + R) / (2 * R) * N;
    const core = cg.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N * 0.45);
    core.addColorStop(0, 'rgba(255,225,190,.32)'); core.addColorStop(0.15, 'rgba(190,150,255,.13)'); core.addColorStop(1, 'rgba(0,0,0,0)');
    cg.fillStyle = core; cg.fillRect(0, 0, N, N);
    for (let k = 0; k < 12; k++) { const a = r() * 6.28, dd = (0.2 + r() * 0.7) * S.R, x = W(Math.cos(a) * dd), y = W(Math.sin(a) * dd), rr = N * (0.05 + r() * 0.12), h = pick([200, 260, 300, 180, 20], r); const ng = cg.createRadialGradient(x, y, 0, x, y, rr); ng.addColorStop(0, `hsla(${h},70%,55%,.11)`); ng.addColorStop(1, 'rgba(0,0,0,0)'); cg.fillStyle = ng; cg.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let k = 0; k < 2400; k++) { const a = r() * 6.28, dd = Math.pow(r(), 0.6) * S.R * 1.15; cg.fillStyle = `rgba(220,225,255,${0.1 + r() * 0.35})`; cg.fillRect(W(Math.cos(a) * dd), W(Math.sin(a) * dd), r() < 0.1 ? 1.6 : 0.9, r() < 0.1 ? 1.6 : 0.9); }
    bgCv = { c, R };
  }
  function sprite(color) {
    if (sprites[color]) return sprites[color];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const cg = c.getContext('2d'), gr = cg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.13, color); gr.addColorStop(0.36, color + '55'); gr.addColorStop(1, color + '00');
    cg.fillStyle = gr; cg.fillRect(0, 0, 64, 64);
    return (sprites[color] = c);
  }
  const W2S = (x, y) => [cv.clientWidth / 2 + (x - V.cam.x) * V.cam.z, cv.clientHeight / 2 + (y - V.cam.y) * V.cam.z];
  const known = sy => sy.known & 1;
  const seen = sysId => S.vis && S.vis[0] && S.vis[0][sysId];
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (!S || !cv) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#04050b'; g.fillRect(0, 0, w, h);
    const z = V.cam.z;
    if (!bgCv) buildBg();
    let [x0, y0] = W2S(-bgCv.R, -bgCv.R); g.drawImage(bgCv.c, x0, y0, bgCv.R * 2 * z, bgCv.R * 2 * z);
    if (terrVer !== S.ver || !terr) buildTerr();
    [x0, y0] = W2S(-terr.R, -terr.R); g.drawImage(terr.c, x0, y0, terr.R * 2 * z, terr.R * 2 * z);
    g.lineWidth = Math.max(0.7, Math.min(1.8, z * 2.2));
    for (const a of S.sys) for (const b of a.lanes) {
      if (b < a.id) continue; const B = S.sys[b];
      const [x1, y1] = W2S(a.x, a.y), [x2, y2] = W2S(B.x, B.y);
      g.strokeStyle = a.owner >= 0 && a.owner === B.owner ? col(a.owner, 0.5) : (known(a) || known(B)) ? 'rgba(140,165,220,.3)' : 'rgba(110,125,170,.13)';
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    const sf = V.selF != null ? S.fleets.find(f => f.id === V.selF) : null;
    if (sf && sf.path.length) {
      g.setLineDash([6, 5]); g.strokeStyle = 'rgba(120,255,170,.85)'; g.lineWidth = 2;
      let [x, y] = W2S(S.sys[sf.sys].x, S.sys[sf.sys].y); g.beginPath(); g.moveTo(x, y);
      const sp = NOVA.speed(S, sf);
      sf.path.forEach((id, i) => { [x, y] = W2S(S.sys[id].x, S.sys[id].y); g.lineTo(x, y); });
      g.stroke(); g.setLineDash([]);
      sf.path.forEach((id, i) => { if ((i + 1) % sp === 0 || i === sf.path.length - 1) { const [px, py] = W2S(S.sys[id].x, S.sys[id].y); g.fillStyle = '#7dffb0'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(Math.ceil((i + 1) / sp) + '턴', px, py - 18); } });
    }
    const sr = clamp(z * 11, 3, 11);
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (const sy of S.sys) {
      const [x, y] = W2S(sy.x, sy.y);
      if (x < -50 || y < -50 || x > w + 50 || y > h + 50) continue;
      const k = known(sy), s = sr * 3.2;
      g.globalAlpha = k ? 1 : 0.4;
      g.drawImage(sprite(GEN.STARS[sy.star]), x - s, y - s, s * 2, s * 2);
      g.globalAlpha = 1;
      if (sy.owner >= 0) { g.strokeStyle = col(sy.owner); g.lineWidth = 2; g.beginPath(); g.arc(x, y, sr + 4, 0, 6.28); if (sy.outpost > 0) g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]); if (sy.cap) { g.fillStyle = col(sy.owner); g.font = `${Math.round(sr + 6)}px sans-serif`; g.fillText('♛', x, y - sr - 18 - 4); } }
      if (sy.minor && k) { g.strokeStyle = '#f4e3b0'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, sr + 4, 0, 6.28); g.stroke(); }
      if (k) {
        let i = 0;
        for (const id of sy.pl) { const p = S.planets[id]; g.fillStyle = D.PLANETS[p.t].col; g.globalAlpha = p.col ? 1 : 0.45; g.beginPath(); g.arc(x - (sy.pl.length - 1) * 3.5 + i * 7, y + sr + 5, p.col ? 2.8 : 2, 0, 6.28); g.fill(); i++; }
        g.globalAlpha = 1;
      }
      if (sy.siege && seen(sy.id)) { g.fillStyle = `rgba(255,110,80,${0.6 + 0.4 * Math.sin(t / 150)})`; g.font = '14px sans-serif'; g.fillText('⚔', x + sr + 8, y - sr - 10); }
      if (V.sel === sy.id) { g.strokeStyle = `rgba(255,230,120,${0.7 + 0.3 * Math.sin(t / 220)})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, sr + 10, 0, 6.28); g.stroke(); }
      if (z * 60 > 14 || sy.owner === 0) {
        g.font = `${sy.owner >= 0 ? 600 : 400} ${clamp(Math.round(z * 18), 10, 13)}px "IBM Plex Sans KR",sans-serif`;
        const ty = y + sr + 11;
        g.fillStyle = 'rgba(0,0,0,.75)'; g.fillText(sy.name, x + 1, ty + 1);
        g.fillStyle = sy.owner >= 0 ? col(sy.owner) : sy.minor && k ? '#f4e3b0' : k ? '#d2d8ea' : '#7a8297'; g.fillText(sy.name, x, ty);
      }
    }
    V.hits = [];
    const stack = {};
    for (const f of S.fleets) {
      if (f.o !== 0 && !seen(f.sys)) continue;
      const sy = S.sys[f.sys]; let [x, y] = W2S(sy.x, sy.y);
      const k = stack[f.sys] = (stack[f.sys] || 0) + 1, a = -2.4 + k * 0.7;
      x += Math.cos(a) * (sr + 14); y += Math.sin(a) * (sr + 14);
      const civ = NOVA.isCiv(f), sz = civ ? 5.5 : clamp(6 + f.ships.length * 0.8, 7, 13);
      g.save(); g.translate(x, y);
      if (f.path.length) { const n = S.sys[f.path[0]]; g.rotate(Math.atan2(n.y - sy.y, n.x - sy.x)); } else g.rotate(-Math.PI / 2);
      g.fillStyle = col(f.o); g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 1.3; g.beginPath();
      if (civ) { g.moveTo(sz, 0); g.lineTo(0, sz * 0.7); g.lineTo(-sz, 0); g.lineTo(0, -sz * 0.7); } else { g.moveTo(sz, 0); g.lineTo(-sz * 0.8, sz * 0.75); g.lineTo(-sz * 0.35, 0); g.lineTo(-sz * 0.8, -sz * 0.75); }
      g.closePath(); g.fill(); g.stroke(); g.restore();
      if (f.hero >= 0) { g.fillStyle = '#ffd45c'; g.font = '10px sans-serif'; g.fillText('★', x, y - sz - 11); }
      if (!civ && z > 0.55) { g.font = '10px sans-serif'; g.fillStyle = col(f.o); g.textAlign = 'left'; g.fillText(f.ships.length, x + sz + 2, y - 5); g.textAlign = 'center'; }
      if (V.selF === f.id) { g.strokeStyle = '#7dffb0'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, sz + 5, 0, 6.28); g.stroke(); }
      V.hits.push({ x, y, f });
    }
  }
  function bindMap() {
    const ptrs = new Map(); let drag = null, pinch = null, moved = 0;
    cv.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (x) { } if (ptrs.size === 1) { drag = { x: e.clientX, y: e.clientY, cx: V.cam.x, cy: V.cam.y }; moved = 0; } else { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: V.cam.z }; moved = 99; } });
    cv.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size >= 2) { const [a, b] = [...ptrs.values()]; zoom(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy)); if (moved > 6) { V.cam.x = clamp(drag.cx - dx / V.cam.z, -S.R * 1.1, S.R * 1.1); V.cam.y = clamp(drag.cy - dy / V.cam.z, -S.R * 1.1, S.R * 1.1); } }
    });
    const up = e => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) { if (drag && moved <= 6) tap(e); drag = null; } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = pinch = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoom(V.cam.z * Math.pow(1.0015, -e.deltaY), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  }
  function zoom(z, sx, sy) {
    const r = cv.getBoundingClientRect(), min = Math.min(r.width, r.height) / (2.6 * S.R);
    z = clamp(z, min, min * 12);
    const wx = V.cam.x + (sx - r.width / 2) / V.cam.z, wy = V.cam.y + (sy - r.height / 2) / V.cam.z;
    V.cam.z = z; V.cam.x = wx - (sx - r.width / 2) / z; V.cam.y = wy - (sy - r.height / 2) / z;
  }
  function tap(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let sys = null, bd = 24 * 24;
    for (const sy of S.sys) { const [sx, sy2] = W2S(sy.x, sy.y); const d = (sx - x) ** 2 + (sy2 - y) ** 2; if (d < bd) { bd = d; sys = sy; } }
    let hit = null, hd = 14 * 14;
    for (const h of V.hits) { const d = (h.x - x) ** 2 + (h.y - y) ** 2; if (d < hd && h.f.o === 0) { hd = d; hit = h; } }
    if (hit && (!sys || hd <= bd)) { V.selF = hit.f.id; V.view = 'fleet'; V.sel = hit.f.sys; renderAll(); return; }
    if (sys && V.selF != null && V.view === 'fleet') {
      const f = S.fleets.find(q => q.id === V.selF);
      if (f && f.o === 0 && sys.id !== f.sys) {
        const why = NOVA.moveFleet(S, f, sys.id);
        if (why) UI.toast(why, 'bad');
        else if (f.ships.some(s => s.h === 'colony') && sys.owner < 0 && !sys.minor) { f.ord = { k: 'colonize', sys: sys.id }; UI.toast(`${f.n} → ${sys.name} (도착하면 전초 기지)`); }
        renderAll(); return;
      }
    }
    if (sys) { V.sel = sys.id; V.view = 'sys'; V.selF = null; V.bmenu = false; renderAll(); return; }
    V.selF = null; if (V.view === 'fleet' || V.view === 'sys') V.view = null; renderAll();
  }

  /* ── 위·메뉴·턴 버튼 ── */
  function topHtml() {
    const e = P(), n = e.net, st = NOVA.apprState(e.approval);
    const rq = e.rq[0];
    const lux = [...NOVA.luxTypes(S, e)].map(k => `<i style="color:${D.LUX[k].c}" title="${D.LUX[k].n}">◆</i>`).join('');
    return `<div class="res-row">
      <button class="res" data-a="view" data-v="empire" title="크레딧">${ri('cred')}<b>${fmt(e.res.cred)}</b><small class="${n.cred >= 0 ? 'good' : 'bad'}">${sv(n.cred || 0)}</small></button>
      <button class="res" data-a="research" title="과학">${ri('sci')}<b>${fmt(n.sci || 0)}</b><small class="dim">${rq ? D.TECHS[rq].n + ' ' + Math.max(1, Math.ceil((NOVA.techCost(S, e, rq) - e.prog) / Math.max(1, n.sci || 1))) + '턴' : '연구 없음'}</small></button>
      <button class="res" data-a="view" data-v="policy" title="영향력">${ri('inf')}<b>${fmt(e.res.inf)}</b><small class="${n.inf >= 0 ? 'good' : 'bad'}">${sv(n.inf || 0)}</small></button>
      <button class="res" data-a="view" data-v="empire" title="만족도">☺<b class="${st[2]}">${Math.round(e.approval)}</b><small class="${st[2]}">${st[0]}</small></button>
      <span class="res sm" title="전략 자원">${Object.entries(D.STRAT).map(([k, R]) => `<i style="color:${R.c}">⬢</i>${e.strat[k]}`).join(' ')}</span>
      ${lux ? `<span class="res sm" title="사치 자원">${lux}</span>` : ''}
    </div><div class="tright"><span class="turn">${S.turn}턴</span><button class="btn icon" data-a="menu" aria-label="메뉴">☰</button></div>`;
  }
  const NAV = [['empire', '제국', '◎'], ['research', '연구', '⚛'], ['fleets', '함대', '➤'], ['heroes', '영웅', '★'], ['diplo', '외교', '⚑'], ['policy', '정책', '✦'], ['log', '기록', '☰']];
  function navHtml() {
    const e = P();
    const b = { research: e.rq.length ? '' : '!', diplo: NOVA.atAnyWar(S, 0) ? '⚔' : '', heroes: S.heroes.some(h => h.o === 0 && !h.at) ? '!' : '' };
    return NAV.map(([k, n, i]) => `<button class="${V.view === k ? 'on' : ''}" data-a="${k === 'research' ? 'research' : 'view'}" data-v="${k}"><span>${i}</span>${n}${b[k] ? `<em>${b[k]}</em>` : ''}</button>`).join('');
  }
  function todo() {
    const e = P(), L = [];
    const idle = NOVA.mySys(S, e).filter(s => !s.outpost && !s.q.length).length;
    if (idle) L.push(`빈 대기열 ${idle}`);
    if (!e.rq.length) L.push('연구 미선택');
    const idleF = S.fleets.filter(f => f.o === 0 && !f.path.length && NOVA.isCiv(f)).length;
    if (idleF) L.push(`대기 민간선 ${idleF}`);
    return L;
  }
  function endHtml() { const t = todo(); return `<b>${busy ? '처리 중…' : '턴 종료 ▶'}</b><small>${busy ? '' : t.length ? t.join(' · ') : `${S.turn}턴`}</small>`; }

  /* ── 창 ── */
  const head = (t, sub, back) => `<div class="ph"><div>${back ? `<button class="back" data-a="view" data-v="${back}">‹</button>` : ''}<h2>${t}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div><button class="mx2" data-a="close" aria-label="닫기">✕</button></div>`;
  const why = (r, label, a, v) => `<button class="btn small ${r ? '' : 'primary'}" data-a="${a}" data-v="${v}" ${r ? `disabled title="${esc(r)}"` : ''}>${label}</button>${r ? `<span class="why">${esc(r)}</span>` : ''}`;
  function yrow(y) { return `<div class="yrow">${['food', 'ind', 'cred', 'sci', 'inf'].map(k => `<span>${ri(k)}<b>${fmt(y[k], 1)}</b></span>`).join('')}</div>`; }
  function planetRow(p, sy, e) {
    const PT = D.PLANETS[p.t], mx = NOVA.maxPop(S, e && sy.owner === e.id ? e : P(), p);
    const y = PT.y.map((v, i) => v ? `${ri(D.FIDS[i])}${v}` : '').join(' ');
    const extra = [p.anom >= 0 ? `<span class="tag">${D.ANOM[p.anom].n}</span>` : '', p.dep ? `<span class="tag" style="color:${(p.dep.strat ? D.STRAT : D.LUX)[p.dep.k].c}">⬢ ${(p.dep.strat ? D.STRAT : D.LUX)[p.dep.k].n}${p.dep.amt > 1 ? ' ×' + p.dep.amt : ''}</span>` : ''].join('');
    const lock = !NOVA.canSettle(P(), p) ? `<span class="tag dim">${['', '극한 환경 거주', '궤도 거주구'][PT.lvl]} 필요</span>` : '';
    return `<div class="pl"><i class="pdot" style="background:${PT.col}"></i><div class="pli"><b>${esc(p.name)}</b> <span class="small dim">${PT.n} · ${D.SIZES[p.size].n}</span>
      <div class="small">${p.col ? `인구 <b>${p.pops}</b>/${mx}` : '<span class="dim">미정착</span>'} · 1인당 ${y}</div><div>${extra}${lock}</div></div></div>`;
  }
  function sysView() {
    const sy = S.sys[V.sel], e = P();
    if (!known(sy)) return head(esc(sy.name), '탐사하지 않은 성계') + '<p class="dim">함대를 보내 탐사하세요.</p>';
    const own = sy.owner === 0;
    let h = head(esc(sy.name), sy.owner >= 0 ? `${sw(sy.owner)}${esc(S.emp[sy.owner].name)}${sy.cap ? ' · 수도' : ''}${sy.outpost ? ` · 전초 기지 (${sy.outpost}턴 뒤 식민지)` : ''}` : sy.minor ? `<span class="gold">소수 문명: ${D.MINORS[sy.minor.idx].n}</span>` : '주인 없음');
    if (sy.owner >= 0 && !sy.outpost && (own || seen(sy.id))) {
      const y = NOVA.yields(S, sy), need = NOVA.growNeed(y.pops), surplus = y.food - y.cons;
      const ap = NOVA.apprState(y.appr);
      h += yrow(y);
      if (own) h += `<div class="kv small"><span>만족도 <b class="${ap[2]}">${Math.round(y.appr)} ${ap[0]}</b></span><span>성장</span>${bar(clamp(sy.food / need, 0, 1), 'grow')}<span>${surplus > 0 ? `+${fmt(surplus * y.growth, 1)}/턴 · ${Math.ceil((need - sy.food) / Math.max(0.1, surplus * y.growth))}턴` : surplus < 0 ? '<span class="bad">굶주림</span>' : '정체'}</span></div>`;
      h += `<div class="kv small"><span>방어 ${fmt(sy.def)}/${fmt(NOVA.defMax(S, sy))}</span>${bar(sy.def / NOVA.defMax(S, sy), 'hull')}<span>수비대 ${fmt(NOVA.garrison(S, sy))}</span></div>`;
    }
    if (sy.siege && seen(sy.id)) h += `<div class="warnbox">⚔ ${esc(NOVA.lname(S, sy.siege.by))}의 포위 ${sy.siege.t}턴째</div>`;
    // 소수 문명
    if (sy.minor) {
      const M = D.MINORS[sy.minor.idx], rel = sy.minor.rel[0] || 0, ct = NOVA.minorContact(S, e, sy);
      h += `<div class="box"><b>${M.n}</b> <span class="small dim">${M.d}</span><p class="small">합류하면: ${NOVA.SDmod(M.mods)}</p>
        <div class="kv small"><span>우리와의 관계</span>${bar(rel / 100, 'dom')}<span>${Math.round(rel)}/100</span></div>
        <div class="act">${why(!ct ? '영토가 맞닿거나 함대가 있어야 합니다' : e.res.inf < 20 ? '영향력 20 필요' : null, `교류 ${ri('inf')}20`, 'befriend', sy.id)}
        ${sy.minor.hostile[0] ? `<span class="small bad">적대 · 방어 ${fmt(sy.minor.def)}</span>` : why(!ct ? '접촉 필요' : null, '공격 선언', 'attackminor', sy.id)}
        ${sy.minor.hostile[0] && sy.minor.def <= 0 ? why(null, '침공', 'invade', sy.id) : ''}</div></div>`;
    }
    // 적 성계 침공
    if (sy.owner > 0 && NOVA.atWar(S, 0, sy.owner) && S.fleets.some(f => f.o === 0 && f.sys === sy.id && NOVA.isMil(f))) {
      const T = S.fleets.filter(f => f.o === 0 && f.sys === sy.id && NOVA.isMil(f)).reduce((s, f) => s + NOVA.troops(S, f), 0);
      h += `<div class="box">병력 <b>${fmt(T)}</b> vs 수비대 <b>${fmt(NOVA.garrison(S, sy))}</b><div class="act">${why(sy.def > 0 ? '방어가 0이 될 때까지 포위하세요 (턴을 넘기면 줄어듭니다)' : null, '침공', 'invade', sy.id)}</div></div>`;
    }
    h += `<h3>행성 ${sy.pl.length}</h3><div class="plist">${sy.pl.map(id => planetRow(S.planets[id], sy, e)).join('')}</div>`;
    if (own && !sy.outpost) {
      // 총독
      const gov = sy.gov >= 0 ? S.heroes.find(x => x.id === sy.gov) : null;
      const govs = S.heroes.filter(x => x.o === 0 && x.cls === 'governor');
      if (gov || govs.length) h += `<div class="kv small"><span>총독</span><select data-a="gov" data-v="${sy.id}"><option value="">없음</option>${govs.map(x => `<option value="${x.id}" ${gov === x ? 'selected' : ''}>${esc(x.n)} (${x.lvl}등급)${x.at && x.at.s !== sy.id ? ' - 다른 곳' : ''}</option>`).join('')}</select></div>`;
      if (sy.imps.length) h += `<h3>시설</h3><div class="chips">${sy.imps.map(k => `<span class="chip" title="${esc(D.IMP[k].d)}">${D.IMP[k].n}</span>`).join('')}</div>`;
      // 대기열
      const y = NOVA.yields(S, sy);
      h += `<h3>생산 대기열 <span class="small dim">생산 ${fmt(y.ind, 1)}/턴</span></h3>`;
      if (sy.q.length) {
        let acc = 0;
        h += `<div class="queue">${sy.q.map((it, i) => { acc += it.cost - it.prog; const turns = Math.ceil(acc / Math.max(0.1, y.ind)); return `<div class="qi"><span>${qName(it)}</span>${bar(it.prog / it.cost)}<span class="small dim">${it.prog >= it.cost ? '완료' : turns + '턴'}</span><button class="x" data-a="cancel" data-v="${i}">✕</button></div>`; }).join('')}</div>`;
        const c = NOVA.buyCost(S, sy, sy.q[0]);
        h += `<div class="act">${why(sy.q[0].prog >= sy.q[0].cost ? '이미 완료' : e.res.cred < c ? '크레딧이 모자랍니다' : null, `즉시 구매 ${ri('cred')}${fmt(c)}`, 'buy', sy.id)}</div>`;
      } else h += '<p class="dim small">비어 있습니다. 남는 생산의 25%는 크레딧이 됩니다.</p>';
      h += `<button class="btn ${V.bmenu ? 'primary' : ''}" data-a="bmenu">+ 대기열에 추가</button>`;
      if (V.bmenu) h += buildMenu(sy);
    }
    const fl = S.fleets.filter(f => f.sys === sy.id && (f.o === 0 || seen(sy.id)));
    if (fl.length) h += `<h3>함대</h3>${fl.map(f => `<button class="frow" data-a="${f.o === 0 ? 'fleet' : 'noop'}" data-v="${f.id}">${sw(f.o)}<b>${esc(f.n)}</b><span class="small">${f.ships.length}척 · 전력 ${fmt(NOVA.fleetPower(S, f))}</span></button>`).join('')}`;
    return h;
  }
  function qName(it) { return it.k === 'col' ? `정착: ${S.planets[it.p].name}` : it.k === 'imp' ? D.IMP[it.id].n : `${D.HULLS[it.id].n}${D.HULLS[it.id].wpn ? ` (${D.WPN[it.w].n})` : ''}`; }
  function buildMenu(sy) {
    const e = P(), opts = NOVA.buildOptions(S, sy), ws = NOVA.weapons(e);
    const w = V.wpn && ws.includes(V.wpn) ? V.wpn : NOVA.bestWeapon(e);
    const grp = (k, t) => { const L = opts.filter(o => o.k === k); return L.length ? `<h4>${t}</h4>` + L.map(o => {
      const res = Object.entries(o.res || {}).map(([r, v]) => `<i style="color:${D.STRAT[r].c}">⬢</i>${v}`).join(' ');
      const lack = Object.entries(o.res || {}).some(([r, v]) => e.strat[r] < v);
      const name = o.k === 'col' ? `${S.planets[o.p].name} 정착` : o.k === 'imp' ? D.IMP[o.id].n : D.HULLS[o.id].n;
      const desc = o.k === 'col' ? `${D.PLANETS[S.planets[o.p].t].n} · 인구 +1` : o.k === 'imp' ? `${D.IMP[o.id].d}${D.IMP[o.id].up ? ` · 유지 ${D.IMP[o.id].up}¤` : ''}` : shipDesc(o.id, w);
      return `<button class="bopt" data-a="add" data-v="${o.k}:${o.id || ''}:${o.p != null ? o.p : ''}" ${lack ? 'disabled' : ''}><b>${name}</b><span class="small">${desc}</span><span class="small">${ri('ind')}${o.cost} ${res}</span></button>`;
    }).join('') : ''; };
    return `<div class="bmenu">${grp('col', '정착')}${grp('imp', '시설')}
      <h4>함선 ${ws.length > 1 ? `<span class="seg sm">${ws.map(x => `<button data-a="wpn" data-v="${x}" class="${x === w ? 'on' : ''}">${D.WPN[x].n}</button>`).join('')}</span>` : ''}</h4>${grp('ship', '').replace('<h4></h4>', '')}</div>`;
  }
  function shipDesc(h, w) { const H = D.HULLS[h], e = P(); if (H.civ) return h === 'colony' ? '빈 성계에 전초 기지를 세웁니다' : '빠르게 탐사합니다 (시야 넓음)'; const s = { h, w }; return `선체 ${fmt(NOVA.hullHp(e, h))} · 피해 ${[0, 1, 2].map(p => fmt(NOVA.shipDmg(e, s, p))).join('/')} · 병력 ${H.troops}`; }
  function fleetView() {
    const f = S.fleets.find(x => x.id === V.selF); if (!f) return head('함대', '사라졌습니다');
    const e = P(), hero = NOVA.heroOf(S, f);
    let h = head(esc(f.n), `${esc(S.sys[f.sys].name)}${f.path.length ? ` → ${esc(S.sys[f.path[f.path.length - 1]].name)} (${Math.ceil(f.path.length / NOVA.speed(S, f))}턴)` : ''}`);
    h += `<p class="hint2">지도에서 성계를 누르면 그곳으로 이동합니다.</p>`;
    h += `<div class="kv small"><span>전력 <b>${fmt(NOVA.fleetPower(S, f))}</b></span><span>이동 ${NOVA.speed(S, f)}칸/턴</span><span>병력 ${fmt(NOVA.troops(S, f))}</span><span>함선 ${f.ships.length}/${e.mods.fleetCap}</span></div>`;
    h += `<div class="ships">${f.ships.map(s => `<div class="ship"><b>${D.HULLS[s.h].n}</b>${D.HULLS[s.h].wpn ? `<span class="small dim">${D.WPN[s.w].n}</span>` : ''}${bar(s.hp / NOVA.hullHp(e, s.h), 'hull')}</div>`).join('')}</div>`;
    const heroes = S.heroes.filter(x => x.o === 0 && x.cls !== 'governor');
    if (heroes.length || hero) h += `<div class="kv small"><span>영웅</span><select data-a="fhero" data-v="${f.id}"><option value="">없음</option>${heroes.map(x => `<option value="${x.id}" ${hero === x ? 'selected' : ''}>${esc(x.n)} · ${D.HERO[x.cls].n} ${x.lvl}등급</option>`).join('')}</select></div>`;
    const sy = S.sys[f.sys];
    h += `<div class="acts"><button class="btn" data-a="stop">정지</button><button class="btn" data-a="merge">합치기</button><button class="btn" data-a="split" ${f.ships.length < 2 ? 'disabled' : ''}>나누기</button>`;
    if (f.ships.some(s => s.h === 'colony') && sy.owner < 0 && !sy.minor) h += `<button class="btn primary" data-a="settle">이곳에 전초 기지</button>`;
    h += '</div>';
    if (f.ord && f.ord.k === 'colonize') h += `<p class="small info">도착하면 ${esc(S.sys[f.ord.sys].name)}에 전초 기지를 세웁니다.</p>`;
    return h;
  }
  function empireView() {
    const e = P(), F = D.FACTIONS[e.fac];
    let h = head(esc(e.name), F.d);
    const parts = NOVA.approval(S, e, true);
    h += `<h3>만족도 ${Math.round(e.approval)} · ${NOVA.apprState(e.approval)[0]}</h3><ul class="parts">${parts.map(([n, v]) => `<li><span>${n}</span><b class="${v >= 0 ? 'good' : 'bad'}">${v >= 0 ? '+' : ''}${Math.round(v)}</b></li>`).join('')}</ul>
      <p class="small dim">20 미만 반란(산출 −50%, 성장 없음) · 40 미만 불만(−15%) · 60 이상 만족(+10%) · 80 이상 열광(+20%). 여가 돔·행정 청사는 그 성계에만 더해집니다.</p>`;
    const n = e.net;
    h += `<h3>제국</h3><div class="kv small"><span>성계 ${NOVA.mySys(S, e).length}</span><span>인구 ${n.pops || 0}</span><span>생산 ${fmt(n.ind || 0)}</span><span>식량 ${fmt(n.food || 0)}</span><span>크레딧 수입 ${fmt(n.gross || 0)} · 유지비 ${fmt(n.up || 0)}</span><span>함대 전력 ${fmt(NOVA.empPower(S, e))}</span></div>`;
    const total = S.sys.length;
    h += `<h3>승리</h3><table class="vt">
      <tr><td>과학</td><td>${S.sys.some(s => s.owner === 0 && s.q.some(x => x.id === 'gate')) ? '<b class="good">차원 관문 건설 중</b>' : e.tech.s5c ? '차원 관문을 지을 수 있습니다' : '5시대 "차원 관문 이론" 필요'}</td></tr>
      <tr><td>경제</td><td>${bar(e.credEarned / NOVA.econTarget(S), 'dom')} ${fmt(e.credEarned)} / ${fmt(NOVA.econTarget(S))}</td></tr>
      <tr><td>확장</td><td>${bar(NOVA.mySys(S, e).length / Math.ceil(total * 0.55), 'dom')} ${NOVA.mySys(S, e).length} / ${Math.ceil(total * 0.55)} 성계</td></tr>
      <tr><td>정복</td><td>남은 세력 ${S.emp.filter(o => o.alive && o !== e).length}</td></tr>
      <tr><td>점수</td><td>${S.maxTurn}턴에 판정 · 지금 ${e.score}</td></tr></table>`;
    h += `<h3>순위</h3>${S.emp.filter(o => o.alive).sort((a, b) => b.score - a.score).map((o, i) => `<div class="rk">${i + 1}. ${sw(o.id)}${o.id === 0 || e.rel[o.id].state !== 'none' ? esc(o.name) : '알 수 없는 세력'} <b>${o.score}</b></div>`).join('')}`;
    return h;
  }
  function fleetsView() {
    const fl = S.fleets.filter(f => f.o === 0);
    return head('함대', `${fl.length}개`) + (fl.map(f => `<button class="frow" data-a="fleet" data-v="${f.id}"><b>${esc(f.n)}</b><span class="small">${f.ships.length}척 · 전력 ${fmt(NOVA.fleetPower(S, f))} · ${esc(S.sys[f.sys].name)}${f.path.length ? ' → ' + esc(S.sys[f.path[f.path.length - 1]].name) : ''}</span></button>`).join('') || '<p class="dim">함대가 없습니다.</p>');
  }
  function heroesView() {
    const e = P(), mine = S.heroes.filter(h => h.o === 0);
    let h = head('영웅', `${mine.length}/${e.mods.heroes}명`);
    h += mine.map(x => `<div class="box"><b>${esc(x.n)}</b> · ${D.HERO[x.cls].n} ${x.lvl}등급 <span class="small dim">경험 ${x.xp}/${100 * x.lvl}</span><p class="small">${D.HERO[x.cls].d}</p>
      <p class="small">${x.at ? (x.at.f ? `함대: ${esc((S.fleets.find(f => f.id === x.at.f) || {}).n || '?')}` : `총독: ${esc(S.sys[x.at.s].name)}`) : '<span class="warn">배치되지 않음</span>'}</p>
      <select data-a="hassign" data-v="${x.id}"><option value="">배치 해제</option>${x.cls === 'governor' ? NOVA.mySys(S, e).filter(s => !s.outpost).map(s => `<option value="s${s.id}" ${x.at && x.at.s === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('') : S.fleets.filter(f => f.o === 0 && NOVA.isMil(f)).map(f => `<option value="f${f.id}" ${x.at && x.at.f === f.id ? 'selected' : ''}>${esc(f.n)}</option>`).join('')}</select></div>`).join('');
    const c = NOVA.heroCost(S, e);
    h += `<h3>고용 가능 <span class="small dim">10턴마다 바뀝니다</span></h3>${S.pool.map((p, i) => `<div class="treaty"><div><b>${p.n}</b> · ${D.HERO[p.cls].n} ${p.lvl}등급<div class="small dim">${D.HERO[p.cls].d}</div></div>${why(mine.length >= e.mods.heroes ? '영웅 자리가 없습니다' : e.res.cred < c ? '크레딧이 모자랍니다' : null, `고용 ${ri('cred')}${c}`, 'hire', i)}</div>`).join('') || '<p class="dim">지금은 없습니다.</p>'}`;
    return h;
  }
  function diploView() {
    const e = P(), list = S.emp.filter(o => o !== e && e.rel[o.id].state !== 'none');
    let h = head('외교', '');
    if (!list.length) return h + '<p class="dim">아직 다른 세력과 접촉하지 않았습니다.</p>';
    const stN = { neutral: '중립', war: '<span class="bad">⚔ 전쟁</span>', peace: '<span class="good">평화</span>', alliance: '<span class="good">동맹</span>' };
    for (const o of list) {
      const r = o.rel[0];
      h += `<button class="erow ${o.alive ? '' : 'dead'}" data-a="emp" data-v="${o.id}"><span class="sw big" style="background:${col(o.id)}"></span><div><b>${esc(o.name)}</b>${o.alive ? '' : ' (멸망)'}<div class="small">${stN[e.rel[o.id].state]} · 우리를 보는 태도 <b class="${r.op >= 20 ? 'good' : r.op < 0 ? 'bad' : ''}">${Math.round(r.op)}</b> · 함대 ${fmt(NOVA.empPower(S, o))} (우리 ${fmt(NOVA.empPower(S, e))})</div></div></button>`;
    }
    return h;
  }
  function empView() {
    const o = S.emp[V.selE], e = P(); if (!o) return '';
    const r = e.rel[o.id];
    let h = head(`${sw(o.id)}${esc(o.name)}`, D.FACTIONS[o.fac].d, 'diplo');
    if (!o.alive) return h + '<p class="dim">멸망한 세력입니다.</p>';
    h += `<div class="kv small"><span>성계 ${NOVA.mySys(S, o).length}</span><span>기술 ${Object.keys(o.tech).length}</span><span>점수 ${o.score}</span>${r.truce > S.turn ? `<span>휴전 ${r.truce - S.turn}턴</span>` : ''}</div>`;
    const parts = NOVA.opinionParts(S, o.id, 0);
    h += `<h3>우리를 보는 태도 ${Math.round(o.rel[0].op)}</h3><ul class="parts">${parts.map(([n, v]) => `<li><span>${n}</span><b class="${v >= 0 ? 'good' : 'bad'}">${v >= 0 ? '+' : ''}${v}</b></li>`).join('')}</ul><h3>제안</h3>`;
    const props = r.state === 'war' ? ['peace'] : r.state === 'neutral' ? ['peace', 'research', 'trade'] : r.state === 'peace' ? ['alliance', 'research', 'trade'] : ['research', 'trade'];
    for (const k of props) {
      if (NOVA.PROPOSALS[k].tr && r.tr[k]) { h += `<div class="treaty"><b>${NOVA.PROPOSALS[k].n}</b><span class="good small">맺음</span></div>`; continue; }
      const a = NOVA.acceptance(S, 0, o.id, k);
      h += `<div class="treaty"><div><b>${NOVA.PROPOSALS[k].n}</b> <span class="small ${a.score >= 0 ? 'good' : 'bad'}">수락 점수 ${a.score < -500 ? '불가' : a.score}</span><div class="small dim">${a.parts.filter(x => x[1] > -500).map(([n, v]) => `${n} ${v >= 0 ? '+' : ''}${v}`).join(' · ')}${a.parts.some(x => x[1] <= -500) ? ' · ' + a.parts.filter(x => x[1] <= -500).map(x => x[0]).join(', ') : ''}</div></div><button class="btn small ${a.score >= 0 ? 'primary' : ''}" data-a="propose" data-v="${o.id}:${k}">제안</button></div>`;
    }
    const dw = NOVA.canDeclare(S, 0, o.id);
    h += `<div class="acts"><button class="btn" data-a="gift" data-v="${o.id}" ${e.res.cred >= 100 ? '' : 'disabled'}>선물 ${ri('cred')}100</button>
      ${r.state === 'peace' || r.state === 'alliance' ? `<button class="btn ghost" data-a="breakpact" data-v="${o.id}">협정 파기</button>` : ''}
      ${r.state !== 'war' ? `<button class="btn danger" data-a="war" data-v="${o.id}" ${dw ? `disabled title="${esc(dw)}"` : ''}>선전 포고 ${ri('inf')}30</button>` : ''}</div>${dw && r.state !== 'war' ? `<p class="why">${esc(dw)}</p>` : ''}`;
    return h;
  }
  function policyView() {
    const e = P();
    let h = head('정책', `${e.pol.length}/${e.mods.slots}칸 · 영향력 ${sv(e.net.inf || 0, 1)}/턴`);
    h += `<p class="small dim">정책은 켜 두는 동안 매 턴 영향력을 씁니다. 영향력은 소수 문명 교류와 선전 포고에도 쓰입니다.</p><div class="pols">`;
    for (const [k, Pp] of Object.entries(D.POLICY)) {
      const on = e.pol.includes(k);
      h += `<button class="pol ${on ? 'on' : ''}" data-a="pol" data-v="${k}" ${!on && e.pol.length >= e.mods.slots ? 'disabled' : ''}><b>${Pp.n}</b><span class="small">${Pp.d}</span><span class="small dim">${ri('inf')}${Pp.cost}/턴</span></button>`;
    }
    return h + '</div>';
  }
  function logView() { return head('기록', '') + `<div class="slog">${S.log.slice(0, 150).map(l => `<p class="${l.cls}" ${l.sys >= 0 ? `data-a="goto" data-v="${l.sys}"` : ''}><span class="dim">${l.t}</span> ${l.m}</p>`).join('')}</div>`; }

  /* ── 연구 바퀴 ── */
  function researchModal() {
    const e = P();
    const cur = e.rq[0];
    const rows = [1, 2, 3, 4, 5].map(era => {
      const open = NOVA.eraOpen(e, era), have = Object.keys(e.tech).filter(t => D.TECHS[t].era === era).length;
      return `<div class="era ${open ? '' : 'locked'}"><div class="eh">${era}시대 <span class="small dim">${have}/12${open ? '' : ` · 이전 시대 ${D.ERA_NEED}개 필요`}</span></div><div class="equads">${Object.entries(D.QUAD).map(([q, Q]) => `<div class="eq" style="--c:${Q.c}">${Object.entries(D.TECHS).filter(([, T]) => T.era === era && T.q === q).map(([id, T]) => {
        const done = e.tech[id], qi = e.rq.indexOf(id);
        return `<button class="tc ${done ? 'done' : ''} ${qi === 0 ? 'cur' : qi > 0 ? 'q' : ''}" data-a="tech" data-v="${id}" ${done || !open ? 'disabled' : ''}><span class="qi2">${Q.i}${qi >= 0 ? ` <b>${qi + 1}</b>` : ''}</span><b>${T.n}</b><span class="small">${T.d}</span><span class="small dim">${done ? '완료' : fmt(NOVA.techCost(S, e, id))}</span></button>`;
      }).join('')}</div>`).join('')}</div></div>`;
    }).join('');
    UI.modal(`<h2>기술 바퀴</h2><div class="mbody"><p class="small">과학 <b>${fmt(e.net.sci || 0)}</b>/턴 · ${cur ? `연구 중 <b>${D.TECHS[cur].n}</b> ${bar(e.prog / NOVA.techCost(S, e, cur))} ${fmt(e.prog)}/${fmt(NOVA.techCost(S, e, cur))}` : `<span class="warn">연구를 고르세요</span> (쌓인 과학 ${fmt(e.prog)})`}</p>
      <p class="small dim">누르면 대기열 끝에 넣고, 대기열에 있는 것을 다시 누르면 뺍니다. ${Object.entries(D.QUAD).map(([, Q]) => `<span style="color:${Q.c}">${Q.i} ${Q.n}</span>`).join(' · ')}</p>
      <div class="wheel">${rows}</div></div>`, { cls: 'xwide' });
  }

  /* ── 전투 ── */
  function chooseCard(b) {
    return new Promise(res => {
      const them = b.them.o, cards = b.cards;
      UI.modal(`<h2>⚔ ${esc(S.sys[b.sys].name)} 전투</h2><div class="mbody">
        <div class="bvs"><div>${sw(0)}<b>우리</b><br>${b.mine.fleets.reduce((n, f) => n + f.ships.length, 0)}척 · 전력 <b>${fmt(b.pm)}</b></div><div class="vs">VS</div><div>${sw(them)}<b>${esc(S.emp[them].name)}</b><br>${b.them.fleets.reduce((n, f) => n + f.ships.length, 0)}척 · 전력 <b>${fmt(b.pt)}</b></div></div>
        <p class="small dim">세 단계(장거리 → 중거리 → 근접)로 싸웁니다. 미사일은 장거리, 동력탄은 근접, 광선은 고르게 강합니다. 이기는 상성의 카드는 상대 카드의 효과를 지웁니다.</p>
        <div class="cards">${cards.map(c => { const C = D.CARDS[c]; return `<button class="card" data-a="card" data-v="${c}"><b>${C.n}</b><span class="small">${C.d}</span>${C.beats ? `<span class="small gold">${D.CARDS[C.beats].n}을(를) 이김</span>` : ''}</button>`; }).join('')}</div></div>`, { noX: true, cls: 'lock wide' });
      cardResolve = c => { UI.close(); res(c); };
    });
  }
  let cardResolve = null;
  async function showBattles(list) {
    for (const r of list) await new Promise(res => {
      const me = r.sides[0].o === 0 ? 0 : 1, th = 1 - me, S0 = r.sides[me], S1 = r.sides[th];
      const win = r.winner === me;
      UI.modal(`<h2>${win ? '승리' : '패배'} — ${esc(S.sys[r.sys].name)} 전투</h2><div class="mbody"><canvas id="bcv" width="560" height="220"></canvas>
        <div class="bres"><div>${sw(0)}우리 · 전술 <b>${(D.CARDS[S0.card] || { n: "없음" }).n}</b><br>손실 <b class="${S0.lost ? 'bad' : ''}">${S0.lost}</b>/${S0.start}척${S0.retreat ? ' · 후퇴' : ''}</div>
        <div>${sw(S1.o)}${esc(S.emp[S1.o].name)} · 전술 <b>${(D.CARDS[S1.card] || { n: "없음" }).n}</b><br>손실 <b class="${S1.lost ? 'good' : ''}">${S1.lost}</b>/${S1.start}척${S1.retreat ? ' · 후퇴' : ''}</div></div>
        <p class="small" id="bph"></p></div><div class="mbtns"><button class="btn primary" data-a="ui.close">계속</button></div>`, { onClose: res, cls: 'wide' });
      animBattle($('#bcv'), r, me);
    });
  }
  function animBattle(c, r, me) {
    const x = c.getContext('2d'), th = 1 - me, t0 = performance.now();
    const n0 = [r.sides[0].start, r.sides[1].start];
    const hp0 = [r.sides[0].hpStart, r.sides[1].hpStart];
    const hue = [S.emp[r.sides[me].o].hue, S.emp[r.sides[th].o].hue];
    const step = t => {
      if (!c.isConnected) return;
      const k = Math.max(0, (t - t0) / 1100), ph = Math.min(2, Math.floor(k)), f = Math.min(1, k - ph);
      x.fillStyle = '#060814'; x.fillRect(0, 0, 560, 220);
      for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect((i * 97) % 560, (i * 53) % 220, 1, 1); }
      const prev = ph === 0 ? { alive: n0, hp: hp0 } : r.phases[ph - 1], cur = r.phases[ph];
      const get = (side, a) => a === 'alive' ? (side === 0 ? [prev.alive[me], cur.alive[me]] : [prev.alive[th], cur.alive[th]]) : (side === 0 ? [prev.hp[me], cur.hp[me]] : [prev.hp[th], cur.hp[th]]);
      const gap = [300, 200, 90][ph] * (1 - f * 0.25);
      for (let s = 0; s < 2; s++) {
        const [a, b] = get(s, 'alive'), cnt = Math.round(lerp(a, b, f)), dir = s === 0 ? 1 : -1, cx = 280 - dir * gap / 2;
        for (let i = 0; i < Math.min(cnt, 24); i++) {
          const yy = 30 + (i % 8) * 20, xx = cx - dir * Math.floor(i / 8) * 22;
          x.fillStyle = `hsl(${hue[s]},75%,62%)`; x.beginPath(); x.moveTo(xx + dir * 9, yy); x.lineTo(xx - dir * 7, yy - 6); x.lineTo(xx - dir * 4, yy); x.lineTo(xx - dir * 7, yy + 6); x.fill();
          if (k < 3 && Math.random() < 0.18) { x.strokeStyle = `hsla(${hue[s]},90%,70%,.8)`; x.lineWidth = 1; x.beginPath(); x.moveTo(xx + dir * 9, yy); x.lineTo(280 + dir * gap / 2 + (Math.random() - 0.5) * 20, 30 + Math.random() * 150); x.stroke(); }
        }
        const [h1, h2] = get(s, 'hp'), hp = lerp(h1, h2, f) / Math.max(1, hp0[s === 0 ? me : th]);
        x.fillStyle = 'rgba(255,255,255,.15)'; x.fillRect(s === 0 ? 20 : 300, 198, 240, 8);
        x.fillStyle = s === 0 ? '#5fd497' : '#ff7272'; x.fillRect(s === 0 ? 20 : 300, 198, 240 * clamp(hp, 0, 1), 8);
      }
      x.fillStyle = '#fff'; x.font = 'bold 13px sans-serif'; x.textAlign = 'center'; x.fillText(D.PHASES[ph] + ' 단계', 280, 14);
      const el = $('#bph'); if (el) el.textContent = r.phases.map((p, i) => `${D.PHASES[i]}: 준 피해 ${fmt(p.dmg[me])} · 받은 피해 ${fmt(p.dmg[th])}`).join('  |  ');
      if (k < 3.2) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ── 턴 종료 ── */
  async function endTurn() {
    if (busy || !S || S.over) return;
    busy = true; renderTop();
    try { await NOVA.endTurn(S, chooseCard); } catch (err) { console.error(err); UI.toast('턴 처리 중 오류: ' + err.message, 'bad'); }
    busy = false;
    if (S.battles && S.battles.length) await showBattles(S.battles);
    await notes();
    save(true);
    renderAll();
  }
  async function notes() {
    const ns = S.notes.splice(0);
    for (const n of ns) {
      if (n.kind === 'toast') { UI.toast(n.m, n.cls); continue; }
      await new Promise(res => {
        const done = { onClose: res };
        if (n.kind === 'contact') { const o = S.emp[n.id]; UI.modal(`<h2>첫 접촉</h2><div class="mbody"><p>${sw(o.id)}<b>${esc(o.name)}</b></p><p class="small">${D.FACTIONS[o.fac].d}</p></div><div class="mbtns"><button class="btn primary" data-a="ui.close">확인</button></div>`, done); }
        else if (n.kind === 'war') UI.modal(`<h2>⚔ 전쟁 선포</h2><div class="mbody"><p><b>${esc(S.emp[n.from].name)}</b>이(가) 우리에게 전쟁을 선포했습니다! 함대를 모아 성계를 지키세요. 적 함대가 포위하면 방어가 줄고, 0이 되면 침공당합니다.</p></div><div class="mbtns"><button class="btn primary" data-a="ui.close">대비한다</button></div>`, done);
        else if (n.kind === 'offer') { const o = S.emp[n.from]; UI.modal(`<h2>${NOVA.PROPOSALS[n.k].n} 제안</h2><div class="mbody"><p>${sw(o.id)}<b>${esc(o.name)}</b>이(가) ${NOVA.PROPOSALS[n.k].n}을(를) 제안합니다.</p></div><div class="mbtns"><button class="btn ghost" data-a="ui.close">거절</button><button class="btn primary" data-a="offer" data-v="${n.from}:${n.k}">수락</button></div>`, done); }
        else if (n.kind === 'peace') { const o = S.emp[n.from]; UI.modal(`<h2>강화 제안</h2><div class="mbody"><p>${sw(o.id)}<b>${esc(o.name)}</b>이(가) 평화 협정을 제안합니다.</p></div><div class="mbtns"><button class="btn ghost" data-a="ui.close">거절</button><button class="btn primary" data-a="offer" data-v="${n.from}:peace">수락</button></div>`, done); }
        else if (n.kind === 'event') { const E = D.EVENTS[n.i]; UI.modal(`<h2>${E.n}</h2><div class="mbody"><p>${E.d}</p></div><div class="mbtns col">${E.c.map((c, i) => `<button class="btn" data-a="evc" data-v="${n.i}:${i}">${c[0]}</button>`).join('')}</div>`, { noX: true, cls: 'lock', onClose: res }); }
        else if (n.kind === 'victory' || n.kind === 'loss' || n.kind === 'defeat') {
          const tn = { science: '과학 승리 — 차원 관문', economy: '경제 승리', expansion: '확장 승리', conquest: '정복 승리', score: '점수 승리' }[n.type] || '';
          const win = n.kind === 'victory';
          UI.modal(`<h2>${win ? '🏆 승리' : '패배'}${tn ? ' — ' + tn : ''}</h2><div class="mbody"><p>${win ? '은하가 그대의 이름을 기억할 것입니다.' : n.kind === 'defeat' ? '마지막 성계가 무너졌습니다.' : `<b>${esc(S.emp[n.who].name)}</b>이(가) ${tn}를 거두었습니다.`}</p>
            <p class="small">${S.turn - 1}턴 · 점수 ${P().score} · 성계 ${NOVA.mySys(S, P()).length} · 기술 ${Object.keys(P().tech).length}</p></div>
            <div class="mbtns"><button class="btn ghost" data-a="ui.close">지도 보기</button><button class="btn primary" data-a="totitle">처음 화면으로</button></div>`, done);
        } else res();
      });
    }
  }

  function renderTop() { if (!S) return; patch($('#top'), topHtml()); const b = $('#endBtn'); if (b) { patch(b, endHtml()); b.disabled = busy || !!S.over; } }
  function renderAll() {
    if (!S || !$('#top')) return;
    renderTop();
    patch($('#nav'), navHtml());
    const pn = $('#panel');
    const html = V.view === 'sys' ? sysView() : V.view === 'fleet' ? fleetView() : V.view === 'empire' ? empireView() : V.view === 'fleets' ? fleetsView() : V.view === 'heroes' ? heroesView() : V.view === 'diplo' ? diploView() : V.view === 'emp' ? empView() : V.view === 'policy' ? policyView() : V.view === 'log' ? logView() : '';
    pn.hidden = !html; if (html) patch(pn, html);
  }

  /* ── 클릭 ── */
  function act(a, el) {
    const v = el.dataset.v, e = S ? P() : null;
    const err = r => { if (r) UI.toast(r, 'bad'); renderAll(); };
    switch (a) {
      case 'new': if (load()) UI.confirm('새 게임', '저장된 게임이 지워집니다. 새로 시작할까요?', '새로 시작', () => setTimeout(newDialog, 0), { danger: true }); else newDialog(); break;
      case 'continue': { const s = load(); if (s) { S = s; enterGame(); UI.toast(`${S.turn}턴에서 이어 합니다`); } break; }
      case 'pickfac': document.querySelectorAll('.fac').forEach(b => b.classList.toggle('on', b === el)); break;
      case 'seg': el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); break;
      case 'start': start(); break;
      case 'help': help(); break;
      case 'menu': UI.modal(`<h2>메뉴</h2><div class="mbody menu"><button class="btn" data-a="save">저장</button><button class="btn" data-a="export">문자열로 내보내기</button><button class="btn" data-a="import">문자열 불러오기</button><button class="btn" data-a="help">도움말</button><button class="btn ghost" data-a="totitle">처음 화면으로</button></div>`); break;
      case 'save': save(); UI.close(); break;
      case 'export': save(true); UI.modal(`<h2>내보내기</h2><div class="mbody"><textarea id="exp" rows="6" readonly>${btoa(unescape(encodeURIComponent(localStorage.getItem(KEY) || '')))}</textarea></div><div class="mbtns"><button class="btn primary" data-a="copy">복사</button></div>`, { noFocus: true }); break;
      case 'copy': { const t = $('#exp'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (x) { document.execCommand('copy'); } UI.toast('복사했습니다'); break; }
      case 'import': UI.modal(`<h2>불러오기</h2><div class="mbody"><textarea id="imp" rows="6" placeholder="내보낸 문자열"></textarea></div><div class="mbtns"><button class="btn primary" data-a="doimport">불러오기</button></div>`); break;
      case 'doimport': try { const s = JSON.parse(decodeURIComponent(escape(atob($('#imp').value.trim())))); if (!s || s.v !== 1) throw new Error('형식이 다릅니다'); UI.close(); S = s; save(true); enterGame(); } catch (x) { UI.toast('불러오지 못했습니다', 'bad'); } break;
      case 'totitle': UI.close(); if (S) save(true); title(); break;
      case 'end': endTurn(); break;
      case 'view': V.view = V.view === v && v !== 'diplo' ? null : v; renderAll(); break;
      case 'close': V.view = null; V.selF = null; renderAll(); break;
      case 'research': researchModal(); break;
      case 'tech': { const i = e.rq.indexOf(v); if (i >= 0) e.rq.splice(i, 1); else e.rq.push(v); researchModal(); renderAll(); break; }
      case 'fleet': V.selF = +v; V.view = 'fleet'; V.sel = S.fleets.find(f => f.id === +v)?.sys ?? V.sel; focus(V.sel); renderAll(); break;
      case 'goto': V.sel = +v; V.view = 'sys'; focus(+v, 2.5); renderAll(); break;
      case 'emp': V.selE = +v; V.view = 'emp'; renderAll(); break;
      case 'bmenu': V.bmenu = !V.bmenu; renderAll(); break;
      case 'wpn': V.wpn = v; renderAll(); break;
      case 'add': {
        const [k, id, p] = v.split(':'), sy = S.sys[V.sel];
        const opt = NOVA.buildOptions(S, sy).find(o => o.k === k && (o.id || '') === id && (o.p != null ? String(o.p) : '') === p);
        if (opt) err(NOVA.enqueue(S, sy, opt, V.wpn && NOVA.weapons(e).includes(V.wpn) ? V.wpn : null));
        break;
      }
      case 'cancel': NOVA.cancelQ(S, S.sys[V.sel], +v); renderAll(); break;
      case 'buy': err(NOVA.buyout(S, S.sys[+v])); break;
      case 'stop': { const f = S.fleets.find(x => x.id === V.selF); if (f) { f.path = []; f.ord = null; } renderAll(); break; }
      case 'merge': { const f = S.fleets.find(x => x.id === V.selF); if (f) UI.toast(NOVA.mergeHere(S, f) ? '합쳤습니다' : '같은 성계에 합칠 함대가 없습니다'); renderAll(); break; }
      case 'split': { const f = S.fleets.find(x => x.id === V.selF); const g2 = f && NOVA.splitFleet(S, f); if (g2) V.selF = g2.id; renderAll(); break; }
      case 'settle': { const f = S.fleets.find(x => x.id === V.selF); if (f) { f.ord = { k: 'colonize', sys: f.sys }; f.path = []; UI.toast('턴을 넘기면 전초 기지를 세웁니다'); } renderAll(); break; }
      case 'invade': err(NOVA.invade(S, S.sys[+v], 0)); break;
      case 'befriend': err(NOVA.befriend(S, e, S.sys[+v])); break;
      case 'attackminor': UI.confirm('소수 문명 공격', '이 소수 문명을 적으로 돌립니다. 함대로 포위해 방어를 0으로 만든 뒤 침공하세요. 다른 세력의 평판이 떨어집니다.', '공격', () => { NOVA.attackMinor(S, e, S.sys[V.sel]); renderAll(); }, { danger: true }); break;
      case 'hire': err(NOVA.hire(S, e, +v)); break;
      case 'propose': { const [id, k] = v.split(':'); const r = NOVA.propose(S, 0, +id, k); if (!r) UI.toast('받아들였습니다', 'good'); err(r); break; }
      case 'breakpact': UI.confirm('협정 파기', '평화 협정·동맹을 깨면 상대의 태도가 크게 나빠집니다.', '파기', () => { NOVA.breakPact(S, 0, V.selE); renderAll(); }, { danger: true }); break;
      case 'gift': err(NOVA.gift(S, 0, +v)); break;
      case 'war': UI.confirm('선전 포고', `<b>${esc(S.emp[+v].name)}</b>에 전쟁을 선포할까요? 그들의 동맹도 참전합니다.`, '선전 포고', () => { err(NOVA.declareWar(S, 0, +v)); }, { danger: true }); break;
      case 'pol': { const i = e.pol.indexOf(v); if (i >= 0) e.pol.splice(i, 1); else if (e.pol.length < e.mods.slots) e.pol.push(v); NOVA.recalc(S); renderAll(); break; }
      case 'card': if (cardResolve) { const f = cardResolve; cardResolve = null; f(v); } break;
      case 'offer': { const [id, k] = v.split(':'); if (k === 'peace') { const st = S.emp[0].rel[+id].state; NOVA.propose(S, +id, 0, 'peace'); if (S.emp[0].rel[+id].state === st) { S.emp[0].rel[+id].state = S.emp[+id].rel[0].state = 'peace'; S.emp[0].rel[+id].truce = S.emp[+id].rel[0].truce = S.turn + 10; } } else { S.emp[0].rel[+id].tr[k] = S.emp[+id].rel[0].tr[k] = true; } NOVA.log(S, `${NOVA.PROPOSALS[k].n} 수락: ${S.emp[+id].name}`, 'good'); UI.close(); renderAll(); break; }
      case 'evc': { const [i, c] = v.split(':').map(Number); NOVA.applyEvent(S, i, c); UI.close(); renderAll(); break; }
      default: return;
    }
  }
  function help() {
    UI.modal(`<h2>도움말</h2><div class="mbody help">
      <h3>자원</h3><p>${ri('food')} 식량은 성계마다 쌓여 인구를 늘립니다. ${ri('ind')} 생산은 그 성계의 대기열을 채웁니다. ${ri('cred')} 크레딧은 시설·함선 유지비와 즉시 구매, 영웅 고용에 씁니다. ${ri('sci')} 과학은 기술을, ${ri('inf')} 영향력은 정책·소수 문명·선전 포고에 씁니다.</p>
      <h3>성계</h3><p>행성마다 종류에 따라 인구 1명당 산출이 다릅니다. 정착 기술이 있으면 같은 성계의 다른 행성에 생산으로 정착할 수 있습니다. 시설은 성계마다 하나씩 짓습니다. 전략 자원(티타늄 등)은 큰 함선에, 사치 자원은 만족도에 쓰이며 채굴장을 지어야 얻습니다.</p>
      <h3>확장과 만족도</h3><p>식민선으로 빈 성계에 전초 기지를 세우면 몇 턴 뒤 식민지가 됩니다. 성계가 확장 한도를 넘으면 만족도가 떨어집니다.</p>
      <h3>함대와 전투</h3><p>함대를 고른 뒤 성계를 누르면 이동합니다. 전쟁 중인 세력의 함대와 만나면 전투가 벌어지고 전술 카드를 고릅니다. 적 성계에 함대를 두고 턴을 넘기면 방어가 줄며, 0이 되면 병력으로 침공합니다.</p>
      <h3>영웅·외교·소수 문명</h3><p>제독은 함대를, 총독은 성계를 강화합니다. 다른 세력과 평화·동맹·협정을 맺거나 전쟁을 벌일 수 있습니다. 소수 문명은 영향력으로 교류해 평화롭게 합치거나 무력으로 병합합니다.</p>
      <h3>승리</h3><p>과학(차원 관문), 경제(누적 크레딧), 확장(성계 55%), 정복, ${S ? S.maxTurn : 250}턴 점수. 다른 세력이 먼저 이루면 패배합니다.</p></div>`);
  }

  document.addEventListener('click', ev => { const el = ev.target.closest('[data-a]'); if (!el || el.disabled) return; const a = el.dataset.a; if (a === 'ui.close') { UI.close(); return; } if (el.tagName === 'SELECT') return; act(a, el); });
  document.addEventListener('change', ev => {
    const el = ev.target; if (!S || el.tagName !== 'SELECT') return;
    const v = el.value;
    if (el.dataset.a === 'gov') { const sy = S.sys[+el.dataset.v]; if (!v) { if (sy.gov >= 0) NOVA.assignHero(S, S.heroes.find(h => h.id === sy.gov), null); } else NOVA.assignHero(S, S.heroes.find(h => h.id === +v), { s: sy.id }); }
    if (el.dataset.a === 'fhero') { const f = S.fleets.find(x => x.id === +el.dataset.v); if (!v) { if (f.hero >= 0) NOVA.assignHero(S, S.heroes.find(h => h.id === f.hero), null); } else NOVA.assignHero(S, S.heroes.find(h => h.id === +v), { f: f.id }); }
    if (el.dataset.a === 'hassign') { const h = S.heroes.find(x => x.id === +el.dataset.v); NOVA.assignHero(S, h, !v ? null : v[0] === 'f' ? { f: +v.slice(1) } : { s: +v.slice(1) }); }
    renderAll();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && UI.modalOpen) { if (!$('#modal .mbox.lock')) UI.close(); return; }
    if (!S || UI.modalOpen || ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA') return;
    if (ev.key === 'Enter') { endTurn(); ev.preventDefault(); }
    else if (ev.key === 'r' || ev.key === 'R') researchModal();
    else if (ev.key === 'Escape') { V.view = null; V.selF = null; renderAll(); }
  });
  $('#modal').addEventListener('click', ev => { if (ev.target.id === 'modal' && !$('#modal .mbox.lock')) UI.close(); });
  addEventListener('pagehide', () => S && save(true));

  return { title, get S() { return S; }, endTurn, act };
})();
