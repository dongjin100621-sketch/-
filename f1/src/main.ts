import '@fontsource/titillium-web/latin-400.css';
import '@fontsource/titillium-web/latin-700.css';
import '@fontsource/titillium-web/latin-700-italic.css';
import './ui/style.css';
import { Track, type TrackData } from './sim/track';
import { Race, type Entry, type RaceEvent } from './sim/race';
import { PEOPLE, TEAMS } from './sim/people';
import { T, type Compound } from './sim/tuning';
import { idle, type Controls } from './sim/car';
import { View, CAMS } from './render/view';
import { Input, type Action } from './input';
import { Sound } from './audio/sound';
import { Hud, $, fmt } from './ui/hud';
import { Menu, setup, saveSetup, GEARS } from './ui/menu';
import { LocalRecords, type Ghost } from './records';

const STEP = 1 / 120, IDS = ['monza', 'silverstone', 'spa', 'monaco'];
const rec = new LocalRecords(), view = new View($<HTMLCanvasElement>('#cv')), input = new Input(), sound = new Sound(), hud = new Hud();
const tracks = new Map<string, Track>(); let menu: Menu, race: Race | null = null, shown = '', screen: 'load' | 'menu' | 'race' = 'load', paused = false, acc = 0, last = 0, clock = 0, controls: Controls = idle(), wait = 0, resultAt = 0, hinted = false;
let ghost: Ghost | null = null, tape: number[] = [], tapeT = 0;
sound.volume = setup.volume;
const isTouch = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('touch', isTouch); input.bindTouch($('#touch'));

const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const busy = async (f: () => void) => { $('#load').classList.remove('off'); await frame(); await frame(); f(); await frame(); $('#load').classList.add('off'); };
const go = (s: typeof screen) => { screen = s; document.body.dataset.screen = s; $('#hud').hidden = s !== 'race'; input.active = s === 'race'; };

/** 메뉴 배경에 세워 둘 차 한 대짜리 경기 */
function preview() { const r = new Race(tracks.get(setup.track)!, { ...options(), mode: 'time' }, PEOPLE); view.setCars(r.entries); }
const options = () => ({ mode: setup.mode, laps: setup.laps, difficulty: setup.difficulty, gridPos: setup.gridPos, compound: setup.compound, team: setup.team, seed: (Date.now() & 0xffffff) | 1, assists: { ...setup.assists } });
function world() { if (shown !== setup.track) { shown = setup.track; view.setTrack(tracks.get(shown)!); } }

function start() {
  sound.start(); (document.activeElement as HTMLElement)?.blur(); closeModal();
  void busy(() => {
    world(); race = new Race(tracks.get(setup.track)!, options(), PEOPLE); view.setCars(race.entries); view.setGhost(null); view.showLine = setup.assists.line; hud.setup(race); input.clear(); acc = 0; wait = 1.6; resultAt = 0; paused = false; tape = []; tapeT = 0; controls = idle(); view.cut();
    ghost = setup.mode === 'time' ? rec.ghost(setup.track) : null; if (ghost) view.setGhost(setup.team); go('race'); gearUi(); hinted = false; if (setup.mode === 'race') hud.say('신호가 꺼지기 전에 가속하면 조기 출발이야', '', 4200); else hud.say('출발선을 지나면 기록을 잰다', '', 3000);
  });
}
function toMenu() { closeModal(); race = null; view.setGhost(null); preview(); menu.draw(); go('menu'); }

// ── 창: 일시 정지와 결과 ──
function modal(html: string) { const m = $('#modal'); m.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; m.querySelector<HTMLElement>('.go')?.focus(); }
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
function pause(on: boolean) {
  if (screen !== 'race' || resultAt < 0) return; paused = on; input.clear(); if (!on) { closeModal(); (document.activeElement as HTMLElement)?.blur(); return; }
  modal(`<h2>잠깐 멈춤</h2><p>${race!.track.data.name}, ${setup.mode === 'time' ? '타임 어택' : `${setup.laps}랩 레이스`}</p><div class="set"><label>소리 크기<input id="vol" type="range" min="0" max="1" step="0.05" value="${sound.volume}"></label><div class="row"><span>화질</span><div class="seg"><button aria-checked="${view.quality === 'high'}" data-ql="high">높음</button><button aria-checked="${view.quality === 'low'}" data-ql="low">가볍게</button></div></div></div><div class="acts"><button class="go" id="mResume">계속</button><button id="mAgain">다시 시작</button><button id="mMenu">메뉴로</button></div>`);
  $('#vol').oninput = (e) => { sound.volume = setup.volume = Number((e.target as HTMLInputElement).value); saveSetup(); }; $('#modal').querySelectorAll<HTMLElement>('[data-ql]').forEach((b) => (b.onclick = () => { setup.quality = b.dataset.ql as 'high'; saveSetup(); view.setQuality(setup.quality); $('#modal').querySelectorAll('[data-ql]').forEach((q) => q.setAttribute('aria-checked', String(q === b))); }));
  $('#mResume').onclick = () => pause(false); $('#mAgain').onclick = start; $('#mMenu').onclick = toMenu;
}
function results() {
  const r = race!, p = r.player; resultAt = -1;
  const rows = () => r.order.map((e, i) => `<tr class="${e.player ? 'me' : ''}"><td>${i + 1}</td><td><i style="background:${TEAMS[e.who.team].base}"></i>${e.who.name}</td><td>${e.used.join(' ')}</td><td>${e.finish ? (i === 0 ? fmt(e.finish + e.penalty) : e.done < r.order[0].done ? `+${r.order[0].done - e.done}랩` : `+${e.gapLeader.toFixed(3)}`) : '주행 중'}</td><td>${e.penalty ? `+${e.penalty}초` : ''}</td><td>${fmt(e.best)}</td></tr>`).join('');
  modal(`<h2 id="rTitle"></h2><p id="rSub"></p><table><thead><tr><th></th><th>선수</th><th>타이어</th><th>기록</th><th>벌점</th><th>최고 랩</th></tr></thead><tbody id="rRows"></tbody></table><div class="acts"><button class="go" id="mAgain">한 번 더</button><button id="mMenu">메뉴로</button></div>`);
  $('#mAgain').onclick = start; $('#mMenu').onclick = toMenu;
  const fill = () => { if (!$('#rRows') || race !== r) return; $('#rTitle').textContent = p.pos === 1 ? '우승!' : `${p.pos}위로 완주`; const d = p.id + 1 - p.pos; $('#rSub').textContent = `${p.id + 1}번 그리드에서 출발해 ${d > 0 ? `${d}자리 올라왔어` : d < 0 ? `${-d}자리 내려갔어` : '자리를 지켰어'}. 가장 빠른 랩: ${r.fastest ? `${r.fastest.who.name} ${fmt(r.bestLap)}` : '없음'}`; $('#rRows').innerHTML = rows(); if (!r.entries.every((e) => e.finish)) setTimeout(fill, 700); }; fill();
}

// ── 경기 사건 → 화면·소리 ──
function handle(ev: RaceEvent, r: Race) {
  const p = r.player, mine = 'who' in ev && ev.who === p;
  switch (ev.type) {
    case 'light': hud.lights(ev.n, true); sound.beep(440, 0.16); break;
    case 'go': hud.lights(0, true); setTimeout(() => hud.lights(0, false), 500); sound.beep(880, 0.5); break;
    case 'stuck': hud.say(isTouch ? '복귀 버튼을 누르면 트랙으로 돌아가' : 'R 키를 누르면 트랙으로 돌아가', 'bad', 3000); break;
    case 'contact': if (ev.speed > 6) hud.say(`${ev.other.who.name}: 접촉`, 'bad', 1600); navigator.getGamepads?.()?.find((g) => g?.connected)?.vibrationActuator?.playEffect('dual-rumble', { duration: 180, strongMagnitude: Math.min(1, ev.speed / 12), weakMagnitude: 0.4 }).catch(() => {}); break;
    case 'react': hud.say(`반응 ${ev.t.toFixed(3)}초`, ev.t < 0.25 ? 'good' : '', 2200); break;
    case 'penalty': if (mine) { hud.say(`${ev.why}: +${ev.sec}초`, 'bad', 4000); sound.beep(220, 0.4); } break;
    case 'sector': if (mine) hud.sector(ev.i, ev.t, ev.mark); break;
    case 'limits': if (mine) hud.say(r.opt.mode === 'time' ? '트랙 리밋: 이번 랩은 무효' : `트랙 리밋 ${Math.min(ev.count, T.rules.trackLimitWarnings)}/${T.rules.trackLimitWarnings}: 이번 랩은 무효`, 'bad'); break;
    case 'drs': if (ev.on) { hud.say('DRS 사용 가능', 'good', 1500); sound.beep(1320, 0.08, 0.14); } break;
    case 'pit': if (ev.what === 'go') view.setTyre(ev.who); if (mine) { if (ev.what === 'in') hud.say(`피트 레인: ${T.rules.pitLimitKmh} km/h 제한`); if (ev.what === 'box') { hud.say(`타이어 교체 ${ev.t!.toFixed(1)}초`, '', 2500); sound.gun(); } if (ev.what === 'go') hud.say('출발!', 'good', 1200); } break;
    case 'lap': if (mine) { hud.lapDone(p, ev.valid, ev.mark); if (ev.valid) { const n = rec.add(r.track.data.id, { t: ev.t, tyre: p.car.compound, team: setup.team, at: Date.now() }); if (n === 0) hud.say(`${r.track.data.name} 새 기록 ${fmt(ev.t)}`, 'purple', 4000); } lapTape(ev.t, ev.valid); if (!p.finish && r.opt.mode === 'race' && p.lap === r.opt.laps) setTimeout(() => hud.say('마지막 랩', '', 2500), 300); } break;
    case 'fastest': if (!mine && r.time > 90) hud.say(`가장 빠른 랩: ${ev.who.who.name} ${fmt(ev.t)}`, 'purple'); break;
    case 'finish': if (mine) { hud.say(p.pos === 1 ? '우승!' : `${p.pos}위 완주`, 'big purple', 4000); resultAt = clock + 3; } break;
  }
}
function lapTape(t: number, valid: boolean) { if (setup.mode !== 'time') return; if (valid && (!ghost || t < ghost.t) && tape.length > 30) { ghost = { t, step: 0.1, data: tape }; rec.saveGhost(setup.track, ghost); view.setGhost(setup.team); } }
function ghostStep(r: Race) {
  if (setup.mode !== 'time') return; const p = r.player, t = r.time - p.lapStart; if (p.lap < 1) return; if (t < tapeT) { tape = []; tapeT = 0; }
  while (t >= tapeT) { tape.push(+p.car.x.toFixed(2), +p.car.y.toFixed(2), +p.car.yaw.toFixed(3)); tapeT += 0.1; }
  if (ghost) { const u = t / ghost.step, i = Math.floor(u) * 3, d = ghost.data, a = u % 1; if (i + 5 < d.length) { let dy = d[i + 5] - d[i + 2]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); view.ghostAt({ x: d[i] + (d[i + 3] - d[i]) * a, y: d[i + 1] + (d[i + 4] - d[i + 1]) * a, yaw: d[i + 2] + dy * a }, r.track); } else view.ghostAt(null, r.track); }
}

input.on = (a: Action) => {
  if (screen !== 'race' || !race) return; if (a === 'pause') return pause(!paused); if (paused) return;
  if (a === 'cam') { const i = CAMS.findIndex((c) => c.id === view.cam); const c = CAMS[(i + 1) % CAMS.length]; view.cam = c.id; view.cut(); hud.say(`${c.name} 시점`, '', 900); }
  if (a === 'gear') { const g = GEARS[(GEARS.findIndex(([m]) => m === setup.assists.gear) + 1) % GEARS.length]; setup.assists = { ...setup.assists, gear: g[0] }; setup.preset = 'own'; race.opt.assists.gear = g[0]; saveSetup(); gearUi(); hud.say(`변속: ${g[1]}`, '', 1400); }
  if (a === 'reset') race.reset(race.player); if (a === 'mute') { sound.muted = !sound.muted; hud.say(sound.muted ? '소리 끔' : '소리 켬', '', 900); } if (a === 'tower') hud.full = !hud.full; if (a.startsWith('pit')) pit(a.slice(3) as Compound);
};
function gearUi() { document.body.dataset.gear = setup.assists.gear; $('#qGear').textContent = GEARS.find(([m]) => m === setup.assists.gear)![1]; }
function pit(c: Compound) { const p = race?.player; if (!p || race!.opt.mode !== 'race' || p.pit !== 'none' || p.finish) return; race!.callPit(c); hud.say(p.pitCall ? `이번 랩에 피트: ${T.tyre.compounds[c].name}` : '피트 취소', '', 1600); }
document.querySelectorAll<HTMLElement>('#pitBtns button').forEach((b) => (b.onclick = () => { pit(b.dataset.pit as Compound); b.blur(); })); document.querySelectorAll<HTMLElement>('#quick button').forEach((b) => (b.onclick = () => { input.on(b.dataset.q as Action); b.blur(); }));
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'race' && !paused && resultAt >= 0) pause(true); });

function loop(now: number) {
  requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; clock += dt;
  if (screen === 'menu') { view.showroom(tracks.get(setup.track)!, clock, dt, Math.min(580, innerWidth * 0.48) / 2); sound.update(null as never, null as never, 0, false); return; }
  if (screen !== 'race' || !race) return; const r = race;
  if (!paused) {
    if (wait > 0) { wait -= dt; if (wait <= 0 && r.phase === 'grid') { r.startLights(); if (r.opt.mode === 'race') hud.lights(0, true); } }
    acc += dt; let n = 0;
    while (acc >= STEP && n++ < 14) { acc -= STEP; controls = input.read(STEP, r.player.car.v); if (!hinted && setup.assists.gear === 'auto' && (controls.gearUp || controls.gearDown)) { hinted = true; hud.say('지금은 자동 변속이야. T 키로 바꿀 수 있어', '', 3000); } for (const e of r.entries) { const q = view.prev.get(e.id) ?? view.prev.set(e.id, { x: 0, y: 0, yaw: 0 }).get(e.id)!; q.x = e.car.x; q.y = e.car.y; q.yaw = e.car.yaw; } r.update(STEP, controls); for (const ev of r.events) handle(ev, r); r.events.length = 0; ghostStep(r); }
    if (n >= 14) acc = 0; view.lookBack = input.look; if (resultAt > 0 && clock > resultAt) results();
  }
  const p: Entry = r.player, u = p.finish || p.pit !== 'none' ? { ...controls, throttle: p.car.ax > 0.5 ? 1 : 0, brake: p.car.ax < -3 ? 1 : 0 } : controls;
  view.frame(r, dt, acc / STEP, p, paused); hud.update(r, u, dt); sound.update(r, p, u.throttle, !paused);
}

async function boot() {
  const data = await Promise.all(IDS.map((id) => fetch(`${import.meta.env.BASE_URL}tracks/${id}.json`).then((r) => { if (!r.ok) throw new Error(`서킷 자료를 받지 못했어 (${id}, ${r.status})`); return r.json() as Promise<TrackData>; }))); data.forEach((d) => tracks.set(d.id, new Track(d))); if (!tracks.has(setup.track)) setup.track = 'monza';
  await Promise.race([document.fonts.load('italic 700 40px "Titillium Web"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  if (isTouch && setup.quality === 'high' && !localStorage.getItem('f1-setup')) setup.quality = 'low'; view.setQuality(setup.quality); menu = new Menu(data, rec); world(); preview(); go('menu');
  menu.onTrack = () => void busy(() => { world(); preview(); }); menu.onTeam = preview; menu.onStart = start; requestAnimationFrame(loop); await frame(); $('#load').classList.add('off');
}
boot().catch((e) => { console.error(e); $('#load p').textContent = `열지 못했어: ${(e as Error).message}`; });
// 시험·도구용 창구 (tools/shot.mjs, tools/flow.mjs, tools/export_unreal.mjs)
Object.assign(window, { __f1: { get race() { return race; }, view, input, setup, start, tracks } });
