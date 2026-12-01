'use strict';
/* 기원 — 1단계: 원시 바다 (실시간 세포 액션)
   먹이를 먹어 DNA를 모으고, 진화 창에서 기관을 산다. 다섯 번 자라면 다세포 생물로 진화해 다음 단계로 간다.
   여기서 고른 입(초식·육식·잡식)과 기관은 계보(G.lin)에 남아 은하 시대 보너스가 된다. */
const CELL = (() => {
  const PARTS = {
    filter: { n: '여과 입', d: '떠다니는 조류를 걸러 먹습니다(초식). 2단계는 조류 DNA +50%와 넓은 흡입 범위.', max: 2, cost: [14, 20] },
    jaw: { n: '턱', d: '고깃덩이를 먹고 다른 세포를 물어뜯습니다(육식). 단계마다 무는 힘이 세집니다.', max: 3, cost: [16, 24, 34] },
    flag: { n: '편모', d: '헤엄 속도 +20%', max: 3, cost: [10, 18, 28] },
    cilia: { n: '섬모', d: '가속·방향 전환이 빨라지고 돌진(⚡)을 쓸 수 있습니다.', max: 2, cost: [12, 22] },
    spike: { n: '가시', d: '몸에 닿은 세포에게 계속 피해를 줍니다.', max: 3, cost: [12, 20, 30] },
    poison: { n: '독샘', d: '헤엄치는 동안 독 구름을 남겨 뒤쫓는 적을 녹입니다.', max: 2, cost: [18, 30] },
    membrane: { n: '두꺼운 막', d: '최대 체력 +35%', max: 3, cost: [10, 18, 28] },
    chloro: { n: '엽록체', d: '빛으로 체력을 되찾고 DNA를 조금씩 얻습니다.', max: 2, cost: [16, 30] },
    eye: { n: '안점', d: '더 넓게 보고, 화면 밖에서 다가오는 포식자를 화살표로 알려 줍니다.', max: 2, cost: [10, 20] },
  };
  const GROW = [0, 30, 80, 150, 250];     // 크기 1~5에 이르는 누적 DNA
  const MULTI_COST = 40;
  const KINDS = {
    grazer: { n: '떠돌이 섬모충', hue: 150, parts: { cilia: 1, filter: 1 }, spd: 55, hp: 1, size: [0.5, 1.05] },
    spiker: { n: '가시 포자체', hue: 40, parts: { spike: 3 }, spd: 22, hp: 2, size: [0.75, 1.35] },
    hunter: { n: '사냥 편모충', hue: 355, parts: { flag: 2, jaw: 2, eye: 1 }, spd: 92, hp: 1.3, size: [0.75, 1.3] },
    giant: { n: '거대 포식자', hue: 300, parts: { flag: 3, jaw: 3, eye: 2, spike: 1 }, spd: 70, hp: 5, size: [2.1, 2.7] },
  };

  let C = null;          // 저장되는 상태 (G.cell)
  let W = null;          // 저장되지 않는 실시간 세계
  let cv, g, raf = 0, last = 0, paused = false, hudT = 0;
  const keys = {};
  const ptr = { on: false, x: 0, y: 0 };

  /* ── 상태 ── */
  function fresh() {
    return { dna: 0, earned: 0, size: 1, parts: {}, mouth: null, hp: 30, eaten: { p: 0, m: 0 }, kills: 0, deaths: 0, time: 0 };
  }
  const lv = k => C.parts[k] || 0;
  const radius = () => 14 + (C.size - 1) * 6;
  const maxHp = () => Math.round((30 + 12 * (C.size - 1)) * (1 + 0.35 * lv('membrane')));
  const speed = () => 120 * (1 + 0.2 * lv('flag'));
  const biteDmg = () => [0, 8, 13, 20][lv('jaw')] * (1 + 0.18 * (C.size - 1));

  function newWorld() {
    W = { p: { x: 0, y: 0, vx: 0, vy: 0, ang: 0, cool: 0, dash: 0, dashCool: 0, hurtT: 9, dead: 0, cloudT: 0 },
      foods: [], npcs: [], clouds: [], fx: [], t: 0, cam: { x: 0, y: 0 } };
    for (let i = 0; i < 70; i++) spawnFood(true);
    for (let i = 0; i < 10; i++) spawnNpc(true);
  }
  const viewR = () => { const s = scale(); return Math.hypot(cv.clientWidth, cv.clientHeight) / 2 / s; };
  function scale() {
    const m = Math.min(cv.clientWidth, cv.clientHeight);
    return (m / 560) * (1.25 - 0.09 * C.size) * (lv('eye') ? 1 - 0.1 * lv('eye') : 1);
  }
  function ringPos(near) {
    const vr = viewR();
    const a = Math.random() * Math.PI * 2, d = near ? Math.random() * vr * 1.6 + 40 : vr * (1.1 + Math.random() * 0.6);
    return { x: W.p.x + Math.cos(a) * d, y: W.p.y + Math.sin(a) * d };
  }
  function spawnFood(near, type) {
    const p = ringPos(near);
    const t = type || (Math.random() < 0.82 ? 'p' : 'm');
    W.foods.push({ x: p.x, y: p.y, t, r: t === 'p' ? 5 + Math.random() * 3 : 6 + Math.random() * 3, ph: Math.random() * 6, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6 });
  }
  function spawnNpc(near) {
    const r0 = radius();
    let kind = wkind();
    const K = KINDS[kind];
    const p = ringPos(near);
    if (near && Math.hypot(p.x - W.p.x, p.y - W.p.y) < 260) { p.x += 300; }
    const r = r0 * (K.size[0] + Math.random() * (K.size[1] - K.size[0]));
    const hp = Math.round((10 + r * 0.9) * K.hp);
    W.npcs.push({ kind, x: p.x, y: p.y, vx: 0, vy: 0, r, hp, max: hp, ang: Math.random() * 6.28, cool: 0, wander: Math.random() * 6.28, chase: 0, hurt: 0, seed: Math.random() * 10 });
  }
  function wkind() {
    const giants = W.npcs.filter(n => n.kind === 'giant').length;
    const opts = [['grazer', 5], ['spiker', 2], ['hunter', 2 + C.size * 0.6]];
    if (C.size >= 3 && giants < 1) opts.push(['giant', 0.5]);
    return wpick(opts, o => o[1])[0];
  }

  /* ── 갱신 ── */
  function update(dt) {
    W.t += dt; C.time += dt;
    const P = W.p, r = radius();
    if (P.dead > 0) {
      P.dead -= dt;
      if (P.dead <= 0) { C.hp = maxHp(); P.hurtT = 9; UI.toast('새 세포가 다시 깨어났습니다'); }
      return;
    }
    // 이동 입력
    let ix = 0, iy = 0;
    if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
    if (keys.w || keys.arrowup) iy -= 1; if (keys.s || keys.arrowdown) iy += 1;
    if (!ix && !iy && ptr.on) {
      const s = scale(), cx = cv.clientWidth / 2 + (P.x - W.cam.x) * s, cy = cv.clientHeight / 2 + (P.y - W.cam.y) * s;
      const dx = ptr.x - cx, dy = ptr.y - cy, d = Math.hypot(dx, dy);
      if (d > 8) { const k = Math.min(1, d / 90); ix = dx / d * k; iy = dy / d * k; }
    }
    const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
    let sp = speed();
    if (P.dash > 0) { P.dash -= dt; sp *= 2.6; }
    P.dashCool = Math.max(0, P.dashCool - dt);
    const acc = 3 + 2.5 * lv('cilia');
    P.vx = lerp(P.vx, ix * sp, Math.min(1, acc * dt)); P.vy = lerp(P.vy, iy * sp, Math.min(1, acc * dt));
    if (P.dash > 0 && il < 0.1) { P.vx = Math.cos(P.ang) * sp; P.vy = Math.sin(P.ang) * sp; }
    P.x += P.vx * dt; P.y += P.vy * dt;
    const v = Math.hypot(P.vx, P.vy);
    if (v > 8) P.ang = angLerp(P.ang, Math.atan2(P.vy, P.vx), Math.min(1, (5 + 3 * lv('cilia')) * dt));
    P.cool = Math.max(0, P.cool - dt);
    P.hurtT += dt;
    // 재생·광합성
    const mh = maxHp();
    let regen = 0.5 * lv('chloro') + (P.hurtT > 3 ? 1.5 + 1.2 * lv('chloro') : 0);
    C.hp = Math.min(mh, C.hp + regen * dt);
    if (lv('chloro')) gain(0.07 * lv('chloro') * dt, true);
    // 독 구름
    if (lv('poison') && v > 40) {
      P.cloudT -= dt;
      if (P.cloudT <= 0) { P.cloudT = 0.35; W.clouds.push({ x: P.x - Math.cos(P.ang) * r, y: P.y - Math.sin(P.ang) * r, r: r * 0.9, life: 2.2 }); }
    }
    for (const c of W.clouds) c.life -= dt;
    W.clouds = W.clouds.filter(c => c.life > 0);

    // 먹이
    const pickR = r + 4 + 6 * lv('filter');
    for (const f of W.foods) {
      f.x += f.vx * dt; f.y += f.vy * dt; f.ph += dt;
      const d = Math.hypot(f.x - P.x, f.y - P.y);
      if (f.t === 'p' && lv('filter') && d < pickR + f.r) { f.eat = 1; C.eaten.p++; gain(lv('filter') >= 2 ? 3 : 2); burst(f.x, f.y, '#8fe38a', 5); }
      else if (f.t === 'm' && lv('jaw') && d < r + f.r + 4) { f.eat = 1; C.eaten.m++; gain(3); burst(f.x, f.y, '#ff8a7a', 5); }
      else if (lv('filter') && f.t === 'p' && d < pickR * 2.2) { f.x += (P.x - f.x) * dt * 2; f.y += (P.y - f.y) * dt * 2; }
    }
    // 이웃 세포
    for (const n of W.npcs) npcUpdate(n, dt, r);
    W.npcs = W.npcs.filter(n => !n.gone);
    const vr = viewR();
    W.foods = W.foods.filter(f => !f.eat && Math.hypot(f.x - P.x, f.y - P.y) < vr * 2.2);
    W.npcs = W.npcs.filter(n => Math.hypot(n.x - P.x, n.y - P.y) < vr * 2.6);
    while (W.foods.length < 62 + C.size * 4) spawnFood(false, Math.random() < (lv('jaw') && !lv('filter') ? 0.3 : 0.12) ? 'm' : 'p');
    while (W.npcs.length < 9 + C.size * 2) spawnNpc(false);
    // 효과
    for (const p of W.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    W.fx = W.fx.filter(p => p.life > 0);
    W.cam.x = lerp(W.cam.x, P.x, Math.min(1, dt * 6)); W.cam.y = lerp(W.cam.y, P.y, Math.min(1, dt * 6));
    if (C.hp <= 0) die();
  }
  function npcUpdate(n, dt, pr) {
    const K = KINDS[n.kind], P = W.p;
    const dx = P.x - n.x, dy = P.y - n.y, d = Math.hypot(dx, dy) || 1;
    let tx = 0, ty = 0, sp = K.spd * (1 + 0.04 * C.size);
    const threat = (lv('jaw') || lv('spike') >= 2) && pr > n.r * 1.2;
    const alive = P.dead <= 0;
    if (n.kind === 'hunter' || n.kind === 'giant') {
      if (alive && !threat && C.time > 15 && d < 300 + n.r && n.chase < 7) { tx = dx / d; ty = dy / d; n.chase += dt; }
      else if (alive && threat && d < 260) { tx = -dx / d; ty = -dy / d; }
      else { n.chase = Math.max(0, n.chase - dt * 0.6); wander(n, dt); tx = Math.cos(n.wander) * 0.5; ty = Math.sin(n.wander) * 0.5; }
    } else if (n.kind === 'grazer') {
      if (alive && lv('jaw') && pr > n.r * 0.85 && d < 220) { tx = -dx / d; ty = -dy / d; sp *= 1.15; }
      else { wander(n, dt); tx = Math.cos(n.wander) * 0.6; ty = Math.sin(n.wander) * 0.6; }
    } else { wander(n, dt * 0.4); tx = Math.cos(n.wander) * 0.4; ty = Math.sin(n.wander) * 0.4; }
    n.vx = lerp(n.vx, tx * sp, Math.min(1, 2.5 * dt)); n.vy = lerp(n.vy, ty * sp, Math.min(1, 2.5 * dt));
    n.x += n.vx * dt; n.y += n.vy * dt;
    if (Math.hypot(n.vx, n.vy) > 5) n.ang = angLerp(n.ang, Math.atan2(n.vy, n.vx), Math.min(1, 4 * dt));
    n.cool = Math.max(0, n.cool - dt); n.hurt = Math.max(0, n.hurt - dt);
    // 독 구름
    for (const c of W.clouds) if (Math.hypot(c.x - n.x, c.y - n.y) < c.r + n.r) { hit(n, [0, 7, 12][lv('poison')] * dt, false); break; }
    if (!alive || n.gone) return;
    // 접촉
    const touch = d < pr + n.r;
    if (!touch) return;
    // 밀어내기
    const ov = pr + n.r - d, tot = pr * pr + n.r * n.r;
    P.x += dx / d * ov * (n.r * n.r / tot); P.y += dy / d * ov * (n.r * n.r / tot);
    n.x -= dx / d * ov * (pr * pr / tot); n.y -= dy / d * ov * (pr * pr / tot);
    // 통째로 삼키기
    if (lv('jaw') && n.r < pr * 0.5) {
      n.gone = 1; C.kills++; C.eaten.m++; gain(3 + Math.round(n.r / 6)); burst(n.x, n.y, '#ff9a8a', 10); return;
    }
    if (lv('jaw') && W.p.cool <= 0) { W.p.cool = 0.6; hit(n, biteDmg(), true); }
    if (lv('spike')) hit(n, [0, 6, 11, 18][lv('spike')] * dt, false);
    if (n.gone) return;
    if (n.kind === 'spiker') hurt(9 * (1 + 0.15 * C.size) * dt, false);
    if ((n.kind === 'hunter' || n.kind === 'giant') && n.cool <= 0) {
      n.cool = 0.75;
      const base = n.kind === 'giant' ? 14 : 5;
      hurt((base + n.r * 0.18) * (lv('spike') ? 0.85 : 1), true);
    }
  }
  function wander(n, dt) { n.wander += (Math.sin(W.t * 0.7 + n.seed) * 1.2) * dt; }
  function hit(n, dmg, big) {
    n.hp -= dmg; n.hurt = 0.15;
    if (big) burst(n.x, n.y, '#ffd0c0', 4);
    if (n.hp <= 0 && !n.gone) {
      n.gone = 1; C.kills++;
      const k = 2 + Math.floor(n.r / 11);
      for (let i = 0; i < k; i++) W.foods.push({ x: n.x + (Math.random() - 0.5) * n.r, y: n.y + (Math.random() - 0.5) * n.r, t: 'm', r: 6 + Math.random() * 3, ph: 0, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40 });
      burst(n.x, n.y, `hsl(${KINDS[n.kind].hue},70%,60%)`, 14);
    }
  }
  function hurt(dmg, big) {
    C.hp -= dmg; W.p.hurtT = 0;
    if (big) { burst(W.p.x, W.p.y, '#ff5a5a', 6); flash = 0.25; }
  }
  let flash = 0;
  function die() {
    C.deaths++;
    const lost = Math.floor(C.dna * 0.25);
    C.dna -= lost;
    W.p.dead = 1.6; W.p.vx = W.p.vy = 0;
    burst(W.p.x, W.p.y, `hsl(${O.G.lin.hue},70%,60%)`, 24);
    UI.toast(`세포가 분해되었습니다${lost ? ` · DNA −${lost}` : ''}`, 'bad');
    // 근처 포식자 흩어 놓기
    for (const n of W.npcs) if ((n.kind === 'hunter' || n.kind === 'giant') && Math.hypot(n.x - W.p.x, n.y - W.p.y) < 500) { n.chase = 99; n.x += (n.x - W.p.x) * 1.5; n.y += (n.y - W.p.y) * 1.5; }
  }
  function gain(x, quiet) {
    C.dna += x; C.earned += x;
    if (C.size < 5 && C.earned >= GROW[C.size]) {
      C.size++;
      C.hp = maxHp();
      UI.toast(`몸이 자랐습니다! 크기 ${C.size}/5`, 'good');
      if (C.size === 5) UI.toast('🧬 진화 창에서 다세포 생물로 진화할 수 있습니다', 'good');
    }
  }
  function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 30 + Math.random() * 90; W.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.4, col }); }
  }
  function angLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; }

  /* ── 그리기 ── */
  function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function drawBg(w, h, s) {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#0c3b44'); grd.addColorStop(1, '#06171f');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // 빛줄기
    g.save(); g.globalAlpha = 0.07;
    for (let i = 0; i < 5; i++) {
      const x = ((i * 0.23 + Math.sin(W.t * 0.05 + i) * 0.05) % 1) * w * 1.3 - w * 0.15;
      g.fillStyle = '#bff'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 60, 0); g.lineTo(x + 220, h); g.lineTo(x + 120, h); g.fill();
    }
    g.restore();
    // 시차 부유물
    for (let L = 0; L < 3; L++) {
      const par = [0.25, 0.5, 0.8][L], cell = [140, 110, 90][L];
      const ox = W.cam.x * par * s, oy = W.cam.y * par * s, cs = cell * s;
      const x0 = Math.floor((ox - w / 2) / cs) - 1, x1 = Math.floor((ox + w / 2) / cs) + 1;
      const y0 = Math.floor((oy - h / 2) / cs) - 1, y1 = Math.floor((oy + h / 2) / cs) + 1;
      g.fillStyle = `rgba(170,230,230,${0.06 + L * 0.05})`;
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const hv = hash(cx, cy, L + 1);
        if (hv > 0.7) continue;
        const px = (cx + hash(cx, cy, L + 9)) * cs - ox + w / 2, py = (cy + hash(cx, cy, L + 19)) * cs - oy + h / 2;
        const rr = (0.6 + hv * 2.4) * (L + 1) * 0.6 * s;
        g.beginPath(); g.arc(px, py, Math.max(0.6, rr), 0, 6.28); g.fill();
      }
    }
  }
  function render() {
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = scale();
    drawBg(w, h, s);
    const T = (x, y) => [w / 2 + (x - W.cam.x) * s, h / 2 + (y - W.cam.y) * s];
    // 독 구름
    for (const c of W.clouds) {
      const [x, y] = T(c.x, c.y);
      const gr = g.createRadialGradient(x, y, 0, x, y, c.r * s);
      gr.addColorStop(0, `rgba(170,90,230,${0.32 * c.life / 2.2})`); gr.addColorStop(1, 'rgba(170,90,230,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, c.r * s, 0, 6.28); g.fill();
    }
    // 먹이
    for (const f of W.foods) {
      const [x, y] = T(f.x, f.y), rr = f.r * s;
      if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
      if (f.t === 'p') {
        g.fillStyle = 'rgba(120,230,120,0.18)'; g.beginPath(); g.arc(x, y, rr * 2, 0, 6.28); g.fill();
        g.fillStyle = '#7fdc6e'; g.beginPath();
        for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + f.ph * 0.5; g.ellipse(x + Math.cos(a) * rr * 0.45, y + Math.sin(a) * rr * 0.45, rr * 0.55, rr * 0.4, a, 0, 6.28); }
        g.fill();
      } else {
        g.fillStyle = '#d4584a'; g.beginPath();
        g.moveTo(x + rr, y); for (let k = 1; k < 7; k++) { const a = k / 7 * 6.28 + f.ph * 0.2, q = rr * (0.7 + 0.3 * Math.sin(k * 2.3 + f.r)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
        g.fill(); g.fillStyle = '#f08a76'; g.beginPath(); g.arc(x - rr * 0.2, y - rr * 0.2, rr * 0.3, 0, 6.28); g.fill();
      }
    }
    // 세포들
    const pr = radius();
    for (const n of W.npcs) {
      const [x, y] = T(n.x, n.y);
      if (x < -n.r * s * 3 || y < -n.r * s * 3 || x > w + n.r * s * 3 || y > h + n.r * s * 3) continue;
      const K = KINDS[n.kind];
      const danger = (n.kind === 'hunter' || n.kind === 'giant') && !(pr > n.r * 1.2 && (lv('jaw') || lv('spike') >= 2));
      if (danger) { g.strokeStyle = 'rgba(255,80,80,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, n.r * s * 1.35, 0, 6.28); g.stroke(); }
      const edible = lv('jaw') && n.r < pr * 0.5;
      if (edible) { g.strokeStyle = 'rgba(140,255,160,0.45)'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.arc(x, y, n.r * s * 1.3, 0, 6.28); g.stroke(); g.setLineDash([]); }
      drawCell(g, x, y, n.r * s, n.ang, { hue: K.hue, parts: K.parts, seed: n.seed, hurt: n.hurt }, W.t);
      if (n.hp < n.max) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - n.r * s, y - n.r * s - 9, n.r * s * 2, 4); g.fillStyle = '#ff8a6a'; g.fillRect(x - n.r * s, y - n.r * s - 9, n.r * s * 2 * Math.max(0, n.hp / n.max), 4); }
    }
    // 플레이어
    const P = W.p;
    if (P.dead <= 0) {
      const [x, y] = T(P.x, P.y);
      drawCell(g, x, y, pr * s, P.ang, { hue: O.G.lin.hue, parts: C.parts, seed: 1, player: true, hurt: P.hurtT < 0.15 ? 0.15 : 0 }, W.t);
    }
    for (const p of W.fx) { const [x, y] = T(p.x, p.y); g.globalAlpha = Math.min(1, p.life * 2.5); g.fillStyle = p.col; g.fillRect(x - 2, y - 2, 4, 4); }
    g.globalAlpha = 1;
    // 화면 밖 위협 화살표
    if (lv('eye') && P.dead <= 0) {
      for (const n of W.npcs) {
        if (n.kind !== 'hunter' && n.kind !== 'giant') continue;
        const [x, y] = T(n.x, n.y);
        if (x > 0 && y > 0 && x < w && y < h) continue;
        const d = Math.hypot(n.x - P.x, n.y - P.y); if (d > 520 * lv('eye')) continue;
        const a = Math.atan2(n.y - P.y, n.x - P.x);
        const ex = clamp(w / 2 + Math.cos(a) * w, 22, w - 22), ey = clamp(h / 2 + Math.sin(a) * h, 70, h - 22);
        g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = n.kind === 'giant' ? '#ff4fd8' : '#ff6a5a';
        g.beginPath(); g.moveTo(12, 0); g.lineTo(-8, -8); g.lineTo(-8, 8); g.fill(); g.restore();
      }
    }
    if (flash > 0) { g.fillStyle = `rgba(255,40,40,${flash * 0.6})`; g.fillRect(0, 0, w, h); }
  }

  /* 세포 그리기 (미리보기·은하 초상에서도 씀) */
  function drawCell(g, x, y, r, ang, look, t) {
    const P = look.parts || {}, h = look.hue, sd = look.seed || 0;
    const L = k => P[k] || 0;
    g.save(); g.translate(x, y); g.rotate(ang);
    // 편모
    g.strokeStyle = `hsla(${h},55%,72%,0.85)`; g.lineWidth = Math.max(1, r * 0.09); g.lineCap = 'round';
    for (let i = 0; i < L('flag'); i++) {
      const off = (i - (L('flag') - 1) / 2) * r * 0.45;
      g.beginPath(); g.moveTo(-r * 0.92, off);
      for (let k = 1; k <= 12; k++) { const u = k / 12; g.lineTo(-r * 0.92 - u * r * 2.0, off + Math.sin(u * 9 - t * 14 + i * 2) * r * 0.22 * u + off * u * 0.5); }
      g.stroke();
    }
    // 가시
    if (L('spike')) {
      const n = 5 + L('spike') * 3;
      g.fillStyle = `hsl(${(h + 30) % 360},45%,82%)`;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + 0.3, rr = r * 0.95, len = r * (0.32 + 0.08 * L('spike'));
        g.beginPath(); g.moveTo(Math.cos(a - 0.14) * rr, Math.sin(a - 0.14) * rr); g.lineTo(Math.cos(a) * (rr + len), Math.sin(a) * (rr + len)); g.lineTo(Math.cos(a + 0.14) * rr, Math.sin(a + 0.14) * rr); g.fill();
      }
    }
    // 섬모
    if (L('cilia')) {
      g.strokeStyle = `hsla(${h},50%,80%,0.6)`; g.lineWidth = Math.max(0.8, r * 0.035);
      const n = 18 + L('cilia') * 8;
      for (let k = 0; k < n; k++) {
        const a = k / n * Math.PI * 2, w = Math.sin(t * 16 + k) * 0.25;
        g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + w * 0.2) * r * 1.18, Math.sin(a + w * 0.2) * r * 1.18); g.stroke();
      }
    }
    // 막
    const N = 30;
    g.beginPath();
    for (let k = 0; k <= N; k++) {
      const a = k / N * Math.PI * 2;
      const rr = r * (1 + 0.045 * Math.sin(3 * a + t * 2.2 + sd) + 0.03 * Math.sin(5 * a - t * 3 + sd * 2));
      k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    const thick = L('membrane');
    const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
    gr.addColorStop(0, `hsla(${h},70%,${look.hurt ? 85 : 66}%,0.92)`); gr.addColorStop(1, `hsla(${h},65%,${look.hurt ? 60 : 32}%,0.92)`);
    g.fillStyle = gr; g.fill();
    g.strokeStyle = `hsla(${h},70%,${80 - thick * 6}%,0.95)`; g.lineWidth = Math.max(1.2, r * (0.06 + 0.04 * thick)); g.stroke();
    // 엽록체
    if (L('chloro')) {
      g.fillStyle = 'rgba(80,210,90,0.85)';
      for (let k = 0; k < 3 + L('chloro') * 3; k++) { const a = k * 2.4 + sd, q = r * (0.35 + (k % 3) * 0.17); g.beginPath(); g.ellipse(Math.cos(a) * q, Math.sin(a) * q, r * 0.12, r * 0.07, a, 0, 6.28); g.fill(); }
    }
    // 독샘
    if (L('poison')) { g.fillStyle = 'rgba(180,90,240,0.85)'; g.beginPath(); g.arc(-r * 0.55, 0, r * (0.18 + 0.06 * L('poison')), 0, 6.28); g.fill(); }
    // 핵
    g.fillStyle = `hsla(${(h + 200) % 360},40%,25%,0.6)`; g.beginPath(); g.arc(-r * 0.15, r * 0.12, r * 0.28, 0, 6.28); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(-r * 0.2, r * 0.05, r * 0.1, 0, 6.28); g.fill();
    // 입
    if (L('filter')) {
      g.strokeStyle = `hsl(${h},40%,88%)`; g.lineWidth = Math.max(1, r * 0.06);
      g.beginPath(); g.arc(r * 0.98, 0, r * (0.22 + 0.06 * L('filter')), Math.PI * 0.5, Math.PI * 1.5, true); g.stroke();
      for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(r * 0.98, k * r * 0.08); g.lineTo(r * 1.25, k * r * 0.13); g.stroke(); }
    }
    if (L('jaw')) {
      const open = 0.25 + 0.2 * Math.sin(t * 7 + sd), s2 = 0.32 + 0.08 * L('jaw');
      g.fillStyle = `hsl(${(h + 10) % 360},30%,90%)`;
      for (const sgn of [-1, 1]) {
        g.save(); g.translate(r * 0.85, sgn * r * 0.18); g.rotate(sgn * open);
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * s2 * 1.2, sgn * r * 0.05, r * s2 * 1.5, -sgn * r * 0.12); g.quadraticCurveTo(r * s2 * 0.8, sgn * r * 0.12, 0, sgn * r * 0.14); g.fill();
        g.restore();
      }
    }
    // 눈
    const eyes = L('eye');
    for (let k = 0; k < eyes; k++) {
      const ey = eyes === 1 ? -r * 0.3 : (k ? 1 : -1) * r * 0.35;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(r * 0.45, ey, r * 0.17, 0, 6.28); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(r * 0.52, ey, r * 0.09, 0, 6.28); g.fill();
    }
    g.restore();
  }

  /* ── 화면 ── */
  function hudHtml() {
    const mh = maxHp(), next = C.size < 5 ? GROW[C.size] : null, prev = GROW[C.size - 1];
    return `<div class="hud-l">
        <div class="hrow"><span class="lab">체력</span>${bar(C.hp / mh, 'hp')}<span class="num">${Math.ceil(C.hp)}/${mh}</span></div>
        <div class="hrow"><span class="lab">크기 ${C.size}/5</span>${bar(next ? (C.earned - prev) / (next - prev) : 1, 'grow')}<span class="num">${next ? Math.floor(C.earned) + '/' + next : '최대'}</span></div>
        <div class="dna">🧬 <b>${Math.floor(C.dna)}</b> DNA</div>
      </div>
      <div class="hud-r">
        <button class="btn evo-btn ${canBuyAny() ? 'glow' : ''}" data-a="c.evo">🧬 진화</button>
        <button class="btn icon" data-a="c.pause" aria-label="일시 정지">${paused ? '▶' : '⏸'}</button>
        <button class="btn icon" data-a="ui.menu" aria-label="메뉴">☰</button>
      </div>`;
  }
  function canBuyAny() {
    if (C.size >= 5 && C.dna >= MULTI_COST) return true;
    for (const k in PARTS) { const l = lv(k); if (l < PARTS[k].max && C.dna >= PARTS[k].cost[l]) return true; }
    return false;
  }
  function renderHud() {
    patch($('#cellHud'), hudHtml());
    const d = $('#dashBtn');
    if (d) { d.hidden = !lv('cilia'); d.classList.toggle('cool', W.p.dashCool > 0); }
  }
  function editorHtml() {
    const cards = Object.entries(PARTS).map(([k, p]) => {
      const l = lv(k), maxed = l >= p.max, cost = maxed ? 0 : p.cost[l];
      return `<div class="pcard ${maxed ? 'max' : ''}">
        <div class="ph"><b>${p.n}</b><span class="pips">${'●'.repeat(l)}${'○'.repeat(p.max - l)}</span></div>
        <p>${p.d}</p>
        ${maxed ? '<span class="dim small">최대</span>' : `<button class="btn small ${C.dna >= cost ? 'primary' : ''}" data-a="c.buy" data-v="${k}" ${C.dna >= cost ? '' : 'disabled'}>🧬 ${cost}</button>`}
      </div>`;
    }).join('');
    const diet = dietOf();
    return `<h2>진화</h2>
      <div class="mbody">
        <div class="evo-top"><canvas id="prev" width="220" height="160"></canvas>
          <div><p>보유 DNA <b class="gold">${Math.floor(C.dna)}</b> · 크기 <b>${C.size}/5</b></p>
          <p class="dim small">식성: <b>${{ herb: '초식', carn: '육식', omni: '잡식' }[diet]}</b> · 먹은 조류 ${C.eaten.p} · 고기 ${C.eaten.m} · 사냥 ${C.kills}</p>
          ${C.size >= 5 ? `<button class="btn primary" data-a="c.multi" ${C.dna >= MULTI_COST ? '' : 'disabled'}>다세포 생물로 진화 (🧬 ${MULTI_COST})</button>` : `<p class="dim small">크기 5에 이르면 다세포 생물로 진화할 수 있습니다 (누적 DNA ${GROW[4]}).</p>`}
          </div></div>
        <div class="pgrid">${cards}</div>
      </div>`;
  }
  let prevRaf = 0;
  function openEditor() {
    pause(true);
    UI.modal(editorHtml(), { cls: 'wide', onClose: () => { cancelAnimationFrame(prevRaf); pause(false); } });
    animPreview();
  }
  function animPreview() {
    cancelAnimationFrame(prevRaf);
    const pv = $('#prev'); if (!pv) return;
    const pg = pv.getContext('2d');
    const loop = t => {
      if (!pv.isConnected) return;
      pg.clearRect(0, 0, 220, 160);
      const gr = pg.createRadialGradient(110, 80, 10, 110, 80, 120); gr.addColorStop(0, '#0f4a55'); gr.addColorStop(1, '#071a22');
      pg.fillStyle = gr; pg.fillRect(0, 0, 220, 160);
      drawCell(pg, 120, 80, 42, -0.15, { hue: O.G.lin.hue, parts: C.parts, seed: 1 }, t / 1000);
      prevRaf = requestAnimationFrame(loop);
    };
    prevRaf = requestAnimationFrame(loop);
  }
  function dietOf() { const f = lv('filter'), j = lv('jaw'); return f && j ? 'omni' : j ? 'carn' : 'herb'; }

  function finish() {
    const lin = O.G.lin;
    lin.diet = dietOf();
    lin.cellParts = Object.assign({}, C.parts);
    const min = Math.round(C.time / 60);
    const dname = { herb: '조류를 걸러 먹는 초식', carn: '다른 세포를 사냥하는 육식', omni: '무엇이든 먹는 잡식' }[lin.diet];
    const gains = SD.lineageTraits(lin).filter(x => x.src === 'cell').map(x => `<b>${x.n}</b> — ${x.d}`);
    O.complete('cell', {
      title: '원시 바다의 세포',
      text: `${esc(lin.name)}의 조상은 ${dname} 세포였다. 약 ${Math.max(1, min)}분 동안 조류 ${C.eaten.p}덩이와 고기 ${C.eaten.m}점을 먹고 세포 ${C.kills}개를 사냥했으며, ${C.deaths}번 분해되었다가 다시 깨어났다. 마침내 여러 세포가 하나로 뭉쳐 다세포 생물이 되었다.`,
      gains,
    });
  }

  /* ── 루프·입력 ── */
  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    if (!paused) update(dt);
    if (flash > 0) flash = Math.max(0, flash - dt);
    render();
    hudT -= dt; if (hudT <= 0) { hudT = 0.2; renderHud(); }
  }
  function pause(on) { paused = on; renderHud(); }
  function onKey(e, down) {
    if (UI.modalOpen) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { keys[k] = down; e.preventDefault(); }
    if (down && k === ' ') { dash(); e.preventDefault(); }
    if (down && k === 'e') openEditor();
    if (down && k === 'p') pause(!paused);
  }
  const kd = e => onKey(e, true), ku = e => onKey(e, false);
  function dash() {
    if (!lv('cilia') || W.p.dashCool > 0 || W.p.dead > 0) return;
    W.p.dash = 0.35; W.p.dashCool = lv('cilia') >= 2 ? 2.5 : 4;
  }
  function bindPointer() {
    const pos = e => { const r = cv.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; };
    cv.addEventListener('pointerdown', e => { ptr.on = true; pos(e); try { cv.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault(); });
    cv.addEventListener('pointermove', e => { pos(e); });
    const up = () => { ptr.on = false; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
  }
  const vis = () => { if (document.hidden) pause(true); };

  return {
    PARTS, drawCell,
    enter() {
      const G = O.G;
      if (!G.cell) G.cell = fresh();
      C = G.cell;
      $('#app').innerHTML = `<div class="stage cell"><canvas id="cv"></canvas><div class="hud" id="cellHud"></div>
        <button class="dash-btn" id="dashBtn" data-a="c.dash" hidden>⚡ 돌진</button></div>`;
      cv = $('#cv'); g = cv.getContext('2d');
      newWorld();
      bindPointer();
      addEventListener('keydown', kd); addEventListener('keyup', ku);
      document.addEventListener('visibilitychange', vis);
      paused = false; last = performance.now();
      raf = requestAnimationFrame(loop);
      if (!C.mouth) {
        paused = true;
        UI.modal(`<h2>원시 바다</h2><div class="mbody"><p>따뜻한 바다 밑바닥에서 작은 세포 하나가 눈을 떴습니다. 무엇을 먹으며 살아갈까요?</p>
          <div class="choice2">
            <button class="choice" data-a="c.mouth" data-v="filter"><b>여과 입 — 초식</b><span>떠다니는 조류를 먹습니다. 안전하지만 포식자를 피해 다녀야 합니다.</span></button>
            <button class="choice" data-a="c.mouth" data-v="jaw"><b>턱 — 육식</b><span>고기를 먹고 작은 세포를 사냥합니다. 먹이가 드물지만 강해집니다.</span></button>
          </div><p class="dim small">나중에 다른 입도 얻으면 잡식이 됩니다.</p></div>`, { noX: true, cls: 'lock' });
      }
    },
    leave() {
      cancelAnimationFrame(raf); cancelAnimationFrame(prevRaf);
      removeEventListener('keydown', kd); removeEventListener('keyup', ku);
      document.removeEventListener('visibilitychange', vis);
      for (const k in keys) keys[k] = false;
    },
    pause,
    act(a, el) {
      const v = el.dataset.v;
      if (a === 'c.mouth') {
        C.mouth = v; C.parts[v] = 1; UI.close(); paused = false;
        UI.toast(isTouch() ? '화면을 누르고 있으면 그쪽으로 헤엄칩니다' : '마우스를 누른 채 움직이거나 WASD로 헤엄칩니다');
        setTimeout(() => O.cur === 'cell' && UI.toast(v === 'filter' ? '초록 조류를 먹어 DNA를 모으세요' : '붉은 고깃덩이를 먹고, 점선 테두리의 작은 세포는 통째로 삼킬 수 있습니다'), 1800);
        setTimeout(() => O.cur === 'cell' && UI.toast('붉은 테두리의 세포는 포식자입니다. 피하세요!', 'warn'), 4200);
      }
      else if (a === 'c.evo') openEditor();
      else if (a === 'c.pause') pause(!paused);
      else if (a === 'c.dash') dash();
      else if (a === 'c.buy') {
        const p = PARTS[v], l = lv(v);
        if (l >= p.max || C.dna < p.cost[l]) return;
        C.dna -= p.cost[l]; C.parts[v] = l + 1;
        if (v === 'membrane') C.hp += maxHp() * 0.25;
        C.hp = Math.min(C.hp, maxHp());
        patch($('#modal .mbox'), '<button class="mx" data-a="ui.close" aria-label="닫기">✕</button>' + editorHtml());
        animPreview();
        UI.toast(`${p.n} ${l + 1}단계를 얻었습니다`, 'good');
      }
      else if (a === 'c.multi') {
        if (C.size < 5 || C.dna < MULTI_COST) return;
        C.dna -= MULTI_COST;
        UI._close = null; UI.close();
        finish();
      }
    },
    quick(lin) {
      lin.diet = pick(['herb', 'carn', 'omni']);
      const parts = { filter: lin.diet !== 'carn' ? 1 + (Math.random() < 0.5 ? 1 : 0) : 0, jaw: lin.diet !== 'herb' ? 1 + Math.floor(Math.random() * 2) : 0 };
      for (const k of shuffle(['flag', 'cilia', 'spike', 'poison', 'membrane', 'chloro', 'eye']).slice(0, 4)) parts[k] = 1 + Math.floor(Math.random() * 2);
      for (const k in parts) if (!parts[k]) delete parts[k];
      lin.cellParts = parts;
      lin.chron.push({ stage: 'cell', title: '원시 바다의 세포', text: `${esc(lin.name)}의 조상은 원시 바다의 작은 세포였다. (건너뛴 단계)`, gains: [] });
    },
  };
})();
function isTouch() { return matchMedia('(pointer: coarse)').matches; }
O.stages.cell = CELL;
