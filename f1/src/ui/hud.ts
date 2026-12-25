import type { Race, Entry, Mark } from '../sim/race';
import { TEAMS } from '../sim/people';
import { TYRE_COLOR } from '../render/carmodel';
import { T, clamp } from '../sim/tuning';
import type { Controls } from '../sim/car';

export const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!;
export const fmt = (t: number) => { if (!isFinite(t) || t <= 0) return '-'; const ms = Math.round(t * 1000), m = Math.floor(ms / 60000); return `${m}:${((ms % 60000) / 1000).toFixed(3).padStart(6, '0')}`; };
const text = (e: Element, s: string) => { if (e.textContent !== s) e.textContent = s; };

/** 중계 화면 같은 HUD. Race 의 상태를 읽기만 한다. */
export class Hud {
  private rows: HTMLLIElement[] = []; private rev: HTMLElement[] = []; private slow = 0; private g = $<HTMLCanvasElement>('#g').getContext('2d')!; private map = $<HTMLCanvasElement>('#map').getContext('2d')!; private bg: HTMLCanvasElement | null = null; private sc = 1; private ox = 0; private oy = 0; private secHold = 0; private trail: [number, number][] = [];
  full = true;
  constructor() { $('#rev').innerHTML = '<i></i>'.repeat(15); this.rev = [...$('#rev').children] as HTMLElement[]; }
  setup(race: Race) {
    const n = race.entries.length; $('#rows').innerHTML = Array.from({ length: n }, () => '<li><b></b><i></i><span class="n"></span><span class="gap"></span><span class="tag"></span><em class="ty"></em></li>').join(''); this.rows = [...$('#rows').children] as HTMLLIElement[];
    $('#tower').hidden = race.opt.mode === 'time'; $('#msg').innerHTML = ''; $('#mode').textContent = race.track.data.name; $('#lights').hidden = true; $('#pitBtns').hidden = $('#tyre').hidden = race.opt.mode === 'time'; $('#secs').querySelectorAll('i').forEach((e, i) => { e.className = ''; e.textContent = String(i + 1); });
    // 미니맵 바탕
    const { x, y } = race.track.data, x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), S = 360, k = (this.sc = (S - 44) / Math.max(x1 - x0, y1 - y0)); this.ox = (S - (x1 - x0) * k) / 2 - x0 * k; this.oy = (S + (y1 - y0) * k) / 2 + y0 * k;
    const c = (this.bg = document.createElement('canvas')); c.width = c.height = S; const g = c.getContext('2d')!; g.lineJoin = g.lineCap = 'round'; const path = (a: number, b: number) => { g.beginPath(); for (let i = a; i <= b; i++) { const q = ((i % x.length) + x.length) % x.length; g.lineTo(this.ox + x[q] * k, this.oy - y[q] * k); } };
    const N = x.length, sec = [0, ...race.track.data.sectors, 1]; path(0, N); g.strokeStyle = 'rgba(8,9,11,.85)'; g.lineWidth = 15; g.stroke(); ['#f4f5f7', '#b9bfcc', '#7f8696'].forEach((col, i) => { path(Math.floor(sec[i] * N), Math.floor(sec[i + 1] * N)); g.strokeStyle = col; g.lineWidth = 6.5; g.stroke(); });
    for (const z of race.track.data.drs) { const a = z.start * N, b = (z.end < z.start ? z.end + 1 : z.end) * N; path(Math.floor(a), Math.floor(b)); g.strokeStyle = '#2fe06b'; g.lineWidth = 6.5; g.stroke(); }
    path(-1, 1); g.strokeStyle = '#ff1e1e'; g.lineWidth = 13; g.stroke(); this.slow = 0;
  }
  say(s: string, cls = '', ms = 2600) { const d = document.createElement('div'); d.className = cls; d.textContent = s; const m = $('#msg'); m.append(d); while (m.children.length > 3) m.firstChild!.remove(); setTimeout(() => d.remove(), ms); }
  lights(n: number, show: boolean) { const l = $('#lights'); l.hidden = !show; [...l.children].forEach((e, i) => e.classList.toggle('on', i < n)); }
  sector(i: number, t: number, mark: Mark) { const e = $('#secs').children[i]; if (i === 0) [...$('#secs').children].forEach((q, k) => { q.className = ''; q.textContent = String(k + 1); }); e.className = mark; e.textContent = t.toFixed(3); this.secHold = 3; }
  lapDone(e: Entry, valid: boolean, mark: Mark) { const l = $('#last'); l.textContent = fmt(e.last); l.className = valid ? mark : 'bad'; }

  update(race: Race, u: Controls, dt: number) {
    const e = race.player, c = e.car, kmh = Math.max(0, Math.round(Math.abs(c.kmh)));
    text($('#kmh'), String(kmh)); text($('#gear'), race.phase !== 'race' ? 'N' : c.vx < -0.5 ? 'R' : String(c.gear)); const lit = clamp((c.rpm - 6500) / (T.car.rpmShift - 6500), 0, 1) * 15; this.rev.forEach((q, i) => q.classList.toggle('on', i < lit));
    const hand = race.phase === 'race' && race.player.env.gear !== 'auto', ad = hand ? c.advice : 0, box = $('#gbox'); // 직접 바꿀 때만 언제 바꾸면 좋은지 알려 준다
    box.classList.toggle('up', ad > 0); box.classList.toggle('dn', ad < 0 && u.throttle > 0.3 || c.ask < 0); box.classList.toggle('wait', c.ask !== 0); this.rev.forEach((q) => q.classList.toggle('flash', hand && ad > 0));
    ($('.thr i')).style.transform = `scaleX(${u.throttle.toFixed(2)})`; ($('.brk i')).style.transform = `scaleX(${u.brake.toFixed(2)})`; ($('#bat i')).style.transform = `scaleX(${(c.battery / T.ers.store).toFixed(3)})`; $('#ers').classList.toggle('on', c.ersOn); $('#drs').className = c.drsOpen ? 'on' : e.drsOk ? 'ok' : '';
    const running = e.lap > 0 && !e.finish; text($('#cur'), race.phase !== 'race' ? '0:00.000' : running ? fmt(race.time - e.lapStart) : e.finish ? fmt(e.last) : fmt(race.time)); text($('#lapState'), e.finish ? '완주' : !running ? '출발 구간' : e.lapValid ? '이번 랩' : '이번 랩 (무효)'); $('#timing').classList.toggle('bad', running && !e.lapValid);
    const still = Math.abs(c.vx) < 0.5; this.gforce(still ? 0 : c.ay / 9.81, still ? 0 : c.ax / 9.81); this.minimap(race); void this.secHold; this.slow -= dt; if (this.slow > 0) return; this.slow = 0.12;
    text($('#best'), fmt(e.best)); text($('#fast'), fmt(race.bestLap)); const life = Math.max(0, 1 - c.wear); text($('#life'), `${Math.round(life * 100)}%`); $('#tyre').style.setProperty('--c', TYRE_COLOR[c.compound]); text($('#comp b'), c.compound); $('#wear').setAttribute('stroke-dashoffset', String(100 - life * 100)); document.querySelectorAll<HTMLElement>('#pitBtns button').forEach((b) => b.classList.toggle('on', e.pitCall === b.dataset.pit));
    text($('#lap'), race.opt.mode === 'time' ? '타임 어택' : `랩 ${clamp(e.lap, 1, race.opt.laps)}/${race.opt.laps}`); if (race.opt.mode === 'time') return;
    // 타워: 좁은 화면에서는 선두 셋과 내 주변만
    const small = document.body.classList.contains('touch') || innerHeight < 560 || !this.full, me = e.pos; race.order.forEach((o, i) => {
      const li = this.rows[i]; li.hidden = small && !(i < 3 || Math.abs(i + 1 - me) < 2 || (me < 4 && i < 6)); if (li.hidden) return; const [p, bar, n, gap, tag, ty] = li.children as unknown as HTMLElement[]; li.className = o.player ? 'me' : ''; text(p, String(o.pos)); bar.style.setProperty('--t', TEAMS[o.who.team].base); text(n, o.who.code);
      const back = race.order[0].prog - o.prog; text(gap, i === 0 ? (o.finish ? '완주' : '선두') : o.pit !== 'none' ? '' : back > race.track.L * 1.0 && !o.finish ? `+${Math.floor(back / race.track.L)}랩` : `+${o.gapLeader.toFixed(o.gapLeader < 100 ? 3 : 1)}`);
      const T2 = o.pit !== 'none' ? ['pit', '피트'] : o.car.drsOpen ? ['drs', 'DRS'] : o.penalty ? ['pen', `+${o.penalty}`] : ['', '']; tag.className = T2[0] ? `tag ${T2[0]}` : ''; text(tag, T2[1]); ty.style.setProperty('--c', TYRE_COLOR[o.car.compound]); text(ty, o.car.compound);
    });
  }
  private gforce(lat: number, lon: number) {
    const g = this.g; g.clearRect(0, 0, 136, 136); g.strokeStyle = '#3a3e49'; g.lineWidth = 2; for (const r of [30, 60]) { g.beginPath(); g.arc(68, 68, r, 0, 7); g.stroke(); } this.trail.push([68 + clamp(lat / 5.5, -1, 1) * 60, 68 - clamp(lon / 5.5, -1, 1) * 60]); if (this.trail.length > 16) this.trail.shift();
    this.trail.forEach(([x, y], i) => { g.fillStyle = `rgba(255,212,0,${(i / 16) ** 2})`; g.beginPath(); g.arc(x, y, i === this.trail.length - 1 ? 8 : 4, 0, 7); g.fill(); }); g.fillStyle = '#a3a8b4'; g.font = '700 20px "Titillium Web"'; g.textAlign = 'right'; g.fillText(`${Math.hypot(lat, lon).toFixed(1)}G`, 134, 132);
  }
  private minimap(race: Race) {
    const g = this.map; g.clearRect(0, 0, 360, 360); if (this.bg) g.drawImage(this.bg, 0, 0); const dot = (e: Entry, r: number, ring: string) => { const x = this.ox + e.car.x * this.sc, y = this.oy - e.car.y * this.sc; g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.fillStyle = ring; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = TEAMS[e.who.team].base; g.fill(); };
    for (const e of race.entries) if (!e.player) dot(e, 6, '#0d0e11'); dot(race.player, 9, '#ffffff');
  }
}
