// Decides what stays, what is cut and what each caption page says. No screen code in here, so it can be tested alone.
import { addOf, mates } from './join.js';
export const R = 16000, HOP = 160; // loudness is measured every hundredth of a second
export const GAP = 0.3, PAD_IN = 0.06, PAD_OUT = 0.1, FPS = 30;

export function loudness(pcm) {
  const n = Math.floor(pcm.length / HOP), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * HOP, e = k + HOP; k < e; k++) s += pcm[k] * pcm[k]; o[i] = 10 * Math.log10(s / HOP + 1e-10); }
  return o;
}
const pct = (a, p) => { const b = Float32Array.from(a).sort(); return b[Math.min(b.length - 1, Math.floor(p * b.length))] ?? -90; };
export function level(db) { const lo = pct(db, .1), hi = pct(db, .92); return lo + Math.max(6, .32 * (hi - lo)); }

// Where to split long audio for the speech model: the quietest spot between 12 and 24 seconds on.
export function chunks(db) {
  const out = []; let a = 0;
  while (a < db.length) {
    if (db.length - a <= 2400) { out.push([a, db.length]); break; }
    let best = a + 2400, bv = 1e9, run = 0; for (let i = a + 1200 - 15; i < a + 1200; i++) run += db[i];
    for (let i = a + 1200; i < a + 2400; i++) { run += db[i] - db[i - 15]; if (run < bv) { bv = run; best = i - 7; } }
    out.push([a, best]); a = best;
  }
  return out;
}

// Voice with no words on it. It is heard again on its own before anything is decided, because the listener can skip good words in a long stretch.
export function unheard(words, db, dur) {
  const th = level(db) + 3, out = [];
  for (let i = 0; i <= words.length; i++) {
    const a = i ? words[i - 1].e + .12 : 0, b = i < words.length ? words[i].s - .04 : dur; if (b - a < .3) continue;
    let run = null, soft = 0; for (let t = Math.round(a * 100); t <= Math.round(b * 100); t++) {
      if (t < b * 100 && db[t] > th) { run ||= [t, t, 0]; run[1] = t; run[2]++; soft = 0; }
      else if (run && (++soft > 12 || t >= b * 100 - 1)) { if (run[2] >= 28) out.push({ i, a: run[0] / 100, b: run[1] / 100 }); run = null; }
    }
  }
  return out;
}
// Is this sound the front or the back of the word beside it, like the "Me" in "Mexico"? Hear that word with it and without it: if only the whole of it makes the word, it stays.
async function part(words, g, dur, hear, known) {
  const key = w => w.w.toLowerCase().replace(/[^a-z0-9]/g, ''), L = words[g.i - 1], N = words[g.i]; if (g.b - g.a > .6) return false;
  const is = async (from, to, k) => { const r = (await hear(Math.max(0, from), Math.min(dur, to))).filter(x => key(x)); return r.length === 1 && key(r[0]) === k; };
  const bit = w => known && (key(w).length === 1 ? !/^[aio0-9]$/.test(key(w)) : !known.has(key(w)) && !/^[A-Z]/.test(w.w)); // beside a word that is only a bit of a word
  if (N && N.s - g.b < .15 && bit(N)) { N.s = Math.min(N.s, g.a + .04); return true; } if (L && g.a - L.e < .2 && bit(L)) { L.e = Math.max(L.e, g.b); return true; }
  if (N && N.s - g.b < .15 && await is(g.a - .1, N.e + .1, key(N)) && !await is(g.b, N.e + .1, key(N))) { N.s = Math.min(N.s, g.a + .04); return true; }
  if (L && g.a - L.e < .2 && await is(L.s - .08, g.b + .1, key(L)) && !await is(L.s - .08, g.a, key(L))) { L.e = Math.max(L.e, g.b); return true; }
  return false;
}
// Put what the second listen found where it belongs. Real words go in as words; a sound that is no word at all goes in as a mumble, to be cut.
export async function relisten(words, db, dur, hear, known) {
  const add = [];
  for (const g of unheard(words, db, dur)) {
    const from = Math.max(0, g.a - .12), to = Math.min(dur, g.b + .12), near = [words[g.i - 1], words[g.i]].map(w => (w?.w || '').toLowerCase().replace(/[^a-z0-9]/g, '')), late = g.i < words.length && words[g.i].s - g.b < .15;
    const got = (await hear(from, to)).map(w => ({ ...w, s: w.s + from, e: w.e + from, k: w.w.toLowerCase().replace(/[^a-z0-9]/g, '') })).filter(w => w.k);
    const real = got.filter(w => w.p > .5 && (known?.has(w.k) ?? true));
    if (real.length && real.length >= got.length / 2) add.push(...real.filter(w => !(w.k === near[0] && w.s < g.a + .06) && !(w.k === near[1] && late && w.e > g.b - .06)).map(({ k, ...w }) => w));
    else if (!await part(words, g, dur, hear, known)) add.push({ w: '...', s: g.a, e: g.b, p: 0, hum: 1 });
  }
  return [...words, ...add].sort((x, y) => x.s - y.s);
}

// A word that is no word: hear that spot again with a little less around it, and take the new reading only if it all makes sense.
export async function recheck(words, dur, hear, known) {
  if (!known) return words; const key = w => w.w.toLowerCase().replace(/[^a-z0-9]/g, ''), bit = i => { const w = words[i]; return !w.hum && /^[b-hj-np-z]$/i.test(key(w)) && !/^[a-z]?\d|\d$/i.test(w.w) && (w.w !== w.w.toUpperCase() || (w.p ?? 1) < .8) && ![i - 1, i + 1].some(k => words[k] && key(words[k]).length === 1 && !/^[aio]$/.test(key(words[k]))); }, ok = w => w.hum || known.has(key(w)) || /^[A-Z]/.test(w.w) || /\d/.test(w.w) || undouble(w.w, known), out = []; let done = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i]; if ((ok(w) && !bit(i)) || done > 40 || i < 2 || i > words.length - 3) { out.push(w); continue; }
    let fix = null; done++;
    for (const [p, q] of bit(i) ? [[3, 3], [2, 2], [4, 1], [6, 5], [1, 4]] : [[3, 3], [2, 2], [4, 1]]) {
      const a = words[Math.max(0, i - p)], z = words[Math.min(words.length - 1, i + q)], from = Math.max(0, a.s - .1), to = Math.min(dur, z.e + .1); if (to - from > 6) continue;
      const got = (await hear(from, to)).map(x => ({ ...x, s: x.s + from, e: x.e + from })).filter(x => key(x)), l = got.findIndex(x => key(x) === key(words[i - 1]) && Math.abs(x.s - words[i - 1].s) < .4), r = got.findIndex((x, k) => k > l && key(x) === key(words[i + 1]) && Math.abs(x.s - words[i + 1].s) < .4);
      if (l >= 0 && r > l + 1 && r - l <= 4 && got.slice(l + 1, r).every(x => known.has(key(x)))) { fix = got.slice(l + 1, r); break; }
    }
    // only a piece of a word was heard, like "h" for "him": the same line said another time may have it whole
    if (!fix && bit(i)) { const j = words.findIndex((x, k) => k !== i && k > 1 && key(x).length > 1 && key(x)[0] === key(w) && known.has(key(x)) && key(words[k - 1]) === key(words[i - 1]) && key(words[k - 2]) === key(words[i - 2])); if (j > 0) fix = [{ ...w, w: key(words[j]) + (w.w.match(/[.,?!]*$/)[0]) }]; }
    out.push(...(fix || [w]));
  }
  return out;
}

// Move each word's edges to where the sound really starts and dies away.
export function snap(words, db, dur) {
  const th = level(db), at = t => db[Math.max(0, Math.min(db.length - 1, Math.round(t * 100)))];
  const dip = (a, b) => { let m = a, v = 1e9; for (let t = a; t <= b + 1e-6; t += .01) if (at(t) < v) { v = at(t); m = t; } return m; };
  words.forEach((w, i) => {
    if (w.hum) { w.a = Math.max(w.s, i ? words[i - 1].b : 0); w.b = Math.max(w.a + .06, w.e); return; }
    const prev = i ? words[i - 1].b : 0, next = i + 1 < words.length ? words[i + 1].s : dur;
    let a = w.s + .04; const amin = Math.max(prev, w.s - .3); while (a > amin && at(a - .01) > th) a -= .01;
    if (a <= w.s - .29 && w.s - prev > .3) a = dip(w.s - .16, w.s - .06); // sound that isn't this word runs into it
    if (at(a) <= th) { const m = Math.min(w.e, a + .2); let q = a; while (q < m && at(q) <= th) q += .01; if (q < m) a = q; }
    const bmax = Math.min(dur, Math.max(w.e, next - .05), w.e + .45);
    let b = Math.max(a + .05, w.e - .06), quiet = 0; while (b < bmax && quiet < 4) { quiet = at(b) > th ? 0 : quiet + 1; b += .01; }
    if (!quiet && next - w.e > .6) b = dip(w.e + .2, w.e + .36); // a mumble with no words in it: let the word end, and leave the rest to be cut
    w.a = Math.max(0, a); w.b = Math.min(dur, Math.max(w.a + .06, b - quiet * .01));
  });
  shut(words, db, th); whole(words, db, dur, th);
  return words;
}
// Where there is voice at all, as [from, to, seconds of real voice]. Kept with the edit, so no cut can land inside a word.
export function voice(db) {
  const th = level(db), lo = pct(db, .1), soft = lo + Math.max(3.5, (th - lo) * .5), out = []; let r = null, q = 0;
  for (let t = 0; t <= db.length; t++) { if (t < db.length && db[t] > soft) { r ||= [t, t, 0]; r[1] = t + 1; if (db[t] > th) r[2]++; q = 0; } else if (r && (++q > 6 || t === db.length)) { if (r[2] >= 3) out.push(r.map(x => x / 100)); r = null; } }
  return out;
}
// Nobody is quiet for a third of a second in the middle of a word. So a word ends where the voice stops, and the quiet after it is a pause, to be cut.
const STILL = 35;
export function shut(words, db, th) {
  const lo = pct(db, .1), soft = lo + Math.max(3.5, (th - lo) * .5); let n = 0;
  for (const w of words) {
    if (w.hum || w.b - w.a < STILL / 100 + .05) continue; const A = Math.round(w.a * 100), B = Math.round(w.b * 100), run = []; let r = null;
    for (let t = A; t < B; t++) if ((db[t] ?? -99) > soft) { if (r && t - r[1] <= STILL) r[1] = t; else run.push(r = [t, t, 0]); r[2]++; }
    if (!run.length) { if (w.b - w.a > 1.2) { w.b = w.a + .8; n++; } continue; }
    const v = run.find(r => r[2] >= 6) || run.reduce((a, b) => b[2] > a[2] ? b : a); if (B - v[1] - 1 > STILL) { w.b = +((v[1] + 1) / 100).toFixed(3); delete w.o; n++; } if (v[0] - A > STILL) { w.a = +(v[0] / 100).toFixed(3); delete w.i; n++; }
  }
  return n;
}
// Never cut into a word. Some letters hold the breath for a moment, like the X in Mexico, and that tiny silence looks like a pause.
// So any voice left over right beside a word goes back to that word, and the soft start or end of a word gets room of its own (i before it, o after it).
export function whole(words, db, dur, th) {
  const lo = pct(db, .1), hi = pct(db, .92), soft = lo + Math.max(3.5, (th - lo) * .5), at = t => db[t] ?? -99, n = words.length, F = t => Math.round(t * 100);
  const runs = (a, b) => { const out = []; let r = null; for (let t = a; t < b; t++) { if (at(t) > soft) { r ||= { a: t, b: t, top: -99 }; r.b = t + 1; r.top = Math.max(r.top, at(t)); } else if (r) { out.push(r); r = null; } } if (r) out.push(r); return out.filter(r => r.top > th && r.b - r.a >= 2); };
  const goes = (r, gap, reach, far) => gap <= (r.top > hi - 24 ? far : 9) && reach <= (r.top > hi - 24 ? 55 : 22);
  for (let i = 0; i <= n; i++) {
    const p = words[i - 1], w = words[i], A = p ? F(p.b) : 0, B = w ? F(w.a) : F(dur); if (B - A < 3) continue; const R = runs(A, B); if (!R.length) continue;
    if (w && !w.hum) { let c = B; while (R.length) { const r = R[R.length - 1]; if (!goes(r, c - r.b, B - r.a, 15)) break; c = r.a; R.pop(); } if (c < B) w.a = Math.max(p ? p.b : 0, c / 100); }
    if (p && !p.hum) { let c = A; while (R.length) { const r = R[0]; if (!goes(r, r.a - c, r.b - A, 13)) break; c = r.b; R.shift(); } if (c > A) p.b = Math.min(w ? w.a : dur, c / 100); }
  }
  words.forEach((w, i) => { delete w.i; delete w.o; if (w.hum) return; const A = i ? F(words[i - 1].b) : 0, B = i < n - 1 ? F(words[i + 1].a) : F(dur); let a = F(w.a), b = F(w.b); while (a > A && F(w.a) - a < 12 && (at(a - 1) > soft || at(a - 2) > soft)) a--; while (b < B && b - F(w.b) < 20 && (at(b) > soft || at(b + 1) > soft)) b++; const x = (F(w.a) - a) / 100, y = (b - F(w.b)) / 100; if (x > .02) w.i = x; if (y > .05) w.o = y; });
  return words;
}
export const padIn = w => Math.max(PAD_IN, (w.i || 0) + .04), padOut = w => Math.max(PAD_OUT, (w.o || 0) + .05);

// Group words into lines he can read, cut or bring back.
export function lines(words, brk = () => false) {
  const out = []; let cur = null;
  words.forEach((w, i) => {
    const p = words[i - 1];
    if (!cur || brk(i) || w.a - p.b > GAP || w.a < p.a || /[.?!]$/.test(p.w) || (cur.n >= 8 && /,$/.test(p.w)) || cur.n >= 14) { cur = { i, n: 0 }; out.push(cur); }
    cur.n++;
  });
  return out;
}

// The pace: how much quiet stays where a pause is cut. s.space goes from 0, tight, to 100, slow. A sentence that ends gets more of it than a comma does.
// An edit from before has no space set and keeps the tight cut it had.
export const airOf = v => .16 + .74 * (Math.max(0, Math.min(100, v)) / 100) ** 1.4;
export function quietAfter(s, w) { return s.space == null ? 0 : Math.max(PAD_IN + PAD_OUT, airOf(s.space) * (/[.?!…]["'”’)]*$/.test(w.w) ? 1.35 : /[,;:]["'”’)]*$/.test(w.w) ? .85 : .75)); }
// Is this pause long enough to be cut? Never cut one for less than it is worth.
export const cutsGap = (s, w, gap) => gap > Math.max(GAP, s.space == null ? 0 : quietAfter(s, w) + .07);

// The kept pieces of the source, in order, each a whole number of frames long.
// s = { words, keep:{gapIndex:1}, trim:[from,to] }
export function pieces(s, dur) {
  const [t0, t1] = s.trim, W = s.words, out = [], M = mates(s);
  if (!W.length) out.push({ s: t0, e: t1, i0: 0, i1: 0 });
  let cur = null, last = -1;
  W.forEach((w, i) => {
    const add = addOf(s, w.a), p = M.prev[i]; if (w.cut || (!add && (w.b <= t0 || w.a >= t1))) return;
    const joined = cur && last === i - 1 && p === i - 1 && (s.keep[i] || !(s.snip?.[i] ? w.a - W[p].b > .02 : cutsGap(s, W[p], w.a - W[p].b)));
    if (joined) { cur.e = w.b; cur.i1 = i + 1; }
    else {
      const from = p >= 0 ? W[p].b : add?.at || 0;
      let a = s.keep[i] && (p < 0 || W[p].cut || last !== p) ? from : Math.max(from + (p >= 0 && W[p].cut ? W[p].o || 0 : 0), w.a - padIn(w));
      cur = { s: a, e: w.b, i0: i, i1: i + 1, lo: add ? add.at : t0, hi: add ? add.at + add.dur : t1, end: add ? add.at + add.dur : dur }; out.push(cur);
    }
    last = i;
  });
  if (W.length) out.forEach(p => {
    const n = p.i1, x = M.next[n - 1], lim = x >= 0 ? W[x].a : p.end;
    p.e = s.keep[n] && (x === n ? W[n].cut : x < 0 && n === W.length) ? lim : Math.min(Math.max(p.e, lim - .01 - (x >= 0 && W[x].cut ? W[x].i || 0 : 0)), p.e + padOut(W[n - 1]));
  });
  // more room between two lines: the quiet he really left there comes back, first after the line, then before the next one
  if (s.space != null) for (let k = 1; k < out.length; k++) {
    const p = out[k - 1], q = out[k], z = W[p.i1 - 1], w = W[q.i0], want = quietAfter(s, z), x = M.next[p.i1 - 1], v = M.prev[q.i0]; if (s.keep[q.i0] || s.snip?.[q.i0]) continue;
    const far = (x >= 0 ? W[x].a - (W[x].cut ? .01 + (W[x].i || 0) : .01) : p.end), near = v >= 0 ? W[v].b + (W[v].cut ? W[v].o || 0 : 0) : q.lo, back = w.a - q.s, front = p.e - z.b; if (front + back >= want) continue;
    const e = Math.max(p.e, Math.min(far, z.b + Math.max(front, want * .62))), a = Math.min(q.s, Math.max(near, w.a - Math.max(back, want - (e - z.b)))); p.e = Math.max(e, Math.min(far, z.b + want - (w.a - a))); q.s = a;
    if (x === q.i0 && q.s < p.e) q.s = p.e;
  }
  for (let k = 1; k < out.length; k++) if (out[k].s < out[k - 1].e && out[k].s > out[k - 1].s && out[k].lo === out[k - 1].lo) out[k].s = out[k - 1].e; // two soft edges that meet play once
  // what he gave back or took away himself, at the end of the last word (x) or before the first one (y)
  for (let k = 0; k < out.length; k++) { const p = out[k], z = W[p.i1 - 1], a = W[p.i0]; if (z?.x) p.e = Math.max(p.s + .05, p.e + z.x); if (a?.y) p.s = Math.min(p.e - .05, p.s - a.y); }
  for (let k = 1; k < out.length; k++) { const p = out[k - 1], q = out[k]; if (!W.length || p.lo !== q.lo || q.e <= p.s || q.s >= p.e || !(W[p.i1 - 1].x || W[q.i0].y)) continue; if (q.s > p.s) { if (W[q.i0].y && !W[p.i1 - 1].x) q.s = p.e; else p.e = q.s; } }
  let f = 0;
  return out.map(({ lo = t0, hi = t1, end, ...p }) => {
    p.s = Math.max(p.s, lo); p.e = Math.min(p.e, hi);
    p.n = Math.max(0, Math.round((p.e - p.s) * FPS)); p.f = f; p.o = f / FPS; f += p.n; return p;
  }).filter(p => p.n > 0);
}
export const length = P => P.length ? P[P.length - 1].o + P[P.length - 1].n / FPS : 0;

const clean = w => w.replace(/[.,;:"“”]+$/g, '').replace(/^["“'‘]+(?=\w)/, '').replace(/([.,;:?!])['’]$/, '$1').replace(/[.,;:]+$/, '');
// Caption pages: two to six words, at most two rows. measure(text) gives the width in caption units, max is the row width.
const WEAK = new Set('the a an and of to in for with my your his her our their is are was that but or on at by he she we they i you if when'.split(' '));
export function pages(s, P, measure, max) {
  const out = [], W = s.words, all = [], up = s.type?.upper !== false;
  for (const p of P) for (let i = p.i0; i < p.i1; i++) { const w = W[i], c = w.hum || w.mute || /^[b-hj-np-z][.,?!]*$/.test(w.w) ? '' : clean(w.w), t = up ? c.toUpperCase() : c; if (t && !w.cut) all.push({ t, o: Math.max(p.o, p.o + w.a - p.s), i, raw: w.w }); }
  const wide = ws => measure(ws.map(x => x.t).join(' ')), rowsOf = ws => { // one row, or two of about the same width
    if (ws.length < 5 && wide(ws) <= max) return [ws]; let best = null, bv = 1e9; for (let k = 1; k < ws.length; k++) { const a = wide(ws.slice(0, k)), b = wide(ws.slice(k)), v = Math.abs(a - b) + (Math.max(a, b) > max ? 1e6 : 0) + (WEAK.has(ws[k - 1].t.toLowerCase()) ? max * .12 : 0); if (v < bv) { bv = v; best = k; } }
    return ws.length < 2 ? [ws] : bv >= 1e6 ? [ws, [], []] : [ws.slice(0, best), ws.slice(best)]; };
  for (let g = 0; g < all.length;) { // one sentence at a time, split so no word is left alone if it can be helped
    let e = g + 1; while (e < all.length && !/[.?!]['"’]?$/.test(all[e - 1].raw) && all[e].o - all[e - 1].o < 2.5) e++;
    const n = e - g, best = [0], from = [0];
    for (let j = 1; j <= n; j++) { best[j] = 1e9; for (let i = Math.max(0, j - 6); i < j; i++) { const k = j - i, ws = all.slice(g + i, g + j), rows = rowsOf(ws); if (rows.length > 2 && k > 2) continue; const last = all[g + j - 1], c = best[i] + 2 + (k === 1 ? 14 : k === 2 ? 3 : k === 6 ? 1 : 0) + (j < n && !/,$/.test(last.raw) ? 1.5 + (WEAK.has(last.t.toLowerCase()) ? 3 : 0) : 0) + ws.slice(0, -1).filter(x => /,$/.test(x.raw)).length * 1.5; if (c < best[j]) { best[j] = c; from[j] = i; } } }
    const cuts = []; for (let j = n; j > 0; j = from[j]) cuts.unshift([from[j], j]);
    for (const [i, j] of cuts) { const ws = all.slice(g + i, g + j); out.push({ o: ws[0].o, rows: rowsOf(ws).filter(r => r.length).map(r => r.map(({ t, o, i }) => ({ t, o, i }))), count: j - i }); }
    g = e;
  }
  const end = length(P);
  out.forEach((p, k) => { p.e = k + 1 < out.length ? out[k + 1].o : end; });
  if (out.length) out[0].o = Math.min(out[0].o, .0);
  return out;
}
// The listener sometimes writes a sound twice, like "hisis" or "sccene". If taking one copy out makes a real word, use that.
function undouble(w, known) { const lead = w.match(/^[^A-Za-z]*/)[0], tail = w.match(/[^A-Za-z]*$/)[0], c = w.slice(lead.length, w.length - tail.length); for (let n = 5; n >= 1; n--) for (let i = 0; i + 2 * n <= c.length; i++) if (c.slice(i, i + n).toLowerCase() === c.slice(i + n, i + 2 * n).toLowerCase()) { const t = c.slice(0, i + n) + c.slice(i + 2 * n), k = t.toLowerCase().replace(/[^a-z]/g, ''); if (k.length > 2 && known.has(k)) return lead + t + tail; } return null; }
// Names the person wants spelled their way. A spot in the words that sounds close enough gets that spelling.
const far = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; };
export function spell(words, names, known) {
  const key = x => x.toLowerCase().replace(/[^a-z0-9]/g, ''), near = (a, b) => 1 - far(a, b) / Math.max(a.length, b.length, 1);
  for (const name of names) { const N = name.trim().split(/\s+/).filter(key), K = N.map(key); if (!N.length) continue;
    for (let i = 0; i + N.length <= words.length; i++) { const got = K.map((k, j) => near(key(words[i + j].w), k)), avg = got.reduce((a, b) => a + b, 0) / N.length;
      const hit = N.length > 1 ? avg >= .72 && got.every(g => g >= .4) && got.some(g => g > .85) : got[0] >= .75 && (got[0] === 1 || !known?.has(key(words[i].w)));
      if (hit) N.forEach((n, j) => { const w = words[i + j], end = w.w.match(/(['’]s)?[.,?!]*$/)[0]; w.w = n + (key(n).endsWith('s') ? end.replace(/^['’]s/, '') : end); }); } }
  return words;
}
// A word the listener wrote with its own end stuck on twice, and other small slips.
export function brand(words, known) {
  const seen = new Set(words.map(w => w.w.toLowerCase().replace(/[^a-z]/g, '')));
  words.forEach((w, i) => {
    w.w = w.w.replace(/^Jesus's/i, "Jesus'");
    w.w = w.w.replace(/^their['’]re\b/i, m => m[0] + "hey're");
    if (known) { const x = w.w.toLowerCase().replace(/[^a-z]/g, ''); if (x.length > 3 && !known.has(x)) { const f = undouble(w.w, known); if (f) { w.w = f; return; } } }
    const m = w.w.match(/^([A-Za-z]*?([A-Za-z]{2,}))\2([.,?!]*)$/i); if (m && seen.has(m[1].toLowerCase())) w.w = m[1] + m[3];
  });
  return words;
}

// When each verse reference is on screen in the finished cut. list = [{ s, e, text, a, z }]: first and last word, and any nudges in seconds.
export function stamps(S, P, list, from = 0) {
  const W = S.words, end = length(P), out = [];
  for (const v of list) {
    let o = null, e = 0; for (const p of P) for (let i = Math.max(p.i0, v.s); i < p.i1 && i <= v.e; i++) { const w = W[i]; if (w.cut) continue; const at = Math.max(p.o, p.o + w.a - p.s); o ??= at; e = Math.min(p.o + p.n / FPS, p.o + w.b - p.s); }
    if (o == null) continue; o = Math.max(0, o + (v.a || 0)); e = Math.min(end, Math.max(o + 1.6, e + .12 + (v.z || 0))); if (o < from) { o = Math.min(from, end); e = Math.min(end, Math.max(e, o + 1.6)); } if (e - o > .3) out.push({ ...v, o, e });
  }
  out.sort((a, b) => a.o - b.o); out.forEach((v, i) => { const n = out[i + 1]; if (n && v.e > n.o - .04) v.e = Math.max(v.o + .3, n.o - .04); }); return out;
}
