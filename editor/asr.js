// Speech to words with times. Runs on the phone. Model: NVIDIA Parakeet TDT CTC 110M (CC BY 4.0), CTC branch.
import * as ort from './lib/ort.wasm.min.mjs';
import { big } from './big.js';
const SR = 16000, NF = 512, WIN = 400, HOP = 160, MEL = 80, FRAME = 0.08;

const hann = new Float64Array(WIN).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (WIN - 1)));
const hz2mel = f => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27);
const mel2hz = m => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27);
const bank = (() => {
  const top = hz2mel(SR / 2), pts = Array.from({ length: MEL + 2 }, (_, i) => mel2hz(top * i / (MEL + 1)));
  return Array.from({ length: MEL }, (_, m) => {
    const [a, b, c] = [pts[m], pts[m + 1], pts[m + 2]], out = [], n = 2 / (c - a);
    for (let k = 0; k <= NF / 2; k++) {
      const f = k * SR / NF, w = Math.max(0, Math.min((f - a) / (b - a), (c - f) / (c - b)));
      if (w > 0) out.push([k, w * n]);
    }
    return out;
  });
})();
const cos = new Float64Array(NF / 2), sin = new Float64Array(NF / 2);
for (let i = 0; i < NF / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / NF); sin[i] = Math.sin(2 * Math.PI * i / NF); }
function fft(re, im) {
  for (let i = 1, j = 0; i < NF; i++) {
    let bit = NF >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= NF; len <<= 1) {
    const h = len >> 1, st = NF / len;
    for (let i = 0; i < NF; i += len) for (let j = 0; j < h; j++) {
      const c = cos[j * st], s = sin[j * st], a = i + j, b = a + h;
      const xr = re[b] * c + im[b] * s, xi = im[b] * c - re[b] * s;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
}
export function features(pcm) {
  const T = Math.floor(pcm.length / HOP) + 1, out = new Float32Array(MEL * T);
  const x = new Float64Array(pcm.length); x[0] = pcm[0] || 0;
  for (let i = 1; i < x.length; i++) x[i] = pcm[i] - 0.97 * pcm[i - 1];
  const re = new Float64Array(NF), im = new Float64Array(NF), P = new Float64Array(NF / 2 + 1), off = (NF - WIN) / 2;
  for (let t = 0; t < T; t++) {
    re.fill(0); im.fill(0);
    const s = t * HOP - NF / 2 + off;
    for (let i = 0; i < WIN; i++) { const k = s + i; if (k >= 0 && k < x.length) re[off + i] = x[k] * hann[i]; }
    fft(re, im);
    for (let k = 0; k <= NF / 2; k++) P[k] = re[k] * re[k] + im[k] * im[k];
    for (let m = 0; m < MEL; m++) { let e = 0; for (const [k, w] of bank[m]) e += P[k] * w; out[m * T + t] = Math.log(e + 2 ** -24); }
  }
  for (let m = 0; m < MEL; m++) {
    let mu = 0, v = 0; const o = m * T;
    for (let t = 0; t < T; t++) mu += out[o + t]; mu /= T;
    for (let t = 0; t < T; t++) v += (out[o + t] - mu) ** 2; v = Math.sqrt(v / Math.max(1, T - 1)) + 1e-5;
    for (let t = 0; t < T; t++) out[o + t] = (out[o + t] - mu) / v;
  }
  return { out, T };
}
// A phone with little memory: leave the model's numbers where they are and only point to them, so they are never held twice.
export function pointer(b) {
  const T = new TextEncoder(), num = n => { const o = []; while (n > 127) { o.push(n % 128 | 128); n = Math.floor(n / 128); } o.push(n); return Uint8Array.from(o); }, join = a => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let q = 0; for (const x of a) { o.set(x, q); q += x.length; } return o; }, pack = (f, d) => join([num(f * 8 + 2), num(d.length), d]);
  const walk = function* (a, e) { while (a < e) { const at = a; let k = 0, m = 1, c; const read = () => { k = 0; m = 1; do { c = b[a++]; k += (c & 127) * m; m *= 128; } while (c > 127); return k; }; const t = read(), w = t % 8; let s = a, n = a; if (w === 0) { read(); n = a; } else if (w === 2) { const l = read(); s = a; n = a + l; } else n = a + (w === 1 ? 8 : 4); yield [t >> 3, at, n, s]; a = n; } }, pair = (k, v) => pack(13, join([pack(1, T.encode(k)), pack(2, T.encode(String(v)))]));
  const tensor = (s, e) => { const o = []; for (const [f, a, n, d] of walk(s, e)) if (f !== 14) o.push(f === 9 && n - d > 4096 ? join([pair('location', 'speech'), pair('offset', d), pair('length', n - d), num(14 * 8), num(1)]) : b.subarray(a, n)); return join(o); };
  const graph = (s, e) => { const o = []; for (const [f, a, n, d] of walk(s, e)) o.push(f === 5 ? pack(5, tensor(d, n)) : b.subarray(a, n)); return join(o); };
  const o = []; for (const [f, a, n, d] of walk(0, b.length)) o.push(f === 7 ? pack(7, graph(d, n)) : b.subarray(a, n)); return join(o);
}
export async function open(modelBytes, tokensText, wasmBase, threads, lean) {
  ort.env.wasm.wasmPaths = wasmBase; ort.env.wasm.wasmBinary = await (await big('lib/ort-wasm-simd-threaded.wasm')).arrayBuffer(); ort.env.wasm.numThreads = threads || 1; ort.env.logLevel = 'error';
  const s = await ort.InferenceSession.create(lean ? pointer(modelBytes) : modelBytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', ...(lean && { externalData: [{ path: 'speech', data: modelBytes }] }) });
  const toks = []; for (const l of tokensText.split('\n')) { const i = l.lastIndexOf(' '); if (i > 0) toks[+l.slice(i + 1)] = l.slice(0, i); }
  return { s, toks };
}
// returns [{w, s, e, p}] with times in seconds from the start of pcm
export async function hear(m, pcm) {
  const { out, T } = features(pcm);
  const r = await m.s.run({ audio_signal: new ort.Tensor('float32', out, [1, MEL, T]), length: new ort.Tensor('int64', BigInt64Array.from([BigInt(T)]), [1]) });
  const lp = r.logprobs, [, F, V] = lp.dims, d = lp.data, words = []; let prev = V - 1, cur = null;
  for (let f = 0; f < F; f++) {
    let b = 0, bv = -1e9; const o = f * V;
    for (let v = 0; v < V; v++) if (d[o + v] > bv) { bv = d[o + v]; b = v; }
    if (b !== V - 1 && b !== prev) {
      const t = m.toks[b] || '';
      if (t.startsWith('▁') || !cur || (/[.?!,]$/.test(cur.w) && /^[a-z]/i.test(t))) { cur = { w: '', s: f * FRAME, e: 0, p: 0, n: 0 }; words.push(cur); }
      cur.w += t.replace('▁', ''); cur.p += bv; cur.n++; if (!/^[.,?!]+$/.test(t)) cur.e = f * FRAME + FRAME;
    } else if (b === prev && b !== V - 1 && cur && !/^[.,?!]+$/.test(m.toks[b] || '')) cur.e = f * FRAME + FRAME;
    prev = b;
  }
  lp.dispose?.();
  return words.filter(w => w.w && !/^<unk>$/.test(w.w)).map(w => ({ w: w.w, s: w.s, e: w.e || w.s + FRAME, p: Math.exp(w.p / w.n) }));
}
