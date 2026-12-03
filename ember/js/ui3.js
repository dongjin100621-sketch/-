/* 변경의 불씨 — 화면 확장(3판): 새 체계의 도구·살펴보기 줄·경고.
   UI.TOOLS(그룹: orders·zones) / UI.TILE_INFO / UI.ALERTS 에 등록한다. */
(function () {
'use strict';
const G = globalThis.G, UI = G.UI;
const first = n => n.split(' ')[0];

/* ───────────── 환경 도구 ───────────── */
const T = UI.TOOLS;
T.homeAdd = { group: 'zones', label: '🏠 집 구역 +', desc: '청소·소방·자동 지붕이 미치는 범위를 넓힌다', overlay: 'home',
  can: i => !G.S.home[i] && !G.S.rock[i], apply: i => { G.S.home[i] = 1; } };
T.homeDel = { group: 'zones', label: '🏚 집 구역 −', desc: '집 구역에서 뺀다', overlay: 'home',
  can: i => !!G.S.home[i], apply: i => { G.S.home[i] = 0; } };
T.roofBuild = { group: 'zones', label: '⌂ 지붕 짓기', desc: '벽·바위 6칸 안에서만 받칠 수 있다', overlay: 'roof',
  can: i => !G.S.roof[i] && !G.S.rock[i] && G.S.rdes[i] !== 1, apply: i => { G.S.rdes[i] = 1; } };
T.roofRemove = { group: 'zones', label: '✕ 지붕 걷기', desc: '지은 지붕·얇은 바위 지붕을 걷는다(두꺼운 산 지붕은 불가)', overlay: 'roof',
  can: i => (G.S.roof[i] === 1 || G.S.roof[i] === 2) && G.S.rdes[i] !== 2, apply: i => { G.S.rdes[i] = 2; } };
T.roofCancel = { group: 'zones', label: '↺ 지붕 지정 취소', desc: '지붕 짓기·걷기 지정을 지운다', overlay: 'roof',
  can: i => !!G.S.rdes[i], apply: i => { G.S.rdes[i] = 0; } };

/* 겹쳐 보기 단추(누를 때마다 켜고 끔) */
const OV = [['roof', '🏠 지붕 보기', '지은 지붕·얇은/두꺼운 바위 지붕'], ['home', '🔵 집 구역 보기', '집 구역 범위'], ['beauty', '🌸 아름다움 보기', '칸별 아름다움(초록 좋음/빨강 나쁨)'], ['light', '💡 빛 보기', '어두운 곳은 작업이 느려지고 기분이 나빠진다'], ['temp', '🌡 온도 보기', '파랑 추움 · 빨강 더움']];
for (const [k, label, desc] of OV) T['ov_' + k] = { group: 'zones', label, desc, toggle: () => UI.overlay === k, click: () => { UI.overlay = UI.overlay === k ? null : k; } };

/* ───────────── 칸 살펴보기 ───────────── */
UI.TILE_INFO.push(function (i) {
  const S = G.S; if (!S.envReady) return '';
  const rf = S.roof[i], rn = rf ? G.ROOF[rf] : '지붕 없음';
  const lt = G.lightAt(i), b = G.tileBeauty(i);
  let h = `<p class="small">${rn}${S.rdes[i] === 1 ? ' (지붕 짓기 지정)' : S.rdes[i] === 2 ? ' (지붕 걷기 지정)' : ''} · 빛 ${Math.round(lt * 100)}%${lt < 0.3 ? ' <span class="bad">어두움</span>' : ''} · 아름다움 ${b > 0 ? '+' : ''}${Math.round(b * 10) / 10}${S.home[i] ? ' · 집 구역' : ''}</p>`;
  if (S.filth[i]) h += `<p class="small warn">${G.FILTH[S.filthT[i]].name} ×${S.filth[i]}</p>`;
  if (S.fires.has(i)) h += `<p class="small bad">🔥 불타는 중 (세기 ${Math.round(S.fires.get(i) * 100)}%)</p>`;
  return h;
});

/* ───────────── 경고 ───────────── */
UI.ALERTS.push(function (out, S) {
  if (!S.fires || !S.fires.size) return;
  let home = 0, at = -1; for (const i of S.fires.keys()) if (S.home[i]) { home++; if (at < 0) at = i; }
  if (home) out.unshift({ cls: 'danger', t: `🔥 화재 ${home}칸`, at, tip: '작업 → 소방 우선순위가 있는 정착민이 끄러 갑니다.' });
});
UI.ALERTS.push(function (out, S, cs) {
  if (!S.envReady) return;
  const dark = cs.filter(p => !p.down && p.job && p.working != null && G.lightAt(G.ptile(p)) < 0.3);
  if (dark.length) out.push({ cls: 'dim', t: `어둠 속 작업 ${dark.length}명(느림)`, pid: dark[0].id, tip: '횃불·마력등을 세우세요.' });
});
})();
