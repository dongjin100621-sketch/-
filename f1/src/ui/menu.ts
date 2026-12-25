import type { TrackData } from '../sim/track';
import type { Mode, Assists } from '../sim/race';
import type { GearMode } from '../sim/car';
import type { Compound, Difficulty } from '../sim/tuning';
import { COMPOUNDS, T } from '../sim/tuning';
import { TEAMS, PEOPLE } from '../sim/people';
import { TYRE_COLOR } from '../render/carmodel';
import type { RecordStore } from '../records';
import { load, put } from '../records';
import { $, fmt } from './hud';

export interface Setup { track: string; mode: Mode; laps: number; difficulty: Difficulty; gridPos: number; compound: Compound; team: number; preset: 'easy' | 'normal' | 'pro' | 'own'; assists: Assists; volume: number; quality: 'high' | 'low' }
export const PRESET: Record<'easy' | 'normal' | 'pro', Assists> = {
  easy: { line: true, steer: 0.75, brake: true, tc: true, abs: true, gear: 'auto', pit: true },
  normal: { line: true, steer: 0.35, brake: false, tc: true, abs: true, gear: 'auto', pit: true },
  pro: { line: false, steer: 0, brake: false, tc: false, abs: false, gear: 'manual', pit: false },
};
const DEF: Setup = { track: 'monza', mode: 'race', laps: 5, difficulty: 'normal', gridPos: 10, compound: 'S', team: 9, preset: 'easy', assists: PRESET.easy, volume: 0.7, quality: 'high' };
export const setup: Setup = { ...DEF, ...load<Partial<Setup>>('f1-setup', {}) };
// 예전 저장분에는 자동 변속 켬/끔만 있다
if (!setup.assists.gear) setup.assists = { ...setup.assists, gear: (setup.assists as unknown as { autoGear?: boolean }).autoGear === false ? 'manual' : 'auto' };
export const GEARS: [GearMode, string][] = [['auto', '자동'], ['semi', '반자동'], ['manual', '수동']];
export const saveSetup = () => put('f1-setup', setup);

export class Menu {
  onTrack: (id: string) => void = () => {}; onTeam: () => void = () => {}; onStart: () => void = () => {};
  constructor(private tracks: TrackData[], private rec: RecordStore) { this.draw(); }
  private shape(t: TrackData) { const x0 = Math.min(...t.x), x1 = Math.max(...t.x), y0 = Math.min(...t.y), y1 = Math.max(...t.y), k = Math.min(84 / (x1 - x0), 72 / (y1 - y0)), ox = (92 - (x1 - x0) * k) / 2, oy = (80 - (y1 - y0) * k) / 2; let d = ''; for (let i = 0; i < t.x.length; i += 6) d += `${d ? 'L' : 'M'}${(ox + (t.x[i] - x0) * k).toFixed(1)} ${(oy + (y1 - t.y[i]) * k).toFixed(1)}`; return `<svg viewBox="0 0 92 80" aria-hidden="true"><path d="${d}Z"/></svg>`; }
  draw() {
    const s = setup, seg = <V>(key: string, opts: [V, string][], cur: V) => `<div class="seg" role="radiogroup">${opts.map(([v, n]) => `<button role="radio" aria-checked="${v === cur}" data-k="${key}" data-v="${v}">${n}</button>`).join('')}</div>`;
    const tyre = (c: Compound) => `<i style="border-color:${TYRE_COLOR[c]}"></i>${T.tyre.compounds[c].name}`, time = s.mode === 'time', me = PEOPLE[s.team * 2], a = s.assists;
    const y = $('#menu').scrollTop;
    $('#menu').innerHTML = `<header><div class="five">${'<i></i>'.repeat(5)}</div><h1>라이츠 아웃</h1><p>실제 서킷 데이터로 달리는 3D F1 레이싱</p></header>
      <div class="circuits" role="radiogroup" aria-label="서킷">${this.tracks.map((t) => { const b = this.rec.top(t.id)[0]; return `<button role="radio" aria-checked="${t.id === s.track}" data-k="track" data-v="${t.id}"><span><b>${t.name}</b><small>${t.country}, ${(t.length / 1000).toFixed(3)} km</small><em>${b ? fmt(b.t) : ''}</em></span>${this.shape(t)}</button>`; }).join('')}</div>
      <div class="row"><span>모드</span>${seg('mode', [['race', '레이스'], ['time', '타임 어택']], s.mode)}</div>
      ${time ? '' : `<div class="row"><span>랩</span>${seg('laps', [[3, '3'], [5, '5'], [10, '10'], [20, '20']], s.laps)}</div>
      <div class="row"><span>상대</span>${seg<Difficulty>('difficulty', [['easy', '느긋하게'], ['normal', '팽팽하게'], ['hard', '거칠게']], s.difficulty)}</div>
      <div class="row"><span>출발 순위</span>${seg('gridPos', [[1, '1번'], [5, '5번'], [10, '10번'], [20, '20번']], s.gridPos)}</div>`}
      <div class="row"><span>타이어</span>${seg('compound', COMPOUNDS.map((c) => [c, tyre(c)] as [Compound, string]), s.compound)}</div>
      <div class="row"><span>팀</span><div class="teams" role="radiogroup">${TEAMS.map((t, i) => `<button role="radio" aria-label="${t.name}" title="${t.name}" aria-checked="${i === s.team}" data-k="team" data-v="${i}" style="background:${t.base};--a:${t.accent}"></button>`).join('')}</div></div>
      <p class="note">${TEAMS[s.team].name}, ${me.name} ${me.num}번</p>
      <div class="row"><span>보조</span>${seg('preset', [['easy', '많이'], ['normal', '조금'], ['pro', '없음']], s.preset as string)}</div>
      <div class="checks">${([['line', '레코드 라인'], ['steer', '조향'], ['brake', '제동'], ['tc', '구동력 제어'], ['abs', 'ABS'], ['pit', '피트 자동 주행']] as [Exclude<keyof Assists, 'gear'>, string][]).map(([k, n]) => `<label><input type="checkbox" data-a="${k}" ${a[k] ? 'checked' : ''}>${n}</label>`).join('')}</div>
      <div class="row"><span>변속</span>${seg('gear', GEARS, a.gear)}</div>
      <p class="note">${{ auto: '차가 알아서 바꿔. 운전에만 집중하면 돼.', semi: 'E, Q로 직접 바꿔. 놓치면 차가 대신 바꿔 줘.', manual: '전부 직접 바꿔. 한계 회전수를 넘기면 힘이 끊겨.' }[a.gear]}</p>
      <button class="go" id="go">${time ? '기록에 도전' : '그리드로'}</button>
      <details><summary>조작법과 출처</summary><div class="keys"><kbd>↑ ↓ / W S</kbd><span>가속, 제동</span><kbd>← → / A D</kbd><span>조향</span><kbd>Space</kbd><span>DRS 열기</span><kbd>Shift</kbd><span>ERS 쓰기(누르는 동안)</span><kbd>1 2 3</kbd><span>피트 요청(S M H)</span><kbd>E Q</kbd><span>기어 올림, 내림</span><kbd>T</kbd><span>변속 방식 바꾸기</span><kbd>C</kbd><span>시점</span><kbd>B</kbd><span>뒤 보기</span><kbd>R</kbd><span>트랙으로 복귀</span><kbd>M</kbd><span>소리 끄기</span></div>
      <p>게임패드: 왼쪽 스틱 조향, RT 가속, LT 제동, A ERS, X DRS, Y 시점, RB·LB 기어 올림·내림, 왼쪽 스틱 누르기 변속 방식, 십자키 왼쪽·위·오른쪽 피트 S·M·H.</p>
      <p class="src">서킷 중심선과 도로 폭: <a href="https://github.com/TUMFTM/racetrack-database">TUMFTM racetrack-database</a> (LGPL-3.0, © OpenStreetMap contributors). 위치 정렬과 모나코: <a href="https://github.com/bacinger/f1-circuits">bacinger/f1-circuits</a> (MIT). 고도: Terrain Tiles (Mapzen, AWS). 도로 폭은 게임용으로 넓혔고, 팀과 선수는 모두 가상이다. Formula 1과 관계없는 팬 제작물이다.</p></details>`;
    $('#menu').scrollTop = y;
    $('#menu').querySelectorAll<HTMLElement>('[data-k]').forEach((b) => (b.onclick = () => this.pick(b.dataset.k!, b.dataset.v!)));
    $('#menu').querySelectorAll<HTMLInputElement>('[data-a]').forEach((b) => (b.onchange = () => { const k = b.dataset.a as Exclude<keyof Assists, 'gear'>, A = { ...setup.assists }; if (k === 'steer') A.steer = b.checked ? 0.55 : 0; else A[k] = b.checked; setup.assists = A; setup.preset = 'own'; saveSetup(); this.draw(); }));
    $('#go').onclick = () => this.onStart(); const five = [...$('#menu .five').children]; $('#go').onpointerenter = () => five.forEach((q, i) => setTimeout(() => $('#go').matches(':hover') && q.classList.add('on'), i * 90)); $('#go').onpointerleave = () => five.forEach((q) => q.classList.remove('on'));
  }
  private pick(k: string, v: string) {
    const s = setup as unknown as Record<string, unknown>, old = s[k]; if (k === 'gear') { setup.assists = { ...setup.assists, gear: v as GearMode }; setup.preset = 'own'; } else s[k] = ['laps', 'gridPos', 'team'].includes(k) ? Number(v) : v; if (k === 'preset') setup.assists = { ...PRESET[v as 'easy'] }; saveSetup(); this.draw(); $(`#menu [data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true });
    if (old !== s[k]) { if (k === 'track') this.onTrack(v); if (k === 'team' || k === 'compound') this.onTeam(); }
  }
}
