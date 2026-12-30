// Finds which Bible verse he is reading, from the words alone, and shows only the reference.
// The words to compare against come from two public domain Bibles, the King James and the World English Bible, packed into lib/bible.bin.
export const BOOKS = 'Genesis,Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Judges,Ruth,1 Samuel,2 Samuel,1 Kings,2 Kings,1 Chronicles,2 Chronicles,Ezra,Nehemiah,Esther,Job,Psalm,Proverbs,Ecclesiastes,Song of Solomon,Isaiah,Jeremiah,Lamentations,Ezekiel,Daniel,Hosea,Joel,Amos,Obadiah,Jonah,Micah,Nahum,Habakkuk,Zephaniah,Haggai,Zechariah,Malachi,Matthew,Mark,Luke,John,Acts,Romans,1 Corinthians,2 Corinthians,Galatians,Ephesians,Philippians,Colossians,1 Thessalonians,2 Thessalonians,1 Timothy,2 Timothy,Titus,Philemon,Hebrews,James,1 Peter,2 Peter,1 John,2 John,3 John,Jude,Revelation'.split(',');
const OLD = { thee: 'you', thou: 'you', ye: 'you', thy: 'your', thine: 'your', thyself: 'yourself', hath: 'have', has: 'have', had: 'have', hast: 'have', doth: 'do', does: 'do', did: 'do', dost: 'do', done: 'do', saith: 'say', said: 'say', says: 'say', spake: 'speak', spoke: 'speak', spoken: 'speak', shalt: 'shall', will: 'shall', wilt: 'shall', art: 'be', is: 'be', are: 'be', am: 'be', was: 'be', were: 'be', been: 'be', wast: 'be', unto: 'to', an: 'a', gave: 'give', given: 'give', came: 'come', went: 'go', gone: 'go', knew: 'know', known: 'know', saw: 'see', seen: 'see', took: 'take', taken: 'take', made: 'make', men: 'man', upon: 'on', cometh: 'come', lawful: 'law', brethren: 'brother', behold: 'look', lo: 'look', yahweh: 'lord', cast: 'throw', thrown: 'throw', concerning: 'over', children: 'child', feet: 'foot', sent: 'send', kept: 'keep', written: 'write', wrote: 'write', dont: 'do', cannot: 'can', cant: 'can', isnt: 'be', wont: 'shall', youll: 'you', youre: 'you', ill: 'i', im: 'i', hes: 'he', its: 'it', theyll: 'they', theyre: 'they', well: 'well', were2: 'we', whos: 'who' };
export function stem(w) {
  w = w.toLowerCase().replace(/[^a-z]/g, ''); if (OLD[w]) return OLD[w]; if (w.length > 4) w = w.replace(/(?:ieth|iest|ies|ied)$/, 'y').replace(/(?:eth|est|ing|edst|ed|es|s|ly)$/, m => m === 's' && /ss$/.test(w) ? 's' : ''); else if (w.length === 4) w = w.replace(/([^s])s$/, '$1');
  if (w.length > 3) w = w.replace(/([^aeiouls])\1$/, '$1').replace(/e$/, ''); return OLD[w] || w;
}
export const split = t => t.replace(/[’']/g, '').split(/[^A-Za-z]+/).filter(Boolean).map(stem);

// ---------- the packed Bible ----------
export function unpack(buf) {
  const v = new DataView(buf), nl = v.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nl))), at = 4 + nl + (nl % 2), T = new Uint16Array(buf.slice(at)), voc = new Map(head.words.map((w, i) => [w, i]));
  const refs = []; head.books.forEach((c, b) => c.forEach((n, ch) => { for (let k = 1; k <= n; k++) refs.push([b, ch + 1, k]); }));
  const V = head.words.length, N = refs.length * 2, start = new Uint32Array(N + 1), text = new Uint16Array(T.length); let o = 0, r = 0; // each verse: how many words, then the words. King James first, then the World English.
  for (let i = 0; i < N; i++) { const n = T[r++]; start[i] = o; for (let k = 0; k < n; k++) text[o++] = T[r++]; } start[N] = o;
  const df = new Uint32Array(V), last = new Int32Array(V).fill(-1); for (let i = 0; i < N; i++) for (let k = start[i]; k < start[i + 1]; k++) if (last[text[k]] !== i) { last[text[k]] = i; df[text[k]]++; }
  const NUM = /^(one|two|three|four|five|six|seven|eight|nin|ten|eleven|twelv|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundr|thousand|million|thirteen|fourteen|fifteen|sixteen|year|month|day)$/, idf = Float32Array.from(df, (d, i) => NUM.test(head.words[i]) ? .5 : Math.log(N / Math.max(1, d))), cnt = new Uint32Array(V + 1), rare = 1; for (let k = 0; k < o; k++) cnt[text[k] + 1]++; for (let i = 0; i < V; i++) cnt[i + 1] += cnt[i];
  const post = new Uint32Array(o), fill = cnt.slice(); for (let i = 0; i < N; i++) for (let k = start[i]; k < start[i + 1]; k++) post[fill[text[k]]++] = k;
  const own = new Uint32Array(o); for (let i = 0; i < N; i++) own.fill(i, start[i], start[i + 1]);
  return { voc, words: head.words, refs, start, text, idf, cnt, post, own, half: refs.length, N };
}
let bible; export const openBible = () => bible ||= fetch(new URL('./lib/bible.bin', import.meta.url)).then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).then(unpack).catch(e => { bible = null; throw e; });

export const say = r => { const [b, c, v, w] = r; return `${BOOKS[b]} ${[30, 56, 62, 63, 64].includes(b) ? '' : c + ':'}${v}${w && w !== v ? '-' + w : ''}`; };

// ---------- which verse is this? ----------
const near1 = (a, b) => { if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y; };
function ids(B, w) { const s = stem(w); if (!s) return []; const k = B.voc.get(s); if (k != null) return [k]; if (s.length < 5) return []; const out = []; B.words.forEach((x, i) => { if (near1(s, x)) out.push(i); }); return out.slice(0, 6); }
const val = x => Math.max(.5, Math.min(8, x));
// Line up what he said with one verse: the best stretch, allowing a few changed, added or skipped words.
function align(B, I, from, to, v, list) {
  const a = list ? 0 : B.start[v], text = list || B.text, m = list ? list.length : B.start[v + 1] - a, n = to - from, w = m + 1, S = new Float32Array((n + 1) * w), D = new Uint8Array((n + 1) * w); let best = 0, bi = 0, bj = 0;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const t = text[a + j - 1], hit = I[from + i - 1].includes(t), d = S[(i - 1) * w + j - 1] + (hit ? val(B.idf[t]) : -1.4), u = S[(i - 1) * w + j] - 1.3, l = S[i * w + j - 1] - .7, x = Math.max(0, d, u, l); S[i * w + j] = x; D[i * w + j] = x === 0 ? 0 : x === d ? (hit ? 1 : 2) : x === u ? 3 : 4; if (x > best) { best = x; bi = i; bj = j; }
  }
  const hits = []; let i = bi, j = bj; while (i > 0 && j > 0 && D[i * w + j]) { const d = D[i * w + j]; if (d === 1) hits.unshift([from + i - 1, j - 1]); if (d < 4) i--; if (d !== 3) j--; }
  if (!hits.length) return null; let run = 1, long = 1; for (let k = 1; k < hits.length; k++) { run = hits[k][0] === hits[k - 1][0] + 1 && hits[k][1] === hits[k - 1][1] + 1 ? run + 1 : 1; if (run > long) long = run; }
  const s = hits[0][0], e = hits[hits.length - 1][0]; return { v, score: best, s, e, n: hits.length, long, dense: hits.length / (e - s + 1), part: hits.length / m, j0: hits[0][1], j1: hits[hits.length - 1][1], hits };
}
export function search(B, W, I = W.map(w => ids(B, w))) {
  const n = W.length, sc = new Float32Array(B.N), li = new Int32Array(B.N).fill(-99), lp = new Int32Array(B.N), s0 = new Int32Array(B.N), top = new Map();
  for (let i = 0; i < n; i++) for (const t of I[i]) { const f = B.idf[t]; if (f < 3) continue; for (let k = B.cnt[t]; k < B.cnt[t + 1]; k++) { const p = B.post[k], v = B.own[p]; if (li[v] === i) continue; if (i - li[v] <= 12 && p > lp[v] && p - lp[v] < 16) sc[v] += f; else { sc[v] = f; s0[v] = i; } li[v] = i; lp[v] = p; if (sc[v] >= 8.5) { const key = v * 4096 + s0[v]; if (!(top.get(key)?.sc > sc[v])) top.set(key, { v, sc: sc[v], a: s0[v], b: i }); } } }
  const cand = [...top.values()].sort((a, b) => b.sc - a.sc).slice(0, 900), out = [];
  for (const c of cand) { const r = align(B, I, Math.max(0, c.a - 14), Math.min(n, c.b + 24), c.v); if (r) out.push(r); }
  const seen = new Set(); return out.sort((a, b) => b.score - a.score).filter(r => { const k = r.v + ' ' + r.s; if (seen.has(k)) return false; seen.add(k); return true; });
}

const GOSPEL = [39, 40, 41, 42, 43, 65], PAUL = [44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57], WHO = [[/\b(jesus|christ|savior)\b/, GOSPEL], [/\bpaul\b/, PAUL], [/\b(psalm|david|psalmist)\b/, [18]], [/\b(proverb|solomon)\b/, [19, 20]], [/\bisaiah\b/, [22]], [/\bjeremiah\b/, [23]], [/\bpeter\b/, [59, 60]], [/\bjames\b/, [58]], [/\bmoses\b/, [0, 1, 2, 3, 4]], [/\bmatthew\b/, [39]], [/\bmark\b/, [40]], [/\bluke\b/, [41, 43]], [/\bjohn\b/, [42, 61, 65]], [/\bacts\b/, [43]], [/\bromans\b/, [44]], [/\brevelation\b/, [65]], [/\bgenesis\b/, [0]]];
const CUE = /\b(writ(ten|es?)|wrote|says?|said|saying|told|tells|warned|answered|promised|scriptures?|bible|verses?|gods word|the word|psalms?|proverbs?|paul|jesus|david|isaiah|peter|james|moses|lord|god)\b/, LEAD = /^(says?|said|saying|told|tells|replied|warned|answered|asked|writes|wrote|cried)$/, plain = w => w.toLowerCase().replace(/[^a-z']/g, '').replace(/'/g, ''), STOP = /[.?!:;]['"’”)]*$/;
// "Mark four thirty nine", the way it is written when somebody says it: the same as Mark 4:39
const NUM = Object.fromEntries('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ').map((w, i) => [w, i + 1])), TENS = Object.fromEntries('twenty thirty forty fifty sixty seventy eighty ninety'.split(' ').map((w, i) => [w, 20 + i * 10]));
export function inWords(P) {
  const out = [], num = i => { let n = 0, k = i; if (TENS[P[k]]) { n = TENS[P[k++]]; if (NUM[P[k]] < 10) n += NUM[P[k++]]; } else if (NUM[P[k]]) { n = NUM[P[k++]]; if (n === 1 && P[k] === 'hundred') { k++; if (P[k] === 'and') k++; const r = num(k); return [100 + (r ? r[0] : 0), r ? r[1] : k]; } } return n ? [n, k] : null; };
  for (let i = 0; i < P.length - 2; i++) { let j = i + 1; if (P[j] === 'chapter') j++; const c = num(j); if (!c) continue; let k = c[1]; while (/^(verses?|oh|and)$/.test(P[k] || '')) k++; const v = num(k); if (!v) continue; const pre = /^(first|second|third)$/.test(P[i - 1] || '') ? P[i - 1] + ' ' : ''; const b = P[i].length > 2 ? bookOf(pre + P[i]) ?? bookOf(P[i]) : null; if (b != null) out.push({ r: [b, c[0], v[0]], i: i - (pre ? 1 : 0) }); }
  return out;
}
// W is what he says in order, as written in the captions. Gives back [{ r: [book, chapter, verse, last], s, e, sure, alt }], s and e being the first and last word of the quote.
export function findVerses(B, W, given = []) {
  if (!W.length) return []; const I = W.map(w => ids(B, w)), P = W.map(plain), R = search(B, W, I).filter(r => r.n >= 4 && r.score >= 12), by = new Map(), before = (i, k) => P.slice(Math.max(0, i - k), i).join(' ');
  for (const r of R) { const q = r.v % B.half, k = q + ' ' + Math.round(r.s / 12), o = by.get(k) || by.get(q + ' ' + (Math.round(r.s / 12) - 1)) || by.get(q + ' ' + (Math.round(r.s / 12) + 1)); if (o && Math.min(o.e, r.e) >= Math.max(o.s, r.s)) { if (r.score > o.score * .45) { o.s = Math.min(o.s, r.s); o.e = Math.max(o.e, r.e); } continue; } by.set(k, { ...r, q }); }
  const all = [...by.values()], who = i => { const t = before(i, 14), last = [-1, null]; for (const [re, books] of WHO) { const m = [...t.matchAll(new RegExp(re.source, 'g'))].pop(); if (m && m.index > last[0]) { last[0] = m.index; last[1] = books; } } return last[1]; };
  for (const r of all) { r.cue = CUE.test(before(r.s + 3, 12)) || /^['‘"“]/.test(W[r.s]) || /^['‘"“]/.test(W[r.s - 1] || ''); const b = who(r.s + 3); r.fit = r.score + (b?.includes(B.refs[r.q][0]) ? 3 : 0); }
  // a reference said out loud, like "Mark 4:39 says", settles which of two books with the same words it is
  const T = W.join(' '), told = [...T.matchAll(REF)].map(m => ({ r: readRef(m[0]), i: T.slice(0, m.index).split(' ').length - 1 })).filter(x => x.r); told.push(...inWords(P)); if (told.length) for (const r of all) { const b = B.refs[r.q]; if (told.some(x => x.r[0] === b[0] && x.r[1] === b[1] && b[2] >= x.r[2] - 1 && b[2] <= (x.r[3] || x.r[2]) + 1 && r.s - x.i < 30 && x.i - r.e < 12)) r.fit += 9; }
  const out = [], hit = (a, b) => Math.min(a.e, b.e) - Math.max(a.s, b.s) + 1, near = r => out.some(o => o.r[0] === B.refs[r.q][0] && o.r[1] === B.refs[r.q][1]);
  // a reference written in the script comes first
  for (const g of given) { const L = g.words.map(w => ids(B, w)[0]).filter(x => x != null), a = L.length > 1 && align(B, I, 0, W.length, 0, L); if (!a || a.n < Math.max(2, L.length * .5) || out.some(o => hit(o, a) > 0)) continue;
    const q = B.refs.findIndex(x => x[0] === g.r[0] && x[1] === g.r[1] && x[2] === g.r[2]), c = q < 0 ? [] : [q, q + B.half].map(v => align(B, I, Math.max(0, a.s - 3), Math.min(W.length, a.e + 4), v)).filter(c => c && c.n >= 3 && c.score > 6).sort((x, y) => y.score - x.score); if (c[0] && !g.r[3]) { a.s = c[0].s; a.e = a.e - c[0].e < 4 ? Math.max(a.e, c[0].e) : c[0].e; }
    out.push({ r: g.r, s: a.s, e: a.e, sure: 1, own: 1, score: 999 }); }
  while (true) {
    let best = null; for (const r of all) { if (r.used || out.some(o => hit(o, r) > Math.min(2, r.n * .3))) continue; r.now = r.fit + (near(r) ? 3 : 0); if (!best || r.now > best.now) best = r; }
    if (!best) break; best.used = 1; const r = best, len = r.e - r.s + 1;
    const rivals = all.filter(o => o !== r && o.q !== r.q && hit(o, r) >= len * .6 && (o.fit + (near(o) ? 3 : 0)) > r.now - 2.6), uniq = !rivals.length;
    const strong = r.score >= 23 && r.n >= 7 && r.dense >= .6, mid = r.score >= 16 && r.n >= 6 && r.dense >= .65 && (r.cue || (r.long >= 6 && r.part > .5)) || r.score >= 18 && r.n >= 8 && r.dense >= .7 && (r.cue || r.long >= 6 || r.score >= 21 || r.part > .45), short = r.score >= 13 && r.n >= 5 && r.long >= 5 && r.cue && r.dense > .8;
    if (!(strong || mid || short || (r.score >= 15 && r.n >= 5 && r.dense >= .6))) continue;
    out.push({ r: [...B.refs[r.q]], q: r.q, s: r.s, e: r.e, score: r.score, sure: (strong || mid || short) && uniq ? 1 : 0, ...(uniq ? {} : { alt: rivals.sort((a, b) => b.fit - a.fit).slice(0, 4).map(o => B.refs[o.q]) }) });
  }
  // the verse right after or right before, when he keeps reading
  for (const o of out) if (o.q != null && !o.own) for (const d of [1, -1]) for (let k = 1; k < 9; k++) {
    const q = d > 0 ? o.q + 1 : o.q - 1, x = B.refs[q]; if (!x || x[0] !== o.r[0] || x[1] !== o.r[1]) break; const lo = d > 0 ? o.e + 1 : Math.max(0, o.s - 34), hi = d > 0 ? Math.min(W.length, o.e + 34) : o.s; if (hi - lo < 2) break;
    const c = [q, q + B.half].map(v => align(B, I, lo, hi, v)).filter(Boolean).sort((a, b) => b.score - a.score)[0]; const tiny = c && c.n >= 2 && c.part >= .6 && c.dense > .6 && c.score >= 6.5 && (d > 0 ? c.s - o.e : o.s - c.e) < 3; if (!c || !tiny && (c.n < 5 || c.score < 6.5 || c.dense < .55 || c.part < .3) || (d > 0 ? c.s - o.e > 7 : o.s - c.e > 7) || out.some(p => p !== o && hit(p, c) > 1 && (p.sure || p.score > c.score))) break;
    for (const p of out) if (p !== o && hit(p, c) > 1) p.gone = 1; if (d > 0) { o.e = c.e; o.r[3] = x[2]; o.last = q; } else { o.s = c.s; o.r[3] ??= o.r[2]; o.r[2] = x[2]; } o.q = q; if (!o.sure && !o.alt) o.sure = 1;
  }
  const res = out.filter(o => !o.gone).sort((a, b) => a.s - b.s);
  for (let i = 1; i < res.length; i++) { const a = res[i - 1], b = res[i]; if ((a.sure || b.sure) && !a.alt && !b.alt && !a.own && !b.own && a.r[0] === b.r[0] && a.r[1] === b.r[1] && b.r[2] === (a.r[3] || a.r[2]) + 1 && b.s - a.e < 8) { a.r[3] = b.r[3] || b.r[2]; a.e = b.e; a.sure = 1; res.splice(i--, 1); } }
  // start on the first word he reads, not on "and Jesus said", and end with the sentence
  for (const o of res) {
    if (!o.own) for (let i = o.s; i < Math.min(o.s + 9, o.e - 4); i++) { if (!LEAD.test(P[i])) continue; let j = i + 1; while (j < o.e - 3 && !/[,.:]['"’”]*$/.test(W[j - 1]) && /^(to|unto|him|them|us|her|me|in|with|by|the|his|gods|word|disciples|people)$/.test(P[j])) j++; o.s = j; }
    for (let k = 1; k <= 3 && o.s - k >= 0; k++) { if (/^['‘"“]/.test(W[o.s - k]) || (k < 3 && (o.s - k === 0 || STOP.test(W[o.s - k - 1]) || /,$/.test(W[o.s - k - 1]) && LEAD.test(P[o.s - k - 1]))) && !P.slice(o.s - k, o.s).some(x => LEAD.test(x) || /^(jesus|paul)$/.test(x))) { o.s -= k; break; } if (STOP.test(W[o.s - k])) break; }
    if (!STOP.test(W[o.e]) && !/,['"’”]?$/.test(W[o.e])) for (let k = 1; k <= 4 && o.e + k < W.length; k++) { if (res.some(x => x !== o && x.s === o.e + k)) break; if (STOP.test(W[o.e + k])) { o.e += k; break; } }
  }
  return res.map(({ r, s, e, sure, alt, score }) => ({ r: r.filter(x => x != null), s, e, sure, ...(alt ? { alt } : {}), score: Math.round(score) }));
}

// ---------- references written out ----------
const SHORT = BOOKS.map((b, i) => { const x = b.toLowerCase().replace(/\s/g, ''); return [x, i]; }), ALIAS = { psalms: 18, ps: 18, psa: 18, prov: 19, gen: 0, ex: 1, exod: 1, lev: 2, num: 3, deut: 4, josh: 5, isa: 22, jer: 23, ezek: 25, dan: 26, matt: 39, mat: 39, mt: 39, mk: 40, lk: 41, jn: 42, rom: 44, gal: 47, eph: 48, phil: 49, col: 50, heb: 57, jas: 58, rev: 65, revelations: 65, songofsongs: 21, eccl: 20, zech: 37, mal: 38, hab: 34, '1cor': 45, '2cor': 46, '1thess': 51, '2thess': 52, '1tim': 53, '2tim': 54, '1pet': 59, '2pet': 60, '1sam': 8, '2sam': 9, '1chron': 12, '2chron': 13 };
const bookOf = t => { const x = t.toLowerCase().replace(/[.\s]/g, '').replace(/^(first|i(?=[a-hj-z]))/, '1').replace(/^(second|ii)/, '2').replace(/^(third|iii)/, '3'); return ALIAS[x] ?? SHORT.find(b => b[0] === x)?.[1] ?? SHORT.find(b => x.length > 3 && b[0].startsWith(x))?.[1]; };
const REF = /((?:[123]|I{1,3}|First|Second|Third)?\s?[A-Z][a-z]+(?: of (?:Solomon|Songs))?)\.?\s+(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*(?:-|–|—|to|and|,)\s*(\d{1,3})(?!\s*:))?)?/g;
export function readRef(t) { REF.lastIndex = 0; const m = REF.exec(String(t).replace(/^\s*([123]?\s?)([a-z])/, (x, n, c) => n + c.toUpperCase())); if (!m) return null; const b = bookOf(m[1]); if (b == null) return null; return m[3] ? [b, +m[2], +m[3], ...(m[4] ? [+m[4]] : [])] : [30, 56, 62, 63, 64].includes(b) ? [b, 1, +m[2]] : null; }
// References in the script that are notes, not spoken: in brackets, or right after a closing quote. Gives the script without them, and what each one belongs to.
export function scriptRefs(text) {
  const src = String(text || ''), out = [], one = `(?:[123]|I{1,3}|First|Second|Third)?\\s?[A-Z][a-z]+(?: of (?:Solomon|Songs))?\\.?\\s+\\d{1,3}\\s*:\\s*\\d{1,3}(?:\\s*(?:[-–—,]|to|through|and)\\s*\\d{1,3})?(?![\\d:])`, tail = `(?:\\s*,?\\s*\\(?(?:NKJV|KJV|NIV|ESV|NLT|NASB|CSB|WEB|AMP)\\)?)?`;
  const re = new RegExp(`[(\\[]\\s*((?:on[ -]?screen|screen|show|text|verse|scripture)\\s*[:.,-]?\\s*)?(${one})${tail}\\s*[)\\]]|(?<=['’”"][.,]?\\s*)[-–—~]?\\s*(${one})${tail}(?=\\s*(?:["”.\\n]|$)|\\s+[A-Z])|^[ \\t]*[-–—~]?\\s*(${one})${tail}[ \\t]*[:.]?[ \\t]*$`, 'gm'); let clean = '', at = 0;
  for (const m of src.matchAll(re)) { const r = readRef(m[2] || m[3] || m[4]); if (!r) continue; clean += src.slice(at, m.index); at = m.index + m[0].length; const line = !!m[4], a = clean.replace(/\s+$/, ''), q = a.match(/['‘“"]([^'‘“"”]*(?:[a-z]['’][a-z][^'‘“"”]*)*)['’”"][.,]?$/), after = src.slice(at).match(/^\s*['‘“"]?([^\n]{8,400})/); // [on screen: Acts 28:3] stands ahead of its scene, so it belongs to the first passage quoted after it
    const ahead = m[1] && src.slice(at).split(/(?:^|\s)scene\s+\w+\b/i)[0], quoted = ahead && ahead.match(/(?:^|[\s"“])['‘]([A-Z][^]*?[.,;:?!])['’](?=[\s"”]|$)/);
    let t = quoted ? quoted[1] : ahead ? (ahead.match(/[a-z][^]{8,400}/i) || [''])[0] : !line && q ? q[1] : line && after ? after[1] : (a.match(/[^.?!\n]{4,}[.?!]?['’"”]*$/) || [''])[0]; out.push({ r, words: t.split(/\s+/).filter(w => /[a-z]/i.test(w)).slice(0, 70) }); }
  return { text: clean + src.slice(at), refs: out };
}
