// Which of his clips goes with which line. A small picture model (TinyCLIP) looks at each clip on the phone and says how well it fits a few words. Nothing leaves the phone.
import * as ort from './lib/ort.wasm.min.mjs';
import { big } from './big.js';
import { store } from './store.js';
const MEAN = [.48145466, .4578275, .40821073], DEV = [.26862954, .26130258, .27577711], N = 512;
const get = async u => { const k = u.match(/(see|read0|read1)\.bin$/)?.[1]; if (k) { const had = await store('readonly', s => s.get('look ' + k)).catch(() => null); if (had) return new Uint8Array(had); const b = await (await big('model/' + k + '.bin')).arrayBuffer(); await store('readwrite', s => s.put(b, 'look ' + k)).catch(() => {}); return new Uint8Array(b); } const r = await fetch(new URL(u, import.meta.url)); if (!r.ok) throw new Error('missing ' + u); return new Uint8Array(await r.arrayBuffer()); };
const unit = v => { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1; return Float32Array.from(v, x => x / s); };
export const dot = (a, b) => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * b[i]; return s; };
let ids, rank, letters;
async function words() {
  if (ids) return; const M = new TextDecoder().decode(await get('./model/merges.txt')).split('\n'), bs = []; for (let i = 33; i < 127; i++) bs.push(i); for (let i = 161; i < 173; i++) bs.push(i); for (let i = 174; i < 256; i++) bs.push(i);
  const ch = bs.slice(); let n = 0; for (let b = 0; b < 256; b++) if (!bs.includes(b)) { bs.push(b); ch.push(256 + n++); } letters = []; bs.forEach((b, i) => { letters[b] = String.fromCharCode(ch[i]); });
  const V = ch.map(c => String.fromCharCode(c)), all = [...V, ...V.map(v => v + '</w>'), ...M.map(m => m.replace(' ', ''))]; ids = new Map(all.map((v, i) => [v, i])); rank = new Map(M.map((m, i) => [m, i]));
}
function split(t) {
  let w = [...t]; w[w.length - 1] += '</w>';
  while (w.length > 1) { let best = 1e9, p = ''; for (let i = 0; i + 1 < w.length; i++) { const r = rank.get(w[i] + ' ' + w[i + 1]); if (r < best) { best = r; p = w[i] + ' ' + w[i + 1]; } } if (best === 1e9) break; const o = []; for (let i = 0; i < w.length; i++) if (i + 1 < w.length && w[i] + ' ' + w[i + 1] === p) o.push(w[i] + w[++i]); else o.push(w[i]); w = o; }
  return w;
}
export async function codes(text) { await words(); const out = [49406], enc = new TextEncoder(); for (const [t] of text.toLowerCase().matchAll(/'s|'t|'re|'ve|'m|'ll|'d|\p{L}+|\p{N}|[^\s\p{L}\p{N}]+/gu)) out.push(...split([...enc.encode(t)].map(b => letters[b]).join('')).map(x => ids.get(x))); return [...out.slice(0, 76), 49407]; }
const start = async bytes => { ort.env.wasm.wasmPaths = new URL('./lib/', import.meta.url).href; ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary ||= await (await big('lib/ort-wasm-simd-threaded.wasm')).arrayBuffer(); ort.env.logLevel = 'error'; return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); };
// P: squares of 224 by 224, as the plain bytes of a canvas. One answer for each clip: its pictures together.
export async function seen(clips, tick = () => {}) {
  const s = await start(await get('./model/see.bin')), out = []; let k = 0; const all = clips.reduce((a, c) => a + c.length, 0);
  try { for (const P of clips) { const sum = new Float32Array(N); for (const d of P) { const x = new Float32Array(3 * 224 * 224); for (let i = 0, n = 224 * 224; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (d[i * 4 + c] / 255 - MEAN[c]) / DEV[c]; const v = (await s.run({ pix: new ort.Tensor('float32', x, [1, 3, 224, 224]) })).out.data; for (let i = 0; i < N; i++) sum[i] += v[i]; tick(++k / all); } out.push(unit(sum)); } } finally { await s.release?.(); }
  return out;
}
export async function read(T) {
  const a = await get('./model/read0.bin'), b = await get('./model/read1.bin'), all = new Uint8Array(a.length + b.length); all.set(a); all.set(b, a.length); const s = await start(all), out = [];
  try { for (const t of T) { const c = await codes(t); out.push(unit((await s.run({ ids: new ort.Tensor('int64', BigInt64Array.from(c, BigInt), [1, c.length]) })).out.data)); } } finally { await s.release?.(); }
  return out;
}
let ref, plain; // pictures of all kinds, and plain things: a line fits a clip when it fits better than it fits these, and a clip fits a line when no plain word says it better
const stats = L => { const m = L.reduce((a, b) => a + b, 0) / L.length; return [m, Math.sqrt(L.reduce((a, b) => a + (b - m) ** 2, 0) / L.length) || 1]; };
// clips: squares of new clips. known: what older clips looked like. Gives { fit[text][clip], vecs } with the older clips after the new ones.
export async function scores(clips, known, texts, tick) {
  ref ||= await get('./model/ref.bin').then(b => { const q = new Int8Array(b.buffer), R = []; for (let i = 0; i < q.length; i += N) R.push(unit(q.subarray(i, i + N))); return R; });
  plain ||= await get('./model/plain.bin').then(b => { const f = new Float32Array(b.buffer), R = []; for (let i = 0; i < f.length; i += N) R.push(f.subarray(i, i + N)); return R; });
  const W = texts.length ? await read(texts) : [], C = [...(clips.length ? await seen(clips, tick) : []), ...known.map(unit)], back = C.map(c => stats(plain.map(w => dot(w, c))));
  return { vecs: C, fit: W.map(w => { const [m, d] = stats(ref.map(x => dot(w, x))); return C.map((c, i) => { const s = dot(w, c); return (s - m) / d + .5 * (s - back[i][0]) / back[i][1]; }); }) };
}
