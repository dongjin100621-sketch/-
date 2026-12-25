import * as THREE from 'three';
import { rng } from '../sim/tuning';
/** 캔버스로 그리는 텍스처. 외부 그림 파일이 없어 로딩이 빠르다. */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, repeat = true, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, rng(w * 31 + h));
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const speck = (g: CanvasRenderingContext2D, r: () => number, S: number, n: number, cols: string[], a: number, b: number) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; const s = a + r() * (b - a); g.fillRect(r() * S, r() * S, s, s); } };
export const asphalt = () => canvasTex(512, 512, (g, r) => {
  g.fillStyle = '#8f8f92'; g.fillRect(0, 0, 512, 512); speck(g, r, 512, 26000, ['#7f7f83', '#9d9da0', '#868689', '#a6a6a8', '#75757a'], 1, 2.4);
  g.globalAlpha = 0.022; for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? '#000' : '#fff'; const y = r() * 512; g.fillRect(0, y, 512, 4 + r() * 22); }
});
export const grass = () => canvasTex(512, 512, (g, r) => {
  g.fillStyle = '#7d9a52'; g.fillRect(0, 0, 512, 512); speck(g, r, 512, 24000, ['#6d8b45', '#8aa65c', '#73914a', '#94ad66', '#627f3f'], 1, 3.2);
  g.globalAlpha = 0.09; for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? '#3f5c26' : '#c2cf8e'; g.beginPath(); g.ellipse(r() * 512, r() * 512, 20 + r() * 50, 15 + r() * 30, r() * 3, 0, 7); g.fill(); }
});
export const kerb = () => canvasTex(128, 32, (g) => { g.fillStyle = '#e9e9e6'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#c7192c'; g.fillRect(0, 0, 64, 32); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, 128, 4); });
const ADS = ['한강 텔레콤', 'NOVA', '파파야 오일', 'APEX', '서울 모터스', 'VOLT+', '라이츠 아웃', 'KERB'];
export const adWall = () => canvasTex(2048, 64, (g) => {
  const cols = [['#0b2c6b', '#fff'], ['#e8e8e8', '#111'], ['#ff7a00', '#111'], ['#111', '#ffe14a'], ['#c8102e', '#fff'], ['#e8e8e8', '#0a7a3d'], ['#111', '#fff'], ['#f2c200', '#111']];
  ADS.forEach((t, i) => { g.fillStyle = cols[i][0]; g.fillRect(i * 256, 0, 256, 64); g.fillStyle = cols[i][1]; g.font = 'italic 700 40px "Titillium Web","IBM Plex Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, i * 256 + 128, 34, 230); });
});
export const armco = () => canvasTex(256, 64, (g) => {
  g.fillStyle = '#a9afb4'; g.fillRect(0, 0, 256, 64); for (const y of [6, 34]) { const q = g.createLinearGradient(0, y, 0, y + 22); q.addColorStop(0, '#d7dbde'); q.addColorStop(0.45, '#8a9196'); q.addColorStop(0.55, '#c4c9cd'); q.addColorStop(1, '#777d82'); g.fillStyle = q; g.fillRect(0, y, 256, 22); } g.fillStyle = '#6b7075'; g.fillRect(0, 0, 8, 64);
});
export const fence = () => canvasTex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(190,196,200,.75)'; g.lineWidth = 1.4; for (let i = -128; i < 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); } g.fillStyle = '#8b9195'; g.fillRect(0, 0, 5, 128); });
export const crowd = () => canvasTex(512, 256, (g, r) => {
  g.fillStyle = '#4b4f57'; g.fillRect(0, 0, 512, 256); const c = ['#d9382e', '#f2f2f2', '#2f63c9', '#ffb52e', '#1d1f26', '#e97fa0', '#33a06f', '#f5e6c8', '#8d2ea8'];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) { if (r() < 0.12) continue; const X = x * 8 + r() * 3, Y = y * 16 + 3; g.fillStyle = c[Math.floor(r() * c.length)]; g.fillRect(X, Y + 5, 6, 8); g.fillStyle = ['#e7b48f', '#c98d63', '#8a5a3c', '#f0c9a8'][Math.floor(r() * 4)]; g.fillRect(X + 1.4, Y, 3.4, 4.6); }
});
export const facade = () => canvasTex(512, 512, (g, r) => {
  // 4×4 칸(칸 하나 = 폭 3.2m, 높이 3.2m)
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const X = x * 128, Y = y * 128; g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(X, Y + 118, 128, 10); g.fillStyle = r() < 0.2 ? '#5d6f7d' : '#3c4a57'; g.fillRect(X + 40, Y + 26, 48, 78);
    g.fillStyle = 'rgba(200,225,240,.35)'; g.fillRect(X + 42, Y + 28, 20, 40); g.fillStyle = r() < 0.5 ? '#5c8b83' : '#a9b8a7'; g.fillRect(X + 20, Y + 24, 18, 82); g.fillRect(X + 90, Y + 24, 18, 82); g.fillStyle = 'rgba(40,40,45,.55)'; g.fillRect(X + 16, Y + 84, 96, 3); for (let k = 0; k < 9; k++) g.fillRect(X + 18 + k * 11, Y + 84, 2, 24);
  }
});
export const checker = () => canvasTex(128, 128, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * 16, y * 16, 16, 16); } });
export const smoke = () => canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(0.5, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, false);
export const sign = (t: string, bg: string, fg: string) => canvasTex(128, 128, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.fillStyle = fg; g.font = '700 60px "Titillium Web",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 68, 116); }, false);
