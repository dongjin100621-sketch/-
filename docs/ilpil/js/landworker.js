/* 땅 일꾼이 도는 실. geo.js와 mvt.js를 그대로 불러 써서 제자리 셈과 한 치도 다르지 않다 */
import { cook, keep, setOriginS, setFlats, sweep, hook } from './geo.js';
import { vector, paintMask } from './mvt.js';
import { mesh } from './mesh.js';
const DO = {
  async dem({ z, x, y }) { const r = await cook(z, x, y); keep(z, x, y, r); const h = r.h.slice(), w = r.w ? r.w.slice() : null; return [{ h, w, nm: r.nm }, w ? [h.buffer, w.buffer, r.nm.buffer] : [h.buffer, r.nm.buffer]]; },
  mesh({ z, x, y, n }) { const r = mesh(z, x, y, n); if (++made % 30 === 0) sweep(110); return [r, r ? [r.P.buffer, r.Nn.buffer, r.B.buffer] : []]; },
  /* 물길 그림과 함께 받은 지도 조각을 그대로 돌려준다. 집을 짓는 칸에서만 풀어 읽는다 */
  async mask({ z, x, y, n, m }) { const raw = {}, L = await vector(z, x, y, raw), d = paintMask(L, z, n, m), b = raw.b.slice(0); return [{ d, b }, [d.buffer, b]]; },
};
let made = 0;
onmessage = async ({ data: m }) => {
  if (m.t === 'set') { if (m.S) setOriginS(m.S); if (m.calm) hook.calm = m.calm; if (m.flats) setFlats(m.flats.map((q) => ({ ...q }))); return; }
  try { const [r, tr] = await DO[m.t](m); postMessage({ id: m.id, r }, tr); } catch (e) { postMessage({ id: m.id, err: String(e?.message || e || 'x') }); }
};
