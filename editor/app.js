import { lines, pieces, pages, length, FPS, spell, stamps, recheck, cutsGap, quietAfter } from './plan.js';
import { openBible, findVerses, scriptRefs, readRef, say as refText } from './bible.js';
import { findTakes, applyTakes, use } from './takes.js';
// After every automatic cut one last look: a word he said stays whole, above all one that is in his script.
const lastLook = (S, lines) => { const n = mend(S, lines, (a, b) => J.addOf(S, a) === J.addOf(S, b)); J.tidy(S); return n; };
const applyScript = (S, lines, known) => { J.inOrder(S, () => matchIt(S, lines, known)); J.tidy(S); S.back = lastLook(S, lines); }, findRepeats = S => { J.inOrder(S, () => applyTakes(S, findTakes(S.words, known))); lastLook(S, []); };
import { parseScript, applyScript as matchIt, mend, matchScript, strays, namesIn, periodOf } from './script.js';
import { SONGS, KINDS, CREDIT, pickSong, bed, level, duck, follow, followVoice } from './music.js';
import { moments, pickBest, guests } from './eyes.js';
import { headline } from './headline.js';
import { makeGrader, readLight, decide, parseCube, signature, differ } from './grade.js';
import * as B from './broll.js';
import { pair, lead, nameFits } from './pairs.js';
import * as J from './join.js';
import * as Mo from './motion.js';
import * as K from './stock.js';
const rights = f => f.site ? K.rights(f) : B.rights(f), pageOf = f => f.page || B.page(f.id);
import { caption, title, verse, roll, cover, TITLE, measure, LOOK, FONTS, face, setType, loadType } from './draw.js';
const E = () => import('./engine.js');
// iPhone and iPad. Safari there has its own rules for sound, saving and picking videos.
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const LENT = !('AudioDecoder' in window); // iOS 18: the sound is read by a part of this page, see ears.js
const $ = id => document.getElementById(id), el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
const HAT = .4; // how far a hat stands above the forehead, as a part of the face
const SCREENS = ['home', 'work', 'edit', 'done', 'oops'];
const show = id => { for (const s of SCREENS) $(s).hidden = s !== id; };

// ---------- what we remember ----------
let known, clip, file, url, S, P = [], G = [], R = [], Q = [], undo = [], stopper, finished, resultUrl, busy = false;
// An edit belongs to the clip's exact size, because the phone's picker can rename a clip each time. Saved in two places.
const keyOf = f => `edit ${f.size}`, LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
let deep; const keep = () => {
  const j = JSON.stringify(S), key = keyOf(file); LS.set(key, j); LS.set('last', JSON.stringify({ name: file.name, size: file.size, ...(S.made && { made: 1 }) }));
  clearTimeout(deep); deep = setTimeout(() => E().then(X => X.store('readwrite', s => s.put(j, key))).catch(() => {}), 400);
};
const kept = async f => {
  let j = LS.get(keyOf(f)); if (!j) try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('edit ') && k.endsWith(' ' + f.size)) j = localStorage.getItem(k); } } catch { }
  if (!j) j = await E().then(X => X.store('readonly', s => s.get(keyOf(f)))).catch(() => null); try { return JSON.parse(j); } catch { return null; }
};
// How a person likes their videos. A new phone starts plain. A phone that was used before there was a choice keeps the look it had.
const LOOKS = { standard: { cap: 'Montserrat', ttl: 'Montserrat', upper: false, style: 'standard' }, bold: { cap: 'Anton', ttl: 'Anton', upper: true, style: 'warm' } }, typeOf = x => ({ cap: x.cap, ttl: x.ttl, upper: x.upper });
const setup = (() => { try { const j = JSON.parse(LS.get('setup')); if (FONTS[j?.cap] && FONTS[j.ttl]) return j; } catch { } let used = false; try { used = Object.keys(localStorage).some(k => /^(edit .*|last|script|style|flip)$/.test(k)); } catch { } const s = { ...LOOKS[used ? 'bold' : 'standard'], names: '' }; if (used && LS.get('style')) s.style = LS.get('style'); return s; })();
const remember = x => { Object.assign(setup, x); LS.set('setup', JSON.stringify(setup)); }; const fresh1 = !LS.get('setup'); remember({});
const names = () => setup.names.split(/[,\n]/).map(x => x.trim()).filter(Boolean);
const learn = text => { const have = names(), low = have.map(x => x.toLowerCase()), more = namesIn(text, known).filter(x => !low.includes(x.toLowerCase())); if (more.length) remember({ names: [...have, ...more].join(', ') }); };
const clock = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
async function wasHere() { // the quick memory was wiped but older edits are still on the phone: keep the look they had
  const X = await E().catch(() => null), k = X && await X.store('readonly', s => s.getAllKeys()).catch(() => []); if (k?.some(x => String(x).startsWith('edit '))) remember(LOOKS.bold);
}
if (fresh1 && !setup.upper) wasHere();
async function home() {
  if (!(S && clip) && spent() && !LS.get('voiceTry')) putAway();
  let l = null; try { l = JSON.parse(LS.get('last')); } catch { }
  $('resume').hidden = !(S && clip); $('again').hidden = !l || !$('resume').hidden; $('again').textContent = 'Go back to my last edit'; scriptLabel(); show('home');
  $('lastDone').hidden = true; const X = await E().catch(() => null), f = await X?.lastFinished(); if (f) { $('lastDone').hidden = false; $('lastDone').onclick = () => { finished = f; ready4(); }; }
}
$('resume').onclick = () => { show('edit'); go(Math.min(at, length(P))); };
// The script and its title belong to the video they were used for. The next video starts without them, and they stay one tap away.
const putAway = () => { const s = LS.get('script'); if (s) { LS.set('script0', s); LS.set('title0', LS.get('title') || ''); } for (const k of ['script', 'title', 'shots', 'usedBy']) LS.del(k); scriptLabel(); }, spent = () => LS.get('script') && LS.get('usedBy');
// A script from before this was known: if a saved edit used it, it belongs to that video. Looked up once.
try { const s = LS.get('script'); if (!LS.get('sorted') && s && !LS.get('usedBy')) for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^edit \d+$/.test(k) && JSON.parse(localStorage.getItem(k))?.script === s) { LS.set('usedBy', k.slice(5)); break; } } LS.set('sorted', '1'); } catch { }
const scriptLabel = () => { const n = parseScript(LS.get('script')).lines.length; $('addScript').textContent = n ? 'Use my script' : 'Add my script'; };
$('addScript').onclick = () => { LS.del('usedBy'); const n = parseScript(LS.get('script')).lines.length; n ? nextStep(n) : scriptSheet(false); };
$('again').onclick = async e => { goBack = true; try { const l = JSON.parse(LS.get('last'));
  if (l.made) { e.preventDefault(); const f = await (await E()).store('readonly', s => s.get('made')); if (f?.size === l.size) return begin(new File([f], l.name, { type: 'audio/wav' })); $('homeNote').textContent = 'That video is no longer kept on this phone. Make it again from your script.'; return; }
  $('homeNote').textContent = `Pick “${l.name}” again. Your edit is saved and opens right up.`; } catch { } };
// The finger lands on a real file box, so no script stands between the tap and the phone's own video picker.
// Some apps' built in windows never open that picker. Notice that and say what to do.
let left = false, tapped = 0, waiting;
const loud = () => { if (IOS) return; $('chrome').classList.add('loud'); $('chromeText').textContent = "No videos showed up? This window may not be able to open them. Copy the address, open Chrome, and paste it at the top."; };
const away = () => { left = true; clearTimeout(waiting); };
addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
$('file').addEventListener('click', () => { left = false; tapped = Date.now(); clearTimeout(waiting); waiting = setTimeout(() => { if (!left) loud(); }, 2500); });
$('file').addEventListener('cancel', () => { clearTimeout(waiting); if (!left && Date.now() - tapped < 900) loud(); });
if (/; wv\)/.test(navigator.userAgent)) $('chrome').classList.add('loud');
$('copy').onclick = async () => {
  const t = $('address').textContent; let ok = false;
  try { await navigator.clipboard.writeText(t); ok = true; } catch { const r = document.createRange(); r.selectNodeContents($('address')); const g = getSelection(); g.removeAllRanges(); g.addRange(r); try { ok = document.execCommand('copy'); } catch { } }
  $('copy').textContent = ok ? 'Copied. Now open Chrome and paste it' : 'Hold your finger on the address to copy it';
};
let goBack = false; const pickNew = async f => { const back = goBack; goBack = false; if (spent() && LS.get('usedBy') !== String(f.size)) putAway(); const old = back ? null : await kept(f); old?.words ? twice(f, old) : begin(f); };
$('file').onchange = e => { away(); const f = e.target.files[0]; e.target.value = ''; if (f) pickNew(f); };
$('voice').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) pickNew(f); };
// A video he edited before: go on with that edit, or do it again from zero. The edit he leaves is kept, and he can go back to it.
const before = f => `before ${f.size}`, shelf = (f, v) => E().then(X => X.store('readwrite', s => v ? s.put(v, before(f)) : s.delete(before(f)))), shelved = f => E().then(X => X.store('readonly', s => s.get(before(f)))).catch(() => null);
const zeroBtns = (f, old) => [btn(newScript() ? 'Start from zero with my new script' : 'Start from zero', () => { shut(); stopPlay(); fromZero(f); }, 'full go'), el('p'), ...(old?.script && !newScript() ? [btn('Start from zero, keep my script', () => { shut(); stopPlay(); fromZero(f, true); }, 'full'), el('p')] : [])];
async function twice(f, old) {
  const b = await shelved(f); sheet(head('You edited this video before'), el('p', '', 'Start from zero like a new video, or go on with the edit you made. Starting from zero keeps your old edit.'),
    ...zeroBtns(f, old), btn('Open my edit', () => { shut(); begin(f); }, 'full'), ...(b ? [el('p'), btn('Open the edit before that', () => { shut(); swapEdit(f); }, 'full')] : []), el('p'), btn('Close', shut, 'full'));
}
// keep: the script this video had stays in, and only that. A script he just added is always used.
const newScript = () => parseScript(LS.get('script')).lines.length && !LS.get('usedBy');
async function fromZero(f, keep) { const o = await kept(f), j = o && JSON.stringify(o); if (j) await shelf(f, j); if (keep && o?.script) { LS.set('script', o.script); LS.set('title', parseScript(o.script).title || (o.madeTitle ? '' : o.title) || ''); LS.del('usedBy'); } else if (!newScript()) putAway(); LS.del('heard ' + f.size); begin(f, null, true); }
async function swapEdit(f) { const b = await shelved(f), now = JSON.stringify(await kept(f)); if (!b) return; await shelf(f, now === 'null' ? null : now); LS.set(keyOf(f), b); await E().then(X => X.store('readwrite', s => s.put(b, keyOf(f)))).catch(() => {}); begin(f); }

// ---------- keep the screen on ----------
let lock; const awake = async on => { try { if (on) lock = await navigator.wakeLock.request('screen'); else { await lock?.release(); lock = null; } } catch { } };
document.addEventListener('visibilitychange', () => { if (busy && !document.hidden) awake(true); });
// A playing video also keeps most phones awake, for when the page isn't allowed to ask. So show his clip while working.
function show1(src) { const v = $('workPic'); v.pause(); v.srcObject = null; v.removeAttribute('src'); if (src instanceof MediaStream) v.srcObject = src; else if (src) v.src = src; else return v.load(); v.muted = true; v.play().catch(() => {}); }
const say = (t, n) => { $('workTitle').textContent = t; if (n) $('workNote').textContent = n; };
const bar = p => { $('bar').style.width = `${Math.max(2, Math.min(100, p * 100))}%`; };
function trouble(e) { if (e?.name === 'AbortError') return; console.error(e); $('oopsText').textContent = /fetch|network/i.test(e?.message) ? 'The connection dropped. Check your Wi Fi and try again.' : e?.message || 'Something went wrong. Please try again.'; show('oops'); }

// ---------- added clips ----------
// Clips he put into this edit after the first one. S.adds says which, here are the open files: id > { file, url, clip }
const parts = new Map(), addAt = t => J.addOf(S, t), srcOf = t => { const a = addAt(t); return a ? { url: parts.get(a.id)?.url || '', at: a.at } : { url, at: 0 }; };
const frameOf = a => S.unframed ? null : (a ? a.frame : S.frame) || null;
const joined = () => ({ ...clip, parts: [{ ...clip, at: 0 }, ...(S.adds || []).map(a => ({ ...parts.get(a.id).clip, at: a.at }))] });
// Where the picture is, at any moment. Zooms and the steadying are worked out again after every change.
let Z = [], cams = new Map(), shakes = new Map(); const shakeKey = id => `shake ${file.size}${id ? ' ' + id : ''}`;
const camOf = a => { const id = a?.id || '', got = cams.get(id); if (got) return got; const T = (a ? a.path : S.path) || null, L = (a ? a.light : S.light)?.auto?.scenes, c = { at: a?.at || 0, see: Mo.reader(T, L?.slice(1).map(s => s.from)), shake: Mo.shakeAt(shakes.get(id)) }; cams.set(id, c); return c; };
const viewAt = (src, t) => { if (!clip.video) return null; const a = addAt(src), c = camOf(a); return Mo.view({ frame: frameOf(a), see: c.see, shake: c.shake, zoom: Z }, src - c.at, t); };
const lampAt = (src, f) => { if (!S.glow || S.look?.style === 'off' || !clip.video) return null; const a = addAt(src), c = camOf(a), l = (a ? a.light : S.light)?.[S.look?.cam || 'auto'], d = l?.scenes?.reduce((x, s) => src - c.at >= s.from ? s : x, l.scenes[0]) || l; return Mo.lamp(c.see, f, src - c.at, d?.lamp); };
// when somebody talks, in the finished video
const talks = () => !S.silent && talkNow().length > 0, musicLevel = () => level(S.music.vol || 6, talks()) * (S.silent ? 3 : 1); // with nobody talking, the music is the sound
// how loud his voice is in each clip, measured once. The saved video evens the voice out, the preview plays it as filmed
const louds = new WeakMap(); function loudOf(a) { const c = a ? parts.get(a.id)?.clip : clip; if (!c) return -19; if (!louds.has(c)) louds.set(c, (async () => { const at = a ? a.at : 0, sp = P.filter(p => (addAt(p.s)?.id || 0) === (a?.id || 0)).map(p => [p.s - at, p.e - at]); return (await E()).voiceLoud(c, sp); })().catch(e => { console.warn('voice loudness', e?.message); louds.delete(c); return -19; })); return louds.get(c); }
const talkNow = () => S.silent ? [] : P.flatMap(p => { const o = []; for (let i = p.i0; i < p.i1; i++) { const w = S.words[i]; if (!w || w.cut) continue; const a = p.o + Math.max(0, w.a - p.s), b = p.o + w.b - p.s; if (o.length && a - o.at(-1)[1] < .3) o.at(-1)[1] = b; else o.push([a, b]); } return o; });
const zoomsOn = () => !!S.zoom;
async function getShakes(X) { shakes = new Map(); cams.clear(); for (const id of ['', ...(S.adds || []).map(a => a.id)]) { const k = await X.store('readonly', s => s.get(shakeKey(id))).catch(() => null); if (k) shakes.set(id, k); } }
async function getAdds(X) { // open them again. One that is gone from the phone leaves the edit, the rest stays
  for (const x of parts.values()) URL.revokeObjectURL(x.url); parts.clear(); S.lost = 0;
  for (const a of [...(S.adds || [])]) try { const k = await X.store('readonly', s => s.get(a.key)), f = k?.all ? new File([k.all], k.name || 'clip', { type: k.type }) : k, c = await X.openClip(f); if (!clip.video) c.video = null; parts.set(a.id, { file: f, url: URL.createObjectURL(f), clip: c }); } catch (e) { console.warn('an added clip is gone', e?.message); J.takeOut(S, a.id); S.lost++; }
}

// ---------- the automatic first edit ----------
async function begin(f, made, zero) {
  file = f; S = clip = null; stopper = new AbortController(); const sig = stopper.signal; busy = true; awake(true);
  bar(0); say('Opening your video', "Keep this screen open until it's done."); show('work');
  try {
    const X = await E(); let fresh = 0, redo = '', mended = 0, undo0 = ''; known = await X.knownWords(); if (LS.get('script')) learn(LS.get('script')); clip = await X.openClip(f); sig.throwIfAborted(); if (made && !made.more) show1(); else if (clip.video) { const u = URL.createObjectURL(f); show1(u); setTimeout(() => URL.revokeObjectURL(u), 9e5); } else { $('workTitle').textContent = 'Opening your recording'; show1(); }
    const old = zero || made?.words || made?.guess ? null : await kept(f), older = old?.words && !(old.v >= 4) ? old : null;
    if (old?.words && !older) { S = old; if (!S.takes) fresh = 1; else if (!(S.v >= 6)) { redo = JSON.stringify({ ...S, v: 6 }); S.words = await recheck(S.words, clip.dur, async () => [], known); S.v = 6; S.again = 1; } }
    if (old?.words && !older && !(S.ear >= 4) && clip.audio && !S.deaf && !S.made && !S.silent) try { // an edit from before: clipped words get their missing bits back, and pauses that hid inside a word are pauses again
      const was = { ...structuredClone(S), ear: 4 }, mine = S.words.filter(w => !S.adds?.length || w.a < S.adds[0].at - 1e-6), L = parseScript(S.script || '').lines; say('Checking every cut for clipped words'); const pcm = await X.hearSound(clip, p => { sig.throwIfAborted(); bar(p); });
      if (!(S.ear >= 2)) X.heal(mine, pcm, clip.dur); else if (S.ear === 2) { mended = X.heal(mine, pcm, clip.dur, true); if (S.script) mended += strays(S.words, L).length; }
      S.vox = X.voxOf(pcm); S.back = lastLook(S, L); mended += S.back; S.ear = 4; if (mended) undo0 = JSON.stringify({ ...was, vox: S.vox });
    } catch (e) { if (e?.name === 'AbortError') throw e; console.warn('word edges stay', e?.message); }
    if (old?.words && !older) { }
    else if (made?.words) { autoBtn(true); S = { v: 6, words: made.words, keep: {}, trim: [0, clip.dur], captions: true, middle: .64, takes: [], made: 1, silent: 1, voice: false, script: LS.get('script') }; fresh = 2; }
    else {
      autoBtn(true); say(made && !made.more ? 'Lining up the words' : 'Reading the sound'); const pcm = await X.hearSound(clip, p => { sig.throwIfAborted(); bar(p); });
      say('Getting ready to listen'); bar(0);
      let heard; try { heard = JSON.parse(LS.get('heard ' + f.size)) || undefined; } catch { }
      const tries = LENT && IOS ? +(LS.get('ears ' + f.size) || 0) : 0; let words, deaf = tries > 1; // twice the page went away while listening: this phone has no room for it
      if (LENT && IOS) LS.set('ears ' + f.size, tries + 1);
      if (!deaf) try { words = await X.listen(clip, pcm, (k, p) => { sig.throwIfAborted(); say(k === 'download' ? 'Downloading the speech part. Only this once.' : 'Listening for pauses and retakes'); bar(p); }, heard, h => LS.set('heard ' + f.size, JSON.stringify(h)), names(), parseScript(older?.script || LS.get('script')).lines); } catch (e) { LS.del('ears ' + f.size); if (!LENT || !IOS || e?.name === 'AbortError' || /fetch|network|download/i.test(e?.message)) throw e; console.warn('no listening', e?.message); X.stopWorker(); deaf = true; }
      LS.del('ears ' + f.size); if (deaf) words = X.bySound(pcm);
      S = { v: 6, ear: 4, vox: words.vox, space: made?.guess ? setup.voiceSpace ?? 45 : setup.space ?? 30, words, keep: {}, trim: [0, clip.dur], captions: !deaf, middle: LOOK.middle, ...(deaf && { deaf: 1, takes: [] }), ...(made && !made.more && { made: 1 }) }; fresh = 2;
      if (made?.guess && deaf) { S.words = made.guess; S.captions = true; delete S.deaf; S.silent = 0; }
      if (older) { for (const k of ['trim', 'captions', 'look', 'voice', 'title', 'type']) if (older[k] != null && older[k] !== '') S[k] = older[k]; S.again = 1; }
    }
    bible = await openBible().catch(e => { console.warn('no verses', e?.message); return null; }); sig.throwIfAborted();
    undo = undo0 ? [undo0] : []; if (fresh === 1) undo.push(JSON.stringify({ ...S, takes: [] })); if (fresh && !S.deaf && !S.silent && !(made?.guess && S.words === made.guess)) { const sc = parseScript(older?.script || LS.get('script')).lines; if (fresh === 2 && sc.length && S.words.length) { const raw = JSON.stringify(S.words); S.script = older?.script || LS.get('script'); applyScript(S, sc, known); if (S.match.said < (made?.more ? 1 : sc.length / 4)) { S.words = JSON.parse(raw); delete S.match; delete S.script; findRepeats(S); } } else findRepeats(S); }
    if (made?.guess && !made.more) { for (const w of S.words) { delete w.cut; delete w.auto; delete w.off; } S.takes = []; } // the free voice reads every line once and never slips, so nothing it says is cut
    const typed = LS.get('script') || '', mine = parseScript(typed).lines;
    if (!fresh && !S.deaf && !S.made && (redo || (mine.length && typed !== S.script))) { // an edit from before: go over it with today's rules, and with a script he added since. Undo brings the old one back.
      const was = redo || JSON.stringify(S), clean = () => { for (const w of S.words) { delete w.cut; delete w.auto; delete w.off; } delete S.match; }, own = S.script; let ok = false;
      for (const t of [typed, own]) { const sc = parseScript(t || '').lines; if (!sc.length || ok) continue; clean(); applyScript(S, sc, known); if (S.match.said >= sc.length / 4) { ok = true; S.script = t; if (t === typed && !S.title) S.title = parseScript(t).title || LS.get('title') || ''; } }
      if (ok || redo) { if (!ok) { clean(); delete S.script; findRepeats(S); } S.again = ok && S.script === typed && typed !== own ? 2 : 1; undo.push(was); fresh = 1; S.light = null; } else S = JSON.parse(was);
    }
    S.look ||= { style: setup.style, cam: 'auto', much: { ...setup.much } };
    if (older) undo.push(JSON.stringify({ ...older, v: 6, type: older.type || typeOf(LOOKS.bold), look: older.look || S.look }));
    LS.del('heard ' + f.size); S.look ||= { style: setup.style, cam: 'auto', much: { ...setup.much } }; S.type ||= typeOf(fresh === 2 && !older ? setup : LOOKS.bold); S.voice ??= true; if (fresh === 2) { S.zoom = setup.zoom ?? true; S.glow = setup.glow ?? true; S.unframed = setup.frame === false; } S.music ||= { on: !!setup.music, vol: 6 }; if (S.music.id === 'own') ownSong ||= await X.store('readonly', s => s.get('song')).catch(() => null) || null; S.title ||= parseScript(S.script || '').title || (S.script && S.script === LS.get('script') && LS.get('title')) || ''; await getAdds(X); if (!clip.video) { S.seen ||= []; S.light ||= { v: 2, auto: { gain: [1, 1, 1] } }; S.look.flip ??= false; }
    if (!S.seen || S.light?.v !== 2) { keep(); await look(X, sig); if (fresh) choose(S); } else if (fresh && !clip.video) choose(S); show1();
    let lostShot = 0; if (made?.more && fresh === 2 && !S.deaf) for (const [i, g] of made.more.entries()) try { await joinShot(X, sig, g, i + 2, made.more.length + 1); } catch (e) { if (e?.name === 'AbortError') throw e; lostShot++; console.warn('a shot stayed out', g.name, e?.message); }
    if (lostShot) S.shotOut = lostShot;
    if (!shakes.size) await getShakes(X); await getRolls(X); if (!S.broll) { planRolls(); if (made?.clips?.length) await placeOwn(X, made.clips, sig, { once: 1 }); if (S.broll.items.length) await fillRolls(X, sig); } else await topUp(X, sig); if (fresh === 2 && !S.script && !S.title) { S.title = headline(S.words); if (S.title) S.madeTitle = 1; }
    if (S.script && !LS.get('script')) { LS.set('script', S.script); LS.set('title', S.title || ''); } if (S.script && S.script === LS.get('script')) LS.set('usedBy', String(f.size));
    const run = going && auto && fresh === 2 && !S.deaf && S.words.some(w => heard(w) && !w.cut); autoBtn(false); await openEdit(run); if (run) { busy = false; return $('save').onclick(); }
  } catch (e) { autoBtn(false); const X = await E().catch(() => null); X?.stopWorker(); show1(); trouble(e); }
  busy = false; awake(false);
}
// Look at a few still moments: his eyes, and where his chin is so captions stay clear of it. The edit works without this too.
let lutNow; async function myLut() { if (lutNow === undefined) lutNow = await E().then(X => X.store('readonly', s => s.get('lut'))).then(t => t ? parseCube(t) : null).catch(() => null); return lutNow; }
const choose = (S, L = S.script ? parseScript(S.script).lines : []) => { guests(S, use); pickBest(S, use, L); };
const flipAt = a => a ? a.flip ?? !!S.look?.flip : !!S.look?.flip;
// Each look has its own strength, from 0, the plain fixed color, to 1, the whole look. A new video starts with the strength he used last.
const KIND = { standard: 0, warm: 1, moody: 2, soft: 3 }, muchOf = l => l.much?.[l.style] ?? 1;
const gradeNow = t => { const a = addAt(t), flip = flipAt(a), l = S.look || {}, all = (a ? a.light : S.light)?.[l.cam || 'auto'] || { gain: [1, 1, 1] }, d = all.scenes?.reduce((x, s) => t - (a?.at || 0) >= s.from ? s : x, all.scenes[0]) || all; const mine = { expo: (l.expo || 0) / 50, con: (l.con || 0) / 50 }; return l.style === 'off' ? { flip, film: 0, ...mine } : { ...d, ...mine, film: KIND[l.style] ?? 1, much: muchOf(l), flip, lut: d.log ? lutNow : null }; };
// It reads one clip at a time: C is the file, T the words that are in it. For the first clip T is the edit itself.
async function look(X, sig, C = clip, T = S) {
  const S = T, main = T === globalS(), clip = C, near = main ? J.only(S, null) : S;
  say('Checking your eyes and your framing'); bar(0);
  try {
    const Y = await import('./eyes.js'), Z = await import('./flip.js'), marks = []; await Y.openEyes(); const T = moments(near, clip.dur); let n = 0;
    const stills = [], sigs = [], crowd = [], seenAt = new Set();
    const F = await X.peek(clip, T, (c, x, t) => { sig?.throwIfAborted(); bar(++n / T.length); const f = Y.readFace(c); if (!seenAt.has(t)) { seenAt.add(t); sigs.push({ t, s: signature(c), l: readLight(x, f, 14) }); if (Y.company(c)) crowd.push(+t.toFixed(2)); } if (marks.length < 30) marks.push(Z.hat(x, f)); return f && { ...f, t }; });
    // one glimpse of somebody else isn't proof: look closer around it
    for (const t of crowd.slice(0, 6)) if (!crowd.some(q => q !== t && Math.abs(q - t) < 2.2)) await X.peek(clip, [t - .7, t - .35, t + .35, t + .7].filter(q => q > 0 && q < clip.dur - .1), (c, x, q) => { sig?.throwIfAborted(); if (Y.company(c)) crowd.push(+q.toFixed(2)); }, 1, true);
    Y.closeEyes();
    // a clip filmed in more than one place gets its light set for each place
    sigs.sort((a, b) => a.t - b.t); stills.push(...sigs.map(s => s.l)); const parts = [{ from: 0, l: [] }];
    for (let i = 0; i < sigs.length; i++) {
      if (i && differ(sigs[i - 1].s, sigs[i].s) > .115) { let a = sigs[i - 1].t, b = sigs[i].t; for (let k = 0; k < 6 && b - a > .04; k++) { const m = (a + b) / 2, [g] = await X.peek(clip, [m], c => signature(c), 1, true); sig?.throwIfAborted(); if (!g) break; if (differ(g, sigs[i - 1].s) < differ(g, sigs[i].s)) a = m; else b = m; } parts.push({ from: +b.toFixed(3), l: [] }); }
      parts[parts.length - 1].l.push(sigs[i].l);
    }
    if (S.look.flip == null) {
      let r = Z.reversed(marks);
      if (r == null && known) try { say('Looking for lettering'); const at = [.12, .35, .6, .85].map(k => clip.dur * k), shots = await X.peek(clip, at, c => { const k = new OffscreenCanvas(c.width, c.height); k.getContext('2d').drawImage(c, 0, 0); return k; }, 2); sig?.throwIfAborted(); r = await Z.readLetters(shots.filter(Boolean), known); Z.closeReader(); } catch (e) { if (e?.name === 'AbortError') throw e; console.warn('no lettering check', e?.message); }
      S.look.sawHat = r == null ? 0 : r ? 2 : 1; S.look.flip = r ?? (main ? LS.get('flip') === '1' : null);
    }
    const lut = await myLut(); const light = (mode, lut) => { const d = decide(stills, mode, lut); if (parts.length > 1 && parts.length < 40) d.scenes = parts.filter(p => p.l.length).map(p => ({ from: p.from, ...decide(p.l, mode === 'log' || d.log ? 'log' : 'normal', lut) })); return d; }; S.light = { v: 2, auto: light(undefined, lut), log: light('log', lut), normal: light('normal') };
    const u = [...new Map(F.filter(Boolean).map(f => [f.t, f])).values()], R = Y.rate(u); const later = f => main && J.addOf(S, f.t ?? f); S.crowd = [...crowd, ...(S.crowd || []).filter(later)]; S.looks = seenAt.size; const old = (S.seen || []).filter(later); S.seen = u.map((f, i) => ({ t: +f.t.toFixed(2), r: R[i] == null ? null : +R[i].toFixed(2) })).concat(old);
    const cuts = parts.slice(1).map(p => p.from), W = near.words.filter(w => !w.cut); S.path = Mo.trail(u); S.frame = Mo.framing(u, S.path, cuts); let still = null;
    if (W.length) try { say('Checking if the picture shakes'); bar(0); still = await X.shake(clip, Math.max(0, W[0].a - .4), Math.min(clip.dur, W.at(-1).b + .5), cuts, bar, sig); } catch (e) { if (e?.name === 'AbortError') throw e; console.warn('no shake check', e?.message); }
    if (still) S.frame = Mo.withRoom(S.frame, still.most); if (main) { shakes.delete(''); if (still) { shakes.set('', still.K); X.store('readwrite', s => s.put(still.K, shakeKey(''))).catch(() => {}); } cams.clear(); } else S.wobble = still?.K || null; const fr = S.unframed ? null : S.frame; if (fr) u.forEach(f => { f.top = (f.top - fr.y) * fr.z; f.chin = (f.chin - fr.y) * fr.z; });
    const hats = u.filter(f => f.top > 0).map(f => f.top - (f.chin - f.top) * HAT).sort((a, b) => a - b); S.room = hats.length > 3 ? +Math.max(.01, hats[Math.floor(hats.length * .2)]).toFixed(3) : 0;
    const c = u.map(f => f.chin).sort((a, b) => a - b); if (c.length > 3) S.middle = +Math.max(LOOK.middle, Math.min(.82, c[Math.floor(c.length * .85)] + .11)).toFixed(3);
  } catch (e) { if (e?.name === 'AbortError') throw e; console.warn('no eye check', e?.message); S.seen ||= []; }
}
$('stop').onclick = () => { stopper.abort(new DOMException('stop', 'AbortError')); if (!saving) home(); };
let saving = false; function globalS() { return S; }
// From picking a clip to a finished video with no tap in between. Whoever wants to look first turns this off, and it stays off.
let auto = LS.get('auto') !== '0', going = false; const autoBtn = on => { going = on; const b = $('auto'); b.hidden = !on; b.textContent = 'Finish the video by itself'; b.append(el('b', '', auto ? 'On' : 'Off')); b.setAttribute('aria-pressed', auto); };
$('auto').onclick = () => { auto = !auto; LS.set('auto', auto ? '1' : '0'); autoBtn(true); };

// ---------- edit screen ----------
const V = [$('v0'), $('v1')]; let cur = 0, at = 0, k = 0, playing = false, ready = -1, capCtx = $('cap').getContext('2d'), rows = [], W, H;
function openEdit(quiet) {
  if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(file);
  for (const v of V) { v.dataset.u = v.src = url; v.load(); }
  [W, H] = clip.h >= clip.w ? [1080, 1920] : [1920, 1080]; $('stage').classList.toggle('wide', W > H); $('stage').classList.toggle('voice', !clip.video);
  $('cap').width = $('pic').width = $('over').width = W / 2; $('cap').height = $('pic').height = $('over').height = H / 2;
  try { painter ||= makeGrader($('pic')); } catch (e) { console.warn(e.message); } $('stage').classList.toggle('plain', !painter);
  for (const v of V) { v.onseeked = v.onloadeddata = () => { if (!playing) paint(); }; v.onloadedmetadata = () => { if (v.want && Math.abs(v.currentTime - v.want) > .05) v.currentTime = v.want; }; }
  for (const v of V) { let again = 0; v.onerror = () => { if (v.src && !saving && again++ < 4) setTimeout(() => { if (saving) return; v.src = v.dataset.u; v.load(); if (!playing) { ready = -1; go(at); } }, 300 * again); }; } // a phone short on video readers can refuse the second one at first
  if (!quiet) show('edit'); return loadType(S.type).then(() => { change(); go(0); });
}
// ---------- what was fixed by itself ----------
// One list for everything the editor did without being asked. Each line is a switch, so any fix can be taken back and put on again.
const heard = w => !w.hum && /[a-z0-9]/i.test(w.w), runsOf = f => { let n = 0; S.words.forEach((w, i) => { if (f(w, i) && !(i && f(S.words[i - 1], i - 1))) n++; }); return n; };
function pausesNow() { const M = J.mates(S), out = []; S.words.forEach((w, i) => { if (w.cut) return; const p = M.prev[i], a = addAt(w.a); const gap = w.a - (p >= 0 ? S.words[p].b : a ? a.at : 0); if (p >= 0 ? cutsGap(S, S.words[p], gap) : gap > .3) out.push(i); }); return out; }
const lampBest = () => { const l = S.light?.[S.look?.cam || 'auto'], a = l?.scenes?.map(s => s.lamp || 0) || [l?.lamp || 0]; return Math.max(0, ...a); };
function fixes() {
  const T = S.takes || [], inTake = new Set(T.flatMap(t => t.opts.flat())), out = [], add = (id, n, text, on, flip) => out.push({ id, n: on ? n : 0, text, on, flip }), many = (n, one, more) => n === 1 ? one : more.replace('#', n);
  const back = (id, f) => { S.words.forEach((w, i) => { if (w.cut && f(w, i)) { delete w.cut; w.was = id; } }); }, again = id => { for (const w of S.words) if (w.was === id) { w.cut = 1; delete w.was; } }, undone = id => S.words.some(w => w.was === id);
  const words = (id, f, one, more) => { const n = runsOf((w, i) => w.cut && f(w, i)), off = undone(id); if (n || off) add(id, n, off ? more.replace('# ', '') : many(n, one, more), !off, () => off ? again(id) : back(id, f)); };
  const gaps = pausesNow(), open = gaps.filter(i => S.keep[i]).length; if (gaps.length) add('pauses', gaps.length - open, open === gaps.length ? 'Pauses cut' : many(gaps.length - open, 'One pause cut', '# pauses cut'), open < gaps.length, () => { if (open < gaps.length) for (const i of gaps) S.keep[i] = 1; else S.keep = {}; });
  if (T.length) { const off = undone('takes'); add('takes', T.length, off ? 'Repeated lines cut' : many(T.length, 'One repeated line cut', '# repeated lines cut') + (T.some(t => t.why === 3) ? ', keeping your smoothest take' : T.some(t => t.why === 1) ? ', keeping your eyes on the camera' : ''), !off, () => off ? again('takes') : back('takes', (w, i) => inTake.has(i))); }
  words('slips', (w, i) => w.auto && !w.off && !inTake.has(i), 'One slip or scene name cut', '# slips and scene names cut'); words('offs', (w, i) => w.off && !inTake.has(i), 'One part cut that is not in your script', '# parts cut that are not in your script');
  if (S.words.some(heard) && !S.deaf) add('captions', 1, 'Captions written', S.captions, () => { S.captions = !S.captions; });
  const v = verses().filter(v => v.live).length; if (v) add('verses', v, many(v, 'One verse on top', '# verses on top'), versesOn(), () => { S.vs = { ...S.vs, on: !versesOn() }; });
  const b = (S.broll?.items || []).filter(has).length; if (b && clip.video) add('broll', b, many(b, 'One B roll clip placed', '# B roll clips placed'), !S.noRolls, () => { S.noRolls = !S.noRolls; });
  if (S.title || S.titleWas) add('title', 1, `Opening title: ${S.title || S.titleWas}`, !!S.title, () => { if (S.title) { S.titleWas = S.title; S.title = ''; } else S.title = S.titleWas; });
  if (clip.audio) if (!S.silent) add('voice', 1, 'Voice cleaned and evened out', !!S.voice, () => { S.voice = !S.voice; });
  if (clip.video) { const l = S.look, on = l.style !== 'off'; add('light', 1, 'Light and color set', on, () => { if (on) { l.was = l.style; l.style = 'off'; } else l.style = l.was || setup.style || 'standard'; }); if (l.sawHat === 2) add('flip', 1, 'Backwards lettering turned around', !!l.flip, () => { l.flip = !l.flip; }); }
  if (S.frame && clip.video) add('frame', 1, (S.frame.go || S.frame.go == null ? 'Kept you in the middle' : '') + (S.frame.calm ? S.frame.go ? ' and steadied the picture' : 'Steadied the picture' : ''), !S.unframed, () => { S.unframed = !S.unframed; remember({ frame: !S.unframed }); const f = S.frame, to = y => S.unframed ? y / f.z + f.y : (y - f.y) * f.z; if (S.room) S.room = +Math.max(.01, to(S.room)).toFixed(3); if (S.middle > LOOK.middle + .001 || !S.unframed) S.middle = +Math.max(LOOK.middle, Math.min(.82, to(S.middle - .11) + .11)).toFixed(3); });
  if (clip.video && S.path?.length) add('zoom', Z.length, 'Zooms in on you now and then', zoomsOn(), () => { S.zoom = !S.zoom; remember({ zoom: S.zoom }); });
  if (clip.video && S.look.style !== 'off' && S.path?.length && lampBest() > .03) add('glow', 1, 'A soft light on your face', !!S.glow, () => { S.glow = !S.glow; remember({ glow: S.glow }); });
  return out;
}
$('fixes').onclick = () => {
  stopPlay(); const y = $('sheet').scrollTop, box = el('div'); for (const f of fixes()) { const b = btn(f.text, () => { edit(f.flip); $('fixes').click(); }, 'switch'); b.setAttribute('aria-pressed', f.on); b.append(el('b', '', f.on ? 'On' : 'Off')); box.append(b); }
  const kept = runsOf(w => w.off && !w.cut && heard(w)), extra = kept ? [el('p', '', `You changed your script in ${kept === 1 ? 'one spot' : kept + ' spots'}. I kept what you said.`), btn(kept === 1 ? 'Cut that change' : 'Cut those changes', () => { edit(() => S.words.forEach(w => { if (w.off && !w.cut) w.cut = w.auto = 1; })); $('fixes').click(); }, 'full'), el('p')] : [];
  sheet(head('What I fixed'), el('p', '', 'Turn anything off to undo it. You can turn it back on.'), box, ...extra, btn('Done', shut, 'go')); $('sheet').scrollTop = y;
};
// in a sentence, for the last screen
function fixedText() {
  const F = fixes().filter(f => f.on && f.n), cuts = F.filter(f => ['pauses', 'takes', 'slips', 'offs'].includes(f.id)).reduce((a, f) => a + f.n, 0), rest = F.filter(f => !['pauses', 'takes', 'slips', 'offs'].includes(f.id)).length, miss = S.match?.missing.length;
  const did = [cuts && (cuts === 1 ? 'one cut' : cuts + ' cuts'), rest && `${rest}${cuts ? ' other' : ''} ${rest === 1 ? 'fix' : 'fixes'}`].filter(Boolean).join(' and ');
  const gone = S.silent || S.deaf || S.made ? [] : notIn(), tight = S.silent || S.made ? 0 : joints().filter(c => c.tight).length;
  const look = gone.length && gone.length < 4 ? ` I can\u2019t find ${gone.map(w => `\u201c${w}\u201d`).join(' or ')} from your script in it. Tap Change something, then Check my cuts under More.` : tight ? ` Listen to ${tight === 1 ? 'one cut' : tight + ' cuts'} before you post: tap Change something, then Check.` : S.silent || S.made || S.deaf || P.length < 2 ? '' : S.match ? ' I checked every cut against your script.' : ' I checked every cut for clipped words.';
  return (did ? `I made ${did}.` : '') + look + (miss ? ` I didn't hear ${miss === 1 ? 'one line' : miss + ' lines'} of your script.` : '');
}

// ---------- verses ----------
// The finder runs again whenever the words in the cut change. What the person changed by hand is kept apart, so it survives.
let bible, vKey, vFound = [];
function findAll() {
  const at = S.words.map((w, i) => i).filter(i => !S.words[i].cut && !S.words[i].hum), W = at.map(i => S.words[i].w), key = W.join(' ') + (S.script || ''); if (!bible) return []; if (key === vKey) return vFound;
  const n = {}; vKey = key; try { vFound = findVerses(bible, W, S.script ? scriptRefs(S.script).refs : []).map(v => { const t = refText(v.r), k = n[t] = (n[t] || 0) + 1; return { id: t + (k > 1 ? ' ' + k : ''), s: at[v.s], e: at[v.e], text: t, sure: v.sure, alt: (v.alt || []).map(refText) }; }); } catch (e) { console.warn('no verses', e?.message); vFound = []; } return vFound;
}
// every verse in this edit: found ones with his changes, then the ones he added
const verses = () => { const fix = S.vs?.fix || {}; return [...findAll().map(v => ({ ...v, ...fix[v.id], id: v.id, was: v.text })), ...(S.vs?.add || []).map((v, k) => ({ ...v, id: '+' + k, sure: 1 }))].map(v => ({ ...v, live: !v.off && (v.sure || v.yes) })).sort((a, b) => a.s - b.s); };
const fixVerse = (id, x) => { S.vs = { ...S.vs }; if (id[0] === '+') { S.vs.add = S.vs.add.map((v, k) => k === +id.slice(1) ? { ...v, ...x } : v); } else S.vs.fix = { ...S.vs.fix, [id]: { ...S.vs.fix?.[id], ...x } }; };
const versesOn = () => S.vs?.on ?? setup.verses ?? true;
function change() { // after every edit: work out the cut again and save it
  setType(S.type); P = pieces(S, clip.dur); cams.clear(); G = pages(S, P, measure(H), W * LOOK.side); R = versesOn() ? stamps(S, P, verses().filter(v => v.live), S.title ? TITLE + .1 : 0) : []; Q = (S.noRolls ? [] : B.rolls(S, P, loopOn(), v => blobs.has(v.src))).filter(v => blobs.has(v.src)); Z = zoomsOn() && clip.video ? Mo.zooms(S, P, [...(S.title ? [{ o: 0, e: TITLE }] : []), ...R, ...Q], src => { const c = camOf(addAt(src)); return c.see?.(src - c.at); }) : []; keep();
  $('len').textContent = `Now ${clock(length(P))}`; $('undo').disabled = !undo.length; $('save').disabled = !P.length; list(); paint();
}
function edit(fn) { undo.push(JSON.stringify(S)); if (undo.length > 60) undo.shift(); fn(); change(); go(Math.min(at, length(P))); }
$('undo').onclick = () => { if (undo.length) { S = JSON.parse(undo.pop()); change(); go(Math.min(at, length(P))); } };
$('back').onclick = () => { stopPlay(); home(); };

const wordOf = w => w.hum ? 'a mumble' : w.w;
function list() {
  const L = $('list'), top = L.scrollTop; L.replaceChildren(); rows = [];
  if (!S.words.length) { L.append(el('p', 'none', 'I heard no words in this one, so nothing was cut. Use Trim ends to cut the start and the end.')); L.firstChild.style.padding = '16px 6px'; return; }
  const T = S.takes || [], of = new Map(), first = new Map(); // which unused take a word belongs to
  T.forEach((t, k) => { t.opts.forEach((o, j) => { if (j !== t.pick) for (const i of o) if (!of.has(i)) of.set(i, k); }); first.set(t.opts[t.pick][0], k); });
  const kind = i => of.has(i) && S.words[i].cut ? 'take' + of.get(i) : first.has(i) ? 'first' + i : S.words[i].auto && S.words[i].cut && !S.words[i - 1]?.auto && Math.abs(S.words[i].a - (S.words[i - 1]?.b ?? -9)) > .3 ? 'aside' : '';
  if (S.shotOut) L.append(el('p', 'note', `${S.shotOut === 1 ? 'One shot' : S.shotOut + ' shots'} had no talking I could hear, so I left ${S.shotOut === 1 ? 'it' : 'them'} out. For a shot with no words, use B roll.`));
  if (S.lost) L.append(el('p', 'note', 'A clip you added is no longer on this phone, so I took it out. Add it again to bring it back.'));
  if (S.deaf) { const b = el('button', 'gap takes', 'The listening part did not fit on this phone. I cut the pauses, but there are no captions and repeated lines stay in'); b.append(el('b', '', 'Try again')); b.onclick = async () => { const f = file; LS.del(keyOf(f)); await (await E()).store('readwrite', s => s.delete(keyOf(f))).catch(() => {}); begin(f); }; L.append(b); }
  if (S.again) L.append(el('p', 'note', S.again === 2 ? 'I matched this clip to your script. Undo brings your earlier edit back.' : 'I went over this clip again and changed the cut. Undo brings your earlier edit back.'));
  if (S.silent) { const b = el('button', 'gap takes', 'This video has no voice'); b.append(el('b', '', 'Add a voice')); b.onclick = () => { stopPlay(); addVoice(); }; L.append(b); }
  if (pacing()) { const b = el('button', 'gap takes', `Pacing: ${paceName(S.space ?? 0).toLowerCase()}`); b.id = 'pacing'; b.append(el('b', '', 'Change')); b.onclick = paceSheet; L.append(b); }
  if (!S.silent) { const J1 = joints(), t = J1.filter(c => c.tight).length; if (J1.length) { const b = el('button', 'gap takes', t ? `Listen to ${t === 1 ? 'one cut' : t + ' cuts'}` : `${J1.length === 1 ? 'The one cut is' : `All ${J1.length} cuts are`} checked`); b.id = 'joints'; b.append(el('b', '', t ? 'Check' : J1.length === 1 ? 'Hear it' : 'Hear them')); b.onclick = () => jointSheet(); L.append(b); } }
  { const n = fixes().filter(f => f.on && f.n).reduce((a, f) => a + f.n, 0), b = el('button', 'gap takes', n ? `I made ${n} fixes` : 'My fixes are off'); b.append(el('b', '', 'See or undo')); b.onclick = () => $('fixes').click(); L.append(b); }
  if (S.match?.missing.length) { const m = S.match, b = el('button', 'gap takes', `Heard ${m.said} of your ${m.of} script lines`); { b.append(el('b', '', 'See missing')); b.onclick = () => { const d = el('div'); m.missing.forEach(x => d.append(el('p', 'miss', x))); sheet(head("Script lines I didn't hear"), d, el('p', '', 'You can film them now and add that clip.'), two(btn('Add a clip', () => $('addBtn').click()), btn('Done', shut, 'go'))); }; } L.append(b); }
  let prev = 0, clear = true, told = false, guest = false, inClip = null; const vs = versesOn() ? verses() : []; let vk = 0, bk = 0; const bs = [...(S.broll?.items || [])].sort((a, b) => a.i0 - b.i0);
  lines(S.words, i => first.has(i) || (kind(i) !== kind(i - 1) && (kind(i) + kind(i - 1)).includes('take')) || (!!S.words[i].off !== !!S.words[i - 1]?.off && !(S.words[i].cut && S.words[i - 1]?.cut))).forEach(l => {
    const ws = S.words.slice(l.i, l.i + l.n), k = kind(l.i);
    if (k.startsWith('take')) { prev = ws[ws.length - 1].b; clear = false; return; }
    const all = ws.every(w => w.cut), aside = all && ws.every(w => w.auto);
    if (clear && !aside && (l.i ? cutsGap(S, S.words[l.i - 1], ws[0].a - prev) : ws[0].a - prev > .3) && addAt(ws[0].a) === addAt(prev)) L.append(gapRow(l.i, l.i ? 'Pause' : 'Quiet start'));
    prev = ws[ws.length - 1].b; clear = !all;
    const flip = () => edit(() => ws.forEach(w => { all ? delete w.cut : w.cut = 1; }));
    if (aside) { const b = el('button', 'gap', `${ws.some(w => w.off) && ws.filter(w => /[a-z]/i.test(w.w)).length > 1 ? 'Not in your script, cut:' : 'Cut'} “${ws.map(wordOf).join(' ')}”`); b.append(el('b', '', 'Bring back')); b.onclick = flip; L.append(b); return; }
    const mineNow = addAt(ws[0].a); if (mineNow !== inClip) { if (mineNow) { const b = el('button', 'gap takes', `Added clip: ${mineNow.name}`); b.append(el('b', '', 'Move or take out')); b.onclick = () => clipSheet(mineNow.id); L.append(b); } inClip = mineNow; }
    if (first.has(l.i)) { const t = first.get(l.i), b = el('button', 'gap takes', `${T[t].opts.length} takes, using ${T[t].pick === T[t].opts.length - 1 ? 'the last' : T[t].why === 3 ? 'the smoothest one' : T[t].why === 2 ? 'the one with only you in it' : T[t].why ? 'the one with your eyes on the camera' : 'number ' + (T[t].pick + 1)}`); b.append(el('b', '', 'See takes')); b.onclick = () => takeSheet(t); L.append(b); }
    if (ws[0].off && !told) L.append(el('p', 'offs', 'Not in your script, but it stays unless you cut it:')); told = !!ws[0].off;
    for (; vk < vs.length && vs[vk].s < l.i + l.n; vk++) { const v = vs[vk]; if (v.off || v.e < l.i) continue; const b = el('button', 'gap takes', v.live ? `${v.text} on top` : `Reading ${v.text}?`); b.append(el('b', '', v.live ? 'Change' : 'Show it')); b.onclick = () => verseSheet(v.id); L.append(b); }
    for (; bk < bs.length && bs[bk].i0 < l.i + l.n; bk++) { const v = bs[bk]; if (all) continue; const b = el('button', 'gap takes', has(v) ? `B roll: ${v.film?.title || v.q || 'your clip'}` : v.none ? `No clip fits: ${v.q || 'these words'}` : `B roll: ${v.q || 'nothing picked yet'}`); b.append(el('b', '', !has(v) ? 'Pick a clip' : v.sure === 0 ? 'Check this one' : ownClip(v) ? 'Change' : 'Change or search again')); b.onclick = () => rollSheet(v.id); L.append(b); }
    if (!all && ws.some(w => w.guest && !w.cut) && !guest) L.append(el('p', 'offs', 'Someone else is in the picture here. Keep it or cut it:')); guest = ws.some(w => w.guest) && !all;
    const r = el('div', 'row' + (all ? ' gone' : '')), b = el('button', 'say');
    ws.forEach((w, j) => { b.append(w.cut && !all ? el('s', '', wordOf(w)) : w.mute ? `(${wordOf(w)})` : wordOf(w), j < ws.length - 1 ? ' ' : ''); });
    b.setAttribute('aria-label', 'Fix this line: ' + ws.map(wordOf).join(' ')); b.onclick = () => lineSheet(l);
    const c = el('button', '', all ? 'Bring back' : 'Cut'); c.onclick = flip;
    r.append(b, c); L.append(r); rows.push({ r, i: l.i, n: l.n });
  });
  const n = S.words.length, tail = addAt(S.words[n - 1].a); if (clear && (tail ? tail.at + tail.dur : clip.dur) - S.words[n - 1].b > .3) L.append(gapRow(n, 'Quiet end'));
  L.scrollTop = top;
}
function gapRow(i, name) { const on = S.keep[i], b = el('button', 'gap', on ? `${name} is back in` : `${name} cut`); b.append(el('b', '', on ? 'Cut it' : 'Bring back')); b.onclick = () => edit(() => { on ? delete S.keep[i] : S.keep[i] = 1; }); return b; }

// ---------- playing the cut version: two copies take turns, so the next piece is already waiting ----------
const find = t => { let i = P.findIndex(p => t < p.o + p.n / FPS - 1e-6); return i < 0 ? P.length - 1 : i; };
function cue(v, t) { const s = srcOf(t); t -= s.at; if (v.dataset.u !== s.url) { v.dataset.u = v.src = s.url; v.load(); } v.want = t; if (IOS && v.readyState < 2 && t < .04) t = .04; if (Math.abs(v.currentTime - t) > .02) v.currentTime = t; } // an iPhone draws no picture until it is asked to move
function go(t) {
  if (!P.length) { at = 0; paint(); return; }
  at = Math.max(0, Math.min(t, length(P) - .01)); k = find(at); const p = P[k], v = V[cur];
  V[1 - cur].pause(); cue(v, p.s + at - p.o); v.classList.add('on'); V[1 - cur].classList.remove('on'); ready = -1; if (playing) { v.play().catch(stopPlay); next(); } paint();
}
function next() { const p = P[k + 1]; if (p) { V[1 - cur].pause(); cue(V[1 - cur], p.s); ready = k + 1; } }
function loop() {
  if (!playing) return; const p = P[k], v = V[cur];
  if (!p) return stopPlay();
  const t = v.currentTime + srcOf(p.s).at; if (!v.seeking && v.readyState) at = Math.max(p.o, Math.min(p.o + t - p.s, p.o + p.n / FPS));
  if ((t >= p.s + p.n / FPS - .015 && v.readyState) || v.ended) {
    if (k + 1 >= P.length) { stopPlay(); go(0); return; }
    if (ready !== k + 1) next();
    const o = V[1 - cur]; k++; cur = 1 - cur; o.classList.add('on'); o.play().catch(stopPlay); v.classList.remove('on'); v.pause(); at = P[k].o; next();
  }
  paint(); requestAnimationFrame(loop);
}
// ---------- background music: off until he turns it on ----------
let demo; const quiet = () => { if (demo) { demo.pause(); if (demo.src.startsWith('blob:')) URL.revokeObjectURL(demo.src); demo = null; } const b = $('hearMine'); if (b?.textContent === 'Stop') b.textContent = 'Hear my first lines'; };
let actx, tune, ownSong, tuneAt = 0; const songNow = () => { const m = S?.music; return m?.on ? m.id === 'own' ? ownSong ? 'own' : null : m.id || pickSong(S.words.filter(w => !w.cut).map(wordOf).join(' '), S.title) : null; };
function hush() { if (tune) { try { tune.stop(); } catch { } tune = null; } }
async function playTune() {
  hush(); const id = songNow(); if (!id || !playing) return; const me = ++tuneAt, n = Math.round(length(P) * 48000);
  try { actx ||= new AudioContext({ sampleRate: 48000 }); actx.resume(); const T = talks(), D = await bed(id, n, ownSong, T), near = T ? await Promise.all(P.map(async p => [p.o, followVoice(await loudOf(addAt(p.s)))])) : [[0, 1]], voiceAt = t => { let g = near[0][1]; for (const [o, v] of near) if (o <= t) g = v; else break; return g; }; if (me !== tuneAt || !playing) return;
    const b = actx.createBuffer(2, n, 48000); b.copyToChannel(D[0], 0); b.copyToChannel(D[1], 1); const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = b; const ride = follow(duck(talkNow(), length(P))), line = t => ride(t) * voiceAt(t), loud = musicLevel(), t0 = Math.min(at, length(P)), left = length(P) - t0; g.gain.value = loud * line(t0); if (left > .1) g.gain.setValueCurveAtTime(Float32Array.from({ length: Math.max(2, Math.ceil(left * 20)) }, (_, i, ) => loud * line(t0 + i / 20)), actx.currentTime, Math.max(2, Math.ceil(left * 20)) / 20); s.connect(g).connect(actx.destination); s.start(0, t0); tune = s; } catch (e) { console.warn('no music', e?.message); }
}
function stopPlay() { playing = false; tuneAt++; hush(); for (const v of [...V, ...BV]) v.pause(); $('play').classList.remove('going'); $('play').setAttribute('aria-label', 'Play'); }
let woken; function wakePlayers() {
  if (!IOS || woken) return; woken = true; try { navigator.audioSession.type = 'playback'; } catch { } // plays with the side switch on silent, like any video app
  const o = V[1 - cur], m = o.muted; o.muted = true; o.play().then(() => { if (!playing || V[cur] !== o) o.pause(); o.muted = m; }, () => { o.muted = m; });
}
$('play').onclick = () => {
  if (playing) return stopPlay(); if (!P.length) return; wakePlayers(); playing = true; $('play').classList.add('going'); $('play').setAttribute('aria-label', 'Pause');
  if (at >= length(P) - .05) at = 0; go(at); playTune(); requestAnimationFrame(loop);
};
$('seek').oninput = e => { stopPlay(); go(e.target.value / 1000 * length(P)); };
// copied at preview size first, to be safe: some Safari versions have trouble coloring straight from a playing video
let hold1; function still(v) { const c = $('pic'), k = Math.max(c.width / v.videoWidth, c.height / v.videoHeight), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k); hold1 ||= document.createElement('canvas'); if (hold1.width !== w || hold1.height !== h) { hold1.width = w; hold1.height = h; } hold1.getContext('2d').drawImage(v, 0, 0, w, h); return [hold1, w, h]; }
let painter, lit; function paint() {
  const v = V[cur]; if (painter && v.readyState >= 2 && v.videoWidth) try { const [src, w, h] = IOS ? still(v) : [v, v.videoWidth, v.videoHeight]; const st = v.currentTime + srcOf(P[k]?.s || 0).at, f = viewAt(st, at); painter(src, w, h, { ...Mo.spotIn(gradeNow(st), f), frame: f, glow: lampAt(st, f) }); } catch { } $('stage').classList.toggle('flip', flipAt(addAt(P[k]?.s || 0)));
  paintRoll(); const c = capCtx, w = $('cap').width, h = $('cap').height; c.clearRect(0, 0, w, h);
  if (S.title) title(c, w, h, S.title, at);
  verse(c, w, h, R, at, S.vs?.move, S.room);
  if (S.captions) caption(c, w, h, G, at, S.middle);
  if (document.activeElement !== $('seek') || playing) $('seek').value = length(P) ? at / length(P) * 1000 : 0;
  const p = P[k]; let i = -1; if (p) { const src = p.s + at - p.o; for (let j = p.i0; j < p.i1; j++) if (S.words[j].a <= src + .02) i = j; }
  const r = rows.find(r => i >= r.i && i < r.i + r.n)?.r;
  if (r !== lit) { lit?.classList.remove('now'); r?.classList.add('now'); lit = r; if (playing) r?.scrollIntoView({ block: 'nearest' }); }
}

// ---------- B roll ----------
// S.broll.items: which words a clip covers, what to look for, and which stored clip shows. The clips themselves stay on the phone, next to the edit.
const BV = [$('b0'), $('b1')], blobs = new Map(), has = v => !!v.src && blobs.has(v.src); let overs = '', pics = new Map();
async function getRolls(X) {
  for (const x of blobs.values()) if (x.url) URL.revokeObjectURL(x.url); blobs.clear(); pics.clear(); overs = ''; for (const v of BV) { v.removeAttribute('src'); delete v.dataset.id; }
  for (const v of S.broll?.items || []) for (const c of [v, ...(v.more || [])]) if (c.src && !blobs.has(c.src)) { const b = await X.store('readonly', s => s.get(c.src)).catch(() => null); if (b) blobs.set(c.src, { blob: b, url: URL.createObjectURL(b) }); }
  // clips of the last few edits are kept, older ones make room
  let sizes = []; try { sizes = JSON.parse(LS.get('rolls')) || []; } catch { } sizes = [file.size, ...sizes.filter(x => x !== file.size)].slice(0, 4); LS.set('rolls', JSON.stringify(sizes));
  for (const k of await X.store('readonly', s => s.getAllKeys()).catch(() => [])) if (/^(roll|shake) \d+/.test(k) && !sizes.includes(+k.split(' ')[1])) X.store('readwrite', s => s.delete(k)).catch(() => {});
}
const fresh2 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// the script says where. A voice recording has no picture of its own, so there every line gets a spot.
function planRolls() { const old = S.broll?.items || [], c = B.placeCues(S, B.cues(S.script)), whole = S.broll?.whole ?? !clip.video, near = (a, b) => a.i0 <= b.i1 && b.i0 <= a.i1, keepOld = old.filter(v => has(v) || v.mine); const add = c.filter(v => !keepOld.some(o => near(o, v))); const items = [...keepOld, ...add]; if (whole) items.push(...B.placeAll(S, items)); S.broll = { ...S.broll, whole, items: items.map(v => v.id ? v : { ...v, id: fresh2() }).sort((a, b) => a.i0 - b.i0) }; }
// The time the pictures should fit: what he set in the app, or wrote in the script. A script with Bible verses is about Bible times.
const period = () => S.broll?.period ?? (periodOf(S.script) || (S.script && scriptRefs(S.script).refs.length ? 'Bible times' : '')), era = () => B.eraOf(period());
const saidIn = v => S.words.slice(v.i0, v.i1 + 1).filter(w => !w.cut).map(wordOf).join(' '), lastsFor = v => { let t = 0; for (let i = v.i0; i <= v.i1; i++) { const w = S.words[i]; if (!w.cut) t += w.b - w.a + .08; } return t; };
const findFor = (v, used) => B.guess(v, used, S.broll.whole, era(), saidIn(v), lastsFor(v)), usedNow = () => new Set(S.broll.items.flatMap(v => [v, ...(v.more || [])].flatMap(c => c.film ? [c.film.id + c.film.t] : [])));
const longOf = v => { const w = S.words, t = addAt(w[v.i1].a) === addAt(w[v.i0].a) && w[v.i1].b > w[v.i0].a ? w[v.i1].b - w[v.i0].a : lastsFor(v) + 1; return Math.min(14, Math.max(3, t + 1.5)); };
async function putRoll(X, v, got, more) { const key = `roll ${file.size} ${fresh2()}`; await X.store('readwrite', s => s.put(got.blob, key)).catch(() => {}); blobs.set(key, { blob: got.blob, url: URL.createObjectURL(got.blob) }); Object.assign(v, { src: key, w: got.w, h: got.h, dur: got.dur, pic: got.pic || 0, fit: v.fit || 'fill' }, more); if (!more?.film) delete v.film; if (more?.sure == null) delete v.sure; for (const k of ['tiny', 'vec', 'size']) if (!more?.[k]) delete v[k]; if (more?.mine && more.sure == null && !more.film) v.set = 1; else delete v.set; delete v.more; }
// Nothing in the films that came with the editor: look at the sites he has a key for. For Bible times or old days only when he asks for another clip, because those sites are full of today.
async function fromSites(X, v, used, sig, tick, asked) {
  const e = era(); if (!K.ready().length || (!asked && (e === 'b' || e === 'o'))) return false; const g = await K.guess(v, { used, era: e, said: saidIn(v), signal: sig }); if (!g) return false;
  const got = await K.fetchClip(X, g, longOf(v), tick, sig); delete v.none; delete v.mine; delete v.name; await putRoll(X, v, got, { film: K.film(g) }); return true;
}
async function fillRolls(X, sig, only) {
  const todo = S.broll.items.filter(v => !has(v) && (!only || only.has(v.id))), used = usedNow(); let n = 0, off = 0; show1();
  for (const v of todo) {
    say(`Finding B roll, ${++n} of ${todo.length}`, K.ready().length && !(era() === 'b' || era() === 'o') ? 'From old films, Pexels and Pixabay.' : 'From old films in the public domain.'); bar((n - 1) / todo.length);
    try { const g = findFor(v, used); if (!g) { if (await fromSites(X, v, used, sig, p => bar((n - 1 + p) / todo.length))) continue; v.none = 1; continue; } delete v.none; const got = await B.fetchFilm(X, g.f, g.t, longOf(v), p => bar((n - 1 + p) / todo.length), sig); await putRoll(X, v, got, { film: { id: g.f.id, title: g.f.title, year: g.f.year, license: g.f.license, t: g.t } }); off = 0; }
    catch (e) { if (e?.name === 'AbortError') throw e; console.warn('no clip for', v.q, e?.message); if (++off > 1 && !S.broll.items.some(has)) break; } // no connection: leave the spots open
  }
  await topUp(X, sig);
}
// Off unless he turns it on: a clip that runs out never starts over. Kept for every next video.
const loopOn = () => !!setup.loop;
// ---------- his own clips, each on the line it fits ----------
const ownClip = v => has(v) && !v.film;
// The app looks at every clip and scores it against every open spot. Without the picture model (an old copy of the page) only the names are left to go by.
function fits(clips, known, texts, tick, sig) {
  const here = async () => (await import('./match.js')).scores(clips, known, texts, tick);
  return new Promise((ok, no) => {
    let w; const end = f => { w?.terminate(); sig?.removeEventListener('abort', stop); f(); }, stop = () => end(() => no(sig.reason)); sig?.addEventListener('abort', stop);
    try { w = new Worker(new URL('./match-worker.js', import.meta.url), { type: 'module' }); } catch { return here().then(ok, no); }
    w.onmessage = ({ data: d }) => { if (d.p != null) tick(d.p); else if (d.done) end(() => ok(d.done)); else end(() => no(new Error(d.error))); }; w.onerror = () => end(() => here().then(ok, no)); w.postMessage({ clips, known, texts });
  });
}
// what a clip looks like, small enough to stay in the edit
const packVec = v => { let s = ''; for (const x of v) s += String.fromCharCode(Math.max(0, Math.min(255, Math.round(x * 230) + 128))); return btoa(s); }, openVec = s => Float32Array.from(atob(s), c => (c.charCodeAt(0) - 128) / 230);
const alike = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
// two of his clips change places
const CLIPS = ['src', 'w', 'h', 'dur', 'pic', 'name', 'tiny', 'film', 'mine', 'more', 'fit', 'vec', 'size'];
// Every clip gets used once, each on its own line. First the spots his script asks for, then other lines, spread over the video.
async function placeOwn(X, F, sig, more = {}) {
  const C = [], got = { put: 0, unsure: 0, bad: 0, notes: 0 }; show1(); say(F.length === 1 ? 'Looking at your clip' : 'Looking at your clips', 'To see which line each one fits. They stay on this phone. The first time also downloads 50 MB, so use Wi Fi.'); bar(0);
  const seen = new Set(); for (const f of F) { sig.throwIfAborted(); if (seen.has(f.size)) continue; seen.add(f.size); try { C.push({ f, ...await X.glance(f, isPic(f)) }); } catch (e) { console.warn('his clip did not open', f.name, e?.message); got.bad++; } bar(.15 * C.length / F.length); } if (!C.length) return got;
  // Clips of his that are in already. One he put or kept somewhere himself stays there. The others may move, so clips added one at a time end up as well as clips added together.
  const mine = S.broll.items.filter(v => ownClip(v) && !v.set), look = []; for (const v of mine) if (!v.vec) try { look.push([v, (await X.glance(blobs.get(v.src).blob, v.pic)).pics]); } catch { }
  const know = mine.filter(v => v.vec); let R = null; try { R = await fits([...C.map(c => c.pics), ...look.map(l => l[1])], know.map(v => openVec(v.vec)), [], p => bar(.15 + .3 * p), sig); } catch (e) { if (e?.name === 'AbortError') throw e; console.warn('names only', e?.message); }
  C.forEach((c, i) => { c.vec = R?.vecs[i]; }); const old = [...look.map(([v], i) => ({ v, vec: R?.vecs[C.length + i] })), ...know.map((v, i) => ({ v, vec: R?.vecs[C.length + look.length + i] }))], free = new Set(), brought = C.slice();
  for (const o of old) { const again = brought.some(c => c.f.size === o.v.size || c.f.name === o.v.name || c.vec && o.vec && alike(c.vec, o.vec) > .97); if (again) free.add(o.v.id); else if (o.v.sure != null) { free.add(o.v.id); C.push({ ...o, was: o.v }); } }
  if (C.length > S.broll.items.filter(v => !ownClip(v) || free.has(v.id)).length) planRolls(); // spots his script asks for that are not there yet
  const I = S.broll.items, noted = new Set(B.cues(S.script).map(c => c.q)), T = I.filter(v => !ownClip(v) || free.has(v.id)), first = T.filter(v => noted.has(v.q)), rest = T.filter(v => !noted.has(v.q)); got.notes = first.length;
  if (!S.broll.whole) rest.push(...B.placeAll(S, I).map(v => ({ ...v, id: fresh2(), extra: 1 }))); const V = [...first, ...rest];
  // what he wrote in a note counts most, and the words he says there count a little. With no note, the words are all there is.
  const texts = [], from = V.map(v => { const said = saidIn(v); return noted.has(v.q) ? [[texts.push('a photo of ' + v.q) - 1, 1], [texts.push('a photo of ' + said) - 1, .3]] : [[texts.push('a photo of ' + (v.q || said)) - 1, .5], [texts.push('a photo of ' + said) - 1, .5]]; });
  let Z = null; if (R) try { Z = (await fits([], C.map(c => c.vec), texts, () => {}, sig)).fit; } catch (e) { if (e?.name === 'AbortError') throw e; console.warn('names only', e?.message); } bar(.5);
  const nameOf = c => c.f?.name || c.v?.name || '', fit = V.map((v, i) => C.map((c, k) => (Z ? from[i].reduce((a, [t, w]) => a + w * Z[t][k], 0) : 0) + 3.5 * nameFits(nameOf(c), v.q) - .02 * Math.abs(i / V.length - k / C.length)));
  const J = [], put = new Set(), solve = (spots, clips, gap) => { // spots and clips are places in V and C. With a gap, two clips never stand close together
    const M = spots.map(i => clips.map(k => fit[i][k])); let P = pair(M);
    if (gap) for (let n = 0; n < 60; n++) { const on = P.map((c, s) => [c, s]).filter(x => x[0] >= 0), t = s => S.words[V[spots[s]].i0].a, set = J.map(j => S.words[j.v.i0].a); let worst = null; for (const [c, s] of on) if (set.some(x => Math.abs(x - t(s)) < gap) || on.some(([d, r]) => r !== s && Math.abs(t(r) - t(s)) < gap && (M[r][d] > M[s][c] || M[r][d] === M[s][c] && r < s))) if (!worst || M[s][c] < M[worst[1]][worst[0]]) worst = [c, s]; if (!worst || M[worst[1]].every(x => x < -500)) break; M[worst[1]] = M[worst[1]].map(() => -1e3); P = pair(M); }
    P.forEach((c, s) => { if (c < 0 || M[s][c] < -500) return; const k = clips[c], i = spots[s]; J.push({ v: V[i], k, sure: fit[i][k] >= .9 && lead(M, P, s) >= .6 ? 1 : 0 }); put.add(k); });
  };
  const all = C.map((_, k) => k), at0 = first.map((_, i) => i), at1 = rest.map((_, i) => first.length + i); if (at0.length) solve(at0, all);
  const span = S.words.length ? S.words.at(-1).b - S.words[0].a : 0; for (let gap = Math.min(12, span / (C.length + 1) / 1.5); all.some(k => !put.has(k)) && at1.length; gap /= 2) { solve(at1.filter(i => !J.some(j => j.v === V[i])), all.filter(k => !put.has(k)), gap); if (gap < .5) break; }
  // a video with no face needs a picture everywhere, so there his clips may come back
  if (S.broll.whole && !clip.video && !more.once) at1.forEach(i => { if (!has(V[i]) && !J.some(j => j.v === V[i])) J.push({ v: V[i], k: fit[i].indexOf(Math.max(...fit[i])), sure: 1, lap: 1 }); });
  const need = Math.min(14, Math.max(3, ...J.map(j => longOf(j.v)))), laps = new Map(); let n = 0; delete more.once; const kept1 = new Map(C.filter(c => c.was).map(c => [c, Object.fromEntries(CLIPS.map(k => [k, c.was[k]]))]));
  for (const id of free) { const v = I.find(v => v.id === id); if (v) { for (const k of CLIPS) delete v[k]; delete v.sure; } }
  for (const { v, k, sure } of J) {
    const c = C[k], lap = laps.get(k) || 0; laps.set(k, lap + 1); say(`Getting your clips ready, ${n + 1} of ${J.length}`, 'Just the parts that show.');
    try {
      if (c.was) { Object.assign(v, kept1.get(c), { sure }); delete v.none; for (const q of CLIPS) if (v[q] === undefined) delete v[q]; }
      else { const { f, dur, tiny } = c, got1 = isPic(f) ? await X.still(f) : await X.snip(f, dur > longOf(v) * (lap + 1) ? longOf(v) * lap : 0, Math.min(need, dur), p => bar(.5 + .5 * (n + p) / J.length), sig); delete v.none; delete v.more; await putRoll(X, v, got1, { name: f.name, sure, tiny, size: f.size, ...(c.vec && { vec: packVec(c.vec) }), ...more }); }
      if (v.extra) { delete v.extra; I.push(v); } if (!lap) { got.put++; if (!sure) got.unsure++; }
    } catch (e) { if (e?.name === 'AbortError') throw e; console.warn('his clip did not open', c.f?.name, e?.message); got.bad++; }
    n++;
  }
  got.left = C.length - put.size; S.broll.items = I.filter(v => !free.has(v.id) || has(v) || noted.has(v.q)).sort((a, b) => a.i0 - b.i0); return got;
}
const shortLine = t => { const w = t.replace(/^['"‘“]+|['"’”]+$/g, '').split(' '); return w.length > 11 ? w.slice(0, 11).join(' ') + '…' : t; };
const placedText = g => [g.put === 1 ? 'Your clip is in. The line it goes with is below.' : g.put ? `All ${g.put} of your clips are in, each on its own line below.` : '', !g.notes && g.put ? 'Your script has no B roll notes, so I went by the words you say.' : '', g.unsure ? `${g.unsure === 1 ? 'One is' : g.unsure + ' are'} my best guess. Look for “Check this one”.` : '', g.left ? `${g.left === 1 ? 'One clip' : g.left + ' clips'} had no line left.` : '', g.bad ? `${g.bad === 1 ? 'One clip' : g.bad + ' clips'} did not open.` : ''].filter(Boolean).join(' ');
function swapSheet(id) {
  const box = el('div', 'shots tall'), v = S.broll.items.find(v => v.id === id); for (const o of S.broll.items) if (o !== v && ownClip(o)) { const m = new Image(); m.alt = ''; m.src = o.tiny || (o.pic ? blobs.get(o.src).url : ''); const b = el('button'); b.append(m, el('span', '', o.q || saidIn(o))); b.onclick = () => { edit(() => { const A = S.broll.items.find(x => x.id === id), Z = S.broll.items.find(x => x.id === o.id); for (const k of CLIPS) { const t = A[k]; A[k] = Z[k]; Z[k] = t; if (A[k] === undefined) delete A[k]; if (Z[k] === undefined) delete Z[k]; } A.sure = Z.sure = 1; A.set = Z.set = 1; }); rollSheet(id, 'The two clips changed places.'); }; box.append(b); }
  sheet(head('Which clip belongs here?'), el('p', '', `Tap it. The clip that is here now goes to its place.`), box, btn('Back', () => rollSheet(id), 'full'));
}
const rollAt = t => Q.find(v => t >= v.o - 1e-3 && t < v.e - 1e-3);
function rollVideo(v) { let b = BV.find(b => b.dataset.id === v.src); if (!b) { const now = rollAt(at); b = BV.find(b => b.dataset.id !== now?.src) || BV[0]; b.dataset.id = v.src; b.src = blobs.get(v.src).url; b.onseeked = b.onloadeddata = () => { if (!playing) paint(); }; b.load(); } return b; }
function paintRoll() {
  const c = $('over'), x = c.getContext('2d'), v = Q.length ? rollAt(at) : null; if (!v) { if (overs) { x.clearRect(0, 0, c.width, c.height); overs = ''; } for (const b of BV) if (!b.paused) b.pause(); }
  if (v && v.src !== overs) { const i = Q.indexOf(v); if (!clip.video && i > 0 && Math.abs(Q[i - 1].e - v.o) < .01) ; else x.clearRect(0, 0, c.width, c.height); overs = v.src; }
  if (v?.pic) { let i = pics.get(v.src); if (!i) { i = new Image(); i.onload = () => { if (!playing) paint(); }; i.src = blobs.get(v.src).url; pics.set(v.src, i); } if (i.complete && i.naturalWidth) roll(x, c.width, c.height, i, v.w, v.h, v, at - v.o); for (const b of BV) if (!b.paused) b.pause(); }
  else if (v) {
    const b = rollVideo(v), want = v.loop ? (at - v.o) % v.dur : Math.min((at - v.o) * (v.rate || 1), v.dur - .04), over = !v.loop && want >= v.dur - .06, gap = Math.abs(b.currentTime - want), off = v.loop ? Math.min(gap, v.dur - gap) : gap; b.loop = !!v.loop; b.playbackRate = v.rate || 1; for (const o of BV) if (o !== b && !o.paused) o.pause();
    if (b.readyState) { if (playing) { if (off > .4 && !b.seeking) b.currentTime = want; if (over) { if (!b.paused) b.pause(); } else if (b.paused) b.play().catch(() => {}); } else { if (!b.paused) b.pause(); if (off > .04 && !b.seeking) b.currentTime = want; } }
    if (b.readyState >= 2 && !(b.seeking && off > 1)) roll(x, c.width, c.height, b, v.w, v.h, v, at - v.o);
  }
  if (playing) { const n = Q.find(n => n.o > at && !n.pic && n !== v); if (n && n.o - at < 4 && !BV.some(b => b.dataset.id === n.src)) rollVideo(n); }
}
const PICK = 'video/*,image/*';
function fromPhone(f, many) { const i = document.createElement('input'); i.type = 'file'; i.accept = PICK; i.multiple = !!many; i.hidden = true; i.id = many ? 'rollFiles' : 'rollFile'; i.onchange = () => i.files.length && f([...i.files]); return i; }
const isPic = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name);
// the screen for one clip being made ready, then back to the edit
async function busyWith(text, note, f) {
  stopPlay(); shut(); stopper = new AbortController(); busy = true; awake(true); show1(); bar(0); say(text, note); show('work'); let bad = ''; const was = JSON.stringify(S);
  try { await f(await E(), stopper.signal); } catch (e) { if (e?.name !== 'AbortError') { console.warn(e); bad = /fetch|network/i.test(e?.message) ? 'The connection dropped. Check it and try again.' : e?.message || 'That did not work. Try another clip.'; } }
  busy = false; awake(false); if (JSON.stringify(S) !== was) { undo.push(was); if (undo.length > 60) undo.shift(); } show('edit'); change(); return bad;
}
const seeRoll = v => { const q = Q.find(x => x.id === v.id); if (q) go(q.o + .05); };
// Where clips cover the face and one is shorter than its spot, another one that fits the same words comes after it, so nothing plays twice. His own clips are left as he picked them.
async function topUp(X, sig) {
  if (loopOn() || !S.broll?.whole) return; const used = usedNow(), need = B.rolls(S, pieces(S, clip.dur)); let bad = 0;
  for (const q of need) {
    const v = S.broll.items.find(v => v.id === q.id), long = q.e - q.o; if (!v || v.pic || v.mine || !has(v)) continue; let sum = v.dur + (v.more || []).filter(has).reduce((a, c) => a + c.dur, 0);
    for (let k = 0; k < 3 && !bad && long - sum > .1 && !(long - sum < 1 && sum / long > .65); k++) {
      const ask = whole => B.guess(v, used, whole, era(), saidIn(v), long - sum), g = ask(false) || (long - sum > 3 ? ask(true) : null); if (!g) break; say('Finding B roll', 'One more clip, so nothing repeats.');
      try { const c = {}; await putRoll(X, c, await B.fetchFilm(X, g.f, g.t, Math.min(14, Math.max(3, long - sum + .5)), bar, sig), { film: { id: g.f.id, title: g.f.title, year: g.f.year, license: g.f.license, t: g.t } }); v.more = [...(v.more || []), c]; sum += c.dur; } catch (e) { if (e?.name === 'AbortError') throw e; console.warn('no second clip', e?.message); bad = 1; }
    }
  }
}
// He says this clip is wrong: it never comes back for this spot, and the next best one takes its place. With none left, his face stays.
async function searchAgain(id) {
  let left = false, look2 = false; const bad = await busyWith('Looking for a better clip', period() ? `One that fits ${period()}.` : '', async (X, sig) => {
    const v = S.broll.items.find(v => v.id === id); if (v.film) v.not = [...new Set([...(v.not || []), v.film.id + v.film.t])]; const used = usedNow(), g = findFor(v, used); if (!g && await fromSites(X, v, used, sig, bar, true)) { await topUp(X, sig); if (era() === 'b' || era() === 'o') look2 = true; return; }
    if (!g) { left = true; delete v.src; delete v.film; delete v.name; delete v.mine; v.none = 1; return; }
    const got = await B.fetchFilm(X, g.f, g.t, longOf(v), bar, sig); delete v.none; delete v.mine; delete v.name; await putRoll(X, v, got, { film: { id: g.f.id, title: g.f.title, year: g.f.year, license: g.f.license, t: g.t } }); await topUp(X, sig);
  });
  rollSheet(id, bad || (left ? `That clip is out. I have no other one that fits these words, so ${clip.video ? 'your face stays here' : 'this spot is open'}. Try other words, tap Look for more clips, or use your own.` : look2 ? `That clip is out. This one is from ${K.SITES[S.broll.items.find(v => v.id === id).film.site].name}, so look closely that nothing modern shows.` : 'That clip is out. Here is another one.'));
}
function rollSheet(id, note) {
  stopPlay(); const v = S.broll.items.find(v => v.id === id); if (!v) return shut(); seeRoll(v); const again = (f, n) => { edit(f); rollSheet(id, n); }, me = () => S.broll.items.find(v => v.id === id);
  const own = fromPhone(async ([f]) => { if (!isPic(f)) return ownSheet(id, f); const bad = await busyWith('Getting your photo ready', '', async X => putRoll(X, me(), await X.still(f), { name: f.name, mine: 1 })); rollSheet(id, bad); });
  const lab = el('label', '', 'What should it show?'), i = document.createElement('input'); i.type = 'text'; i.id = 'rollQ'; lab.htmlFor = 'rollQ'; i.value = v.q || ''; i.placeholder = 'Storm at sea'; const q = () => { const t = i.value.trim(); if (t !== (v.q || '')) edit(() => { me().q = t; }); return t; }; i.onchange = q;
  const swaps = ownClip(v) && S.broll.items.some(o => o !== v && ownClip(o));
  // a small moving picture of the clip, because the sheet covers the big one
  const line = el('p', '', '“' + saidIn(v) + '”'), top = el('div', has(v) ? 'see' : ''), words = el('div'); if (has(v)) { const m = document.createElement(v.pic ? 'img' : 'video'); if (!v.pic) { m.muted = m.autoplay = m.playsInline = true; m.loop = loopOn(); m.setAttribute('aria-label', 'The clip that shows here'); } else m.alt = 'The photo that shows here'; m.src = blobs.get(v.src).url; if (v.fit === 'all') m.style.objectFit = 'contain'; top.append(m); }
  words.append(line, ...(note ? [el('p', '', note)] : []), ...(ownClip(v) && v.sure === 0 ? [el('p', '', 'I am not sure this clip fits here. If it does, tap Done.')] : []), ...(has(v) ? [el('p', '', v.film ? `Now showing ${v.film.title}${v.film.year ? ', ' + v.film.year : ''}. ${rights(v.film)}.` : 'Now showing your own clip.')] : [])); top.append(words);
  sheet(head('B roll here'), top,
    ...(has(v) ? [...(swaps ? [btn('Swap it with another of my clips', () => { q(); swapSheet(id); }, 'full go'), el('p')] : []), btn(ownClip(v) ? 'Look for a clip instead' : 'Wrong clip? Search again', () => { q(); searchAgain(id); }, swaps ? 'full' : 'full go'), el('p')] : [el('p', '', B.clash(v.q || '', saidIn(v)) && v.none ? `These words are not about ${v.q}, so ${clip.video ? 'I kept your face' : 'I left this open'}. You can still pick a clip.` : v.none ? `No clip fits these words${period() ? ` and ${period()}` : ''}, so ${clip.video ? 'your face stays' : 'this spot is open'}.` : 'No clip here yet.')]), lab, i,
    ...([btn(B.ROAD ? 'Look for more clips' : 'Look for a scene', () => { const t = q(); if (t) filmSheet(id, t); else i.focus(); }, has(v) ? 'full' : 'full go'), el('p')]), btn('Use a clip or photo from my phone', () => { q(); own.click(); }, 'full'), own, el('p'),
    ...(has(v) ? [two(btn('Show sooner', () => again(() => { const v = me(); v.a = +((v.a || 0) - .3).toFixed(2); })), btn('Show later', () => again(() => { const v = me(); v.a = +((v.a || 0) + .3).toFixed(2); }))), two(btn('Hide sooner', () => again(() => { const v = me(); v.z = +((v.z || 0) - .3).toFixed(2); })), btn('Hide later', () => again(() => { const v = me(); v.z = +((v.z || 0) + .3).toFixed(2); }))),
      two(btn(v.fit === 'all' ? 'Fill the screen' : 'Show the whole picture', () => again(() => { const v = me(); v.fit = v.fit === 'all' ? 'fill' : 'all'; })), btn('Watch it', () => { shut(); const q = Q.find(x => x.id === id); go(Math.max(0, (q?.o || 0) - .5)); $('play').click(); }))] : []),
    two(btn('Take it out', () => { edit(() => { S.broll.items = S.broll.items.filter(v => v.id !== id); }); shut(); }), btn('Done', () => { q(); if (me()?.sure === 0) edit(() => { me().sure = 1; me().set = 1; }); shut(); }, 'go')));
}
// his own clip: slide to the moment to start from
function ownSheet(id, f) {
  const u = URL.createObjectURL(f), vd = document.createElement('video'); vd.id = 'rollVid'; vd.muted = vd.playsInline = true; vd.preload = 'auto'; vd.src = u; vd.currentTime = .05; const r = document.createElement('input'); r.type = 'range'; r.max = 1000; r.value = 0; r.id = 'rollFrom'; r.setAttribute('aria-label', 'Move through your clip'); r.oninput = () => { vd.currentTime = r.value / 1000 * Math.max(0, (vd.duration || 0) - .5); };
  sheet(head('Where should it start?'), vd, r, el('p', '', 'Slide to the moment you want. The sound of this clip is left out.'), two(btn('Back', () => { rollSheet(id); URL.revokeObjectURL(u); }), btn('Use from here', async () => {
    const t = vd.currentTime || 0, d = vd.duration || 0, v = S.broll.items.find(v => v.id === id); const bad = await busyWith('Getting your clip ready', 'Just the part that shows.', async (X, sig) => { const v = S.broll.items.find(v => v.id === id); await putRoll(X, v, await X.snip(f, t, Math.min(longOf(v), Math.max(.5, (d || 1e3) - t)), bar, sig), { name: f.name, mine: 1 }); }); URL.revokeObjectURL(u); rollSheet(id, bad);
  }, 'go')));
}
let looking; async function filmSheet(id, q, any) {
  stopPlay(); looking?.abort(); const me = looking = new AbortController(), box = el('div'), n = el('p', '', B.ROAD ? 'Looking' : 'No scene here fits those words. Try one plain word, like storm, desert or prayer.'); n.setAttribute('role', 'status');
  sheet(head(q), n, box, two(btn('Back', () => { me.abort(); rollSheet(id); }), B.ROAD ? btn(any ? 'Only public domain' : 'Show more films', () => filmSheet(id, q, !any)) : btn('Done', shut, 'go'))); let k = 0;
  const shot = (f, t, url) => { const m = new Image(); m.loading = 'lazy'; m.alt = `${f.title} at ${clock(t)}`; m.src = url; const b = el('button'); b.append(m); b.onclick = async () => { me.abort(); const bad = await busyWith('Getting that clip', B.EXACT ? 'Only the seconds you need come down.' : 'Later moments in a film take longer.', async (X, sig) => { const v = S.broll.items.find(v => v.id === id); await putRoll(X, v, await B.fetchFilm(X, f, t, longOf(v), bar, sig), { q, film: { id: f.id, title: f.title, year: f.year, license: f.license, t }, mine: 1 }); }); rollSheet(id, bad); }; return b; };
  const stockShot = v => { const m = new Image(); m.loading = 'lazy'; m.alt = v.title; m.src = K.picture(v); const b = el('button'), c = el('span', '', v.maker || K.SITES[v.site].name); b.append(m, c); b.onclick = async () => { me.abort(); const bad = await busyWith('Getting that clip', `From ${K.SITES[v.site].name}${v.maker ? ', by ' + v.maker : ''}.`, async (X, sig) => { const i = S.broll.items.find(v => v.id === id); delete i.none; await putRoll(X, i, await K.fetchClip(X, v, longOf(i), bar, sig), { q, film: K.film(v), mine: 1 }); }); rollSheet(id, bad); }; return b; };
  try {
    const best = B.picks(q, era(), S.broll.items.find(v => v.id === id)?.not); if (best.length) { const d = el('div', 'film'), row = el('div', 'shots'); d.append(el('h3', '', 'These fit best'), el('p', '', period() ? `Public domain, and they fit ${period()}.` : 'All public domain.'), row); best.forEach(x => row.append(shot(x, x.t, x.url))); box.append(d); k++; n.textContent = 'Tap the picture you want. It starts from there.'; }
    const told = []; for (const s of K.ready()) { let L = []; try { L = await K.search(s, q, me.signal); } catch (e) { if (e?.name === 'AbortError') throw e; told.push(e.message); } if (me !== looking) return; if (!L.length) continue; k++; n.textContent = 'Tap the picture you want. It starts from there.';
      const d = el('div', 'film'), row = el('div', 'shots tall'), a = el('a', '', `Videos from ${K.SITES[s].name}`); a.href = K.SITES[s].home; a.target = '_blank'; a.rel = 'noopener'; const h = el('h3'); h.append(a); d.append(h, el('p', '', era() && era() !== 'm' ? 'Most of these were filmed today, so look closely before you pick one.' : 'Free to use. The maker is under each picture.'), row); L.slice(0, 16).forEach(v => row.append(stockShot(v))); box.append(d); }
    for (const t of told) box.append(el('p', '', t)); if (!B.ROAD) return; const L = await B.search(q, { any, signal: me.signal }); if (me !== looking) return;
    if (L.length) n.textContent = 'Tap the picture you want. It starts from there.'; if (L.length && era() && era() !== 'm') box.append(el('p', '', `I can't check the time period of the films below, so look closely before you pick one.`));
    for (const x of L) { if (k >= 8 || me !== looking || $('sheet').hidden) break; const f = await B.film(x, me.signal).catch(e => { if (e?.name === 'AbortError') throw e; }); if (!f?.shots.length) continue; k++;
      const d = el('div', 'film'), row = el('div', 'shots'); d.append(el('h3', '', f.title + (f.year ? ', ' + f.year : '')), el('p', '', B.rights(f) + '.'), row); const step = Math.max(1, Math.ceil(f.shots.length / 14));
      f.shots.filter((_, i) => i % step === 0).forEach(s => row.append(shot(f, s.t, s.url))); box.append(d); }
    if (!k) n.textContent = any ? 'No film fits those words. Try one plain word, like storm, desert or city.' : 'No public domain film fits those words. Try one plain word, like storm, desert or city, or tap Show more films.';
  } catch (e) { if (e?.name !== 'AbortError') { console.warn(e); n.textContent = 'The Internet Archive did not answer. Check your connection and try again.'; } }
}
function addRoll(i0, i1) { const near = S.broll?.items.find(v => v.i0 <= i1 && v.i1 >= i0); if (near) return rollSheet(near.id); const id = fresh2(); edit(() => { S.broll ||= { whole: false, items: [] }; S.broll.items.push({ id, i0, i1, mine: 1, q: B.keywords(S.words.slice(i0, i1 + 1).map(w => w.w).join(' ')).slice(0, 3).join(' ') }); S.broll.items.sort((a, b) => a.i0 - b.i0); }); rollSheet(id); }
// his own free keys. They stay on this phone.
function keySheet(note) {
  const part = s => { const d = K.SITES[s], i = document.createElement('input'), lab = el('label', '', `${d.name} key`), m = el('p', '', note?.[s] || (K.keyOf(s) ? 'Your key is on this phone.' : '')); i.type = 'text'; i.id = 'key_' + s; lab.htmlFor = i.id; i.value = K.keyOf(s); i.autocapitalize = 'none'; i.autocomplete = 'off'; i.spellcheck = false; i.placeholder = 'Paste your key here';
    const save = async t => { i.value = t = t.trim(); K.setKey(s, t); if (!t) { m.textContent = 'No key, so I skip this site.'; return; } m.textContent = `Asking ${d.name}`; const bad = await K.check(s); if (i.isConnected) m.textContent = bad || 'It works. I look here too now.'; }; i.onchange = () => save(i.value);
    const how = el('ol'); d.steps.forEach(x => how.append(el('li', '', x))); const a = el('a', 'link', `Open ${d.name}`); a.href = d.get; a.target = '_blank'; a.rel = 'noopener';
    return [lab, i, m, two(btn('Paste', async () => { try { save(window.Phone ? Phone.copied() : await navigator.clipboard.readText()); } catch { i.focus(); m.textContent = 'Hold your finger in the box, then tap Paste.'; } }), btn('Check it', () => save(i.value))), how, a]; };
  sheet(head('Pexels and Pixabay'), el('p', '', 'Two sites with free clips. Each one asks you for your own key, which is free. The keys stay on this phone.'), ...part('pexels'), ...part('pixabay'), btn('Done', () => $('broll').click(), 'full go'));
}
const credits = () => [...new Map(S.broll.items.flatMap(v => [v, ...(v.more || [])]).filter(v => has(v) && v.film).map(v => [v.film.id, v.film])).values()].map(f => `${f.title}${f.year ? ', ' + f.year : ''}. ${rights(f)}. ${pageOf(f)}`);
// where he writes the time period
function when(again) {
  const lab = el('label', '', 'Time period for the pictures'), i = document.createElement('input'); i.type = 'text'; i.id = 'rollWhen'; lab.htmlFor = 'rollWhen'; i.value = period(); i.placeholder = 'Bible times';
  const set = async t => { t = t.trim(); if (t === period()) return; edit(() => { S.broll.period = t; }); const e = era(), off = S.broll.items.filter(v => has(v) && !v.mine && v.film && !B.sceneFits(v.film, e)); if (S.broll.items.some(v => !has(v)) || off.length) { const bad = await busyWith('Finding B roll that fits', t || 'Any time', async (X, sig) => { for (const { id } of off) { const v = S.broll.items.find(v => v.id === id); delete v.src; delete v.film; } await fillRolls(X, sig); }); if (bad) console.warn(bad); } $('broll').click(); };
  i.onchange = () => set(i.value); const b = (t, v) => btn(t, () => set(v)), e = era();
  return [lab, i, el('p', '', e === 'b' ? 'Old ships, robes, torches and old towns. Nothing modern.' : e === 'o' ? 'Nothing modern.' : e === 'm' ? 'Modern places and things.' : period() ? 'I don\u2019t know that time, so any clip can come up. Try Bible times, 1800s or modern.' : 'Any time. You can also write it in your script, on its own line: Time period: Bible times.'), two(b('Bible times', 'Bible times'), b('Any time', ''))];
}
$('broll').onclick = () => {
  stopPlay(); S.broll ||= { whole: !clip.video, items: [] }; const I = S.broll.items, open = I.filter(v => !has(v)), noted = new Set(B.cues(S.script).map(c => c.q)), asks = B.cues(S.script).length, again = f => { edit(f); $('broll').click(); }, whole = S.broll.whole, note = el('p');
  const sw = btn(clip.video ? 'Cover the whole video' : 'Clips stay until the next one', () => again(() => { S.broll = { ...S.broll, whole: !whole }; if (!whole) planRolls(); else if (clip.video) S.broll.items = S.broll.items.filter(has); }), 'switch'); sw.setAttribute('aria-pressed', whole); sw.append(el('b', '', whole ? 'On' : 'Off'));
  const sl = btn('Loop clips', async () => { remember({ loop: !setup.loop }); change(); if (S.broll.whole && !loopOn()) await busyWith('Finding B roll', 'One more clip where one is too short.', topUp); $('broll').click(); }, 'switch'); sl.id = 'loopClips'; sl.setAttribute('aria-pressed', loopOn()); sl.append(el('b', '', loopOn() ? 'On' : 'Off')); const slText = el('p', '', loopOn() ? 'A clip that is too short starts over until its words end.' : whole ? 'Each clip plays once, and then another one takes over.' : clip.video ? 'Each clip plays once, and then your face comes back.' : 'Each clip plays once.');
  const many = fromPhone(async F => { let g; const bad = await busyWith('Looking at your clips', '', async (X, sig) => { g = await placeOwn(X, F, sig, { mine: 1 }); }); $('broll').click(); const t = bad || (g && placedText(g)); if (t) $('sheet').insertBefore(el('p', '', t), $('sheet').children[1]).id = 'placed'; }, true);
  const box = el('div'); for (const v of I) { const mine = ownClip(v), b = el('button', 'gap takes' + (mine && v.tiny ? ' pic' : '')); if (mine && v.tiny) { const m = new Image(); m.alt = ''; m.src = v.tiny; b.append(m); } b.append((() => { const t = el('span', '', (has(v) ? '' : 'Open. ') + '“' + shortLine(saidIn(v)) + '”'); if (v.q || v.film) t.append(el('i', '', mine ? v.q : v.film?.title || v.q)); return t; })(), el('b', '', !has(v) ? 'Pick a clip' : v.sure === 0 ? 'Check this one' : 'Change')); b.onclick = () => rollSheet(v.id); box.append(b); }
  const C = credits(), copy = btn('Copy the list of clips', async () => { try { await navigator.clipboard.writeText(C.join('\n')); copy.textContent = 'Copied'; } catch { const t = el('textarea', '', C.join('\n')); t.rows = 6; copy.replaceWith(t); t.select(); } }, 'full');
  sheet(head('B roll'), el('p', '', I.length ? `${I.length - open.length} of ${I.length} spots have a clip.` : 'In your script, write what to show, like [B roll: storm at sea], right before the line it goes with. Or tap a line and add a clip there.'), btn('Add my own clips', () => many.click(), I.some(ownClip) ? 'full' : 'full go'), many, el('p', '', 'Pick them all at once, in any order. I look at each one and put it on the line it fits.'), box, el('p'), sw, sl, slText, ...when(again), note,
    ...(asks && !I.some(v => !v.mine || noted.has(v.q)) ? [btn(`Place the ${asks === 1 ? 'one' : asks} my script asks for`, () => again(planRolls), 'full'), el('p')] : []),
    ...(open.length ? [btn('Find clips for me', async () => { const bad = await busyWith('Finding B roll', '', fillRolls); $('broll').click(); const left = S.broll.items.filter(v => !has(v)).length; if (bad || left) $('sheet').insertBefore(el('p', '', bad || `${left} ${left === 1 ? 'spot has' : 'spots have'} no clip that fits the words${period() ? ' and the time period' : ''}, so your face stays there.`), $('sheet').children[2]); }, 'full'), el('p')] : []),
    
    ...(C.length ? [el('p'), el('p', '', 'The list says where each clip is from and who made it. For old films the rights are what the Internet Archive page states, so look at the page before a paid ad.'), copy, el('p')] : []), ...(K.OPEN ? [btn(K.ready().length ? 'Your Pexels and Pixabay keys' : 'Also look in Pexels and Pixabay', () => keySheet(), 'full'), el('p')] : []), ...(B.ROAD ? [] : [el('p', '', 'The phone app and the web page can also look through the whole Internet Archive. This window has its own scenes and your clips.')]), btn('Done', shut, 'go'));
};

// ---------- one more talking clip ----------
const clipFile = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = clip.video ? 'video/*' : 'video/*,audio/*'; i.hidden = true; i.id = 'clipFile'; i.onchange = () => { const f = i.files[0]; if (f) addClip(f); }; return i; };
const lineBefore = spot => { let i = spot - 1; while (i >= 0 && (S.words[i].cut || S.words[i].hum)) i--; if (i < 0) return ''; let a = i; while (a > 0 && i - a < 11 && !/[.?!]["'”’)]*$/.test(S.words[a - 1].w) && addAt(S.words[a - 1].a) === addAt(S.words[i].a)) a--; return S.words.slice(a, i + 1).filter(w => !w.cut && !w.hum).map(w => w.w).join(' '); };
const startOf = id => { const a = S.adds?.find(a => a.id === id), p = a && P.find(p => addAt(p.s) === a); return p ? p.o : 0; };
$('addBtn').onclick = () => {
  stopPlay(); const pick = clipFile(), box = el('div'), miss = S.match?.missing || [];
  for (const a of S.adds || []) { const b = el('button', 'gap takes', a.name); b.append(el('b', '', 'Move or take out')); b.onclick = () => clipSheet(a.id); box.append(b); }
  sheet(head('Add a clip'), el('p', '', S.script ? 'Film the line you missed and pick that clip. I listen to it, cut it like the rest, and put it where your script has it.' : 'Pick another clip of you talking. I listen to it and cut it like the rest, then you pick where it goes.'),
    btn(clip.video ? 'Pick a video' : 'Pick a recording', () => pick.click(), 'full go'), pick, el('p'), box, ...(miss.length ? [el('label', '', miss.length === 1 ? 'The line I have not heard yet' : 'Lines I have not heard yet'), ...miss.map(x => el('p', 'miss', x))] : []), btn('Done', shut, 'full'));
};
// More shots picked together: each one is heard, cut and put where the script has it, or after the last one.
async function joinShot(X, sig, f, n, of) {
  say(`Opening shot ${n} of ${of}`, 'I put them in the order of your script.'); bar(0); const c = await X.openClip(f); if (!c.audio || (clip.video && !c.video)) throw new Error('no talking in it'); const u = URL.createObjectURL(f); if (c.video) show1(u);
  const pcm = await X.hearSound(c, p => { sig.throwIfAborted(); bar(p); }), lines = S.script ? parseScript(S.script).lines : [], words = await X.listen(c, pcm, (k, p) => { sig.throwIfAborted(); say(`Listening to shot ${n} of ${of}`); bar(p); }, undefined, undefined, names(), lines); if (!words.some(w => !w.hum)) throw new Error('no words in it');
  const T = { words, vox: words.vox, look: { flip: null }, middle: 0 }, plan = J.planClip(S, T, lines, known); if (c.video) await look(X, sig, c, T); choose(T, lines); show1();
  const id = fresh2(), key = `roll ${file.size} ${id}`; await X.store('readwrite', s => s.put(f, key)).catch(() => {}); parts.set(id, { file: f, url: u, clip: c }); await settle(X, sig, { id, key, c, T, plan, name: (f.name || 'My clip').replace(/\.[^.]+$/, '') }, plan.runs || [{ from: 0, to: words.length, spot: S.words.length }], true);
}
// The clip is heard, cut and looked at on its own first. The edit changes only once all of that worked, so nothing can be lost.
async function addClip(f) {
  let got = null, put = null; const bad = await busyWith('Opening your clip', 'Your edit stays as it is until this one is ready.', async (X, sig) => {
    const c = await X.openClip(f); if (clip.video && !c.video) throw new Error('That file has no picture in it. Pick a video of you talking.'); if (!c.audio) throw new Error('I found no sound in that clip, so I can\u2019t place it. For a clip with no talking, use B roll.'); if (!clip.video) c.video = null;
    const u = URL.createObjectURL(f); if (c.video) show1(u); say('Reading the sound'); const pcm = await X.hearSound(c, p => { sig.throwIfAborted(); bar(p); });
    say('Getting ready to listen'); bar(0); const words = await X.listen(c, pcm, (k, p) => { sig.throwIfAborted(); say(k === 'download' ? 'Downloading the speech part. Only this once.' : 'Listening to your clip'); bar(p); }, undefined, undefined, names(), S.script ? parseScript(S.script).lines : []); if (!words.some(w => !w.hum)) throw new Error('I heard no words in that clip. For a clip with no talking, use B roll.');
    const T = { words, vox: words.vox, look: { flip: null }, middle: 0 }, lines = S.script ? parseScript(S.script).lines : [], plan = J.planClip(S, T, lines, known); if (c.video) { await look(X, sig, c, T); } choose(T, lines); show1(); sig.throwIfAborted();
    const id = fresh2(), key = `roll ${file.size} ${id}`; let kept = 1; say('Keeping it with your edit'); await X.store('readwrite', s => s.put(f, key)).catch(async () => { const all = await f.arrayBuffer(); await X.store('readwrite', s => s.put({ all, name: f.name, type: f.type }, key)); }).catch(e => { kept = 0; console.warn('no room to keep the clip', e?.message); });
    parts.set(id, { file: f, url: u, clip: c }); got = { id, key, kept, c, T, plan, name: (f.name || 'My clip').replace(/\.[^.]+$/, '') }; if (plan.runs) put = await settle(X, sig, got, plan.runs);
  });
  if (!got || (bad && !put)) { $('addBtn').click(); if (bad) $('sheet').insertBefore(el('p', '', bad), $('sheet').children[1]); return; }
  put ? added(got, bad) : spotSheet(got);
}
// Into the edit it goes, and the script's B roll notes for these lines come along
async function settle(X, sig, got, runs, first) {
  const { T, c, plan } = got, add = { id: got.id, key: got.key, name: got.name, at: J.nextAt(S, clip.dur), dur: c.dur, light: T.light || null, flip: T.look.flip, frame: T.frame || null, path: T.path || null }, before = new Set((S.broll?.items || []).map(v => v.id)), said = plan.lines ? parseScript(S.script).lines.filter((_, k) => plan.lines.includes(k)).map(l => l.join(' ')) : [];
  if (T.wobble) { shakes.set(got.id, T.wobble); X.store('readwrite', s => s.put(T.wobble, shakeKey(got.id))).catch(() => {}); } J.putIn(S, T, add, runs, said); if (T.vox && S.vox) { S.vox = [...S.vox.filter(v => v[1] < add.at || v[0] > add.at + add.dur), ...T.vox.map(([x, y, v]) => [x + add.at, y + add.at, v])]; lastLook(S, S.script ? parseScript(S.script).lines : []); } if (T.middle > S.middle) S.middle = T.middle; if (first) return add; const mineToo = v => addAt(S.words[v.i0].a) === add, free = v => !S.broll.items.some(o => o.i0 <= v.i1 && v.i0 <= o.i1);
  const ask = B.placeCues(S, B.cues(S.script)).filter(mineToo); if (ask.length || S.broll?.whole) { S.broll ||= { whole: false, items: [] }; for (const v of [...ask, ...(S.broll.whole ? B.placeAll(S, [...S.broll.items, ...ask]).filter(mineToo) : [])]) if (free(v)) S.broll.items.push({ ...v, id: fresh2() }); S.broll.items.sort((a, b) => a.i0 - b.i0); await fillRolls(X, sig, new Set(S.broll.items.filter(v => !before.has(v.id)).map(v => v.id))); }
  return add;
}
function added(got, note) {
  const at = startOf(got.id); go(at + .05); const r = got.plan?.runs?.length, i = S.words.findIndex(w => addAt(w.a)?.id === got.id), b = lineBefore(i);
  sheet(head('Your clip is in'), el('p', '', (got.plan?.runs && !got.moved ? `It has ${got.plan.lines.length === 1 ? 'the line' : `${got.plan.lines.length} lines`} your video was missing. ` : '') + (r > 1 && !got.moved ? 'I put each part where your script has it.' : b ? `It comes right after \u201c${b}\u201d` : 'It opens your video.')), ...(note ? [el('p', '', note)] : []), ...(got.kept ? [] : [el('p', '', 'Your phone has no room to keep this clip with the edit. Save your video before you close the app.')]),
    btn('Watch it', () => { shut(); go(Math.max(0, startOf(got.id) - 1.5)); $('play').click(); }, 'full'), el('p'), two(btn('Move it', () => spotSheet(got, got.id)), btn('Done', shut, 'go')));
}
// Only he can tell where it goes: every line he keeps is a place to tap
function spotSheet(got, id) {
  stopPlay(); const box = el('div'), T = got.T, own = id && S.adds.find(a => a.id === id), said = (T ? T.words : S.words.filter(w => addAt(w.a) === own)).filter(w => !w.cut && !w.hum).map(w => w.w).join(' '), why = got.plan?.why;
  const pick = async spot => { got.moved = 1; if (id) { edit(() => J.move(S, id, spot)); return added(got); } const bad = await busyWith('Putting it in', '', (X, sig) => settle(X, sig, got, [{ from: 0, to: T.words.length, spot }])); if (parts.has(got.id) && S.adds?.some(a => a.id === got.id)) added(got, bad); };
  const place = (text, spot) => { const b = el('button', 'gap takes', text); b.append(el('b', '', 'Put it here')); b.onclick = () => pick(spot); box.append(b); }; place('At the very start', 0);
  for (const l of lines(S.words)) { const ws = S.words.slice(l.i, l.i + l.n); if (ws.every(w => w.cut) || (own && addAt(ws[0].a) === own)) continue; place(`After \u201c${ws.filter(w => !w.cut).map(wordOf).join(' ')}\u201d`, l.i + l.n); }
  sheet(head('Where does it go?'), ...(!id && why === 'have' ? [el('p', '', 'Your video already has these lines. Pick a spot, then cut the ones you do not want.')] : !id && why === 'strange' ? [el('p', '', 'These words are not in your script, so tell me where they go.')] : []), el('p', '', `You say \u201c${said.length > 160 ? said.slice(0, 160) + '\u2026' : said}\u201d`), box, btn(id ? 'Leave it where it is' : 'Never mind, leave it out', () => { if (!id) forget(got); shut(); }));
}
const forget = got => { const x = parts.get(got.id); if (x) URL.revokeObjectURL(x.url); parts.delete(got.id); E().then(X => X.store('readwrite', s => s.delete(got.key))).catch(() => {}); };
function clipSheet(id) {
  stopPlay(); const a = S.adds.find(a => a.id === id); if (!a) return shut(); go(startOf(id) + .05); const got = { id, kept: 1 };
  sheet(head(a.name), el('p', '', '\u201c' + S.words.filter(w => addAt(w.a) === a && !w.cut && !w.hum).map(w => w.w).join(' ') + '\u201d'), btn('Watch it', () => { shut(); go(Math.max(0, startOf(id) - 1.5)); $('play').click(); }, 'full'), el('p'), two(btn('Move it', () => spotSheet(got, id)), btn('Take it out', () => { edit(() => J.takeOut(S, id)); shut(); })), btn('Done', shut, 'go'));
}

// ---------- sheets ----------
function sheet(...kids) { $('sheet').replaceChildren(...kids); $('sheet').hidden = $('shade').hidden = false; $('sheet').scrollTop = 0; }
const shut = () => { quiet(); $('sheet').querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); }); $('sheet').hidden = $('shade').hidden = true; $('sheet').replaceChildren(); };
$('shade').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
const btn = (t, f, c = '') => { const b = el('button', c, t); b.onclick = f; return b; }, two = (...b) => { const d = el('div', 'two'); d.append(...b); return d; }, head = t => { const h = el('h2', '', t); h.id = 'sheetTitle'; return h; };

// The script is in. Say what comes next, and let one tap do it.
function picker(name, accept, cls, capture, many) {
  const d = el('div', cls + ' picker'), t = el('span', '', name), i = document.createElement('input'); t.setAttribute('aria-hidden', 'true'); i.type = 'file'; i.accept = accept; i.setAttribute('aria-label', name); if (capture) i.setAttribute('capture', 'user');
  i.multiple = !!many; i.onchange = () => { const F = [...i.files]; i.value = ''; if (F[0]) { shut(); F[1] ? begin(F[0], { more: F.slice(1) }) : pickNew(F[0]); } }; d.append(t, i); return d;
}
// Filming: with the script on the screen, or with the phone's own camera. The shot list says what to film.
function filmNow() {
  stopPlay(); const own = picker("Use my phone's camera", 'video/*', 'plain', true);
  sheet(head('Film it now'), btn('Film with my script on screen', prompt1, 'full go'), el('p', '', 'Your words roll by the lens while you talk.'), own, el('p', '', IOS ? "It has the best picture. On iPhone that video isn't saved to Photos, so to keep the original, film it with the Camera app first, then pick it." : 'It has the best picture, but no words on the screen.'), btn('See my list of shots', shotSheet, 'full'), el('p', '', 'What to say and how to stand, one shot at a time.'), btn('Back', () => nextStep(parseScript(LS.get('script')).lines.length), 'full'));
}
async function prompt1() {
  shut(); let Y; try { Y = await import('./prompter.js'); } catch (e) { return trouble(e); }
  const f = await Y.film({ lines: parseScript(LS.get('script')).lines.map(l => l.join(' ')), set: { pace: 140, size: 32, back: false, ...setup.prompt }, remember: x => remember({ prompt: { ...x } }), awake, fix: async (raw, name) => (await E()).tidyFilm(raw, name), keep: async (f, n) => { rawName = f.name; try { if (window.Phone) { const o = $('put'); await toGallery(f, n); o.disabled = false; return n.textContent; } if (IOS && !inClaude) { await toPhotos(f, n); return n.textContent; } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); return 'Saved. Look in your Downloads folder.'; } finally { rawName = ''; } } });
  if (f) begin(f); else filmNow();
}
let shotsOf = '', shotsDid = [];
async function shotSheet() {
  const text = LS.get('script') || '', { shotList } = await import('./shots.js'), L = shotList(text); if (shotsOf !== text) { shotsOf = text; let j; try { j = JSON.parse(LS.get('shots')); } catch { } shotsDid = j?.n === text.length ? j.did : []; }
  const box = el('div'), left = el('p'), tell = () => { const n = L.length - L.filter((_, i) => shotsDid[i]).length; left.textContent = n ? `${L.length} shots, ${n === L.length ? 'none filmed yet' : `${n} to go`}. Tap one when you have it.` : 'You have them all.'; };
  L.forEach((s, i) => { const b = el('button', 'shot'), t = el('span'); t.append(el('div', '', s.say), el('i', '', s.how), ...(s.show.length ? [el('i', '', `B roll covers part of this: ${s.show.join(', ')}. I find that clip.`)] : [])); b.append(el('b', '', i + 1), t); b.setAttribute('aria-pressed', !!shotsDid[i]); b.onclick = () => { shotsDid[i] = !shotsDid[i]; LS.set('shots', JSON.stringify({ n: text.length, did: shotsDid })); b.setAttribute('aria-pressed', !!shotsDid[i]); tell(); }; box.append(b); }); tell();
  const pick = picker('Pick the shots I filmed', 'video/*', 'go', false, true); sheet(head('Your shots'), left, box, el('p'), pick, el('p', '', 'Pick them all at once. I put them in the order of your script.'), btn('Back', filmNow, 'full'));
}
// No filming: the lines of the script become the captions, over B roll. A voice can read them, if he turns that on.
let myClips = [], lastClips = [];
function makeSheet() {
  stopPlay(); const n = parseScript(LS.get('script')).lines.length, on = (id, name, note, key) => { const b = btn(name, () => { remember({ [key]: !setup[key] }); makeSheet(); }, 'switch'); b.id = id; b.setAttribute('aria-pressed', !!setup[key]); b.append(el('b', '', setup[key] ? 'On' : 'Off')); return [b, el('p', '', note)]; };
  const pick = fromPhone(F => { myClips = F; makeSheet(); }, true), names = ['Michael', 'George', 'Heart', 'Emma'], about = ['American man', 'British man', 'American woman', 'British woman'], kinds = el('div', 'fonts'), way = el('div', 'fonts'), tip = el('p', '', setup.read ? `Tap a voice to hear it.${window.Phone ? '' : ' The first time it downloads 95 MB, so use Wi Fi.'}` : 'Your words show on the screen and nobody talks.'); tip.id = 'voiceNote';
  for (const [id, name, note, v] of [['noVoice', 'Captions only', 'No voice', false], ['withVoice', 'With a voice', 'A free voice reads it', true]]) { const b = btn(name, () => { quiet(); remember({ read: v }); makeSheet(); }); b.id = id; b.setAttribute('aria-pressed', !!setup.read === v); b.append(el('i', '', note)); way.append(b); }
  if (setup.read) names.forEach((x, i) => { const b = btn(x, () => { remember({ who: i }); quiet(); demo = new Audio(`./lib/hear-${x.toLowerCase()}.mp3`); demo.playbackRate = (setup.speed || 100) / 100; demo.play().catch(() => { const w = $('voiceNote'); if (w) w.textContent = "I couldn't play that sample. The voice still works when I make your video."; }); makeSheet(); }); b.setAttribute('aria-pressed', (setup.who || 0) === i); b.append(el('i', '', about[i])); kinds.append(b); });
  sheet(head('Make it without filming'), el('p', '', 'Your words become the captions, over B roll that fits them.'), way, tip, ...(setup.read ? [kinds, ...slider('voiceSpeed', 'Voice speed', speedName, 70, 130, setup.speed || 100, v => { remember({ speed: v }); quiet(); }), ...slider('voiceSpace', 'Space between sentences', paceName, 0, 100, setup.voiceSpace ?? 45, v => { remember({ voiceSpace: v }); quiet(); }), hearMine(), el('p')] : []),
    btn(myClips.length ? `${myClips.length === 1 ? 'One clip' : myClips.length + ' clips'} of yours picked` : 'Use my own clips and photos', () => pick.click(), 'full'), pick, el('p', '', myClips.length ? 'They go in first, in the order you picked them. I find clips for the rest.' : "Skip this and I'll find all the clips."),
    ...on('makeMusic', 'Music', 'I pick a song that fits your words.', 'music'),
    two(btn('Back', () => { quiet(); S && $('home').hidden ? shut() : nextStep(n); }), btn(setup.read ? 'Make it with voice' : 'Make it, no voice', () => { quiet(); shut(); makeVideo(myClips); myClips = []; }, 'go')));
}
// His own first lines, in the voice, speed and space he picked, before the whole video is made
let firstLines = null, trying = null;
function hearMine() {
  const b = btn('Hear my first lines', async () => {
    if (trying) return; if (demo?.id === 'mine') return quiet(); quiet(); const L = parseScript(LS.get('script')).lines, few = []; for (const l of L) { few.push(l.join(' ')); if (few.length > 1 && few.join(' ').length > 70 || few.length > 3) break; }
    const who = setup.who || 0, speed = (setup.speed || 100) / 100, key = JSON.stringify([few, who, speed]), note = t => { const w = $('voiceNote'); if (w) w.textContent = t; }; trying = new AbortController(); const sig = trying.signal; b.textContent = 'Reading your first lines'; b.disabled = true;
    try {
      const V = await import('./speak.js'); if (firstLines?.key !== key) { const X = await E(), r = await V.speak(few, { who, speed, one: true, signal: sig, store: X.store, tick: (k, p) => note(k === 'download' ? `Getting the voice. Only this once. ${Math.round(p * 100)}%` : 'Reading your first lines. This can take a moment.') }); firstLines = { key, parts: r.parts }; }
      if (!b.isConnected || sig.aborted) return; const s = { space: setup.voiceSpace ?? 45 }; demo = new Audio(URL.createObjectURL(new Blob([V.wav(V.lay(firstLines.parts, stop => quietAfter(s, { w: stop })).sound)], { type: 'audio/wav' }))); demo.id = 'mine'; demo.onended = () => { if (demo?.id === 'mine') demo = null; if (b.isConnected) b.textContent = 'Hear my first lines'; }; await demo.play(); note('Move a slider and tap again to compare.'); b.textContent = 'Stop';
    } catch (e) { if (e?.name !== 'AbortError') { console.warn('no first lines', e?.message); note("I couldn't read your first lines just now. You can still make the video."); } } finally { trying = null; b.disabled = false; if (b.textContent.startsWith('Reading')) b.textContent = 'Hear my first lines'; }
  }, 'full'); b.id = 'hearMine'; return b;
}
// He made it with captions only and wants it read out loud after all
const addVoice = () => { myClips = lastClips; remember({ read: true }); makeSheet(); };
// The voice stopped. Say so, and never leave him with nothing.
function voiceOff(why, clips) {
  show('home'); sheet(head('The voice stopped'), el('p', '', why), el('p', '', 'I can try it again, or make the video with captions only.'), btn('Try the voice again', () => { shut(); remember({ read: true }); makeVideo(clips); }, 'go'), el('p'), btn('Captions only', () => { shut(); remember({ read: false }); makeVideo(clips); }, 'full'), el('p'), btn('Close', shut, 'full'));
}
async function makeVideo(clips) {
  lastClips = clips;
  trying?.abort(); const L = parseScript(LS.get('script')).lines, title = (LS.get('title') || parseScript(LS.get('script')).title || 'My script').replace(/[^\w ']/g, ''); let made, sound;
  stopper = new AbortController(); const sig = stopper.signal; busy = true; awake(true); bar(0); show1(); say(setup.read ? 'Reading your script' : 'Timing your captions', "Keep this screen open until it's done."); show('work'); autoBtn(true);
  try {
    const Y = await import('./made.js'), X = await E();
    if (setup.read) try {
      const V = await import('./speak.js'), one = !!LS.get('voiceTry'); LS.set('voiceTry', 1); // still there next time: the phone closed the page while the voice was working, so then it reads with less at once
      const r = await V.speak(L.map(l => l.join(' ')), { who: setup.who || 0, speed: (setup.speed || 100) / 100, one, signal: sig, store: X.store, tick: (k, p) => { say(k === 'download' ? 'Getting the voice. Only this once.' : k === 'start' ? 'Waking up the voice' : 'Reading your script', k === 'read' ? "Keep this screen open until it's done." : 'This can take a minute. Keep this screen open.'); bar(p); } }); LS.del('voiceTry'); sound = V.wav(r.sound); made = { guess: Y.along(L, r.at), clips };
    } catch (e) { LS.del('voiceTry'); if (e?.name === 'AbortError') throw e; console.error(e); autoBtn(false); busy = false; awake(false); return voiceOff(/fetch|network/i.test(e?.message) ? 'The connection dropped while the voice was coming in.' : e?.message || 'It did not work on this phone.', clips); }
    else { const w = Y.pace(L); sound = Y.silence(w.dur); made = { words: w.words, clips }; }
    const f = new File([sound], `${title}.wav`, { type: 'audio/wav' }); await X.store('readwrite', s => s.put(new Blob([sound], { type: 'audio/wav' }), 'made')).catch(() => {}); sig.throwIfAborted(); await begin(f, made);
  } catch (e) { autoBtn(false); busy = false; awake(false); trouble(e); }
}
function nextStep(n) {
  const all = el('div', 'next'); all.append(picker('Pick a video', 'video/*', 'go'), btn('Film it now', filmNow, 'plain'), picker('Use a voice recording', 'audio/*', 'plain'), btn('Make it without filming', makeSheet, 'plain'));
  sheet(head('Your script is in. What now?'), el('p', '', 'Pick your video and I\'ll cut the mistakes by matching it to your script.'), all, two(btn('Change my script', () => scriptSheet(false)), btn('Close', shut)));
}
function scriptSheet(inEdit) {
  if (inEdit) stopPlay(); const t = document.createElement('textarea'); t.id = 'scriptText'; t.rows = 9; t.value = (inEdit && S.script) || LS.get('script') || ''; t.placeholder = 'Paste your script here'; t.setAttribute('aria-label', 'Your script');
  const lab = el('label', '', 'Opening title'), ti = document.createElement('input'); ti.type = 'text'; ti.id = 'scriptTitle'; lab.htmlFor = 'scriptTitle'; let typed = (inEdit ? S.title : LS.get('title')) || ''; ti.value = typed; ti.oninput = () => { typed = ti.value; }; const tn = el('p');
  const m = el('p'), tell = () => { const q = parseScript(t.value), n = q.lines.length; if (q.title && q.title !== tell.last) { ti.value = typed = tell.last = q.title; } tn.textContent = q.title ? 'This opens your video.' : n && !ti.value.trim() ? 'I found no title in your script. Type one above, or leave it empty for none.' : 'Leave it empty for no title.'; m.textContent = n ? `${n} spoken lines found. Titles, scene names and hashtags are skipped.${periodOf(t.value) ? ` B roll will fit ${periodOf(t.value)}.` : ''}` : 'Your titles, scene names and hashtags are skipped by themselves.'; }; t.oninput = tell; tell();
  const paste = btn('Paste', async () => { try { t.value = window.Phone ? Phone.copied() : await navigator.clipboard.readText(); tell(); } catch { t.focus(); m.textContent = 'Hold your finger in the box, then tap Paste.'; } }), clear = btn('Clear', () => { t.value = ''; ti.value = typed = ''; tell(); });
  const last = !inEdit && LS.get('script0'), again0 = btn('Use my last script', () => { t.value = last; ti.value = typed = LS.get('title0') || ''; tell(); again0.remove(); }, 'full');
  sheet(head('Your script'), t, m, two(paste, clear), ...(last && !t.value ? [again0] : []), lab, ti, tn, btn(inEdit ? 'Match my video to it' : 'Save my script', () => {
    LS.set('script', t.value); inEdit ? LS.set('usedBy', String(file.size)) : LS.del('usedBy'); learn(t.value); const ttl = ti.value.trim(); LS.set('title', ttl); const p = parseScript(t.value); shut(); scriptLabel(); if (!inEdit) { if (p.lines.length) nextStep(p.lines.length); return; }
    if (p.lines.length && !S.deaf) edit(() => { S.script = t.value; S.title = ttl; spell(S.words, names(), known); applyScript(S, p.lines, known); choose(S); if (S.broll && periodOf(t.value)) delete S.broll.period; if (B.cues(t.value).length) planRolls(); }); else if (S.match) edit(() => { S.title = ttl; delete S.match; delete S.script; for (const w of S.words) { delete w.cut; delete w.auto; delete w.off; } findRepeats(S); choose(S); });
  }, 'go'));
}
$('script').onclick = () => scriptSheet(true);
$('moreTools').onclick = () => { stopPlay(); const go1 = (t, id) => btn(t, () => { shut(); $(id).click(); }, 'full tool'); sheet(head('More'), ...(pacing() ? [btn('Pacing', paceSheet, 'full tool')] : []), go1('My script', 'script'), go1('Add a clip', 'addBtn'), go1('Music', 'music'), go1('Verses', 'verses'), ...(S.silent || P.length < 2 ? [] : [btn('Check my cuts', () => jointSheet(), 'full tool')]), btn('Cut a pause', cutSheet, 'full tool'), go1('Trim the ends', 'ends'), ...(S.made ? [] : [btn('Start from zero', zeroSheet, 'full tool')]), btn('Done', shut, 'go')); };
async function zeroSheet() { const f = file, b = await shelved(f); sheet(head('Start this video from zero?'), el('p', '', 'I cut and caption it again like a new video, with no B roll and no changes from before. This edit is kept.'), ...zeroBtns(f, S), ...(b ? [btn('Bring back my earlier edit', () => { shut(); stopPlay(); swapEdit(f); }, 'full'), el('p')] : []), btn('Close', shut, 'full')); }
// ---------- pacing: how much quiet stays between his lines ----------
// ---------- cutting a pause by hand ----------
// Takes x to y of the finished video out. Words in it go, a word that reaches into it ends or starts there, and what is left between them is a pause he cut.
function snip(x, y) {
  const hit = P.filter(p => p.o < y - .005 && p.o + p.n / FPS > x + .005); S.snip ||= {};
  for (const p of hit) {
    const a = p.s + Math.max(0, x - p.o), b = p.s + Math.min(p.n / FPS, y - p.o);
    for (let i = p.i0; i < p.i1; i++) {
      const w = S.words[i]; if (w.cut || w.b <= a + .01 || w.a >= b - .01) continue; const l = a - w.a, r = w.b - b;
      if (l < .05 && r < .05) { w.cut = 1; delete w.auto; } else if (l >= r) { w.b = +a.toFixed(3); delete w.o; } else { w.a = +b.toFixed(3); delete w.i; }
    }
    for (let i = p.i0; i <= Math.min(p.i1, S.words.length - 1); i++) { const w = S.words[i]; if (w.a >= b - .06 && !w.cut) { S.snip[i] = 1; delete S.keep[i]; break; } }
    for (const i of [p.i0, p.i1]) if (S.keep[i]) delete S.keep[i];
  }
}
async function cutSheet() {
  stopPlay(); if (!P.length) return; const here = at, total = length(P), T0 = Math.max(0, here - 4), T1 = Math.min(total, here + 4), line = new Float64Array(Math.max(1, Math.round((T1 - T0) * 50))).fill(-100);
  const c = document.createElement('canvas'), note = el('p', '', 'Listening to this spot'); c.id = 'wave'; c.width = 720; c.height = 192; let x = here, y = here;
  const close = btn('Close', shut), cut = btn('Cut it out', () => { shut(); edit(() => snip(x, y)); go(Math.max(0, x - 1.5)); $('play').click(); clearTimeout(paceStop); paceStop = setTimeout(stopPlay, 4500); }, 'go'); cut.disabled = true; const spot = el('div'); sheet(head('Cut a pause'), c, note, spot, two(close, cut));
  try {
    const X = await E(); for (const p of P) { const a = Math.max(T0, p.o), b = Math.min(T1, p.o + p.n / FPS); if (b <= a) continue; const s = srcOf(p.s), cl = addAt(p.s) ? parts.get(addAt(p.s).id)?.clip : clip; if (!cl) continue; (await X.loudLine(cl, p.s + a - p.o - s.at, p.s + b - p.o - s.at)).forEach((v, i) => { const q = Math.round((a - T0) * 50) + i; if (q < line.length) line[q] = v; }); }
  } catch (e) { console.warn('no sound line', e?.message); }
  if (!c.isConnected) return; const sorted = [...line].sort((a, b) => a - b), lo = sorted[sorted.length * .08 | 0], hi = sorted[sorted.length * .95 | 0], th = lo + Math.max(5, .35 * (hi - lo)); // the longest quiet spot close to where he stopped
  let best = null; for (let i = 0; i < line.length;) { if (line[i] > th) { i++; continue; } let j = i, soft = 0, e = i; while (j < line.length && soft < 4) { if (line[j] > th) soft++; else { soft = 0; e = j; } j++; } const a = T0 + i / 50, b = T0 + (e + 1) / 50, far = here < a ? a - here : here > b ? here - b : 0, v = b - a - far * .6; if (b - a >= .25 && (!best || v > best.v)) best = { a, b, v }; i = e + 1; }
  x = best ? best.a + Math.min(.08, (best.b - best.a) / 6) : Math.max(T0, here - .4); y = best ? best.b - Math.min(.06, (best.b - best.a) / 6) : Math.min(T1, here + .4);
  const draw = () => { const g = c.getContext('2d'), n = line.length, w = c.width / n; g.clearRect(0, 0, c.width, c.height); const X0 = (x - T0) / (T1 - T0) * c.width, X1 = (y - T0) / (T1 - T0) * c.width; g.fillStyle = '#f7ef1f'; g.globalAlpha = .28; g.fillRect(X0, 0, X1 - X0, c.height); g.globalAlpha = 1; for (let i = 0; i < n; i++) { const h = Math.max(4, Math.min(1, (line[i] - lo) / Math.max(12, hi - lo)) * (c.height - 24)), q = T0 + (i + .5) / 50; g.fillStyle = q >= x && q <= y ? '#f7ef1f' : '#fff'; g.fillRect(i * w, (c.height - h) / 2, Math.max(1, w - 1), h); } const sec = y - x; note.textContent = `The yellow part goes: ${sec < .95 ? 'less than a second' : sec < 1.5 ? 'about 1 second' : `about ${Math.round(sec)} seconds`}. Undo brings it back.`; cut.disabled = sec < .08; };
  const grip = (id, name, get, set) => { const lab = el('label', '', name), r = document.createElement('input'); r.type = 'range'; r.min = 0; r.max = 1000; r.id = lab.htmlFor = id; r.value = (get() - T0) / (T1 - T0) * 1000; r.oninput = () => { set(T0 + r.value / 1000 * (T1 - T0)); draw(); }; return [lab, r]; };
  spot.append(...grip('cutFrom', 'Start of the cut', () => x, v => { x = Math.min(v, y - .02); }), ...grip('cutTo', 'End of the cut', () => y, v => { y = Math.max(v, x + .02); })); draw();
}
$('cutBtn').onclick = cutSheet;
// ---------- hearing every cut, and giving a word its end back ----------
// A cut is between the last word before it and the first word after it. Tight: there is voice right where it was cut.
const runAt = t => (S.vox || []).find(v => v[0] < t && v[1] > t), same2 = (p, q) => addAt(p.s) === addAt(q.s);
function joints() {
  return P.slice(1).map((q, j) => { const p = P[j], l = p.i1 - 1, z = q.i0, near = same2(p, q) && Math.abs(q.s - p.e) < .06, v = runAt(p.e), u = runAt(q.s); return { l, z, o: q.o, tight: !near && (!!(v && v[0] < p.e - .05 && v[1] > p.e + .05) || !!(u && u[0] < q.s - .05 && u[1] > q.s + .05)) }; }).filter(c => S.words[c.l] && S.words[c.z] && !S.words[c.l].mute);
}
// words of the script that are in none of the cuts, where he said the words on both sides of them
function notIn() {
  const X = S.script && S.match ? parseScript(S.script).lines : []; if (!X.length) return []; const K = S.words.filter(w => !w.cut && !w.hum && w.w), r = matchScript(K, X), F = X.flat(), out = [];
  for (let i = 1; i < K.length; i++) { const g = r.pos[i] - r.pos[i - 1] - 1; if (r.fit[i] && r.fit[i - 1] && g > 0 && g < 4) out.push(F.slice(r.pos[i - 1] + 1, r.pos[i]).join(' ').replace(/[^A-Za-z0-9'’ ]+/g, '')); } return out;
}
function jointSheet(at0 = 0, order = null) {
  stopPlay(); const all = joints(); if (!all.length) return; const base = undo.length, key = c => c.l + ' ' + c.z, seq = order || [...all.filter(c => c.tight), ...all.filter(c => !c.tight)].map(key); let n = at0;
  const draw = quiet => {
    const now = joints(), c = now.find(c => key(c) === seq[n]) || now.find(c => c.z === +seq[n].split(' ')[1]); if (!c) { if (n < seq.length - 1) { n++; return draw(quiet); } return shut(); }
    const before = [], after = []; for (let i = c.l; i >= 0 && before.length < 6; i--) if (!S.words[i].cut && !S.words[i].hum) before.unshift(wordOf(S.words[i])); for (let i = c.z; i < S.words.length && after.length < 6; i++) if (!S.words[i].cut && !S.words[i].hum) after.push(wordOf(S.words[i]));
    const bare = w => wordOf(w).replace(/[^A-Za-z0-9'’ ]+/g, '') || 'this', A = bare(S.words[c.l]), Z = bare(S.words[c.z]), hear = () => { clearTimeout(paceStop); const q = joints().find(x => x.l === c.l && x.z === c.z) || c; go(Math.max(0, q.o - 1.7)); $('play').click(); paceStop = setTimeout(stopPlay, 3600); };
    const move = (end, more) => { stopPlay(); edit(() => { const q = P.findIndex(p => p.i0 === c.z), p = P[q - 1], r = P[q]; if (!r || !p) return; const w = S.words[end ? c.l : c.z]; let d = -.08;
      if (more) { d = .12; const t = end ? p.e : r.s, v = (S.vox || []).find(v => end ? v[0] < t + .04 && v[1] > t + .03 : v[1] > t - .04 && v[0] < t - .03); if (v) { const far = end ? v[1] + .06 - t : t - v[0] + .05; if (far > 0) d = Math.min(far, .5); } }
      const f = end ? 'x' : 'y', x = +((w[f] || 0) + d).toFixed(3); if (x) w[f] = x; else delete w[f]; }); draw(); };
    const line = (t, L, front) => { const d = el('p', 'joint'); d.append(front ? '\u2026' : ''); L.forEach((w, i) => { const hot = front ? i === L.length - 1 : !i; d.append(hot ? el('b', '', w) : w, i < L.length - 1 ? ' ' : ''); }); d.append(front ? '' : '\u2026'); return d; };
    const undoB = btn('Undo', () => { stopPlay(); if (undo.length > base) $('undo').click(); draw(); }); undoB.disabled = undo.length <= base;
    sheet(head(`Cut ${n + 1} of ${seq.length}`), el('p', '', c.tight ? 'Listen to this one first. It may cut a word short.' : 'Listen to the two words in yellow.'), line('', before, true), line('', after, false), btn('Play this cut', hear, 'full go'),
      el('p', 'ask', 'Is a word cut short?'), two(btn(`More of \u201c${A}\u201d`, () => move(true, true)), btn(`Less of \u201c${A}\u201d`, () => move(true, false))), el('p'), two(btn(`More of \u201c${Z}\u201d`, () => move(false, true)), btn(`Less of \u201c${Z}\u201d`, () => move(false, false))), el('p'),
      two(undoB, btn('Fix the caption', () => { stopPlay(); const l = lines(S.words).find(x => c.l >= x.i && c.l < x.i + x.n); if (l) lineSheet(l, c.l - l.i); })), el('p'),
      two(Object.assign(btn('Back', () => { n--; draw(); }), { disabled: !n }), n < seq.length - 1 ? btn('Next cut', () => { n++; draw(); }, 'go') : btn('Done', shut, 'go')), el('p'), ...(n < seq.length - 1 ? [btn('Done', () => { clearTimeout(paceStop); stopPlay(); shut(); }, 'full')] : []));
    if (!quiet) hear();
  };
  draw(true);
}
const pacing = () => !S.silent && S.words.length > 1, paceName = v => v < 10 ? 'Tight' : v < 25 ? 'Quick' : v < 55 ? 'Natural' : v < 80 ? 'Roomy' : 'Slow', speedName = v => v < 80 ? 'Slow' : v < 95 ? 'A little slower' : v <= 105 ? 'Normal' : v <= 120 ? 'A little faster' : 'Fast';
function slider(id, name, say, lo, hi, v, set) { // the words on the label follow his finger
  const lab = el('label', '', `${name}: ${say(v)}`), r = document.createElement('input'); r.type = 'range'; r.min = lo; r.max = hi; r.step = 1; r.id = lab.htmlFor = id; r.value = v; r.oninput = () => { lab.textContent = `${name}: ${say(+r.value)}`; r.setAttribute('aria-valuetext', say(+r.value)); }; r.onchange = () => { r.oninput(); set(+r.value); }; r.setAttribute('aria-valuetext', say(v)); return [lab, r];
}
let paceStop = 0;
function paceSheet() {
  stopPlay(); const voice = S.made, long = el('p', '', ''), tell = () => { long.textContent = `Your video is ${$('len').textContent.replace(/^Now /, '')} long now.`; };
  const hear = btn('Hear it', () => { clearTimeout(paceStop); if (playing) { stopPlay(); return; } const next = P.findIndex((p, i) => i && p.o > at + .5), i = next > 0 ? next : P.length > 1 ? 1 : 0; go(Math.max(0, (P[i]?.o || 0) - 2.5)); $('play').click(); paceStop = setTimeout(stopPlay, 9000); }, 'full');
  const move = slider('space', voice ? 'Space between sentences' : 'Space between your lines', paceName, 0, 100, S.space ?? 0, v => { stopPlay(); const here = P[k]?.i0; edit(() => { S.space = v; }); remember(voice ? { voiceSpace: v } : { space: v }); const p = P.find(p => here >= p.i0 && here < p.i1); if (p) go(p.o); tell(); });
  tell(); sheet(head('Pacing'), ...move, el('p', '', voice ? 'Slide right for more room after each sentence and comma.' : 'Slide right when your words sound too close together. It gives back the quiet you left when you were talking. New videos start with this too.'), hear, long,
    ...(voice ? [btn('Change the voice or its speed', addVoice, 'full'), el('p', '', 'That reads your script again, so changes you made in this edit start over.')] : []), btn('Done', () => { clearTimeout(paceStop); stopPlay(); shut(); }, 'go'));
}
function takeSheet(k) {
  stopPlay(); const t = S.takes[k], v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.id = 'takeVid'; let end = 0; const seek = t => { const s = srcOf(t); if (v.dataset.u !== s.url) v.dataset.u = v.src = s.url; v.currentTime = Math.max(0, t - s.at); };
  seek(S.words[t.opts[t.pick][0]].a); v.ontimeupdate = () => { if (end && v.currentTime >= end) { v.pause(); end = 0; } };
  const box = el('div', 'takelist');
  t.opts.forEach((o, j) => {
    const d = el('div', 'take' + (j === t.pick ? ' on' : '')), text = o.map(i => S.words[i].w).join(' ');
    d.append(el('h3', '', `Take ${j + 1}${j === t.pick ? ', in your video' : ''}`), ...(t.eyes?.[j] != null ? [el('p', 'eye', t.eyes[j] > .6 ? 'Looking at the camera' : t.eyes[j] > .3 ? 'Looks away for a moment' : 'Looking away')] : []), ...(t.rough?.[j] ? [el('p', 'eye', [t.rough[j].slip && 'a stumble', t.rough[j].wait && 'a long pause', t.rough[j].fade && 'fades at the end'].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) || 'Smooth')] : []), el('p', '', text.length > 150 ? text.slice(0, 150) + '…' : text));
    d.append(two(btn('Watch', () => { const a = S.words[o[0]], z = S.words[o[o.length - 1]]; end = z.b + .15 - srcOf(z.a).at; seek(Math.max(srcOf(a.a).at, a.a - .1)); v.play().catch(() => {}); }), j === t.pick ? btn('Using this', shut, 'plain') : btn('Use this one', () => { edit(() => use(S, k, j)); takeSheet(k); }, 'go'))); box.append(d);
  });
  sheet(head('Pick a take'), v, box, btn('Done', shut, 'full'));
}
function lineSheet(l, sel = -1) {
  stopPlay(); const box = el('div', 'words'), ws = S.words.slice(l.i, l.i + l.n);
  ws.forEach((w, j) => { const b = btn(w.mute ? `(${wordOf(w)})` : wordOf(w), () => lineSheet(l, sel === j ? -1 : j), (w.cut ? 'cut ' : w.mute ? 'mute ' : '') + (sel === j ? 'sel' : '')); b.setAttribute('aria-pressed', sel === j); box.append(b); });
  const again = f => { edit(f); lineSheet(l, sel); };
  const hear = () => { const f = ws.find(w => !w.cut), p = f && P.find(p => f.a < p.e && f.a >= p.s - .01); if (p) { go(p.o + Math.max(0, f.a - p.s)); $('play').click(); setTimeout(stopPlay, (ws[ws.length - 1].b - f.a) * 1000 + 250); } };
  if (sel >= 0) {
    const w = ws[sel], i = document.createElement('input'); i.type = 'text'; i.id = 'word'; i.value = w.w; i.autocapitalize = 'none'; i.setAttribute('aria-label', 'Caption word');
    // Changing or hiding the written word never touches the sound. Only the cut button does.
    const hide = () => { edit(() => { w.mute = 1; }); lineSheet(l, sel); }, ok = () => { const t = i.value.trim(); if (!t) { if (!w.mute) return hide(); } else if (t !== w.w || w.mute) edit(() => { w.w = t; delete w.mute; }); lineSheet(l); }; i.onkeydown = e => { if (e.key === 'Enter') ok(); };
    sheet(head('Fix this word'), box, i, btn('Save the caption', ok, 'full go'), el('p'), btn(w.mute ? 'Show it in the captions again' : 'Take it out of the captions only', () => w.mute ? (edit(() => { delete w.mute; }), lineSheet(l, sel)) : hide(), 'full'), el('p', '', w.mute ? 'You still hear this word. It is just not written on the screen.' : 'Your voice stays the same.'), btn(w.cut ? 'Bring my voice back here' : 'Cut my voice here', () => { edit(() => { w.cut ? delete w.cut : w.cut = 1; }); lineSheet(l); }, 'full'), el('p', '', w.cut ? 'This part is cut out of your video.' : 'This takes the word out of your video, sound and picture.'), btn('Back to the line', () => lineSheet(l), 'full'));
    return;
  }
  const a = ws[0], z = ws[ws.length - 1], M = J.mates(S), own = addAt(a.a), p0 = M.prev[l.i], n0 = M.next[l.i + l.n - 1], lo = p0 >= 0 ? S.words[p0].b : own?.at || 0, hi = n0 >= 0 ? S.words[n0].a : own ? own.at + own.dur : clip.dur, st = .1;
  sheet(head('Tap a word to fix it'), box, ...(ws.some(w => w.mute) ? [el('p', '', 'Words in brackets are heard but not written on the screen.')] : []),
    two(btn('Start sooner', () => again(() => { a.a = Math.max(lo, a.a - st); })), btn('Start later', () => again(() => { a.a = Math.min(a.b - .06, a.a + st); }))),
    two(btn('End sooner', () => again(() => { z.b = Math.max(z.a + .06, z.b - st); })), btn('End later', () => again(() => { z.b = Math.min(hi, z.b + st); }))),
    btn('B roll on this line', () => addRoll(l.i, l.i + l.n - 1), 'full'), el('p'), two(btn('Hear it', hear), btn('Done', shut, 'go')));
}
$('caps').onclick = () => {
  stopPlay(); const box = $('sheet'), again = f => { const y = box.scrollTop; edit(f); $('caps').click(); box.scrollTop = y; };
  const set = x => again(() => { S.type = { ...S.type, ...x }; remember(x); loadType(S.type).then(change); }), is = L => Object.entries(typeOf(L)).every(([k, v]) => S.type[k] === v);
  const pick = which => { const g = el('div', 'fonts'); for (const n of Object.keys(FONTS)) { const b = btn(n, () => set({ [which]: n })); b.style.font = face(n, 20); b.setAttribute('aria-pressed', S.type[which] === n); g.append(b); } return g; };
  const look = (n, L) => { const b = btn(n, () => again(() => { S.type = typeOf(L); S.look.style = L.style; remember(L); loadType(S.type).then(change); })); b.setAttribute('aria-pressed', is(L)); return b; };
  const caps = btn('All capitals', () => set({ upper: !S.type.upper }), 'switch'); caps.setAttribute('aria-pressed', S.type.upper); caps.append(el('b', '', S.type.upper ? 'On' : 'Off'));
  const lab = el('label', '', 'Names to spell right'), i = document.createElement('input'); i.type = 'text'; i.id = 'names'; lab.htmlFor = 'names'; i.value = setup.names; i.placeholder = 'Your brand, people, places'; i.autocapitalize = 'words'; i.onchange = () => { remember({ names: i.value }); edit(() => spell(S.words, names(), known)); };
  sheet(head('Captions and fonts'), btn(S.captions ? 'Turn captions off' : 'Turn captions on', () => again(() => { S.captions = !S.captions; }), 'full'), el('p'),
    el('label', '', 'Start from a look'), two(look('Standard', LOOKS.standard), look('Bold', LOOKS.bold)),
    el('label', '', 'Caption font'), pick('cap'), el('label', '', 'Title font'), pick('ttl'), caps,
    two(btn('Move higher', () => again(() => { S.middle = Math.max(.12, S.middle - .03); })), btn('Move lower', () => again(() => { S.middle = Math.min(.84, S.middle + .03); }))),
    lab, i, el('p', '', 'Put a comma between names. Your fonts and names stay on this phone for next time.'), btn('Done', shut, 'go'));
};
const turn = () => { const a = addAt(P[k]?.s || 0); if (a) { a.flip = !flipAt(a); return; } S.look.flip = !S.look.flip; LS.set('flip', S.look.flip ? '1' : '0'); }; // turns the clip that is showing $('flipBtn').onclick = () => edit(turn);
let musicKind = null; // the genre he is looking at
$('music').onclick = async () => {
  stopPlay(); S.music ||= { on: false, vol: 6 }; const box = $('sheet'), again = f => { const y = box.scrollTop; edit(f); $('music').click(); box.scrollTop = y; }, m = S.music, now = songNow(), best = pickSong(S.words.filter(w => !w.cut).map(wordOf).join(' '), S.title);
  ownSong ||= await (await E()).store('readonly', s => s.get('song')).catch(() => null) || null;
  const sw = btn('Background music', () => quiet() || again(() => { S.music = { ...m, on: !m.on }; remember({ music: !m.on }); }), 'switch'); sw.setAttribute('aria-pressed', !!m.on); sw.append(el('b', '', m.on ? 'On' : 'Off'));
  if (!m.on) return sheet(head('Music'), sw, el('p', '', 'Turn it on and I pick a song that fits what you say, at the same length as your video.'), btn('Done', shut, 'go'));
  const list = el('div', 'songs'), row = (id, name, about) => { const b = btn(name, () => { const same = demo?.id === id; quiet(); if (now !== id || !S.music.id) again(() => { S.music = { ...S.music, id }; }); if (!same) { demo = new Audio(id === 'own' ? URL.createObjectURL(ownSong) : `./music/${id}.mp3`); demo.id = id; demo.volume = .6; demo.play().catch(() => {}); } }, 'song'); b.setAttribute('aria-pressed', now === id); b.append(el('span', '', about)); return b; };
  if (demo && demo.id !== now) quiet();
  const inKind = SONGS.find(s => s.id === now)?.kind || 'cinematic', shown = musicKind || inKind, kinds = el('div', 'kinds');
  for (const k of KINDS) { const b = btn(k.name, () => { musicKind = k.id; quiet(); const y = box.scrollTop; $('music').click(); setTimeout(() => { box.scrollTop = y; }); }); b.setAttribute('aria-pressed', k.id === shown); kinds.append(b); }
  for (const s of SONGS) if (s.kind === shown) list.append(row(s.id, s.name, s.about + (s.id === best ? ' Fits this video best.' : '')));
  const using = SONGS.find(s => s.id === now), fits = SONGS.find(s => s.id === best);
  const f = document.createElement('input'); f.type = 'file'; f.hidden = true; f.id = 'songFile'; f.accept = 'audio/*,.mp3,.m4a,.wav'; f.onchange = async () => { const x = f.files[0]; if (!x) return; try { await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await x.slice().arrayBuffer()); ownSong = x; (await E()).store('readwrite', s => s.put(x, 'song')).catch(() => {}); again(() => { S.music = { ...S.music, id: 'own' }; }); } catch { list.after(el('p', '', 'That song did not open. Pick an MP3, M4A or WAV file.')); } };
  if (ownSong) list.append(row('own', 'My own song', ownSong.name || 'From your phone'));
  const lab = el('label', '', 'Music volume'), v = document.createElement('input'); v.type = 'range'; v.min = 1; v.max = 10; v.step = 1; v.id = 'songVol'; lab.htmlFor = 'songVol'; v.value = m.vol || 6; v.onchange = () => again(() => { S.music = { ...S.music, vol: +v.value }; });
  sheet(head('Music'), sw, el('p', '', `Now using: ${using ? using.name + (now === best ? ', which fits this video best.' : `. ${fits.name} fits this video best.`) : 'your own song.'} Tap a song to hear it, and tap it again to stop.`), kinds, list, btn(ownSong ? 'Pick a different song from my phone' : 'Use a song from my phone', () => f.click(), 'full'), f, el('p', '', using?.sung ? 'This song has real singers in it. Their license is free for business videos and asks for one credit line in your description. I give you a button to copy it after you save.' : using ? 'This song was made for this app, so no credit is needed.' : 'Make sure you have the right to use your own song.'), lab, v, two(btn('Hear it with my voice', () => { shut(); $('play').click(); }), btn('Done', shut, 'go')));
};
$('lookBtn').onclick = () => {
  stopPlay(); const again = f => { edit(f); $('lookBtn').click(); }, sw = (name, on, f) => { const b = btn(name, () => again(f), 'switch'); b.setAttribute('aria-pressed', !!on); b.append(el('b', '', on ? 'On' : 'Off')); return b; }, l = S.look, d = S.light?.[l.cam] || {};
  const lab = el('label', '', 'Opening title'), i = document.createElement('input'); i.type = 'text'; i.id = 'titleText'; lab.htmlFor = 'titleText'; i.value = S.title || ''; i.placeholder = 'Leave empty for no title'; i.onchange = () => { if (i.value.trim() !== (S.title || '')) { edit(() => { S.title = i.value.trim(); }); go(0); } };
  // a small copy of the picture, because this sheet covers the big one
  const eye = document.createElement('canvas'), show2 = () => { if (!eye.isConnected && eye.width) return; eye.getContext('2d').drawImage($('pic'), 0, 0, eye.width, eye.height); }; eye.width = W / 4; eye.height = H / 4; eye.setAttribute('aria-label', 'Your picture with this color'); eye.setAttribute('role', 'img'); setTimeout(() => { paint(); show2(); }, 60); setTimeout(show2, 400);
  const rng = document.createElement('input'), much = el('label', '', ''), tellMuch = () => { much.textContent = `How strong: ${Math.round(muchOf(l) * 100)}`; }; rng.type = 'range'; rng.min = 0; rng.max = 100; rng.step = 1; rng.id = much.htmlFor = 'much'; rng.value = Math.round(muchOf(l) * 100); tellMuch(); let from = null;
  rng.oninput = () => { from ??= { ...l.much }; l.much = { ...l.much, [l.style]: rng.value / 100 }; tellMuch(); paint(); show2(); };
  rng.onchange = () => { const now = { ...l.much }; l.much = from || l.much; from = null; edit(() => { S.look.much = now; }); remember({ much: { ...setup.much, [l.style]: now[l.style] } }); paint(); show2(); };
  const dial = (key, name) => { let was = null; const say = v => v > 0 ? '+' + v : String(v), [lab, r] = slider(key, name, say, -50, 50, l[key] || 0, v => { l[key] = was ?? l[key]; was = null; edit(() => { S.look[key] = v; }); paint(); show2(); zero.hidden = !(l.expo || l.con); }), move = r.oninput; r.oninput = () => { was ??= l[key] || 0; l[key] = +r.value; move(); paint(); show2(); }; return [lab, r]; };
  const zero = btn('Set both back to 0', () => again(() => { S.look.expo = S.look.con = 0; }), 'full'); zero.hidden = !(l.expo || l.con);
  const three = el('div', 'looks'); for (const [v, t] of [['standard', 'Standard'], ['warm', 'Warm'], ['soft', 'Soft'], ['moody', 'Moody'], ['off', 'Off']]) { const b = btn(t, () => again(() => { l.style = v; remember({ style: v }); })); b.setAttribute('aria-pressed', l.style === v); three.append(b); }
  const cam = el('p', '', l.cam === 'auto' ? `This looks like ${d.log ? 'flat log footage' : 'normal footage'}. Wrong? Tap the right one.` : `Treating this as ${l.cam === 'log' ? 'flat log footage' : 'normal footage'}.`), pickCam = v => () => again(() => { l.cam = v; });
  const f = document.createElement('input'); f.type = 'file'; f.hidden = true; f.accept = '*/*'; f.onchange = async () => { try { const t = await f.files[0].text(); parseCube(t); await (await E()).store('readwrite', s => s.put(t, 'lut')); lutNow = undefined; S.light = null; shut(); $('workNote').textContent = 'Reading the light again'; show('work'); const X = await E(); await look(X); for (const a of S.adds || []) { const T = { ...J.only(S, a), look: { flip: false } }; await look(X, undefined, parts.get(a.id).clip, T); a.light = T.light; } show('edit'); edit(() => { S.look.cam = 'log'; }); } catch (e) { show('edit'); $('lookBtn').click(); $('sheet').prepend(el('p', '', /cube/.test(e.message) ? e.message : 'That file did not open. Pick the .cube file.')); } };
  sheet(head('Title, color and sound'), lab, i, el('label', '', 'Color'), ...(clip.video && painter ? [(() => { const d = el('div', 'see'); d.append(eye, three); return d; })()] : [three]), ...(clip.video && KIND[l.style] ? [much, rng] : []), ...(clip.video && painter ? [...dial('expo', 'Exposure'), ...dial('con', 'Contrast'), zero] : []), ...(!clip.video ? [] : [sw(S.adds?.length ? 'Flip the clip that is showing' : 'Flip the picture', flipAt(addAt(P[k]?.s || 0)), turn)]), el('p', '', !clip.video ? 'Color does not change your B roll.' : l.sawHat === 2 ? 'The lettering in this clip was backwards, so I turned the picture around.' : l.sawHat === 1 ? 'The lettering in this clip reads the right way.' : "I couldn't read any lettering in this clip, so check it yourself."), sw('Clean up my voice', S.voice, () => { S.voice = !S.voice; }),
    el('p', '', 'You hear the cleaned voice in the saved video.'), ...(clip.video ? [cam, two(btn('Flat log', pickCam('log')), btn('Normal', pickCam('normal')))] : []), ...(d.log || l.cam === 'log' ? [btn(lutNow ? "Using your camera's LUT. Change it" : "Add my camera's LUT file", () => f.click(), 'full'), f, el('p')] : []), btn('Done', shut, 'go'));
};
function verseSheet(id, note) {
  stopPlay(); const v = verses().find(v => v.id === id); if (!v) return shut(); const r = R.find(x => x.id === id), again = (x, n) => { edit(() => fixVerse(id, x)); const q = R.find(x => x.id === id); if (q) go(q.o + .4); verseSheet(id, n); };
  const lab = el('label', '', 'Verse on the screen'), i = document.createElement('input'); i.type = 'text'; i.id = 'verseText'; lab.htmlFor = 'verseText'; i.value = v.text; i.autocapitalize = 'words'; i.onchange = () => { const t = i.value.trim(), q = readRef(t); if (t && t !== v.text) again({ text: q ? refText(q) : t, yes: 1 }); };
  const pick = v.live || !v.alt?.length ? [] : [el('p', '', 'More than one verse has these words. Tap the one you mean.'), (() => { const d = el('div', 'fonts'); for (const t of [v.was, ...v.alt]) d.append(btn(t, () => again({ text: t, yes: 1 }))); return d; })()];
  sheet(head(v.live ? v.text : `Are you reading ${v.text}?`), el('p', '', '“' + S.words.slice(v.s, v.e + 1).filter(w => !w.cut).map(wordOf).join(' ') + '”'), ...pick, lab, i, ...(note ? [el('p', '', note)] : []),
    ...(v.live ? [two(btn('Show sooner', () => again({ a: +((v.a || 0) - .2).toFixed(2) })), btn('Show later', () => again({ a: +((v.a || 0) + .2).toFixed(2) }))), two(btn('Hide sooner', () => again({ z: +((v.z || 0) - .2).toFixed(2) })), btn('Hide later', () => again({ z: +((v.z || 0) + .2).toFixed(2) }))), ...(r ? [btn('Watch it', () => { shut(); go(Math.max(0, r.o - .3)); $('play').click(); }, 'full'), el('p')] : [])] : []),
    two(v.live ? btn('Take it off', () => { edit(() => { if (id[0] === '+') S.vs = { ...S.vs, add: S.vs.add.filter((_, k) => k !== +id.slice(1)) }; else fixVerse(id, { off: 1 }); }); shut(); }) : btn('Not a verse', () => { edit(() => fixVerse(id, { off: 1 })); shut(); }), v.live ? btn('Done', shut, 'go') : btn('Show it', () => again({ yes: 1 }), 'go')));
}
$('verses').onclick = () => {
  stopPlay(); const again = f => { edit(f); $('verses').click(); }, on = versesOn(), all = on ? verses() : [], b0 = btn('Verses on top', () => again(() => { S.vs = { ...S.vs, on: !on }; remember({ verses: !on }); }), 'switch'); b0.setAttribute('aria-pressed', on); b0.append(el('b', '', on ? 'On' : 'Off'));
  const box = el('div'); for (const v of all) { const b = el('button', 'gap takes', v.off ? `${v.text} is off` : v.live ? v.text : `Reading ${v.text}?`); b.append(el('b', '', v.off ? 'Put it back' : v.live ? 'Change' : 'Show it')); b.onclick = () => v.off ? again(() => fixVerse(v.id, { off: 0 })) : verseSheet(v.id); box.append(b); }
  const p = P[k]; let here = -1; if (p) { const t = p.s + at - p.o; for (let j = p.i0; j < p.i1; j++) if (S.words[j].a <= t + .02) here = j; } const l = here < 0 ? null : lines(S.words).find(l => here >= l.i && here < l.i + l.n);
  const lab = el('label', '', 'Add one yourself'), i = document.createElement('input'); i.type = 'text'; i.id = 'verseNew'; lab.htmlFor = 'verseNew'; i.placeholder = 'John 3:16'; i.autocapitalize = 'words'; const m = el('p', '', l ? `It shows while you say “${S.words.slice(l.i, l.i + l.n).map(wordOf).join(' ')}”. Move the video first to pick another line.` : 'Move the video to the line it belongs with first.');
  sheet(head('Verses'), b0, el('p', '', !bible ? "The verse finder didn't load. Close this page, open it again, and check your connection." : !on ? 'No verse shows in this video.' : all.length ? 'I listen for scripture and show where it is from while you read it.' : 'I heard no scripture in this one.'), box, ...(on ? [el('p'), lab, i, m, two(btn('Add it', () => { const t = i.value.trim(), q = readRef(t); if (!t || !l) { m.textContent = 'Type a verse, like John 3:16.'; return; } again(() => { S.vs = { ...S.vs, add: [...(S.vs?.add || []), { s: l.i, e: l.i + l.n - 1, text: q ? refText(q) : t }] }; }); }), btn('Done', shut, 'go')), two(btn('Move all higher', () => again(() => { S.vs = { ...S.vs, move: +((S.vs?.move || 0) - .012).toFixed(3) }; })), btn('Move all lower', () => again(() => { S.vs = { ...S.vs, move: +((S.vs?.move || 0) + .012).toFixed(3) }; })))] : [btn('Done', shut, 'go')]));
};
$('ends').onclick = () => {
  stopPlay(); const d = el('div'); d.id = 'trim'; const v = document.createElement('video'); v.src = url; v.muted = true; v.playsInline = true; v.preload = 'auto';
  const r = document.createElement('input'); r.type = 'range'; r.id = 'trimAt'; r.max = 1000; r.setAttribute('aria-label', 'Move through the whole clip'); r.value = S.trim[0] / clip.dur * 1000;
  v.currentTime = S.trim[0]; const T = () => r.value / 1000 * clip.dur; r.oninput = () => { v.currentTime = T(); };
  const m = el('p'), tell = () => { m.textContent = S.trim[0] < .05 && S.trim[1] > clip.dur - .05 ? 'Slide to a spot, then tap a button.' : `Using ${clock(S.trim[0])} to ${clock(S.trim[1])}.`; }; tell(); d.append(v, r, m);
  sheet(head('Trim the ends'), d,
    two(btn('Start here', () => { if (T() < S.trim[1] - .2) edit(() => { S.trim[0] = T(); }); tell(); }), btn('End here', () => { if (T() > S.trim[0] + .2) edit(() => { S.trim[1] = T(); }); tell(); })),
    two(btn('Use it all', () => { edit(() => { S.trim = [0, clip.dur]; }); tell(); }), btn('Done', shut, 'go')));
};

// ---------- saving ----------
let pAt = 0; const seekP = n => { if (!P[pAt] || n < P[pAt].f) pAt = 0; while (pAt < P.length - 1 && n >= P[pAt].f + P[pAt].n) pAt++; return pAt; };
$('save').onclick = async () => {
  stopPlay(); saving = true; stopper = new AbortController(); busy = true; awake(true); finished = null; $('doneVid').removeAttribute('src'); $('doneVid').load(); const pic = el('canvas'), pc = pic.getContext('2d');
  pic.width = W / 2; pic.height = H / 2; pc.fillRect(0, 0, pic.width, pic.height); show1(pic.captureStream(10)); bar(0); say('Making your video', "Keep this screen open until it's done."); $('stop').textContent = 'Stop and change something'; show('work');
  for (const v of [...V, ...BV]) { v.removeAttribute('src'); delete v.dataset.id; v.load(); } // free the phone's video reader
  try {
    const X = await E(); finished = await X.save(joined(), P, G, { captions: S.captions, middle: S.middle, title: S.title, voice: S.voice, silent: S.silent, view: n => { const t = (n + .5) / FPS, p = P[seekP(n)]; return p ? viewAt(p.s + (n - p.f + .5) / FPS, t) : null; }, glow: S.glow ? (n, f) => { const p = P[seekP(n)]; return p ? lampAt(p.s + (n - p.f + .5) / FPS, f) : null; } : null, grade: S.adds?.length || S.light?.[S.look?.cam || 'auto']?.scenes ? gradeNow : gradeNow(0), type: S.type, rolls: Q.map(v => ({ ...v, blob: blobs.get(v.src).blob })), verses: R, verseMove: S.vs?.move, room: S.room, music: songNow() && { get: n => bed(songNow(), n, ownSong, talks()), gain: musicLevel(), duck: duck(talkNow(), length(P)) } }, (p, c) => { bar(p); pc.drawImage(c, 0, 0, pic.width, pic.height); }, stopper.signal);
    ready4(); if (window.Phone) toGallery(finished, $('doneNote'), $('doneNote').textContent);
  } catch (e) { if (e?.name === 'AbortError') show('edit'); else trouble(e); }
  $('stop').textContent = 'Stop';
  for (const v of V) { v.dataset.u = v.src = url; v.load(); } ready = -1; show1(); busy = saving = false; awake(false);
};
// What to paste under the video: the title, the verses, the script's own hashtags, and the credit line a sung song asks for
function postText() {
  if (!S || !clip) return ''; const tags = [...new Set((S.script || '').match(/#\w+/g) || [])].join(' '), v = [...new Set(R.map(r => r.text))].join(', ');
  return [[S.madeTitle ? '' : S.title, v].filter(Boolean).join('\n'), tags, SONGS.find(s => s.id === songNow())?.sung ? CREDIT : ''].filter(Boolean).join('\n\n');
}
function ready4() { $('credit').hidden = !postText(); $('credit').textContent = 'Copy the words for my post'; $('put').textContent = IOS && navigator.canShare ? 'Save or post it' : 'Save to phone'; $('put').hidden = false; $('posts').hidden = true; sent = false; if (resultUrl) URL.revokeObjectURL(resultUrl); resultUrl = URL.createObjectURL(finished); $('doneVid').src = resultUrl; $('doneNote').textContent = S && clip ? fixedText() : 'Watch it here first if you like.'; $('more').hidden = !(S && clip); $('voiceAdd').hidden = !(S && clip && S.silent); if (S?.silent) $('doneNote').textContent += ' It has captions and no voice.'; show('done'); }
addEventListener('beforeunload', e => { if (busy) { e.preventDefault(); e.returnValue = ''; } });
let rawName = ''; const nameIt = () => rawName || ((file?.name || 'My video').replace(/\.[^.]+$/, '').replace(/[^\w ]+/g, ' ').trim() || 'video') + ' edited.mp4';
let dl; const inClaude = !!window.claude?.use; if (inClaude) window.claude.use('downloads').then(d => { dl = d; });
// in the phone app the video goes to the gallery in small pieces, so a long one never has to fit in memory twice
let sent = false; const pack = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
async function toGallery(f, n, told = '') {
  const step = 3 << 19, must = e => { if (e) throw Error(e); }; $('put').disabled = true;
  try { must(Phone.begin(nameIt())); for (let a = 0; a < f.size; a += step) { must(Phone.add(await pack(f.slice(a, a + step)))); n.textContent = `Saving ${Math.min(100, Math.round((a + step) / f.size * 100))}%`; } must(Phone.end()); n.textContent = `${told ? told + ' ' : ''}It's in your gallery, in the album named Video Editor.`; if (Phone.share && f === finished) { sent = true; $('put').hidden = true; $('posts').hidden = false; } }
  catch (e) { console.warn(e); Phone.drop(); n.textContent = 'That save did not go through. Check that your phone has room, then tap again.'; } finally { $('put').disabled = false; }
}
// on an iPhone the finished video goes out through Apple's own share list, which can put it in Photos
async function toPhotos(f, n) {
  const v = new File([f], nameIt(), { type: 'video/mp4' });
  if (navigator.canShare?.({ files: [v] })) {
    try { await navigator.share({ files: [v] }); n.textContent = 'If you tapped Save Video, it is in Photos now. TikTok and YouTube are in the same list.'; return; }
    catch (e) { if (e?.name === 'AbortError') { n.textContent = 'Not saved yet. Tap Save to phone, then tap Save Video.'; return; } console.warn(e); }
  }
  const a = document.createElement('a'); a.href = rawName ? URL.createObjectURL(f) : resultUrl; a.download = nameIt(); a.click(); n.textContent = 'Tap Download if Safari asks. The video goes to the Files app, in Downloads.';
}
$('put').onclick = async () => {
  const n = $('doneNote'); if (IOS && !inClaude) return toPhotos(finished, n); if (window.Phone) return toGallery(finished, n);
  if (inClaude) {
    if (!dl) { n.textContent = 'Saving is not ready here yet. Open this page in Chrome on your phone and try again.'; dl = await window.claude.use('downloads'); if (!dl) return; }
    try { await dl.save({ filename: nameIt(), data: finished }); n.textContent = 'Saved. Look in your Downloads folder.'; }
    catch (e) { n.textContent = e?.code === 'declined' ? 'Not saved. Tap Save to phone when you want it.' : e?.code === 'host_unavailable' || e?.code === 'too_large' ? "The Claude app can't save this one. Open this page in Chrome on your phone instead." : 'That save did not go through. Wait a moment and tap again.'; }
  } else { const a = document.createElement('a'); a.href = resultUrl; a.download = nameIt(); a.click(); n.textContent = 'Saved. Look in your Downloads folder.'; }
};
// The finished video opens in the app he picks, with the words for the post already copied. He looks at it there and presses Post himself.
const post = (id, name) => { $(id).onclick = async () => { const words = postText(); if (words) try { await navigator.clipboard.writeText(words); } catch { } $('doneVid').pause(); const how = Phone.share(id); $('doneNote').textContent = how === 'here' ? `${words ? `The words for your post are copied. Hold your finger in the text box in ${name} and tap Paste. ` : ''}You press Post there when it looks right.` : how === 'list' ? `I couldn't open ${name} by itself, so pick it in the list.` : `${name} did not open. Your video is in your gallery, in the album named Video Editor.`; }; }; post('tiktok', 'TikTok'); post('youtube', 'YouTube');
$('credit').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(postText()); ok = true; } catch { const t = el('textarea', '', postText()); document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { } t.remove(); } $('credit').textContent = ok ? 'Copied. Paste it under your video' : 'Copy did not work here'; if (!ok) $('doneNote').textContent = postText(); else if (SONGS.find(s => s.id === songNow())?.sung) $('doneNote').textContent = 'The music has real singers in it, so keep the credit line in your description.'; };
$('more').onclick = () => { $('doneVid').pause(); show('edit'); go(0); };
$('fresh').onclick = () => { $('doneVid').pause(); S = clip = null; LS.del('last'); putAway(); home(); };
$('oopsBack').onclick = () => S && clip ? show('edit') : home();
if (IOS) {
  const own = matchMedia('(display-mode: standalone)').matches || navigator.standalone, inApp = !own && !/Safari\//.test(navigator.userAgent), old = !('VideoDecoder' in window && 'VideoEncoder' in window && 'DecompressionStream' in window);
  $('address').remove(); $('copy').remove(); $('chrome').hidden = !(inApp || old || !own);
  $('chromeText').textContent = old ? 'This iPhone needs iOS 18 or newer. Open Settings, General, Software Update.' : inApp ? 'Open this page in Safari. Tap the menu here, then Open in Safari.' : 'Want it like an app? Tap Share, then Add to Home Screen.';
  if (inApp || old) $('chrome').classList.add('loud'); if (old) { $('file').disabled = true; $('file').parentElement.style.opacity = .4; }
  $('homeNote').textContent = 'Your video stays on this phone. The first time also downloads the speech part, so use Wi Fi.' + (LENT ? ' On this iPhone, clips of 2 minutes or less work best.' : '');
}
else if (!inClaude && !window.Phone) $('address').textContent = location.origin + location.pathname;
if (window.Phone) {
  $('chrome').hidden = true; $('homeNote').textContent = 'Your videos stay on this phone. Works with no internet, except to look for more clips. Version 1.5.6.';
  // the phone's own Back button: closes what is open, never drops a save
  window.phoneBack = () => { if (!$('sheet').hidden) { shut(); return true; } if (!$('work').hidden) return true; if (!$('edit').hidden) { $('back').click(); return true; } if (!$('done').hidden) { $('oopsBack').click(); $('doneVid').pause(); return true; } if (!$('oops').hidden) { $('oopsBack').click(); return true; } return false; };
  window.phoneAway = () => { if (!busy) { stopPlay(); quiet(); $('doneVid').pause(); } };
}
home();
$('voiceAdd').onclick = () => { $('doneVid').pause(); addVoice(); };
if (LS.get('voiceTry') && LS.get('script')) voiceOff('Your phone closed the voice before it was done. The next try uses less of your phone.', []);
