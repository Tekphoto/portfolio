// Opens a clip, hears it, and saves the finished mp4. Everything happens on the phone.
import * as M from './lib/mediabunny.min.mjs';
import { R, FPS, loudness, chunks, snap, brand, spell, length, relisten, recheck } from './plan.js';
import { caption, title, verse, cover, setType, loadType } from './draw.js';
import { makeGrader } from './grade.js';
import { cleanVoice, lufs } from './voice.js';
import { under } from './music.js';

export async function openClip(file) {
  const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) });
  const video = await input.getPrimaryVideoTrack(), audio = await input.getPrimaryAudioTrack();
  if (!video) throw new Error('That file has no picture in it. Please pick a video.');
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
  const all = new Uint8Array(total); let o = 0; for (const b of got) { all.set(new Uint8Array(b), o); o += b.byteLength; }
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
        worker.postMessage({ open: m.all, tokens: m.tokens, wasm }, [m.all.buffer]); // handed over, not copied: 130 MB matters on a phone
      });
    } catch (e) { // some views don't allow a second worker: listen on the page itself, a bit less smooth
      console.warn('listening on the page', e.message); worker?.terminate();
      if (!m.all.byteLength) m = await speechModel(tick); const A = await import('./asr.js'), model = await A.open(m.all, m.tokens, wasm, 1);
      worker = { terminate() { model.s.release?.(); }, postMessage({ id, pcm }) { setTimeout(() => A.hear(model, pcm).then(w => wait.get(id)[0](w), x => wait.get(id)[1](x)), 30); } };
    }
  })().catch(e => { started = null; throw e; });
}
export function stopWorker() { worker?.terminate(); worker = started = null; }
export async function listen(clip, pcm, tick, heard = { k: 0, words: [] }, noted = () => {}, names = []) {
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
  try { fix = await recheck(await relisten(fix, db, dur, ask, real), dur, ask, real); } catch (e) { console.warn('one listen only', e.message); }
  stopWorker(); // give the memory back before any video work
  return spell(brand(snap(fix, db, dur), real), names, real).map(w => ({ ...(w.hum ? { hum: 1 } : {}), w: w.w, a: +w.a.toFixed(3), b: +w.b.toFixed(3), p: +w.p.toFixed(2) }));
}

export function frameSize(clip) { return clip.h >= clip.w ? [1080, 1920] : [1920, 1080]; }
export async function save(clip, P, pages, opt, tick, signal) {
  const [W, H] = frameSize(clip), total = length(P), frames = Math.round(total * FPS), canvas = new OffscreenCanvas(W, H), c = canvas.getContext('2d', { alpha: false });
  if (opt.type) { setType(opt.type); await loadType(opt.type); }
  let gl = opt.grade && new OffscreenCanvas(W, H), grade = gl && makeGrader(gl);
  if (gl && !grade && globalThis.document) { gl = document.createElement('canvas'); gl.width = W; gl.height = H; grade = makeGrader(gl); } // some browsers only do color on a canvas of the page
  let handle, target; const name = `finished ${Date.now()}.mp4`;
  try { const root = await navigator.storage.getDirectory(); for await (const old of root.keys()) if (old.startsWith('finished')) await root.removeEntry(old).catch(() => {}); handle = await root.getFileHandle(name, { create: true }); target = new M.StreamTarget(await handle.createWritable(), { chunked: true, chunkSize: 4 << 20 }); }
  catch { handle = null; target = new M.BufferTarget(); }
  const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: false }), target });
  const vs = new M.CanvasSource(canvas, { codec: 'avc', bitrate: 10e6, keyFrameInterval: 2, latencyMode: 'quality' }); out.addVideoTrack(vs, { frameRate: FPS });
  let as, ch = 1; const bed = opt.music ? await opt.music.get(frames * 1600) : null;
  if (clip.audio || bed) {
    if (!await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 })) {
      globalThis[Symbol.for('@mediabunny/aac-encoder:workerUrl')] = new URL('./lib/mediabunny-aac-encoder.worker.js', import.meta.url).href;
      (await import('./lib/mediabunny-aac-encoder.min.mjs')).registerAacEncoder();
    }
    ch = 2; as = new M.AudioSampleSource({ codec: 'aac', bitrate: 192000 }); out.addAudioTrack(as);
  }
  try {
    await out.start();
    const sink = clip.audio && new M.AudioSampleSink(clip.audio);
    const sound = async () => {
      if (!sink && !bed) return; const send = async (X, n) => { for (let a = 0; a < n; a += 48000) { const m = Math.min(48000, n - a), d = new Float32Array(m * 2); d.set(X[0].subarray(a, a + m)); d.set(X[1].subarray(a, a + m), m); const s = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48000, timestamp: a / 48000 }); await as.add(s); s.close(); } };
      const raw = bed && !(opt.voice && sink) ? [new Float32Array(frames * 1600), new Float32Array(frames * 1600)] : null;
      const voice = opt.voice && sink ? new Float32Array(frames * 1600) : null;
      if (sink) for (const p of P) {
        signal.throwIfAborted(); let n = p.n * 48000 / FPS; const L = [new Float32Array(n), new Float32Array(n)]; let run = [], at = 0, len = 0, rate = 0;
        const put = () => { if (!len) return; const o = Math.round((at - p.s) * 48000); for (let k = 0; k < 2; k++) { const x = new Float32Array(len); let q = 0; for (const r of run) { x.set(r[Math.min(k, r.length - 1)], q); q += r[0].length; } const y = resample(x, rate, 48000); for (let i = Math.max(0, -o); i < y.length && o + i < n; i++) L[k][o + i] = y[i]; } run = []; len = 0; };
        // read a touch either side so the ends of each piece are whole
        for await (const s of sink.samples(Math.max(0, p.s - .05), p.e + .08)) { if (!len) { at = s.timestamp; rate = s.sampleRate; } const pl = planes(s); run.push(pl.length > 2 ? [pl[0], pl[1]] : pl); len += s.numberOfFrames; s.close(); if (len > rate * 30) put(); }
        put();
        const f = Math.min(288, n >> 1); for (const x of L) for (let i = 0; i < f; i++) { const g = .5 - .5 * Math.cos(Math.PI * i / f); x[i] *= g; x[n - 1 - i] *= g; }
        if (voice) { for (let i = 0; i < n; i++) voice[p.f * 1600 + i] = (L[0][i] + L[1][i]) / 2; continue; }
        if (raw) { for (let k = 0; k < 2; k++) raw[k].set(L[k], p.f * 1600); continue; }
        for (let a = 0; a < n; a += 48000) { const m = Math.min(48000, n - a), d = new Float32Array(m * 2); d.set(L[0].subarray(a, a + m)); d.set(L[1].subarray(a, a + m), m); const s = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48000, timestamp: p.o + a / 48000 }); await as.add(s); s.close(); }
      }
      if (voice) {
        await cleanVoice(voice, () => signal.throwIfAborted());
        if (bed) { const X = [voice, Float32Array.from(voice)]; under(X, bed, opt.music.gain); await send(X, voice.length); } else for (let a = 0; a < voice.length; a += 48000) { const m = Math.min(48000, voice.length - a), d = new Float32Array(m * 2); d.set(voice.subarray(a, a + m)); d.set(voice.subarray(a, a + m), m); const s = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48000, timestamp: a / 48000 }); await as.add(s); s.close(); }
      }
      // without the voice cleanup the music follows how loud he really is
      if (raw) { const l = sink ? lufs(raw[0]) : -19; under(raw, bed, opt.music.gain * (sink ? Math.min(2, 10 ** ((Math.max(-45, l) + 19) / 20)) : 1)); await send(raw, raw[0].length); }
      as.close();
    };
    const picture = async () => {
      const want = (function* () { for (const p of P) for (let k = 0; k < p.n; k++) yield p.s + (k + .5) / FPS; })();
      const when = typeof opt.grade === 'function' ? P.flatMap(p => Array.from({ length: p.n }, (_, k) => p.s + (k + .5) / FPS)) : null, light = when ? k => opt.grade(when[k]) : () => opt.grade;
      const box = cover(clip.w, clip.h, W, H); let n = 0, drawn = false;
      for await (const s of new M.VideoSampleSink(clip.video).samplesAtTimestamps(want)) {
        signal.throwIfAborted();
        if (s) { s.draw(c, ...box); s.close(); drawn = true; if (grade) { grade(canvas, W, H, light(n)); c.drawImage(gl, 0, 0); } } else if (!drawn) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); }
        if (opt.title) title(c, W, H, opt.title, n / FPS);
        if (opt.verses?.length) verse(c, W, H, opt.verses, n / FPS, opt.verseMove, opt.room);
        if (opt.captions) caption(c, W, H, pages, n / FPS, opt.middle);
        await vs.add(n / FPS, 1 / FPS); n++; if (n % 10 === 0) tick(n / frames, canvas);
      }
      vs.close();
    };
    await Promise.all([sound(), picture()]);
    await out.finalize();
  } catch (e) { await out.cancel().catch(() => {}); throw e; }
  return handle ? await handle.getFile() : new Blob([target.buffer], { type: 'video/mp4' });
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

let known; export async function knownWords() { return known ||= fetch('./words.txt').then(r => r.text()).then(t => new Set(t.split(' '))).catch(() => null); }
