// Moves the picture by itself: keeps the face in the middle, takes the shake out of a clip held by hand, and comes a little closer now and then.
// A view is { x, y, z }: where the part that shows starts, as a part of the picture, and how many times bigger it gets. Nothing shows when it is null.
import { FPS } from './plan.js';
const mid = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0, hold = (v, a, b) => Math.max(a, Math.min(b, v)), HAT = .4;

// ---------- where the face is ----------
// One point for each moment that was looked at: time, middle of the face, chin, top of the head with room for a hat. A single odd reading is dropped.
export function trail(faces) {
  const F = faces.filter(f => f?.box && f.chin > f.top).sort((a, b) => a.t - b.t), pt = f => [f.t, (f.box[0] + f.box[2]) / 2, f.chin, f.top - (f.chin - f.top) * HAT];
  return F.map((f, i) => { const near = F.slice(Math.max(0, i - 1), i + 2).map(pt), p = pt(f); return [+f.t.toFixed(2), ...[1, 2, 3].map(k => +mid(near.map(q => q[k])).toFixed(4))]; });
}
// Read that line at any moment, softened so the picture glides and never jumps after him. "cuts" are moments where he is suddenly in another place.
export function reader(T, cuts = [], soft = .9) {
  if (!T?.length) return null; const part = t => { let n = 0; for (const c of cuts) if (t >= c) n++; return n; }, P = T.map(p => part(p[0])); let last = null, at = null;
  return t => {
    if (at !== null && Math.abs(t - at) < 1e-4) return last; const me = part(t), o = [0, 0, 0]; let s = 0, near = null, nd = 1e9;
    for (let i = 0; i < T.length; i++) { const d = Math.abs(T[i][0] - t); if (P[i] !== me) continue; if (d < nd) { nd = d; near = T[i]; } if (d > soft * 4) continue; const w = Math.exp(-d * d / (2 * soft * soft)); s += w; for (let k = 0; k < 3; k++) o[k] += w * T[i][k + 1]; }
    at = t; last = s > 1e-3 ? { x: o[0] / s, chin: o[1] / s, top: o[2] / s } : near ? { x: near[1], chin: near[2], top: near[3] } : { x: T[0][1], chin: T[0][2], top: T[0][3] }; last.far = nd; return last;
  };
}
// Off to one side, moving around, or far from the camera: how close to come, and how high the picture sits. Null for a clip that is framed well.
export function framing(faces, T, cuts) {
  const F = faces.filter(f => f?.box); if (F.length < 5) return null; const see = reader(T, cuts), off = T.map(p => Math.abs(see(p[0]).x - .5)).sort((a, b) => a - b), dx = off[Math.floor(off.length * .85)], top = mid(F.map(f => f.top)), h = mid(F.map(f => f.chin)) - top, far = h < .15;
  if (!(h > .03) || (dx < .06 && !far)) return null; const z = Math.min(1.25, Math.max(1.05, .34 / h), Math.max(dx < .06 ? 1 : 1 / (1 - 2 * Math.min(.2, dx)), far ? .19 / h : 1)); if (z < 1.04) return null; // a face that already fills the picture only gets a little closer
  return { z: +z.toFixed(4), y: +hold(Math.min(top + h / 2 - .42 / z, top - h * .45 - .03 / z), 0, 1 - 1 / z).toFixed(4), x: +hold(mid(T.map(p => p[1])) - .5 / z, 0, 1 - 1 / z).toFixed(4), go: 1 };
}

// ---------- shake ----------
// How far the picture slid between two small grey stills. Only the sides and the top are read, because the middle is him, and he may move.
const GW = 90, GH = 160; export const SMALL = [GW, GH];
export function grey(d, n = GW * GH) { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; return o; }
export function slide(A, B, w = GW, h = GH) {
  let u = 0, v = 0; const tall = h > w;
  for (let turn = 0; turn < 5; turn++) {
    let xx = 1e-4, yy = 1e-4, xy = 0, bx = 0, by = 0; const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv;
    for (let y = 6; y < h - 7; y += 1) for (let x = 6; x < w - 7; x++) {
      if (y > h * .16 && x > w * (tall ? .2 : .28) && x < w * (tall ? .8 : .72)) continue; const i = y * w + x, sx = x + iu, sy = y + iv; if (sx < 1 || sy < 1 || sx > w - 3 || sy > h - 3) continue;
      const j = sy * w + sx, b = (B[j] * (1 - fu) + B[j + 1] * fu) * (1 - fv) + (B[j + w] * (1 - fu) + B[j + w + 1] * fu) * fv, gx = (A[i + 1] - A[i - 1]) / 2, gy = (A[i + w] - A[i - w]) / 2, e = A[i] - b; if (Math.abs(e) > .25) continue;
      xx += gx * gx; yy += gy * gy; xy += gx * gy; bx += gx * e; by += gy * e;
    }
    const det = xx * yy - xy * xy; if (det < 1e-7) break; const du = (yy * bx - xy * by) / det, dv = (xx * by - xy * bx) / det; u += du; v += dv; if (Math.abs(u) > 12 || Math.abs(v) > 12) return [0, 0]; if (Math.hypot(du, dv) < .01) break;
  }
  return [u / w, v / h];
}
// From the slides to the correction for every still: what is left after the slow, wanted movement is taken away
export function calm(L, soft = .45) {
  const n = L.length, X = new Float64Array(n), Y = new Float64Array(n); let cut = [0]; for (let i = 1; i < n; i++) { const [, dx, dy, jump] = L[i]; if (jump) cut.push(i); X[i] = jump ? 0 : X[i - 1] + dx; Y[i] = jump ? 0 : Y[i - 1] + dy; } cut.push(n); const out = L.map(l => [l[0], 0, 0]);
  for (let c = 0; c + 1 < cut.length; c++) for (let i = cut[c]; i < cut[c + 1]; i++) { let s = 0, x = 0, y = 0; for (const g of [-1, 1]) for (let j = g < 0 ? i : i + 1; j >= cut[c] && j < cut[c + 1]; j += g) { const d = L[j][0] - L[i][0]; if (Math.abs(d) > soft * 3) break; const w = Math.exp(-d * d / (2 * soft * soft)); s += w; x += w * X[j]; y += w * Y[j]; } out[i][1] = X[i] - x / s; out[i][2] = Y[i] - y / s; }
  return out;
}
export const size = K => { const d = K.map(k => Math.max(Math.abs(k[1]), Math.abs(k[2]))).sort((a, b) => a - b); return { rms: Math.sqrt(K.reduce((s, k) => s + k[1] ** 2 + k[2] ** 2, 0) / Math.max(1, K.length)), most: d[Math.floor(d.length * .97)] || 0 }; };
export const SHAKY = .0021; // about 2 to 3 dots on a 1080 wide picture. Below that the phone stood still, or its own steadying was enough.
export const shakeAt = K => { if (!K?.length) return () => null; return t => { let a = 0, b = K.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (K[m][0] <= t + .002) a = m; else b = m - 1; } return Math.abs(K[a][0] - t) < .1 ? K[a] : null; }; }; // the picture that shows at a moment is the last one that started
// room at the edges for the shake to move in
export function withRoom(f, most) { const z0 = f?.z || 1, z1 = Math.min(1.25, z0 / (1 - 2 * hold(most, .008, .035))); const c = f ? [f.x + .5 / z0, f.y + .42 / z0] : [.5, .42]; return { ...f, z: +z1.toFixed(4), x: +hold(c[0] - .5 / z1, 0, 1 - 1 / z1).toFixed(4), y: +hold(c[1] - .42 / z1, 0, 1 - 1 / z1).toFixed(4), calm: 1 }; }

// ---------- coming closer ----------
export const CLOSER = 1.12;
// Picks the moments: a new sentence, best right on a cut, where it also hides the jump. Never while the title or a verse shows, and never too often.
export function zooms(S, P, busy, faceAt) {
  const W = S.words, L = []; let f = -1; const total = P.length ? P.at(-1).o + P.at(-1).n / FPS : 0, sit = i => { const p = P.find(p => i >= p.i0 && i < p.i1); return p && [p, p.o + Math.max(0, W[i].a - p.s)]; };
  for (const p of P) for (let i = p.i0; i < p.i1; i++) { if (W[i].hum || W[i].cut) continue; const b = f, fresh = b < 0 || /[.?!]["'”’)]*$/.test(W[b].w); f = i; if (fresh || i === p.i0) L.push({ i, o: i === p.i0 ? p.o : sit(i)[1], cut: i === p.i0 && p.o > 0, fresh }); }
  const free = (a, b) => !busy.some(v => v.o < b && v.e > a), out = []; let next = 1.5;
  for (let k = 0; k < L.length; k++) {
    const a = L[k]; if (!a.fresh || a.o < next || total - a.o < 1.6) continue; let end = null; for (let j = k + 1; j < L.length; j++) { const d = L[j].o - a.o; if (d < 1.7) continue; if (d > 6.5) break; end = L[j]; if (L[j].fresh || (L[j].cut && d > 2.6)) break; }
    const e = end ? end.o : Math.min(total, a.o + 4.5); if (e - a.o < 1.7 || !free(a.o - .1, e + .1)) continue; const t = P.find(p => a.o < p.o + p.n / FPS - 1e-6), face = faceAt(t.s + a.o - t.o); if (!face) continue;
    out.push({ o: +a.o.toFixed(3), e: +e.toFixed(3), hard: !!a.cut, out: !end || end.cut || e >= total - .05 ? 1 : 0 }); next = e + 3.2;
  }
  return out;
}
const ease = x => { x = hold(x, 0, 1); return x * x * (3 - 2 * x); };
export function closer(Z, t) { for (const v of Z || []) if (t >= v.o - 1e-4 && t < v.e - 1e-4) { const a = v.hard ? 1 : ease((t - v.o) / .4), b = v.out ? 1 : ease((v.e - t) / .4), slow = .02 * hold((t - v.o) / Math.max(1, v.e - v.o), 0, 1); return 1 + (CLOSER - 1 + slow) * Math.min(a, b); } return 1; }

// ---------- everything together ----------
// src is the moment in his clip, t the moment in the finished video
export function view({ frame, see, shake, zoom }, src, t) {
  let x = 0, y = 0, z = 1; const p = see?.(src);
  if (frame) { z = frame.z; x = frame.go && p ? p.x - .5 / z : frame.x; y = frame.y; const k = frame.calm && shake?.(src); const m = frame.calm ? Math.min(.02, (1 - 1 / z) / 4) : 0; x = hold(x, m, 1 - 1 / z - m); y = hold(y, m, 1 - 1 / z - m); if (k) { x += k[1]; y += k[2]; } x = hold(x, 0, 1 - 1 / z); y = hold(y, 0, 1 - 1 / z); }
  let q = p ? closer(zoom, t) : 1;
  if (q > 1) { // grows from the chin up, so the captions keep their distance, and stops before the top of the head leaves the picture
    const ax = hold((p.x - x) * z, .2, .8), ay = hold((p.chin - y) * z, .3, .95), top = (p.top - y) * z; if (top < ay - .05) q = Math.max(1, Math.min(q, (ay - .012) / (ay - Math.min(top, ay - .05)))); x += ax * (1 - 1 / q) / z; y += ay * (1 - 1 / q) / z; z *= q; }
  return z > 1.001 ? { x: hold(x, 0, 1 - 1 / z), y: hold(y, 0, 1 - 1 / z), z } : null;
}
// Light on the face, right where it is in the picture. It fades when no face was seen for a while.
export function lamp(see, f, src, much) { const p = much && see?.(src); if (!p) return null; const h = p.chin - p.top, y = p.chin - h * .36, k = much * (1 - ease((p.far - 1.3) / 1.2)), z = f?.z || 1; return k > .004 ? [(p.x - (f?.x || 0)) * z, (y - (f?.y || 0)) * z, h * .5 * z, k] : null; }
// the bright spot on his face moves along with the picture
export const spotIn = (l, f) => f && l?.spot?.[2] ? { ...l, spot: [(l.spot[0] - f.x) * f.z, (l.spot[1] - f.y) * f.z, l.spot[2] * f.z] } : l;
