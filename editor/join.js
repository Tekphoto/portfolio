// More than one talking clip in one edit. Works on words alone, so it can be tested without a phone.
// Every added clip gets its own stretch of time, far past the end of the clip before it. So a word's time also says which clip it is from,
// while the order of the words says when it plays.
import { matchScript, applyScript } from './script.js';
import { findTakes, applyTakes, norm } from './takes.js';

// The added clip a time belongs to, or null for the clip he started with
export const addOf = (S, t) => { let r = null; for (const a of S.adds || []) if (t >= a.at - 1e-6) r = a; return r; };
export const nextAt = (S, dur) => Math.ceil(Math.max(dur, ...(S.adds || []).map(a => a.at + a.dur))) + 60;
// For each word, the one before and after it in its own clip
export function mates(S) { const last = new Map(), prev = [], next = []; S.words.forEach((w, i) => { const a = addOf(S, w.a), p = last.get(a) ?? -1; prev[i] = p; next[i] = -1; if (p >= 0) next[p] = i; last.set(a, i); }); return { prev, next }; }
// The word finders read pauses from the times. Lend them times that run on, with a breath between two clips, and put the real ones back after.
export function inOrder(S, f) {
  if (!S.adds?.length) return f(); const W = S.words, was = W.map(w => [w.a, w.b]); let by = 0, end = 0;
  W.forEach((w, i) => { if (!i ? addOf(S, w.a) : addOf(S, was[i][0]) !== addOf(S, was[i - 1][0])) by = end + .8 - was[i][0]; w.a += by; w.b += by; end = w.b; });
  try { return f(); } finally { W.forEach((w, i) => { [w.a, w.b] = was[i]; }); }
}
// Only the words of one clip, with that clip's own times
export function only(S, add) {
  const at = add?.at || 0, to = new Map(), words = []; S.words.forEach((w, i) => { if (addOf(S, w.a) === (add || null)) { to.set(i, words.length); words.push({ ...w, a: w.a - at, b: w.b - at }); } });
  return { words, takes: (S.takes || []).filter(t => t.opts.flat().every(i => to.has(i))).map(t => ({ pick: t.pick, opts: t.opts.map(o => o.map(i => to.get(i))) })) };
}
// Put the words in a new order, or leave some out. Everything that points at a word follows it.
export function arrange(S, order) {
  const W = S.words, n = W.length, to = new Map(order.map((o, k) => [o, k])), keep = {}, snip = {}; for (const x of Object.keys(S.snip || {})) if (to.has(+x)) snip[to.get(+x)] = 1;
  for (const x of Object.keys(S.keep || {})) { const i = +x; if (i === n) { if (to.get(n - 1) === order.length - 1) keep[order.length] = 1; } else if (to.has(i) && (i ? to.get(i - 1) === to.get(i) - 1 : to.get(0) === 0)) keep[to.get(i)] = 1; }
  // a stretch of words stays one stretch: if something was put inside it, it ends there
  const span = (a, b) => { let s = -1, e = -1; for (let i = a; i <= b; i++) { const k = to.get(i); if (k == null) continue; if (s < 0) s = e = k; else if (k === e + 1) e = k; else break; } return s < 0 ? null : [s, e]; };
  S.words = order.map(o => W[o]); S.keep = keep; if (S.snip) S.snip = snip;
  S.takes = (S.takes || []).map(t => { const opts = t.opts.map(o => o.filter(i => to.has(i)).map(i => to.get(i))), one = opts[t.pick], left = opts.filter(o => o.length); return one.length && left.length > 1 ? { ...t, opts: left, pick: left.indexOf(one), rough: left.length === opts.length ? t.rough : undefined, eyes: left.length === opts.length ? t.eyes : undefined } : null; }).filter(Boolean).sort((a, b) => a.opts[a.pick][0] - b.opts[b.pick][0]);
  if (S.broll) S.broll = { ...S.broll, items: S.broll.items.map(v => { const r = span(v.i0, v.i1); return r && { ...v, i0: r[0], i1: r[1] }; }).filter(Boolean).sort((a, b) => a.i0 - b.i0) };
  if (S.vs?.add) S.vs = { ...S.vs, add: S.vs.add.map(v => { const r = span(v.s, v.e); return r && { ...v, s: r[0], e: r[1] }; }).filter(Boolean) };
}
// A heard word that has no word of its own in the script joins the one after it, or before it
export function tidy(S) {
  const W = S.words; if (!W.some(w => w.join)) return; const out = new Set();
  W.forEach((w, i) => { if (!w.join) return; let k = i + (w.join > 0 ? 1 : -1); while (out.has(k) && k > 0) k--; if (W[k] && Math.abs(w.a - W[k].a) < 5) { W[k].a = Math.min(W[k].a, w.a); W[k].b = Math.max(W[k].b, w.b); } out.add(i); }); arrange(S, W.map((_, i) => i).filter(i => !out.has(i)));
}
const live = W => W.map((w, i) => i).filter(i => !W[i].cut && !W[i].hum && norm(W[i].w));
// Which lines of the script these words say, and with which words
function heard(words, lines) {
  const on = live(words), r = matchScript(on.map(i => words[i]), lines), at = [], out = new Map(), miss = new Set(r.missing), cut = new Set(r.cut); lines.forEach((l, k) => l.forEach(() => at.push(k)));
  r.pos.forEach((p, j) => { if (p < 0 || cut.has(j) || miss.has(at[p])) return; const k = at[p], h = out.get(k) || { first: on[j], last: on[j], fit: new Set() }; h.last = on[j]; if (r.fit[j]) h.fit.add(p); out.set(k, h); });
  for (const [k, h] of out) if (h.fit.size < Math.max(1, lines[k].length * .5)) out.delete(k); return out;
}
// Work out the cut of an added clip T, and where it goes in S. Gives back { runs: [{ from, to, spot }], lines } or no runs when only he can tell.
export function planClip(S, T, lines, known) {
  T.keep = {}; T.takes = []; const plain = () => applyTakes(T, findTakes(T.words, known)); if (!lines?.length) { plain(); return { why: 'none' }; }
  const A = inOrder(S, () => heard(S.words, lines)), B = heard(T.words, lines), all = [...B.keys()].sort((a, b) => a - b), news = all.filter(k => !A.has(k)), words = L => L.reduce((n, k) => n + B.get(k).fit.size, 0);
  const cutTo = L => { const sub = L.map(k => lines[k]); Object.defineProperty(sub, 'scenes', { value: lines.scenes || [] }); applyScript(T, sub, known); tidy(T); return sub; };
  if (!news.length || words(news) < 3) { if (words(all) > 5) { cutTo(all); return { why: 'have', lines: all }; } plain(); return { why: 'strange' }; }
  const sub = cutTo(news), H = heard(T.words, sub), runs = []; // one run for each place in the script
  const spot = k => { let nx = null; for (const j of [...A.keys()].sort((a, b) => a - b)) if (j > k) { nx = A.get(j).first; break; } let i = (nx ?? S.words.length) - 1; while (i >= 0 && (S.words[i].cut || S.words[i].hum)) i--; return i + 1; };
  [...H.keys()].sort((a, b) => a - b).forEach(s => { const at = spot(news[s]), h = H.get(s), r = runs[runs.length - 1]; if (r?.spot === at) r.lines.push(news[s]); else runs.push({ from: h.first, spot: at, lines: [news[s]] }); });
  if (!runs.length) return { why: 'strange' }; runs[0].from = 0; runs.forEach((r, i) => { r.to = runs[i + 1]?.from ?? T.words.length; }); return { runs, lines: news.filter((_, s) => H.has(s)) };
}
// Put a planned clip in. runs say which of its words go before which word of the edit.
export function putIn(S, T, add, runs, lines) {
  const n = S.words.length, at = add.at; S.adds = [...(S.adds || []), add];
  S.words = [...S.words, ...T.words.map(w => ({ ...w, a: +(w.a + at).toFixed(3), b: +(w.b + at).toFixed(3) }))]; S.takes = [...(S.takes || []), ...T.takes.map(t => ({ ...t, opts: t.opts.map(o => o.map(i => i + n)) }))]; if (S.keep[n]) delete S.keep[n];
  const order = []; for (let i = 0; i <= n; i++) { for (const r of runs) if (r.spot === i) for (let k = r.from; k < r.to; k++) order.push(n + k); if (i < n) order.push(i); }
  arrange(S, order); if (T.seen) S.seen = [...(S.seen || []), ...T.seen.map(f => ({ ...f, t: +(f.t + at).toFixed(2) }))]; if (T.crowd?.length) S.crowd = [...(S.crowd || []), ...T.crowd.map(t => +(t + at).toFixed(2))];
  if (S.match && lines?.length) { const key = x => x.toLowerCase().replace(/[^a-z0-9]/g, ''), got = new Set(lines.map(key)); S.match = { ...S.match, missing: S.match.missing.filter(m => !got.has(key(m))) }; S.match.said = S.match.of - S.match.missing.length; }
}
const mine = (S, id) => { const a = S.adds.find(a => a.id === id); return S.words.map((w, i) => i).filter(i => addOf(S, S.words[i].a) === a); };
// Move an added clip, all of it, to before word number "spot"
export function move(S, id, spot) { const M = mine(S, id), set = new Set(M), order = []; for (let i = 0; i <= S.words.length; i++) { if (i === spot) order.push(...M); if (i < S.words.length && !set.has(i)) order.push(i); } arrange(S, order); }
export function takeOut(S, id) {
  const M = new Set(mine(S, id)), a = S.adds.find(a => a.id === id), end = S.adds[S.adds.indexOf(a) + 1]?.at ?? Infinity, off = t => t >= a.at && t < end; arrange(S, S.words.map((w, i) => i).filter(i => !M.has(i)));
  S.adds = S.adds.filter(x => x !== a); if (!S.adds.length) delete S.adds; if (S.seen) S.seen = S.seen.filter(f => !off(f.t)); if (S.crowd) S.crowd = S.crowd.filter(t => !off(t));
}
