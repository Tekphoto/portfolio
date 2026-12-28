// Reads a script out loud, on the phone, and hands back a recording. Voice model: Kokoro 82M (Apache 2.0), 8 bit copy from the kokoro onnx project (MIT).
import { openSay, breaths } from './say.js';
const SR = 24000, PARTS = 20, TOTAL = 92361271, ROWS = 400;
const ID = {";": 1, ":": 2, ",": 3, ".": 4, "!": 5, "?": 6, "—": 9, "…": 10, "\"": 11, "(": 12, ")": 13, "“": 14, "”": 15, " ": 16, "̃": 17, "ʣ": 18, "ʥ": 19, "ʦ": 20, "ʨ": 21, "ᵝ": 22, "ꭧ": 23, "A": 24, "I": 25, "O": 31, "Q": 33, "S": 35, "T": 36, "W": 39, "Y": 41, "ᵊ": 42, "a": 43, "b": 44, "c": 45, "d": 46, "e": 47, "f": 48, "h": 50, "i": 51, "j": 52, "k": 53, "l": 54, "m": 55, "n": 56, "o": 57, "p": 58, "q": 59, "r": 60, "s": 61, "t": 62, "u": 63, "v": 64, "w": 65, "x": 66, "y": 67, "z": 68, "ɑ": 69, "ɐ": 70, "ɒ": 71, "æ": 72, "β": 75, "ɔ": 76, "ɕ": 77, "ç": 78, "ɖ": 80, "ð": 81, "ʤ": 82, "ə": 83, "ɚ": 85, "ɛ": 86, "ɜ": 87, "ɟ": 90, "ɡ": 92, "ɥ": 99, "ɨ": 101, "ɪ": 102, "ʝ": 103, "ɯ": 110, "ɰ": 111, "ŋ": 112, "ɳ": 113, "ɲ": 114, "ɴ": 115, "ø": 116, "ɸ": 118, "θ": 119, "œ": 120, "ɹ": 123, "ɾ": 125, "ɻ": 126, "ʁ": 128, "ɽ": 129, "ʂ": 130, "ʃ": 131, "ʈ": 132, "ʧ": 133, "ʊ": 135, "ʋ": 136, "ʌ": 138, "ɣ": 139, "ɤ": 140, "χ": 142, "ʎ": 143, "ʒ": 147, "ʔ": 148, "ˈ": 156, "ˌ": 157, "ː": 158, "ʰ": 162, "ʲ": 164, "↓": 169, "→": 171, "↗": 172, "↘": 173, "ᵻ": 177};
const half = h => { const s = h >> 15 ? -1 : 1, e = h >> 10 & 31, f = h & 1023; return s * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * f / 1024); };
async function model(store, tick) {
  const got = await Promise.all(Array.from({ length: PARTS }, (_, i) => store('readonly', s => s.get('read' + i)).catch(() => null))); let have = got.reduce((a, b) => a + (b ? b.byteLength : 0), 0);
  const all = new Uint8Array(TOTAL); let o = 0;
  for (let i = 0; i < PARTS; i++) {
    if (!got[i]) {
      const r = await fetch(`./model/voice${i}.gz`); if (!r.ok) throw new Error('The voice did not download. Check your connection and try again.'); const rd = r.body.pipeThrough(new DecompressionStream('gzip')).getReader(), parts = []; let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; have += value.length; tick(have / TOTAL); }
      const b = new Uint8Array(n); let q = 0; for (const p of parts) { b.set(p, q); q += p.length; } got[i] = b.buffer; if (!window.Phone) await store('readwrite', s => s.put(b.buffer, 'read' + i)).catch(() => {});
    }
    all.set(new Uint8Array(got[i]), o); o += got[i].byteLength; got[i] = null;
  }
  return all;
}
// quiet at both ends of a breath goes, so the pauses between them are the same everywhere
function trim(a) { const W = 240, th = .006; let s = 0, e = a.length; const loud = i => { let m = 0; for (let k = i; k < Math.min(i + W, a.length); k++) m = Math.max(m, Math.abs(a[k])); return m > th; }; while (s < a.length && !loud(s)) s += W; while (e > s && !loud(Math.max(0, e - W))) e -= W; return a.subarray(Math.max(0, s - 720), Math.min(a.length, e + 1440)); }
// Every stop the voice makes, at a comma or the end of a sentence, can be made longer. Here a breath is taken apart at those stops, never inside a word.
function apart(a, b) {
  const text = b.p.slice(0, -1), stops = [...text.matchAll(/([,;:.!?…—]+)(~?)(?= )/g)].map(m => ({ at: (m.index + .5) / b.p.length, stop: /[.!?…]/.test(m[1]) ? '.' : ',', stay: !!m[2] })), end = b.more ? ',' : '.', W = 120; if (!stops.some(x => !x.stay)) return [{ a, stop: end }];
  const runs = []; let s = -1; for (let i = 0; i <= a.length; i += W) { let m = 0; for (let k = i; k < Math.min(a.length, i + W); k++) m = Math.max(m, Math.abs(a[k])); if (i < a.length && m < .008) { if (s < 0) s = i; } else { if (s > 2400 && i - s >= SR * .11 && i < a.length - 2400) runs.push([s, i]); s = -1; } }
  // which quiet moment belongs to which stop: in order, near where the stop stands in the line, the longer the likelier
  const cost = (x, r) => Math.abs((r[0] + r[1]) / 2 / a.length - x.at) - Math.min(.5, (r[1] - r[0]) / SR) * .12, n = stops.length, m = runs.length, T = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), out = []; for (let x = n - 1; x >= 0; x--) { T[x][m] = T[x + 1][m] + .14; for (let y = m - 1; y >= 0; y--) T[x][y] = Math.min(T[x + 1][y] + .14, T[x][y + 1], cost(stops[x], runs[y]) + T[x + 1][y + 1]); }
  let from = 0; for (let x = 0, y = 0; x < n && y < m;) { if (T[x][y] === T[x][y + 1]) y++; else if (T[x][y] === T[x + 1][y] + .14) x++; else { if (!stops[x].stay) { const mid = (runs[y][0] + runs[y][1]) >> 1; out.push({ a: a.subarray(from, mid), stop: stops[x].stop }); from = mid; } x++; y++; } }
  out.push({ a: a.subarray(from), stop: end }); return out;
}
// Put the parts in a row. The app cuts the quiet back to the space he picked, so the recording itself gets plenty.
export function lay(parts, rest = stop => stop === '.' ? 1.35 : .9) {
  const q = parts.map((p, i) => i < parts.length - 1 ? Math.round(SR * rest(p.stop)) : Math.round(SR * .3)), sound = new Float32Array(parts.reduce((t, p, i) => t + p.a.length + q[i], 0)), at = []; let o = 0;
  parts.forEach(({ a }, i) => { sound.set(a, o); at.push([o / SR + .03, (o + a.length) / SR - .06]); o += a.length + q[i]; }); return { sound, at };
}
export function wav(a, rate = SR) { const b = new DataView(new ArrayBuffer(44 + a.length * 2)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); t(0, 'RIFF'); b.setUint32(4, 36 + a.length * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, a.length * 2, true); for (let i = 0; i < a.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, a[i])) * 32767, true); return b.buffer; }
export async function speak(lines, { who = 0, speed = 1, tick = () => {}, signal, store, one }) {
  const at = f => fetch(new URL(f, import.meta.url)).then(r => { if (!r.ok) throw new Error('A part of the voice is missing. Check your connection and try again.'); return r.arrayBuffer(); });
  const [D, V] = await Promise.all([at('./lib/say.bin').then(openSay), at('./lib/voices.bin').then(b => new Uint16Array(b))]), B = breaths(D, lines); if (!B.length) throw new Error('There are no lines to read in your script yet.');
  const all = await model(store, p => { signal?.throwIfAborted(); tick('download', p); }); signal?.throwIfAborted(); tick('start', 0);
  const two = !one && !/iPhone|iPad|Mac OS X/.test(navigator.userAgent) && (navigator.deviceMemory || 4) >= 8 && navigator.hardwareConcurrency > 5 && B.length > 2; // a strong phone reads two breaths at once
  const W = Array.from({ length: two ? 2 : 1 }, () => new Worker(new URL('./speak-worker.js', import.meta.url), { type: 'module' })), stop = () => W.forEach(w => w.terminate()); signal?.addEventListener('abort', stop);
  try {
    const ask = (w, m, give = []) => new Promise((ok, no) => { const late = setTimeout(() => no(new Error('The voice is taking too long on this phone.')), 240e3), end = f => x => { clearTimeout(late); f(x); }; ok = end(ok); no = end(no); w.onmessage = ({ data: d }) => d.error ? no(new Error(d.error)) : ok(d); w.onerror = e => no(new Error(e.message || 'The voice could not start on this phone.')); signal?.addEventListener('abort', () => no(signal.reason), { once: true }); w.postMessage(m, give); });
    const wasm = new URL('./lib/', import.meta.url).href, n = B.reduce((a, b) => a + b.p.length, 0), out = []; let did = 0, next = 0;
    if (W[1]) await ask(W[1], { open: all, wasm }); await ask(W[0], { open: all, wasm }, [all.buffer]);
    await Promise.all(W.map(async w => { while (next < B.length) {
      const i = next++, b = B[i]; signal?.throwIfAborted(); const ids = [...b.p].map(c => ID[c]).filter(x => x != null), row = Math.min(ROWS, Math.max(1, ids.length)) - 1, o = (who * ROWS + row) * 256, style = Float32Array.from(V.subarray(o, o + 256), half);
      const { a } = await ask(w, { id: i, ids: [0, ...ids, 0], style, speed }); out[i] = trim(a); did += b.p.length; tick('read', did / n);
    } }));
    const parts = out.flatMap((x, i) => apart(x, B[i])); let top = 0; for (const { a } of parts) for (let i = 0; i < a.length; i += 7) top = Math.max(top, Math.abs(a[i]) || 0); if (top < .02) throw new Error('The voice came out silent on this phone.');
    return { parts, ...lay(parts) };
  } finally { signal?.removeEventListener('abort', stop); stop(); }
}
