// Sound effects. The sounds sit in lib/sounds*.bin and lib/bed-*.mp3 (free for any use, see lib/sounds-license.txt).
// Each one knows the moment in it that counts, so a landing lands on the very picture it belongs to. Under a voice they play softer.
import { SOUNDS, FILES } from './sounds.js';
import { halves } from './draw.js';
const R = 48000, got = new Map(), files = [], own = new Map(), PIECE = 3700000; let ctx; const db = x => 10 ** (x / 20);
export const isBed = k => !!SOUNDS[k] && !SOUNDS[k][2], nameOf = k => SOUNDS[k]?.[0] || own.get(k)?.name || 'Your sound', secs = k => got.get(k)?.D[0].length / R || SOUNDS[k]?.[4] || 1;
const at = p => new URL(p, import.meta.url), part = i => files[i] ||= fetch(at(`./lib/sounds${i}.bin`)).then(r => { if (!r.ok) throw new Error('no sounds'); return r.arrayBuffer(); }).catch(e => { files[i] = null; throw e; });
export async function decode(buf) { ctx ||= new OfflineAudioContext(2, 1, R); const b = await ctx.decodeAudioData(buf), a = b.getChannelData(0); return [a, b.numberOfChannels > 1 ? b.getChannelData(1) : a]; }
async function bytes(k) { const [, a, n] = SOUNDS[k]; if (!n) { const r = await fetch(at(`./lib/bed-${k}.mp3`)); if (!r.ok) throw new Error('no sound'); return r.arrayBuffer(); } const o = new Uint8Array(n); for (let i = Math.floor(a / PIECE); i * PIECE < a + n && i < FILES; i++) { const b = new Uint8Array(await part(i)), s = Math.max(0, a - i * PIECE), e = Math.min(b.length, a + n - i * PIECE); o.set(b.subarray(s, e), i * PIECE + s - a); } return o.buffer; }
// A sound from his phone or from the search: brought to the same loudness, and it starts where it is clearly there.
export function level(D) {
  const n = Math.min(D[0].length, 7200), x = D[0], y = D[1]; let s = 0, most = 0, top = 1e-6; for (let i = 0; i < x.length; i++) { const v = (x[i] * x[i] + y[i] * y[i]) / 2; s += v; if (i >= n) s -= (x[i - n] * x[i - n] + y[i - n] * y[i - n]) / 2; if (s > most) most = s; top = Math.max(top, Math.abs(x[i]), Math.abs(y[i])); }
  const g = Math.min(db(-21) / Math.sqrt(most / n + 1e-12), .7 / top); let a = 0; while (a < x.length && Math.max(Math.abs(x[a]), Math.abs(y[a])) < top * .12) a++; return { g, sync: Math.min(a / R, 3) };
}
export function setOwn(k, blob, name) { if (own.get(k)?.blob !== blob) got.delete(k); own.set(k, { blob, name }); }
export async function load(k) {
  if (got.has(k)) return got.get(k); let v;
  if (SOUNDS[k]) { const D = await decode(await bytes(k)), bed = isBed(k); let g = 1; if (bed) { let s = 0, top = 1e-6; for (const x of D[0]) { s += x * x; top = Math.max(top, Math.abs(x)); } g = Math.min(db(-28) / Math.sqrt(s / D[0].length + 1e-12), .5 / top); } v = { D, g, sync: SOUNDS[k][3], under: bed ? -6 : SOUNDS[k][5], bed }; }
  else { const o = own.get(k); if (!o) throw new Error('that sound is gone'); let D = await decode(await o.blob.slice().arrayBuffer()); if (D[0].length > R * 20) D = D.map(x => x.slice(0, R * 20)); const l = level(D); v = { D, g: l.g, sync: l.sync, under: -4 }; }
  got.set(k, v); return v;
}

// ---------- which sound goes where ----------
// B roll that shows something with a sound of its own gets that sound. Everything else gets a breath of air.
const FITS = [[/\b(storms?|tempest|thunder\w*|lightning)\b/, 'thunder-far'], [/\b(earthquakes?|quake|volcano)\b/, 'bass-rumble-long'], [/\b(rain\w*|flood\w*)\b/, 'rain'], [/\b(sea|seas|ocean|waves?|ships?|boats?|sail\w*|shipwreck\w*|shore|beach|coast|island)\b/, 'sea'], [/\b(fires?|flames?|burning|campfire|bonfire|torch(es)?)\b/, 'fire'], [/\b(rivers?|streams?|brook|jordan|waterfall)\b/, 'stream'], [/\b(horses?|chariots?|horsemen|cavalry)\b/, 'horse'], [/\b(sheep|lambs?|flock|shepherds?)\b/, 'sheep'], [/\b(donkeys?)\b/, 'donkey'], [/\b(lions?)\b/, 'lion'], [/\b(rooster|cock)\b/, 'rooster'], [/\b(doves?|birds?|eagles?)\b/, 'wings'], [/\b(carpenter|hammer|nails?)\b/, 'hammer'], [/\b(chains?|prison\w*|jail)\b/, 'chains'], [/\b(night|stars?)\b/, 'night'], [/\b(desert|wilderness|wind|dunes?|sand)\b/, 'wind']];
export const fitting = (q, t) => { for (const s of [q, t]) { const x = String(s || '').toLowerCase(); for (const [r, k] of FITS) if (r.test(x)) return k; } return null; };
const AIR = ['whoosh-medium-soft', 'swish-soft', 'whoosh-slow-soft'], loudOf = v => v == null ? 0 : v < 50 ? -14 * (50 - v) / 50 : 8 * (v - 50) / 50;
export function moments({ title, verses = [], rolls = [], zoom = [], mine = {}, end = 1e9, talk = [], srcAt, outAt }) {
  const off = mine.off || {}, to = mine.to || {}, L = [], lines = title ? halves(title).length : 0; let air = 0; const last = {};
  if (title) L.push({ key: 'title', what: 'Opening title', t: 0, p: 4, parts: to.title ? [[to.title, .74]] : Array.from({ length: lines }, (_, i) => [['whoosh-medium-soft', i * .9 + .15], ['impact-medium-soft', i * .9 + .74]]).flat(), k: to.title, name: 'Soft whoosh and landing' });
  for (const v of verses) L.push({ key: 'verse ' + v.id, what: v.text || 'Verse', t: v.o, p: 3, k: 'props-page-turn' });
  rolls.forEach((v, i) => { const b = rolls[i - 1], fresh = !b || Math.abs(b.e - v.o) > .05 || v.o - b.o > 5, fit = fitting(v.q, v.film?.title); if (!fresh && (!fit || b.i0 === v.i0)) return; const late = title && fit && !isBed(fit) && v.o < 2 ? lines * .9 + .8 : 0; L.push({ key: 'roll ' + v.i0, what: 'B roll', t: late && late < v.e - .4 ? late : v.o, e: v.e, p: 2, k: fit, air: !fit }); });
  for (const v of zoom) L.push({ key: 'zoom ' + srcAt(v.o).toFixed(1), what: 'Zoom in', t: v.o + (v.hard ? 0 : .12), p: 1, k: 'whoosh-fast-soft' });
  // Two that fall together become one, and between two there is always some quiet.
  L.sort((a, b) => b.p - a.p || a.t - b.t); const out = []; for (const m of L) if (!out.some(o => !(m.p === 2 && isBed(m.k)) && !(o.p === 2 && isBed(o.k)) && Math.abs(o.t - m.t) < (m.p === 1 ? 8 : 2) && o.key !== m.key) && !out.some(o => o.key === m.key)) out.push(m);
  out.sort((a, b) => a.t - b.t); for (const m of out) { if (m.air) m.k = AIR[air++ % 3]; else if (m.p === 2 && !isBed(m.k)) { if (m.t - (last[m.k] ?? -99) < 15) m.k = AIR[air++ % 3]; else last[m.k] = m.t; } if (to[m.key]) m.k = to[m.key]; m.off = !!off[m.key]; }
  for (const a of mine.add || []) { const t = outAt(a.s); if (t != null) out.push({ key: 'add ' + a.id, add: a, what: 'You added this', t, e: t + (a.len || 6), k: a.k, p: 5 }); }
  const said = (a, b) => talk.some(x => x[0] < b && x[1] > a), g0 = 2 + loudOf(mine.vol);
  return out.map(m => ({ ...m, name: m.parts && !m.k ? m.name : nameOf(m.k), plays: (m.parts || [[m.k, m.t]]).map(([k, t]) => ({ k, t, e: isBed(k) ? Math.min(end, Math.max(m.e || 0, t + 1.5)) : 0, db: g0 + (m.add || to[m.key] ? 3 : 0) + (m.p === 2 && !isBed(k) && !AIR.includes(k) ? -3 : 0), said: said(t - .1, t + Math.min(1.5, secs(k))) })) })).sort((a, b) => a.t - b.t);
}
// The sounds themselves, ready to be heard: where each one starts, and its two channels
export async function ready(list) {
  const out = []; for (const m of list) if (!m.off) for (const p of m.plays) try { const v = await load(p.k), g = v.g * db(p.db + (p.said ? v.under : 0)); if (v.bed) out.push({ t: p.t, X: round(v.D, p.e - p.t, g) }); else out.push({ t: p.t - v.sync, X: v.D, g }); } catch (e) { console.warn('a sound is missing', p.k, e?.message); } return out;
}
// A place's sound goes round and round for as long as the picture shows, comes in softly and goes out softly.
export function round(D, len, g) {
  const n = Math.max(1, Math.round(len * R)), a = 4800, z = D[0].length - 4800, m = 24000, step = z - a - m; const i0 = Math.min(n >> 1, 19200), i1 = Math.min(n >> 1, 28800);
  return D.map(x => { const o = new Float32Array(n); for (let s = 0; s < n; s += step) for (let i = 0; i < z - a && s + i < n; i++) { let w = 1; if (s && i < m) w = Math.sqrt(i / m); if (i >= step) w *= Math.sqrt(1 - (i - step) / m); o[s + i] += x[a + i] * w * g; } for (let i = 0; i < i0; i++) o[i] *= Math.sin(Math.PI / 2 * i / i0) ** 2; for (let i = 0; i < i1; i++) o[n - 1 - i] *= Math.sin(Math.PI / 2 * i / i1) ** 2; return o; });
}
export function mixIn(X, list, gain = 1) { const n = X[0].length; for (const m of list) { const at = Math.round(m.t * R), g = (m.g ?? 1) * gain; for (let c = 0; c < X.length; c++) { const x = X[c], y = m.X[c], end = Math.min(y.length, n - at), tail = end < y.length ? 2400 : 0; for (let i = Math.max(0, -at); i < end; i++) { const head = at < 0 && i < 240 - at ? (i + at) / 240 : 1, v = x[at + i] + y[i] * g * head * (tail && end - i < tail ? (end - i) / tail : 1); x[at + i] = Math.max(-.94, Math.min(.94, v)); } } } return X; }
