// Turns written lines into the sounds of American English, for the voice in speak.js.
// Dictionary: lib/say.bin, made from Misaki (Apache 2.0) and the CMU Pronouncing Dictionary, with Bible names added by hand.
const VOW = 'AIOWYiuæɑəɛɪʊʌɔɜɐᵊᵻ', STR = 'ˈˌ';
export async function openSay(bytes) {
  const D = new Map(); const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  for (const l of text.split('\n')) { const i = l.indexOf('\t'); if (i > 0) D.set(l.slice(0, i), l.slice(i + 1)); } return D;
}
// ---------- numbers ----------
const ONE = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TEN = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
const ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
export const spellNumber = n => { n = Math.floor(n); if (n < 20) return ONE[n]; if (n < 100) return TEN[n / 10 | 0] + (n % 10 ? ' ' + ONE[n % 10] : ''); if (n < 1000) return ONE[n / 100 | 0] + ' hundred' + (n % 100 ? ' ' + spellNumber(n % 100) : ''); for (const [k, w] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (n >= k) return spellNumber(n / k) + ' ' + w + (n % k ? ' ' + spellNumber(n % k) : ''); return ''; };
const year = n => n % 1000 < 10 ? spellNumber(n) : n % 100 === 0 ? spellNumber(n / 100) + ' hundred' : spellNumber(n / 100) + (n % 100 < 10 ? ' oh ' : ' ') + spellNumber(n % 100);
const ord = n => { const p = spellNumber(n).split(' '), w = p.pop(); p.push(ORD[w] || (w.endsWith('y') ? w.slice(0, -1) + 'ieth' : w + 'th')); return p.join(' '); };
const MORE = { Dr: 'doctor', Mr: 'mister', Mrs: 'missus', Ms: 'miz', St: 'saint', vs: 'versus', etc: 'et cetera', Rev: 'reverend', Jr: 'junior', Sr: 'senior', ft: 'feet', lbs: 'pounds', NKJV: 'New King James Version', KJV: 'King James Version' };
export function plain(t) {
  return t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ')
    .replace(/https?:\S+|www\.\S+/g, '').replace(/#(\w)/g, '$1').replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\b([123]) (?=(Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|John)\b)/g, (_, n) => ['First ', 'Second ', 'Third '][n - 1])
    .replace(/(\d+):(\d+)\s*[-–—]\s*(\d+)/g, (_, a, b, c) => `${spellNumber(+a)}, ${spellNumber(+b)} through ${spellNumber(+c)}`)
    .replace(/\b(\d{1,2}):(\d\d)\s*([AaPp])\.?[Mm]\b\.?/g, (_, h, m, x) => `${spellNumber(+h)} ${+m ? (+m < 10 ? 'oh ' : '') + spellNumber(+m) : ''} ${x.toUpperCase()} M`)
    .replace(/(\d+):(\d+)/g, (_, a, b) => `${spellNumber(+a)}, ${spellNumber(+b)}`)
    .replace(/\$(\d[\d,]*)(?:\.(\d\d))?/g, (_, d, c) => { d = +d.replace(/,/g, ''); return `${spellNumber(d)} ${d === 1 ? 'dollar' : 'dollars'}${+c ? ` and ${spellNumber(+c)} cents` : ''}`; })
    .replace(/(\d+)(?:st|nd|rd|th)\b/g, (_, n) => ord(+n)).replace(/(\d+)%/g, (_, n) => spellNumber(+n) + ' percent')
    .replace(/\b(\d{2})(\d)0s\b/g, (_, a, b) => `${spellNumber(+a)} ${(TEN[b] || '').replace(/y$/, 'ies')}`)
    .replace(/\b(1[1-9]\d\d|20[1-9]\d)\b(?!,\d)/g, n => year(+n)).replace(/\d[\d,]*(\.\d+)?/g, (m, f) => { const n = +m.replace(/,/g, '').replace(/\.\d+$/, ''); return n > 1e12 ? m.replace(/\D/g, '').split('').map(d => ONE[d]).join(' ') : spellNumber(n) + (f ? ' point ' + f.slice(1).split('').map(d => ONE[d]).join(' ') : ''); })
    .replace(/&/g, ' and ').replace(/@/g, ' at ').replace(/\+/g, ' plus ').replace(/\b(Dr|Mr|Mrs|Ms|St|Rev|Jr|Sr)\./g, (_, w) => MORE[w]).replace(/\b(vs|etc|ft|lbs)\b\.?/g, (_, w) => MORE[w]).replace(/\bN?KJV\b/g, w => MORE[w])
    .replace(/\b([AB])\.\s?([DC])\.?(\s?E\.?)?/g, (m, a, b, e) => `${a} ${b}${e ? ' E' : ''}`).replace(/\s*[–—]\s*|\s+-+\s+/g, ', ').replace(/\.\.\.+/g, '…');
}
// ---------- one word ----------
const ends = { s: p => 'ptkfθ'.includes(p.at(-1)) ? p + 's' : 'szʃʒʧʤ'.includes(p.at(-1)) ? p + 'ᵻz' : p + 'z', ed: p => 'pkfθʃsʧ'.includes(p.at(-1)) ? p + 't' : p.at(-1) === 'd' ? p + 'ᵻd' : p.at(-1) !== 't' ? p + 'd' : VOW.includes(p.at(-2)) || p.at(-2) === 'ɹ' ? p.slice(0, -1) + 'ɾᵻd' : p + 'ᵻd', ing: p => p.at(-1) === 't' && (VOW.includes(p.at(-2)) || p.at(-2) === 'ɹ') ? p.slice(0, -1) + 'ɾɪŋ' : p + 'ɪŋ' };
const get = (D, w) => D.get(w) || D.get(w.toLowerCase()) || D.get(w[0].toUpperCase() + w.slice(1).toLowerCase());
const soft = p => p.replace(/ˌ/g, '').replace(/ˈ/g, 'ˌ');
function known(D, w) {
  let p = get(D, w); if (p) return p; const l = w.toLowerCase(), first = (...a) => { for (const x of a) if (x.length > 1 && (p = get(D, x))) return p.split('|')[0]; return ''; };
  if (l.endsWith("'s") && first(w.slice(0, -2))) return ends.s(p.split('|')[0]); if (/s'$|in'$/.test(l) && first(l.endsWith("n'") ? w.slice(0, -1) + 'g' : w.slice(0, -1))) return p.split('|')[0]; if (l.endsWith("'")) return known(D, w.slice(0, -1));
  if (/[^s]s$/.test(l) && first(w.slice(0, -1), ...(l.endsWith('ies') ? [w.slice(0, -3) + 'y'] : []), ...(l.endsWith('es') ? [w.slice(0, -2)] : []))) return ends.s(p.split('|')[0]);
  if (l.endsWith('ed') && first(w.slice(0, -1), w.slice(0, -2), w.slice(0, -3))) return ends.ed(p.split('|')[0]); if (l.endsWith('ing') && first(w.slice(0, -3), w.slice(0, -3) + 'e', w.slice(0, -4))) return ends.ing(p.split('|')[0]);
  if (l.endsWith('eth') && first(w.slice(0, -3), w.slice(0, -2))) return p.split('|')[0] + 'əθ'; if (l.endsWith('est') && first(w.slice(0, -3), w.slice(0, -2))) return p.split('|')[0] + 'əst'; if (l.endsWith('ly') && first(w.slice(0, -2))) return p.split('|')[0] + 'li';
  for (let i = Math.min(l.length - 3, 9); i > 2; i--) { const a = get(D, l.slice(0, i)), b = get(D, l.slice(i)); if (a && b) return a.split('|')[0] + soft(b.split('|')[0]); } // two words in one, like GenesisXtreme or shipwrecked
  return '';
}
// A word no dictionary has: read it letter by letter, by the usual rules of English, with Bible names in mind.
const RULES = [['tion$', 'ʃən'], ['sion$', 'ʒən'], ['iah$', 'ˈIə'], ['aiah$', 'ˈAə'], ['ites$', 'Its'], ['ite$', 'It'], ['ious$', 'iəs'], ['ous$', 'əs'], ['eus$', 'iəs'], ['ius$', 'iəs'], ['ael$', 'Aəl'], ['iel$', 'iəl'], ['uel$', 'uəl'], ['ah$', 'ə'], ['tch', 'ʧ'], ['sch', 'sk'], ['ght', 't'], ['igh', 'I'], ['augh', 'ɔ'], ['ough', 'O'], ['ck', 'k'], ['ch', 'k'], ['sh', 'ʃ'], ['th', 'θ'], ['ph', 'f'], ['wh', 'w'], ['qu', 'kw'], ['^kn', 'n'], ['^wr', 'ɹ'], ['^ps', 's'], ['ng$', 'ŋ'], ['nk', 'ŋk'], ['dge', 'ʤ'], ['gg', 'ɡ'], ['ee', 'i'], ['ea', 'i'], ['oo', 'u'], ['oa', 'O'], ['ou', 'W'], ['ow$', 'O'], ['ow', 'W'], ['oi', 'Y'], ['oy', 'Y'], ['ai', 'A'], ['ay', 'A'], ['aa', 'A'], ['ae', 'i'], ['au', 'ɔ'], ['aw', 'ɔ'], ['ei', 'A'], ['ey$', 'i'], ['eu', 'ju'], ['ew', 'u'], ['ie$', 'i'], ['ie', 'i'], ['ar', 'ɑɹ'], ['er', 'əɹ'], ['ir', 'ɜɹ'], ['or', 'ɔɹ'], ['ur', 'ɜɹ'], ['a(?=[^aeiouwy]e$)', 'A'], ['i(?=[^aeiouwy]e$)', 'I'], ['o(?=[^aeiouwy]e$)', 'O'], ['u(?=[^aeiouwy]e$)', 'u'], ['(?<=[^aeiou][^aeiouwy])e$', ''], ['(?<=[aeiou][^aeiouwy])e$', ''], ['a$', 'ə'], ['i$', 'I'], ['o$', 'O'], ['u$', 'u'], ['y$', 'i'], ['^y', 'j'], ['y', 'ɪ'], ['c(?=[eiy])', 's'], ['c', 'k'], ['^g(?=[iy])', 'ʤ'], ['g', 'ɡ'], ['j', 'ʤ'], ['r', 'ɹ'], ['x', 'ks'], ['^x', 'z'], ['q', 'k'], ['a(?=[^aeiou][aeiou])', 'A'], ['a', 'æ'], ['e(?=[^aeiou][aeiou])', 'i'], ['e', 'ɛ'], ['i', 'ɪ'], ['o(?=[^aeiou][aeiou])', 'O'], ['o', 'ɑ'], ['u(?=[^aeiou][aeiou])', 'u'], ['u', 'ʌ']].map(([a, b]) => [new RegExp(a.replace(/^(\^?)/, '$1').replace(/^/, a[0] === '^' || a.startsWith('(?<') ? '' : ''), 'y'), b]);
export function guess(w) {
  w = w.toLowerCase().replace(/[^a-z]/g, '').replace(/([bdfgklmnprstvz])\1/g, '$1'); if (!w) return ''; let o = '', i = 0;
  while (i < w.length) { let hit = false; for (const [r, p] of RULES) { r.lastIndex = i; const m = r.exec(w); if (m && m.index === i) { o += p; i += m[0].length || 1; hit = true; break; } } if (!hit) o += w[i++]; }
  if (!/[ˈ]/.test(o)) { const v = [...o].map((c, k) => VOW.includes(c) ? k : -1).filter(k => k >= 0), at = v.length > 3 ? v.at(-3) : v[0]; if (at != null) o = o.slice(0, at) + 'ˈ' + o.slice(at); } return o;
}
const letters = (D, w) => { const p = [...w.toUpperCase()].filter(c => /[A-Z]/.test(c)).map(c => D.get(c + '.')).join('').replace(/ˈ/g, 'ˌ'), i = p.lastIndexOf('ˌ'); return i < 0 ? p : p.slice(0, i) + 'ˈ' + p.slice(i + 1); };
// ---------- a whole line ----------
const AFTER_VERB = /^(to|will|can|could|would|should|may|might|must|shall|i|you|we|they|who|not|did|do|does|let|let's|don't|didn't|can't|won't|cannot|never|please|shalt|and)$/, AFTER_NOUN = /^(the|a|an|my|your|his|her|their|our|this|that|these|those|some|of|in|with|no|every|each)$/, HAVE = /^(have|has|had|having|i've|we've|you've|they've|was|were|is|be|been|just|already|ever|never)$/;
export function sounds(D, text) {
  const T = plain(text).match(/[A-Za-z]+(?:['’][A-Za-z]+)*'?|[.,!?;:…"()]/g) || [], low = T.map(x => x.toLowerCase()), W = [];
  T.forEach((w, i) => {
    if (!/[A-Za-z]/.test(w)) return W.push(w); const l = low[i], prev = low[i - 1] || ''; let p;
    if (l === 'read') p = HAVE.test(prev) ? 'ɹˈɛd' : 'ɹˈid'; else if (l === 'a' && w !== 'A' || (w === 'A' && /^[a-z]/i.test(T[i + 1] || '') && !/^[A-Z]$/.test(T[i + 1] || ''))) p = 'ɐ'; else if (l === 'i') p = 'ˌI'; else if (l === 'an') p = 'ɐn'; else if (l === 'the') p = 0; else if (l === 'to') p = 0;
    else if (w.length === 1 || (/^[A-Z]{2,4}$/.test(w) && !get(D, w) && !(/[A-Z]{5}/.test(T[i - 1] + T[i + 1])))) p = letters(D, w);
    else { p = known(D, w) || guess(w); const v = p.split('|'); if (v.length > 1) { const want = AFTER_VERB.test(prev) ? 'V' : AFTER_NOUN.test(prev) ? 'N' : ''; p = (want && v.slice(1).find(x => x[0] === want)?.slice(1)) || v[0]; if (want === 'N' && l.startsWith('live')) p = v[0]; if (l === 'live' && !want) p = /^(on|in|by|for|with|at|among|like|as|here|there|out|through|under|a|the|your|his|,|\.)$/.test(low[i + 1] || '') ? 'lˈɪv' : v[0]; if (l === 'lives' && AFTER_NOUN.test(prev)) p = 'lˈIvz'; } }
    W.push(p === 0 ? l : p);
  });
  for (let i = 0; i < W.length; i++) { const n = (W[i + 1] || '').replace(/[ˈˌ]/g, ''), v = !!n && VOW.includes(n[0]); if (W[i] === 'the') W[i] = v ? 'ði' : 'ðə'; else if (W[i] === 'to') W[i] = v ? 'tʊ' : /^[.,!?;:…")]?$/.test(W[i + 1] || '') ? 'tˈu' : 'tə'; }
  const NUMB = /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(thir|four|fif|six|seven|eigh|nine)teen|(twen|thir|for|fif|six|seven|eigh|nine)ty|hundred)$/; for (let i = 1; i < W.length - 1; i++) if (W[i] === ',' && NUMB.test(low[i - 1]) && NUMB.test(low[i + 1])) W[i] = ',~'; // inside a verse number, so the pacing leaves this little stop alone. The voice itself skips the ~
  let o = ''; W.forEach((x, i) => { const mark = /^[.,!?;:…")]~?$/.test(x) && x !== '"'; if (x === '"') return; o += (o && !mark && !o.endsWith('(') ? ' ' : '') + x; }); return o.trim();
}
// Lines that belong together are said in one breath, up to a length the voice handles well.
export function breaths(D, lines, most = 190) {
  const out = []; for (const line of lines) for (let s of plain(line).match(/[^.!?…]+(?:[.!?…]+["']?|$)/g) || []) {
    s = s.trim(); if (!/[a-z]/i.test(s)) continue; if (!/[.!?…]["']?$/.test(s)) s += '.'; const p = sounds(D, s);
    if (p.length <= most) out.push({ p, text: s }); else { let a = ''; for (const c of p.split(/(?<=[,;:]) /).flatMap(c => c.length <= most ? [c] : c.match(new RegExp(`.{1,${most - 10}}(?: |$)`, 'g')))) { if (a && (a + ' ' + c).length > most) { out.push({ p: a, more: 1 }); a = ''; } a += (a ? ' ' : '') + c.trim(); } if (a) out.push({ p: a }); }
  }
  const J = []; for (const b of out) { const l = J.at(-1); if (l && !l.more && (l.p.length < 40 || b.p.length < 25) && l.p.length + b.p.length < most) l.p += ' ' + b.p; else J.push({ ...b }); } return J;
}
