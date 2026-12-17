'use strict';
/* 전국 가문기 — 입체 지도의 일본 건축(map3d.js가 three.js를 불러온 뒤 부른다).
   그림 파일 없이 캔버스에 질감 묶음(아틀라스)을 그리고, 건물마다 한 덩어리 도형을 만들어 InstancedMesh로 늘어놓는다.
   · 성: 이시가키(돌담) 위 천수각(층마다 회반죽 벽·격자창·아래 판벽, 처마가 휜 지붕, 지도리하후, 금 샤치호코)·야구라(망루)·도베이(흙담)·해자
     천수각이 서기 전에는 무가 저택(야카타: 노송 껍질 지붕 본채·흙담·문 망루)으로 그린다. 천수 연도는 성마다 근사(아래 CASTLES).
   · 거리: 마치야(격자 앞면·무시코 창·기와 맞배지붕, 길을 따라 줄지어), 시골 민가(판벽·초가 우진각 지붕)
   · 절: 본당(주칠 기둥·격자문·팔작지붕)·오층탑(층마다 지붕, 꼭대기 소린), 신사: 도리이·작은 본전
   · 교토 고쇼(내리): 노송 껍질 지붕의 큰 전각과 담
   크기는 보기 좋게 과장했다(지도 1단위 ≈ 1.1km). */
const M3JP = (function () {
  /* ── 질감 묶음: 1024² 캔버스를 4×4칸(256²)으로 ── */
  const C = {WALL: 0, WALL2: 1, STONE: 2, TILE: 3, MACHI: 4, THATCH: 5, TEMPLE: 6, WOOD: 7, GOLD: 8, VERM: 9, DOBEI: 10, HINOKI: 11, WATER: 12, DARK: 13, PALACE: 14, TILE2: 15};
  function atlas(THREE) {
    const N = 1024, S = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d');
    let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const cell = (k, fn) => { const x = (k % 4) * S, y = Math.floor(k / 4) * S; g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip(); g.translate(x, y); fn(); g.restore(); };
    const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const window_ = (x, y, w, h) => { // 격자창(렌지마도): 검은 틀 안에 세로 살
      rect('#1a1714', x - 3, y - 3, w + 6, h + 6); rect('#2e2a26', x, y, w, h);
      for (let i = 1; i < 6; i++) rect('#a59c8a', x + i * w / 6 - 1.5, y, 3, h);
      rect('#5a544c', x, y, w, 3);
    };
    // 0 성 벽: 회반죽 위에 격자창 셋, 아래 검은 판벽(시타미이타)
    cell(C.WALL, () => {
      rect('#ece7db', 0, 0, S, S);
      for (let i = 0; i < 40; i++) rect(`rgba(120,110,90,${r() * 0.05})`, r() * S, r() * S, 30 + r() * 40, 8);
      rect('#d9d2c2', 0, 0, S, 14);
      [28, 108, 188].forEach(x => window_(x, 44, 42, 54));
      rect('#24211e', 0, 150, S, 106);
      for (let y = 158; y < S; y += 14) rect('#35312c', 0, y, S, 2);
      for (let x = 0; x < S; x += 64) rect('#141210', x, 150, 4, 106);
      rect('#4a453e', 0, 148, S, 4);
    });
    // 1 윗층 벽: 회반죽, 창 둘
    cell(C.WALL2, () => {
      rect('#efeadf', 0, 0, S, S);
      rect('#d6cfbf', 0, 0, S, 12); rect('#d6cfbf', 0, S - 16, S, 16);
      [52, 152].forEach(x => window_(x, 64, 52, 96));
      for (let x = 0; x < S; x += 128) rect('#cfc6b4', x, 0, 5, S);
    });
    // 2 이시가키: 막돌 쌓기
    cell(C.STONE, () => {
      rect('#6e6a62', 0, 0, S, S);
      for (let y = 0; y < S; y += 22 + r() * 6) {
        let x = -r() * 30;
        const h = 22 + r() * 6;
        while (x < S) {
          const w = 26 + r() * 34, v = 120 + r() * 50 | 0;
          g.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
          g.beginPath(); g.moveTo(x + 2 + r() * 3, y + 2); g.lineTo(x + w - 2, y + 1 + r() * 3); g.lineTo(x + w - 1 - r() * 3, y + h - 2); g.lineTo(x + 1, y + h - 1 - r() * 2); g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 3, y + 3, w - 8, 3);
          x += w;
        }
      }
    });
    // 3 기와: 둥근 기와 줄(세로)과 단(가로)
    const tiles = (base, hi, lo) => {
      rect(base, 0, 0, S, S);
      for (let x = 0; x < S; x += 16) { rect(hi, x, 0, 6, S); rect(lo, x + 6, 0, 2, S); }
      for (let y = 0; y < S; y += 18) { rect('rgba(0,0,0,.35)', 0, y, S, 3); rect('rgba(255,255,255,.08)', 0, y + 3, S, 2); }
    };
    cell(C.TILE, () => tiles('#3e444c', '#5a626c', '#262a30'));
    cell(C.TILE2, () => tiles('#5a5e62', '#767b80', '#3a3d40'));
    // 4 마치야 앞면: 위는 회반죽에 무시코 창, 아래는 나무 격자(고시)와 노렌
    cell(C.MACHI, () => {
      rect('#e2dccd', 0, 0, S, 100);
      [[30, 30], [150, 30]].forEach(([x, y]) => { rect('#2a241e', x - 2, y - 2, 80, 40); for (let i = 0; i < 9; i++) rect('#b8ae9a', x + 4 + i * 8.5, y, 4.5, 36); });
      rect('#3a2a1e', 0, 96, S, 8);
      rect('#4a3424', 0, 104, S, 152);
      for (let x = 4; x < 150; x += 7) rect('#8a6a48', x, 112, 3.5, 136);
      rect('#2a1e16', 0, 108, 150, 5); rect('#2a1e16', 0, 200, 150, 4);
      rect('#24324e', 160, 110, 88, 64); rect('#e8e0d0', 196, 126, 16, 16);
      for (let x = 160; x < 248; x += 22) rect('#1a2238', x, 140, 2, 34);
      rect('#1a1410', 160, 174, 88, 82);
    });
    // 5 초가
    cell(C.THATCH, () => {
      rect('#8a7448', 0, 0, S, S);
      for (let i = 0; i < 900; i++) { const v = 100 + r() * 70 | 0; g.strokeStyle = `rgba(${v + 40},${v + 20},${v - 30},.55)`; g.lineWidth = 1 + r(); const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y + 10 + r() * 14); g.stroke(); }
      for (let y = 0; y < S; y += 40) rect('rgba(40,30,10,.25)', 0, y, S, 3);
    });
    // 6 절 벽: 주칠 기둥 사이 흰 벽(위)과 격자문(아래)
    cell(C.TEMPLE, () => {
      rect('#e9e2d0', 0, 0, S, S);
      for (let x = 0; x < S; x += 64) {
        rect('#5a3a26', x + 10, 110, 44, 140);
        for (let i = 0; i < 6; i++) rect('#b89a6a', x + 10, 114 + i * 22, 44, 2);
        for (let i = 0; i < 4; i++) rect('#b89a6a', x + 10 + i * 11, 110, 2, 140);
        rect('#b0402a', x, 0, 9, S);
      }
      rect('#b0402a', 0, 96, S, 12); rect('#b0402a', 0, 0, S, 10);
      rect('#d8b860', 0, 10, S, 3);
    });
    // 7 판벽(민가): 세로 널빤지와 작은 창
    cell(C.WOOD, () => {
      rect('#6a5038', 0, 0, S, S);
      for (let x = 0; x < S; x += 18) { rect('#5a4230', x, 0, 2, S); rect(`rgba(255,230,190,${0.04 + r() * 0.05})`, x + 3, 0, 12, S); }
      rect('#2a2018', 90, 70, 70, 50); for (let i = 1; i < 6; i++) rect('#8a7258', 90 + i * 12, 70, 3, 50);
      rect('#d8ccb0', 0, 0, S, 40); rect('#3a2c20', 0, 40, S, 5);
    });
    // 8 금(샤치호코·장식)
    cell(C.GOLD, () => { const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, '#f2d27a'); gr.addColorStop(0.5, '#c89a3a'); gr.addColorStop(1, '#8a6420'); g.fillStyle = gr; g.fillRect(0, 0, S, S); });
    // 9 주칠(도리이·탑 난간)
    cell(C.VERM, () => { rect('#c0442a', 0, 0, S, S); for (let i = 0; i < 30; i++) rect('rgba(90,20,10,.12)', 0, r() * S, S, 2); });
    // 10 도베이(성 흙담): 흰 벽, 아래 판벽, 총안(사마) 줄
    cell(C.DOBEI, () => {
      rect('#ebe5d8', 0, 0, S, S); rect('#2a2622', 0, 170, S, 86);
      for (let x = 20; x < S; x += 52) { rect('#1a1714', x, 90, 16, 16); g.fillStyle = '#1a1714'; g.beginPath(); g.moveTo(x + 34, 108); g.lineTo(x + 44, 90); g.lineTo(x + 54, 108); g.closePath(); g.fill(); }
      rect('#3a3632', 0, 0, S, 18);
    });
    // 11 노송 껍질 지붕(히와다부키)
    cell(C.HINOKI, () => { rect('#6a4a32', 0, 0, S, S); for (let y = 0; y < S; y += 4) rect(`rgba(${r() < 0.5 ? '40,24,12' : '150,110,80'},.25)`, 0, y, S, 2); });
    // 12 해자 물
    cell(C.WATER, () => { rect('#2c4a50', 0, 0, S, S); for (let i = 0; i < 60; i++) rect('rgba(160,200,200,.08)', r() * S, r() * S, 30 + r() * 40, 2); });
    // 13 검은 나무(문·난간)
    cell(C.DARK, () => { rect('#2e241c', 0, 0, S, S); for (let x = 0; x < S; x += 20) rect('#3e3226', x, 0, 3, S); });
    // 14 고쇼 벽: 나무 기둥·흰 벽·시토미도(격자 덧문)
    cell(C.PALACE, () => {
      rect('#e8e2d2', 0, 0, S, S);
      for (let x = 0; x < S; x += 64) { rect('#7a5a3a', x, 0, 8, S); rect('#3a2c20', x + 12, 60, 46, 150); for (let i = 0; i < 8; i++) rect('#9a8060', x + 12, 64 + i * 18, 46, 2); for (let i = 0; i < 5; i++) rect('#9a8060', x + 12 + i * 11, 60, 2, 150); }
      rect('#7a5a3a', 0, 0, S, 10); rect('#7a5a3a', 0, 52, S, 8);
    });
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }
  const uvOf = k => { const cx = k % 4, cy = Math.floor(k / 4), e = 3 / 1024; return [cx / 4 + e, 1 - (cy + 1) / 4 + e, (cx + 1) / 4 - e, 1 - cy / 4 - e]; };

  /* ── 도형 만들기 ── 삼각형을 모아 한 BufferGeometry로 */
  function GB() { this.p = []; this.n = []; this.u = []; }
  GB.prototype.tri = function (a, b, c, ua, ub, uc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); this.u.push(...ua, ...ub, ...uc);
  };
  // a 왼아래 b 오른아래 c 오른위 d 왼위(바깥에서 볼 때 반시계)
  GB.prototype.quad = function (a, b, c, d, k, fu, fv) {
    const [u0, v0, u1, v1] = uvOf(k), U = u0 + (u1 - u0) * (fu == null ? 1 : fu), V = v0 + (v1 - v0) * (fv == null ? 1 : fv);
    this.tri(a, b, c, [u0, v0], [U, v0], [U, V]); this.tri(a, c, d, [u0, v0], [U, V], [u0, V]);
  };
  GB.prototype.triK = function (a, b, c, k) { const [u0, v0, u1, v1] = uvOf(k); this.tri(a, b, c, [u0, v0], [u1, v0], [(u0 + u1) / 2, v1]); };
  // 벽 상자(네 면 + 뚜껑)
  GB.prototype.box = function (x0, x1, y0, y1, z0, z1, k, kTop, kSide) {
    const ks = kSide == null ? k : kSide;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], k);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], k);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], ks, Math.min(1, (z1 - z0) / (x1 - x0) * 1.2));
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], ks, Math.min(1, (z1 - z0) / (x1 - x0) * 1.2));
    if (kTop != null) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], kTop);
  };
  // 돌담(아래가 넓은 사다리꼴 상자)
  GB.prototype.frustum = function (x0, x1, y0, y1, z0, z1, ins, k, kTop) {
    const a = [x0, y0, z1], b = [x1, y0, z1], c = [x1, y0, z0], d = [x0, y0, z0];
    const A = [x0 + ins, y1, z1 - ins], B = [x1 - ins, y1, z1 - ins], Cc = [x1 - ins, y1, z0 + ins], D = [x0 + ins, y1, z0 + ins];
    this.quad(a, b, B, A, k); this.quad(c, d, D, Cc, k); this.quad(b, c, Cc, B, k, 0.7); this.quad(d, a, A, D, k, 0.7);
    if (kTop != null) this.quad(A, B, Cc, D, kTop);
  };
  /* 처마가 휜 지붕. ridge: 용마루 길이 비율(0 = 사모, 1 = 맞배에 가깝게), fl: 모서리 들림, gable: 팔작(이리모야) 박공 */
  GB.prototype.roof = function (x0, x1, z0, z1, y0, h, ov, fl, ridge, k, gable, kG) {
    const X0 = x0 - ov, X1 = x1 + ov, Z0 = z0 - ov, Z1 = z1 + ov, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, yt = y0 + h;
    const along = (x1 - x0) >= (z1 - z0);
    const half = (along ? (X1 - X0) : (Z1 - Z0)) / 2 * ridge;
    const R0 = along ? [cx - half, yt, cz] : [cx, yt, cz - half], R1 = along ? [cx + half, yt, cz] : [cx, yt, cz + half];
    const E = (x, z, corner) => [x, y0 + (corner ? fl : 0), z];
    const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    // 처마 선: 모서리는 들리고 가운데는 낮게(세 토막)
    const side = (p0, p1, r0, r1) => { // p0→p1 처마(바깥에서 보아 왼→오), r0·r1 용마루 끝(같은 순서)
      const m0 = lerp(p0, p1, 0.3), m1 = lerp(p0, p1, 0.7); m0[1] = m1[1] = y0;
      const [u0, v0, u1, v1] = uvOf(k);
      const U = t => u0 + (u1 - u0) * t;
      if (r0 === r1 || (r0[0] === r1[0] && r0[2] === r1[2])) { // 삼각 면
        this.tri(p0, m0, r0, [U(0), v0], [U(0.3), v0], [U(0.5), v1]); this.tri(m0, m1, r0, [U(0.3), v0], [U(0.7), v0], [U(0.5), v1]); this.tri(m1, p1, r0, [U(0.7), v0], [U(1), v0], [U(0.5), v1]);
      } else {
        const L = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) || 1;
        const tr0 = ((r0[0] - p0[0]) * (p1[0] - p0[0]) + (r0[2] - p0[2]) * (p1[2] - p0[2])) / (L * L), tr1 = ((r1[0] - p0[0]) * (p1[0] - p0[0]) + (r1[2] - p0[2]) * (p1[2] - p0[2])) / (L * L);
        this.tri(p0, m0, r0, [U(0), v0], [U(0.3), v0], [U(tr0), v1]); this.tri(m0, m1, r1, [U(0.3), v0], [U(0.7), v0], [U(tr1), v1]); this.tri(m0, r1, r0, [U(0.3), v0], [U(tr1), v1], [U(tr0), v1]);
        this.tri(m1, p1, r1, [U(0.7), v0], [U(1), v0], [U(tr1), v1]);
      }
    };
    const a = E(X0, Z1, 1), b = E(X1, Z1, 1), c = E(X1, Z0, 1), d = E(X0, Z0, 1);
    if (along) { side(a, b, R0, R1); side(c, d, R1, R0); side(b, c, R1, R1); side(d, a, R0, R0); }
    else { side(a, b, R1, R1); side(c, d, R0, R0); side(b, c, R1, R0); side(d, a, R0, R1); }
    if (gable && ridge > 0.05) { // 팔작지붕의 박공(용마루 끝 아래 세모)
      const gh = h * 0.5, gw = (along ? (Z1 - Z0) : (X1 - X0)) * 0.24;
      [R0, R1].forEach((R, i) => {
        const s = i ? 1 : -1, o = 0.02 * s;
        if (along) { const x = R[0] + o; const A = [x, yt - gh, cz - gw], B = [x, yt - gh, cz + gw]; s > 0 ? this.triK(A, B, [x, yt, cz], kG) : this.triK(B, A, [x, yt, cz], kG); }
        else { const z = R[2] + o; const A = [cx - gw, yt - gh, z], B = [cx + gw, yt - gh, z]; s > 0 ? this.triK(B, A, [cx, yt, z], kG) : this.triK(A, B, [cx, yt, z], kG); }
      });
    }
    return [R0, R1];
  };
  // 맞배지붕(마치야): x 방향 용마루, 두 비탈 + 박공 세모
  GB.prototype.gable = function (x0, x1, z0, z1, y0, h, ov, k, kG) {
    const X0 = x0 - ov, X1 = x1 + ov, Z0 = z0 - ov, Z1 = z1 + ov, cz = (z0 + z1) / 2, yt = y0 + h;
    this.quad([X0, y0, Z1], [X1, y0, Z1], [X1, yt, cz], [X0, yt, cz], k);
    this.quad([X1, y0, Z0], [X0, y0, Z0], [X0, yt, cz], [X1, yt, cz], k);
    this.triK([x1, y0, z1], [x1, y0, z0], [x1, yt, cz], kG); this.triK([x0, y0, z0], [x0, y0, z1], [x0, yt, cz], kG);
  };
  // 지도리하후(지붕면에 솟은 작은 세모 박공): 앞(z+) 쪽
  GB.prototype.chidori = function (cx, z, y0, w, h, dz, k, kG) {
    const A = [cx - w, y0, z], B = [cx + w, y0, z], T = [cx, y0 + h, z];
    this.triK(A, B, T, kG);
    this.quad([cx + w + 0.04, y0 - 0.02, z + 0.04], [cx + w * 0.2, y0 - 0.02, z - dz], [cx, y0 + h, z - dz], [cx, y0 + h + 0.03, z + 0.04], k);
    this.quad([cx - w * 0.2, y0 - 0.02, z - dz], [cx - w - 0.04, y0 - 0.02, z + 0.04], [cx, y0 + h + 0.03, z + 0.04], [cx, y0 + h, z - dz], k);
  };
  // 기둥(팔각)
  GB.prototype.post = function (x, z, y0, y1, rr, k) {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
      const p = (a, y) => [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr];
      this.quad(p(a1, y0), p(a0, y0), p(a0, y1), p(a1, y1), k, 0.25);
    }
  };
  GB.prototype.geo = function (THREE) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeBoundingSphere();
    return g;
  };
  // 샤치호코: 용마루 양 끝의 금빛 물고기(작게 휜 꼬리)
  function shachi(b, R, s) {
    const [x, y, z] = R;
    b.box(x - 0.05 * s, x + 0.05 * s, y, y + 0.16 * s, z - 0.035 * s, z + 0.035 * s, C.GOLD, C.GOLD);
    b.box(x - 0.03 * s, x + 0.03 * s, y + 0.16 * s, y + 0.24 * s, z - 0.06 * s, z + 0.06 * s, C.GOLD, C.GOLD);
  }

  /* ── 건물 도형 ── 바닥 가운데가 원점, 앞이 +z */
  function tenshu(THREE) { // 이시가키 + 다섯 층 + 꼭대기 팔작지붕
    const b = new GB();
    b.frustum(-1.35, 1.35, 0, 0.95, -1.05, 1.05, 0.28, C.STONE, C.DARK);
    let y = 0.95;
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const k = 1 - i * 0.16, w = 1.05 * k, d = 0.78 * k, hh = i === tiers - 1 ? 0.5 : 0.46;
      b.box(-w, w, y, y + hh, -d, d, i < 2 ? C.WALL : C.WALL2, null, C.WALL2);
      if (i < tiers - 1) {
        b.roof(-w, w, -d, d, y + hh - 0.02, 0.2, 0.2, 0.1, 0.95, C.TILE, false);
        if (i === 1 || i === 3) { b.chidori(0, d + 0.16, y + hh + 0.02, 0.34 * k, 0.28, 0.25, C.TILE, C.WALL2); b.chidori(0, -d - 0.16, y + hh + 0.02, 0.34 * k, 0.28, -0.25, C.TILE, C.WALL2); }
        y += hh + 0.12;
      } else {
        b.box(-w - 0.08, w + 0.08, y + 0.02, y + 0.07, -d - 0.08, d + 0.08, C.DARK, C.DARK); // 마루 난간
        const R = b.roof(-w, w, -d, d, y + hh - 0.02, 0.48, 0.22, 0.13, 0.55, C.TILE, true, C.WALL2);
        shachi(b, [R[0][0] + 0.04, R[0][1], R[0][2]], 1.1); shachi(b, [R[1][0] - 0.04, R[1][1], R[1][2]], 1.1);
      }
    }
    return b.geo(THREE);
  }
  function yagura(THREE) { // 2층 망루
    const b = new GB();
    b.frustum(-0.55, 0.55, 0, 0.45, -0.45, 0.45, 0.12, C.STONE, C.DARK);
    b.box(-0.42, 0.42, 0.45, 0.85, -0.33, 0.33, C.WALL, null, C.WALL2);
    b.roof(-0.42, 0.42, -0.33, 0.33, 0.83, 0.14, 0.14, 0.06, 0.9, C.TILE, false);
    b.box(-0.3, 0.3, 0.95, 1.25, -0.24, 0.24, C.WALL2);
    const R = b.roof(-0.3, 0.3, -0.24, 0.24, 1.23, 0.3, 0.15, 0.08, 0.5, C.TILE, true, C.WALL2);
    shachi(b, R[0], 0.6); shachi(b, R[1], 0.6);
    return b.geo(THREE);
  }
  function dobei(THREE) { // 길이 1의 흙담 한 토막(지붕 갓)
    const b = new GB();
    b.box(-0.5, 0.5, 0, 0.26, -0.04, 0.04, C.DOBEI, null, C.DOBEI);
    b.gable(-0.5, 0.5, -0.04, 0.04, 0.26, 0.06, 0.04, C.TILE, C.DOBEI);
    return b.geo(THREE);
  }
  function yakata(THREE) { // 무가 저택: 노송 껍질 팔작지붕 본채 + 곁채 + 문 망루
    const b = new GB();
    b.box(-0.9, 0.9, 0, 0.38, -0.5, 0.5, C.PALACE, null, C.PALACE);
    b.roof(-0.9, 0.9, -0.5, 0.5, 0.36, 0.42, 0.18, 0.06, 0.55, C.HINOKI, true, C.DARK);
    b.box(0.5, 1.2, 0, 0.3, 0.55, 1.0, C.WOOD);
    b.roof(0.5, 1.2, 0.55, 1.0, 0.28, 0.25, 0.1, 0.03, 0.5, C.HINOKI, true, C.DARK);
    b.box(-1.3, -0.9, 0, 0.62, 0.7, 1.05, C.WALL2); // 문 위 망루
    b.roof(-1.3, -0.9, 0.7, 1.05, 0.6, 0.2, 0.1, 0.05, 0.4, C.TILE, true, C.WALL2);
    return b.geo(THREE);
  }
  function machiya(THREE, two) { // 길 쪽(+z)에 격자 앞면, 맞배지붕
    const b = new GB(), h = two ? 0.62 : 0.42;
    b.box(-0.5, 0.5, 0, h, -0.42, 0.42, C.MACHI, null, C.WOOD);
    b.gable(-0.5, 0.5, -0.42, 0.42, h, 0.34, 0.08, C.TILE2, C.WALL2);
    b.box(-0.52, 0.52, h + 0.33, h + 0.38, -0.03, 0.03, C.DARK, C.DARK); // 용마루
    b.box(-0.52, 0.52, h * 0.55, h * 0.6, 0.42, 0.52, C.TILE2, C.TILE2); // 앞 차양(1층 처마)
    return b.geo(THREE);
  }
  function minka(THREE) { // 시골 민가: 판벽 + 가파른 초가 우진각
    const b = new GB();
    b.box(-0.5, 0.5, 0, 0.3, -0.34, 0.34, C.WOOD, null, C.WOOD);
    b.roof(-0.5, 0.5, -0.34, 0.34, 0.28, 0.5, 0.1, 0.0, 0.45, C.THATCH, true, C.THATCH);
    b.box(-0.18, 0.18, 0.75, 0.8, -0.05, 0.05, C.DARK, C.DARK); // 용마루 덮개
    return b.geo(THREE);
  }
  function hondo(THREE) { // 절 본당: 기단 + 주칠 벽 + 깊은 팔작지붕
    const b = new GB();
    b.frustum(-1.15, 1.15, 0, 0.14, -0.85, 0.85, 0.05, C.STONE, C.STONE);
    b.box(-0.95, 0.95, 0.14, 0.72, -0.68, 0.68, C.TEMPLE, null, C.TEMPLE);
    const R = b.roof(-0.95, 0.95, -0.68, 0.68, 0.7, 0.75, 0.36, 0.14, 0.55, C.TILE, true, C.TEMPLE);
    b.box(R[0][0], R[1][0], R[0][1] - 0.02, R[0][1] + 0.06, -0.05, 0.05, C.DARK, C.DARK);
    return b.geo(THREE);
  }
  function pagoda(THREE) { // 오층탑
    const b = new GB();
    b.frustum(-0.5, 0.5, 0, 0.1, -0.5, 0.5, 0.03, C.STONE, C.STONE);
    let y = 0.1;
    for (let i = 0; i < 5; i++) {
      const w = 0.32 - i * 0.03;
      b.box(-w, w, y, y + 0.3, -w, w, C.TEMPLE, null, C.TEMPLE);
      b.roof(-w, w, -w, w, y + 0.28, 0.12, 0.22, 0.07, 0.0, C.TILE, false);
      y += 0.38;
    }
    b.post(0, 0, y - 0.1, y + 0.75, 0.025, C.GOLD); // 소린
    for (let i = 0; i < 9; i++) b.box(-0.05, 0.05, y + 0.05 + i * 0.07, y + 0.07 + i * 0.07, -0.05, 0.05, C.GOLD, C.GOLD);
    return b.geo(THREE);
  }
  function torii(THREE) { // 두 기둥 + 가사기(휜 윗보) + 누키(꿰미보)
    const b = new GB();
    b.post(-0.36, 0, 0, 0.82, 0.045, C.VERM); b.post(0.36, 0, 0, 0.82, 0.045, C.VERM);
    b.box(-0.48, 0.48, 0.62, 0.68, -0.035, 0.035, C.VERM, C.VERM);
    b.box(-0.56, 0.0, 0.82, 0.88, -0.06, 0.06, C.DARK, C.DARK);
    b.box(0.0, 0.56, 0.82, 0.88, -0.06, 0.06, C.DARK, C.DARK);
    b.box(-0.62, -0.5, 0.85, 0.92, -0.06, 0.06, C.DARK, C.DARK); b.box(0.5, 0.62, 0.85, 0.92, -0.06, 0.06, C.DARK, C.DARK); // 끝이 들린 모양
    b.box(-0.05, 0.05, 0.68, 0.82, -0.03, 0.03, C.VERM, C.VERM); // 가쿠즈카
    return b.geo(THREE);
  }
  function shrine(THREE) { // 작은 신사 본전: 주칠 벽 + 노송 껍질 맞배지붕 + 지기(엇갈린 막대)
    const b = new GB();
    b.box(-0.35, 0.35, 0, 0.36, -0.28, 0.28, C.VERM, null, C.VERM);
    b.gable(-0.35, 0.35, -0.28, 0.28, 0.36, 0.26, 0.1, C.HINOKI, C.VERM);
    [-0.4, 0.4].forEach(x => { b.box(x - 0.015, x + 0.015, 0.58, 0.74, -0.1, -0.06, C.DARK); b.box(x - 0.015, x + 0.015, 0.58, 0.74, 0.06, 0.1, C.DARK); });
    return b.geo(THREE);
  }
  function palace(THREE) { // 교토 고쇼: 큰 전각 둘과 회랑
    const b = new GB();
    b.box(-1.6, 1.6, 0, 0.55, -0.8, 0.8, C.PALACE, null, C.PALACE);
    const R = b.roof(-1.6, 1.6, -0.8, 0.8, 0.53, 0.75, 0.3, 0.08, 0.6, C.HINOKI, true, C.DARK);
    b.box(R[0][0], R[1][0], R[0][1] - 0.03, R[0][1] + 0.05, -0.06, 0.06, C.DARK, C.DARK);
    b.box(-1.0, 1.0, 0, 0.4, 1.3, 1.9, C.PALACE, null, C.PALACE);
    b.roof(-1.0, 1.0, 1.3, 1.9, 0.38, 0.45, 0.2, 0.05, 0.55, C.HINOKI, true, C.DARK);
    b.box(-2.4, 2.4, 0, 0.22, 2.5, 2.58, C.DOBEI); b.box(-2.4, 2.4, 0, 0.22, -1.6, -1.52, C.DOBEI);
    b.box(-2.4, -2.32, 0, 0.22, -1.6, 2.58, C.DOBEI); b.box(2.32, 2.4, 0, 0.22, -1.6, 2.58, C.DOBEI);
    b.box(-0.3, 0.3, 0, 0.42, 2.45, 2.65, C.VERM); b.gable(-0.3, 0.3, 2.45, 2.65, 0.42, 0.2, 0.1, C.HINOKI, C.VERM); // 겐레이몬
    return b.geo(THREE);
  }
  function moat(THREE) { // 해자 한 토막(얇은 판)
    const b = new GB();
    b.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], C.WATER);
    return b.geo(THREE);
  }

  /* 성 자리와 천수각이 선 해(근사). 0 = 이 기간에 천수 없음(산성·저택). [시작, 끝]은 그 사이에만 */
  const CASTLES = {
    '오사카': 1585, '히메지': 1581, '오카야마': 1597, '히로시마': 1599, '구마모토': 1607, '마쓰에': 1611, '나고야': 1612, '에도': 1607, '슨푸': 1589,
    '기타노쇼': [1576, 1583], '하기': 1608, '고쿠라': 1602, '히로사키': 1611,
    '기요스': 0, '오카자키': 0, '하마마쓰': 0, '오다와라': 0, '가스가야마': 0, '쓰쓰지가사키': 0, '이나바야마': 0, '요시다코리야마': 0, '야마구치': 0, '후나이': 0,
    '가고시마': 0, '센다이': 0, '요네자와': 0, '다카마쓰': 0, '쓰': 0, '우에노': 0, '사와야마': 0, '구와나': 0, '오시': 0, '우쓰노미야': 0, '미토': 0, '사가': 0,
    '이와쓰키': 0, '하치오지': 0, '우에다': 0, '도야마': 0, '돗토리': 0, '구루메': 0, '야나가와': 0, '오사키': 0, '야마가타': 0, '쓰루오카': 0, '아키타': 0,
    '모리오카': 0, '시라카와': 0, '다카사키': 0, '오타': 0, '고가': 0, '사쿠라': 0, '도요하시': 0, '미야자키': 0, '이치노미야': 0
  };
  // 거리(마치야가 줄지은 곳): 큰 장터·항구·성하
  const CITY = {'교토': 3.4, '사카이': 2.2, '오사카': 2.0, '나라': 1.7, '하카타': 1.8, '야마구치': 1.5, '오다와라': 1.4, '슨푸': 1.3, '구와나': 1.2, '나고야': 1.1, '기요스': 1.2, '오노미치': 1.1,
    '가고시마': 1.1, '히라도': 0.9, '나가사키': 1.0, '쓰루가': 1.0, '오바마': 0.9, '에도': 1.1, '가마쿠라': 1.0, '이치노미야': 0.9, '오야마고보': 1.2, '하마마쓰': 0.9, '오카자키': 0.9, '히메지': 1.0, '구마모토': 1.0, '히로시마': 1.0, '오카야마': 1.0, '마쓰에': 0.8};
  // 큰 절·탑(실재: 나라 고후쿠지·도다이지, 교토 도지·야사카, 야마구치 루리코지, 가마쿠라 겐초지, 오야마고보 혼간지)
  const TEMPLES = {'나라': [[1.2, -0.6, 1], [-0.9, 0.9, 0], [0.4, 1.4, 1]], '교토': [[-2.2, 2.4, 1], [2.6, -0.4, 1], [2.4, 1.6, 0], [-2.6, -1.8, 0]], '야마구치': [[0.9, -1.0, 1]], '가마쿠라': [[0.8, -0.7, 0]], '오야마고보': [[0, 0, 0], [0.7, 0.6, 0]]};

  /* ── 늘어놓기 ── ctx: {DIDS, DG, IDX, hAt, elev, ridAt, landAt, flat, rnd, CAPITAL, ridByName} */
  function build(THREE, ctx) {
    const {DIDS, DG, IDX, hAt, ridAt, flat, rnd} = ctx;
    const tex = atlas(THREE);
    const mat = new THREE.MeshLambertMaterial({map: tex, side: THREE.DoubleSide});
    const L = {tenshu: [], yakata: [], yagura: [], dobei: [], moat: [], machi: [], machi2: [], minka: [], hondo: [], pagoda: [], torii: [], shrine: [], palace: []};
    const castles = [];
    const busy = []; // 성·절 자리(집을 놓지 않는다)
    const free = (x, y, rr) => !busy.some(q => Math.hypot(q.x - x, q.y - y) < q.r + rr);
    const cityOk = (x, y) => { const e = ctx.elev(x, y); return e > -8 && e < 700 && ctx.landAt(x, y) && Math.abs(ctx.elev(x + 0.4, y) - e) + Math.abs(ctx.elev(x, y + 0.4) - e) < 90; };
    const put = (list, x, y, s, r, extra) => { list.push(Object.assign({x, y: hAt(x, y), z: y, s, r: r || 0, v: (rnd() - 0.5) * 0.12}, extra || {})); };
    DIDS.forEach(id => {
      const D = DG[id], nm = D.n, isCap = id === ctx.CAPITAL;
      const cityR = CITY[nm] || 0, cs = Object.prototype.hasOwnProperty.call(CASTLES, nm) ? CASTLES[nm] : null;
      const ang = isCap ? 0 : rnd() * Math.PI;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      // 성: 고을 가운데에서 조금 비킨 곳(평지가 아니면 가장 가까운 평지)
      if (cs !== null && !isCap) {
        let cx = D.lx, cy = D.ly;
        for (let t = 0; t < 30 && !flat(cx, cy); t++) { cx = D.lx + (rnd() - 0.5) * 2.4; cy = D.ly + (rnd() - 0.5) * 2.4; }
        const s = cityR > 1.1 ? 0.62 : 0.5;
        const c = {x: cx, y: cy, s, ang, y0: Array.isArray(cs) ? cs[0] : cs, y1: Array.isArray(cs) ? cs[1] : 9999, it: L.tenshu.length, iy: L.yakata.length};
        put(L.tenshu, cx, cy, s, ang); put(L.yakata, cx, cy, s * 0.9, ang);
        castles.push(c);
        const W = 1.9 * s, M = 2.5 * s;
        // 혼마루 흙담 네 변과 모서리 망루, 바깥 해자
        [[0, W, 0], [0, -W, 0], [W, 0, 1], [-W, 0, 1]].forEach(([dx, dz, rot]) => {
          const x = cx + dx * ca - dz * sa, y = cy + dx * sa + dz * ca;
          put(L.dobei, x, y, 1, ang + rot * Math.PI / 2, {sx: W * 2, sy: s * 1.4, sz: s * 1.6});
          const mx = cx + (dx * M / W) * ca - (dz * M / W) * sa, my = cy + (dx * M / W) * sa + (dz * M / W) * ca;
          L.moat.push({x: mx, y: hAt(mx, my) + 0.015, z: my, r: ang + rot * Math.PI / 2, sx: M * 2 + 0.45 * s, sy: 1, sz: 0.5 * s, v: 0});
        });
        [[1, 1], [-1, -1]].forEach(([u, w]) => { const x = cx + (u * W) * ca - (w * W) * sa, y = cy + (u * W) * sa + (w * W) * ca; put(L.yagura, x, y, s * 0.9, ang); });
        busy.push({x: cx, y: cy, r: M + 0.4 * s});
      }
      if (isCap) { // 고쇼(내리)
        put(L.palace, D.lx, D.ly - 0.4, 0.5, 0);
        busy.push({x: D.lx, y: D.ly - 0.25, r: 1.5});
      }
      (TEMPLES[nm] || []).forEach(([dx, dy, pg]) => {
        const x = D.lx + dx, y = D.ly + dy; if (!flat(x, y)) return;
        put(L.hondo, x, y, 0.45, ang); if (pg) put(L.pagoda, x + 0.75 * ca, y + 0.75 * sa, 0.62, ang);
        busy.push({x, y, r: 0.9});
      });
      // 거리: 길을 따라 마치야를 줄지어(바둑판 길, 교토는 남북)
      if (cityR) {
        const R = cityR, step = 0.33, row = 0.56;
        for (let j = -R / row; j <= R / row; j++) for (let i = -R / step; i <= R / step; i++) {
          const lx = i * step, lz = j * row + (j % 2 ? 0.0 : 0.0);
          if (lx * lx + lz * lz > R * R) continue;
          if ((Math.abs(Math.round(i)) % 7) === 3) continue; // 가로지르는 길
          const x = D.lx + lx * ca - lz * sa, y = D.ly + lx * sa + lz * ca;
          if (!cityOk(x, y) || !free(x, y, 0.15)) continue;
          if (rnd() < 0.06) continue;
          const face = j % 2 ? 0 : Math.PI; // 길을 사이에 두고 마주 본다
          put(rnd() < (isCap ? 0.45 : 0.25) ? L.machi2 : L.machi, x, y, 0.3 * (0.92 + rnd() * 0.16), ang + face);
        }
        // 거리의 신사(도리이를 길 쪽으로)
        const sx = D.lx + R * 0.55 * ca, sy = D.ly + R * 0.55 * sa;
        if (flat(sx, sy) && free(sx, sy, 0.3)) { put(L.shrine, sx, sy, 0.5, ang); put(L.torii, sx + 0.45 * Math.cos(ang + 1.57), sy + 0.45 * Math.sin(ang + 1.57), 0.45, ang); busy.push({x: sx, y: sy, r: 0.45}); }
      }
      // 마을: 민가와 몇 채의 마치야, 가끔 신사·절
      const n = 5 + Math.min(8, Math.round(D.a / 120));
      let placed = 0;
      for (let t = 0; t < n * 6 && placed < n; t++) {
        const a = rnd() * Math.PI * 2, rr = (cityR + 0.6) + 1.6 * Math.sqrt(rnd());
        const x = D.lx + Math.cos(a) * rr, y = D.ly + Math.sin(a) * rr;
        if (!flat(x, y) || ridAt(x, y) !== IDX[id] || !free(x, y, 0.2)) continue;
        put(L.minka, x, y, 0.3 * (0.85 + rnd() * 0.3), ang + (rnd() < 0.5 ? 0 : 1.57) + (rnd() - 0.5) * 0.3);
        placed++;
      }
      if (!cityR && rnd() < 0.45) {
        const a = rnd() * 6.28, x = D.lx + Math.cos(a) * 1.2, y = D.ly + Math.sin(a) * 1.2;
        if (flat(x, y) && ridAt(x, y) === IDX[id] && free(x, y, 0.3)) { put(L.shrine, x, y, 0.4, a); put(L.torii, x + 0.4 * Math.cos(a + 1.57), y + 0.4 * Math.sin(a + 1.57), 0.38, a); }
      }
      if (!cityR && !TEMPLES[nm] && rnd() < 0.25) {
        const a = rnd() * 6.28, x = D.lx + Math.cos(a) * 1.6, y = D.ly + Math.sin(a) * 1.6;
        if (flat(x, y) && ridAt(x, y) === IDX[id] && free(x, y, 0.4)) { put(L.hondo, x, y, 0.32, a); busy.push({x, y, r: 0.5}); }
      }
    });
    const geos = {tenshu: tenshu(THREE), yakata: yakata(THREE), yagura: yagura(THREE), dobei: dobei(THREE), moat: moat(THREE), machi: machiya(THREE, false), machi2: machiya(THREE, true),
      minka: minka(THREE), hondo: hondo(THREE), pagoda: pagoda(THREE), torii: torii(THREE), shrine: shrine(THREE), palace: palace(THREE)};
    const g = new THREE.Group(), meshes = {};
    const o = new THREE.Object3D(), col = new THREE.Color();
    for (const k in L) {
      if (!L[k].length) continue;
      const im = new THREE.InstancedMesh(geos[k], mat, L[k].length);
      L[k].forEach((p, i) => {
        o.position.set(p.x, p.y, p.z); o.rotation.set(0, -(p.r || 0), 0); o.scale.set(p.sx || p.s, p.sy || p.s, p.sz || p.s); o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
        col.setRGB(1 + p.v, 1 + p.v, 1 + p.v); im.setColorAt(i, col);
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false;
      meshes[k] = im; g.add(im);
    }
    // 해마다: 천수각이 선 성은 천수, 아니면 저택
    let era = null;
    const Z = new THREE.Matrix4().makeScale(0, 0, 0);
    function setYear(y) {
      const key = castles.map(c => (y >= c.y0 && c.y0 && y < c.y1) ? 1 : 0).join('');
      if (key === era) return false; era = key;
      castles.forEach((c, i) => {
        const on = key[i] === '1';
        const pt = L.tenshu[c.it], py = L.yakata[c.iy];
        o.position.set(pt.x, pt.y, pt.z); o.rotation.set(0, -pt.r, 0); o.scale.setScalar(pt.s); o.updateMatrix();
        meshes.tenshu.setMatrixAt(c.it, on ? o.matrix : Z);
        o.position.set(py.x, py.y, py.z); o.rotation.set(0, -py.r, 0); o.scale.setScalar(py.s); o.updateMatrix();
        meshes.yakata.setMatrixAt(c.iy, on ? Z : o.matrix);
      });
      meshes.tenshu.instanceMatrix.needsUpdate = meshes.yakata.instanceMatrix.needsUpdate = true;
      return true;
    }
    const towns = [];
    DIDS.forEach(id => { const D = DG[id]; if (CITY[D.n] || CASTLES[D.n] != null) towns.push({x: D.lx, y: D.ly, s: (CITY[D.n] || 0.8) * 0.9}); });
    const counts = {}; for (const k in L) counts[k] = L[k].length;
    return {g, towns, setYear, counts};
  }
  return {build, CASTLES, CITY};
})();
