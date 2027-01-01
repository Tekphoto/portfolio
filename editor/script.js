// Matches what he said to the script he pasted. Works on words alone.
import { scriptRefs } from './bible.js';
import { norm, same, findTakes } from './takes.js';

// A note that asks for B roll. Never spoken.
export const NOTE = /[\[(]\s*b[\s-]?rolls?\s*[:.,-]?\s*([^\])\n]{2,160})[\])]|^[ \t]*b[\s-]?rolls?[ \t]*[:.][ \t]*(.{2,160})$/gim;
// The time the pictures should fit: a line like Time period: Bible times. Never spoken.
export const PERIOD = /\[\s*(?:time[ \t-]*)?(?:period|era)\s*[:=.-]\s*([^\]\n]{2,60})\]|\(\s*(?:time[ \t-]*)?(?:period|era)\s*[:=]\s*([^)\n]{2,60})\)|^[ \t*]*(?:time[ \t-]*)?(?:period|era)[ \t]*[:=][ \t]*([^\n]{2,60})$/gim;
export const periodOf = text => { const m = [...String(text || '').replace(/\r/g, '').matchAll(PERIOD)][0]; return m ? (m[1] || m[2] || m[3]).replace(/["“”*]/g, '').replace(/[.\s]+$/, '').trim() : ''; };
// His format: a title in quotes, then Scene 1. the hook. "spoken words", and so on, then hashtags. Only the spoken words come back.
export function parseScript(text) {
  text = String(text || '').replace(/\r/g, '').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(NOTE, ' ').replace(PERIOD, ' ').trim(); if (!text) return { title: '', lines: [] };
  text = scriptRefs(text).text.replace(/(^|\s)#[A-Za-z0-9_]+/g, ' ').trim();
  let title = ''; const t = text.match(/^\s*"([^"\n]{2,90})"\s*(?:\n|$)/); if (t && text.length > t[0].length + 20) { title = t[1].replace(/\.$/, ''); text = text.slice(t[0].length); }
  if (!title) { const m = text.match(/(?:^|\s)scene\s+(?:\d+|one)\b/i), head = m && text.slice(0, m.index).split('\n').map(l => l.trim()).filter(Boolean); if (head?.length && head[0].length <= 90) title = head[0].replace(/^title\s*[:.]\s*/i, '').replace(/^["'*#\s]+|["'*\s]+$/g, '').replace(/\.$/, ''); }
  let said, about = []; const label = /(?:^|\s)scene\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b[.:)]?/gi;
  if (label.test(text)) {
    about = text.split(label).slice(1).map(p => { const a = p.indexOf('"'); return a > 0 ? p.slice(0, a).replace(/[\[(][^\])]*[\])]/g, ' ').split(/\s+/).map(norm).filter(Boolean).slice(0, 12) : []; });
    said = text.split(label).slice(1).map(p => { const a = p.indexOf('"'), z = p.lastIndexOf('"'); return a >= 0 && z > a ? p.slice(a + 1, z) : p.replace(/^\s*(the hook|the close|hook|close)\.?/i, ''); });
  } else { // a plain script: a short first line on its own is the title, and notes to self are not spoken
    const T = text.match(/^\s*title\s*[:.]\s*(.+)$/im); if (T && !title) { title = T[1].replace(/^["']|["'.]+$/g, ''); text = text.replace(T[0], ''); }
    if (!title) { const f = text.match(/^\s*([^\n]{2,70})\n\s*\n/); if (f && !/[.?!,:]["']?$/.test(f[1].trim()) && f[1].trim().split(/\s+/).length <= 9 && text.length > f[0].length + 20) { title = f[1].trim().replace(/^[#*"']+\s*|[*"']+$/g, ''); text = text.slice(f[0].length); } }
    text = text.replace(/\[[^\]\n]*\]/g, ' ').replace(/^\s*\([^)\n]*\)\s*$/gm, '').replace(/^\s*(?:\d+:)?\d+:\d\d(?:\s*(?:to|-)\s*(?:\d+:)?\d+:\d\d)?\s*/gm, '').replace(/^\s*[#*]*\s*(?:hook|intro|outro|cta|call to action|narrator|host|speaker|me|voice ?over|vo|body|main|close|closing|point \d+|part \d+)\s*[*]*:\s*/gim, '').replace(/([^.?!:,;"'\s])[ \t]*\n\s*\n/g, '$1.\n\n');
    said = [/^\s*"[\s\S]*"\s*$/.test(text) ? text.trim().slice(1, -1) : text]; }
  const lines = [];
  for (const s of said) for (const x of s.replace(/"/g, '').replace(/\s+/g, ' ').match(/[^.?!]+[.?!]*['"]*\s*/g) || []) { const w = x.trim().split(' ').filter(y => norm(y)); if (w.length) { if (lines.length && w.length < 3 && lines[lines.length - 1].length < 6 && lines.fresh !== lines.length) lines[lines.length - 1].push(...w); else lines.push(w); } }
  const w3 = x => x.replace(/[\[(][^\])]*[\])]/g, ' ').split(/\s+/).map(norm).filter(Boolean), scenes = said.length > 1 ? said.map((x, k) => ({ w: w3(x), about: about[k] || [] })).filter(x => x.w.length).map(x => ({ first: x.w.slice(0, 4), last: x.w.slice(-4), about: x.about })) : [];
  Object.defineProperty(lines, 'scenes', { value: scenes }); return { title, lines };
}
// "Scene four", said out loud to keep his place. The phone can hear it as "seen for", "se" and a mumble, or "seem four".
// He may add its name too, like "scene seven, the close".
// Where the end of one scene and the start of another stand around it, a few such sounds are never part of the video.
const CALL = /^(s?cen+e?s?|se+n+e?s?|seems?|se+|sea|sin|sing|seeing|seat|cease|zine|sean|shen|sane)$/, NUM = /^(\d{1,2}|one|won|two|to|too|three|tree|free|four|for|fore|five|fives?|six|sex|sicks|seven|eight|ate|nine|ten|eleven|twelve)$/;
export function sceneCalls(words, scenes) {
  const out = new Set(); if (!scenes?.length) return out; const W = words.map(w => norm(w.w)), live = i => W[i] && !words[i].hum, n = W.length;
  const near = (i, d, k) => { const r = []; for (; i >= 0 && i < n && r.length < k; i += d) if (live(i)) d < 0 ? r.unshift(W[i]) : r.push(W[i]); return r; };
  const fits = (a, b) => { let h = 0; for (const x of a) if (b.some(y => same(x, y))) h++; return h; };
  // the name after the number, as the script has it, or the usual ones. A scene that itself opens with those words keeps them.
  const EXTRA = [['the', 'hook'], ['the', 'close'], ['the', 'closing'], ['the', 'intro'], ['the', 'outro'], ['the', 'opening'], ['the', 'ending'], ['hook'], ['close'], ['closing'], ['intro'], ['outro']];
  const tail = e => { let best = 0; const at = []; for (let k = e; k < n && at.length < 12; k++) if (live(k)) at.push(k); for (const x of [...scenes.map(s => s.about), ...EXTRA]) if (x?.length > best && x.length <= at.length && x.filter((w, k) => same(w, W[at[k]])).length >= Math.ceil(x.length * .75) && !scenes.some(s => fits(s.first.slice(0, 3), at.slice(0, 3).map(k => W[k])) >= 3)) best = x.length; return best ? at[best - 1] + 1 : e; };
  for (let i = 0; i < n; i++) {
    const one = live(i) && W[i].match(/^(s?cene?|seen|seem|seam)(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)$/); // heard as one word
    if (one) { const e = tail(i + 1); if (!scenes.some(s => s.first[0] === W[i])) for (let k = i; k < e; k++) out.add(k); continue; }
    if (!live(i) || !CALL.test(W[i])) continue; let j = i + 1; while (j < n && !live(j)) j++; let num = j < n && NUM.test(W[j]); if (num && scenes.some(s => s.first[0] === W[j] && s.first[1] === W[j + 1])) num = false; const c = num ? j + 1 : i + 1, e = num ? tail(c) : c, named = e > c, before = near(i - 1, -1, 4), after = near(e, 1, 4);
    const ends = before.length > 1 && scenes.some(s => fits(s.last, before) >= Math.min(3, s.last.length)), starts = after.length > 1 && scenes.some(s => fits(s.first, after) >= Math.min(3, s.first.length)), inside = scenes.some(s => s.first[0] === W[i] || (s.last[s.last.length - 1] === W[i] && fits(s.last, near(i, -1, 4)) >= Math.min(3, s.last.length)));
    if (inside || !(num ? named || ends || starts || /^s?cene$/.test(W[i]) && (i === 0 || words[i].a - words[i - 1].b > .2) : ends && (starts || e >= n || words[i].b - words[i].a < .4))) continue;
    for (let k = i; k < e; k++) out.add(k); for (let k = e; k < n && words[k].hum; k++) out.add(k); for (let k = i - 1; k >= 0 && words[k].hum; k--) out.add(k);
  }
  return out;
}

// two short words heard as one, like "tock" for "to mock"
const dist2 = (a, b) => a.length > 2 && a !== b && b.length - a.length <= 2 && b.length > a.length && a[0] === b[0] && b.endsWith(a.slice(-3)) && b.length <= 9;
// a name the phone misheard: same first letter, mostly the same letters
const near = (a, b) => a[0] === b[0] && a.length > 2 && [...new Set(b)].filter(c => a.includes(c)).length >= new Set(b).size * .6 && Math.abs(a.length - b.length) < 4;
export function matchScript(words, lines) {
  const X = [], at = []; lines.forEach((l, k) => l.forEach(w => { X.push(norm(w)); at.push(k); })); const M = X.length, n = words.length, W = words.map(w => norm(w.w));
  const start = X.map((_, s) => !s || at[s] !== at[s - 1]), NEG = -1e9, wt = x => x.length > 3 ? 2 : 1.1;
  // walk through the speech, always knowing the likeliest spot in the script; one extra spot means "not in the script"
  let P = new Float64Array(M + 1).fill(NEG); const from = []; P[M] = 0; let top = M;
  for (let i = 0; i < n; i++) {
    const Q = new Float64Array(M + 1).fill(NEG), B = new Int16Array(M + 1), pause = !i || words[i].a - words[i - 1].b > .25, jump = P[top];
    for (let s = 0; s < M; s++) {
      let b = NEG, k = M;
      if (s && P[s - 1] > b) { b = P[s - 1]; k = s - 1; }
      for (let d = 2; d <= 5 && s >= d; d++) { const v = P[s - d] - .9 * (d - 1); if (v > b) { b = v; k = s - d; } }
      if (P[s] - 1.1 > b) { b = P[s] - 1.1; k = s; } // an extra word he slipped in
      const j = jump - (start[s] ? 3 : 4.2) - (pause ? 0 : 1.6); if (j > b) { b = j; k = top; }
      Q[s] = b + (same(W[i], X[s]) ? wt(X[s]) : -1.6); B[s] = k;
    }
    let o = P[M] - .15, ok = M; if (P[top] - 2 > o && top !== M) { o = P[top] - 2; ok = top; } Q[M] = o; B[M] = ok;
    from.push(B); P = Q; top = 0; for (let s = 1; s <= M; s++) if (P[s] > P[top]) top = s;
  }
  const pos = new Array(n); let s = top; for (let i = n - 1; i >= 0; i--) { pos[i] = s === M ? -1 : s; s = from[i][s]; }
  // attempts: stretches where he moves forward through the script
  const runs = []; let r = null;
  for (let i = 0; i < n; i++) { if (pos[i] < 0) { r = null; continue; } if (!r || pos[i] < r.last || (pos[i] === r.last && same(W[i], X[pos[i]]) && same(W[r.w[r.w.length - 1]], X[pos[i]]))) { r = { w: [], last: 0 }; runs.push(r); } r.w.push(i); r.last = pos[i]; }
  // every attempt at every line
  const L = lines.map((l, k) => { const a = at.indexOf(k); return { a, len: l.length, opts: [] }; });
  runs.forEach(run => { const by = new Map(); for (const i of run.w) { const k = at[pos[i]]; by.has(k) ? by.get(k).push(i) : by.set(k, [i]); } for (const [k, w] of by) { const hit = new Set(w.filter(i => same(W[i], X[pos[i]])).map(i => pos[i])).size; if (hit) L[k].opts.push({ w, hit: hit / L[k].len, p0: pos[w[0]], p1: pos[w[w.length - 1]] }); } });
  // a line said in two goes: the front of one attempt and the back of the next
  for (const l of L) for (let y = 1; y < l.opts.length; y++) { const b = l.opts[y], a = l.opts[y - 1]; if (b.p0 > l.a && b.hit < .85 && a.p0 < b.p0) { const f = a.w.filter(i => pos[i] < b.p0), h = new Set([...f, ...b.w].filter(i => same(W[i], X[pos[i]])).map(i => pos[i])).size / l.len; if (h > b.hit + .1) { b.w = [...f, ...b.w]; b.p0 = a.p0; b.hit = h; } } }
  // the best attempt at each line, staying in the order he filmed
  let chain = [{ v: 0, end: -1, pick: [] }];
  for (const l of L) {
    const nx = chain.map(c => ({ v: c.v, end: c.end, pick: [...c.pick, -1] }));
    l.opts.forEach((o, j) => { if (o.hit < .34) return; const c = chain.filter(c => c.end < o.w[0]).sort((x, y) => y.v - x.v)[0]; if (c) nx.push({ v: c.v + (o.hit >= .9 ? 1 : o.hit * .9) * Math.min(l.len, 8) + .15 * (j + 1) / l.opts.length, end: o.w[o.w.length - 1], pick: [...c.pick, j] }); });
    nx.sort((x, y) => y.v - x.v || x.end - y.end); chain = []; let lo = Infinity; for (const c of nx) if (c.end < lo) { chain.push(c); lo = c.end; }
  }
  const pick = chain[0]?.pick || [], cut = new Set(), takes = [], fix = [], missing = [];
  L.forEach((l, k) => {
    const j = pick[k]; if (j == null || j < 0) { missing.push(k); return; }
    const keep = new Set(l.opts[j].w); l.opts.forEach((o, y) => { if (y !== j) for (const i of o.w) if (!keep.has(i)) cut.add(i); });
    if (l.opts.length > 1) { const real = l.opts.filter((o, y) => y === j || o.w.length >= 2); if (real.length > 1) takes.push({ opts: real.map(o => o.w), pick: real.indexOf(l.opts[j]) }); }
  });
  // the loose end of a take that was dropped goes with it
  for (let i = 1; i < n; i++) if (pos[i] < 0 && cut.has(i - 1) && words[i].a - words[i - 1].b < .3) { let j = i; while (j < n && pos[j] < 0 && (j === i || words[j].a - words[j - 1].b < .3)) j++; if (j - i <= 14) { const t = takes.find(t => t.opts.some((o, y) => y !== t.pick && o.includes(i - 1))), o = t?.opts.find((o, y) => y !== t.pick && o.includes(i - 1)); for (let k = i; k < j; k++) { cut.add(k); o?.push(k); pos[k] = -2; } } i = j; }
  const flat = lines.flat(); pos.forEach((p, i) => { if (p > 0 && X[p - 1] && pos[i - 1] === p - 2 && dist2(W[i], X[p - 1] + X[p])) { fix.push([i, flat[p - 1] + ' ' + flat[p]]); return; } if (/['’]/.test(words[i].w) && !/['’]\w/.test(flat[p] || '') && !/s['’]?s?$/i.test(words[i].w.replace(/[.,?!]/g, ''))) return; if (/n['’]t/i.test(flat[p] || '') && W[i + 1] === 'not' && !/n['’]t/i.test(words[i].w)) return; if (p >= 0 && (same(W[i], X[p]) || (/^[A-Z]/.test(flat[p]) && near(W[i], X[p]) && pos[i - 1] === p - 1 && pos[i + 1] === p + 1))) fix.push([i, flat[p]]); });
  // "looking for snakes" where the script has "looking for that snake": he changed the line, so the word keeps its own ending
  for (const f of fix) { const [i] = f, p = pos[i]; if (i && p > 0 && pos[i - 1] >= 0 && pos[i - 1] < p - 1 && W[i] === X[p] + 's') f[1] = flat[p].replace(/(\w)(\W*)$/, '$1s$2'); }
  // one unsure word between two that fit: the script knows better
  for (let i = 1; i < n - 1; i++) if (pos[i] === -1 && ((words[i].p ?? .5) < .8 || W[i].length < 3) && pos[i - 1] >= 0 && pos[i + 1] === pos[i - 1] + 2) { pos[i] = pos[i - 1] + 1; fix.push([i, flat[pos[i]]]); }
  // a tiny word heard where the script has one or two, like "in" for "with the"
  for (let i = 1; i < n - 1; i++) if (pos[i] === -1 && /^(a|an|in|on|the|to|of|it|and|is)$/.test(W[i]) && pos[i - 1] >= 0 && pos[i + 1] === pos[i - 1] + 3 && [1, 2].every(k => X[pos[i - 1] + k].length < 5)) { pos[i] = pos[i - 1] + 1; fix.push([i, flat[pos[i]] + ' ' + flat[pos[i] + 1]]); }
  // a word heard here that the script says a moment later is a first try at that word, not this one said wrong
  for (let i = 0; i < n; i++) if (pos[i] >= 0 && W[i].length > 1 && !same(W[i], X[pos[i]]) && (W[i].length > 3 || (words[i].p ?? .5) < .7) && W.slice(i + 1, i + 9).some(y => y !== X[pos[i]] && y.length > 3 && y.startsWith(W[i])) && X.slice(pos[i] + 1, pos[i] + 5).some(x => x.length > 3 && x.startsWith(W[i]))) { pos[i] = -1; const k = fix.findIndex(f => f[0] === i); if (k >= 0) fix.splice(k, 1); }
  const quoted = []; { let q = false; flat.forEach((w, k) => { if (/^['‘]/.test(w) && !/^['‘](t|em|til|cause)\b/i.test(w)) q = true; quoted[k] = q; if (/['’][.,!?;:]*$/.test(w) && !/s['’]$/.test(w)) q = false; }); } // a verse is read word for word, his own lines he may change
  const fits = i => i < 0 || i >= n || (pos[i] >= 0 && same(W[i], X[pos[i]])); // in the middle of a verse the script is trusted
  for (let i = 1; i < n - 1; i++) if (pos[i] >= 0 && ((words[i].p ?? .5) < .75 || (quoted[pos[i]] && [i - 2, i - 1, i + 1, i + 2].filter(fits).length >= (W[i][0] === X[pos[i]][0] ? 3 : 4))) && !same(W[i], X[pos[i]]) && pos[i - 1] === pos[i] - 1 && pos[i + 1] === pos[i] + 1) fix.push([i, flat[pos[i]]]);
  const off = []; for (let i = 0; i < n; i++) if (pos[i] === -1) off.push(i);
  return { takes, cut: [...cut], fix, off, missing, pos, fit: pos.map((p, i) => p >= 0 && same(W[i], X[p])), said: lines.length - missing.length };
}

// ---------- hearing him better, with the script as the guide ----------
// Between two words that fit the script, what was heard is not what the script has. Those short spots are worth a second listen.
function spots(r, W, X, t) { const out = [], on = r.fit.map((f, i) => f ? i : -1).filter(i => i >= 0); for (let k = 1; k < on.length; k++) { const l = on[k - 1], z = on[k], p = r.pos[l], q = r.pos[z], c = z - l - 1, g = q - p - 1; if (q > p && (c || g) && g < 4 && c < 5 && !(c > 1 && !g) && t(z) - t(l) < 3) out.push({ l, z, c, want: X.slice(p + 1, q), p }); } return out; }
// Hear each spot again with a little less around it. Only when the ear itself brings the script's words back do they go in, so a line he changed stays changed.
export async function askAgain(words, lines, dur, hear) {
  if (!lines?.length || words.length < 8) return words; const X = lines.flat(), V = words.map(w => ({ ...w, a: w.s, b: w.e })), r = matchScript(V, lines), S = spots(r, V, X, i => words[i].s).slice(0, 30), swap = [];
  for (const { l, z, c, want } of S) {
    const need = want.map(norm), a = norm(words[l].w), b = norm(words[z].w); if (V.slice(l + 1, z).map(w => norm(w.w)).join(' ') === need.join(' ')) continue; let hits = 0, best = null;
    for (const [m, n] of [[1, 1], [2, 2], [0, 1], [3, 1], [1, 3]]) {
      const from = Math.max(0, words[Math.max(0, l - m)].s - .1), to = Math.min(dur, words[Math.min(words.length - 1, z + n)].e + .1); if (to - from > 7) continue;
      const got = (await hear(from, to)).map(x => ({ ...x, s: x.s + from, e: x.e + from, k: norm(x.w) })).filter(x => x.k);
      for (let i = 0; i + need.length + 1 < got.length; i++) if (same(got[i].k, a) && need.every((x, j) => got[i + 1 + j].k === x) && same(got[i + 1 + need.length].k, b) && got.slice(i + 1, i + 1 + need.length).every(x => (x.p ?? 1) > .4)) { hits++; best ??= got.slice(i + 1, i + 1 + need.length); break; }
      if (hits >= (need.length ? 1 : 2)) break;
    }
    if (best && hits >= (need.length ? 1 : 2)) swap.push({ l, z, c, best });
  }
  for (const { l, z, c, best } of swap.reverse()) { const s = words[l + 1].s, e = words[z - 1]?.e; if (best.length) { best[0].s = Math.max(best[0].s, words[l].e - .02); words.splice(l + 1, c, ...best.map(({ k, ...x }) => x)); } else { words[z].s = Math.min(words[z].s, s); words.splice(l + 1, c); } }
  return words;
}
// A small word said so fast that the ear skipped it, like "that" in "looking for that snake". It goes back in only if there is more voice in that spot than the next word needs.
const takes1 = w => .028 + .0545 * norm(w).length;
export function smallWords(words, lines, voiced) {
  if (!lines?.length || words.length < 8) return words; const X = lines.flat(), r = matchScript(words, lines), add = [];
  for (let z = 1; z < words.length; z++) { const l = z - 1, p = r.pos[l]; if (!r.fit[l] || !r.fit[z] || r.pos[z] !== p + 2 || words[l].hum) continue; const m = X[p + 1], gap = words[z].a - words[l].b; if (!/^(that|the|a|an|it|is|to|of|and|his|her|he|in|i)$/.test(norm(m)) || gap < .05 || gap > .3) continue;
    if (voiced(words[l].b, words[z].b) - takes1(words[z].w) >= takes1(m) * .62) { const from = words[l].b + .01, to = Math.max(words[z].a, from + .09); add.push([z, { w: m, s: from, e: to, a: from, b: to, p: .6 }]); words[z].a = Math.max(words[z].a, to); } }
  for (const [z, w] of add.reverse()) words.splice(z, 0, w); return words;
}
// Words of the script that nobody heard, with voice right where they belong: that voice is those words, so it stays and gets their name.
// "sound" gives how much voice there is between two times and where it starts and ends. Without it only the mumbles already in the list are looked at.
export function lostWords(words, lines, sound) {
  if (!lines?.length || words.length < 8) return words; const X = lines.flat(), on = words.map((w, i) => i).filter(i => !words[i].hum && norm(words[i].w)), r = matchScript(on.map(i => words[i]), lines), add = [];
  for (let k = 0; k <= on.length; k++) {
    const l = k ? on[k - 1] : -1, z = k < on.length ? on[k] : words.length; if ((k && !r.fit[k - 1]) || (k < on.length && !r.fit[k])) continue; const p = k ? r.pos[k - 1] : -1, q = k < on.length ? r.pos[k] : X.length, g = q - p - 1; if (g < 1 || g > 3) continue;
    const want = X.slice(p + 1, q), need = want.reduce((s, w) => s + takes1(w), 0), hums = []; for (let i = l + 1; i < z; i++) if (words[i].hum) hums.push(i);
    const got = sound ? sound(k ? words[l].b : 0, z < words.length ? words[z].a : 1e9) : hums.length ? [hums.reduce((s, i) => s + words[i].b - words[i].a, 0), words[hums[0]].a, words[hums[hums.length - 1]].b] : [0]; if (got[0] < Math.max(.1, need * .6) || got[0] > need * 3 + .4 || got[2] - got[1] > got[0] * 2 + .3) continue;
    const w = { w: want.join(' '), s: got[1], e: got[2], a: got[1], b: got[2], p: .6 };
    if (hums.length) { Object.assign(words[hums[0]], w); delete words[hums[0]].hum; hums.slice(1).forEach(i => { words[i].a = words[i].b = got[2]; }); } else add.push([z, w]);
  }
  for (const [z, w] of add.reverse()) words.splice(z, 0, w); return words;
}
// How alike two bits of speech sound, from their letters
const sound = t => t.toLowerCase().replace(/n['’]t\b/g, 'nan').replace(/nnan/g, 'nan').replace(/(\w{3})e\b/g, '$1').replace(/[^a-z]/g, '').replace(/ph/g, 'f').replace(/x/g, 'ks').replace(/ck|[cq]/g, 'k').replace(/z/g, 's').replace(/[aeiouy]+/g, 'a').replace(/(.)\1+/g, '$1');
const alike = (a, b) => { a = sound(a); b = sound(b); let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return 1 - p[b.length] / Math.max(a.length, b.length, 1); };
// Still not the script's words, but they sound like them, like "was in a show" for "wasn't a show", or they are no words at all: the caption takes the script's.
// Words he really said another way sound different, so they stay. A heard word with no word of its own joins its neighbor.
function trust(W, r, sub, X, known) {
  const n = W.length, at = new Array(n).fill(-3), fit = []; sub.forEach((i, k) => { at[i] = r.pos[k]; fit[i] = r.fit[k]; }); const on = []; for (let i = 0; i < n; i++) if (fit[i] && !W[i].cut) on.push(i); const done = new Set(), back = new Map(sub.map((i, k) => [i, k]));
  for (let k = 1; k < on.length; k++) {
    const l = on[k - 1], z = on[k], p = at[l], q = at[z], g = q - p - 1, mid = []; for (let i = l + 1; i < z; i++) if (norm(W[i].w) && !W[i].hum) mid.push(i); const c = mid.length; if (!c || q <= p || g > 3 || c > 4 || W[z].a - W[l].b > 2.2) continue;
    const gap = i => W[i].a - W[i - 1].b; let close = gap(l + 1) <= .3 || gap(z) <= .3; for (let i = l + 2; i < z; i++) if (gap(i) > .3) close = false; if (!close) continue;
    const want = X.slice(p + 1, q), heard = mid.map(i => W[i].w), odd = known && heard.some(w => !known.has(norm(w)) && !/\d/.test(w)), name = !g && c === 1 && /^['"]?[A-Z]/.test(X[p]) && /^[A-Z]/.test(X[q]) && !/[.?!,]/.test(X[p]);
    if (mid.some(i => W[i].cut && !odd)) continue; if (!name && (!g || (c === 1 && g === 1 && !odd) || !(odd && c < 3 || alike(heard.join(' '), want.join(' ')) >= (mid.some(i => norm(W[i].w).length > 3 && (W[i].p ?? 1) >= .75) ? .75 : .58)))) continue;
    if (name) { W[mid[0]].join = 1; W[mid[0]].w = ''; } else mid.forEach((i, j) => { W[i].w = j < Math.min(c, g) - 1 || (c > g && j < g) ? want[j] : j >= g ? '' : want.slice(j).join(' '); if (!W[i].w) W[i].join = -1; });
    for (const i of mid) { delete W[i].cut; delete W[i].auto; delete W[i].off; done.add(i); const b = back.get(i); if (b != null) { r.fit[b] = !W[i].join; r.pos[b] = W[i].join ? -4 : Math.min(q - 1, p + 1 + mid.indexOf(i)); } }
  }
  return done;
}

// talk about the filming itself, or to somebody next to him
const SELF = /\b(how (do|would|should) (i|you) (say|pronounce|read)|pronounc\w*|whats next|what comes next|where (was|am) i|what (was|am) i (saying|doing)|hold on|hang on|one sec\w*|(this|the|my) (camera|mic|microphone|phone|battery|teleprompter|recording|script)|let me (fix|see|check|do|try|start|say|get|move|turn|read)|(i|im|am|is it|are we) (still )?(recording|filming)|i forgot|i messed|i cant (say|talk|speak|read)|im sorry|excuse me|be quiet|buddy|(its|it is) (so )?(hot|cold|loud)|that (was|sounded|sounds) (bad|wrong|weird|good|better)|next line)\b/;
const flatN = l => l.reduce((n, x) => n + x.length, 0);
// One or two words standing by themselves, with the script's own words right before and right after them, like a try he gave up on: "by ... and if you want".
// No word of the script is missing there, so it isn't one he said wrong. Words he brought back himself stay.
export function strays(W, lines, skip = new Set()) {
  const on = W.map((w, i) => i).filter(i => !W[i].cut && !W[i].hum && norm(W[i].w)), r = matchScript(on.map(i => W[i]), lines), out = [];
  for (let k = 1; k < on.length; k++) {
    if (r.fit[k]) continue; let j = k; while (j < on.length && !r.fit[j]) j++; const c = j - k, p = k - 1; if (j >= on.length) break;
    if (c <= 2 && r.fit[p] && r.pos[j] === r.pos[p] + 1 && W[on[k]].a - W[on[p]].b > .18 && W[on[j]].a - W[on[j - 1]].b > .25 && !on.slice(k, j).some(i => W[i].auto || W[i].mute || W[i].join || W[i].mine || skip.has(i))) out.push(...on.slice(k, j)); k = j;
  }
  for (const i of out) W[i].cut = W[i].auto = 1; return out;
}
// Script first, then the plain repeat finder for whatever is left.
export function applyScript(S, lines, known) {
  const scenes = lines.scenes;
  for (const w of S.words) { delete w.cut; delete w.auto; delete w.off; }
  if (!S.adds?.length) lostWords(S.words, lines);
  // "keychains" in the script can be heard as "key chains"
  const pair = new Map(), split = new Map(); for (let i = 1; i < S.words.length; i++) { const a = norm(S.words[i - 1].w), b = norm(S.words[i].w); if (a.length > 1 && b.length > 1) pair.set(a + b, a.length); }
  lines = lines.map(l => l.flatMap(w => { const x = norm(w), k = x.length > 5 && pair.get(x), lead = w.search(/[A-Za-z0-9]/); if (!(k && !S.words.some(y => norm(y.w) === x) && /^[A-Za-z0-9]+$/.test(w.slice(lead).replace(/[.,?!:;'"’”]+$/, '')))) return [w]; split.set(x, w); return [w.slice(0, lead + k), w.slice(lead + k)]; }));
  // first set aside what he says to himself, then match the rest
  const calls = sceneCalls(S.words, scenes), own = findTakes(S.words, known); for (const i of [...own.asides, ...own.gave, ...calls]) S.words[i].cut = S.words[i].auto = 1;
  const sub = S.words.map((w, i) => i).filter(i => !S.words[i].auto), r = matchScript(sub.map(i => S.words[i]), lines), back = a => a.map(i => sub[i]);
  const m = { ...r, cut: back(r.cut), off: back(r.off), fix: r.fix.map(([i, t]) => [sub[i], t]), takes: r.takes.map(t => ({ pick: t.pick, opts: t.opts.map(back) })) };
  for (const i of m.cut) S.words[i].cut = 1; for (const [i, t] of m.fix) S.words[i].w = t; for (const i of m.off) S.words[i].off = 1; for (let i = 1; i < S.words.length; i++) { const x = split.get(norm(S.words[i - 1].w) + norm(S.words[i].w)); if (x && !S.words[i].cut && !S.words[i - 1].cut) { S.words[i - 1].w = x; S.words[i].w = ''; S.words[i].join = -1; } } const sure = trust(S.words, r, sub, lines.flat(), known); if (sure.size) m.off = m.off.filter(i => !sure.has(i));
  // little asides the script doesn't have: fillers always, and a few loose words standing by themselves
  const has = new Set(lines.flat().map(norm)), W = S.words, n = W.length, fill = /^(ok|okay|kay|okey|alright|um|uh|hmm|oh|o|sorry)$/; W.forEach(w => { const x = norm(w.w); if (!w.cut && fill.test(x) && !has.has(x)) w.cut = w.auto = 1; });
  const wall = i => i <= 0 || i >= n || W[i].a - W[i - 1].b > .2 || W[i - 1].cut || W[i]?.cut || /[.?!]['"’]?$/.test(W[i - 1].w), fixed = new Set(m.fix.map(f => f[0]));
  for (let i = 0; i < n; i++) if (W[i].off && !W[i].cut) { let j = i; while (j < n && W[j].off && !W[j].cut) j++; if (i && j < n && j - i <= 2 && wall(i) && wall(j) && !W.slice(i, j).some((w, k) => fixed.has(i + k))) for (let k = i; k < j; k++) W[k].cut = W[k].auto = 1; i = j; }
  // a few loose words right after a fumble, all of them said again in the next breath
  for (let i = 1; i < n; i++) if (W[i].off && !W[i].cut && W[i - 1].cut) { let j = i; while (j < n && W[j].off && !W[j].cut) j++; const soon = W.slice(j, j + 9).map(w => norm(w.w)); if (j - i <= 4 && W.slice(i, j).every(w => soon.includes(norm(w.w)))) for (let k = i; k < j; k++) W[k].cut = W[k].auto = 1; i = j; }
  for (let i = 1; i < n - 1; i++) if (norm(W[i].w) === 'so' && W[i].off && !W[i].cut && wall(i)) W[i].cut = W[i].auto = 1;
  // what the script never says goes, once it's clear he is reading this script
  const hit = r.pos.filter(p => p >= 0).length;
  if (m.said >= lines.length * .5 || (hit > 11 && hit > sub.length * .6)) {
    const at = new Array(n).fill(-3), fit = []; sub.forEach((i, k) => { at[i] = r.pos[k]; fit[i] = r.fit[k]; }); const lineAt = []; lines.forEach((l, k) => l.forEach(() => lineAt.push(k)));
    // a phrase tried a few times in the middle of a line: only the last try stays
    let cur = Infinity, nx = -1; for (let i = n - 1; i >= 0; i--) { if (W[i].cut || at[i] < 0) continue; if (nx >= 0 && lineAt[at[i]] === lineAt[cur] ? at[i] > cur || (at[i] === cur && fit[i] && fit[nx]) : false) { W[i].cut = W[i].auto = 1; continue; } cur = at[i]; nx = i; }
    // two or three words said twice in a row, when the script has them once
    const said = lines.flat().map(norm), once = q => { let c = 0; for (let i = 0; i + q.length * 2 <= said.length; i++) if (q.every((x, k) => said[i + k] === x && said[i + q.length + k] === x)) c++; return !c; };
    for (const len of [3, 2]) { const on = W.map((w, i) => i).filter(i => !W[i].cut && norm(W[i].w)); for (let i = 0; i + len * 2 <= on.length; i++) { const q = on.slice(i, i + len).map(k => norm(W[k].w)); if (on[i + len * 2 - 1] - on[i] < len * 2 + 2 && q.every((x, k) => x === norm(W[on[i + len + k]].w)) && once(q)) { for (let k = i; k < i + len; k++) W[on[k]].cut = W[on[k]].auto = 1; i += len - 1; } } }
    // a word or two left over between tries, that isn't what the script says there
    for (let i = 1; i < n; i++) { if (W[i].cut || !W[i - 1].cut || fill.test(norm(W[i - 1].w))) continue; let j = i; while (j < n && !W[j].cut) j++; if (j < n && j - i <= 2 && !fill.test(norm(W[j].w))) { let ok = true; for (let k = i; k < j; k++) if (at[k] >= 0 && fit[k]) ok = false; if (ok) for (let k = i; k < j; k++) W[k].cut = W[k].auto = 1; } i = j; }
    const live = W.map((w, i) => i).filter(i => !W[i].cut);
    for (let a = 0; a < live.length; a++) { if (!W[live[a]].off) continue; let b = a; while (b < live.length && W[live[b]].off) b++; const p = a ? at[live[a - 1]] : -1, q = b < live.length ? at[live[b]] : flatN(lines), gone = p >= -1 && q > p ? q - p - 1 : 0, c = b - a;
      // the script has about as many words he never said right here: he put that line in his own words, or it was misheard
      // or he slipped a few words of his own into the line without stopping: that is a change he made on purpose, so it stays and shows in the list
      let i = live[a], j = live[b - 1]; const i0 = i; while (i > 0 && W[i - 1].cut && fill.test(norm(W[i - 1].w))) i--; const gap = k => k > 0 && k < n ? W[k].a - W[k - 1].b : 9, bad = k => W[k]?.cut && !!norm(W[k].w) && !/^(um+|uh+|ah+|oh?|so|and|okay|ok)$/.test(norm(W[k].w));
      const own = live.slice(a, b).map(k => norm(W[k].w)), self = SELF.test(own.join(' ')), size = x => x.reduce((n, w) => n + norm(w).length, 0), fills = gone > 0 && gone < 4 && c < 5 && a > 0 && b < live.length && !self && lineAt[p] === lineAt[q] && size(own) <= size(lines.flat().slice(p + 1, q)) * 1.7; // one word of the script heard as a few small ones
      const flows = c <= 16 && j - i0 < c + 2 && gap(i) <= .45 && (gap(j + 1) <= .6 || gap(i) <= .36) && !bad(i - 1) && !bad(j + 1) && !self;
      if (gone < c * .5 && !flows && !fills) for (let k = a; k < b; k++) W[live[k]].cut = W[live[k]].auto = 1; a = b; }
  }
  if (m.said >= lines.length * .5 || (hit > 11 && hit > sub.length * .6)) strays(S.words, lines, fixed);
  const left = S.words.map((w, i) => i).filter(i => !S.words[i].cut), f = findTakes(left.map(i => S.words[i]), known), on = new Set(m.off);
  for (const i of [...f.asides, ...f.slips]) if (S.words[left[i]].off) S.words[left[i]].cut = S.words[left[i]].auto = 1;
  S.takes = m.takes.map(t => ({ opts: t.opts, pick: t.pick }));
  for (const t of f.takes) { const o = t.opts.map(o => o.map(i => left[i])); if (o.flat().every(i => on.has(i))) { S.takes.push({ opts: o, pick: t.pick }); o.forEach((x, j) => { if (j !== t.pick) for (const i of x) S.words[i].cut = 1; }); } }
  S.takes.sort((a, b) => a.opts[a.pick][0] - b.opts[b.pick][0]); S.match = { said: m.said, of: lines.length, missing: m.missing.map(k => lines[k].join(' ')) };
}

// The last look before anything is cut. The ear can miss a word he said, and take it for a mumble or for a word the script doesn't have.
// So where a word of the script is missing between two words that fit, and there is voice in that very spot, the voice is that word: it stays and gets its name.
// And a sound with no name that runs on from a word without a stop is the rest of that word, so a cut never lands in the middle of it.
export function mend(S, lines, same1 = () => true) {
  const W = S.words, V = S.vox; if (!V?.length || !W.length) return 0; let n = 0; const held = w => !w.cut && !w.hum, clean = w => { for (const k of ['cut', 'auto', 'off', 'hum', 'was', 'i', 'o']) delete w[k]; };
  const X = (lines || []).flat(), K = W.map((w, i) => i).filter(i => held(W[i]) && norm(W[i].w));
  if (X.length > 7 && K.length > 7) {
    const r = matchScript(K.map(i => W[i]), lines), Y = X.map(norm);
    const row = []; lines.forEach((l, k) => l.forEach(() => row.push(k))); const F = K.map((_, k) => k).filter(k => r.fit[k]);
    for (let f = 1; f < F.length; f++) {
      const k = F[f], l = K[F[f - 1]], p = r.pos[F[f - 1]], q = r.pos[k]; let z = K[k]; if (q <= p + 1 || !same1(W[l].a, W[z].a) || W[z].a <= W[l].b) continue;
      // whole lines he never said can stand in between: then it is the end of the line he was on, or the start of the next one
      let x0 = p + 1, x1 = q; if (q - p > 5) { let e = p + 1; while (e < q && row[e] === row[p]) e++; let c = q; while (c > p + 1 && row[c - 1] === row[q]) c--; if (e - p - 1 > 0 && e - p < 6) x1 = e; else if (q - c > 0 && q - c < 5) x0 = c; else continue; }
      // words he put in himself stay where they are: look only at the sound before them
      const own = []; for (let i = l + 1; i < z; i++) if (held(W[i]) && norm(W[i].w)) own.push(i); if (own.length) { if (own.length >= x1 - x0 && !(own[0] > l + 1 && W[l + 1].a - W[l].b < .05 && W[own[0]].a - W[own[0] - 1].b < .05 && W[own[0]].a - W[l + 1].a > .12)) continue; z = own[0]; }
      const want = X.slice(x0, x1), need = want.reduce((s, w) => s + takes1(w), 0), E = []; for (let i = l + 1; i < z; i++) E.push(i);
      // what he said again around this spot is another try, not the missing word
      const near = new Set([...Y.slice(Math.max(0, p - 25), p + 1), ...Y.slice(q, q + 25)]), first = E[0], on1 = E.length && W[first].a - W[l].b < .05 && norm(W[first].w) !== Y[p] && norm(W[first].w) !== Y[q];
      const other = i => !W[i].hum && norm(W[i].w) && !(i === first && on1) && near.has(norm(W[i].w)) && !want.some(w => norm(w) === norm(W[i].w));
      let from = W[l].b, to = W[z].a, mid = E; const bad = E.filter(other); if (bad.length) { const a = bad[0], b = bad[bad.length - 1], front = E.filter(i => i < a), back = E.filter(i => i > b); if (front.length) { mid = front; to = W[a].a; } else if (back.length && back.every(i => W[i].hum || (W[i].p ?? 1) < .7)) { mid = back; from = W[b].b; } else continue; }
      const R = V.map(([a, b, v]) => { const x = Math.max(a, from), y = Math.min(b, to); return [x, y, y > x ? v * (y - x) / (b - a) : 0]; }).filter(x => x[1] - x[0] > .02 && x[2] > .015); if (!R.length) continue;
      // sounds close together are one stretch. The one that touches the word before it comes first, then the one right before the next word, then the longest
      const G = []; for (const x of R) { const u = G[G.length - 1]; if (u && x[0] - u[1] < .3) { u[1] = x[1]; u[2] += x[2]; } else G.push([...x]); }
      const spare = Math.max(0, W[l].b - W[l].a - takes1(W[l].w) * 1.7), glued = G[0][0] - from < .06 && from === W[l].b, fits = (u, more) => u[2] + more >= Math.max(.07, need * .45) && u[2] <= need * 4.5 + .5;
      const all = [G[0][0], G[G.length - 1][1], G.reduce((s, u) => s + u[2], 0)], u = glued && fits(G[0], spare) ? G[0] : fits(all, 0) && all[1] - all[0] < need * 5 + .8 ? all : to - G[G.length - 1][1] < .15 && fits(G[G.length - 1], 0) ? G[G.length - 1] : G.filter(x => fits(x, 0)).sort((a, b) => b[2] - a[2])[0]; if (!u) continue;
      const M = mid.filter(i => W[i].b > u[0] - .02 && W[i].a < u[1] + .02 && (W[i].cut || W[i].hum)); if (M.some(i => W[i].guest)) continue;
      // he tapped his own cut: a word with a clear name, by itself, that is not the one the script wants, and apart from the words around it
      if (M.length && M.every(i => !W[i].hum && !W[i].auto && !W[i].off) && M.length > want.length + 1) continue;
      let a = u[0], b = u[1]; if (glued && u === G[0] && spare > .05) { W[l].b = +Math.max(W[l].a + .06, W[l].b - spare).toFixed(3); a = W[l].b; delete W[l].o; }
      const text = want.join(' '); if (M.length) { const m = M[0]; clean(W[m]); Object.assign(W[m], { w: text, a: +a.toFixed(3), b: +b.toFixed(3), p: .6, got: 1 }); for (const i of M.slice(1)) { clean(W[i]); Object.assign(W[i], { w: '', a: W[m].a, b: W[m].b, join: -1 }); } for (const t of S.takes || []) t.opts = t.opts.map((o, y) => y === t.pick ? o : o.filter(i => !M.includes(i))); }
      else { W[l].w += ' ' + text; W[l].b = +b.toFixed(3); delete W[l].o; } n++;
    }
    if (S.takes) S.takes = S.takes.filter(t => t.opts.every(o => o.length));
  }
  for (let i = 0; i < W.length; i++) {
    const h = W[i]; if (!h.hum || h.b - h.a < .02) continue; const v = V.find(x => x[0] < h.b - .01 && x[1] > h.a + .01); if (!v) continue;
    const l = W[i - 1], z = W[i + 1], on = l && held(l) && same1(l.a, h.a) && v[0] < l.b - .02 && h.a - l.b < .05, off = z && held(z) && same1(z.a, h.a) && z.a - h.b < .05, end = Math.min(v[1], h.b), u = off && V.find(x => x[0] < z.a - .02 && x[1] > z.a + .02);
    if (on && end - h.a <= .6) { clean(h); Object.assign(h, { w: '', a: l.b, b: +end.toFixed(3), join: -1 }); delete l.o; n++; }
    else if (u && z.a - Math.max(u[0], h.a) <= .4) { const a = Math.max(u[0], h.a); if (a - h.a < .05) { clean(h); Object.assign(h, { w: '', a: +a.toFixed(3), b: z.a, join: 1 }); } else { h.b = +a.toFixed(3); z.a = h.b; } delete z.i; n++; }
  }
  return n;
}
// Names in the script that no dictionary has, like a brand, with the capital words around them.
export function namesIn(text, known) {
  const out = new Set(); if (!known) return [];
  for (const m of String(text || '').matchAll(/(?:[A-Z][A-Za-z0-9'’&]*)(?: (?:[A-Z][A-Za-z0-9'’&]*))*/g)) { let w = m[0].replace(/['’]s\b/g, '').split(' '); const odd = x => x.length > 2 && !known.has(x.toLowerCase().replace(/[^a-z]/g, '')) && !/^(scene|hook)$/i.test(x); while (w.length && /^(The|A|An|And|My|Your|Our|But|So|If|I|Tap|This|That|In|On|At|To|For|From|With)$/.test(w[0])) w.shift(); if (w.length && w.length < 5 && w.some(odd)) out.add(w.join(' ')); }
  return [...out].slice(0, 30);
}
