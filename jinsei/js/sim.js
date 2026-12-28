'use strict';
/* 어느 인생 — 계산. 화면과 떨어져 있어서 node에서도 돈다(tools/jinsei_sim.js). */
(function (root) {
const R = typeof RULES !== 'undefined' ? RULES : require('./rules.js');
const T = typeof TEXT !== 'undefined' ? TEXT : require('./text.js');

/* ── 도구 ── */
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function rnd(S) { // mulberry32. 상태를 저장 파일에 담아 이어 하기를 해도 같은 흐름이 나온다.
  S.rs = (S.rs + 0x6D2B79F5) | 0;
  let t = Math.imul(S.rs ^ (S.rs >>> 15), 1 | S.rs);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const chance = (S, p) => rnd(S) < p;
const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
const range = (S, a, b) => a + rnd(S) * (b - a);
const int = (S, a, b) => Math.floor(range(S, a, b + 1));
const gauss = S => Math.sqrt(-2 * Math.log(1 - rnd(S))) * Math.cos(2 * Math.PI * rnd(S));
function weighted(S, list) {
  let x = rnd(S) * list.reduce((n, o) => n + (o.w || 1), 0);
  for (const o of list) { x -= (o.w || 1); if (x < 0) return o; }
  return list[list.length - 1];
}
function josa(w, j) {
  const code = w.charCodeAt(w.length - 1) - 0xAC00;
  const jong = code >= 0 && code < 11172 ? code % 28 : 0;
  const pair = { '은': '는', '이': '가', '을': '를', '과': '와', '과는': '와는', '과의': '와의' };
  if (j === '으로') return w + (jong && jong !== 8 ? '으로' : '로');
  if (j === '이라고') return w + (jong ? '이라고' : '라고');
  return w + (pair[j] ? (jong ? j : pair[j]) : j);
}
const won = v => { // 만 엔 → 읽는 돈
  const n = Math.round(v), a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a >= 10000) return s + Math.floor(a / 10000) + '억' + (a % 10000 ? ' ' + (a % 10000).toLocaleString('en-US') + '만' : '') + ' 엔';
  return s + a.toLocaleString('en-US') + (a ? '만 엔' : ' 엔');
};

/* ── 사람 ── */
const age = S => S.age / 12;
const ageOf = (S, p) => Math.floor((S.age - p.b) / 12);
const living = (S, ...roles) => S.people.filter(p => p.alive && roles.includes(p.role));
const byC = a => a.slice().sort((x, y) => y.c - x.c);
const partnerOf = S => S.people.find(p => p.role === 'partner' && p.alive);
const kidsHome = S => living(S, 'child').filter(p => p.home);
function add(S, o) {
  const p = Object.assign({ id: ++S.pid, c: 40, alive: true }, o);
  S.people.push(p); return p;
}
function name(S, g, old) {
  const used = S.people.map(p => p.name).concat(S.name);
  const pool = (old ? (g === 'm' ? T.mo : T.fo) : (g === 'm' ? T.m : T.f)).filter(n => !used.includes(n));
  const here = S.people.filter(p => p.alive).map(p => p.name).concat(S.name), any = (g === 'm' ? T.m : T.f), free = any.filter(n => !here.includes(n));
  return pick(S, pool.length ? pool : free.length ? free : any); // 다 썼으면 지금 곁에 없는 사람의 이름부터 다시 쓴다
}
function label(S, p) {
  const kid = S.age < 18 * 12;
  if (p.role === 'mother') return kid ? '엄마' : '어머니';
  if (p.role === 'father') return kid ? '아빠' : '아버지';
  if (p.role === 'gran') return '할머니';
  return p.name;
}
const crushes = S => living(S, 'crush'), crushOf = S => crushes(S)[0];
const roleName = (S, p) => ({ crush: '썸', colleague: p.title || '동료', mother: '어머니', father: '아버지', gran: '할머니', sib: p.b < 0 ? (p.g === 'm' ? (S.gender === 'm' ? '형' : '오빠') : (S.gender === 'm' ? '누나' : '언니')) : '동생', friend: '친구',
  partner: p.wed ? (p.g === 'm' ? '남편' : '아내') : '연인', child: p.g === 'm' ? '아들' : '딸', grandchild: '손주', ex: p.wasWed ? '헤어진 배우자' : '옛 연인' })[p.role];

/* {fr|이} 같은 토막을 채운다. 필요한 사람이 없으면 null → 그 글은 쓰지 않는다. */
function fill(S, s, ctx) {
  let ok = true;
  const one = r => living(S, r).sort((a, b) => b.c - a.c)[0];
  const get = k => {
    if (ctx && ctx[k]) return typeof ctx[k] === 'string' ? ctx[k] : label(S, ctx[k]);
    let p;
    switch (k) {
      case 'n': return S.name;
      case 'ma': p = one('mother'); break;
      case 'pa': p = one('father'); break;
      case 'gr': p = one('gran'); break;
      case 'sib': p = one('sib'); break;
      case 'fr': p = one('friend'); break;
      case 'cr': p = byC(crushes(S))[0]; break;
      case 'bo': p = byC(living(S, 'colleague'))[0]; break;
      case 'p': p = partnerOf(S); break;
      case 'c': p = kidsHome(S).sort((a, b) => b.b - a.b)[0] || one('child'); break;
      case 'gc': p = one('grandchild'); break;
      case 'hob': return S.hobbyId ? T.hobbies[S.hobbyId][0] : '좋아하는 것';
      case 'pl': return R.regions[S.region].name;
      case 'job': return S.job ? R.jobs[S.job.id].name : '';
    }
    if (!p) { ok = false; return ''; }
    return label(S, p);
  };
  const out = s.replace(/\{(\w+)(?:\|([^}]+))?\}/g, (_, k, j) => j ? josa(get(k), j) : get(k));
  return ok ? out : null;
}

// 되풀이되는 일의 글을 차례로 돌려 쓴다
function many(S, key, ctx) { const L = T.many[key], i = S.seen['many_' + key] || 0; S.seen['many_' + key] = i + 1; return fill(S, L[i % L.length], ctx); }

/* ── 태어나기 ── */
function newLife(seed, opt) {
  opt = opt || {};
  const S = { v: 1, rs: seed | 0, seed, pid: 0, age: 0, turn: 0, people: [], ledger: {}, chron: [], seen: {}, vigSeen: {}, queue: [], health: 80, mind: 70, study: 6,
    talent: 0, skill: 10, perf: 30, friendPt: 0, hobbyPt: 0, money: 0, debt: 0, home: null, job: null, jobYears: 0, wageSum: 0, edu: null,
    school: null, indep: false, care: {}, flags: {}, last: {}, lastTotals: null, dead: null };
  S.gender = opt.gender || (chance(S, 0.5) ? 'm' : 'f');
  const regs = Object.entries(R.regions).map(([id, r]) => ({ id, w: r.w }));
  S.region = S.homeRegion = weighted(S, regs).id;
  S.sur = pick(S, T.sur);
  S.name = opt.name || name(S, S.gender);
  S.birthYear = 2026;
  S.birthMonth = int(S, 1, 12);
  S.talent = clamp(0.5 + gauss(S) * 0.2, 0.05, 0.95);
  S.tier = weighted(S, [{ id: 0, w: 3 }, { id: 1, w: 5 }, { id: 2, w: 2 }]).id; // 집안 형편
  const mA = clamp(31.5 + gauss(S) * 4.5, 20, 43), fA = clamp(mA + 1.5 + gauss(S) * 3, 20, 52);
  add(S, { role: 'mother', name: name(S, 'f'), g: 'f', b: -Math.round(mA * 12), c: 75, job: pick(S, ['간호 조무사', '은행 창구 직원', '파트타임 계산원', '초등학교 교사', '전업주부', '사무직 회사원']) });
  add(S, { role: 'father', name: name(S, 'm'), g: 'm', b: -Math.round(fA * 12), c: 60, job: pick(S, ['회사원', '트럭 운전사', '시청 직원', '요리사', '전기 기사', '영업 사원', '작은 공장 주인']) });
  // 태생
  const O = opt.origin || weighted(S, Object.entries(R.origin.p).map(([id, w]) => ({ id, w }))).id;
  if (O !== 'plain') {
    S.origin = O; S.tier = 2; const [m, f] = S.people; m.c = 62; f.c = 46; f.b -= int(S, 60, 120);
    if (O === 'zaibatsu') { if (!chance(S, 0.3)) S.region = S.homeRegion = 'tokyo'; else S.region = S.homeRegion = pick(S, ['osaka', 'kyoto']); f.job = f.b < -45 * 12 ? '그룹 회사 사장' : '그룹 회사 전무'; m.job = pick(S, ['은행 창업자의 셋째 딸', '옛 화족 집안의 장녀', '재단 미술관 이사']); }
    else { f.job = pick(S, ['중의원 의원', '참의원 의원']); m.job = pick(S, ['지역 건설 회사 사장의 딸', '전직 아나운서', '후원회 부인부 대표']); }
  }
  if (chance(S, 0.75)) add(S, { role: 'gran', name: name(S, 'f', true), g: 'f', b: -Math.round((mA + range(S, 24, 32)) * 12), c: 55 });
  if (chance(S, 0.4)) { const g = chance(S, 0.5) ? 'm' : 'f'; add(S, { role: 'sib', name: name(S, g), g, b: -int(S, 18, 60), c: 50 }); }
  else if (chance(S, 0.5)) S.flags.sibAt = int(S, 24, 60);
  return ready(S);
}
function birthText(S) {
  const r = R.regions[S.region], m = S.people[0], f = S.people[1], sib = S.people.find(p => p.role === 'sib');
  return { img: `산부인과 창가. 이름표에 "${S.sur} 아기"`, lines: [
    `${S.birthYear}년 ${S.birthMonth}월, ${r.name}. ${S.origin === 'zaibatsu' ? '담이 길게 이어진 언덕 위 저택' : S.origin === 'politic' ? '포스터가 붙은 담장 안쪽 큰 집' : r.place}에 사는 ${S.sur} 집안에 아이가 태어났다.`,
    `${josa('어머니', '은')} ${m.name}, ${Math.floor(-m.b / 12)}살, ${m.job}. ${josa('아버지', '은')} ${f.name}, ${Math.floor(-f.b / 12)}살, ${f.job}.` + (sib ? ` ${Math.floor(-sib.b / 12)}살 많은 ${josa(sib.name, '이')} 있다.` : ''),
    S.origin === 'zaibatsu' ? '증조할아버지가 세운 회사의 이름이 성과 같다. 이름은 이미 정해져 있었다. 부모가 정한 것은 아니었다.' : S.origin === 'politic' ? '병원으로 난초 화분 서른 개가 왔다. 보낸 사람의 절반은 부모도 모르는 이름이었다.' : ['살림은 빠듯하지만 아기 옷만은 새것이다.', '넉넉하지도 모자라지도 않은 집이다.', '방이 하나 남는 집이다. 그 방이 아기 방이 되었다.'][S.tier]
  ] };
}

/* ── 시간 ── */
// 그 나이가 된 뒤 처음 오는 4월. 일본의 학교와 회사는 4월에 시작한다.
const april = (S, y) => y * 12 + (((3 - (S.birthMonth - 1)) % 12) + 12) % 12;
const starts = (S, st) => st.april ? april(S, st.from) : st.from * 12;
const stageOf = S => { let s = R.stages[0]; for (const x of R.stages) if (S.age >= starts(S, x)) s = x; return s; };
function turnMonths(S) { // 다음 단계 시작을 넘지 않게 자른다
  const st = stageOf(S), next = R.stages[R.stages.indexOf(st) + 1];
  return next ? Math.min(st.months, starts(S, next) - S.age) : st.months;
}
/* ── 태생 ── 이름난 집은 문을 열어 주는 만큼 바라는 것이 있다 */
const O = R.origin, highborn = S => S.origin && !S.flags.fell, inFamily = S => highborn(S) && !S.flags.cut;
const kin = (S, x, y) => { for (const p of living(S, 'mother')) p.c = clamp(p.c + (y === undefined ? x : y), 0, 100); for (const p of living(S, 'father')) p.c = clamp(p.c + x, 0, 100); };
const pupil = S => S.school && /primary|middle|high/.test(S.school.t);
const tutored = S => highborn(S) && pupil(S) && age(S) >= 8 && !S.flags.eased;
function barOf(S) { // 집안이나 학교가 바라는 성적
  if (!pupil(S) || age(S) < 9) return 0;
  const b = highborn(S) ? (S.flags.eased ? O.bar.eased : O.bar[S.origin]) : S.elite ? O.bar.elite : 0; return b * (1 - Math.exp(-(age(S) - 5) * 0.4));
}
const gapOf = S => { const b = barOf(S); return b ? b - S.study : 0; };
function hope(S) { const g = gapOf(S); return barOf(S) ? (g > 12 ? '크게 못 미친다' : g > 0 ? '조금 못 미친다' : g > -8 ? '겨우 채웠다' : '넘어섰다') : null; }
function office(S, B) { // 비서와 정당 직원은 출마를 권유받고, 의원은 선거를 치른다
  const f = S.flags, a = age(S); if (!S.job) return;
  if ((S.job.id === 'aide' || S.job.id === 'staff') && a >= O.run.minAge && a < 66 && S.age - S.job.start * 12 >= 36 && !S.queue.includes('run') && !(S.age - f.runAt < O.run.wait)) { f.runAt = S.age; ask(S, 'run'); }
  if (S.job.id === 'diet' && S.age - S.termAt >= O.run.term) vote(S, B);
}
function lineage(S, dt, B) {
  const f = S.flags, a = age(S);
  if (barOf(S) && S.age - (f.gradeAt || 0) >= 12) { // 한 해에 한 번 성적표가 온다
    f.gradeAt = S.age; const g = gapOf(S), own = highborn(S);
    if (g > 0) { f.short = (f.short || 0) + 1; S.mind -= clamp(3 + g * 0.35, 3, 11); if (own) kin(S, -3, -1);
      const t = own ? fill(S, T.grade.low[(f.lowN = (f.lowN || 0) + 1, f.lowN - 1) % T.grade.low.length]) : f.short === 1 || f.short === 3 ? '성적표에 "이대로는 올라가기 어렵습니다"라고 적혀 있었다. 이 학교에서는 모두가 그 말의 뜻을 안다.' : null;
      if (t) B.push([own ? '식탁 가운데 놓인 성적표' : '빨간 글씨가 적힌 성적표', t, 1]);
      if (own && f.short >= 2 && S.mind < 50 && !f.eased && !(S.age - f.toldAt < 24)) { f.toldAt = S.age; ask(S, 'tell'); }
    } else { if (own && f.short && g < 0) { const t = fill(S, T.grade.high[(f.highN = (f.highN || 0) + 1, f.highN - 1) % T.grade.high.length]); if (t) B.push(['도장이 찍힌 성적표', t, 1]); } if (own) { kin(S, 2, 1); S.mind += 1; } f.short = 0; }
  }
  office(S, B); if (!highborn(S)) return;
  if (!f.trouble && a >= 5 && chance(S, 1 - Math.exp(-O.fall[S.origin][S.mkt.s === 'slump' ? 1 : 0] * dt))) {
    f.trouble = 1;
    if (S.origin === 'zaibatsu') {
      f.fell = 1; S.tier = 1; S.mind -= 14; S.money *= 0.7; const was = S.job && S.job.id === 'heir', out = S.elite && pupil(S); if (out) S.elite = 0;
      for (const p of living(S, 'friend')) p.c *= p.elite ? 0.55 : 0.95;
      B.push(['고개 숙인 임원들과 카메라 불빛', '그룹이 무너졌다. 텔레비전에서 아는 어른들이 고개를 숙이고 있었다. 집 앞에 있던 차가 하나씩 없어졌다.' + (out ? ' 다음 달부터 동네 학교에 다니게 되었다.' : ''), 1]);
      if (was) { S.job = null; f.rej = []; f.rejected = 0; ask(S, 'job'); }
      S.queue = S.queue.filter(q => q !== 'match' && q !== 'tell'); return;
    }
    f.scandal = 1; S.mind -= 10; for (const p of living(S, 'friend')) p.c -= 7;
    B.push(['현관 앞에 늘어선 기자들', S.job && S.job.id === 'diet' ? '정치 자금 장부에 빈칸이 있었다는 기사가 났다. "비서가 한 일"이라고 말하는 자기 목소리를 텔레비전으로 들었다.' : `${living(S, 'father').length ? josa(label(S, living(S, 'father')[0]), '의') : '집안의'} 정치 자금 문제가 신문에 났다. 현관 앞에 기자가 열두 명 있었다. 일주일 동안 뒷문으로 다녔다.`, 1]);
  }
  const p = partnerOf(S);
  if (inFamily(S) && a >= 25 && a < 41 && !S.school && S.indep && !(p && p.wed) && !f.blessed && living(S, 'mother', 'father').length && !S.queue.includes('match') && S.age - (f.matchAt || 0) >= 20 && chance(S, 1 - Math.exp(-O.match * dt))) {
    f.matchAt = S.age; const g = S.gender === 'm' ? 'f' : 'm';
    S.match = { name: name(S, g), g, old: clamp(Math.floor(a) + int(S, -4, 4), 23, 44), pay: int(S, 0, 700), from: pick(S, S.origin === 'zaibatsu' ? ['거래 은행 행장의 자녀', '제약 회사 창업자의 손주', '유력 의원의 자녀'] : ['건설 회사 회장의 자녀', '파벌 원로의 손주', '지역 신문사 사장의 자녀']) }; ask(S, 'match');
  }
  if (S.job && S.job.id === 'diet' && S.perf > 46 && a > 48 && !S.seen.minister) { S.seen.minister = 1; S.mind += 5; B.push(['계단에 나란히 선 연미복들', '장관이 되었다. 계단에서 사진을 찍었다. 맨 뒷줄이었고, 임기는 열한 달이었다.', 1]); }
  if (S.job && S.job.id === 'heir') for (const [y, k, img, t] of [[33, 'board', '이름이 새겨진 이사실 문패', '이사가 되었다. 축하 화분이 복도 끝까지 늘어섰다. 동기들은 아직 대리였다.'], [47, 'chief', '맨 위층의 긴 책상', '사장이 되었다. 증조할아버지의 사진 옆에 걸 사진을 찍었다. 사진사가 조금만 웃어 달라고 했다.']])
    if (a >= y && S.perf > (k === 'chief' ? 34 : 22) && !S.seen[k]) { S.seen[k] = 1; B.push([img, t, 1]); }
}
const kinC = S => { const L = living(S, 'mother', 'father'); return L.reduce((n, p) => n + p.c, 0) / Math.max(1, L.length); };
const voteP = S => logistic(O.run.base + edge(S, 'vote') + (S.perf - 35) / 40 - (S.flags.scandal ? 0.9 : 0) - (S.origin === 'politic' ? 0 : 1.1) + (S.sc && S.sc.council ? 0.4 : 0));
function vote(S, B) {
  S.termAt = S.age;
  if (chance(S, voteP(S))) { S.mind += 2; S.seen.vote = (S.seen.vote || 0) + 1; B.push(['두 눈을 다 그린 다루마', ['다시 당선되었다. 다루마의 남은 눈을 그렸다. 목이 쉬어서 만세를 못 했다.', '또 이겼다. 악수를 너무 많이 해서 젓가락을 쥐기 어려웠다.', '당선 확실이 뜬 것은 새벽 한 시였다. 상대 후보도 아는 얼굴이었다.'][(S.seen.vote - 1) % 3], 1]); return; }
  S.job = null; S.mind -= 14; S.flags.rej = []; S.flags.rejected = 0; S.flags.runAt = S.age; ask(S, 'job');
  B.push(['불 꺼진 선거 사무소', '선거에서 떨어졌다. "원숭이는 나무에서 떨어져도 원숭이지만 의원은 선거에서 떨어지면 그냥 사람"이라는 말이 있다. 다음 날 전화가 울리지 않았다.', 1]);
}
function castOut(S) { S.flags.cut = 1; kin(S, -14, -4); const was = S.job && (S.job.id === 'heir' || S.job.id === 'aide'); if (was) { S.job = null; S.flags.rej = []; S.flags.rejected = 0; ask(S, 'job'); } return ' 그해 겨울, 집안 모임의 연락이 오지 않았다. 유언장이 새로 쓰였다고 들었다.' + (was ? ' 회사의 책상도 비워져 있었다.' : ''); }

function fixed(S) {
  const F = R.fixed, out = [], a = age(S);
  if (S.school) {
    if (S.school.t === 'univ') out.push(['대학 수업', F.univ, '배움']);
    else if (S.school.t === 'senmon') out.push(['전문학교', F.senmon, '배움']);
    else out.push(['학교', F.school, '배움']);
    if (tutored(S)) out.push(['집안의 수업', S.flags.short ? 2 : 1, '배움']);
    if (SC.active(S)) out.push([T.clubs[S.club][0], F.club, '좋아하는 것']);
  }
  if (S.job && !onLeave(S)) {
    let n = S.job.slots || R.jobs[S.job.id].slots;
    if (S.job.part) n = Math.max(3, n - 3);
    out.push(['일', n, '일']);
    if (S.home && S.home.commute) out.push(['긴 출퇴근', S.home.commute * F.commute, '일']);
  }
  const ks = kidsHome(S);
  if (ks.length) {
    const y = Math.min(...ks.map(k => ageOf(S, k)));
    let n = y < 3 ? F.baby : y < 6 ? F.toddler : y < 12 ? F.pupil : 0;
    if (S.leave && S.leave.who === 'partner') n = Math.max(1, n - 1);
    if (n && ks.filter(k => ageOf(S, k) < 9).length > 1) n += F.extraKid;
    if (n) out.push(['육아', n, '아이']);
  }
  for (const p of living(S, 'mother', 'father')) if (p.care === 'home') out.push([label(S, p) + ' 간병', F.care, '부모와 형제']);
  if (a >= 40 && S.health < 32) out.push(['통원', S.health < 18 ? F.hospital * 2 : F.hospital, '몸']);
  return out.map(([n, k, cat]) => ({ name: n, n: k, cat }));
}
const onLeave = S => S.leave && S.leave.who === 'me' && S.leave.until > S.age;
function slots(S) {
  const cap = stageOf(S).cap - (age(S) >= 88 ? 2 : 0), fx = fixed(S);
  const used = fx.reduce((n, f) => n + f.n, 0);
  return { cap: Math.max(cap, used + 1), fixed: fx, free: Math.max(1, cap - used) };
}
const phase = S => { const a = age(S); return S.age < april(S, 6) ? 0 : S.age < april(S, 12) ? 1 : S.age < april(S, 18) ? 2 : a < 30 ? 3 : a < 65 ? 4 : 5; };
const vkey = S => 'kctyao'[phase(S)];

function acts(S) {
  const a = age(S), ph = phase(S), pr = partnerOf(S), cr = crushes(S), out = [];
  const can = {
    play: ph < 2, nap: ph < 1, book: ph < 1,
    study: a >= 6 && (!!S.school || S.ronin), juku: a >= 8 && a < 20 && (S.tier > 0 || a >= 15) && ((S.school && S.school.t !== 'univ' && S.school.t !== 'senmon') || S.ronin),
    club: SC.extra(S), arbeit: a >= 16 && !S.job && (S.school || S.ronin), over: !!S.job && !onLeave(S), skill: a >= 18 && a < 80 && !S.school && !S.ronin,
    hobby: !!S.hobbyId, friend: a >= 3, love: a >= 13 && !pr && cr.length < R.some.max, partner: !!pr,
    family: living(S, 'mother', 'father', 'gran', 'sib').length > 0, kid: living(S, 'child').length > 0, grand: living(S, 'grandchild').length > 0,
    move: a >= 3, rest: ph >= 1, town: a >= 30
  };
  const at = v => Array.isArray(v) ? v[ph] : v;
  for (const id in R.acts) {
    const cost = S.indep ? R.acts[id].cost : 0;
    // 썸은 사람마다 따로 시간을 쓴다. 칸 이름은 love:사람번호
    if (id === 'love' && !pr) for (const q of cr) out.push({ id: 'love:' + q.id, name: q.name, desc: '썸. 아직 이름을 붙이지 않은 사이', max: R.acts.love.max, cost });
    if (!can[id]) continue;
    out.push({ id, name: id === 'love' && cr.length ? '다른 사람도 만나기' : fill(S, at(T.actName[id])), desc: at(T.actDesc[id]) || '', max: R.acts[id].max, cost: id === 'family' && S.region !== S.homeRegion ? cost + 5 : cost });
  }
  return out;
}

/* 스스로 꺼내는 인생의 계획. 이것도 시간을 쓴다. */
function plans(S) {
  const a = age(S), pr = partnerOf(S), out = [], P = (id, n, nm, desc, on) => out.push({ id, slots: n, name: nm, desc, on: !!on });
  if (!pr) for (const q of crushes(S)) P('confess:' + q.id, 1, `${q.name}에게 고백하기`, '좋아한다고 말한다. 어디에서 말할지도 고른다');
  if (a >= 12) LV.plans(S, P);
  if (SC.active(S)) P('quitclub', 0, `${T.clubs[S.club][0]} 그만두기`, '매달 두 칸이 돌아온다. 실력은 거기서 멈춘다');
  if (a < 18) return out;
  const rested = id => S.age - (S.did && S.did[id] !== undefined ? S.did[id] : -999) >= R.again[id];
  if (S.indep && !S.job && a < 80 && !S.school) P('job', 1, '일자리 찾기', '이력서를 쓰고 면접을 보러 다닌다');
  if (S.job && a < 60 && !onLeave(S) && rested('jobchange')) P('job', 2, '이직 준비', '퇴근하고 몰래 면접을 보러 다닌다');
  if (pr && !pr.wed && ageOf(S, pr) >= 18 && S.indep && rested('propose')) P('propose', 1, '청혼하기', `${josa(pr.name, '에게')} 같이 살자고 말한다`);
  if (pr && pr.wed) {
    const w = S.gender === 'f' ? a : ageOf(S, pr);
    if (w < 45 && living(S, 'child').length < 4) P('baby', 0, '아이를 바라기', '올지 안 올지는 모른다', S.flags.wantBaby);
    P('divorce', 1, '이혼 이야기 꺼내기', '돌이킬 수 없는 말일지도 모른다');
  }
  if (S.indep && !S.home && a < 75) P('house', 2, '집 보러 다니기', '주말마다 모델하우스와 부동산을 돈다');
  if (S.home && S.indep) P('sellhouse', 2, '집 팔기', `지금 팔면 ${won(S.home.value - S.home.loan)}쯤 남는다`);
  if (S.indep && !S.job && a >= 65 && a < 78) P('silver', 1, '노인 일자리 신청', '공원 청소, 자전거 정리 같은 일을 받는다');
  if (S.indep && rested('trip')) P('trip', 1, '여행 가기', `${R.trip}만 엔쯤 든다`);
  if (S.indep && a < 80 && !(S.job && R.jobs[S.job.id].own && S.job.id === 'shop')) P('move', 2, S.region === S.homeRegion ? '다른 고장으로 이사' : '이사하기', '일도 새로 구해야 한다');
  if (a >= 65 && !S.flags.ending) P('ending', 2, '떠날 준비', '사진을 고르고, 물건을 줄이고, 편지를 쓴다');
  return out;
}

/* ── 능력치 ── 규칙은 rules.js의 ability */
const AB = R.ability, OWN = Object.keys(AB.sub).filter(id => !AB.sub[id].from);
/* ── 재산 ── 예금은 S.money, 나머지는 S.assets[종류] = { v: 지금 값, b: 넣은 원금 }, 세놓는 부동산은 S.rooms */
const IV = R.invest, KINDS = Object.keys(IV.kinds), SELL = ['bond', 'gold', 'fund', 'stock'];
function purse(S) {
  if (S.assets) return S;
  S.assets = Object.fromEntries(KINDS.map(k => [k, { v: 0, b: 0 }])); S.auto = {}; S.rooms = []; S.worthLog = []; S.mkt = { s: 'calm', at: S.age, hist: Object.fromEntries(KINDS.map(k => [k, []])) };
  if (S.invest > 0) S.assets.fund = { v: S.invest, b: Math.min(S.invest, IV.nisa) }; if (S.investing) S.auto.fund = 3; // 예전 저장 파일의 투자금
  delete S.invest; delete S.investing; return S;
}
const taxOf = (S, k, x) => { const a = S.assets[k]; return IV.kinds[k].free || a.v <= 0 ? 0 : Math.max(0, x * (1 - a.b / a.v)) * IV.tax; };
const liquid = S => KINDS.reduce((n, k) => n + S.assets[k].v - taxOf(S, k, S.assets[k].v), 0);          // 팔면 손에 쥐는 돈
const roomsNet = S => S.rooms.reduce((n, r) => n + r.value * (1 - IV.roomFee), 0);
const wealth = S => { purse(S); return S.money + KINDS.reduce((n, k) => n + S.assets[k].v, 0) + S.rooms.reduce((n, r) => n + r.value, 0); };
const worth = S => wealth(S) + (S.home ? S.home.value - S.home.loan : 0);
const holds = S => S.rooms.length > 0 || KINDS.some(k => S.assets[k].v > 1);
function sell(S, k, x) { const a = S.assets[k]; x = Math.min(x, a.v); if (x <= 0) return 0; const t = taxOf(S, k, x); a.b *= 1 - x / a.v; a.v -= x; if (a.v < 0.01) a.v = a.b = 0; S.money += x - t; return x - t; }
function buy(S, k, x) { const a = S.assets[k]; x = Math.min(x, S.money, IV.kinds[k].free ? Math.max(0, IV.nisa - a.b) : Infinity); if (x <= 0) return 0; a.v += x; a.b += x; S.money -= x; return x; }
function raiseCash(S, want) { // 예금이 want가 될 때까지 덜 아까운 것부터 판다
  for (const k of SELL) { const a = S.assets[k], need = want - S.money; if (need <= 0) return; if (a.v > 0) sell(S, k, need * a.v / (a.v - taxOf(S, k, a.v))); }
}
function trade(S, k, x) { purse(S); if (!S.indep || !IV.kinds[k]) return 0; return x > 0 ? buy(S, k, x) : sell(S, k, -x); }
function setAuto(S, k, x) { purse(S); if (S.indep && IV.kinds[k]) S.auto[k] = clamp(x, 0, IV.autoMax); }
const roomPrice = (S, k) => Math.round(IV.rooms[k].price * R.regions[S.region].price);
function buyRoom(S, k) { purse(S); const p = roomPrice(S, k); if (!S.indep || S.rooms.length >= IV.roomMax || S.money + liquid(S) < p) return false; raiseCash(S, p); S.money -= p; S.rooms.push({ k, name: IV.rooms[k].name, region: S.region, price: p, value: p, at: S.age, empty: 0 }); return true; }
function sellRoom(S, i) { const r = S.rooms[i]; if (!r) return 0; const got = r.value * (1 - IV.roomFee) - Math.max(0, r.value * (1 - IV.roomFee) - r.price) * IV.tax; S.money += got; S.rooms.splice(i, 1); return got; }
function market(S, dt, B) { // 경기가 바뀌고, 값이 함께 또 따로 움직인다
  const M = S.mkt, T0 = IV.turn, was = M.s, hit = p => chance(S, 1 - Math.exp(-p * dt));
  if (M.s === 'calm') { if (hit(T0.slump)) M.s = 'slump'; else if (hit(T0.boom)) M.s = 'boom'; } else if (hit(M.s === 'boom' ? T0.boomEnd : T0.slumpEnd)) M.s = M.s === 'boom' && chance(S, 0.35) ? 'slump' : 'calm';
  if (M.s !== was) { M.at = S.age; if (M.s === 'slump' && holds(S)) B.push(['신문 1면의 큰 글자. "주가 급락"', '불황이 왔다고 신문이 썼다. 전철 안의 사람들이 모두 같은 화면을 보고 있었다.']); }
  const z = gauss(S), eye = edge(S, 'invest'); let a0 = 0, a1 = 0;
  for (const k of KINDS) {
    const K = IV.kinds[k], r = Math.exp((K.mean + (K[M.s] || 0) + eye * K.eye) * dt + K.sd * Math.sqrt(dt) * (K.mk * z + Math.sqrt(1 - K.mk * K.mk) * gauss(S))), a = S.assets[k];
    a0 += a.v; a.v *= r; a1 += a.v; const H = M.hist[k]; H.push(+r.toFixed(4)); if (H.length > 12) H.shift();
  }
  // 오르내림은 1년 단위로 돌아본다
  if (a0 > 0) { const Y = S.year || (S.year = { r: 1, m: 0 }); Y.r *= a1 / a0; Y.m += dt * 12; const y = Y.r;
    if (Y.m >= 12 || y < 0.78) S.year = null;
    if (a0 > 200 && y < 0.78) { S.mind -= 5; B.push(['새빨간 숫자의 증권 화면', '가진 것의 값이 크게 떨어졌다. 앱을 지웠다가 다시 깔았다.']); }
    else if (Y.m >= 12 && a0 > 200 && y > 1.3) B.push(['초록 숫자의 증권 화면', '사 둔 것이 많이 올랐다. 아무것도 하지 않은 것이 잘한 일이었다.']); }
  for (const q of S.rooms) { const K = IV.rooms[q.k]; q.value = Math.max(q.price * 0.35, q.value * Math.exp((-K.fade + (M.s === 'boom' ? IV.roomBoom : M.s === 'slump' ? IV.roomSlump : 0)) * dt + K.sd * Math.sqrt(dt) * gauss(S)));
    if (q.empty > 0) q.empty = Math.max(0, q.empty - Math.round(dt * 12)); else if (hit(K.empty * (M.s === 'slump' ? K.slump || 1.3 : 1))) { q.empty = int(S, 2, 8);
      if (S.seen.vacant === undefined || S.age - S.seen.vacant > 36) { S.seen.vacant = S.age; B.push(['빈방의 창문에 붙은 "입주자 모집"', `${q.name}의 세입자가 나갔다. 벽에 달력이 걸려 있던 자리만 하얬다.`]); } } }
}
const roomFlow = S => S.rooms.reduce((n, q) => n + q.price * ((q.empty > 0 ? 0 : IV.rooms[q.k].rent) - IV.rooms[q.k].keep), 0);
/* 화면용 */
function estate(S) {
  purse(S); const M = S.mkt, f = S.indep;
  return { can: !!f, money: S.money, total: worth(S), mood: { calm: '경기는 그저 그렇다', boom: '경기가 좋다', slump: '불황이다' }[M.s], rent: roomFlow(S) / 12, full: S.rooms.length >= IV.roomMax,
    kinds: KINDS.map(k => { const a = S.assets[k], K = IV.kinds[k], H = M.hist[k]; return { id: k, name: K.name, desc: K.desc, risk: K.risk, v: a.v, b: a.b, auto: S.auto[k] || 0, year: H.length > 11 ? H.reduce((x, y) => x * y, 1) - 1 : null, room: K.free ? Math.max(0, IV.nisa - a.b) : Infinity }; }),
    rooms: S.rooms.map((q, i) => ({ i, name: q.name, place: R.regions[q.region].name, value: q.value, price: q.price, empty: q.empty > 0, rent: q.price * IV.rooms[q.k].rent / 12 })),
    shop: Object.keys(IV.rooms).map(k => ({ id: k, name: IV.rooms[k].name, desc: IV.rooms[k].desc, price: roomPrice(S, k), rent: roomPrice(S, k) * IV.rooms[k].rent / 12, ok: f && S.rooms.length < IV.roomMax && S.money + liquid(S) >= roomPrice(S, k) })), log: S.worthLog };
}

/* ── 편지와 선물 ── 사이의 거리에 따라 온다 */
function post(S, dt) {
  const p = partnerOf(S); if (!p || S.age - (p.since || p.met || 0) < 2) return;
  const L = R.mail, who = p.wed ? 'w' : age(S) < 18 ? 't' : 'l'; if (!chance(S, 1 - Math.exp(-(p.wed ? L.wed : L.lover) * dt))) return;
  let d = L.near.findIndex(x => p.c >= x); if (d < 0) d = 3;
  S.mail = S.mail || []; const sent = S.mailSeen = S.mailSeen || {}, ok = T.mail.filter(m => m.s === who && m.d.includes(d) && (sent[m.id] === undefined || S.age - sent[m.id] >= L.again));
  const kind = chance(S, L.gift) ? 'g' : 'l', M = ok.filter(m => m.k === kind), m = (M.length || ok.length) && pick(S, M.length ? M : ok); if (!m) return;
  sent[m.id] = S.age; S.mind += L.feel[d]; p.c += L.bond[d];
  S.mail.push({ k: m.k, pid: p.id, who: p.name, at: S.age, img: m.img, t: m.t });
}

function ready(S) { // 능력치가 없던 때의 저장 파일이면 나이에 어울리는 값에서 시작한다
  purse(S);
  if (!S.gifts) { // 타고난 재능
    const W = Object.entries(R.gifts.count).map(([id, w]) => ({ id, w })), L = Object.entries(R.gifts.list).map(([id, g]) => ({ id, w: g.w || 3 }));
    S.gifts = []; for (let k = +weighted(S, W).id; k > 0; k--) { const g = weighted(S, L); S.gifts.push(g.id); L.splice(L.indexOf(g), 1); }
  }
  if (!S.giftGr) S.giftGr = {};
  for (const id of S.gifts) if (S.giftGr[id] === undefined) S.giftGr[id] = +weighted(S, R.gifts.grade.map(([, w], i) => ({ id: i, w }))).id;
  if (S.ab) return S;
  S.ab = {}; S.gr = {};
  for (const id of OWN) S.ab[id] = Math.min(45, age(S) * 1.6);
  regrade(S); S.grAt = {}; return S;
}
// 재능마다 등급별 값을 미리 셈해 둔다
const GIFT = Object.fromEntries(Object.entries(R.gifts.list).map(([id, g]) => [id, R.gifts.grade.map(([grade, , k]) => {
  const up = v => v > 1 ? 1 + (v - 1) * k : v, each = (o, f) => o && Object.fromEntries(Object.entries(o).map(([a, v]) => [a, f(v)]));
  return Object.assign({}, g, { grade, grow: each(g.grow, v => Array.isArray(v) ? [v[0], up(v[1]), up(v[2])] : up(v)), odds: each(g.odds, v => v * k) });
})]));
const giftsOf = S => (S.gifts || []).filter(id => GIFT[id]).map(id => GIFT[id][(S.giftGr && S.giftGr[id]) || 0]);
function gain(S, id) { // 재능이 붙이는 성장 배수
  let k = 1; for (const { grow } of giftsOf(S)) if (grow) { k *= grow[id] || 1; const a = grow.all; if (a) k *= Array.isArray(a) ? (age(S) < a[0] ? a[1] : a[2]) : a; } return k;
}
const giftOdds = (S, key) => giftsOf(S).reduce((k, g) => k + (g.odds ? (g.odds[key] || 0) + (g.odds.all || 0) : 0), 0);
const abil = (S, id) => AB.sub[id].from ? S[AB.sub[id].from] : S.ab[id];
const bigAbil = (S, b) => AB.big[b].subs.reduce((k, id) => k + abil(S, id), 0) / AB.big[b].subs.length;
function raise(S, id, x) { if (AB.sub[id].from) return; const v = S.ab[id]; S.ab[id] = clamp(v + (x > 0 ? x * (1 - v / 100) * gain(S, id) : x), 0, 100); }
const bump = (S, key) => { const g = AB.once[key]; if (g) for (const id in g) raise(S, id, g[id]); };
function growAbility(S, n, dt) {
  const add = (g, k) => { if (g) for (const id in g) raise(S, id, g[id] * k * dt); };
  for (const id of OWN) { const s = AB.sub[id]; S.ab[id] *= Math.pow(1 - AB.fade, dt); if (s.ageFrom && age(S) > s.ageFrom) raise(S, id, -s.age * dt); }
  for (const id in n) add(AB.acts[id], Math.sqrt(n[id]));
  if (n.hobby) add(AB.hobby[S.hobbyId], Math.sqrt(n.hobby));
  if (S.school) { add(AB.school[S.school.t], 1); if (S.club && /middle|high/.test(S.school.t)) add(AB.club[S.club], 1); }
  if (S.elite && S.school) add(AB.elite, 1); if (tutored(S)) add(AB.tutor, 1);
  if (S.job && !onLeave(S)) add(AB.job[S.job.id], S.job.part ? 0.5 : 1);
  if (kidsHome(S).some(k => ageOf(S, k) < 12)) add(AB.childcare, 1);
  if (living(S, 'mother', 'father').some(p => p.care === 'home')) add(AB.nursing, 1);
  if (holds(S)) add(AB.investing, 1); if (S.indep) add(AB.alone, 1);
}
const G = AB.grades, gradeIx = x => { let i = 0; while (i < G.length - 1 && x >= G[i + 1][1]) i++; return i; };
function regrade(S) { // 등급은 저장해 두고, 바뀐 때와 방향을 적어 상태창에 보여 준다
  S.grAt = S.grAt || {};
  const one = (k, x) => { const was = S.gr[k]; let i = gradeIx(x); if (was !== undefined && i < was && x > G[was][1] - AB.slack) i = was;
    if (was !== undefined && i !== was) S.grAt[k] = { at: S.age, up: i > was }; S.gr[k] = i; };
  for (const id in AB.sub) one(id, abil(S, id)); for (const b in AB.big) one('big_' + b, bigAbil(S, b));
}
// 보통 사람보다 얼마나 나은가 × 그 일에서의 크기
function edge(S, key, need) { const u = AB.use[key], w = need || u.w; let k = 0, t = 0; for (const id in w) { k += w[id] * abil(S, id); t += w[id]; } return (clamp((k / t - u.ref) / 50, -1, 1.2) + giftOdds(S, key)) * u.power; }
const jobEdge = (S, key, id) => edge(S, key, AB.jobNeed[id]);
/* 상태창용. 숫자는 내보내지 않는다 */
function abilities(S) {
  ready(S); const row = (k, o) => { const c = S.grAt[k]; return { id: k, name: o.name, desc: o.desc, grade: G[S.gr[k]][0], step: S.gr[k] + 1, of: G.length, moved: c && S.age - c.at < 12 ? (c.up ? 'up' : 'down') : '' }; };
  return Object.entries(AB.big).map(([b, o]) => Object.assign(row('big_' + b, o), { subs: o.subs.map(id => row(id, AB.sub[id])) }));
}

/* ── 돈 ── */
function wageAt(edu, a) {
  const w = R.wage, t = w[edu === 'uni' ? 'uni' : edu === 'sen' ? 'sen' : 'hs'], x = clamp(a, w.ages[0], w.ages[w.ages.length - 1]);
  let i = 0; while (i < w.ages.length - 2 && x > w.ages[i + 1]) i++;
  return t[i] + (t[i + 1] - t[i]) * (x - w.ages[i]) / (w.ages[i + 1] - w.ages[i]);
}
const swing = S => { if (S.swingAt === undefined || S.age - S.swingAt >= 12) { S.swingAt = S.age; S.swing = gauss(S); } return S.swing; };
function gross(S, noSwing) {
  if (!S.job) return 0;
  const j = R.jobs[S.job.id], a = age(S);
  if (S.job.id === 'freeter') return R.hourly * R.slotHours * (S.job.part ? 3 : j.slots + 1) * j.mult * 1.25;
  // 늦게 들어온 회사에서는 나이만큼 다 쳐주지 않는다
  if (j.payAt) { const L = j.payAt; let i = 0; while (i < L.length - 2 && a > L[i + 1][0]) i++; const [x0, y0] = L[i], [x1, y1] = L[i + 1]; return (y0 + (y1 - y0) * clamp((a - x0) / (x1 - x0), 0, 1)) * (0.88 + S.perf / 250) * (S.job.part ? 0.6 : 1) * (j.swing && !noSwing ? Math.max(0.3, 1 + swing(S) * j.swing) : 1); }
  const eff = Math.min(a, (S.job.start || a) + (a - (S.job.start || a)) * 1 );
  const late = clamp((S.job.start || a) - 28, 0, 25) * 0.008;
  let g = wageAt(S.edu, eff) / 10 * j.months * j.mult * R.regions[S.region].pay * (0.88 + S.perf / 250) * (1 - late);
  if (S.job.part) g *= 0.6;
  if (S.job.re) g *= 0.95; if (S.flags.exec && !S.job.part) g *= 1.9; if (S.flags.grown && S.job.id === 'founder') g *= 3.6;
  if (!noSwing && j.swing) g *= Math.max(0.15, 1 + swing(S) * j.swing); // 좋은 해와 나쁜 해는 1년씩 이어진다
  return g;
}
const net = g => g * (g < 300 ? 0.82 : g < 600 ? 0.79 : g < 900 ? 0.75 : 0.70);
function pension(S) {
  if (age(S) < R.pension.from) return 0;
  const p = partnerOf(S);
  return (R.pension.basic + S.wageSum * R.pension.rate) * 0.92 + (p && p.wed && ageOf(S, p) >= 65 ? 105 : 0);
}
function partnerGross(S) {
  const p = partnerOf(S);
  if (!p || !p.wed) return 0;
  const a = ageOf(S, p); if (a >= 65) return 0;
  const small = kidsHome(S).some(k => ageOf(S, k) < 3);
  return p.pay * (0.8 + clamp(a - 22, 0, 30) * 0.018) * (small && S.leave && S.leave.who === 'partner' ? 0.55 : 1);
}
function payment(loan, years) { const r = R.loan.rate; return loan * r / (1 - Math.pow(1 + r, -years)); }

/* 한 턴의 살림. 반환: 눈에 띄는 일들 */
function economy(S, n, dt, B) {
  const L = R.living, reg = R.regions[S.region];
  let inc = 0, out = 0;
  purse(S); if (age(S) >= 18) market(S, dt, B);
  if (n.arbeit) inc += R.hourly * R.slotHours * n.arbeit * 0.95;
  if (S.debt > 0 && S.indep && S.job) { const d = Math.min(S.debt, 20 * dt); S.debt -= d; out += d / dt; }
  if (!S.indep) { S.money += (inc * 0.8 + (age(S) >= 6 ? 1.5 : 0) + (inFamily(S) && age(S) >= 12 ? 14 : 0)) * dt; return; } // 부모 집: 번 돈의 일부만 남는다
  const g = onLeave(S) ? gross(S, true) * R.leavePay : gross(S);
  if (S.job) { S.wageSum += g * dt; S.jobYears += dt; }
  inc += onLeave(S) ? g * 0.95 : net(g);
  inc += net(partnerGross(S)) + pension(S) + roomFlow(S) + Math.max(0, S.money) * IV.deposit;
  const p = partnerOf(S), ks = kidsHome(S);
  const nest = atParents(S);
  out += (nest ? L.nest : L.single) + (p && p.wed ? L.partner : 0);
  for (const k of ks) { const y = ageOf(S, k); inc += y < 18 ? L.childAllowance : 0; out += L.child + (y >= 15 && y < 18 ? L.high : 0) + (y >= 18 ? L.univ : 0); }
  if (S.home) { out += S.home.keep; if (S.home.loan > 0) { const pay = Math.min(S.home.loan * Math.pow(1 + R.loan.rate, dt) / dt, S.home.pay); out += pay; S.home.loan = Math.max(0, S.home.loan * Math.pow(1 + R.loan.rate, dt) - pay * dt); if (S.home.loan < 5) { S.home.loan = 0; B.push(['주택 대출 완납 증명서', '주택 대출을 다 갚았다. 은행 창구 직원이 "수고하셨습니다"라고 했다.', 1]); } } }
  else if (!nest) out += reg.rent + (ks.length ? 24 : 0) + (p && p.wed ? 8 : 0);
  if (S.emptyHouse) out += 14;
  for (const q of living(S, 'mother', 'father')) if (q.care === 'facility') out += L.facility * 0.6;
  if (S.pet) out += 10;
  const cost = Object.fromEntries(acts(S).map(x => [x.id, x.cost]));
  for (const id in n) out += (cost[id] || 0) * n[id];
  // 여유가 있으면 조금 더 쓴다
  const spare = inc - out; if (spare > L.ease) out += (spare - L.ease) * L.spend;
  out += Math.max(0, S.money + liquid(S) - L.rich) * L.richSpend;
  // 모자라면 줄여 산다
  if (spare < 0 && S.money < 100) out -= Math.min(-spare, out * L.thrift);
  S.money += (inc - out) * dt; S.flow = { in: inc / 12, out: out / 12 };
  // 집값과 재산
  if (S.home) S.home.value = Math.max(S.home.base * S.home.low, S.home.value * Math.pow(1 - S.home.fade, dt));
  for (const k of KINDS) { const x = (S.auto[k] || 0) * dt * 12; if (x > 0 && S.money - x > out * IV.keep) buy(S, k, x); }
  if (S.money < 0) raiseCash(S, 30);
  if (S.money < -60 && inFamily(S) && living(S, 'mother', 'father').length && !(S.age - S.flags.bail < 36)) { S.flags.bail = S.age; S.money = 60; S.mind -= 5; kin(S, -5); B.push(['봉투를 들고 온 비서', '집에서 사람이 와서 카드값을 갚았다. 봉투 안에 돈과 함께 "연말에는 얼굴을 보이도록"이라고 적힌 종이가 있었다.', 1]); }
  if (S.money < -100 && S.rooms.length) { const nm = S.rooms[0].name; sellRoom(S, 0); B.push(['부동산 창가의 매물 종이', `생활비가 모자라 ${josa(nm, '을')} 팔았다.`]); }
  if (Math.floor(S.age / 12) !== Math.floor((S.age - dt * 12) / 12) || !S.worthLog.length) S.worthLog.push([Math.floor(S.age / 12), Math.round(worth(S))]);
  if (S.money < -350 && S.home) { const left = S.home.value * 0.85 - S.home.loan; S.money += left; S.home = null; S.mind -= 12; S.flags.lostHome = 1; B.push(['현관에 붙은 매각 공고', `빚을 감당하지 못해 집을 팔았다. 남은 것은 ${won(Math.max(0, S.money))}이었다.`, 1]); }
  if (S.money < -200) { S.money = -200; if (!S.flags.welfare) { S.flags.welfare = 1; B.push(['구청 복지과의 번호표', '통장이 바닥났다. 구청 복지과에서 번호표를 뽑고 오래 기다렸다. 담당자는 천천히 설명해 주었다.', 1]); } }
}

/* ── 갈림길 ── 게임이 멈추고 묻는 몇 안 되는 순간 */
const logistic = x => 1 / (1 + Math.exp(-x));
const examP = (S, need) => logistic((S.study + edge(S, 'exam') - need) / R.exam.spread);
const FORKS = {
  juken: S => ({ img: '남색 정장을 입은 여섯 살과 부모', title: '소학교', text: S.origin ? `${S.sur} 집안은 대대로 같은 소학교에 다녔다. 시험을 보는 것은 아이지만 불리는 것은 성이다.` : '유치원 엄마들 사이에서 이름난 사립 소학교 이야기가 나왔다. 집안 사정으로 못 보낼 것은 없다고 부모님이 말했다.',
    options: [{ id: 'elite', label: '명문 사립 소학교 시험', desc: S.origin ? '대학까지 이어진 학교. 모두가 붙을 거라고 생각한다.' : '대학까지 이어진 학교. 열 명에 한 명쯤 붙는다. 붙으면 이름난 집 아이들과 자란다.' }, { id: 'public', label: '동네 소학교', desc: S.origin ? '골목 아이들과 걸어서 다닌다. 집에서는 좋아하지 않는다.' : '골목 아이들과 걸어서 다닌다.' }] }),
  tell: S => ({ img: '불 꺼진 방의 문. 문 아래로 들어오는 복도 불빛', title: '방문 앞', text: fill(S, '아침에 교복 단추를 끝까지 채우지 못했다. 배가 아프다고 했지만 배가 아픈 것은 아니었다. 문밖에 {ma|이} 서 있다.') || '아침에 교복 단추를 끝까지 채우지 못했다. 배가 아프다고 했지만 배가 아픈 것은 아니었다. 문밖에 누가 서 있다.',
    options: [{ id: 'tell', label: '힘들다고 말한다', desc: '집안의 수업이 없어진다. 기대도 조금 접힌다.' }, { id: 'hold', label: '괜찮다고 말한다', desc: '단추를 마저 채운다. 아무것도 달라지지 않는다.' }] }),
  match: S => { const m = S.match, p = partnerOf(S); return { img: '두꺼운 종이에 끼운 맞선 사진', title: '혼담', text: `부모님이 사진 한 장을 내밀었다. ${m.name}, ${m.old}살. ${m.from}. "만나 보기만 해라"라고 했지만 식장 이야기가 이미 나와 있었다.`,
    options: [{ id: 'meet', label: `${josa(m.name, '과')} 결혼한다`, desc: '집안과 집안의 약속이다. 서로를 거의 모르는 채로 시작한다.' + (p ? ` ${josa(p.name, '과는')} 헤어진다.` : '') }, ...(p ? [{ id: 'bring', label: `${josa(p.name, '을')} 집에 데려간다`, desc: '이 사람이라고 말한다. 부모님이 받아들일지는 모른다.' }] : []), { id: 'no', label: '사진을 돌려준다', desc: S.flags.refused ? '지난번보다 방 안이 더 조용하다.' : '집안의 뜻을 거스른다.' }] }; },
  run: S => ({ img: '이름이 빈 선거 포스터 시안', title: '출마', text: S.job && S.job.id === 'staff' ? '지역 책임자가 이름이 빈 포스터 시안을 내밀었다. "고등학교 때 학생회장이었다며?" 물려받은 지역구도 후원회도 없다. 전단지를 접던 손만 있다.' : '후원회 어른들이 모였다. "이제 때가 되지 않았나." 지역구와 이름과 자금은 이미 있다. 없는 것은 대답뿐이었다.',
    options: [{ id: 'yes', label: '선거에 나간다', desc: `모은 돈에서 ${O.run.cost}만 엔쯤 든다. 떨어질 수도 있다.` }, { id: 'no', label: '아직 아니라고 한다', desc: '비서로 남는다. 몇 해 뒤에 다시 물을 것이다.' }] }),
  hobby: S => ({ img: '생일 선물 가게의 진열장', title: '무엇이 좋아?', text: '입학 선물로 하나만 고를 수 있다고 했다.',
    options: Object.entries(T.hobbies).map(([id, h]) => ({ id, label: h[0], desc: h[1] })) }),
  club: S => ({ img: '신입 부원 모집 포스터가 붙은 복도', title: '부 활동', text: '중학교 복도에 신입 부원을 찾는 목소리가 가득하다. 들어가면 고등학교까지 매달 두 칸을 쓴다.',
    options: Object.entries(T.clubs).map(([id, h]) => ({ id, label: h[0], desc: h[1] })) }),
  high: S => ({ img: '고등학교 원서와 증명사진', title: '어느 고등학교에 갈까', text: '중학교를 떠나는 봄. 담임이 원서를 내밀었다.',
    options: [
      ...(S.elite ? [{ id: 'inner', label: '그대로 올라간다', desc: '계열 고등학교. 성적이 모자라면 나가야 한다.' }] : []),
      { id: 'shingaku', label: '진학교', desc: '거의 모두가 대학에 가는 학교. 시험이 어렵다.' },
      { id: 'normal', label: '집 근처 보통 고등학교', desc: '자전거로 십오 분.' },
      { id: 'technical', label: '공업·상업 고등학교', desc: '졸업하면 바로 일할 수 있는 기술을 배운다.' }] }),
  path: S => ({ img: '진로 희망 조사서. 빈칸 세 개', title: S.flags.failed ? '다시, 봄' : '고등학교를 나서며', text: S.flags.failed ? '합격자 명단에 번호가 없었다. 이제 어떻게 할까.' : '진로 희망 조사서의 빈칸 앞에서 펜이 멈췄다.',
    options: [
      ...(S.elite ? [{ id: 'inner', label: '계열 대학에 올라간다', desc: '시험 대신 고등학교 성적으로 정한다. 사립대학 학비가 든다.', off: S.flags.tried_inner }] : []),
      { id: 'national', label: '국립대학 시험', desc: '학비가 싸고 시험은 어렵다.', off: S.flags.tried_national },
      { id: 'private', label: '사립대학 시험', desc: ['학비는 학자금 대출로 낸다.', '학비 절반은 대출로 낸다.', '학비는 부모님이 내 준다.'][S.tier], off: S.flags.tried_private },
      { id: 'nurse', label: '간호 전문학교', desc: '3년. 실습이 많고, 졸업하면 자격이 생긴다.' },
      { id: 'senmon', label: '전문학교', desc: '2년. 조리, 디자인, 정비를 배운다.' },
      { id: 'work', label: '바로 일하기', desc: '열여덟에 월급을 받는다.' },
      ...(S.flags.failed && !S.flags.ronin ? [{ id: 'ronin', label: '1년 더 공부하기', desc: '재수생이 된다. 친구들은 먼저 간다.' }] : [])] }),
  leaveTown: S => ({ img: '신칸센 승강장. 커다란 가방 하나', title: '어디에서 살까', text: `지금까지 ${R.regions[S.region].name}에서 살았다. 떠난다면 지금이다.`,
    options: [{ id: 'stay', label: `${R.regions[S.region].name}에 남는다`, desc: '아는 길, 아는 얼굴.' },
      ...(S.region !== 'tokyo' ? [{ id: 'tokyo', label: '도쿄로 간다', desc: '월급도 집세도 높다. 본가는 멀어진다.' }] : [{ id: 'osaka', label: '오사카로 간다', desc: '말투부터 다른 도시.' }]),
      ...(S.region !== 'fukuoka' ? [{ id: 'fukuoka', label: '후쿠오카로 간다', desc: '바다와 공항이 가까운 도시.' }] : [])] }),
  job: S => {
    const a = age(S), first = !S.flags.hadJob;
    return { img: first ? '검은 정장과 이력서 사진' : '구인 게시판과 번호표', title: first ? '무슨 일을 할까' : '새 일자리', text: S.flags.rejected ? '"귀하의 앞날을 기원합니다." 불합격 메일은 늘 그렇게 끝났다. 다른 곳을 찾는다.' : first ? '모두 같은 봄에 일을 시작한다.' : '이력서의 빈칸을 다시 채운다.',
      options: Object.entries(R.jobs).filter(([id, j]) => !j.vote && (!j.key || SC.unlocked(S, id)) && (!j.origin || (j.origin === S.origin && inFamily(S) && a <= j.until)) && (!j.edu || j.edu.includes(S.edu)) && (!j.lic || S.license === j.lic) && !(S.job && S.job.id === id)).map(([id, j]) => ({
        id, label: j.name, desc: j.desc + (id === 'big' && S.elite ? ' 학교 선배가 인사부에 있다.' : '') + ` (${j.slots}칸)`, off: (S.flags.rej || []).includes(id) || (j.capital && S.money + liquid(S) < j.capital) || (id === 'public' && a > 40) || (id === 'big' && a > 45) || (a > 62 && !j.own && id !== 'freeter' && id !== 'care') }))
        .concat([{ id: 'none', label: S.job ? '지금 자리에 남는다' : '당분간 쉰다', desc: S.job ? '아무 일도 없던 것처럼 출근한다.' : '일하지 않는다. 모아 둔 돈으로 산다.' }]) };
  },
  asked: S => { const q = asker(S), o = crushes(S).filter(x => x !== q).map(x => x.name).join(', '); return { img: age(S) < 18 ? '신발장에 들어 있던 편지 한 통' : '막차가 떠난 승강장의 두 사람', title: '고백', text: `${josa(q.name, '이')} 좋아한다고 말했다. ${o ? `휴대폰에는 아직 답하지 않은 다른 메시지가 있었다. ${o}.` : age(S) < 18 ? '편지는 두 장이었고, 두 번째 장에는 이름만 있었다.' : '막차는 이미 떠난 뒤였다.'}`,
    options: [{ id: 'yes', label: '나도 좋아한다고 말한다', desc: `${josa(q.name, '과')} 사귄다. 다른 썸은 끝난다.` }, { id: 'later', label: '조금 더 생각하겠다고 한다', desc: '지금 사이로 남는다. 조금 멀어진다.' }, { id: 'no', label: '미안하다고 한다', desc: `${josa(q.name, '과의')} 썸은 끝난다.` }] }; },
  wedding: S => ({ img: '호적 신고서와 도장 두 개', title: '결혼', text: fill(S, '{p|이} 고개를 끄덕였다. 식은 어떻게 할까.'),
    options: [{ id: 'party', label: '식을 올린다', desc: `${R.wedding}만 엔쯤 들고, 축의금으로 일부가 돌아온다.` }, { id: 'paper', label: '혼인 신고만 한다', desc: '구청에 들렀다가 둘이서 밥을 먹는다.' }] }),
  leave: S => ({ img: '육아휴직 신청서', title: '누가 아이 곁에 있을까', text: '아이가 두 살이 될 때까지의 일이다.',
    options: [
      ...(S.job && !R.jobs[S.job.id].own ? [{ id: 'me', label: '내가 육아휴직을 낸다', desc: '1년 동안 일이 멈춘다. 급여는 줄어든 만큼만 나온다.' }] : []),
      ...(partnerOf(S) ? [{ id: 'partner', label: fill(S, '{p|이} 육아휴직을 낸다'), desc: '집에 돌아오면 두 사람이 자고 있다.' }] : []),
      { id: 'nursery', label: '어린이집에 맡긴다', desc: '아침 일곱 시 반에 맡기고 저녁 여섯 시까지 뛰어간다.' }] }),
  house: S => {
    const inc = gross(S, true) + partnerGross(S), yrs = Math.min(R.loan.years, R.loan.until - Math.floor(age(S))), reg = R.regions[S.region];
    return { img: '부동산 창문에 붙은 평면도들', title: '집', text: '평면도 위에 가구를 놓아 보았다.',
      options: Object.entries(R.homes).map(([id, h]) => {
        const price = Math.round(h.price * reg.price), down = clamp(S.money + liquid(S) - 60, 0, price), min = Math.min(down, price * R.loan.downMax);
        const loanNow = price - Math.max(min, 0), pay = yrs > 4 ? payment(loanNow, yrs) : Infinity;
        const cash = down >= price, ok = cash || pay <= inc * R.loan.maxRatio;
        return { id, label: `${h.name} · ${won(price)}`, desc: h.desc + (cash ? ' 모은 돈으로 살 수 있다.' : ok ? ` 매달 ${(pay / 12).toFixed(1)}만 엔씩 ${yrs}년.` : ' 은행이 고개를 저었다.'), off: !ok };
      }).concat([{ id: 'no', label: '사지 않는다', desc: '평면도를 접어 가방에 넣는다.' }]) };
  },
  care: S => { const p = S.people.find(x => x.id === S.flags.carePerson); const sib = living(S, 'sib')[0];
    return { img: '난간이 새로 달린 복도', title: label(S, p) + '의 간병', text: `${josa(label(S, p), '이')} 이제 혼자 지내기 어렵다고, 지역 상담 창구에서 전화가 왔다.`,
      options: [{ id: 'home', label: '내가 돌본다', desc: `매달 ${R.fixed.care}칸을 쓴다. 언제 끝날지는 모른다.` },
        { id: 'facility', label: '요양 시설에 모신다', desc: `한 해 ${Math.round(R.living.facility * 0.6)}만 엔을 보탠다.` },
        ...(sib ? [{ id: 'sib', label: `${josa(sib.name, '에게')} 부탁한다`, desc: '전화를 걸기까지 사흘이 걸렸다.' }] : [])] }; },
  inherit: S => ({ img: '아무도 없는 본가의 현관', title: '빈집', text: '본가가 비었다. 냉장고 전기 코드를 뽑고, 문패 앞에 서 있었다.',
    options: [{ id: 'sell', label: '판다', desc: '기둥의 키 재던 자국까지 함께 넘긴다.' }, { id: 'keep', label: '그대로 둔다', desc: '해마다 세금과 풀 뽑기가 남는다.' }, ...(S.job && S.region !== S.homeRegion ? [] : [{ id: 'live', label: '들어가 산다', desc: '다시 그 천장 아래에서 잔다.' }])] }),
  sixty: S => ({ img: '꽃다발과 송별회 현수막', title: '예순', text: '정년이 되었다. 회사는 원하면 예순다섯까지 있어도 된다고 했다. 급여는 줄어든다.',
    options: [{ id: 'stay', label: '더 다닌다', desc: '어제까지 부하였던 사람이 상사가 된다.' }, { id: 'quit', label: '그만둔다', desc: '내일 아침 일곱 시에 일어날 이유가 없다.' }] }),
  sixtyfive: S => ({ img: '비워진 책상과 상자 하나', title: '예순다섯', text: S.job && S.job.id === 'diet' ? '당의 젊은 사람이 물었다. "다음에도 나오실 겁니까?"' : S.job && S.job.id === 'heir' ? '회장실로 옮기는 것이 어떠냐고 했다. 창문은 더 크고 전화는 더 적은 방이다.' : S.job && R.jobs[S.job.id].own ? '손님이 물었다. "언제까지 하실 거예요?"' : '출입증을 반납하는 날이다.',
    options: [{ id: 'part', label: '조금 줄여서 계속 일한다', desc: '매달 묶이는 칸이 줄어든다.' }, { id: 'quit', label: '일을 마친다', desc: '긴 휴일이 시작된다.' }] }),
  where: S => ({ img: '일본 지도와 이삿짐 상자', title: '어디로 갈까', text: '이 나라의 어디든 갈 수 있다고 생각하니 오히려 막막했다.',
    options: Object.entries(R.regions).filter(([id]) => id !== S.region).map(([id, r]) => ({ id, label: r.name + (id === S.homeRegion ? ' (고향)' : ''), desc: r.place })).concat([{ id: 'no', label: '그대로 산다', desc: '상자를 다시 접는다.' }]) })
};

// 앞선 선택으로 뜻이 없어진 갈림길은 지운다
const asker = S => crushes(S).find(q => q.id === S.askedBy);
const STILL = { tell: S => pupil(S), match: S => S.match && !(partnerOf(S) && partnerOf(S).wed), run: S => S.job && (S.job.id === 'aide' || S.job.id === 'staff'), asked: S => asker(S) && !partnerOf(S), wedding: S => partnerOf(S) && !partnerOf(S).wed, leave: S => kidsHome(S).length, sixty: S => S.job, sixtyfive: S => S.job, house: S => !S.home,
  care: S => { const p = S.people.find(x => x.id === S.flags.carePerson); return p && p.alive; } };
function fork(S) { ready(S); S.queue = S.queue.filter(q => !STILL[q] || STILL[q](S)); return S.queue.length ? Object.assign({ id: S.queue[0] }, FORKS[S.queue[0]](S)) : null; }
const ask = (S, id, front) => { if (!S.queue.includes(id)) front ? S.queue.unshift(id) : S.queue.push(id); };

function log(S, img, t, at) { S.chron.push({ a: at === undefined ? S.age : at, img, t }); S.chron.sort((x, y) => x.a - y.a); }
/* 고른 결과. {img, text} */
function choose(S, opt) {
  ready(S);
  const id = S.queue.shift(), r = RESOLVE[id](S, opt) || {};
  if (!r.failed) { bump(S, id + '.' + opt); regrade(S); }
  crew(S);
  if (r.big !== false && r.text) log(S, r.img, r.text);
  return r;
}
function startJob(S, id) {
  const j = R.jobs[id];
  if (S.job) S.perf = clamp(S.perf * 0.6, 10, 100);
  S.job = { id, start: age(S) }; S.indep = true; S.flags.rej = []; S.flags.rejected = 0;
  if (j.capital) { raiseCash(S, j.capital); S.money -= j.capital; }
  const again = S.flags.hadJob; S.flags.hadJob = 1;
  const im = { big: '고층 빌딩 로비와 입사식', small: '작은 건물 2층의 사무실', public: '시청 창구와 번호표 기계', nurse: '하얀 신발과 야간 병동 복도', tech: '안전모와 기계 소리', craft: '산더미 같은 설거지', care: '요양원 식당의 긴 테이블', creator: '마감 날짜에 동그라미 친 달력', shop: '셔터를 처음 올리는 아침', heir: '성과 이름이 같은 빌딩의 로비', aide: '아버지의 포스터가 붙은 사무실', diet: '국회의사당 정면 계단', freeter: '이름표가 두 개 든 가방' }[id];
  const sc = SC.st(S); if (sc.path[sc.path.length - 1] !== j.name) sc.path.push(j.name); if (j.capital && id === 'founder') S.flags.grown = 0;
  if (j.first) return { img: j.img, text: j.first };
  if (id === 'heir' || id === 'aide' || id === 'diet') return { img: im, text: { heir: '그룹 회사에 들어갔다. 신입 사원 배지를 달았지만 부장이 먼저 고개를 숙였다.', aide: '의원 비서가 되었다. 첫 일은 {x} 이름으로 온 연하장 사천 장을 정리하는 것이었다.'.replace('{x} ', living(S, 'father').length ? '아버지 ' : '집안 '), diet: '당선되었다. 배지는 생각보다 가벼웠다.' }[id] };
  return { img: im, text: again ? many(S, 'rejob', { x: j.name }) : `${josa(j.name, '이')} 되었다. 첫날, 명함을 두 손으로 받는 연습을 했다.`.replace(/되었다\. 첫날, 명함.*/, id === 'freeter' ? '되었다. 다음 달 일정표를 채우는 것부터 시작했다.' : id === 'nurse' || id === 'craft' || id === 'care' || id === 'tech' ? '되었다. 첫날, 새 신발에 뒤꿈치가 까졌다.' : id === 'shop' || id === 'creator' ? '되었다. 누구도 출근하라고 하지 않았다.' : '되었다. 첫날, 명함을 두 손으로 건네는 연습을 했다.') };
}
function toWork(S) { S.school = null; S.ronin = false; S.indep = true; S.flags.rej = []; S.flags.rejected = 0; ask(S, 'leaveTown'); ask(S, 'job'); }

const RESOLVE = {
  juken: (S, o) => {
    if (o === 'public') { if (S.origin) kin(S, -7, -2); return { img: '동네 소학교의 낮은 철봉', text: '동네 소학교에 가기로 했다. ' + (S.origin ? '친척들은 "사정이 있나 보다"라고 말했다.' : '유치원 친구 셋이 같은 학교였다.') }; }
    if (!chance(S, clamp(O.juken[S.origin || 'plain'] + (S.talent - 0.5) * 0.5 + (S.study - 12) * 0.008, 0.05, 0.98))) { S.mind -= 5; if (S.origin) kin(S, -8, -3); return { failed: true, img: '번호가 없는 게시판과 남색 정장', text: '번호가 없었다. ' + (S.origin ? '집안에서 처음 있는 일이라고 했다. {x|은} 돌아오는 차 안에서 아무 말도 하지 않았다.'.replace('{x|은}', living(S, 'father').length ? '아빠는' : '어른들은') : '{n}은 게시판보다 아빠의 표정을 먼저 보았다.'.replace('{n}은', josa(S.name, '은'))) }; }
    S.elite = 1; return { img: '교문 앞의 벚나무와 작은 모자', text: '명문 사립 소학교에 붙었다. ' + (S.origin ? '모두 당연하다는 얼굴로 축하했다.' : '엄마가 전화를 끊고 부엌에서 한참 나오지 않았다. 입학금을 계산하고 있었다.') };
  },
  tell: (S, o) => {
    if (o === 'tell') { S.flags.eased = 1; S.flags.short = 0; S.mind += 13; kin(S, -6, 8); return { img: '식탁에 놓인 우유 한 잔', text: '힘들다고 말했다. 말하고 나니 짧았다. 가정 교사가 그만두었고 일요일이 돌아왔다. 한동안 저녁 식탁은 조용했지만 아무도 성적을 묻지 않았다.' }; }
    S.mind -= 5; kin(S, 1, -2); return { img: '끝까지 채운 교복 단추', text: '괜찮다고 말했다. 단추를 끝까지 채우고 나갔다. 역에서 전철을 두 대 그냥 보냈다.' };
  },
  match: (S, o) => {
    const m = S.match, p = partnerOf(S), f = S.flags; S.match = null;
    if (o === 'meet') {
      const hurt = p ? ` ${josa(p.name, '에게는')} 전화로 말했다. 끊고 나서 한참 화면을 보고 있었다.` : ''; if (p) { p.role = 'ex'; S.mind -= 13; }
      for (const q of crushes(S)) { q.alive = false; q.lost = true; }
      const q = add(S, { role: 'partner', name: m.name, g: m.g, b: S.age - m.old * 12 - int(S, 0, 11), c: 33, met: S.age, since: S.age, wed: true, wedAt: S.age, arranged: 1, pay: m.pay }); S.money += O.gift; kin(S, 9, 5); f.blessed = 1; S.friendPt += 0.5;
      return { img: '하객 육백 명의 피로연장', text: `${josa(q.name, '과')} 결혼했다. 하객 육백 명 가운데 아는 얼굴은 서른쯤이었다. 신랑 신부가 서로에게 한 말은 "잘 부탁합니다"였다.` + hurt };
    }
    if (o === 'bring') {
      if (chance(S, logistic((p.c - 58) / 9 + (S.study - 45) / 30 + (kinC(S) - 45) / 25))) { f.blessed = 1; kin(S, -2, 3); p.c = Math.min(100, p.c + 12); S.mind += 7; return { img: '응접실에 놓인 찻잔 네 개', text: `${josa(p.name, '을')} 집에 데려갔다. 두 시간 뒤 어른 하나가 "고집은 우리 집안이네"라고 말했다. 돌아오는 길에 둘 다 다리가 풀렸다.` }; }
      f.refused = (f.refused || 0) + 1; kin(S, -9, -3); p.c = Math.max(0, p.c - 6); S.mind -= 6; const tail = f.refused >= O.cut ? castOut(S) : '';
      return { img: '손대지 않은 찻잔', text: `${josa(p.name, '을')} 집에 데려갔다. 찻잔이 식을 때까지 집안과 직업 이야기만 나왔다. "좋은 사람인 건 알겠다"는 말은 거절이라는 뜻이었다.` + tail };
    }
    f.refused = (f.refused || 0) + 1; kin(S, -8, -3); S.mind -= 2; const tail = f.refused >= O.cut ? castOut(S) : '';
    return { img: '돌려보낸 맞선 사진', text: ['사진을 돌려주었다. "네가 정할 일이 아니다"라는 말이 등 뒤에서 들렸다.', '사진을 또 돌려주었다. 이번에는 아무도 붙잡지 않았다.', '사진을 펴 보지도 않고 돌려주었다.'][Math.min(2, f.refused - 1)] + tail };
  },
  run: (S, o) => {
    if (o === 'no') { kin(S, -3); return { img: '접어 둔 포스터 시안', text: '아직 아니라고 했다. 어른들은 웃었지만 다음 술은 따르지 않았다.', big: false }; }
    raiseCash(S, O.run.cost); S.money -= O.run.cost;
    if (chance(S, voteP(S))) { S.termAt = S.age; S.mind += 6; kin(S, 8, 4); const r = startJob(S, 'diet'); return { img: '만세를 부르는 선거 사무소', text: '이름을 만 번쯤 말했다. ' + r.text + ' 만세를 부르는 사람들 가운데 {x} 처음으로 우는 것을 보았다.'.replace('{x}', S.origin === 'politic' && living(S, 'father').length ? '아버지가' : '책임자가') }; }
    S.mind -= 12; kin(S, -5); return { failed: true, img: '한쪽 눈만 그린 다루마', text: '떨어졌다. 천이백 표 차이였다. "면목 없습니다"라고 말하며 고개를 숙였는데, 언제 들어야 할지 몰랐다.' };
  },
  hobby: (S, o) => { S.hobbyId = o; return { img: T.hobbies[o][1], text: `그날부터 ${josa(T.hobbies[o][0], '이')} 좋았다. 이유는 끝내 설명하지 못했다.` }; },
  club: (S, o) => { S.club = o; return { img: T.clubs[o][1], text: o === 'none' ? '아무 부에도 들지 않았다. 오후 세 시 반의 거리는 넓었다.' : `${T.clubs[o][0]}에 들어갔다. 첫 한 달은 인사하는 법만 배웠다.` }; },
  high: (S, o) => {
    if (o === 'inner') {
      if (chance(S, examP(S, O.inner[0]))) { S.school = { t: 'high', id: 'inner' }; return { img: '똑같은 교문, 새 교표', text: '계열 고등학교로 올라갔다. 교실의 얼굴은 절반이 여섯 살 때부터 본 얼굴이었다.' }; }
      S.elite = 0; S.mind -= 14; if (highborn(S)) kin(S, -8, -3); S.school = { t: 'high', id: 'fallback' };
      return { failed: true, img: '담임의 책상 위에 놓인 봉투', text: '성적이 모자라 올라가지 못했다. 담임은 "다른 환경이 더 맞을 수도 있다"고 말했다. 아홉 해를 다닌 학교의 교문을 뒤로 걸어 나왔다.' };
    }
    if (S.elite) S.elite = 0.5; // 나온 뒤에도 동창은 동창이다
    if (!chance(S, examP(S, R.exam[o]))) {
      S.mind -= 10; S.school = { t: 'high', id: 'fallback' };
      return { failed: true, img: '번호가 없는 합격자 명단', text: '합격자 명단에 번호가 없었다. 미끄럼 방지로 넣어 둔 사립 고등학교에 다니게 되었다. 교복이 생각보다 어울렸다.' };
    }
    S.school = { t: 'high', id: o };
    return { img: '합격자 명단 앞의 사람들', text: { shingaku: '진학교에 붙었다. 첫 시험에서 처음 보는 등수를 받았다.', normal: '집 근처 고등학교에 붙었다. 자전거 안장을 조금 높였다.', technical: '공업·상업 고등학교에 붙었다. 작업복에 이름을 박았다.' }[o] };
  },
  path: (S, o) => {
    if (o === 'work') { S.edu = 'hs'; toWork(S); return { img: '졸업장과 통장 하나', text: '교실에서 먼저 나왔다. 열여덟의 봄에 일을 시작하기로 했다.' }; }
    if (o === 'ronin') { S.ronin = true; S.school = null; S.flags.ronin = 1; S.flags.roninUntil = S.age + 12; S.flags.failed = 0; S.flags.tried_national = S.flags.tried_private = 0; S.mind -= 6; return { img: '재수 학원 등록증', text: '1년을 더 공부하기로 했다. 달력을 한 장도 넘기지 않은 것 같은 봄이었다.' }; }
    if (S.origin && highborn(S) && !['national', 'private', 'inner'].includes(o)) kin(S, -10, -2);
    const need = { inner: O.inner[1], national: R.exam.national, private: R.exam.private, nurse: R.exam.senmon, senmon: 0 }[o];
    if (need && !chance(S, examP(S, need))) {
      S.flags['tried_' + o] = 1; S.flags.failed = 1; S.mind -= 9; ask(S, 'path', true);
      return { failed: true, img: '새로 고침을 거듭하는 합격 조회 화면', text: { inner: '계열 대학의 추천이 나오지 않았다.', national: '국립대학에 떨어졌다.', private: '사립대학에 떨어졌다.', nurse: '간호 전문학교에 떨어졌다.' }[o] + ' 화면을 몇 번이나 새로 고쳤다.' };
    }
    S.ronin = false; S.flags.failed = 0;
    const uni = o === 'national' || o === 'private' || o === 'inner', years = uni ? 4 : o === 'nurse' ? 3 : 2, t = R.tuition[o === 'inner' ? 'private' : uni ? o : 'senmon'];
    S.school = { t: uni ? 'univ' : 'senmon', id: o, until: S.age + years * 12 };
    S.debt += (t.enter + t.year * years) * [1, 0.5, 0][S.tier];
    if (uni) ask(S, 'leaveTown');
    return { img: uni ? '벚꽃 아래 입학식 간판' : '실습복과 새 도구 가방', text: { inner: '계열 대학으로 올라갔다. 입학식에서 옆자리 사람이 "너는 어디서부터?"라고 물었다. 소학교라고 답하자 잠깐 조용해졌다.', national: '국립대학에 붙었다. 어머니가 동네 사람 세 명에게 전화를 걸었다.', private: '사립대학에 붙었다. 캠퍼스가 넓어서 첫 주에 두 번 길을 잃었다.', nurse: '간호 전문학교에 들어갔다. 첫 실습에서 손이 떨렸다.', senmon: '전문학교에 들어갔다. 손으로 하는 일을 배우기 시작했다.' }[o] };
  },
  leaveTown: (S, o) => { if (o === 'stay') return { img: '늘 타던 버스 정류장', text: `${R.regions[S.region].name}에 남기로 했다. 승강장에서 친구들을 배웅했다.` };
    S.region = o; for (const p of living(S, 'friend', 'crush')) p.c *= 0.75; S.friendPt += 0.4;
    return { img: '신칸센 창밖으로 멀어지는 사람들', text: `${R.regions[o].name}(으)로 떠났다. 창밖의 부모님은 문이 닫힌 뒤에도 손을 흔들었다.`.replace(/\(으\)로/, /[가-힣]$/.test(R.regions[o].name) && (R.regions[o].name.charCodeAt(R.regions[o].name.length - 1) - 0xAC00) % 28 ? '으로' : '로') }; },
  job: (S, o) => {
    if (o === 'none') { S.flags.rej = []; S.flags.rejected = 0; if (!S.job) S.indep = true; return S.job ? { img: '늘 앉던 자리', text: '아무 일도 없던 것처럼 출근했다.', big: false } : { img: '평일 오후의 공원', text: '당분간 일하지 않기로 했다. 평일 오후의 공원에는 의외로 사람이 많았다.' }; }
    const j = R.jobs[o], a = age(S);
    const tr = SC.trial(S, o), score = tr !== null ? tr : j.hobby ? Math.min(100, S.hobbyPt * 2.2 + S.skill * 0.3 + KN.hire(S, o)) : S.study * 0.55 + S.skill * 0.3 + Math.min(20, S.friendPt * 3) + KN.hire(S, o) + S.perf * (S.flags.hadJob ? 0.25 : 0) + (S.elite && o === 'big' ? O.alum : 0) + SC.bonus(S, o);
    if (j.need && !chance(S, clamp(logistic((score + jobEdge(S, 'hire', o) - j.need) / 8), 0.03, 0.97))) {
      (S.flags.rej = S.flags.rej || []).push(o); S.flags.rejected = 1; S.mind -= 4; ask(S, 'job', true);
      return { failed: true, img: j.miss ? j.miss[0] : '불합격 통지 메일', text: j.miss ? j.miss[1] : `${j.name}에 떨어졌다. 메일은 정중했다.`, big: false };
    }
    const stray = !S.flags.hadJob && inFamily(S) && j.origin !== S.origin, r = startJob(S, o); if (j.origin) kin(S, 5, 2);
    if (stray) { kin(S, -9, -1); r.text += S.origin === 'zaibatsu' ? ' 집에서는 "몇 년만이다"라고 했다.' : ' 후원회에서는 "젊을 때 고생은 표가 된다"고 했다.'; } return r;
  },
  asked: (S, o) => {
    const q = asker(S), B = [];
    if (o === 'yes') { pair(S, q, B); return { img: B[0][0], text: `${q.name}에게 나도 좋아한다고 말했다. 그날부터 사귀기 시작했다.` + (B[1] ? ' ' + B[1][1] : '') }; }
    if (o === 'later') { q.c -= R.some.wait; return { img: '읽음 표시가 붙은 메시지', text: `조금만 시간을 달라고 했다. ${josa(q.name, '은')} 괜찮다고 했다. 괜찮은 얼굴은 아니었다.` }; }
    const stay = chance(S, R.some.toFriend); if (stay) { q.role = 'friend'; q.ref = null; } else { q.alive = false; q.lost = true; }
    return { img: '고개를 숙인 두 사람', text: stay ? `미안하다고 했다. ${josa(q.name, '과는')} 친구로 지내기로 했다.` : `미안하다고 했다. ${josa(q.name, '은')} 웃으면서 알겠다고 했고, 그 뒤로 연락하지 않았다.` };
  },
  wedding: (S, o) => {
    const p = partnerOf(S); if (!p) return {};
    p.wed = true; p.wedAt = S.age; p.c = Math.min(100, p.c + 8); S.mind += 6;
    if (o === 'party') { const back = Math.min(200, 60 + living(S, 'friend').length * 18); S.money -= R.wedding - back; for (const q of living(S, 'mother', 'father', 'friend')) q.c = Math.min(100, q.c + 6); return { img: '피로연장. 고개 숙인 두 사람과 우는 아버지', text: fill(S, '{p|과} 결혼식을 올렸다. 부모님께 드리는 편지를 읽다가 둘째 줄에서 멈췄다.') }; }
    return { img: '구청 야간 창구와 두 사람', text: fill(S, '{p|과} 혼인 신고를 했다. 구청 옆 가게에서 튀김 덮밥을 먹었다. 그게 전부였고 충분했다.') };
  },
  leave: (S, o) => {
    if (o === 'nursery') { S.leave = null; return { img: '어린이집 현관의 작은 신발장', text: '어린이집에 맡겼다. 첫날, 울음소리를 등지고 역까지 뛰었다.' }; }
    S.leave = { who: o, until: S.age + (o === 'me' ? 12 : 24) };
    if (o === 'me') { S.perf = Math.max(5, S.perf - 6); for (const k of kidsHome(S)) if (ageOf(S, k) < 1) k.c += 14; return { img: '한낮의 거실. 어른 하나와 아기 하나', text: '육아휴직을 냈다. 낮 열한 시의 동네를 처음 알았다.' }; }
    return { img: '늦은 밤 현관의 구두', text: fill(S, '{p|이} 육아휴직을 냈다. 집에 오면 두 사람의 하루를 이야기로 들었다.') };
  },
  house: (S, o) => {
    if (o === 'no') return { img: '접힌 평면도', text: '집은 사지 않기로 했다.', big: false };
    const h = R.homes[o], price = Math.round(h.price * R.regions[S.region].price), yrs = Math.min(R.loan.years, R.loan.until - Math.floor(age(S)));
    let have = Math.max(0, S.money + liquid(S) - 60), down = have >= price ? price : Math.min(have, price * R.loan.downMax);
    raiseCash(S, down + 60); S.money -= down;
    const loan = price - down;
    S.home = { id: o, name: h.name, base: price, value: price * 0.93, low: h.low, fade: h.fade, loan, pay: loan > 0 ? payment(loan, yrs) : 0, commute: h.commute, keep: h.keep, at: S.age, region: S.region };
    S.mind += 4;
    return { img: `${h.name}. 문 앞에 놓인 열쇠`, text: loan > 0 ? `${josa(h.name, '을')} 샀다. 도장을 스무 번쯤 찍었다. 대출은 ${yrs}년.` : `${josa(h.name, '을')} 샀다. 대출 없이.` };
  },
  care: (S, o) => { const p = S.people.find(x => x.id === S.flags.carePerson), w = label(S, p); p.care = o;
    if (o === 'home') { p.c = Math.min(100, p.c + 12); return { img: '현관에 놓인 휠체어', text: `${josa(w, '을')} 직접 돌보기로 했다. 예전에 받던 것을 거꾸로 하게 되었다.` }; }
    if (o === 'facility') { p.c -= 6; S.mind -= 5; return { img: '요양원 복도의 손잡이', text: `${josa(w, '을')} 요양 시설에 모셨다. 돌아오는 길에 차를 한 번 세웠다.` }; }
    const s = living(S, 'sib')[0]; if (s) s.c -= 15; return { img: '길어진 통화 시간', text: `${josa(w, '을')} ${s ? josa(s.name, '이') : '형제가'} 돌보기로 했다. "알았어"라는 대답이 짧았다.` }; },
  inherit: (S, o) => { S.flags.inherited = 1; const v = Math.round([250, 700, 1600][S.tier] * (inFamily(S) ? O.house[S.origin] : 1) * R.regions[S.homeRegion].price);
    if (o === 'sell') { S.money += v; return { img: '중장비 앞의 감나무', text: `본가를 팔았다. ${josa(won(v), '이')} 들어왔다. 기둥은 사진으로 찍어 두었다.` }; }
    if (o === 'keep') { S.emptyHouse = v; return { img: '풀이 자란 마당', text: '본가를 그대로 두었다. 일 년에 두 번 풀을 뽑으러 간다.' }; }
    if (S.home) { S.money += S.home.value - S.home.loan; }
    S.region = S.homeRegion; S.home = { id: 'parents', name: '본가', base: v, value: v, low: 0.6, fade: 0.01, loan: 0, pay: 0, commute: 0, keep: 38, at: S.age, region: S.region };
    return { img: '다시 불이 켜진 본가', text: '본가로 들어갔다. 천장의 무늬가 그대로였다.' }; },
  sixty: (S, o) => { const pay = Math.round(R.jobs[S.job.id].retire * clamp((age(S) - S.job.start) / 36, 0.05, 1)); S.money += pay;
    const tail = pay > 0 ? ` 퇴직금은 ${won(pay)}이었다.` : '';
    if (o === 'stay') { S.job.re = true; return { img: '자리가 창가로 옮겨진 책상', text: '더 다니기로 했다. 자리가 창가로 옮겨졌다.' + tail }; }
    S.job = null; S.mind -= 2; return { img: '꽃다발을 안고 탄 전철', text: '회사를 그만두었다. 꽃다발을 안고 전철을 탔더니 모두가 쳐다보았다.' + tail }; },
  sixtyfive: (S, o) => { if (o === 'part' && S.job) { S.job.part = true; return { img: '반나절만 켜지는 불', text: '조금 줄여서 계속 일하기로 했다. 오후가 생겼다.' }; }
    S.job = null; return { img: '아침 일곱 시, 울리지 않는 알람', text: '일을 마쳤다. 다음 날 아침 일곱 시에 눈이 떠졌다. 갈 곳은 없었다.' }; },
  where: (S, o) => { if (o === 'no') return { img: '다시 접은 상자', text: '이사는 그만두었다.', big: false };
    if (S.home) { S.money += S.home.value * 0.95 - S.home.loan; S.home = null; }
    S.region = o; S.job = null; for (const p of living(S, 'friend', 'crush')) p.c *= 0.7; S.friendPt += 0.3; if (age(S) < 65) ask(S, 'job'); S.flags.rej = []; S.flags.rejected = 0;
    return { img: '빈방 한가운데의 상자들', text: (o === S.homeRegion ? '고향으로 돌아왔다. ' : R.regions[o].name + '에서 살기 시작했다. ') + '첫날 밤은 상자 사이에서 잤다.' }; }
};

/* ── 한 턴 ── */
function play(S, alloc, planIds) {
  ready(S);
  const months0 = turnMonths(S), sl = slots(S), av = Object.fromEntries(acts(S).map(x => [x.id, x])), pl = plans(S).filter(p => (planIds || []).includes(p.id));
  // 배분 확인
  const n = {}; let used = pl.reduce((k, p) => k + p.slots, 0);
  if (used > sl.free) throw new Error('계획이 칸을 넘었다');
  for (const id in alloc) if (av[id] && alloc[id] > 0) { n[id] = Math.min(alloc[id], av[id].max); used += n[id]; }
  if (used > sl.free) throw new Error('시간 칸을 넘었다: ' + used + '/' + sl.free);
  S.last = Object.assign({}, n);
  const B = [], from = S.age;

  // 이 턴에 죽는지 먼저 본다. 죽으면 그만큼만 산다.
  let months = months0, dying = false;
  const hz = hazard(S);
  if (chance(S, 1 - Math.exp(-hz * months / 12))) { dying = true; months = int(S, 1, months); }
  const dt = months / 12;

  // 시간 장부. 한 칸 = 깨어 있는 시간의 1/12
  const book = (cat, k) => { S.ledger[cat] = (S.ledger[cat] || 0) + k / sl.cap * dt; };
  sl.fixed.forEach(f => book(f.cat, f.n));
  for (const id in n) book(R.acts[id.split(':')[0]].cat, n[id]);
  book('비워 둔 시간', Math.max(0, sl.cap - sl.fixed.reduce((k, f) => k + f.n, 0) - used));
  book('인생의 준비', pl.reduce((k, p) => k + p.slots, 0));

  // 새로 만나는 시간은 n.meet, 썸마다 쓴 시간은 n['love:번호'], 다 더한 것이 n.love
  if (n.love) n.meet = n.love;
  const lv = Object.keys(n).filter(id => id === 'love' || id.startsWith('love:')).reduce((k, id) => k + n[id], 0); if (lv) n.love = lv;
  const hadPartner = partnerOf(S);
  if (!dying) for (const p of pl) { (S.did = S.did || {})[p.id === 'job' && S.job ? 'jobchange' : p.id] = S.age; runPlan(S, p.id, dt, B); bump(S, 'plan.' + p.id.split(':')[0]); }
  vignettes(S, n, B, months);
  if (n.hobby) { const was = S.hobbyPt; S.hobbyPt += Math.sqrt(n.hobby) * dt * (0.7 + S.talent * 0.6) * KN.grow(S, 'hobby', S.hobbyId); hobbyMark(S, was, B); }
  growAbility(S, n, dt);
  drift(S, n, sl, dt);
  bonds(S, n, dt, B);
  friends(S, n, dt, B);
  if (!dying) romance(S, n, dt, B, hadPartner);
  if (!dying) post(S, dt);
  economy(S, n, dt, B);
  career(S, n, dt, B);
  S.age += months; S.turn++;
  if (dying) return end(S, B, from);
  others(S, dt, B);
  chanceEvents(S, dt, B);
  S.health = clamp(S.health, 1, 100); S.mind = clamp(S.mind, 1, 100); S.study = clamp(S.study, 0, 100); S.perf = clamp(S.perf, 0, 100);
  transitions(S, B); if (!S.dead) { lineage(S, dt, B); SC.step(S, n, B); LV.step(S, n, B); KN.step(S, n, B, SC.active(S)); }
  for (const p of S.people) p.c = clamp(p.c, 0, 100);
  crew(S); regrade(S);
  notes(S, B);
  return report(S, from, B);
}
function report(S, from, B) {
  const blocks = B.map(([img, text, big]) => ({ img, text, big: !!big }));
  B.filter(b => b[2]).forEach(b => log(S, b[0], b[1], b[3]));
  // 한 달의 변화는 작아서, 마지막으로 느낀 때와 견준다
  const feel = [], M = S.felt || (S.felt = { h: S.health, m: S.mind }), dh = S.health - M.h, dm = S.mind - M.m;
  if (Math.abs(dh) > 8) M.h = S.health, feel.push(dh > 0 ? '몸이 가벼워졌다.' : '몸이 무거워졌다.');
  if (Math.abs(dm) > 11) M.m = S.mind, feel.push(dm > 0 ? '마음이 한결 나아졌다.' : '마음이 가라앉았다.');
  return { from, to: S.age, blocks, feel, dead: !!S.dead };
}
function hazard(S) {
  const D = R.death, a = age(S); if (a < D.safeUntil) return 0;
  const k = D[S.gender], ref = 82 - Math.max(0, a - 25) * 0.62;
  return k.a * k.b * Math.exp(k.b * a) * clamp(Math.exp((ref - S.health) / D.spread), D.min, D.max);
}
const lifeP = (g, a, dt) => { const k = R.death[g]; return 1 - Math.exp(-k.a * (Math.exp(k.b * (a + dt)) - Math.exp(k.b * a))); };

function vignettes(S, n, B, months) {
  const key = vkey(S), ids = Object.keys(n).filter(id => T.vig[id] && T.vig[id][key] && (id !== 'love' || n.meet)).sort((a, b) => n[b] - n[a] + (rnd(S) - 0.5) * 1.4);
  let left = chance(S, stageOf(S).scene * months / 12) ? 1 : 0;
  for (const id of ids) {
    if (!left) break;
    const all = T.vig[id][key].map((v, i) => [v, id + key + i]).filter(([, k]) => (S.vigSeen[k] || 0) < 1);
    if (!all.length) continue;
    const [v, k] = pick(S, all), img = fill(S, v[0]), t = fill(S, v[1]);
    if (!img || !t || (id === 'kid' && !vigKidOk(S, v))) continue;
    S.vigSeen[k] = 1; B.push([img, t]); left--;
  }
}
function vigKidOk(S, v) { // 아이 나이에 맞지 않는 장면을 거른다
  const c = kidsHome(S).sort((a, b) => b.b - a.b)[0] || living(S, 'child')[0], y = c ? ageOf(S, c) : 99, s = v[0];
  if (/대야/.test(s)) return y < 3; if (/보조 의자/.test(s)) return y >= 1 && y < 7; if (/도시락/.test(s)) return y >= 3 && y < 16;
  if (/보조 바퀴/.test(s)) return y >= 4 && y < 8; if (/산수/.test(s)) return y >= 6 && y < 13; return y >= 20;
}
function hobbyMark(S, was, B) {
  const h = T.hobbies[S.hobbyId][0];
  const marks = [[6, '벽에 붙인 작은 상장', `${josa(h, '으로')} 처음 상을 받았다. 참가상에 가까웠지만 벽에 붙였다.`], [16, `${h}. 모르는 사람의 박수`, `${josa(h, '을')} 하는 {n|을} 보고 모르는 사람이 박수를 쳤다.`], [32, `지역 신문의 작은 기사. ${h}`, `지역 신문에 ${h} 기사와 함께 이름이 실렸다. 어머니의 이름으로 된 사람이 신문을 다섯 부 샀다고 가게 주인이 말해 주었다.`], [55, `${h}. 평생의 흔적이 모인 방`, `${josa(h, '은')} 이제 {n|이라고} 하면 사람들이 가장 먼저 떠올리는 것이 되었다.`]];
  for (const [k, img, t] of marks) if (was < k && S.hobbyPt >= k) B.push([img, fill(S, k === 32 && !living(S, 'mother').length ? `지역 신문에 ${h} 기사와 함께 이름이 실렸다. 오려서 불단 옆에 놓았다.` : k === 32 ? `지역 신문에 ${h} 기사와 함께 이름이 실렸다. {ma|이} 신문을 다섯 부 샀다.` : t), 1]);
}
function drift(S, n, sl, dt) {
  const q = id => Math.sqrt(n[id] || 0), a = age(S), b = R.body, m = R.mind;
  const work = sl.fixed.filter(f => f.cat === '일').reduce((k, f) => k + f.n, 0), load = sl.fixed.reduce((k, f) => k + f.n, 0);
  const pull = (x, target, k) => x + (target - x) * (1 - Math.exp(-k * dt));
  const hT = b.base - Math.max(0, a - b.ageFrom) * b.agePerYear + (a < 6 ? 0 : -8 + b.move * q('move')) + b.rest * (q('rest') + q('nap')) + b.over * q('over') + b.work * Math.max(0, work - 4) - Math.max(0, load - 9) * 3 + (S.mind - 50) * 0.08 + (a < 18 ? 0 : edge(S, 'health'));
  S.health = pull(S.health, clamp(hT, 3, 98), b.pull);
  const near = byC(S.people.filter(p => p.alive && !['ex', 'crush', 'colleague'].includes(p.role))).slice(0, 3).reduce((k, p) => k + p.c, 0) / 3;
  const alone = !partnerOf(S) && !kidsHome(S).length && !(n.friend || n.family || n.love || n.town) && a >= 18;
  const mT = m.base + (near - 45) * m.bond * 3 / 2 + m.rest * (q('rest') + q('nap')) + m.play * q('play') + m.hobby * q('hobby') + m.friend * q('friend') + m.move * q('move') + m.town * q('town') + m.love * q('love')
    + 5 * q('partner') + 5 * q('kid') + 6 * q('grand') + 3 * q('family') + m.over * q('over') + m.work * Math.max(0, work - 4) - Math.max(0, load - 9) * 3 + m.study * (q('study') + q('juku'))
    + (S.indep && S.money < 0 ? m.debt : 0) + (alone ? m.lonely : 0) + (S.pet ? 4 : 0) + (S.health - 60) * 0.12
    - clamp(gapOf(S) * O.strain, 0, O.strainMax) - (S.job && (S.job.id === 'heir' || S.job.id === 'diet') ? O.heavy : 0);
  S.mind = pull(S.mind, clamp(mT, 3, 98), m.pull);
  if (S.school || S.ronin) { const s = R.study; S.study = pull(S.study, clamp(s.base + S.talent * s.talent + (s.study * q('study') * 0.75 + s.juku * (q('juku') * 0.8 + (tutored(S) ? (S.flags.short ? 0.55 : 0.4) : 0))) * gain(S, 'study') + (S.school && S.school.id === 'shingaku' ? 5 : 0) + (S.mind - 50) * 0.06, 5, 98), s.pull); }
  else if (a < 6) S.study += 2.2 * q('book') * dt;
  // 일솜씨: 따로 배우거나 일하면서 는다. 높을수록 덜 는다
  const K = R.skillUp, up = K.learn * q('skill') * (a < 50 ? 1 : 0.6) + K.arbeit * q('arbeit') + K.over * q('over') + (S.job && !onLeave(S) ? K.job : 0) + (S.school && S.school.t === 'senmon' ? K.senmon : 0);
  S.skill = clamp(S.skill + up * gain(S, 'skill') * dt * (1 - S.skill / 100), 0, 100);
}
// 고향에서 혼자 벌며 사는 동안은 본가 방에서 지낸다
const atParents = S => S.indep && !S.home && S.region === S.homeRegion && !(partnerOf(S) && partnerOf(S).wed) && !kidsHome(S).length && living(S, 'mother', 'father').length > 0;
const homeOf = p => p.role === 'partner' ? p.wed : p.home;
function bonds(S, n, dt, B) {
  const g = R.bond, q = id => Math.sqrt(n[id] || 0), kid = age(S) < 18 && !S.indep;
  const share = (list, x, spread) => byC(list).map((p, i) => [p, x * Math.pow(spread, i)]);
  const got = new Map();
  const put = (list, x, sp) => share(list, x, sp).forEach(([p, v]) => got.set(p.id, (got.get(p.id) || 0) + v));
  put(living(S, 'mother', 'father', 'gran', 'sib'), q('family') * g.gain, 0.88);
  put(living(S, 'friend'), q('friend') * g.gain * 1.25, 0.72);
  for (const p of crushes(S)) put([p], q('love:' + p.id) * g.gain * 1.1, 1);
  put(living(S, 'colleague'), q('over') * g.gain * R.crew.gain, 0.8);
  put(living(S, 'partner'), q('partner') * g.gain * 1.15, 1);
  put(living(S, 'child'), q('kid') * g.gain * 1.1 * (1 + edge(S, 'raise')), 0.9);
  put(living(S, 'grandchild'), q('grand') * g.gain * 1.2, 0.9);
  for (const p of S.people) if (p.alive && p.role !== 'ex') {
    let t = g.floor[p.role] + (got.get(p.id) || 0);
    if (homeOf(p)) t += g.home * (p.role === 'child' ? 0.75 : 0.7);
    if (kid && ['mother', 'father', 'gran', 'sib'].includes(p.role)) t += age(S) < 12 ? 32 : 18;
    if (p.arranged) t -= O.cold * Math.exp(-(S.age - p.wedAt) / 120); // 모르는 사람과 시작한 결혼은 처음 몇 해가 멀다
    if (p.care === 'home') t += 30;
    if (p.role === 'mother' || p.role === 'father') { if (S.region !== S.homeRegion) t -= 4; else if (atParents(S)) t += 14; }
    if (S.leave && S.leave.who === 'me' && onLeave(S) && p.role === 'child') t += 20;
    p.c += (clamp(t, 0, 100) - p.c) * (1 - Math.exp(-(p.role === 'crush' ? g.crushPull : g.pull) * dt));
  }
}
function friends(S, n, dt, B) {
  if (n.friend) S.friendPt += Math.sqrt(n.friend) * dt * 0.55;
  S.friendPt += ((S.school ? 0.25 : 0) + (n.town ? 0.18 : 0) + (S.club && S.club !== 'none' && S.school ? 0.15 : 0)) * dt * (n.friend ? 1 : 0.4);
  const cur = living(S, 'friend'), want = Math.min(4, 0.6 + S.friendPt * (age(S) < 24 ? 0.55 : 0.28));
  if (age(S) >= 4 && cur.length < Math.floor(want) && (n.friend || n.town || S.school) && chance(S, 1 - Math.pow(0.1, dt * Math.exp(edge(S, 'friend'))))) {
    const g = chance(S, 0.65) ? S.gender : (S.gender === 'm' ? 'f' : 'm');
    const p = add(S, { role: 'friend', name: name(S, g, age(S) > 60), g, b: S.age < 24 * 12 ? int(S, -6, 6) : int(S, -60, 60), c: 38, met: S.age }); if (S.elite === 1 && S.school) p.elite = 1;
    const ph = phase(S);
    B.push([['모래밭에 선 아이', '옆자리에 앉은 아이', '같은 만화를 읽고 있는 아이', '강의실 뒷줄 또는 휴게실의 한 사람', '아이 마중 길, 혹은 동네 술집의 한 사람', '공민관 강좌의 옆자리'][ph], `${josa(p.name, '과')} 친구가 되었다. ` + ['모래를 한 줌 나눠 주었기 때문이다.', '지우개를 반으로 잘라 준 것이 시작이었다.', '같은 노래의 같은 부분을 좋아했다.', '첫 만남에서 막차를 놓쳤다.', '이 나이에 새 친구가 생길 줄은 몰랐다.', '둘 다 귀가 어두워서 같은 말을 두 번씩 했다.'][ph]]);
  }
  // 아주 멀어진 친구는 연락이 끊긴다
  for (const p of cur) if (age(S) > 18 && p.c < 9 && cur.length > 1 && chance(S, 0.35 * dt)) { p.alive = false; p.lost = true; p.died = S.age; }
}
function romance(S, n, dt, B, had) {
  const p = partnerOf(S), a = age(S);
  if (!p) {
    for (const q of crushes(S)) if (q.role === 'crush') some(S, q, dt, B);
    const now = crushes(S).length;
    if (!n.meet || partnerOf(S) || now >= R.some.max) return;
    const base = a < 18 ? R.love.crushTeen : a < 40 ? R.love.meet : a < 60 ? R.love.meet * 0.6 : R.love.meet * 0.35;
    if (chance(S, 1 - Math.exp(-base * Math.pow(R.some.crowd, now) * Math.sqrt(n.meet) * dt * (0.6 + S.mind / 125) * (a < 18 ? 1 : Math.exp(edge(S, 'meet')))))) spark(S, B);
    return;
  }
  if (p !== had) return;
  if (!p.wed && p.c < R.love.breakBelow && chance(S, R.love.breakP * dt * 2 * Math.exp(edge(S, 'breakup') + LV.thaw(S)))) {
    p.role = 'ex'; S.mind -= 3; LV.hit(S, 1, 'breakup'); B.push(['식어 버린 커피 두 잔', `${josa(p.name, '과')} 헤어졌다. ${josa(p.name, '은')} "너는 늘 바빴어"라고 말했다.`.replace('너는 늘 바빴어', n.partner ? '우리는 노력했어' : '너는 늘 바빴어'), 1]);
  } else if (p.wed && p.c < R.love.divorceBelow && chance(S, R.love.divorceP * dt * Math.exp(edge(S, 'breakup') + LV.thaw(S)))) divorce(S, p, B, true);
}
function spark(S, B, at) { // 새로 마음이 가는 사람. at = [그림, 글]이면 그 자리에서 만났다
  const a = age(S), g = S.gender === 'm' ? 'f' : 'm', q = add(S, { role: 'crush', name: name(S, g, a > 60), g, b: a < 18 ? int(S, -8, 8) : int(S, -48, 48), c: R.some.start, met: S.age, pay: Math.round(clamp(300 + gauss(S) * 85, 110, 620)) });
  const m = LV.meet(S, q); if (ageOf(S, q) < 18 && a >= 18) q.b = S.age - 18 * 12; B.push(at ? [at[0], at[1].replace('{q|만}', q.name + '만'), 1] : m);
}
/* 썸: 고백하거나 고백받으면 연인이 되고, 식으면 흐지부지된다 */
function some(S, q, dt, B) {
  const L = R.some;
  if (q.c < L.fadeBelow && chance(S, L.fadeP * dt)) { q.alive = false; q.lost = true; B.push(['대화창 맨 아래로 내려간 이름', `${josa(q.name, '과의')} 연락이 뜸해지다가 끊겼다. 누가 먼저였는지는 모르겠다.`]); }
  else if (chance(S, 1 - Math.exp(-L.asked * logistic((q.c + edge(S, 'meet') * 5 - L.askedMid) / 5) * dt))) {
    if (LV.ready(S, q) && !S.queue.includes('asked') && !(S.age - q.asked < 6)) { q.asked = S.age; S.askedBy = q.id; ask(S, 'asked'); }
  }
}
function pair(S, q, B, theirs) {
  q.role = 'partner'; q.since = S.age; q.c = Math.max(q.c, 46); q.ref = null; S.mind += 5; const kid = age(S) < 18;
  B.push(theirs ? [kid ? '신발장에 들어 있던 편지 한 통' : '막차가 떠난 승강장의 두 사람', kid ? `신발장에 ${q.name}의 편지가 들어 있었다. 세 번 읽고 나서 "나도"라고 답했다.` : `${josa(q.name, '이')} 먼저 좋아한다고 말했다. 막차는 이미 떠난 뒤였다.`, 1]
    : [kid ? '신발장에 넣은 편지 한 통' : '역 개찰구 앞에서 기다리는 한 사람', kid ? `${josa(q.name, '에게')} 좋아한다고 말했다. ${josa(q.name, '은')} 한참 있다가 "나도"라고 했다.` : `${josa(q.name, '에게')} 고백했고, 사귀기 시작했다. 헤어지는 개찰구 앞에서 전철을 세 대 보냈다.`, 1]);
  // 한 사람과 사귀면 다른 썸은 끝난다
  const stay = [], gone = []; for (const o of crushes(S)) if (chance(S, R.some.toFriend)) { o.role = 'friend'; o.ref = null; stay.push(o.name); } else { o.alive = false; o.lost = true; gone.push(o.name); }
  if (stay.length + gone.length) B.push(['보내지 않은 답장', [stay.length && `${josa(stay.join(', '), '과는')} 친구로 지내기로 했다.`, gone.length && `${josa(gone.join(', '), '과의')} 연락은 그날로 끊겼다.`].filter(Boolean).join(' '), 1]);
}
/* 동료: 일자리가 바뀌면 함께 바뀐다 */
function crew(S) {
  const key = S.job ? S.job.id + '@' + S.job.start : '';
  if ((S.crewKey || '') !== key) {
    for (const p of living(S, 'colleague')) if (p.c >= R.crew.stay) { p.role = 'friend'; p.ref = null; } else { p.alive = false; p.lost = true; }
    S.crewKey = key; S.crewAt = S.age; S.crewIn = [];
  }
  if (!S.job) return;
  (R.crew[S.job.id] || []).forEach(([title, lo, hi, wait], i) => {
    if (S.crewIn.includes(i) || S.age - S.crewAt < wait) return; S.crewIn.push(i);
    const g = chance(S, 0.5) ? 'm' : 'f', old = clamp(S.age + int(S, lo, hi), 18 * 12, 78 * 12);
    add(S, { role: 'colleague', title, name: name(S, g, old > 720), g, b: S.age - old, c: int(S, 22, 34), met: S.age });
  });
}
function divorce(S, p, B, theirs) {
  p.role = 'ex'; p.wasWed = true; p.wed = false; S.mind -= 14; while (S.rooms.length) sellRoom(S, 0); S.money *= 0.55; for (const k of KINDS) { S.assets[k].v *= 0.55; S.assets[k].b *= 0.55; }
  if (S.home && S.home.loan > S.home.value * 0.5) { S.money += (S.home.value - S.home.loan) * 0.5; S.home = null; }
  const ks = kidsHome(S), stay = ks.length && living(S, 'child').reduce((k, c) => k + c.c, 0) / living(S, 'child').length < 55;
  if (stay) ks.forEach(k => { k.home = false; k.away = true; k.c -= 12; });
  if (p.arranged && inFamily(S)) kin(S, -12, -4);
  B.push(['초록색 이혼 신고서', (theirs ? `${josa(p.name, '이')} 이혼 신고서를 식탁에 놓았다. 자기 이름은 이미 쓰여 있었다.` : `${josa(p.name, '과')} 이혼했다. 도장을 찍는 데는 십 초가 걸렸다.`) + (stay ? ' 아이들은 그쪽에서 살기로 했다.' : ks.length ? ' 아이들은 이쪽에 남았다.' : ''), 1]);
}
function runPlan(S, id, dt, B) {
  const p = partnerOf(S);
  if (id === 'job') { S.flags.rej = []; S.flags.rejected = 0; ask(S, 'job'); }
  if (id === 'quitclub' && SC.active(S)) B.push(SC.quit(S));
  if (id === 'house') ask(S, 'house');
  if (id === 'move') ask(S, 'where');
  if (id === 'trip') { S.money -= R.trip * (1 + kidsHome(S).length * 0.4 + (p ? 0.6 : 0)); S.mind += 6; const left = T.trips.filter((_, i) => !S.seen['trip' + i]); const t = left.length ? pick(S, left) : pick(S, T.trips); S.seen['trip' + T.trips.indexOf(t)] = 1; if (p) p.c += 5; for (const k of kidsHome(S)) k.c += 5; B.push([t[0], (p ? josa(p.name, '과') + ' ' : '') + t[1], 1]); }
  if (/^(confess|date):/.test(id)) LV.run(S, id);
  if (id === 'propose' && p && !p.wed) {
    if (chance(S, logistic((p.c + edge(S, 'propose') + SC.propose(S) + LV.propose(S) - R.love.proposeMid) / 7) * (age(S) < 22 ? 0.15 : age(S) < 25 ? 0.4 : 1))) { ask(S, 'wedding', true); }
    else { p.c -= 8; S.mind -= 8; B.push(['닫힌 반지 상자', `${josa(p.name, '은')} 고개를 저었다. "지금은 아니야." 언제인지는 말하지 않았다.`, 1]); }
  }
  if (id === 'baby') S.flags.wantBaby = 2; // 이 턴에 확인
  if (id === 'divorce' && p && p.wed) divorce(S, p, B, false);
  if (id === 'sellhouse' && S.home) { const v = S.home.value * 0.95 - S.home.loan; S.money += v; B.push(['현관에 남은 가구 자국', `${josa(S.home.name, '을')} 팔았다. ${josa(won(v), '이')} 남았다. 바닥에 가구 자국이 그대로였다.`, 1]); S.home = null; }
  if (id === 'silver') { S.job = { id: 'freeter', start: age(S), part: true }; B.push(['공원의 대나무 빗자루', '노인 일자리에 등록했다. 공원의 낙엽을 쓸었다. 쓸고 나면 또 떨어졌다.', 1]); }
  if (id === 'ending') { S.flags.ending = 1; S.mind += 5; B.push(['끈으로 묶은 사진 열두 장과 편지', '떠날 준비를 했다. 사진을 열두 장만 남기고 편지를 썼다. 봉투는 봉하지 않았다.', 1]); }
}
function career(S, n, dt, B) {
  if (!S.job || onLeave(S)) return;
  const was = S.perf, j = R.jobs[S.job.id];
  const t = 22 + 17 * Math.sqrt(n.over || 0) + 10 * Math.sqrt(n.skill || 0) + S.skill * 0.18 + S.talent * 14 + (S.mind - 50) * 0.15 + KN.work(S, S.job.id) + jobEdge(S, 'promote', S.job.id) + (living(S, 'colleague').length ? living(S, 'colleague').reduce((k, p) => k + p.c, 0) / living(S, 'colleague').length - 28 : 0) * R.crew.help;
  S.perf += (t - S.perf) * (1 - Math.exp(-0.18 * dt));
  if (!j.own && S.job.id !== 'freeter' && !S.job.re && !S.job.part) for (const [k, img, tx] of [[45, '새 직함이 적힌 명함', '승진했다. 새 명함이 백 장 나왔다. 어머니에게 한 장 보냈다.'], [62, '이름이 적힌 방 문', '회사에서 가장 바쁜 사람 중 하나가 되었다. 회의실에서 모두가 이쪽을 보고 대답을 기다렸다.']])
    if (S.perf >= k && !S.seen['rank' + k] && age(S) > 28) { S.seen['rank' + k] = 1; B.push([img, living(S, 'mother').length ? tx : tx.replace(' 어머니에게 한 장 보냈다.', ''), 1]); }
  if (S.job.id === 'craft' && S.perf > 40 && S.jobYears > 10 && !S.seen.ownshop && S.money + liquid(S) > 400) { S.seen.ownshop = 1; raiseCash(S, 300); S.money -= 300; B.push(['카운터 여덟 자리의 작은 식당', '자기 식당을 열었다. 카운터 여덟 자리. 첫 손님에게 계란말이를 서비스로 냈다.', 1]); }
  if (chance(S, 1 - Math.exp(-j.risk * Math.exp(jobEdge(S, 'keepjob', S.job.id)) * dt)) && age(S) < 65) {
    B.push(j.gone ? [j.gone[0], j.gone[1], 1] : j.own ? ['내려진 셔터와 감사 인사 종이', `${S.job.id === 'creator' ? '일이 끊겼다.' : '문을 닫았다.'} "그동안 감사했습니다"라고 쓴 종이를 붙였다.`, 1] : ['회의실에 불려 간 사람들', '회사가 사람을 줄였다. 상자 하나에 십 년이 들어갔다.'.replace('십 년이', S.jobYears < 6 ? '자리가 다' : '지난 세월이'), 1]);
    S.job = null; S.mind -= 10; S.flags.rej = []; S.flags.rejected = 0; ask(S, 'job');
  } else if (S.mind < 17 && !S.flags.burn && age(S) < 60) {
    S.flags.burn = 1; S.job.slots = Math.max(3, j.slots - 1); S.mind += 14; S.perf -= 8;
    B.push(['아침, 현관에서 움직이지 않는 발', '어느 아침 현관에서 발이 움직이지 않았다. 의사가 석 달 쉬라고 썼다. 돌아온 뒤로는 일을 조금 줄였다.', 1]);
  }
}

/* 다른 사람들의 시간도 흐른다 */
function others(S, dt, B) {
  if (S.flags.sibAt && S.age >= S.flags.sibAt) { const g = chance(S, 0.5) ? 'm' : 'f', s = add(S, { role: 'sib', name: name(S, g), g, b: S.flags.sibAt, c: 45 }); S.flags.sibAt = 0; B.push(['아기 침대를 들여다보는 아이', `동생 ${josa(s.name, '이')} 태어났다. 아무도 {n|을} 먼저 안아 주지 않은 첫날이었다.`.replace('{n|을}', josa(S.name, '을')), 1]); }
  // 아이
  const p = partnerOf(S);
  if (S.flags.wantBaby === 2 && p && p.wed) {
    const w = S.gender === 'f' ? age(S) : ageOf(S, p); let pr = 0; for (const [a, v] of R.conceive) if (w >= a) pr = v;
    if (chance(S, 1 - Math.pow(1 - pr, dt))) {
      const g = chance(S, 0.5) ? 'm' : 'f', c = add(S, { role: 'child', name: name(S, g), g, b: S.age - int(S, 0, Math.min(3, Math.floor(dt * 12))), c: 62, home: true });
      S.flags.wantBaby = 0; S.mind += 8; B.push(['손목에 이름표를 찬 신생아', many(S, 'born', { x: c }), 1, c.b]); ask(S, 'leave');
    } else if (!S.seen.wait && w > 33) { S.seen.wait = 1; B.push(['병원 대기실의 잡지', '기다리는 아이는 쉽게 오지 않았다. 병원 대기실에서는 아무도 서로를 보지 않았다.']); }
  }
  if (S.leave && S.leave.until <= S.age) S.leave = null;
  for (const c of living(S, 'child')) {
    const y = ageOf(S, c);
    if (y >= 6 && !c.s6) { c.s6 = 1; if (y < 9 && c.home) B.push(['등보다 큰 란도셀', many(S, 'school', { x: c }), 1]); }
    if (y >= 22 && c.home) { c.home = false; B.push(['비워진 아이 방과 남은 포스터', many(S, 'leave', { x: c }), 1]); }
    if (y >= 27 && !c.wedTried) { c.wedTried = 1; c.wedAt = chance(S, 0.62) ? c.b + int(S, 27, 36) * 12 : 0; }
    if (c.wedAt && S.age >= c.wedAt && !c.wedDone) { c.wedDone = 1; c.kidAt = chance(S, 0.75) ? S.age + int(S, 12, 48) : 0; B.push(['마지막 줄에서 본 결혼식', many(S, c.c > 45 ? 'wed' : 'wedFar', { x: c }), 1]); }
    if (c.kidAt && S.age >= c.kidAt) { c.kidAt = (c.kids || 0) < 1 && chance(S, 0.5) ? S.age + int(S, 24, 48) : 0; c.kids = (c.kids || 0) + 1; const g = chance(S, 0.5) ? 'm' : 'f', gc = add(S, { role: 'grandchild', name: name(S, g), g, b: S.age, c: 40, par: c.id }); B.push(['유리창 너머의 갓난아기', many(S, 'grand', { x: gc, c }), 1]); }
  }
  // 부모의 쇠약과 간병
  for (const q of living(S, 'mother', 'father')) if (ageOf(S, q) >= 76 && !q.care && !S.queue.includes('care') && S.indep) {
    if (chance(S, clamp(0.03 + (ageOf(S, q) - 76) * 0.012, 0, 0.2) * dt)) { const mate = living(S, 'mother', 'father').find(o => o !== q); if (mate && ageOf(S, mate) < 78 && chance(S, 0.6)) { q.care = 'mate'; } else { S.flags.carePerson = q.id; ask(S, 'care'); } }
  }
  // 죽음
  for (const q of S.people) {
    if (!q.alive || ['ex', 'crush', 'colleague'].includes(q.role)) continue;
    const y = (S.age - q.b) / 12 - dt; if (y < 20) continue;
    if (!chance(S, lifeP(q.g, y, dt) * (q.care ? 2.2 : 1))) continue;
    q.alive = false; q.died = S.age; S.queue = S.queue.filter(x => !(x === 'care' && S.flags.carePerson === q.id));
    grief(S, q, B);
  }
}
function grief(S, q, B) {
  const w = label(S, q), y = ageOf(S, q), near = q.c > 50; S.mind -= clamp(4 + q.c * 0.2, 4, 24);
  const tx = {
    mother: near ? `${josa(w, '이')} 돌아가셨다. ${y}살이었다. 장례식장에서 {n|은} 냉장고에 남은 반찬을 생각했다.` : `${josa(w, '이')} 돌아가셨다. ${y}살이었다. 마지막 통화가 언제였는지 기록을 찾아보았다.`,
    father: near ? `${josa(w, '이')} 돌아가셨다. ${y}살이었다. 손목시계를 물려받았다. 오 분 빠르게 맞춰져 있었다.` : `${josa(w, '이')} 돌아가셨다. ${y}살이었다. 유품 상자에 {n|의} 이름이 적힌 봉투가 있었다. 안에는 어릴 때 사진이 있었다.`,
    gran: `할머니가 돌아가셨다. ${y}살이었다. 할머니 방에서는 오래 선향 냄새가 났다.`,
    sib: `${josa(w, '이')} 세상을 떠났다. 어릴 때를 기억하는 사람이 하나 줄었다.`,
    friend: near ? `${josa(w, '이')} 세상을 떠났다. 단체 대화방에 {n|이} 마지막 인사를 썼다. 읽음 표시 하나가 붙지 않았다.` : `${josa(w, '의')} 부고를 받았다. 오래 연락하지 않은 이름이었다.`,
    partner: `${josa(w, '이')} 떠났다. ${y}살이었다. 다음 날 아침 찻잔을 두 개 꺼냈다가 하나를 도로 넣었다.`,
    child: `${josa(w, '이')} 먼저 떠났다. 할 수 있는 말이 없었다.`, grandchild: `손주 ${josa(w, '이')} 먼저 떠났다. 할 수 있는 말이 없었다.`
  }[q.role];
  B.push([{ mother: '영정 속의 어머니. 젊을 때 사진', father: '오 분 빠른 손목시계', gran: '할머니의 방석', sib: '두 아이가 나란히 선 옛 사진', friend: '읽히지 않은 메시지', partner: '찻장 안의 찻잔 두 개', child: '하얀 국화', grandchild: '하얀 국화' }[q.role], fill(S, tx), 1]);
  if (q.role === 'partner' && q.wed) { q.wasWed = true; S.money -= R.funeral * 0.6; }
  if (['mother', 'father'].includes(q.role) && !living(S, 'mother', 'father').length) {
    if (!S.indep) S.flags.orphan = 1;
    else if (!S.flags.inherited) { const big = highborn(S), sb = living(S, 'sib'), v = Math.round((big ? O.will[S.origin] * (S.flags.cut ? O.cutWill : 1) : [40, 300, 1100][S.tier]) / (1 + sb.length)); if (big) { sb.forEach(p => { p.c = Math.max(0, p.c - 22); }); B.push(['변호사가 읽는 유언장', `상속세를 내고 ${josa(won(v), '이')} 남았다.` + (S.flags.cut ? ' 유언장에 이름은 없었다. 법으로 정해진 몫만 받았다.' : '') + (sb.length ? ` ${josa(sb[0].name, '과는')} 변호사를 통해서만 이야기했다.` : ''), 1]); } S.money += v - R.funeral * 0.5; if (chance(S, 0.75) || S.tier === 2) ask(S, 'inherit'); }
  }
}

/* 우연한 일 */
const COND = {
  zai: S => S.origin === 'zaibatsu' && inFamily(S), pol: S => S.origin === 'politic' && inFamily(S), highborn: S => inFamily(S), shamed: S => highborn(S) && gapOf(S) > 0, cut: S => S.origin && (S.flags.cut || S.flags.fell) && S.indep,
  elite: S => S.elite === 1 && pupil(S), outsider: S => S.elite === 1 && !S.origin && pupil(S), alum: S => S.elite && !S.school, heir: S => S.job && S.job.id === 'heir', aide: S => S.job && S.job.id === 'aide', diet: S => S.job && S.job.id === 'diet',
  arranged: S => partnerOf(S) && partnerOf(S).arranged, arrangednokid: S => partnerOf(S) && partnerOf(S).arranged && !living(S, 'child').length,
  away: S => S.indep && !atParents(S), solo: S => COND.alone(S) && !atParents(S), single: S => COND.alone(S) && !partnerOf(S) && !atParents(S),
  club: S => S.club && S.club !== 'none' && S.school && /middle|high/.test(S.school.t), crush: S => crushOf(S), partner: S => partnerOf(S), lover: S => partnerOf(S) && !partnerOf(S).wed, wed: S => partnerOf(S) && partnerOf(S).wed, home: S => S.home, infantkid: S => kidsHome(S).some(k => ageOf(S, k) < 2),
  parents: S => living(S, 'mother').length && living(S, 'father').length, univ: S => S.school && S.school.t === 'univ', job: S => S.job && !S.job.part, big: S => S.job && (S.job.id === 'big' || S.job.id === 'public'),
  alone: S => S.indep && !(partnerOf(S) && partnerOf(S).wed) && !kidsHome(S).length, oldpet: S => S.pet && S.age - S.pet > 14 * 12, yaku: S => (S.gender === 'm' ? 42 : 33) === Math.floor(age(S)) || (S.gender === 'm' ? 42 : 33) === Math.floor(age(S)) - 1,
  smallkid: S => kidsHome(S).some(k => ageOf(S, k) >= 1 && ageOf(S, k) < 8), pupil: S => kidsHome(S).some(k => ageOf(S, k) >= 6 && ageOf(S, k) < 15), teenkid: S => kidsHome(S).some(k => ageOf(S, k) >= 13 && ageOf(S, k) < 19)
};
function chanceEvents(S, dt, B) {
  // 학교 다니는 동안은 생일이 아니라 학년으로 나이를 센다
  const grade = t => { const y = Math.floor(t / 12); return y >= 6 && y <= 18 ? Math.floor((t - april(S, 0)) / 12) : y; };
  const a = grade(S.age), a0 = grade(S.age - dt * 12);
  const ok = e => (S.seen[e.id] === undefined || (!e.once && S.age - S.seen[e.id] >= 24)) && !(e.img in {}) && a >= e.a[0] && (a <= e.a[1] || (a0 < e.a[1] && a0 >= e.a[0])) && (!e.c || COND[e.c](S)) && (!e.c2 || COND[e.c2](S)) && fill(S, e.t) && (!/^\{c/.test(e.t) || kidsHome(S).length);
  const near = e => ok(e) || (e.force && S.seen[e.id] === undefined && a0 < e.a[0] && a >= e.a[0]);
  T.events.filter(e => e.force && near(e) && (!e.c || COND[e.c](S))).forEach(e => happen(S, e, B));
  if (chance(S, stageOf(S).event * dt)) { const L = T.events.filter(e => !e.force && ok(e)); if (L.length) happen(S, weighted(S, L), B); }
}
function happen(S, e, B) {
  S.seen[e.id] = S.age; const t = fill(S, e.t), img = fill(S, e.img); if (!t || !img) return;
  const f = e.fx || {}; S.health += f.h || 0; S.mind += f.m || 0; S.perf += f.perf || 0; S.friendPt += f.friend || 0; if (S.indep || f.money < 0) S.money += S.indep ? (f.money || 0) : 0;
  if (f.pet) S.pet = S.age; if (f.petgone) S.pet = null;
  const up = (list, v) => list.forEach(p => { p.c = clamp(p.c + v, 0, 100); });
  if (e.bondFriend) up(living(S, 'friend').slice(0, 2), e.bondFriend); if (e.bondParent) up(living(S, 'mother', 'father'), e.bondParent);
  if (e.bondLove) up(partnerOf(S) ? [partnerOf(S)] : byC(crushes(S)).slice(0, 1), e.bondLove); if (e.bondCrew) up(byC(living(S, 'colleague')).slice(0, 1), e.bondCrew);
  if (e.bondKid) up(kidsHome(S), e.bondKid); if (e.bondHome) up(S.people.filter(p => p.alive && homeOf(p)), e.bondHome);
  if (e.bondAll) up(S.people.filter(p => p.alive), e.bondAll); if (e.bondClose) up(byC(S.people.filter(p => p.alive)).slice(0, 3), e.bondClose);
  B.push([img, t, e.s ? 0 : 1]);
}

/* 나이가 되면 오는 일 */
function transitions(S, B) {
  const a = S.age / 12, f = S.flags, once = k => !f[k] && (f[k] = 1);
  if ((S.origin || S.tier === 2) && S.age >= april(S, 6) - 5 && S.age < april(S, 6) && !f.fell && once('s5')) ask(S, 'juken');
  if (S.age >= april(S, 6) && once('s6')) { S.school = { t: 'primary' }; B.push(['등보다 큰 란도셀을 멘 아이', S.elite ? '명문 소학교에 들어갔다. 란도셀은 학교에서 정한 것이었다. 첫날부터 인사하는 각도를 배웠다.' : '소학교에 들어갔다. 란도셀이 무거워서 뒤로 넘어질 뻔했다.', 1]); ask(S, 'hobby'); }
  if (S.age >= april(S, 12) && once('s12')) { S.school = { t: 'middle' }; B.push(['소매가 긴 새 교복', '중학교에 들어갔다. 교복 소매가 손등을 덮었다. 금방 클 거라고 했다.', 1]); ask(S, 'club'); }
  if (S.age >= april(S, 15) && once('s15')) ask(S, 'high');
  if (S.age >= april(S, 18) && once('s18')) { B.push(['칠판 가득한 졸업 낙서', '고등학교를 졸업했다. 교문을 나서서 한 번 돌아보았다. 창가 자리에 벌써 다른 햇빛이 들어 있었다.', 1]); S.school = null; ask(S, 'path'); }
  if (S.ronin && S.age >= f.roninUntil) { S.ronin = false; ask(S, 'path'); }
  if (S.school && S.school.until && S.age >= S.school.until) {
    const uni = S.school.t === 'univ'; S.edu = uni ? 'uni' : 'sen'; if (S.school.id === 'nurse') S.license = 'nurse'; const keep = uni; S.school = null;
    B.push([uni ? '학사모 대신 하카마. 졸업식' : '수료증과 닳은 실습화', uni ? '대학을 졸업했다. 마지막 수업이 무엇이었는지 기억나지 않는다.' : '전문학교를 마쳤다. 손에 굳은살이 생겼다.', 1]);
    S.indep = true; f.rej = []; f.rejected = 0; if (!keep) ask(S, 'leaveTown'); ask(S, 'job');
  }
  if (S.job && a >= 60 && !f.sixty) { f.sixty = 1; if (!R.jobs[S.job.id].own && S.job.id !== 'freeter' ) ask(S, 'sixty'); }
  if (S.job && a >= 65 && !f.sixtyfive && !S.queue.includes('sixty')) { f.sixtyfive = 1; ask(S, 'sixtyfive'); }
  if (S.job && a >= 78) { S.job = null; B.push(['걸어 둔 앞치마', '일을 완전히 그만두었다. 앞치마를 걸어 두고 나왔다.', 1]); }
}
/* 고른 뒤에야 알게 되는 것: 멀어지고 가까워진 사람 */
function notes(S, B) {
  // 한 달로는 티가 안 난다. 사람마다 1년 안의 변화를 보고, 이런 말은 반년에 한 번까지만 한다
  const live = S.people.filter(p => p.alive);
  for (const p of live) if (!p.ref) p.ref = { c: p.c, at: S.age };
  const reset = () => { for (const p of live) if (S.age - p.ref.at >= 12) p.ref = { c: p.c, at: S.age }; };
  if (S.age - (S.noteAt || 0) < 6) return reset();
  const grp = p => p.role === 'mother' || p.role === 'father' ? 'parent' : p.role === 'child' ? (p.home ? 'child' : 'grown') : p.role;
  const L = live.filter(p => T.drift[grp(p)]).map(p => [p, p.c - p.ref.c]);
  const down = L.filter(([p, d]) => d < -4 && p.c < 40).sort((x, y) => x[1] - y[1])[0], up = L.filter(([p, d]) => d > 7 && p.c > 55 && !p.nearSaid).sort((x, y) => y[1] - x[1])[0];
  if (down && age(S) >= 13 && (!down[0].driftAt || S.age - down[0].driftAt > 36) && !(grp(down[0]) === 'child' && ageOf(S, down[0]) < 4)) { down[0].driftAt = S.noteAt = S.age; const t = fill(S, pick(S, T.drift[grp(down[0])]), { who: down[0] }); B.push([null, t]); }
  else if (up && age(S) >= 10 && T.near[grp(up[0])]) { up[0].nearSaid = 1; S.noteAt = S.age; B.push([null, fill(S, pick(S, T.near[grp(up[0])]), { who: up[0] })]); }
  reset();
}

/* 같은 하루를 되풀이하며 달을 넘긴다. 무슨 일이 생기거나 쓸 수 있는 시간이 달라지면 멈춘다.
   계획은 첫 달에만 하고, 아이를 바라는 것만 이어진다. */
function run(S, alloc, planIds, max) {
  const sign = () => JSON.stringify([slots(S), acts(S).map(a => a.id)]), was = sign(), from = S.age; let r, ids = planIds || [], k = 0;
  // 유아기는 멈추지 않고 넘기며 그동안의 일을 모은다
  const st = stageOf(S), mails = (S.mail || []).length;
  if (st.glide && max > 1) {
    const blocks = [], feel = [];
    do { r = play(S, alloc, ids); blocks.push(...r.blocks); feel.splice(0, 9, ...(r.feel.length ? r.feel : feel)); k++; } while (k < st.glide && !r.dead && !S.queue.length && stageOf(S) === st && sign() === was);
    return Object.assign(r, { from, blocks, feel, changed: false });
  }
  do { r = play(S, alloc, ids); ids = ids.filter(id => id === 'baby' && plans(S).some(p => p.id === id)); k++; }
  while (k < max && !r.dead && (S.mail || []).length === mails && !r.blocks.length && !r.feel.length && !S.queue.length && sign() === was);
  return Object.assign(r, { from, changed: !r.dead && sign() !== was, mail: (S.mail || []).length - mails });
}

/* ── 끝 ── */
function end(S, B, from) {
  const a = age(S), young = a < 60;
  const cause = young ? pick(S, ['갑작스러운 병으로', '사고로', '오래 앓던 병으로']) : a < 80 ? pick(S, ['암으로', '심장이 멎어', '뇌졸중으로', '폐렴으로']) : a < 92 ? pick(S, ['폐렴으로', '심장이 멎어', '자다가 조용히', '노쇠로']) : pick(S, ['노쇠로', '자다가 조용히']);
  S.queue = []; B.filter(b => b[2]).forEach(b => log(S, b[0], b[1], b[3]));
  const close = byC(S.people.filter(x => x.alive && x.role !== 'ex' && x.role !== 'colleague' && (x.c > 42 || (x.role === 'partner' && x.wed))));
  S.dead = { age: S.age, cause, where: a > 70 && close.length && S.mind > 55 ? '집' : '병원', by: close.slice(0, 3).map(x => x.id) };
  log(S, '창으로 빛이 드는 빈 방', `${Math.floor(a)}살. ${cause} 떠났다.`);
  return { from, to: S.age, blocks: B.map(([img, text, big]) => ({ img, text, big: !!big })), feel: [], dead: true };
}
function memorial(S) {
  const D = S.dead, a = Math.floor(D.age / 12), m = S.birthMonth - 1 + D.age, y = S.birthYear + Math.floor(m / 12), mo = m % 12 + 1;
  const left = S.people.filter(p => p.alive), wed = S.people.filter(p => p.wed || p.wasWed), kids = S.people.filter(p => p.role === 'child');
  const yrs = Object.entries(S.ledger).filter(([, v]) => v > 0.02).sort((x, z) => z[1] - x[1]), total = yrs.reduce((n, [, v]) => n + v, 0);
  const by = D.by.map(id => S.people.find(p => p.id === id));
  const obit = [`${S.sur} ${S.name}. ${y}년 ${mo}월, ${R.regions[S.region].name}의 ${D.where}에서 ${D.cause} 세상을 떠났다. 향년 ${a}세.`,
    by.length ? `곁에는 ${by.map(p => p.name).join(', ')}${(p => { const c = p.charCodeAt(p.length - 1) - 0xAC00; return c % 28 ? '이' : '가'; })(by[by.length - 1].name)} 있었다.` : '곁에는 아무도 없었다. 이틀 뒤 이웃이 신문이 쌓인 것을 보았다.'.replace('이틀 뒤 이웃이 신문이 쌓인 것을 보았다.', D.where === '병원' ? '간호사가 창문을 조금 열어 주었다.' : '이틀 뒤 이웃이 신문이 쌓인 것을 보았다.')];
  // 남은 사람들의 말: 함께 보낸 시간에 따라 달라진다
  const said = new Set(); let mute = 0;
  const say = p => { const L = T.words[p.role === 'partner' && !p.wed ? 'lover' : p.role][p.c > 62 ? 2 : p.c > 34 ? 1 : 0], t = L.find(x => !said.has(x));
    if (!t) return T.words.silent[mute++ % T.words.silent.length]; said.add(t); return fill(S, t, { me: S.gender === 'm' ? '할아버지' : '할머니' }); };
  const words = byC(left).filter(p => p.role !== 'ex' || p.wasWed).slice(0, 7).map(p => ({ who: p.name, role: roleName(S, p), age: ageOf(S, p), text: p.role === 'child' && ageOf(S, p) < 12 ? '언제 와?' : p.role === 'grandchild' && ageOf(S, p) < 5 ? '(국화를 만지작거리고 있다)' : say(p) }));
  const things = [];
  things.push(S.home ? [S.home.name, S.home.loan > 0 ? `대출이 ${won(S.home.loan)} 남은 집` : '대출이 없는 집'] : ['빌린 방', '집주인에게 돌려줄 열쇠']);
  const cash = S.money + KINDS.reduce((n, k) => n + S.assets[k].v, 0); things.push(['통장', cash > 0 ? won(cash) : '비어 있다']);
  if (S.rooms.length) things.push(['세놓은 방의 열쇠 꾸러미', `${S.rooms.length}곳`]);
  const from = {}; for (const m of S.mail || []) from[m.who] = (from[m.who] || 0) + 1; const top = Object.entries(from).sort((x, z) => z[1] - x[1])[0];
  if (top && top[1] > 2) things.push(['고무줄로 묶은 편지', `${top[0]}에게서 온 것 ${top[1]}통`]);
  { const b = S.sc && S.sc.button, q = b && b.ok && S.people.find(p => p.id === b.pid); if (q && (q.wed || q.wasWed) && q.role !== 'ex') obit.push(`${josa(q.name, '과는')} ${Math.floor(b.at / 12)}살의 졸업식에서 단추를 나눈 사이였다.`); }
  things.push(...SC.things(S));
  if (S.origin) things.push([S.origin === 'zaibatsu' ? '그룹 문장이 찍힌 벼루' : '한쪽 눈만 그린 다루마', S.flags.cut ? '집을 나올 때 하나만 가지고 나왔다' : S.flags.fell ? '팔리지 않고 남은 것' : S.job || S.wageSum > 0 ? '아버지도, 그 아버지도 쓰던 것' : '한 번도 쓰지 않았다']);
  if (S.hobbyId) things.push([T.hobbies[S.hobbyId][0], S.hobbyPt > 32 ? '평생 손에서 놓지 않았다' : S.hobbyPt > 8 ? '손때가 묻어 있다' : '먼지가 앉아 있다']);
  if (S.flags.ending) things.push(['봉하지 않은 편지', '"읽고 나서 불태워도 좋다"로 시작한다']);
  if (S.pet) things.push(['고양이', '현관을 보고 앉아 있다']);
  if (S.emptyHouse) things.push(['본가', '마당의 풀이 무릎까지 자랐다']);
  return { route: SC.route(S), age: a, year: y, obit, words, things, ledger: yrs.map(([k, v]) => ({ name: k, years: v, share: v / total })), chron: S.chron, gone: S.people.filter(p => !p.alive && !p.lost && ['mother', 'father', 'partner', 'friend', 'sib', 'child', 'gran'].includes(p.role)).map(p => p.name).slice(-8), wed: wed.length, kids: kids.length };
}

/* ── 화면에 보여 줄 말 ── 숫자는 감추고 말로만 */
const words = (x, w) => w[clamp(Math.floor(x / 20), 0, 4)];
const level = x => clamp(Math.floor(x / 20), 0, 4) + 1; // 말과 같은 다섯 단계
const bodyWord = S => words(S.health, ['몹시 나쁘다', '자주 아프다', '무겁다', '괜찮다', '가뿐하다']);
const mindWord = S => words(S.mind, ['바닥이다', '지쳐 있다', '그저 그렇다', '편안하다', '환하다']);
const bondWord = p => words(p.c, ['멀다', '뜸하다', '그럭저럭', '가깝다', '아주 가깝다']);
const houseName = S => S.home ? S.home.name : !S.indep ? '부모님 집' : atParents(S) ? '본가의 내 방' : '빌린 방';
function scene(S) {
  const r = R.regions[S.region].name, p = partnerOf(S), ks = kidsHome(S), a = age(S);
  if (a < 3) return '모빌이 도는 천장. 아기 침대에서 올려다본 방'; if (S.age < april(S, 6)) return `${r}. 유치원 가방을 멘 ${S.name}`; { const x = S.school && SC.scene(S); if (x) return `${r}. ${x}`; }
  if (S.school && S.school.t === 'primary') return `${r}. 란도셀을 메고 걷는 ${S.name}`; if (S.school && S.school.t === 'middle') return `중학교 교실, 창가 자리의 ${S.name}`;
  if (S.school && S.school.t === 'high') return `고등학교 가는 길. 자전거를 탄 ${S.name}`; if (S.school && S.school.t === 'univ') return `${r}. 대학 정문 앞의 ${S.name}`; if (S.school) return `실습실의 ${S.name}`;
  if (S.ronin) return '입시 학원 자습실'; const home = houseName(S);
  if (ks.length) return `${r}, ${home}의 저녁 식탁. ${[p && p.wed ? p.name : null, ...ks.map(k => k.name)].filter(Boolean).join(', ')}`;
  if (a >= 80) return `${home}의 볕 드는 자리에 앉은 ${S.name}`; if (S.job && !S.job.part) return `${r}의 아침. ${josa(R.jobs[S.job.id].name, '이')} 된 ${S.name}`.replace(/(이|가) 된/, '');
  if (p && p.wed) return `${home}. ${S.name}${(S.name.charCodeAt(S.name.length - 1) - 0xAC00) % 28 ? '과' : '와'} ${p.name}`; return `${r}, ${home}. 창가의 ${S.name}`;
}

/* ── 소질 ── knack.js를 끼운다 */
const KN = (typeof KNACK !== 'undefined' ? KNACK : require('./knack.js')).make({ R, chance, weighted, josa, living, byC, partnerOf, crushes, age });
/* ── 학교 ── school.js를 끼운다 */
const SC = (typeof SCHOOLING !== 'undefined' ? SCHOOLING : require('./school.js')).make({ R, T, clamp, chance, pick, int, gauss, weighted, josa, fill, name, add, living, byC, partnerOf, crushes, age, ageOf, april, abil, edge, raise, logistic, ask, pair, kin, label, raiseCash, KN });
{
  const path = FORKS.path, go = RESOLVE.path;
  Object.assign(FORKS, SC.forks); Object.assign(RESOLVE, SC.resolve); Object.assign(STILL, SC.still); Object.assign(COND, SC.conds);
  FORKS.path = S => { const f = path(S); if (SC.reco(S) && !S.flags.failed) f.options.unshift({ id: 'reco', label: '특기 추천 입학', desc: `${T.clubs[S.sc.cl.id][0]}에서 남긴 이름으로 사립대학에 간다. 학비의 70%를 면제받는다.` }); return f; };
  RESOLVE.path = (S, o) => {
    if (o === 'reco') { S.ronin = false; S.flags.failed = 0; S.school = { t: 'univ', id: 'reco', until: S.age + 48 }; S.debt += (R.tuition.private.enter + R.tuition.private.year * 4) * 0.3 * [1, 0.5, 0][S.tier]; ask(S, 'leaveTown'); return { img: '이름과 부 이름이 나란히 적힌 합격증', text: '특기 추천으로 대학에 붙었다. 시험장 대신 체육관과 연습실에서 보낸 시간이 성적표를 대신했다.' }; }
    const was = S.debt, r = go(S, o); if (S.school && S.school.t === 'univ' && S.debt > was && S.tier < 2 && S.study >= SC.RULE.scholar.study) { S.debt = was + (S.debt - was) * 0.25; r.text += ' 성적 장학금을 받게 되었다. 갚지 않아도 되는 쪽이었다.'; } return r;
  };
}
/* ── 연애 ── romance.js를 끼운다 */
const LV = (typeof ROMANCE !== 'undefined' ? ROMANCE : require('./romance.js')).make({ R, clamp, chance, pick, int, weighted, josa, living, byC, partnerOf, crushes, age, abil, edge, raise, logistic, ask, pair, spark, SC });
{
  Object.assign(FORKS, LV.forks); Object.assign(RESOLVE, LV.resolve); Object.assign(STILL, LV.still);
  const fest = RESOLVE.fest, wed = RESOLVE.wedding;
  RESOLVE.fest = (S, o) => { const r = fest(S, o); LV.camp(S); return r; };
  RESOLVE.wedding = (S, o) => { const p = partnerOf(S), b = S.sc && S.sc.button, r = wed(S, o); if (r.text && p && p.wed && b && b.ok && b.pid === p.id) { p.c = Math.min(100, p.c + 10); S.mind += 6; r.text += ' 반지 상자 바닥에는 교복 단추 두 개가 들어 있었다.'; } return r; };
}
const API = { newLife, birthText, stageOf, turnMonths, slots, acts, plans, play, run, fork, choose, memorial, age, ageOf, won, josa, roleName, label, bodyWord, mindWord, bondWord, scene, houseName, onLeave, partnerOf, crushOf, hearts: LV.cards, face: LV.face, heartStage: LV.stage, knacks: KN.seen, board: SC.board, book: SC.book, season: SC.season, route: SC.route, hope, highborn, estate, wealth, trade, setAuto, buyRoom, sellRoom, living, byC, level, abilities, giftsOf, abil, bigAbil, ready };
root.SIM = API;
if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
