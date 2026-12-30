// Small sounds, made right here with sums, so nobody owns them: air for a move of the picture, a low soft hit for the title, two bells for a verse. They stay well under the voice.
const R = 48000, make = {}; let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
const norm = (X, top) => { let m = 1e-9; for (const x of X) for (const v of x) m = Math.max(m, Math.abs(v)); for (const x of X) for (let i = 0; i < x.length; i++) x[i] *= top / m; return X; };
function air(len, lo, hi, peak, top) { // noise through a band that opens and closes
  const n = Math.round(len * R), X = [new Float32Array(n), new Float32Array(n)]; seed = 7;
  X.forEach((x, c) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / n, k = t < peak ? t / peak : (1 - t) / (1 - peak), f = lo + (hi - lo) * k * k, g = 2 * Math.sin(Math.PI * f / R); a += g * b; const h = rnd() - a - 1.1 * b; b += g * h; x[i] = b * Math.sin(Math.PI / 2 * k) ** 2 * (1 - .35 * (c ? 1 - t : t)); } }); return norm(X, top);
}
make.zoom = () => air(.42, 180, 1500, .42, .062);
make.roll = () => air(.6, 220, 2300, .5, .07);
make.title = () => { const n = Math.round(1.1 * R), x = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / R; p += 2 * Math.PI * (46 + 60 * Math.exp(-t * 16)) / R; x[i] = Math.sin(p) * Math.exp(-t * 5) * Math.min(1, t * 160); } norm([x], .15); const w = air(.5, 200, 1800, .3, .05), X = [x, Float32Array.from(x)]; X.forEach((v, c) => { for (let i = 0; i < w[c].length; i++) v[i] += w[c][i]; }); return X; };
make.verse = () => { const n = Math.round(1.5 * R), X = [new Float32Array(n), new Float32Array(n)]; for (const [f, at, g, pan] of [[659.26, 0, 1, .4], [987.77, .11, .8, .6]]) for (const [m, k, d] of [[1, 1, 3.4], [2.0, .3, 5], [3.01, .1, 8]]) for (let i = Math.round(at * R); i < n; i++) { const t = i / R - at, v = Math.sin(2 * Math.PI * f * m * t) * k * g * Math.exp(-t * d) * Math.min(1, t * 220); X[0][i] += v * (1 - pan); X[1][i] += v * pan; } for (const x of X) for (let i = 0; i < 4800; i++) x[n - 1 - i] *= i / 4800; return norm(X, .062); };
const done = {}; export const sound = k => done[k] ||= make[k]();
const LEAD = { zoom: .17, roll: .3, title: 0, verse: 0 }; // air is loudest right on the change
// Which sound goes where. Two that fall together become one, and between two there is always some quiet.
export function moments({ title, verses = [], rolls = [], zoom = [] }) {
  const L = [...(title ? [{ t: 0, k: 'title', p: 3 }] : []), ...verses.map(v => ({ t: v.o, k: 'verse', p: 3 })), ...rolls.filter((v, i) => !i || Math.abs(rolls[i - 1].e - v.o) > .05 || v.o - rolls[i - 1].o > 5).map(v => ({ t: v.o, k: 'roll', p: 2 })), ...zoom.map(v => ({ t: v.o, k: 'zoom', p: 1 }))].sort((a, b) => b.p - a.p || a.t - b.t), out = [];
  for (const m of L) if (!out.some(o => Math.abs(o.t - m.t) < (m.k === 'zoom' ? 8 : 2))) out.push(m); return out.map(m => ({ k: m.k, t: Math.max(0, m.t - LEAD[m.k]) })).sort((a, b) => a.t - b.t);
}
export function mixIn(X, list, gain = 1) { const n = X[0].length; for (const m of list) { const s = sound(m.k), at = Math.round(m.t * R); for (let c = 0; c < X.length; c++) { const x = X[c], y = s[c]; for (let i = 0; i < y.length && at + i < n; i++) { const v = x[at + i] + y[i] * gain; x[at + i] = Math.max(-.94, Math.min(.94, v)); } } } return X; }
