/** 송나라 성별 자료의 형식. 게임은 빌드 없이 도는 자바스크립트라 이 파일은 문서와 편집기 자동 완성에만 쓴다. */
export type EraTag = 'northern_song' | 'southern_song' | 'liao' | 'jin' | 'western_xia' | 'dali' | 'beyond';
export type Tier = 'capital' | 'prefecture' | 'port' | 'pass' | 'county';
export type RoofStyle = 'song_official' | 'slender_upturned_eaves' | 'gentle_heavy_eaves' | 'tang_deep_eaves';
export type LandmarkType = 'octagonal_pagoda' | 'hexagonal_pagoda' | 'square_pagoda' | 'hall' | 'timber_tower' | 'stone_bridge' | 'wooden_bridge' | 'city_gate' | 'tomb';
export type Material = 'wood' | 'brick' | 'glazed_brick' | 'white_brick' | 'brick_wood' | 'stone';
/** 자료집의 모양. 좌표가 없어도 되고, 없으면 GAZ에서 id로 찾는다. */
export interface RawLandmark { id: string; name: string; type: LandmarkType; role?: string; stories?: number; era_tag?: EraTag; from?: 'added'; }
export interface RawProvince { province: string; name_ko: string; era_tag: EraTag | EraTag[]; tier: Tier | Tier[]; palette_id: string; roof_style: RoofStyle; landmarks: RawLandmark[]; from?: 'added'; }
export interface GazEntry {
  hanja: string; lat?: number; lon?: number; near?: { id: string; e: number; s: number };
  stories?: number; height_m?: number; base_m?: number; size_m?: [number, number]; bays?: [number, number]; year?: number; material?: Material; eaves?: 'pavilion' | 'dense';
  roof?: 'hip' | 'hip_gable'; double_eave?: boolean; cross?: boolean; open?: boolean; pool?: boolean; dragon?: boolean; face?: 'n' | 'e' | 's' | 'w';
  ends?: [[number, number], [number, number]]; length_m?: number; width_m?: number; rise_m?: number; open_m?: number; spans?: number; form?: 'beam' | 'hump' | 'rainbow';
  lean_m?: number; state?: 'standing' | 'altered' | 'rebuilt' | 'lost'; sure: { c: 0 | 1; f: 0 | 1 }; text: string;
}
/** 불러온 뒤 게임이 쓰는 모양: 두 표를 합치고 빈 값을 채웠다. */
export interface Landmark extends RawLandmark, GazEntry { lat: number; lon: number; province: string; region: string; era_tag: EraTag; palette_id: string; roof_style: RoofStyle; }
export interface City { id: string; name: string; hanja: string; province: string; lat: number; lon: number; tier: Tier; era_tag: EraTag; }
export interface Issue { level: 'error' | 'warn' | 'fixed'; code: string; id: string; msg: string; }
export interface SongData { provinces: Record<string, RawProvince>; cities: City[]; landmarks: Landmark[]; issues: Issue[]; }
export interface PickInput { tier: Tier | null; core: number; w: number; d: number; h: number; slope: number; water: boolean; palette: string; r: number; r2: number; }
export interface PickOutput { kind: 'minga' | 'lou' | 'court'; lv: 1 | 2 | 3; red: 0 | 1; thatch: 0 | 1; }
export function load(raw?: { provinces: RawProvince[]; gaz: Record<string, GazEntry>; cities: unknown[] }): SongData;
export function provinceAt(lat: number, lon: number): string | null;
export function pick(o: PickInput): PickOutput;
