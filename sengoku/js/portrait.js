'use strict';
/* 전국 가문기 — 인물 초상(그림 파일 없이 SVG로 그린다)
   성별·나이·신분(직책·무장·유녀·낭인)으로 차림을 고르고, 얼굴 생김(눈썹·수염·피부·옷 색)은 인물 id로 정해
   나이가 들거나 출사해도 같은 사람으로 보이게 한다. 저장 자료에는 아무것도 더하지 않는다.
   차림: 존마게(사카야키)·가타기누(어깨옷)·갑주(가부토·도·소데)·에보시·출가한 노인의 민머리,
   여인의 늘어뜨린 머리(다레가미)·고소데·우치카케, 아이의 앞머리·단발. 색과 무늬는 근사다. */
const PT_FACES = 3;
const ptFace = c => (parseInt(String(c.id).replace(/\D/g, ''), 10) || 0) % PT_FACES;
const ptSeed = c => { let h = 2166136261; for (const ch of String(c.id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
function portraitKey(S, c) {
  const a = ageOf(S, c), v = ptFace(c), st = a < 35 ? 'y' : a < 55 ? 'm' : 'o';
  if (a < 6) return c.sex === 'f' ? 'f_baby' : 'm_baby';
  if (c.sex === 'f') {
    if (a < 16) return 'f_child' + v;
    if (c.gi && !c.cheop && a >= 19 && a < 55) return 'f_gi' + v;
    return c.sp || c.cheop || a >= 35 ? `f_wife_${st}${v}` : 'f_maid' + v;
  }
  if (a < 16) return 'm_child' + v;
  const o = c.off && OFF[c.off], exiled = c.ex && S.t < c.ex;
  if (!exiled && (o || (c.np && c.rank))) return o && o.type === 'mu' && a < 55 ? 'm_mu' + v : `m_gwan_${st}${v}`;
  return `m_seon_${st}${v}`;
}

/* ── 그리기 ── viewBox 0 0 104 152 (416×608 비율) */
const PT_SKIN = ['#e9cfae', '#e2c29c', '#d8b48c', '#edd6b8'];
const PT_ROBE_M = ['#3d4a5c', '#4a3c34', '#2f4a42', '#5a4a36', '#3a3a48', '#5c3b34', '#46503a'];
const PT_ROBE_F = ['#8c3b3b', '#6a4a78', '#3f5f7a', '#7a6a3a', '#9a5a6a', '#4a6a5a', '#b06a3a'];
const PT_ODOSHI = ['#2f4f8f', '#a02f2f', '#e6e0d0', '#3f7a4a', '#7a3f8f', '#c08a2a'];
const PT_MON = ['circle', 'tomoe', 'hishi', 'kuyo', 'bar'];
function ptMon(kind, x, y, r, col) {
  if (kind === 'circle') return `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${col}" stroke-width="${r * 0.28}"/><circle cx="${x}" cy="${y}" r="${r * 0.35}" fill="${col}"/>`;
  if (kind === 'hishi') return `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z" fill="none" stroke="${col}" stroke-width="${r * 0.3}"/><path d="M${x} ${y - r * 0.4}L${x + r * 0.4} ${y}L${x} ${y + r * 0.4}L${x - r * 0.4} ${y}Z" fill="${col}"/>`;
  if (kind === 'kuyo') return `<circle cx="${x}" cy="${y}" r="${r * 0.36}" fill="${col}"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<circle cx="${(x + Math.cos(i * Math.PI / 4) * r * 0.78).toFixed(2)}" cy="${(y + Math.sin(i * Math.PI / 4) * r * 0.78).toFixed(2)}" r="${r * 0.2}" fill="${col}"/>`).join('');
  if (kind === 'bar') return `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${col}" stroke-width="${r * 0.22}"/><rect x="${x - r * 0.75}" y="${y - r * 0.42}" width="${r * 1.5}" height="${r * 0.26}" fill="${col}"/><rect x="${x - r * 0.75}" y="${y + r * 0.16}" width="${r * 1.5}" height="${r * 0.26}" fill="${col}"/>`;
  // 미쓰도모에(세 쉼표)
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${col}" stroke-width="${r * 0.2}"/>` + [0, 1, 2].map(i => { const a = i * 2.094 - 1.57, cx = x + Math.cos(a) * r * 0.42, cy = y + Math.sin(a) * r * 0.42; return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r * 0.3}" fill="${col}"/>`; }).join('');
}
function portraitSVG(S, c) {
  const k = portraitKey(S, c), h = ptSeed(c), pick = (arr, sh) => arr[(h >>> sh) % arr.length];
  const a = ageOf(S, c), old = a >= 55, mid = a >= 35, fem = c.sex === 'f';
  const skin = pick(PT_SKIN, 3), robe = fem ? pick(PT_ROBE_F, 5) : pick(PT_ROBE_M, 5), robe2 = pick(fem ? PT_ROBE_M : PT_ROBE_F, 9);
  const hair = old ? '#b8b4ac' : mid && !fem ? '#2a2622' : '#16130f';
  const mon = pick(PT_MON, 13), monCol = '#efe6cf';
  const baby = /_baby$/.test(k), child = /_child/.test(k);
  const s = baby ? 0.9 : child ? 0.9 : 1; // 머리 크기
  const hx = 52, hy = baby ? 72 : child ? 64 : 60, fr = 15.5 * s, fry = 19 * s;
  let bg = `<defs><radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#e6d9bb"/><stop offset="1" stop-color="#a8977a"/></radialGradient></defs><rect width="104" height="152" fill="url(#g)"/>`;
  bg += `<circle cx="52" cy="58" r="38" fill="none" stroke="#8a7656" stroke-opacity=".25" stroke-width="1"/>`;
  let back = '', body = '', head = '', front = '';
  // 몸(옷)
  const kosode = (col, x0 = 22, x1 = 82) => `<path d="M${x0 - 6} 152L${x0} 104Q${x0 + 4} 90 42 87L62 87Q${x1 - 4} 90 ${x1} 104L${x1 + 6} 152Z" fill="${col}"/>`;
  const collar = (col, top = '#f1ebdd') => `<path d="M45 84L52.4 100" stroke="${top}" stroke-width="4.2" fill="none" opacity=".85"/><path d="M59 84L46 118" stroke="${top}" stroke-width="4.6" fill="none"/><path d="M57.6 84.4L44.8 117.4" stroke="${col}" stroke-width=".8" fill="none" opacity=".7"/>`;
  if (baby) {
    body = `<path d="M18 152Q18 100 52 98Q86 100 86 152Z" fill="${robe2}"/><path d="M28 152Q30 112 52 110Q74 112 76 152Z" fill="#efe6d4" opacity=".55"/>`;
  } else if (fem) {
    if (/_wife_/.test(k)) { // 우치카케(겉옷)를 걸친 안주인
      body = kosode(robe2, 16, 88) + `<path d="M30 152L36 104Q40 94 46 90L58 90Q64 94 68 104L74 152Z" fill="${robe}"/>`;
      body += [0, 1, 2, 3, 4, 5].map(i => `<circle cx="${22 + (i * 13) % 62}" cy="${108 + (i * 17) % 40}" r="2.2" fill="#e8d9a8" opacity=".5"/>`).join('');
      body += `<rect x="36" y="128" width="32" height="10" fill="#d9c08a"/><path d="M36 133H68" stroke="#8a6a2a" stroke-width=".8"/>` + collar(robe);
    } else if (/_gi/.test(k)) { // 유녀: 붉은 바탕에 큰 무늬
      body = kosode('#a8323a', 20, 84) + [0, 1, 2, 3, 4, 5, 6].map(i => { const x = 24 + (i * 19) % 58, y = 104 + (i * 13) % 44; return `<circle cx="${x}" cy="${y}" r="4.5" fill="none" stroke="#f0d890" stroke-width="1"/><circle cx="${x}" cy="${y}" r="1.4" fill="#f0d890"/>`; }).join('');
      body += `<rect x="34" y="124" width="36" height="12" fill="#2a2a48"/><path d="M34 130H70" stroke="#c0a050" stroke-width="1"/>` + collar('#a8323a', '#f6e8e0');
    } else { // 처녀·아이
      body = kosode(robe, 22, 82) + [0, 1, 2, 3, 4].map(i => `<path d="M${26 + i * 12} ${110 + (i % 2) * 14}l2 -3l2 3l-2 3z" fill="#f0e4c8" opacity=".55"/>`).join('');
      body += `<rect x="36" y="126" width="32" height="9" fill="${robe2}"/>` + collar(robe);
    }
  } else if (/m_mu/.test(k)) { // 갑주: 도(가슴판)에 미늘 줄, 어깨 소데
    const od = pick(PT_ODOSHI, 17), lac = pick(['#1c1a18', '#5a2018', '#2a2a2a'], 19);
    body = kosode('#2a2622', 22, 82);
    body += `<path d="M30 152L32 102Q40 96 52 96Q64 96 72 102L74 152Z" fill="${lac}"/>`;
    for (let y = 104; y < 150; y += 6) body += `<path d="M32 ${y}H72" stroke="${od}" stroke-width="2.4"/><path d="M32 ${y + 2.6}H72" stroke="#000" stroke-opacity=".35" stroke-width=".6"/>`;
    for (let x = 36; x < 72; x += 5) body += `<path d="M${x} 103V150" stroke="#000" stroke-opacity=".18" stroke-width=".5"/>`;
    [[14, 96, -10], [72, 96, 10]].forEach(([x, y, rot]) => {
      let g = `<g transform="rotate(${rot} ${x + 9} ${y})"><rect x="${x}" y="${y}" width="18" height="30" rx="1.5" fill="${lac}"/>`;
      for (let yy = y + 3; yy < y + 30; yy += 5) g += `<path d="M${x} ${yy}H${x + 18}" stroke="${od}" stroke-width="2"/>`;
      body += g + '</g>';
    });
    body += `<path d="M44 86L52 96L60 86" fill="none" stroke="#efe6d4" stroke-width="3"/>` + ptMon(mon, 52, 116, 5, '#d8b860');
  } else if (/m_gwan/.test(k)) { // 가타기누(어깨가 뻗은 조끼)와 문장
    body = kosode(robe2, 24, 80) + collar(robe2);
    body += `<path d="M6 100Q8 94 30 92L42 90L40 152H28L22 104Z" fill="${robe}"/><path d="M98 100Q96 94 74 92L62 90L64 152H76L82 104Z" fill="${robe}"/>`;
    body += `<path d="M6 100L22 104M98 100L82 104" stroke="#000" stroke-opacity=".3" stroke-width=".8"/>`;
    body += ptMon(mon, 31, 108, 4.2, monCol) + ptMon(mon, 73, 108, 4.2, monCol);
  } else { // 평복(고소데)·낭인
    body = kosode(robe, 22, 82) + collar(robe) + `<rect x="34" y="128" width="36" height="6" fill="#2a2420" opacity=".8"/>`;
    if (!child) body += ptMon(mon, 70, 100, 3.2, monCol);
  }
  // 목
  head += `<path d="M${hx - 6 * s} ${hy + fry - 4}L${hx - 6 * s} ${hy + fry + 9}L${hx + 6 * s} ${hy + fry + 9}L${hx + 6 * s} ${hy + fry - 4}Z" fill="${skin}"/><path d="M${hx - 6 * s} ${hy + fry + 3}Q${hx} ${hy + fry + 7} ${hx + 6 * s} ${hy + fry + 3}" stroke="#000" stroke-opacity=".12" fill="none"/>`;
  // 여인의 긴 머리(뒤)
  if (fem && !baby) {
    if (child) back += `<path d="M${hx - fr - 3} ${hy + 6}Q${hx - fr - 4} ${hy - fry - 4} ${hx} ${hy - fry - 3}Q${hx + fr + 4} ${hy - fry - 4} ${hx + fr + 3} ${hy + 6}L${hx + fr + 1} ${hy + 12}L${hx - fr - 1} ${hy + 12}Z" fill="${hair}"/>`;
    else back += `<path d="M${hx - fr - 5} ${hy + 8}Q${hx - fr - 6} ${hy - fry - 6} ${hx} ${hy - fry - 5}Q${hx + fr + 6} ${hy - fry - 6} ${hx + fr + 5} ${hy + 8}L${hx + fr + 9} 140L${hx - fr - 9} 140Z" fill="${hair}"/>`;
  }
  // 얼굴
  head += `<ellipse cx="${hx}" cy="${hy}" rx="${fr}" ry="${fry}" fill="${skin}"/>`;
  head += `<ellipse cx="${hx - fr + 0.5}" cy="${hy + 2}" rx="${2.4 * s}" ry="${4.2 * s}" fill="${skin}"/><ellipse cx="${hx + fr - 0.5}" cy="${hy + 2}" rx="${2.4 * s}" ry="${4.2 * s}" fill="${skin}"/>`;
  head += `<ellipse cx="${hx}" cy="${hy + fry * 0.55}" rx="${fr * 0.8}" ry="${fry * 0.45}" fill="#a0603a" opacity=".06"/>`;
  // 눈·눈썹·코·입
  const ey = hy + 1 * s, ex = 6.2 * s, bw = h % 3;
  const eyeCurve = fem ? 1.4 : 0.9;
  head += [-1, 1].map(d => `<path d="M${hx + d * ex - 3.4 * s} ${ey}Q${hx + d * ex} ${ey - eyeCurve * s} ${hx + d * ex + 3.4 * s} ${ey}" stroke="#2a1e16" stroke-width="${1.1 * s}" fill="none" stroke-linecap="round"/><circle cx="${hx + d * ex + d * 0.4}" cy="${ey + 0.2}" r="${0.9 * s}" fill="#1a1410"/>`).join('');
  if (fem && !child && !baby) { // 눈썹을 밀고 이마 위에 그린 눈썹(히키마유)
    head += [-1, 1].map(d => `<ellipse cx="${hx + d * 6.5}" cy="${hy - 10}" rx="2.6" ry="1.3" fill="#3a2e26" opacity=".7"/>`).join('');
  } else if (!baby) {
    const tilt = [0, 1.2, -0.6][bw];
    head += [-1, 1].map(d => `<path d="M${hx + d * 2.6 * s} ${ey - 4.6 * s + tilt}L${hx + d * 10 * s} ${ey - 5.4 * s - tilt}" stroke="${old ? '#8a8680' : '#1e1814'}" stroke-width="${(1.6 + bw * 0.4) * s}" stroke-linecap="round"/>`).join('');
  }
  head += `<path d="M${hx} ${ey + 2 * s}Q${hx - 1.6 * s} ${ey + 7 * s} ${hx - 1.4 * s} ${ey + 8.6 * s}Q${hx} ${ey + 9.4 * s} ${hx + 1.6 * s} ${ey + 8.4 * s}" stroke="#8a5a3a" stroke-width=".8" fill="none" opacity=".75"/>`;
  head += fem ? `<path d="M${hx - 2.6} ${ey + 13 * s}Q${hx} ${ey + 14.2 * s} ${hx + 2.6} ${ey + 13 * s}" stroke="#a8323a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    : `<path d="M${hx - 3.6 * s} ${ey + 13 * s}Q${hx} ${ey + 13.8 * s} ${hx + 3.6 * s} ${ey + 13 * s}" stroke="#6a3a2a" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
  if (fem && !child && !baby) head += [-1, 1].map(d => `<ellipse cx="${hx + d * 9}" cy="${ey + 8}" rx="3" ry="1.6" fill="#d06a6a" opacity=".22"/>`).join('');
  if (mid) head += `<path d="M${hx - 5} ${hy - 12}Q${hx} ${hy - 13} ${hx + 5} ${hy - 12}" stroke="#7a5a40" stroke-width=".5" fill="none" opacity=".5"/>` + [-1, 1].map(d => `<path d="M${hx + d * 4.6} ${ey + 9}Q${hx + d * 6.6} ${ey + 12} ${hx + d * 5.6} ${ey + 15}" stroke="#7a5a40" stroke-width=".5" fill="none" opacity=".5"/>`).join('');
  if (old) head += [-1, 1].map(d => `<path d="M${hx + d * 10} ${ey + 0.5}l${d * 2.4} -1M${hx + d * 10} ${ey + 2}l${d * 2.4} 0.4" stroke="#7a5a40" stroke-width=".5" opacity=".6"/>`).join('');
  // 수염: 어른 남자, id로 정한 모양
  if (!fem && !child && !baby && a >= 22) {
    const bd = (h >>> 21) % 4, bc = old ? '#cfcac0' : '#1e1814';
    if (bd >= 1) head += `<path d="M${hx - 7} ${ey + 11.6}Q${hx} ${ey + 9.4} ${hx + 7} ${ey + 11.6}Q${hx + 3} ${ey + 10.8} ${hx} ${ey + 11.4}Q${hx - 3} ${ey + 10.8} ${hx - 7} ${ey + 11.6}Z" fill="${bc}"/>`;
    if (bd >= 2) head += `<path d="M${hx - 3} ${ey + 15.6}Q${hx} ${ey + (bd === 3 || old ? 24 : 19)} ${hx + 3} ${ey + 15.6}Z" fill="${bc}"/>`;
    if (bd === 3 && mid) head += `<path d="M${hx - fr + 1} ${hy + 4}Q${hx - fr + 3} ${hy + fry - 2} ${hx - 4} ${ey + 17}M${hx + fr - 1} ${hy + 4}Q${hx + fr - 3} ${hy + fry - 2} ${hx + 4} ${ey + 17}" stroke="${bc}" stroke-width="1.6" fill="none"/>`;
  }
  // 머리 모양
  const T = hy - fry;
  if (baby) head += `<path d="M${hx - fr + 2} ${hy - 6}Q${hx} ${T - 3} ${hx + fr - 2} ${hy - 6}Q${hx} ${T + 4} ${hx - fr + 2} ${hy - 6}Z" fill="${hair}" opacity=".7"/>`;
  else if (fem) {
    head += `<path d="M${hx - fr - 1} ${hy + 4}Q${hx - fr - 2} ${T - 3} ${hx} ${T - 2}Q${hx + fr + 2} ${T - 3} ${hx + fr + 1} ${hy + 4}Q${hx + fr - 3} ${T + 8} ${hx} ${T + 3}Q${hx - fr + 3} ${T + 8} ${hx - fr - 1} ${hy + 4}Z" fill="${hair}"/>`;
    if (child) head += `<path d="M${hx - fr + 1} ${T + 8}H${hx + fr - 1}L${hx + fr - 1} ${T + 4}Q${hx} ${T - 2} ${hx - fr + 1} ${T + 4}Z" fill="${hair}"/>`;
    if (/_gi/.test(k)) head += `<path d="M${hx + fr - 2} ${T + 2}l12 -6" stroke="#d8b860" stroke-width="1.4"/><circle cx="${hx + fr + 10}" cy="${T - 4}" r="2.2" fill="#c84a4a"/><circle cx="${hx - fr + 3}" cy="${T + 3}" r="2" fill="#e8d090"/>`;
    if (/_wife_/.test(k) && old) head += `<path d="M${hx - fr - 4} ${hy - 2}Q${hx} ${T - 9} ${hx + fr + 4} ${hy - 2}L${hx + fr + 6} ${hy + 10}Q${hx} ${T - 2} ${hx - fr - 6} ${hy + 10}Z" fill="#e8e2d6" opacity=".92"/>`; // 비구니 두건(출가한 노부인)
  } else if (child) { // 아이: 앞머리(마에가미)와 뒤로 묶은 머리
    head += `<path d="M${hx - fr} ${hy}Q${hx - fr - 1} ${T - 2} ${hx} ${T - 2}Q${hx + fr + 1} ${T - 2} ${hx + fr} ${hy}Q${hx + fr - 2} ${T + 6} ${hx + 4} ${T + 7}Q${hx} ${T + 10} ${hx - 4} ${T + 7}Q${hx - fr + 2} ${T + 6} ${hx - fr} ${hy}Z" fill="${hair}"/>`;
    head += `<path d="M${hx - 3} ${T - 1}Q${hx} ${T - 9} ${hx + 3} ${T - 1}Z" fill="${hair}"/><path d="M${hx - 3.4} ${T - 1.6}H${hx + 3.4}" stroke="#d8d0c0" stroke-width="1.2"/>`;
  } else if (/m_mu/.test(k)) { // 가부토: 사발 투구 + 목 가리개(시코로) + 앞장식(마에다테)
    const od = pick(PT_ODOSHI, 17);
    const B = hy - 10; // 투구 챙 높이(눈썹 위)
    back += `<path d="M${hx - fr - 11} ${hy + 10}Q${hx - fr - 6} ${B - 2} ${hx - fr + 2} ${B}L${hx + fr - 2} ${B}Q${hx + fr + 6} ${B - 2} ${hx + fr + 11} ${hy + 10}L${hx + fr + 5} ${hy + 13}L${hx - fr - 5} ${hy + 13}Z" fill="#1c1a18"/>`;
    for (let i = 0; i < 4; i++) back += `<path d="M${hx - fr - 9.5 + i * 1.4} ${hy + 8 - i * 4.6}L${hx - fr + 1} ${hy + 6 - i * 4.6}M${hx + fr + 9.5 - i * 1.4} ${hy + 8 - i * 4.6}L${hx + fr - 1} ${hy + 6 - i * 4.6}" stroke="${od}" stroke-width="1.7"/>`;
    head += `<path d="M${hx - fr - 2} ${B}Q${hx - fr - 2} ${T - 8} ${hx} ${T - 9}Q${hx + fr + 2} ${T - 8} ${hx + fr + 2} ${B}Z" fill="#2a2826"/>`;
    for (let i = -3; i <= 3; i++) head += `<path d="M${hx + i * 4} ${T - 8.5}Q${hx + i * 4.8} ${B - 6} ${hx + i * 5.2} ${B}" stroke="#4a4642" stroke-width=".7" fill="none"/>`;
    head += `<path d="M${hx - fr - 3} ${B + 2.6}Q${hx} ${B - 1} ${hx + fr + 3} ${B + 2.6}L${hx + fr + 2} ${B - 1}Q${hx} ${B - 4} ${hx - fr - 2} ${B - 1}Z" fill="#3a3632"/>`;
    head += `<path d="M${hx - fr - 3} ${B}l-6 -7l5 -1zM${hx + fr + 3} ${B}l6 -7l-5 -1z" fill="#1c1a18" stroke="#d8b860" stroke-width=".6"/>`; // 후키가에시
    const crest = (h >>> 23) % 2;
    head += crest ? `<path d="M${hx - 16} ${T - 20}Q${hx} ${T} ${hx + 16} ${T - 20}Q${hx} ${T - 6} ${hx - 16} ${T - 20}Z" fill="#e0c060" stroke="#8a6a20" stroke-width=".5"/>` // 초승달
      : `<path d="M${hx - 3} ${T - 5}Q${hx - 12} ${T - 12} ${hx - 10} ${T - 26}Q${hx - 8} ${T - 14} ${hx - 1} ${T - 7}ZM${hx + 3} ${T - 5}Q${hx + 12} ${T - 12} ${hx + 10} ${T - 26}Q${hx + 8} ${T - 14} ${hx + 1} ${T - 7}Z" fill="#e0c060" stroke="#8a6a20" stroke-width=".5"/>`; // 구와가타
    head += `<circle cx="${hx}" cy="${T - 7}" r="2.2" fill="#d8b860"/>`;
  } else if (old && (h >>> 25) % 2) { // 출가한 노인(뉴도): 민머리
    head += `<path d="M${hx - fr} ${hy - 2}Q${hx - fr} ${T} ${hx} ${T}Q${hx + fr} ${T} ${hx + fr} ${hy - 2}" fill="${skin}" stroke="#000" stroke-opacity=".06"/><ellipse cx="${hx - 4}" cy="${T + 5}" rx="5" ry="2.4" fill="#fff" opacity=".18"/>`;
  } else { // 존마게: 정수리를 민 자리(사카야키) + 옆머리 + 상투
    head += `<path d="M${hx - fr - 1} ${hy + 3}Q${hx - fr - 2} ${hy - 10} ${hx - fr + 3} ${T + 6}L${hx - fr + 5} ${hy - 4}Z" fill="${hair}"/><path d="M${hx + fr + 1} ${hy + 3}Q${hx + fr + 2} ${hy - 10} ${hx + fr - 3} ${T + 6}L${hx + fr - 5} ${hy - 4}Z" fill="${hair}"/>`;
    head += `<path d="M${hx - fr + 3} ${T + 6}Q${hx} ${T - 1.5} ${hx + fr - 3} ${T + 6}Q${hx} ${T + 3} ${hx - fr + 3} ${T + 6}Z" fill="#9aa4a8" opacity=".45"/>`;
    head += `<path d="M${hx - 3} ${T + 1}L${hx - 2.4} ${T - 4}Q${hx + 3} ${T - 9} ${hx + 3.6} ${T - 2}L${hx + 2.6} ${T + 1}Z" fill="${hair}"/><path d="M${hx - 2.6} ${T - 1.6}H${hx + 3}" stroke="#e8e0d0" stroke-width=".9"/>`;
    if (/m_gwan_(m|o)/.test(k) && (h >>> 27) % 2) // 정장 에보시
      head += `<path d="M${hx - fr + 1} ${T + 7}Q${hx - fr + 2} ${T - 6} ${hx - 4} ${T - 18}Q${hx + 6} ${T - 22} ${hx + fr - 1} ${T - 8}Q${hx + fr} ${T + 2} ${hx + fr - 1} ${T + 7}Q${hx} ${T + 3} ${hx - fr + 1} ${T + 7}Z" fill="#141210"/><path d="M${hx - 6} ${T - 6}Q${hx + 2} ${T - 2} ${hx + 9} ${T - 8}" stroke="#3a3632" stroke-width=".8" fill="none"/><path d="M${hx - fr + 1} ${T + 6}L${hx - fr + 3} ${hy + fry - 4}M${hx + fr - 1} ${T + 6}L${hx + fr - 3} ${hy + fry - 4}" stroke="#e8e0d0" stroke-width=".7"/>`;
  }
  // 낭인·근신: 앞머리가 자라 사카야키가 덮인다
  if (!fem && !child && !baby && S.flags.ronin && /m_seon/.test(k)) front += `<path d="M${hx - fr + 3} ${T + 6}Q${hx} ${T - 1.5} ${hx + fr - 3} ${T + 6}Q${hx} ${T + 3} ${hx - fr + 3} ${T + 6}Z" fill="${hair}" opacity=".55"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 152">${bg}${back}${body}${head}${front}</svg>`;
}
const PT_CACHE = new Map();
function portraitSrc(S, c) {
  const key = c.id + '|' + portraitKey(S, c) + '|' + (ageOf(S, c) >= 35 ? 1 : 0) + (ageOf(S, c) >= 55 ? 1 : 0) + (S.flags.ronin ? 'r' : '');
  let u = PT_CACHE.get(key);
  if (!u) { u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(portraitSVG(S, c)); if (PT_CACHE.size > 600) PT_CACHE.clear(); PT_CACHE.set(key, u); }
  return u;
}
// 큰 초상(인물 탭·사건 창)
function portraitImg(S, c, cls) {
  return c ? `<img class="pt ${cls || ''}" src="${portraitSrc(S, c)}" width="416" height="608" decoding="sync" alt="${esc(fullName(S, c))} 초상">` : '';
}
// 작은 얼굴(표). 이름이 바로 옆에 있으므로 화면 낭독기에는 숨긴다
function portraitFace(S, c) {
  if (!c) return '';
  const k = portraitKey(S, c);
  return `<span class="pt-face${k === 'm_baby' ? ' low' : /^m_(seon|gwan|mu)/.test(k) ? ' hat' : ''}" style="background-image:url(&quot;${portraitSrc(S, c)}&quot;)" aria-hidden="true"></span>`;
}
// 사건의 주인공(없으면 null)
function eventChar(S, q) {
  const c = S.chars[q.k === 'succ' ? q.nw : q.e === 'giKid' ? q.g : q.c];
  return c && isAlive(c) ? c : null;
}
