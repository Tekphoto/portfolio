// The best way to give each clip its own spot, counted over all of them together, so two clips with a jar in them don't fight over one line.
// S[v][c]: how well clip c fits spot v. Gives for each spot the clip, or -1.
export function pair(S) {
  const n = S.length, m = n ? S[0].length : 0; if (!n || !m) return Array(n).fill(-1);
  const flip = n > m, R = flip ? m : n, C = flip ? n : m, cost = (r, c) => -(flip ? S[c][r] : S[r][c]);
  const u = Array(R + 1).fill(0), v = Array(C + 1).fill(0), p = Array(C + 1).fill(0), way = Array(C + 1).fill(0);
  for (let i = 1; i <= R; i++) {
    p[0] = i; let j0 = 0; const low = Array(C + 1).fill(Infinity), used = Array(C + 1).fill(false);
    do { used[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0; for (let j = 1; j <= C; j++) if (!used[j]) { const cur = cost(i0 - 1, j - 1) - u[i0] - v[j]; if (cur < low[j]) { low[j] = cur; way[j] = j0; } if (low[j] < d) { d = low[j]; j1 = j; } } for (let j = 0; j <= C; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else low[j] -= d; j0 = j1; } while (p[j0]);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const out = Array(n).fill(-1); for (let j = 1; j <= C; j++) if (p[j]) { if (flip) out[j - 1] = p[j] - 1; else out[p[j] - 1] = j - 1; } return out;
}
const total = (S, P) => P.reduce((a, c, v) => a + (c < 0 ? 0 : S[v][c]), 0);
// How much worse it gets when this pair is not allowed. A small loss means it could as well be another clip.
export function lead(S, P, v) { const T = S.map(r => r.slice()); T[v][P[v]] = -1e3; const Q = pair(T); return total(S, P) - total(T, Q); }
const PLAIN = /^(scene|clip|video|vid|img|image|photo|pxl|mov|dji|gopr|final|copy|edit|new|the|and|with|for|her|his|roll|broll|shot|take|part|higgsfield|kling|veo|download|screen|recording)$/;
const same = (a, b) => a === b || (a.length > 3 && b.length > 3 && a.slice(0, 4) === b.slice(0, 4)), KIN = [['widow', 'woman', 'mother', 'lady', 'mom'], ['jar', 'jars', 'pot', 'pots', 'vessel', 'vessels'], ['son', 'sons', 'child', 'children', 'boy', 'boys', 'kids']];
const near = (a, b) => same(a, b) || KIN.some(k => k.includes(a) && k.includes(b));
// The name helps only when it holds real words. A phone often hands over nothing but a number.
export const nameWords = f => String(f || '').replace(/\.[a-z0-9]{2,4}$/i, '').toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2 && !PLAIN.test(w));
export function nameFits(name, text) { const n = nameWords(name), t = String(text).toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2 && !PLAIN.test(w)); if (!n.length || !t.length) return 0; return t.reduce((a, w) => a + (n.some(x => same(x, w)) ? 1 : n.some(x => near(x, w)) ? .5 : 0), 0) / t.length; }
