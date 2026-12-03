/* 변경의 불씨 — 화면 없는 시험용 적재기: index.html 의 스크립트 순서대로, 화면 모듈을 뺀 나머지를 vm 에 읽는다. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const UI_FILES = new Set(['render.js', 'render2.js', 'pawnart.js', 'ui.js', 'ui2.js', 'ui3.js', 'ui4.js', 'ui5.js', 'ui6.js', 'ui7.js', 'ui8.js', 'ui9.js', 'ui10.js', 'input.js', 'main.js']);
module.exports = function load() {
  const root = path.join(__dirname, '..', 'ember');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="js\/([a-z0-9]+\.js)"><\/script>/g)].map(m => m[1]).filter(f => !UI_FILES.has(f));
  const ctx = { console, Math, JSON, Date, Map, Set, Object, Array, Uint8Array, Uint16Array, Int32Array, Float32Array, Number, String,
    btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary') };
  ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), ctx, { filename: f });
  const G = ctx.G; G.headless = true; G.files = files;
  return G;
};
