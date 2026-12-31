// Background music. The songs were written for this app, and the ones marked sung use recordings of real singers, whose license asks for a credit line. Each file is a body that loops, then an ending.
import { lufs, biquad, co } from './voice.js';
const SR = 48000;
// To add a song: put its mp3 in music/ and add a line here. body is where the loop ends, total is where the last chord dies away, both in seconds.
export const SONGS = [
  { id: 'first_light', kind: 'cinematic', name: 'First Light', about: 'Cello, piano and violin. Hopeful.', body: 58.1818, total: 69.9545, words: /\b(hope|hopeful|morning|light|new|gift|provide|provides|provision|provided|thank|thankful|grateful|bless|blessed|blessing|blessings|open|opened|door)\b/g },
  { id: 'deep_calls', sung: 1, kind: 'dreamy', name: 'Deep Calls', about: 'Modern cello that echoes. Airy and wide.', body: 66.2069, total: 78.9828, words: /\b(deep|ocean|sea|water|waters|call|called|calling|search|seek|seeking|follow|voice|listen|listens|heart|soul)\b/g },
  { id: 'the_valley', sung: 1, kind: 'cinematic', name: 'The Valley', about: 'Low cello, slow and dark.', body: 66.2069, total: 78.9828, words: /\b(devil|satan|enemy|fear|afraid|dark|darkness|sin|sins|death|died|evil|beast|mark|false|wolves|lie|lies|trap|judgment|warning|deceive|deception|deceived|shadow|grave)\b/g },
  { id: 'far_shore', kind: 'cinematic', name: 'Far Shore', about: 'Violin over piano. Wistful.', body: 60.0, total: 72.0, words: /\b(lost|loss|remember|alone|tears|cried|crying|hurt|goodbye|years|regret|forgive|forgave|forgiveness|gone|prodigal|far|dirt)\b/g },
  { id: 'holy_ground', sung: 1, kind: 'dreamy', name: 'Holy Ground', about: "Women's voices and strings. Prayerful.", body: 73.8462, total: 87.5769, words: /\b(pray|prayed|prayer|prayers|praying|heal|healed|healing|holy|spirit|worship|praise|presence|amen|sick|kneel)\b/g },
  { id: 'starlight', sung: 1, kind: 'dreamy', name: 'Starlight', about: "Silvery women's voices and harp. Dreamy.", body: 76.8, total: 90.9, words: /\b(dream|dreams|dreamed|night|sleep|star|stars|sky|heaven|heavenly|heavens|angel|angels|vision|visions|cloud|clouds)\b/g },
  { id: 'open_sky', sung: 1, kind: 'dreamy', name: 'Open Sky', about: 'Soft and floating, with silvery voices. Dreamy.', body: 71.1111, total: 84.5, words: /\b(peace|rest|breathe|calm|creation|created|wonder|wonders|beautiful|free|freedom|above|eternal|eternity|forever)\b/g },
  { id: 'upper_room', sung: 1, kind: 'dreamy', name: 'Upper Room', about: 'Piano, cello and silvery voices. Quiet.', body: 68.5714, total: 81.6429, words: /\b(alone|quiet|still|believe|disciples|apostles|bread|cup|cross|supper|spirit|waiting|gather|gathered|tomb)\b/g },
  { id: 'still_waters', sung: 1, kind: 'dreamy', name: 'Still Waters', about: "Harp, violin and women's voices. Peaceful.", body: 68.5714, total: 81.6429, words: /\b(river|float|floated|wait|waited|patient|patience|comfort|worry|worried|anxious|storm|shepherd|lead|leads)\b/g },
  { id: 'quiet_harbor', kind: 'cinematic', name: 'Quiet Harbor', about: 'Piano, harp and cello. Warm.', body: 56.4706, total: 68.0294, words: /\b(son|daughter|wife|dad|father|mom|mother|family|kids|kid|job|work|business|home|friend|friends|truck|shirt|clock|wood|school|everyday|small|little)\b/g },
  { id: 'through_the_fire', sung: 1, kind: 'cinematic', name: 'Through the Fire', about: 'Driving cellos, then voices. Tense.', body: 50.5263, total: 61.3421, words: /\b(fire|fight|war|wars|battle|stand|against|armor|furnace|lions|attack|sword|martyr|martyrs|persecuted|courage|strong|endure|truth|word|scripture|scriptures|verse|quote|quoted)\b/g },
  { id: 'kingdom_come', sung: 1, kind: 'cinematic', name: 'Kingdom Come', about: 'Violin and cello, harp and voices. Big finish.', body: 54.8571, total: 66.2143, words: /\b(power|authority|miracle|miracles|impossible|greater|victory|overcome|rise|risen|raised|king|kingdom|glory|coming|return|faith|trust)\b/g },
  { id: 'lift_him_high', sung: 1, kind: 'worship', name: 'Lift Him High', about: 'Guitar, piano and strings that build. Big.', body: 51.8919, total: 62.8784, words: /\b(sing|singing|song|songs|praise|praises|glory|lift|high|hands|joy|mighty|great)\b/g },
  { id: 'bow_down', sung: 1, kind: 'worship', name: 'Bow Down', about: 'Slow piano, warm strings and voices.', body: 60.9524, total: 73.0714, words: /\b(worship|bow|kneel|knees|holy|surrender|adore|quiet|still|love)\b/g },
  { id: 'sunny_street', kind: 'upbeat', name: 'Sunny Street', about: 'Bright piano, bells and claps. Cheerful.', body: 68.5714, total: 77.3571, words: /\b(fun|happy|smile|kids|family|sunny|summer|gift|gifts|birthday|cute|colors|spring)\b/g },
  { id: 'running_free', kind: 'upbeat', name: 'Running Free', about: 'Fast and driving, for launches and sales.', body: 62.9508, total: 71.3852, words: /\b(sale|launch|new|shop|order|today|now|free|run|running|fast|ready|go|win)\b/g },
  { id: 'lion_roars', sung: 1, kind: 'epic', name: 'Lion Roars', about: 'Drums, horns and choir. Huge.', body: 65.4545, total: 75.4091, words: /\b(lion|lions|king|kingdom|roar|judah|throne|return|revelation|beast|dragon)\b/g },
  { id: 'walls_fall', sung: 1, kind: 'epic', name: 'Walls Fall', about: 'Fast strings and war drums. Urgent.', body: 76.8, total: 86.1, words: /\b(war|wars|battle|army|armies|walls|jericho|siege|attack|sword|fight|soldiers|enemy)\b/g },
  { id: 'late_night_psalm', kind: 'lofi', name: 'Late Night Psalm', about: 'Soft keys and a lazy beat. Easy.', body: 64.8649, total: 75.8514, words: /\b(psalm|psalms|night|late|read|reading|study|coffee|chill|relax|devotional)\b/g },
  { id: 'rainy_window', kind: 'lofi', name: 'Rainy Window', about: 'Mellow keys, guitar and piano.', body: 56.4706, total: 68.0294, words: /\b(learn|tip|tips|tool|tools|tutorial|computer|app|apps|phone|video|videos|edit|editing|work|desk|ai)\b/g },
  { id: 'front_porch', kind: 'acoustic', name: 'Front Porch', about: 'Picked guitar. Warm and friendly.', body: 62.6087, total: 72.3261, words: /\b(home|house|porch|family|wood|build|built|building|made|make|shop|clock|hands|dad|grandpa|farm)\b/g },
  { id: 'cedar_trail', kind: 'acoustic', name: 'Cedar Trail', about: 'Strummed guitar and cello. Thoughtful.', body: 48.0, total: 58.5, words: /\b(road|walk|walked|journey|trail|mountain|mountains|travel|truck|drive|drove|story|years|garden|tree|trees)\b/g },
  { id: 'sunday_best', sung: 1, kind: 'gospel', name: 'Sunday Best', about: 'Church piano, organ and claps. Joyful.', body: 65.4545, total: 75.4091, words: /\b(sunday|church|joy|joyful|celebrate|hallelujah|clap|dance|shout|choir|gospel|testimony|thank)\b/g },
  { id: 'church_doors', sung: 1, kind: 'gospel', name: 'Church Doors', about: 'Slow church piano, organ and choir.', body: 58.1818, total: 69.9545, words: /\b(church|pastor|preacher|pew|congregation|grace|mercy|saved|altar|baptized|baptism|gospel|funeral)\b/g },
  { id: 'stone_chapel', sung: 1, kind: 'chants', name: 'Stone Chapel', about: 'Low voices over a held note. Ancient and calm.', body: 66.24, total: 81.24, words: /\b(ancient|early|century|centuries|monk|monks|greek|manuscript|manuscripts|apostle|apostles|father|fathers|creed|council|tradition)\b/g },
  { id: 'evening_lamps', sung: 1, kind: 'chants', name: 'Evening Lamps', about: 'Low voices with a darker, eastern sound.', body: 64.0, total: 79.0, words: /\b(martyr|martyrs|catacomb|catacombs|underground|tomb|tombs|incense|emperor|caesar|rome|roman|persecuted|persecution|jerusalem|temple|egypt|desert)\b/g },
];
// The genres, in the order the library shows them. words say when a video is about that kind of thing; the first two are the ones used for scripture and stories.
export const KINDS = [
  { id: 'cinematic', name: 'Cinematic' }, { id: 'dreamy', name: 'Dreamy' },
  { id: 'worship', name: 'Worship', words: /\b(worship|worshiping|worshipping|praise|praises|praising|sing|singing|songs?|hymns?|adore|glorify)\b/g },
  { id: 'upbeat', name: 'Upbeat', words: /\b(sale|discount|launch|launching|new shirts?|shop|store|order|orders|shipping|gifts?|birthday|fun|happy|excited|exciting|wear|wearing|shirts?|hoodies?|colors|sizes?|link in|grab|christmas)\b/g },
  { id: 'epic', name: 'Epic trailer', words: /\b(war|wars|battle|battles|army|armies|soldiers|sword|swords|siege|jericho|goliath|dragon|beast|armageddon|revelation|lion of judah|warrior|warriors|conquer|conquered|invasion|trailer)\b/g },
  { id: 'lofi', name: 'Lo fi', words: /\b(tips?|tutorial|computer|apps?|software|ai|video editing|edit|editing|credits|tools?|settings|click|download|prompt|study|studying|coffee|how to)\b/g },
  { id: 'acoustic', name: 'Acoustic guitar', words: /\b(wood|wooden|clocks?|laser|build|building|built|handmade|sanded?|sanding|stain|workshop|garage|farm|dad|grandpa|grandma|truck|road|camping|backyard|garden)\b/g },
  { id: 'gospel', name: 'Gospel piano', words: /\b(sunday|sundays|choir|pastor|preacher|pews?|congregation|testimony|hallelujah|gospel|altar|baptized|baptism|church service)\b/g },
  { id: 'chants', name: 'Chants', words: /\b(century|centuries|ancient|monks?|monastery|martyrs?|martyred|catacombs?|early church|first christians|early christians|emperor|caesar|nero|rome|roman|romans|legions?|greek|manuscripts?|scrolls?|creed|council|incense|orthodox|byzantine|ichthys)\b/g },
];
export const CREDIT = 'Music: choir from VocalSet (Wilkins, Seetharaman, Wahl, Pardo 2018) and epic-choir by thepok, CC BY 4.0, changed. https://doi.org/10.5281/zenodo.1442513';
const PRE = .25, clean = t => ' ' + String(t).toLowerCase().replace(/[^a-z ]+/g, ' ') + ' ';
const tally = (t, h, w) => { const m = t.match(w) || []; return m.length + 3 * (h.match(w) || []).length + new Set(m).size; };
// The best fitting song: first the genre, from what he talks about, then the song inside it. The title counts more.
// A video has to be clearly about a genre's own subject to leave the cinematic and dreamy songs.
export function pickSong(text, title = '') {
  const t = clean(text), h = clean(title), long = t.split(' ').length; let kind = null, top = Math.max(5, long * .03);
  for (const k of KINDS) if (k.words) { const v = tally(t, h, k.words); if (v >= top) { top = v; kind = k.id; } }
  const from = SONGS.filter(s => kind ? s.kind === kind : s.kind === 'cinematic' || s.kind === 'dreamy'); let best = from[0]; top = 0;
  for (const s of from) { const v = tally(t, h, s.words); if (v > top) { top = v; best = s; } }
  return best.id;
}
const decoded = new Map();
async function open(id, own) {
  const key = id === 'own' ? 'own ' + own?.name + own?.size : id; if (decoded.has(key)) return decoded.get(key);
  let buf; if (id === 'own') { if (!own) throw new Error('no song'); buf = await own.arrayBuffer(); } else { const r = await fetch(`./music/${id}.mp3`); if (!r.ok) throw new Error('song did not load'); buf = await r.arrayBuffer(); }
  const b = await new OfflineAudioContext(2, 1, SR).decodeAudioData(buf), D = [b.getChannelData(0), b.getChannelData(b.numberOfChannels > 1 ? 1 : 0)];
  let g = 1; if (id === 'own') { const mid = D[0].subarray(0, SR * 60), l = lufs(mid); g = l > -60 ? 10 ** ((-20 - l) / 20) : 1; }
  const x = { D, g, own: id === 'own' }; decoded.clear(); decoded.set(key, x); return x;
}
// Fits a song to n samples. The built in songs end on their last chord right as the video ends. His own song starts at its start and fades out.
export function fit(x, song, n) {
  const out = [new Float32Array(n), new Float32Array(n)], F = Math.round(.08 * SR);
  for (let c = 0; c < 2; c++) {
    const d = x.D[c], o = out[c], lay = (from, to, len, fade) => { for (let i = 0; i < len; i++) { const q = to + i; if (q < 0 || q >= n) continue; const v = d[from + i] || 0, k = i < fade ? i / fade : i >= len - fade ? (len - 1 - i) / fade : 1; o[q] += v * x.g * (k < 1 ? Math.sin(Math.max(0, k) * Math.PI / 2) ** 2 : 1); } };
    if (!x.own) {
      const p = Math.round(PRE * SR), B = Math.round(song.body * SR), E = Math.round(song.total * SR) - B; let end = n - Math.round(.15 * SR) - E;
      lay(p + B - F, end - F, E + F, F); for (; end > 0; end -= B) lay(p - F, end - B - F, B + F, F);
    } else { const L = d.length, X = Math.min(SR, L >> 2); for (let at = 0; at < n; at += L - X) lay(0, at, L, at || L < n ? X : 1); const z = Math.min(n, Math.round(2.5 * SR)); for (let i = 0; i < z; i++) o[n - 1 - i] *= Math.sin(i / z * Math.PI / 2) ** 2; }
    const a = Math.min(n, Math.round(.6 * SR)); for (let i = 0; i < a; i++) o[i] *= i / a;
  }
  return out;
}
// Gets a song ready to sit under a voice. Every song comes out equally loud, its loud parts are held down so a big chorus can't climb over him,
// and it gives up a little right where speech is clearest.
const EVEN = -20, OVER = 1.5;
export function tame(D) {
  const n = D[0].length, H = 4800, K = Math.ceil(n / H), P = new Float64Array(K), dip = co('peak', 2200, -4, .7);
  for (const d of D) { biquad(d, dip); const y = biquad(biquad(Float32Array.from(d), [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585]), [1, -2, 1, -1.99004745483398, .99007225036621]); for (let i = 0; i < n; i++) P[i / H | 0] += y[i] * y[i] / H; }
  const L = p => -.691 + 10 * Math.log10(p + 1e-12), avg = a => a.reduce((s, v) => s + v, 0) / (a.length || 1), all = [...P].filter(p => L(p) > -70); if (!all.length) return D;
  const gate = L(avg(all)) - 10, g = 10 ** (Math.min(24, EVEN - L(avg(all.filter(p => L(p) > gate)))) / 20);
  // how loud each second and a half is, and how far it has to come down
  const down = Float64Array.from(P, (_, k) => { let s = 0, c = 0; for (let j = Math.max(0, k - 7); j <= Math.min(K - 1, k + 7); j++) { s += P[j]; c++; } return Math.max(0, L(s / c * g * g) - EVEN - OVER); });
  const soft = Float64Array.from(down, (_, k) => { let s = 0, c = 0; for (let j = Math.max(0, k - 5); j <= Math.min(K - 1, k + 5); j++) { s += down[j]; c++; } return g * 10 ** (-s / c / 20); });
  for (const d of D) for (let i = 0; i < n; i++) { const q = i / H - .5, a = Math.max(0, Math.floor(q)), b = Math.min(K - 1, a + 1), k = Math.max(0, Math.min(1, q - a)); d[i] *= soft[a] + (soft[b] - soft[a]) * k; }
  return D;
}
let last = null;
// talking: the song goes under a voice. Without one the music is the sound, and stays as it was made.
export async function bed(id, n, own, talking) { const key = id + n + (own?.name || '') + (own?.size || '') + !!talking; if (last?.key === key) return last.D; const x = await open(id, own), D = fit(x, SONGS.find(s => s.id === id), n); last = { key, D: talking ? tame(D) : D }; return last.D; }
// 1 to 10. Under a voice, six sits 18 below it while he talks, and even ten stays below it. With nobody talking the same number is louder.
export const level = (v, talking) => 10 ** (((talking ? -13.4 : -8) + (v - 5) * 2.2) / 20);
// How much the music has to follow a voice that was not evened out: l is how loud that voice really is.
export const followVoice = l => Math.min(2, 10 ** ((Math.max(-45, l) + 19) / 20));
// The music steps back while he talks and comes up again in the gaps. talk is a list of [from, to] in the finished video.
// Only a real gap counts, and it eases both ways, so it never pumps between words. The preview and the saved video follow this same line of [time, how loud].
const LOW = .72, HIGH = 1.55, GAP = 1.1, DOWN = .35, UP = .7;
export function duck(talk, total) {
  const T = []; for (const [a, b] of talk) { const z = T.at(-1); if (z && a - z[1] < GAP) z[1] = Math.max(z[1], b); else T.push([a, b]); } if (!T.length) return [[0, 1]];
  const L = []; T.forEach(([a, b], i) => { if (a > DOWN + .1) L.push(...(i ? [] : [[0, HIGH]]), [a - DOWN, HIGH], [a, LOW]); else L.push([0, LOW]); L.push([b + .15, LOW]); const n = T[i + 1], room = (n ? n[0] - DOWN : total) - b - .15; if (room > .2) L.push([b + .15 + Math.min(UP, room), HIGH]); });
  return L.filter((p, i) => !i || p[0] > L[i - 1][0] + 1e-4);
}
export const follow = L => { let i = 0; return t => { if (t < L[i][0]) i = 0; while (i < L.length - 1 && L[i + 1][0] <= t) i++; const a = L[i], b = L[i + 1]; if (!b || t <= a[0]) return a[1]; const k = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k); }; };
// Adds the music under the voice, and rounds off anything too loud.
export function under(voice, D, g, line) { const at = line ? follow(line) : () => 1; for (let c = 0; c < voice.length; c++) { const v = voice[c], d = D[c]; let k = 1; for (let i = 0; i < v.length; i++) { if (i % 240 === 0) k = g * at(i / 48000); const y = v[i] + d[i] * k, a = Math.abs(y); v[i] = a > .84 ? Math.sign(y) * (.84 + .1 * Math.tanh((a - .84) / .1)) : y; } } }
