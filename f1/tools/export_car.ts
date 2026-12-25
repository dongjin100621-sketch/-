import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { CarModel } from '../src/render/carmodel';
import { TEAMS } from '../src/sim/people';
/** 브라우저 안에서 차량을 GLB(base64)로 내보낸다. tools/export_unreal.mjs 가 부른다 */
export async function exportCar() {
  const c = new CarModel(TEAMS[0], 1, false); c.setTyre('S'); c.root.name = 'F1Car'; c.name();
  const buf = (await new GLTFExporter().parseAsync(c.root, { binary: true })) as ArrayBuffer, u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s);
}
