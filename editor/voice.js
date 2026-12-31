// Cleans and evens the voice. Noise removal: RNNoise (BSD). The rest is plain sound math at 48000 samples a second.
const SR = 48000;
export function biquad(x, [b0, b1, b2, a1, a2]) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x; }
export const co = (type, f, db, Q = .707) => { const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * Q), A = 10 ** (db / 40), r = 2 * Math.sqrt(A) * al; let b, a; if (type === 'hp') { b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]; } else if (type === 'peak') { b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]; } else if (type === 'bp') { b = [al, 0, -al]; a = [1 + al, -2 * c, 1 - al]; } else { b = [A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)]; a = [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r]; } return [b[0] / a[0], b[1] / a[0], b[2] / a[0], a[1] / a[0], a[2] / a[0]]; };
export function lufs(x) { // the loudness number the platforms use
  const y = biquad(biquad(Float32Array.from(x), [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585]), [1, -2, 1, -1.99004745483398, .99007225036621]), P = []; const B = 19200, H = 4800;
  for (let i = 0; i + B <= y.length; i += H) { let s = 0; for (let k = i; k < i + B; k++) s += y[k] * y[k]; P.push(s / B); }
  const L = p => -.691 + 10 * Math.log10(p + 1e-12), avg = a => a.reduce((s, v) => s + v, 0) / (a.length || 1), a = P.filter(p => L(p) > -70); if (!a.length) return -70; const g = L(avg(a)) - 10; return L(avg(a.filter(p => L(p) > g)));
}
export async function cleanVoice(x, tick = () => {}) {
  const { Rnnoise } = await import(await (await import('./big.js')).bigUrl('lib/rnnoise.mjs', 'text/javascript')), rn = await Rnnoise.load(), st = rn.createDenoiseState(), N = rn.frameSize, wet = new Float32Array(x.length), f = new Float32Array(N);
  biquad(x, co('hp', 75)); 
  for (let i = -N, k = 0; i < x.length; i += N, k++) { // one frame ahead, because the cleaner answers one frame late
    for (let j = 0; j < N; j++) f[j] = (x[i + N + j] || 0) * 32767; st.processFrame(f);
    for (let j = 0; j < N; j++) { const p = i + j; if (p >= 0 && p < x.length) wet[p] = f[j] / 32767; }
    if (k % 600 === 0) { tick(i / x.length); await 0; }
  }
  st.destroy(); for (let i = 0; i < x.length; i++) x[i] = wet[i] * .9 + x[i] * .1;
  biquad(x, co('peak', 260, -2.5, 1)); biquad(x, co('peak', 3400, 2.5, .9)); biquad(x, co('shelf', 9000, 2));
  const s = biquad(Float32Array.from(x), co('bp', 6800, 0, 1.1)); let e1 = 0, e2 = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(s[i]), b = Math.abs(x[i]); e1 += (a - e1) * (a > e1 ? .02 : .0006); e2 += (b - e2) * (b > e2 ? .02 : .0006); const r = e1 / (e2 + 1e-5); if (r > .32) x[i] -= s[i] * Math.min(.65, (r - .32) * 2.4); } // softer S sounds
  const lift = 10 ** ((-20 - lufs(x)) / 20); let env = 0; const at = 1 - Math.exp(-1 / (SR * .006)), re = 1 - Math.exp(-1 / (SR * .14)); // even the volume
  for (let i = 0; i < x.length; i++) { const v = x[i] * lift, a = v * v; env += (a - env) * (a > env ? at : re); const db = 10 * Math.log10(env + 1e-10), over = db + 25; let g = over > 0 ? -over * .62 : 0; if (db < -52) g -= Math.min(9, (-52 - db) * .5); x[i] = v * 10 ** (g / 20); }
  for (let round = 0; round < 2; round++) { const g = 10 ** ((-19 - lufs(x)) / 20), top = 10 ** (-1.9 / 20), A = 240; let gain = 1; const need = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { x[i] *= g; const p = Math.abs(x[i]); need[i] = p > top ? top / p : 1; }
    let m = 1, hold = 0; for (let i = 0; i < x.length; i++) { const n = need[Math.min(x.length - 1, i + A)]; if (n < m) { m = n; hold = A * 2; } else if (hold-- < 0) m += (1 - m) * .0004; gain += (m - gain) * (m < gain ? .02 : .002); x[i] = Math.max(-top, Math.min(top, x[i] * gain)); } }
  return x;
}
