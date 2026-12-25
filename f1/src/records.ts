import type { Compound } from './sim/tuning';
export interface Lap { t: number; tyre: Compound; team: number; at: number }
export interface Ghost { t: number; step: number; data: number[] }
/** 리더보드 저장소. 온라인 순위표를 붙이려면 이 인터페이스를 Supabase/Firebase 로 구현해 갈아 끼운다. */
export interface RecordStore { top(track: string): Lap[]; add(track: string, lap: Lap): number; ghost(track: string): Ghost | null; saveGhost(track: string, g: Ghost): void }
const get = <V>(k: string, d: V): V => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d; } catch { return d; } };
export const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 공간이 없으면 이번 판만 */ } };
export class LocalRecords implements RecordStore {
  top(id: string) { return get<Lap[]>(`f1-laps-${id}`, []); }
  add(id: string, lap: Lap) { const l = [...this.top(id), lap].sort((a, b) => a.t - b.t).slice(0, 10); put(`f1-laps-${id}`, l); return l.indexOf(lap); }
  ghost(id: string) { return get<Ghost | null>(`f1-ghost-${id}`, null); }
  saveGhost(id: string, g: Ghost) { put(`f1-ghost-${id}`, g); }
}
export const load = get;
