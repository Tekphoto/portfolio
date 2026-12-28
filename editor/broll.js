// B roll: which clip goes over which words, and finding clips in the Internet Archive.
import { norm } from './takes.js';
import { FPS, length } from './plan.js';
import { NOTE, PERIOD } from './script.js';

const LABEL = /(?:^|\s)scene\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b[.:)]?/gi;
const wordsIn = t => t.replace(NOTE, ' ').replace(/\[[^\]]*\]|\([^)]*\d:\d[^)]*\)/g, ' ').replace(/#\w+/g, ' ').replace(/"/g, ' ').split(/\s+/).map(norm).filter(Boolean);
const tidy = q => q.replace(/["“”]/g, '').replace(/\s+/g, ' ').replace(/^[\s.,:;-]+|[\s.,:;-]+$/g, '');
// What the script asks for: [B roll: storm at sea], a line that starts with B roll:, or a scene's own description, like Scene 2. Noah building the ark. "spoken words"
export function cues(text) {
  text = String(text || '').replace(/\r/g, '').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(PERIOD, ' '); const out = [];
  const notes = part => { for (const m of part.matchAll(NOTE)) { const next = wordsIn(part.slice(m.index + m[0].length)).slice(0, 9), was = wordsIn(part.slice(0, m.index)); out.push(next.length > 2 ? { q: tidy(m[1] || m[2]), at: next } : { q: tidy(m[1] || m[2]), at: was.slice(-9) }); } };
  if (!text.match(LABEL)) { notes(text); return out.filter(c => c.q && c.at.length); }
  for (const p of text.split(LABEL).slice(1)) {
    const a = p.indexOf('"'), z = p.lastIndexOf('"'), said = a >= 0 && z > a ? p.slice(a, z) : '', before = said ? p.slice(0, a) : '';
    // what stands before the spoken words is the picture, but a B roll note there wins, and other notes in brackets, like [on screen: Acts 28:3], are not pictures
    const d = tidy(before.match(NOTE) ? '' : before.replace(/\[[^\]]*\]|\([^)]*\d:\d[^)]*\)/g, ' ').replace(/^\s*(the\s+)?(hook|close|intro|outro|opening|ending)\b[.:,]?/i, ''));
    if (d.replace(/[^a-z]/gi, '').length > 3) { const first = wordsIn(said).slice(0, 9), from = out.length; notes(said); if (!(out[from] && out[from].at.join(' ') === first.join(' '))) out.splice(from, 0, { q: d, at: first }); } else notes(p);
  }
  return out.filter(c => c.q && c.at.length);
}
// Lay the asks on what was really said, in order
export function placeCues(S, list) {
  const at = S.words.map((w, i) => i).filter(i => !S.words[i].cut && !S.words[i].hum), N = at.map(i => norm(S.words[i].w)), out = []; let from = 0;
  for (const c of list) {
    const need = Math.max(2, Math.ceil(c.at.length * .55)); let best = null;
    for (let s = 0; s < N.length; s++) { let j = s, hit = 0; for (const w of c.at) { const k = N.slice(j, j + 4).indexOf(w); if (k >= 0) { hit++; j += k + 1; } } const v = hit - (s < from ? 1.5 : 0) + (N[s] === c.at[0] ? .5 : 0); if (hit >= need && (!best || v > best.v)) best = { v, s }; }
    if (!best) continue; from = best.s + 1; out.push({ q: c.q, i0: at[best.s], i1: stretch(S, at, best.s, true) });
  }
  return out;
}
// from this word to the end of its sentence, seven seconds at most. "own": never on into the next line, which may be about something else.
function stretch(S, at, s, own) {
  const t = S.words[at[s]].a, W = k => S.words[at[k]]; let k = s, run = 0, rest = -1; for (; k < at.length - 1; k++) { const w = W(k); const d = W(k + 1).a - w.a; run += d < 0 ? w.b - w.a + .25 : Math.min(w.b - w.a + .25, d); if (run > (own ? .9 : 2.4) && /[.?!]["'”’)]*$/.test(w.w)) break; if (run > 2.2 && /[,;:]["'”’)]*$/.test(w.w)) rest = k; if (run > 7) { if (own && rest >= 0) k = rest; break; } } return at[k];
}
// No script, or no face: a clip for every sentence or two, looked for by its own words
export function placeAll(S, taken = []) {
  const at = S.words.map((w, i) => i).filter(i => !S.words[i].cut && !S.words[i].hum), out = [];
  for (let s = 0; s < at.length;) { const e = at.indexOf(stretch(S, at, s)); const words = at.slice(s, e + 1).map(i => S.words[i].w); if (!taken.some(t => t.i0 <= at[e] && t.i1 >= at[s])) out.push({ q: keywords(words.join(' ')).slice(0, 3).join(' ') || words.slice(0, 3).join(' '), i0: at[s], i1: at[e] }); s = e + 1; }
  return out;
}
// When each one shows in the finished video, with no flash of a few frames before, between or after. "whole" leaves no gaps: every clip stays until the next one.
export function rolls(S, P, loop = true, here = () => true) {
  const W = S.words, end = length(P), B = S.broll, out = []; if (!B?.items?.length) return out;
  for (const v of B.items) {
    if (!v.src) continue; let o = null, e = 0; for (const p of P) for (let i = Math.max(p.i0, v.i0); i < p.i1 && i <= v.i1; i++) { const w = W[i]; if (w.cut) continue; o ??= Math.max(p.o, p.o + w.a - p.s); e = Math.min(p.o + p.n / FPS, p.o + w.b - p.s); }
    if (o == null) continue; if (loop && !B.whole && v.dur && !v.pic) e = Math.min(e, o + v.dur - .1); o = Math.max(0, o + (v.a || 0)); e = Math.min(end, Math.max(o + 1, e + .1 + (v.z || 0))); if (o < end - .2) out.push({ ...v, o, e });
  }
  out.sort((a, b) => a.o - b.o); out.forEach((v, i) => { const n = out[i + 1]; if (B.whole) { if (!i) v.o = 0; v.e = n ? n.o : end; } else { if (!i && v.o < .6) v.o = 0; if (n && v.e > n.o - .4) v.e = n.o; else if (!n && v.e > end - .4) v.e = end; } }); const L = out.filter(v => v.e - v.o > .2); return loop ? L.map(v => ({ ...v, loop: 1 })) : once(L, here, B.whole);
}
// Every clip plays one time. When it runs out before its spot does: a little slower if that is enough, otherwise back to the face.
// Where no face may show, the next clip kept for this spot takes over. With none left, the last picture drifts closer, like a photo.
export function once(L, here = () => true, cover = false) {
  const out = []; for (const v of L) {
    if (v.pic || !v.dur) { out.push(v); continue; } const line = [v, ...(v.more || []).filter(here)]; let o = v.o;
    for (let k = 0; k < line.length; k++) {
      const c = line[k], long = c.pic ? 1e9 : c.dur - .05, left = v.e - o, one = { ...v, src: c.src, w: c.w, h: c.h, dur: c.dur, pic: c.pic || 0, film: c.film, more: undefined, o, e: v.e }, last = k === line.length - 1;
      if (long >= left) { out.push(one); break; } if ((left - long < 1 && long / left > .65) || (last && cover)) { const rate = Math.max(.6, long / left); out.push({ ...one, rate, still: long / rate }); break; }
      out.push({ ...one, e: o + long }); o += long;
    }
  } return out;
}

// ---------- words to look for ----------
const SKIP = new Set("the a an and or but if so of to in on at by for from with as is are was were be been being it its this that these those they them their there here he him his she her we us our you your i me my not no yes do does did done have has had will would can could should shall may might must just very really more most much many some any all every each own same other old than then now when where while who whom which what why how about into over under after before again against between out up down off only also too even still never ever always because through during without within upon one two three first last next new old good bad big little great thing things way ways day days time times year years man men woman women people person make makes made making take takes took taken taking get gets got give gives gave go goes going went come comes came coming say says said tell tells told know knows knew see sees saw look looks looking want wants need needs let lets like put use used tried try called call paid pay sitting might difference today heres theres thats its hes shes theyre youre were ive ill dont didnt doesnt cant wont isnt wasnt arent lets whats doing done yes okay maybe actually really every everybody somebody nobody anyone someone everyone something anything everything nothing kept keep started start stopped believed believe thought think".split(' '));
// Old films rarely show the thing by its Bible name, so also ask for what it looks like
const LOOKS = { noah: 'flood', ark: 'ship boat', wilderness: 'desert', satan: 'tempted storm', devil: 'tempted storm', jesus: 'preaching followers', christ: 'jesus', disciples: 'fishermen', apostles: 'fishermen', heaven: 'clouds sky', hell: 'fire furnace', temple: 'jerusalem', prayer: 'praying', pray: 'praying', prayed: 'praying', worship: 'praise', gospel: 'preaching', bible: 'book church', verse: 'book', scripture: 'book', angel: 'heaven clouds', angels: 'heaven clouds', pharaoh: 'egypt', moses: 'desert', exodus: 'desert', lamb: 'sheep', cross: 'calvary', tomb: 'grave', king: 'palace throne', kings: 'palace throne', prison: 'jail', money: 'coins bank', peace: 'sunrise lake', hope: 'sunrise', light: 'sunrise sun', darkness: 'night', dark: 'night', battle: 'soldiers', war: 'soldiers battle', army: 'soldiers', harvest: 'wheat farm', bread: 'bakery wheat', water: 'river', baptism: 'river', baptized: 'river', storm: 'waves', sea: 'ocean', ocean: 'sea', rome: 'roman governor', roman: 'governor soldiers', jerusalem: 'temple crowd', israel: 'exodus', paul: '', shipwreck: 'ship storm', shipwrecked: 'ship storm', sick: 'healing', miracle: 'healing', miracles: 'healing', villagers: 'village crowd', torch: 'torches fire', lamp: 'fire', bonfire: 'campfire fire', viper: 'snake', serpent: 'snake', island: 'shore boat', boat: 'ship', temptation: 'wilderness', persecuted: 'arrested', persecution: 'arrested', phone: 'telephone', computer: 'computer', internet: 'computer', family: 'family home', child: 'children', kids: 'children', work: 'factory worker', travel: 'train road' };
// words that say little about the picture count for less
const DIM = new Set('building build walking running standing holding talking moving turning sitting opening closing working beautiful dramatic cinematic view shot scene wide close slow ancient'.split(' '));
const plain = w => w.toLowerCase().replace(/[^a-z]/g, '');
export const keywords = q => [...new Set(q.split(/\s+/).map(plain).filter(w => w.length > 2 && !SKIP.has(w)))].slice(0, 6);
const word = w => new RegExp('\\b' + (w.length < 5 ? w + '(s|es)?' : stem(w) + '(s|es|ing|ed|er|ers|e|ies|y)?') + '\\b', 'i');
const stem = w => w.replace(/(ing|ers|er|ies|es|s|ed)$/, '');

// ---------- the Internet Archive ----------
// In the phone app the app itself fetches from there. On a page of its own the browser does. Inside Claude nothing outside can be reached.
export const ROAD = window.Phone ? '/ia/' : window.claude?.use ? null : 'https://archive.org/', EXACT = !!window.Phone;
const BUDGET = 24e6; // without exact cuts a film has to be read from its start, so stay near it
const free = l => /publicdomain/.test(l || '');
export const rights = f => /^\d+$/.test(f.year) && +f.year <= 1930 ? `Public domain in the US, from ${f.year}` : free(f.license) ? 'Marked public domain' : f.license ? 'Has its own license, so read it first' : 'Rights not stated, so check before you use it';
const json = async (path, signal) => { const r = await fetch(ROAD + path, { signal }); if (!r.ok) throw new Error('The Internet Archive did not answer. Check your connection and try again.'); return r.json(); };
export async function search(q, { any = false, signal } = {}) {
  const own = keywords(q), more = own.flatMap(w => (LOOKS[w] || LOOKS[stem(w)] || '').split(' ')).filter(w => w && !own.includes(w)), all = [...own, ...more]; if (!all.length) return [];
  const T = all.join(' OR '), Q = `collection:(prelinger OR FedFlix) AND NOT identifier:org.c* AND mediatype:movies AND ${any ? '' : 'licenseurl:*publicdomain* AND '}(title:(${T})^5 OR subject:(${T})^3 OR description:(${T}))`;
  const d = await json('advancedsearch.php?' + new URLSearchParams([['q', Q], ...['identifier', 'title', 'year', 'licenseurl', 'subject', 'description'].map(f => ['fl[]', f]), ['rows', '60'], ['output', 'json']]), signal);
  const has = (t, w) => word(w).test(t), text = x => Array.isArray(x) ? x.join(' ') : String(x || '');
  return (d.response?.docs || []).map(x => {
    const t = text(x.title), s = text(x.subject), b = text(x.description).slice(0, 1500), hit = w => (has(t, w) ? 5 : 0) + (has(s, w) ? 3 : 0) + (has(b, w) ? 1 : 0); let v = 0, n = 0;
    for (const w of own) { const h = Math.max(hit(w), ...(LOOKS[w] || LOOKS[stem(w)] || '').split(' ').filter(Boolean).map(y => hit(y) * .7)); v += h * (DIM.has(w) ? .25 : 1); if (h && !DIM.has(w)) n++; } // a film that has several of the words beats one that has a single word often
    return { id: x.identifier, title: named(t), year: x.year, license: x.licenseurl || '', v: v + 4 * Math.max(0, n - 1) };
  }).filter(x => x.v > 0).sort((a, b) => free(b.license) - free(a.license) || b.v - a.v);
}
const named = t => { t = String(t).replace(/\s*\[etc\.?\]/i, '').replace(/[-\u2013\u2014]+/g, ' ').replace(/\s+/g, ' ').trim(); if (t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s("'])([a-z])/g, (_, a, b) => a + b.toUpperCase()); return t.slice(0, 90); };
// One film: the file to read and its still moments
export async function film(f, signal) {
  const m = await json('metadata/' + encodeURIComponent(f.id), signal), F = m.files || [], mp4 = F.filter(x => /\.mp4$/i.test(x.name) && +x.size > 1e5 && +x.length > 3); if (!mp4.length) return null;
  const main = mp4.sort((a, b) => EXACT ? (/h\.264/i.test(b.format) - /h\.264/i.test(a.format)) || a.size - b.size : a.size - b.size)[0], dur = +main.length, reach = EXACT ? dur : Math.min(dur, BUDGET / main.size * dur);
  const shots = F.filter(x => /\.thumbs\/.*_\d+\.jpg$/.test(x.name)).map(x => ({ t: +x.name.match(/_(\d+)\.jpg$/)[1], url: ROAD + 'download/' + encodeURIComponent(f.id) + '/' + x.name.split('/').map(encodeURIComponent).join('/') })).filter(s => s.t < Math.min(reach, dur - 2)).sort((a, b) => a.t - b.t);
  const D = m.metadata || {}; return { ...f, title: named(D.title || f.title || f.id), year: f.year || String(D.year || D.date || '').match(/\d{4}/)?.[0] || '', license: f.license || D.licenseurl || '', file: main.name, others: mp4.filter(x => x !== main).map(x => x.name), size: +main.size, dur, shots };
}
// Titles and black frames make poor B roll: prefer a still with a real picture in it
export async function bestShot(film, signal) {
  const S = film.shots.filter(s => s.t > 8 || film.shots.length < 3), pick = S.length > 8 ? Array.from({ length: 8 }, (_, i) => S[Math.floor((i + .5) * S.length / 8)]) : S; let best = null;
  await Promise.all(pick.map(async s => { try { const b = await createImageBitmap(await (await fetch(s.url, { signal })).blob()), c = new OffscreenCanvas(16, 12), x = c.getContext('2d'); x.drawImage(b, 0, 0, 16, 12); const d = x.getImageData(0, 0, 16, 12).data; let m = 0, q = 0, ends = 0; for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; m += l; q += l * l; if (l < 18 || l > 240) ends++; } m /= 192; const v = Math.sqrt(q / 192 - m * m) / 60 - Math.abs(m - 115) / 90 - ends / 192 * 2; if (!best || v > best.v) best = { v, ...s }; } catch { } })); return best || pick[0] || null;
}
// The seconds that are needed, as a small clip of its own
export async function fetchFilm(X, f, t, len, tick, signal) {
  if (f.own) { const r = await fetch(`./scenes/${f.own}.bin`, { signal }); if (!r.ok) throw new Error('That clip did not open. Try another one.'); return X.snip(await r.blob(), 0, Math.min(len, 7.9), tick, signal); }
  const at = encodeURIComponent(f.id) + '/' + f.file.split('/').map(encodeURIComponent).join('/'); len = Math.min(len, Math.max(1.5, f.dur - t - .2));
  if (EXACT) { // now and then the Archive can't cut one of a film's files, so try its others too
    for (const name of [f.file, ...f.others]) { const r = await fetch(`${ROAD}download/${encodeURIComponent(f.id)}/${name.split('/').map(encodeURIComponent).join('/')}?t=${Math.floor(t)}/${Math.ceil(t + len + 1)}`, { signal }), b = r.ok && await r.blob(); if (b?.size > 3e4) return X.snip(b, 0, len, tick, signal); }
    throw new Error('That film did not open. Try another one.');
  }
  const s = await X.stream(ROAD + 'cors/' + at, f.size, signal); try { return await X.snip(s.source, t, len, tick, signal); } finally { s.close(); }
}
// Moments picked by eye. They come with the editor, so they need no internet. Each line: film, where it starts, seconds, time it fits, words. The first words count most. "calm" ones also fill a faceless video when nothing else fits.
// Time it fits: b Bible times, t any time (sky, sea, fire, animals), o the old days, m modern, n nature with plants from America.
const FILM = {D: ['DesertVe1958', 'Desert Venture (Part I)', '1948'], C: ['gov.fws.aws.3.6', 'Cabeza Prieta National Wildlife Refuge Desert Wilderness', '2006'], S: ['ScreenTr1936', 'Screen Traveler: Damascus and Jerusalem', '1936'], R: ['MightyCo1947', 'Mighty Columbia River, The', '1947'], H: ['gov.archives.arc.13394', 'House of the woods: A forest trilogy', '1983'], V: ['gov.archives.arc.68933', 'Volcano Eruptions', '1959'], U: ['gov.archives.arc.1257658', 'Universe', '1976'], K: ['gov.dod.dimoc.29265', 'Know Your Clouds', '1967'], T: ['ShockTro1938', 'Shock Troops of Disaster: The Story of the New England Hurricane', '1938'], N: ['Rainfort1937', 'Rain for the Earth (Part I)', '1937'], O: ['gov.dod.dimoc.700313', 'Ho Ike I Ke Kai (To Understand The Sea)', '1983'], W: ['gov.archives.arc.39187', 'War Pictorial News, No. 118. Aug. 9', '1943'], A: ['gov.archives.arc.39084', 'Sailing Ship "Danmark" Goes Home Again', '1945'], F: ['gov.fdr.271', 'FDR Fishing, Gulf Port', ''], G: ['gov.archives.arc.38965', 'King George Reviews American Troops In Africa', '1943'], E: ['edu.uvm.tillage.7', 'Sustainable Tillage A.T. Buzby Farm, Woodstown, NJ', '2007'], L: ['gov.wa.lni.v1400.2.5', 'Seguridad enlos tractores más que arados y foma de fuerza Part 5', '2010'], P: ['gov.fdr.352.1.2', 'Hands', '1934'], B: ['gov.archives.arc.47097', 'Library Of Congress', '1968'], M: ['gov.archives.arc.39100', 'U.s. Submarines Decommissioned', '1946'], Y: ['kentucky_pioneers', 'Kentucky Pioneers', '1941'], X: ['AmericanCowb', 'American Cowboy (Part I)', '1950'], J: ['gov.archives.arc.36909', 'The Chaplain And The Military Funeral Sergeant Foley Comes Home', ''], Z: ['nps-video-vafo-valley-forge-yule-log', 'Valley Forge Yule Log', ''], Q: ['nps-video-grca-western-patch-nosed-snake', 'Western Patch nosed Snake', ''], I: ['nps-video-redw-storm-waves-at-redwood-national-park', 'Storm Waves at Redwood National Park', ''], BH: ['ben-hur-fred-niblo-1925-ramon-novarro-film-muet', 'Ben Hur', '1925'], KK: ['the-king-of-kings-1927-by-cecil-b.-de-mille', 'The King of Kings', '1927'], MC: ['from-the-manger-to-the-cross-1912_202605', 'From the Manger to the Cross', '1912'], TC: ['thetencommandments1923syncedsymphonicmusic', 'The Ten Commandments', '1923'], NA: ['noahs-ark-1928_202401', 'Noah\'s Ark', '1928'], CA: ['cabiriapargiovannipastrone1914', 'Cabiria', '1914'], SH: ['the-sea-hawk-1924-with-sync-symphonic-music', 'The Sea Hawk', '1924'], LP: ['the_life_and_passion_of_jesus_christ', 'The Life and Passion of Jesus Christ', '1905']};
const SCENES = `D|150|8|b|desert walking travelers journey abraham nomad disciples walked followed traveler isaac jacob robes
D|240|8|t|desert wilderness sand dunes alone fasting tempted temptation lonely calm
D|333|8|t|desert wilderness evening sand exodus wandering moses night calm
C|122|8|n|mountain wilderness desert land alone calm
C|1502|8|n|drought dry thirst wilderness desert barren famine empty
S|91|8|b|market merchants food bread sell buy loaves village town people crowd
S|451|8|b|market street jerusalem city old town crowd
R|91|8|m|flood dam water power flow river strong
R|421|8|t|river water jordan lake baptism baptized calm
H|361|8|t|animals herd running creatures wild ark
H|543|8|t|forest trees mountain creation garden eden snow nature lake calm
H|782|8|t|sunset evening peace rest lake hope still sky calm
H|963|8|t|birds fly wings spirit sky free animals calm
H|1084|8|t|eagle wings bird strength soar mountain calm
V|541|8|t|volcano lava eruption hell brimstone erupt
V|720|8|t|volcano lava eruption sodom gomorrah brimstone wrath
V|901|8|t|volcano lava eruption hell brimstone erupt
U|225|8|t|stars heaven universe space creation night sky eternal eternity calm
U|410|8|t|eclipse sun darkness sign prophecy revelation
K|355|8|t|clouds sky heaven glory ascended angel angels calm
K|717|8|t|rainbow sunrise promise covenant dawn light hope morning
T|121|8|m|hurricane storm destruction ruin destroyed disaster broken loss damage
N|181|8|m|storm wind dust drought poor farmer suffering struggle
O|601|8|m|beach ocean sea waves shore coast vacation calm
O|781|8|m|surf waves ocean swimming beach swimmer
W|208|8|m|steamship storm ship sea convoy war navy
A|88|8|m|sail ship captain steer voyage sailor
F|31|8|m|fishing boat fish fishermen net
G|291|8|t|sheep lamb shepherd ewe sacrifice passover flock
E|91|8|t|wheat field grain seed sower sow planted harvest parable calm
L|390|8|m|tractor harvest wheat reap farm farmer field
P|121|8|m|hands work plan drawing craft build built
P|211|8|m|write letter pen paper wrote contract law
B|122|8|m|library columns building history wisdom scholars knowledge council
M|208|8|m|moon craters space night month
Y|394|8|o|faith prayer praying pray believe woman listen family
X|364|8|m|horse mountains ride rider valley travel west
J|781|8|m|funeral casket grave buried burial death died
Z|600|8|t|fire campfire flames burning burn wood sticks firewood hearth warm heat night bonfire
Z|960|8|t|fire campfire flames burning burn heat hearth furnace night embers consuming
Q|4.5|8|t|snake viper serpent serpents bite bit venom poison creature dust
I|31|8|t|waves storm sea raging wind surf ocean rough
KK|5803.3|7.5|b|campfire fire night crowd soldiers warm warming peter denied courtyard flames
KK|5211.5|7|b|torches arrest arrested mob night soldiers judas betrayed fire crowd gate
NA|5212.5|5.5|b|torches crowd temple night idol fire worship babylon pagan
TC|2630|8|b|idol golden calf gold pagan party crowd worship sin
CA|652.6|8|b|volcano eruption lava pompeii mountain brimstone
NA|4739|4|b|mountain burning bush god voice spoke fire holy smoke
TC|2451.3|3.5|b|light glory god voice spoke heaven power cloud lightning
KK|8696|8|b|resurrection risen light glory rose alive jesus heaven transfigured
KK|8933.6|2.8|b|tomb empty risen resurrection stone rose easter alive jesus
KK|8937.4|7.5|b|garden mary magdalene dove risen easter flowers woman
KK|9356.4|7.5|b|jesus disciples risen lord spirit bless blessing followers christ
KK|2936.4|6.2|b|tomb lazarus dead raised body grave sick healing jesus
KK|5270|3.4|b|pray praying prayer prayed kneel gethsemane beg begging cry alone
KK|5219.6|5|b|gethsemane garden night alone olive jesus prayed
KK|5153.4|8|b|garden night gethsemane trees olive path still
KK|4672.4|8|b|supper communion bread cup table disciples passover broke jesus eat
KK|4197.8|5.5|b|hosanna palms crowd praise temple triumphal entry king worship jerusalem people
KK|4137.4|4.2|b|crowd jerusalem temple people multitude city palms
KK|7016.4|6.2|b|mob angry crowd shouting crucify people yelled riot accused
KK|5966.8|8|b|governor palace throne pilate rome caesar king roman ruler publius
KK|5866.4|8|b|guards arrested prisoner soldiers trial bound accused beaten caiaphas jesus
KK|7550.4|5.2|b|cross carry carried wood calvary golgotha crucify jesus burden
KK|1971.4|7.8|b|rest sat talking teaching young friend listen teacher
KK|5911.3|3.4|b|rooster dawn morning crowed denied window
BH|713.2|4.4|b|star bethlehem night magi wise christmas sky travelers
BH|733.6|4.2|b|star shepherds bethlehem night christmas angels flock
BH|775.4|8|b|manger nativity born birth baby christmas wise magi gifts stable
BH|7311.4|4.2|b|leper outcast sick disease shame woman suffering lonely
BH|7316.4|7|b|prison night door doorway lepers jail chains outcast
BH|8451.4|8|b|embrace family forgive forgiveness forgave mother reunited love hug restored
BH|6291.4|8|b|chariot race horses run running fast contest win
BH|2396.4|8|b|prisoners thirsty water well thirst captives drink slaves chains
BH|2751.3|3.6|b|rowers oars galley slaves rowing ship chains
BH|3138.9|2.3|b|ships sea fleet sail ancient voyage sailing ship rome
BH|300.4|4.4|b|gate crowd people travelers jerusalem city robes village
BH|8343.6|4.8|b|darkness earthquake crowd city night jerusalem shook
MC|296.4|8|b|village people bethlehem street donkey inn robes crowd town
MC|476.4|8|b|shepherds night hills fields flock bethlehem david
MC|1136.4|8|b|travelers crowd desert john baptist people journey robes walking
MC|1377.8|7.6|b|preaching preach teaching taught sermon crowd listening followers hillside galilee
MC|1437.8|8|b|shore galilee fishermen sea follow walked water jesus called peter
MC|1496.4|8|b|fishermen boat fishing nets ship galilee disciples peter sail old james
MC|1556.4|8|b|healing healed sick crowd village lame diseases island people came heal
MC|1856.3|3.4|b|healing sick bed healed heal laid hands fever paralyzed father
MC|2456.3|3.4|b|healing blind healed crowd jesus beggar touched miracle
MC|1901.4|8|b|funeral dead coffin buried mourning burial death widow died son
MC|3556.4|8|b|pharisees priests judas silver priest council religious leaders money
MC|3616.4|8|b|roman governor judge trial pilate judgment court officials leader ruler soldiers
MC|2764.4|5|b|procession palms road hosanna robes travelers walking
TC|1370.4|8|b|exodus desert israelites people wilderness journey wandering moses multitude
TC|1190.4|4|b|exodus egypt city people leaving israelites gate free freedom
TC|235.8|7.6|b|slaves egypt bondage slavery build work labor pyramid
TC|477.2|3.2|b|pharaoh egypt throne king ruler proud hard heart
TC|1614.4|8|b|chariots army pharaoh desert chase soldiers egypt war
TC|1670.4|6.6|b|chariots army battle war charge horses soldiers
TC|1791.8|2.6|b|moses staff rod lifted old prophet leader
TC|2930.4|4|b|commandments tablets moses law stone word
TC|2036.4|6.6|b|soldiers army men weapons march armor war warriors
TC|1138.5|5|b|animals sheep flock camels livestock herd people
TC|1917.4|6|b|sea waves storm water parted crashing deep red
NA|5968.4|3.4|t|storm clouds dark sky rain thunder judgment
NA|6003.4|8|b|begging mercy afraid fear cry crying desperate rain look looking prayed
NA|6146.4|2.4|b|ark flood noah storm water waves ship
NA|6103|4.6|b|flood drowning waves water noah storm perished
NA|4958.4|4.9|b|building ark built build noah carpenter builders work wood craft
NA|4953.4|1.9|b|ark noah boat built hill
CA|713.6|8|b|gathered forest campfire smoke eating meal shared friends food
CA|830.4|7.2|b|island boat shore landed beach shipwreck rocks malta coast arrived
CA|3533.4|8|b|shipwreck swim swam sea survived drowning shipwrecked water overboard
CA|4310.4|8|b|riders desert horses camels journey travel dunes caravan
SH|3240.3|3.2|b|ship sailing sail sea voyage boat old ancient sailed paul
SH|3232.4|5|b|ship sail storm sailing mast sea voyage captain
LP|236.4|6.8|b|shepherds sheep flock star field christmas bethlehem
LP|296.4|8|b|manger nativity mary joseph baby stable christmas
LP|1256.4|2.8|b|walked water sea waves peter faith walking`.split('\n').map(l => { const [k, t, len, era, w] = l.split('|'), [id, title, year] = FILM[k], W = w.split(' '), own = k + t; return { id, t: +t, len: +len, era, title, year, license: 'publicdomain', own, url: `./scenes/${own}.jpg`, W, calm: W.includes('calm') }; });
// What time a period in plain words means. Empty means anything goes.
export function eraOf(text) {
  const t = String(text || '').toLowerCase(); if (!t.trim() || /^\s*(any|all|none)\b/.test(t)) return ''; if (/bibl|ancient|testament|first century|1st century|\broman\b|\brome\b|jesus|christ|apostle|disciple|moses|israel|egypt|exodus|\bnoah|abraham|\bdavid\b|\bpaul\b|prophet|\bb\.?\s?c\b|\ba\.?\s?d\b|jerusalem|greek|babylon/.test(t)) return 'b';
  if (/modern|today|present|current|\bnow\b|21st|20th|20\d\ds?|19\d\ds?/.test(t)) return 'm'; return /medieval|middle ages|pioneer|colonial|viking|wild west|western|century|1[0-8]\d\ds?|old days|victorian|civil war|renaissance|reformation/.test(t) ? 'o' : '';
}
const FITS = { b: 'bt', o: 'ot', m: 'mnt' }, inTime = (s, era) => !era || FITS[era].includes(s.era);
export const sceneFits = (f, era) => { const s = SCENES.find(s => s.id === f.id && s.t === f.t); return !s ? !era || era === 'm' : inTime(s, era); };
const root = w => { let r = w.replace(/(men|man)$/, '').replace(/ies$|ied$/, 'y').replace(/(ing|ers|er|ed|es|e|s)$/, (m, _, i, all) => i < 3 || (m === 's' && all[i - 1] === 's') ? m : ''); if (r.length > 3 && r.at(-1) === r.at(-2)) r = r.slice(0, -1); return r; };
const same = (a, b) => a === b || root(a) === root(b); export const alike = same, dim = w => DIM.has(w);
// What a line is plainly about. A note that asks for something else, like waves over a line about a snake, is not followed.
const TOPICS = ['sea ocean wave ship boat sail sailor shipwreck shipwrecked storm shore beach coast island swim drown flood ark rain water river lake fish fishermen net galilee captain voyage anchor surf jonah noah sank', 'fire campfire bonfire flame burn torch ember furnace hearth heat wood stick firewood lamp candle hell smoke lava volcano', 'snake viper serpent creature venom poison bite bit bitten', 'sheep lamb shepherd flock lion bird dove eagle camel donkey goat wolf herd', 'soldier army war battle sword chariot weapon guard arrested prison chains', 'king throne pharaoh governor pilate caesar palace crown court trial', 'dead died die death tomb grave buried funeral cross crucified calvary killed', 'desert wilderness sand exodus wandering dunes', 'wheat seed harvest field grain sower farm'].map(t => new Set(t.split(' ').map(root)));
const about = L => TOPICS.map((t, i) => L.some(w => t.has(root(w))) ? i : -1).filter(i => i >= 0);
const raw = t => String(t || '').split(/\s+/).map(plain).filter(w => w.length > 2);
export function clash(q, said) { const a = about(raw(q)), b = about(raw(said)); return a.length > 0 && b.length > 0 && !a.some(i => b.includes(i)) && !raw(q).some(w => !SKIP.has(w) && !DIM.has(w) && raw(said).some(x => same(w, x))); }
const key = s => s.id + s.t;
function pickScene(q, used, whole, { era = '', said = '', not = [], need = 0 } = {}) {
  const off = clash(q, said), own = off ? [] : keywords(q), line = keywords(said), wide = L => L.flatMap(w => (LOOKS[w] ?? LOOKS[stem(w)] ?? '').split(' ')).filter(w => w && !L.includes(w)), best = [];
  for (const s of SCENES) {
    if (used.has(key(s)) || not.includes(key(s)) || !inTime(s, era)) continue; const at = w => { const i = s.W.findIndex(x => x !== 'calm' && same(w, x)); return (i < 0 ? 0 : i < 4 ? 2 : 1) * (DIM.has(w) ? .4 : 1); }, sum = L => L.reduce((v, w) => v + at(w), 0);
    const note = sum(own) + sum(wide(own)) * .35, spoken = sum(line) + sum(wide(line)) * .35, fit = note >= 1 || (spoken >= 2 && line.some(w => at(w) >= 2 && about([w]).length)); if (!fit && !(whole && s.calm)) continue;
    best.push([fit ? 1 + note + spoken * .45 - (need > s.len + .5 ? .4 : 0) + (era && s.era === era ? .3 : 0) : .5, s]);
  }
  return best.sort((a, b) => b[0] - a[0]);
}
// The ones picked by eye that fit a search, to show first
export const picks = (q, era, not) => pickScene(q, new Set(), false, { era, not }).slice(0, 8).map(x => x[1]);
// The best moment for these words, only from the ones picked by eye: what a film's title says is no proof of what it shows. When nothing fits, his face stays. A video with no face never keeps a gap, so there a calm scene steps in.
export function guess(v, used, whole, era, said, need) {
  const L = pickScene(v.q || '', used, whole, { era, said, not: v.not || [], need }), take = s => { used.add(key(s)); return { f: s, t: s.t }; }; if (L[0]?.[0] >= 1) return take(L[0][1]);
  return L.length ? take(L[Math.floor(Math.random() * L.length)][1]) : null;
}
export const page = id => 'https://archive.org/details/' + id;
