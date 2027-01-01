// Opens a clip, hears it, and saves the finished mp4. Everything happens on the phone.
import * as M from './lib/mediabunny.min.mjs';
import { R, FPS, loudness, voice, level, chunks, snap, whole, shut, brand, spell, length, relisten, recheck } from './plan.js';
import { caption, title, verse, cover, roll, setType, loadType } from './draw.js';
import { makeGrader } from './grade.js';
import { cleanVoice, lufs } from './voice.js';
import { under, followVoice } from './music.js';
import { SMALL, grey, slide, calm, size, SHAKY, spotIn } from './motion.js';
import { askAgain, smallWords, lostWords } from './script.js';

// iPhones on iOS 18 can read and write pictures, but not sound. They borrow a small sound reader, newer phones never load it.
export const LENT = !('AudioDecoder' in globalThis); let lent; const ears = () => LENT ? lent ||= import('./ears.js').then(e => e.lendEars()).catch(e => { lent = null; throw new Error('A part of the page did not download over the network. Check your connection and try again.'); }) : null;
// A take filmed in the app comes in little pieces with no length written down. Put it in order, without touching the picture or the sound.
export async function tidyFilm(raw, name) {
  if (raw.size > (LENT ? 150 : 500) * 1048576) throw new Error('long take, kept as it is');
  const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(raw) }), out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: false }), target: new M.BufferTarget() });
  const c = await M.Conversion.init({ input, output: out, showWarnings: false }); if (!c.isValid || c.discardedTracks?.length) throw new Error('not a plain copy'); await c.execute(); return new File([out.target.buffer], name + '.mp4', { type: 'video/mp4' });
}
export async function openClip(file) {
  await ears();
  const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) });
  const video = await input.getPrimaryVideoTrack(), audio = await input.getPrimaryAudioTrack();
  if (!video) { // a voice recording: the picture will be B roll, or plain
    if (!audio || !await audio.canDecode()) throw new Error("I couldn't find a picture or a voice in that file. Pick a video or a voice recording.");
    return { input, video: null, audio, dur: await audio.computeDuration(), w: 1080, h: 1920, codec: null };
  }
  if (!await video.canDecode()) throw new Error(`This phone's browser can't open this kind of video (${video.codec || 'unknown'}). Try a clip from your phone's own camera.`);
  const sound = audio && await audio.canDecode() ? audio : null;
  const dur = await video.computeDuration(), w = video.displayWidth, h = video.displayHeight;
  return { input, video, audio: sound, dur, w, h, codec: video.codec };
}

// Change speed of samples to `to` a second, mixing the channels down when mono is asked for.
function planes(sample, mono) {
  const n = sample.numberOfFrames, C = sample.numberOfChannels, out = [];
  for (let c = 0; c < C; c++) { const p = new Float32Array(n); sample.copyTo(p, { planeIndex: c, format: 'f32-planar' }); out.push(p); }
  if (!mono || C === 1) return out;
  const m = out[0]; for (let c = 1; c < C; c++) for (let i = 0; i < n; i++) m[i] += out[c][i]; for (let i = 0; i < n; i++) m[i] /= C; return [m];
}
function sinc(from, to) {
  const f = Math.min(1, to / from) * .94, half = Math.ceil(12 / f), P = 64, tab = [];
  for (let p = 0; p <= P; p++) { const a = new Float32Array(2 * half); let s = 0; for (let k = 0; k < 2 * half; k++) { const x = k - half + 1 - p / P, y = Math.PI * x * f, w = .5 + .5 * Math.cos(Math.PI * Math.max(-1, Math.min(1, x / half))); a[k] = (y ? Math.sin(y) / y : 1) * w; s += a[k]; } for (let k = 0; k < 2 * half; k++) a[k] /= s; tab.push(a); }
  return { half, P, tab };
}
export function resample(x, from, to, n = Math.round(x.length * to / from)) {
  if (from === to) return x.length === n ? x : x.slice(0, n);
  const { half, P, tab } = sinc(from, to), o = new Float32Array(n), r = from / to;
  for (let i = 0; i < n; i++) { const t = i * r, b = Math.floor(t), a = tab[Math.round((t - b) * P)]; let s = 0; for (let k = 0; k < 2 * half; k++) { const j = b + k - half + 1; if (j >= 0 && j < x.length) s += x[j] * a[k]; } o[i] = s; }
  return o;
}

// How loud the voice in a clip really is, from up to half a minute of the parts that stay. The preview plays the clip as it was filmed, so its music has to know.
export async function voiceLoud(clip, spans) {
  if (!clip.audio) return -19; const sk = new M.AudioSampleSink(clip.audio), got = []; let len = 0, rate = 48000;
  for (const [a, b] of spans) { for await (const s of sk.samples(a, b)) { rate = s.sampleRate; const [m] = planes(s, true); got.push(m); len += m.length; s.close(); if (len > rate * 30) break; } if (len > rate * 30) break; }
  const x = new Float32Array(len); let o = 0; for (const m of got) { x.set(m, o); o += m.length; } return len > rate * .4 ? lufs(x) : -19;
}
// How loud each fiftieth of a second is in a few seconds of a clip
export async function loudLine(clip, a, b) {
  const n = Math.max(1, Math.round((b - a) * 50)), s = new Float64Array(n), c = new Float64Array(n); if (clip.audio) for await (const x of new M.AudioSampleSink(clip.audio).samples(Math.max(0, a), b)) { const [m] = planes(x, true), r = x.sampleRate; for (let i = 0; i < m.length; i++) { const k = Math.floor((x.timestamp + i / r - a) * 50); if (k >= 0 && k < n) { s[k] += m[i] * m[i]; c[k]++; } } x.close(); }
  return Array.from(s, (v, i) => 10 * Math.log10(v / (c[i] || 1) + 1e-10));
}
export async function hearSound(clip, tick) {
  const pcm = new Float32Array(Math.ceil(clip.dur * R) + R); if (!clip.audio) return pcm.subarray(0, 0);
  let buf = [], len = 0, at = null, rate = 0, end = 0;
  const flush = () => {
    if (!len) return; const x = new Float32Array(len); let o = 0; for (const b of buf) { x.set(b, o); o += b.length; }
    const y = resample(x, rate, R), p = Math.round(at * R); for (let i = Math.max(0, -p); i < y.length && p + i < pcm.length; i++) pcm[p + i] = y[i];
    end = Math.max(end, p + y.length); buf = []; len = 0;
  };
  for await (const s of new M.AudioSampleSink(clip.audio).samples()) {
    if (!len) { at = s.timestamp; rate = s.sampleRate; }
    const [m] = planes(s, true); buf.push(m); len += m.length; const t = s.timestamp; s.close();
    if (len > rate * 10) { flush(); tick(Math.min(1, t / clip.dur)); await 0; }
  }
  flush(); return pcm.subarray(0, Math.min(pcm.length, end));
}

const PARTS = 28;
export function store(mode, fn) { return new Promise((ok, no) => { const q = indexedDB.open('phone video editor', 1); q.onupgradeneeded = () => q.result.createObjectStore('files'); q.onerror = () => no(q.error); q.onsuccess = () => { const t = q.result.transaction('files', mode), r = fn(t.objectStore('files')); t.oncomplete = () => { ok(r.result); q.result.close(); }; t.onerror = t.onabort = () => no(t.error); }; }); }
export async function speechModel(tick) {
  const got = await Promise.all(Array.from({ length: PARTS }, (_, i) => store('readonly', s => s.get('sound' + i)).catch(() => null)));
  const total = 131652171; let have = got.reduce((a, b) => a + (b ? b.byteLength : 0), 0);
  for (let i = 0; i < PARTS; i++) if (!got[i]) {
    const r = await fetch(`./model/speech${i}.gz`); if (!r.ok) throw new Error('The speech part did not download. Check your connection and try again.');
    const rd = r.body.pipeThrough(new DecompressionStream('gzip')).getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; have += value.length; tick(have / total); }
    const b = new Uint8Array(n); let o = 0; for (const p of parts) { b.set(p, o); o += p.length; }
    got[i] = b.buffer; await store('readwrite', s => s.put(b.buffer, 'sound' + i)).catch(() => {});
  }
  const all = new Uint8Array(total); let o = 0; for (let i = 0; i < got.length; i++) { all.set(new Uint8Array(got[i]), o); o += got[i].byteLength; got[i] = null; }
  return { all, tokens: await (await fetch('./model/tokens.txt')).text() };
}
let worker, wait = new Map(), started;
function startWorker(tick) {
  return started ||= (async () => {
    let m = await speechModel(tick); const wasm = new URL('./lib/', import.meta.url).href;
    try {
      worker = new Worker(new URL('./asr-worker.js', import.meta.url), { type: 'module' });
      await new Promise((ok, no) => {
        worker.onerror = e => no(new Error(e.message || 'no worker'));
        worker.onmessage = ({ data: d }) => { if (d.ready) return ok(); if (d.id == null) return no(new Error(d.error)); const w = wait.get(d.id); wait.delete(d.id); d.error ? w[1](new Error(d.error)) : w[0](d.words); };
        worker.postMessage({ open: m.all, tokens: m.tokens, wasm, lean: LENT }, [m.all.buffer]); // handed over, not copied: 130 MB matters on a phone
      });
    } catch (e) { // some views don't allow a second worker: listen on the page itself, a bit less smooth
      console.warn('listening on the page', e.message); worker?.terminate();
      if (!m.all.byteLength) m = await speechModel(tick); const A = await import('./asr.js'), model = await A.open(m.all, m.tokens, wasm, 1, LENT);
      worker = { terminate() { model.s.release?.(); }, postMessage({ id, pcm }) { setTimeout(() => A.hear(model, pcm).then(w => wait.get(id)[0](w), x => wait.get(id)[1](x)), 30); } };
    }
  })().catch(e => { started = null; throw e; });
}
export function stopWorker() { worker?.terminate(); worker = started = null; }
export async function listen(clip, pcm, tick, heard = { k: 0, words: [] }, noted = () => {}, names = [], lines = []) {
  const db = loudness(pcm); if (!pcm.length) return [];
  await startWorker(p => tick('download', p));
  const C = chunks(db), words = heard.words; let k = heard.k; // picks up where it stopped last time
  let id = 0; const ask = (a, b) => new Promise((ok, no) => { const part = pcm.slice(Math.round(a * 16000), Math.round(b * 16000)); wait.set(++id, [ok, no]); worker.postMessage({ id, pcm: part }, [part.buffer]); });
  for (const [a, b] of C.slice(k)) {
    k++; const w = await ask(a / 100, b / 100);
    for (const x of w) words.push({ w: x.w, s: x.s + a / 100, e: x.e + a / 100, p: x.p });
    noted({ k, words }); tick('listen', k / C.length);
  }
  const real = await knownWords(), dur = clip.dur; tick('listen', 1);
  let fix = words.filter(w => /[a-z0-9]/i.test(w.w)); // then listen twice to the spots that made no sense
  try { fix = await recheck(await relisten(fix, db, dur, ask, real), dur, ask, real); fix = await askAgain(fix, lines, dur, ask); } catch (e) { console.warn('one listen only', e.message); }
  stopWorker(); // give the memory back before any video work
  const th = level(db), voiced = (a, b) => { let n = 0; for (let t = Math.round(a * 100); t < b * 100; t++) if (db[t] > th) n++; return n / 100; };
  const sound = (a, b) => { let x = -1, y = 0, n = 0; for (let t = Math.round(a * 100); t < Math.min(db.length, b * 100); t++) if (db[t] > th) { if (x < 0) x = t; y = t + 1; n++; } return [n / 100, x / 100, y / 100]; };
  const loudOf = w => { let s = 0, n = 0; for (let t = Math.round(w.a * 100); t < w.b * 100; t++) if (db[t] > th - 12) { s += db[t]; n++; } return n ? { v: Math.round(s / n) } : {}; }; // how loud each word is, to tell when a take fades away
  const out = spell(brand(lostWords(smallWords(snap(fix, db, dur), lines, voiced), lines, sound), real), names, real).map(w => ({ ...(w.hum ? { hum: 1 } : {}), w: w.w, a: +w.a.toFixed(3), b: +w.b.toFixed(3), ...(w.i ? { i: +w.i.toFixed(2) } : {}), ...(w.o ? { o: +w.o.toFixed(2) } : {}), p: +w.p.toFixed(2), ...loudOf(w) }));
  return Object.assign(out, { vox: voice(db) });
}

export const voxOf = pcm => voice(loudness(pcm));
export function heal(words, pcm, dur, only) { const db = loudness(pcm), th = level(db), n = shut(words, db, th); return only ? n : whole(words, db, dur, th); }
// For a phone the listening part does not fit on: every stretch of voice counts as one word without a name, so the pauses can still be cut.
export function bySound(pcm) {
  const db = loudness(pcm), th = level(db), out = []; let a = -1, q = 0;
  for (let i = 0; i <= db.length; i++) { const on = i < db.length && db[i] > th; if (on) { if (a < 0) a = i; q = 0; } else if (a >= 0 && (++q > 28 || (q > 9 && i - q - a > 250) || i === db.length)) { const b = i - q + 1; if (b - a > 12) out.push({ w: 'talking', a: a / 100, b: b / 100, p: 1, mute: 1 }); a = -1; q = 0; } }
  return whole(out, db, pcm.length / R, th);
}

// An edit can hold added clips. Each has its own stretch of time, starting at "at".
const partsOf = clip => clip.parts || [{ ...clip, at: 0 }], inPart = (C, t) => { let r = C[0]; for (const c of C) if (t >= c.at - 1e-6) r = c; return r; };
export function frameSize(clip) { return clip.h >= clip.w ? [1080, 1920] : [1920, 1080]; }
// iOS 18 only writes to the phone's own storage from a worker
async function keeper(name) {
  const w = new Worker(new URL('./keeper.js', import.meta.url)), todo = new Map(); let id = 0; w.onmessage = ({ data: d }) => { const t = todo.get(d.id); todo.delete(d.id); d.error ? t[1](new Error(d.error)) : t[0](); }; w.onerror = e => { for (const t of todo.values()) t[1](new Error(e.message || 'no storage')); todo.clear(); };
  const ask = (m, give = []) => new Promise((ok, no) => { todo.set(++id, [ok, no]); w.postMessage({ ...m, id }, give); }), end = () => ask({ done: 1 }).finally(() => w.terminate());
  try { await ask({ name }); } catch (e) { w.terminate(); throw e; }
  return new WritableStream({ write: c => { const d = c.data.slice().buffer; return ask({ data: d, at: c.position }, [d]); }, close: end, abort: () => end().catch(() => {}) });
}
export async function save(clip, P, pages, opt, tick, signal) {
  const C = partsOf(clip), anySound = C.some(c => c.audio), [W, H] = frameSize(clip), total = length(P), frames = Math.round(total * FPS), canvas = new OffscreenCanvas(W, H), c = canvas.getContext('2d', { alpha: false });
  if (opt.type) { setType(opt.type); await loadType(opt.type); }
  let gl = opt.grade && clip.video && new OffscreenCanvas(W, H), grade = gl && makeGrader(gl);
  if (gl && !grade && globalThis.document) { gl = document.createElement('canvas'); gl.width = W; gl.height = H; grade = makeGrader(gl); } // some browsers only do color on a canvas of the page
  let handle, target; const name = `finished ${Date.now()}.mp4`;
  try { const root = await navigator.storage.getDirectory(); for await (const old of root.keys()) if (old.startsWith('finished')) await root.removeEntry(old).catch(() => {}); handle = await root.getFileHandle(name, { create: true }); target = new M.StreamTarget(handle.createWritable ? await handle.createWritable() : await keeper(name), { chunked: true, chunkSize: 4 << 20 }); }
  catch { handle = null; target = new M.BufferTarget(); }
  const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: false }), target });
  const vs = new M.CanvasSource(canvas, { codec: 'avc', bitrate: 10e6, keyFrameInterval: 2, latencyMode: 'quality' }); out.addVideoTrack(vs, { frameRate: FPS });
  let as, ch = 1; const bed = opt.music ? await opt.music.get(frames * 1600) : null;
  if (anySound || bed) {
    if (!await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 })) {
      globalThis[Symbol.for('@mediabunny/aac-encoder:workerUrl')] = new URL('./lib/mediabunny-aac-encoder.worker.js', import.meta.url).href;
      (await import('./lib/mediabunny-aac-encoder.min.mjs')).registerAacEncoder();
    }
    ch = 2; as = new M.AudioSampleSource({ codec: 'aac', bitrate: 192000 }); out.addAudioTrack(as);
  }
  try {
    await out.start();
    const sinks = new Map(C.map(c => [c, c.audio && new M.AudioSampleSink(c.audio)])), sink = anySound;
    const sound = async () => {
      if (!sink && !bed) return; const send = async (X, n) => { for (let a = 0; a < n; a += 48000) { const m = Math.min(48000, n - a), d = new Float32Array(m * 2); d.set(X[0].subarray(a, a + m)); d.set(X[1].subarray(a, a + m), m); const s = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48000, timestamp: a / 48000 }); await as.add(s); s.close(); } };
      const raw = bed && !(opt.voice && sink) ? [new Float32Array(frames * 1600), new Float32Array(frames * 1600)] : null;
      const voice = opt.voice && sink ? new Float32Array(frames * 1600) : null;
      if (sink) for (const p of P) {
        signal.throwIfAborted(); const c = inPart(C, p.s), sk = sinks.get(c), from = p.s - c.at, upto = p.e - c.at; let n = p.n * 48000 / FPS; const L = [new Float32Array(n), new Float32Array(n)]; let run = [], at = 0, len = 0, rate = 0;
        const put = () => { if (!len) return; const o = Math.round((at - from) * 48000); for (let k = 0; k < 2; k++) { const x = new Float32Array(len); let q = 0; for (const r of run) { x.set(r[Math.min(k, r.length - 1)], q); q += r[0].length; } const y = resample(x, rate, 48000); for (let i = Math.max(0, -o); i < y.length && o + i < n; i++) L[k][o + i] = y[i]; } run = []; len = 0; };
        // read a touch either side so the ends of each piece are whole
        if (sk) for await (const s of sk.samples(Math.max(0, from - .05), upto + .08)) { if (!len) { at = s.timestamp; rate = s.sampleRate; } const pl = planes(s); run.push(pl.length > 2 ? [pl[0], pl[1]] : pl); len += s.numberOfFrames; s.close(); if (len > rate * 30) put(); }
        put();
        const f = Math.min(288, n >> 1); for (const x of L) for (let i = 0; i < f; i++) { const g = .5 - .5 * Math.cos(Math.PI * i / f); x[i] *= g; x[n - 1 - i] *= g; }
        if (voice) { for (let i = 0; i < n; i++) voice[p.f * 1600 + i] = (L[0][i] + L[1][i]) / 2; continue; }
        if (raw) { for (let k = 0; k < 2; k++) raw[k].set(L[k], p.f * 1600); continue; }
        for (let a = 0; a < n; a += 48000) { const m = Math.min(48000, n - a), d = new Float32Array(m * 2); d.set(L[0].subarray(a, a + m)); d.set(L[1].subarray(a, a + m), m); const s = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48000, timestamp: p.o + a / 48000 }); await as.add(s); s.close(); }
      }
      if (voice) {
        if (C.length > 1) { // a clip filmed closer or farther away: bring its voice to the level of the first one
          const loud = C.map(c => { const mine = P.filter(p => inPart(C, p.s) === c), x = new Float32Array(mine.reduce((a, p) => a + p.n * 1600, 0)); let q = 0; for (const p of mine) { x.set(voice.subarray(p.f * 1600, (p.f + p.n) * 1600), q); q += p.n * 1600; } return x.length > 19200 ? lufs(x) : -70; }), base = loud[0] > -60 ? loud[0] : Math.max(...loud);
          for (const p of P) { const l = loud[C.indexOf(inPart(C, p.s))], g = l > -60 ? 10 ** (Math.max(-15, Math.min(15, base - l)) / 20) : 1; if (Math.abs(g - 1) > .02) for (let i = p.f * 1600, e = (p.f + p.n) * 1600; i < e; i++) voice[i] *= g; }
        }
        await cleanVoice(voice, () => signal.throwIfAborted());
        if (bed) { const X = [voice, Float32Array.from(voice)]; under(X, bed, opt.music.gain, opt.music.duck); await send(X, voice.length); } else for (let a = 0; a < voice.length; a += 48000) { const m = Math.min(48000, voice.length - a), d = new Float32Array(m * 2); d.set(voice.subarray(a, a + m)); d.set(voice.subarray(a, a + m), m); const s = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48000, timestamp: a / 48000 }); await as.add(s); s.close(); }
      }
      // without the voice cleanup the music follows how loud he really is
      if (raw) { const l = sink && !opt.silent ? lufs(raw[0]) : -19; const g = sink && !opt.silent ? followVoice(l) : 1; under(raw, bed, opt.music.gain * g, opt.music.duck); await send(raw, raw[0].length); }
      as.close();
    };
    const picture = async () => {
      // the pictures of one clip after another, in the order they play
      const shots = async function* () { for (let i = 0; i < P.length;) { const c = inPart(C, P[i].s); let j = i; while (j < P.length && inPart(C, P[j].s) === c) j++; const run = P.slice(i, j); i = j;
        if (!c.video) { for (const p of run) for (let k = 0; k < p.n; k++) yield [null, c]; continue; }
        const want = (function* () { for (const p of run) for (let k = 0; k < p.n; k++) yield p.s - c.at + (k + .5) / FPS; })(); for await (const s of new M.VideoSampleSink(c.video).samplesAtTimestamps(want)) yield [s, c]; } };
      const when = typeof opt.grade === 'function' ? P.flatMap(p => Array.from({ length: p.n }, (_, k) => p.s + (k + .5) / FPS)) : null, light = when ? k => opt.grade(when[k]) : () => opt.grade;
      const box = new Map(C.map(c => [c, cover(c.w, c.h, W, H)])), put = (b, f) => f ? [(b[0] - f.x * W) * f.z, (b[1] - f.y * H) * f.z, b[2] * f.z, b[3] * f.z] : b, over = overlay(opt.rolls || [], W, H); let n = 0, drawn = false;
      try {
        for await (const [s, from] of shots()) {
          signal.throwIfAborted();
          if (s) { const f = opt.view?.(n) || null; s.draw(c, ...put(box.get(from), f)); s.close(); drawn = true; if (grade) { const lk = spotIn(light(n), f); grade(canvas, W, H, opt.glow ? { ...lk, glow: opt.glow(n, f) } : lk); c.drawImage(gl, 0, 0); } } else if (!drawn || !clip.video) { c.fillStyle = clip.video ? '#000' : '#191512'; c.fillRect(0, 0, W, H); }
          await over.draw(c, n / FPS);
          if (opt.title) title(c, W, H, opt.title, n / FPS);
          if (opt.verses?.length) verse(c, W, H, opt.verses, n / FPS, opt.verseMove, opt.room);
          if (opt.captions) caption(c, W, H, pages, n / FPS, opt.middle);
          await vs.add(n / FPS, 1 / FPS); n++; if (n % 10 === 0) tick(n / frames, canvas);
        }
      } finally { await over.close(); }
      vs.close();
    };
    await Promise.all([sound(), picture()]);
    await out.finalize();
  } catch (e) { await out.cancel().catch(() => {}); throw e; }
  return handle ? await handle.getFile() : new Blob([target.buffer], { type: 'video/mp4' });
}

// ---------- B roll ----------
// Cuts the few seconds that are needed out of a film or a phone clip and keeps them as a small file of their own, so playing and saving stay light.
export async function snip(src, from, len, tick = () => {}, signal) {
  const input = new M.Input({ formats: M.ALL_FORMATS, source: src instanceof Blob ? new M.BlobSource(src) : src }), v = await input.getPrimaryVideoTrack(); if (!v || !await v.canDecode()) throw new Error("This phone can't open that clip. Try another one.");
  const k = Math.min(1, 1920 / Math.max(v.displayWidth, v.displayHeight)), w = Math.round(v.displayWidth * k / 2) * 2, h = Math.round(v.displayHeight * k / 2) * 2, c = new OffscreenCanvas(w, h), x = c.getContext('2d', { alpha: false }), target = new M.BufferTarget();
  const first = await v.getFirstTimestamp(), N = Math.max(8, Math.round(Math.min(len, await v.computeDuration() - first - from) * FPS)), out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target }), vs = new M.CanvasSource(c, { codec: 'avc', bitrate: Math.max(2.5e6, Math.min(9e6, w * h * 5)), keyFrameInterval: 1 }); out.addVideoTrack(vs, { frameRate: FPS }); let n = 0;
  try {
    await out.start(); const want = (function* () { for (let i = 0; i < N; i++) yield first + from + (i + .5) / FPS; })(); let had = false;
    for await (const s of new M.VideoSampleSink(v).samplesAtTimestamps(want)) { signal?.throwIfAborted(); if (!s) { if (had) break; n++; continue; } s.draw(x, 0, 0, w, h); s.close(); if (!had) { n = 0; had = true; } await vs.add(n / FPS, 1 / FPS); n++; if (n % 10 === 0) tick(n / N); }
    if (!had) throw new Error('That part of the clip is empty. Pick another moment.'); vs.close(); await out.finalize();
  } catch (e) { await out.cancel().catch(() => {}); throw e; } finally { input.dispose?.(); }
  return { blob: new Blob([target.buffer], { type: 'video/mp4' }), w, h, dur: n / FPS };
}
// A film that arrives from its start: read along while it loads, and stop as soon as the wanted part is here
export async function stream(url, size, signal) {
  const stop = new AbortController(); signal?.addEventListener('abort', () => stop.abort()); const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw new Error('That film did not open. Try another one.');
  const from = r.body.getReader(), buf = new Uint8Array(Math.min(size, 40e6)); let have = 0, done = false, wake = [], bad = null;
  (async () => { try { for (;;) { const q = await from.read(); if (q.done || have + q.value.length > buf.length) { done = true; stop.abort(); break; } buf.set(q.value, have); have += q.value.length; const w = wake; wake = []; w.forEach(f => f()); } } catch (e) { bad = e; done = true; } wake.forEach(f => f()); })();
  return { source: new M.CustomSource({ getSize: () => size, prefetchProfile: 'none', read: async (a, b) => { while (have < b && !done) await new Promise(f => wake.push(f)); if (have < b && b <= size && a >= have) throw new Error('That moment is too deep in the film to reach from here. Pick an earlier one.'); return buf.slice(a, Math.min(b, have)); } }), close: () => stop.abort() };
}
export async function glance(file, pic) {
  const pics = []; let tiny = '', dur = 0; const c = new OffscreenCanvas(224, 224), x = c.getContext('2d', { alpha: false, willReadFrequently: true });
  const take = (put, w, h) => { const s = Math.min(w, h), long = Math.max(w, h), at = long / s > 1.3 ? [.33, .67] : [.5]; for (const a of at) { const o = Math.max(0, Math.min(long - s, long * a - s / 2)), k = 224 / s; put(x, -(w > h ? o : 0) * k, -(h > w ? o : 0) * k, w * k, h * k); pics.push(x.getImageData(0, 0, 224, 224).data); }
    if (!tiny) { const t = document.createElement('canvas'); t.width = 104; t.height = 185; const k = Math.max(104 / w, 185 / h); put(t.getContext('2d'), (104 - w * k) / 2, (185 - h * k) / 2, w * k, h * k); tiny = t.toDataURL('image/jpeg', .6); } };
  if (pic) { const b = await createImageBitmap(file); take((g, a, y, w, h) => g.drawImage(b, a, y, w, h), b.width, b.height); b.close(); return { pics, tiny, dur }; }
  await ears(); const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) }), v = await input.getPrimaryVideoTrack(); if (!v || !await v.canDecode()) throw new Error("This phone can't open that clip. Try another one.");
  try { const first = await v.getFirstTimestamp(), end = await v.computeDuration(); dur = end - first; for await (const s of new M.VideoSampleSink(v).samplesAtTimestamps([.5, .15, .85].sort().map(k => first + dur * k))) { if (!s) continue; take((g, a, y, w, h) => s.draw(g, a, y, w, h), v.displayWidth, v.displayHeight); s.close(); } } finally { input.dispose?.(); }
  if (!pics.length) throw new Error('That clip is empty.'); return { pics, tiny, dur };
}
export async function still(file) { const b = await createImageBitmap(file), k = Math.min(1, 2200 / Math.max(b.width, b.height)), w = Math.round(b.width * k), h = Math.round(b.height * k), c = new OffscreenCanvas(w, h); c.getContext('2d').drawImage(b, 0, 0, w, h); b.close(); return { blob: await c.convertToBlob({ type: 'image/jpeg', quality: .92 }), w, h, dur: 0, pic: 1 }; }
// Hands out the right B roll picture for every frame while the video is being made
function overlay(list, W, H) {
  let now = null, img = null, it = null, input = null; const at = t => list.find(v => t >= v.o - 1e-6 && t < v.e - 1e-6);
  const close = async () => { img?.close?.(); img = null; await it?.return?.(); it = null; input?.dispose?.(); input = null; now = null; };
  const open = async v => { await close(); now = v; if (v.pic) img = await createImageBitmap(v.blob); else { input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(v.blob) }); const tr = await input.getPrimaryVideoTrack(); v.sink = new M.VideoSampleSink(tr); it = turn(v); } };
  const turn = v => v.sink.samplesAtTimestamps((function* () { const N = v.loop ? Math.max(1, Math.round(v.dur * FPS)) : Math.ceil((v.e - v.o) * FPS) + 3; for (let i = 0; i < N; i++) yield v.loop ? (i + .5) / FPS : Math.min((i + .5) / FPS * (v.rate || 1), v.dur - .5 / FPS); })())[Symbol.asyncIterator]();
  return { at, close, draw: async (c, t) => {
    const v = at(t); if (!v) return; if (v !== now) await open(v); if (v.pic) return roll(c, W, H, img, v.w, v.h, v, t - v.o);
    let q = await it.next(); if (q.done || !q.value) { it = turn(v); q = await it.next(); } if (!q.value) return; const f = q.value.toVideoFrame(); try { roll(c, W, H, f, v.w, v.h, v, t - v.o); } finally { f.close(); q.value.close(); }
  } };
}

// The finished video stays in the page's own storage until the next one is made.
export async function lastFinished() { try { const root = await navigator.storage.getDirectory(); let best = null; for await (const [n, h] of root.entries()) if (n.startsWith('finished') && h.kind === 'file') { const f = await h.getFile(); if (f.size > 5e4 && (!best || f.lastModified > best.lastModified)) best = f; } return best && await complete(best) ? best : null; } catch { return null; } }
async function complete(f) { let at = 0; while (at + 8 <= f.size) { const v = new DataView(await f.slice(at, at + 16).arrayBuffer()); let n = v.getUint32(0); const t = String.fromCharCode(v.getUint8(4), v.getUint8(5), v.getUint8(6), v.getUint8(7)); if (t === 'moov') return true; if (n === 1 && v.byteLength >= 16) n = Number(v.getBigUint64(8)); if (n < 8) return false; at += n; } return false; }

// Still moments from the clip, read only at full pictures, so even a big file is quick.
export async function peek(clip, times, see, k = 1, exact) {
  const keys = new M.EncodedPacketSink(clip.video), sink = new M.VideoSampleSink(clip.video), c = new OffscreenCanvas((clip.h >= clip.w ? 360 : 640) * k, (clip.h >= clip.w ? 640 : 360) * k), x = c.getContext('2d', { willReadFrequently: true }), seen = new Map(), out = [];
  const box = cover(clip.w, clip.h, c.width, c.height);
  for (const t of times) {
    const k = await keys.getKeyPacket(t), at = k && !exact && Math.abs(k.timestamp - t) < 1.2 ? k.timestamp : t, id = at.toFixed(3);
    if (!seen.has(id)) { const s = await sink.getSample(at); if (s) { s.draw(x, ...box); s.close(); } seen.set(id, s ? await see(c, x, at) : null); }
    out.push(seen.get(id));
  }
  return out;
}

// Is this clip shaky? Three short looks first. Only a clip that shakes is read from start to end.
export async function shake(clip, a, b, cuts = [], tick = () => {}, signal) {
  const tall = clip.h >= clip.w, [w, h] = tall ? SMALL : [...SMALL].reverse(), c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }), box = cover(clip.w, clip.h, w, h), sink = new M.VideoSampleSink(clip.video);
  const read = async (from, to, tell) => { const L = []; let was = null, k = 0; for await (const s of sink.samples(from, to)) { signal?.throwIfAborted(); const t = s.timestamp; if (L.length && t - L.at(-1)[0] < .025) { s.close(); continue; } s.draw(x, ...box); s.close(); const g = grey(x.getImageData(0, 0, w, h).data), j = was && cuts.some(q => q > L.at(-1)[0] && q <= t); L.push([+t.toFixed(3), ...(was && !j ? slide(was, g, w, h) : [0, 0]), j ? 1 : 0]); was = g; if (tell && ++k % 12 === 0) { tick((t - from) / (to - from)); await 0; } } return calm(L); };
  const n = b - a, spots = n < 5 ? [[a, b]] : [.15, .5, .82].map(q => [a + n * q, a + n * q + 1.3]), looks = []; for (const s of spots) looks.push(size(await read(...s)).rms); looks.sort((p, q) => p - q); if (looks[looks.length >> 1] < SHAKY) return null;
  const K = await read(a, b, true), z = size(K); return z.rms < SHAKY * .8 ? null : { K, most: z.most };
}

let known; export async function knownWords() { return known ||= fetch('./words.txt').then(r => r.text()).then(t => new Set(t.split(' '))).catch(() => null); }
