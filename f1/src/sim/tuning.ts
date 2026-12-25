import t from './tuning.json';
/** 모든 튜닝값. 언리얼에서는 tuning.json 을 그대로 DataTable / DataAsset 으로 옮긴다. */
export const T = t;
export type Compound = 'S' | 'M' | 'H';
export type Difficulty = keyof typeof t.difficulty;
export const COMPOUNDS: Compound[] = ['S', 'M', 'H'];
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 언제나 같은 결과를 내는 난수 (mulberry32) */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
