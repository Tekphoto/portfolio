import { norm } from './takes.js';
// Looks at still moments of the clip: is he looking into the camera, where is his chin, and how is the light.
// Face reading: MediaPipe Face Landmarker by Google (Apache 2.0). It runs on the phone.
let lm;
export async function openEyes() {
  const V = await import('./face/vision_bundle.mjs'), at = f => new URL('./face/' + f, import.meta.url).href;
  const { bigUrl } = await import('./big.js'), [seer, mind] = await Promise.all([bigUrl('face/vision_wasm_internal.wasm', 'application/wasm'), bigUrl('face/face.task')]);
  let plain = null; try { if (!new OffscreenCanvas(4, 4).getContext('webgl2')) plain = document.createElement('canvas'); } catch { plain = document.createElement('canvas'); } // some browsers only draw this on a canvas of the page
  const make = delegate => V.FaceLandmarker.createFromOptions({ wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: seer }, { baseOptions: { modelAssetPath: mind, delegate }, runningMode: 'IMAGE', ...(plain && { canvas: plain }), numFaces: 3, minFaceDetectionConfidence: .3, minFacePresenceConfidence: .3, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
  lm = await make('CPU');
}
export function closeEyes() { lm?.close(); lm = null; }
export function readFace(canvas) {
  const r = lm.detect(canvas), F = r.faceLandmarks || [], size = f => Math.max(...f.map(q => q.y)) - Math.min(...f.map(q => q.y)), me = F.reduce((x, f, i) => x < 0 || size(f) > size(F[x]) ? i : x, -1), p = F[me]; if (!p) return null;
  const b = Object.fromEntries(r.faceBlendshapes[me].categories.map(c => [c.categoryName, c.score])), m = r.facialTransformationMatrixes[me].data;
  const side = (b.eyeLookOutLeft + b.eyeLookInRight - b.eyeLookInLeft - b.eyeLookOutRight) / 2, down = (b.eyeLookDownLeft + b.eyeLookDownRight - b.eyeLookUpLeft - b.eyeLookUpRight) / 2;
  const xs = p.map(q => q.x), ys = p.map(q => q.y);
  return { side, down, shut: (b.eyeBlinkLeft + b.eyeBlinkRight) / 2, yaw: Math.atan2(m[8], m[10]) * 57.3, pitch: Math.asin(Math.max(-1, Math.min(1, -m[9]))) * 57.3, chin: p[152].y, top: p[10].y, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}
// Is somebody else at the edge of the picture? A small face there is easy to miss, so both edges are cut out, made bigger and looked at together.
let edge; export function company(canvas) {
  const w = canvas.width, h = canvas.height; if (h < w) return lm.detect(canvas).faceLandmarks.length > 1; edge ||= new OffscreenCanvas(400, 600); const x = edge.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, 400, 600);
  for (let k = 0; k < 6; k++) x.drawImage(canvas, k % 2 ? w * .694 : 0, h * (.297 + (k >> 1) * .148), w * .306, h * .1875, k % 2 ? 200 : 20, (k >> 1) * 200, 180, 196);
  return lm.detect(edge).faceLandmarks.length > 0;
}
const mid = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
// How much each moment is "eyes on the camera", 0 to 1, judged against how he usually looks in this clip.
export function rate(faces) {
  const F = faces.filter(f => f && f.shut < .5), s = mid(F.map(f => f.side)), d = mid(F.map(f => f.down)), y = mid(F.map(f => f.yaw)), p = mid(F.map(f => f.pitch));
  return faces.map(f => !f ? 0 : f.shut > .5 ? null : Math.max(0, 1 - Math.max(0, Math.hypot((f.side - s) * 1.6, (f.down - d) * 1.1) - .22) * 1.8 - Math.max(0, Math.hypot(f.yaw - y, (f.pitch - p) * .8) - 9) / 22));
}

// Which moments to look at: a few in every take, and some across the clip for the chin and the light.
export function moments(S, dur) {
  const t = []; for (const g of S.takes || []) for (const o of g.opts) { const a = S.words[o[0]].a, b = S.words[o[o.length - 1]].b, n = Math.min(4, Math.max(1, Math.round(b - a))); for (let k = 0; k < n; k++) t.push(a + (b - a) * (k + .5) / n); }
  const live = S.words.filter(w => !w.cut), step = Math.max(.7, live.reduce((s, w) => s + w.b - w.a, 0) / 180); let due = -9; for (const w of live) if (w.a - due >= step || w.a < due) { t.push((w.a + w.b) / 2); due = w.a; } for (let k = 0; k < 10; k++) t.push(live.length ? live[Math.floor((k + .5) * live.length / 10)].a : dur * (k + .5) / 10); return t.sort((x, y) => x - y);
}
// ---------- which take stays ----------
// Only a take that says the line right can win. With a script that means at least as many of its words as any other take. Without one, the same words as his last full take, because there he fixed himself.
const bare = w => (w?.w || '').toLowerCase().replace(/[^a-z0-9]/g, ''), whole = (S, g, o) => { const z = o[o.length - 1], y = g.opts[g.pick]; return bare(S.words[z]) === bare(S.words[y[y.length - 1]]) && !(S.words[z + 1]?.auto && !S.words[z + 1].hum && S.words[z + 1].a - S.words[z].b < .8); };
const LITTLE = /^(the|a|an|and|so|but|well|now|that|just|of|to)$/, plain = t => t.map(x => norm(x)).filter(Boolean);
function shared(A, B) { let p = new Array(B.length + 1).fill(0); for (const a of A) { const q = [0]; for (let j = 1; j <= B.length; j++) q[j] = a === B[j - 1] ? p[j - 1] + 1 : Math.max(p[j], q[j - 1]); p = q; } return p[B.length]; }
function right(S, g, lines) {
  const T = g.opts.map(o => plain(o.map(i => S.words[i].w))), me = T[g.pick]; let best = null, top = 0; for (const l of lines || []) { const L = plain(l), n = shared(L, me) / Math.max(L.length, me.length * .8); if (n > top) { top = n; best = L; } }
  if (best && top > .5) { const hit = T.map(t => shared(best, t)), most = Math.max(...hit), odd = T.map((t, j) => t.length - hit[j]); return T.map((t, j) => j === g.pick || (hit[j] >= most && odd[j] <= odd[g.pick])); }
  const big = t => t.filter(x => !LITTLE.test(x)).join(' '); return T.map((t, j) => j === g.pick || (big(t) === big(me) && Math.abs(t.length - me.length) <= 1 && whole(S, g, g.opts[j])));
}
// How rough a take is: 0 is smooth. Stumbles, mumbled words, long pauses in the middle, and a voice that fades away at the end.
export function rough(S, o) {
  const w = o.map(i => S.words[i]), notes = {}; let slip = 0, soft = 0, wait = 0; for (let i = o[0]; i < o[o.length - 1]; i++) if (!o.includes(i)) slip++;
  for (let k = 0; k < w.length; k++) { if ((w[k].p ?? 1) < .5) soft++; if (k) { const d = w[k].a - w[k - 1].b, lim = /[.?!,;:]["'”’)]*$/.test(w[k - 1].w) ? .7 : .45; if (d > lim) wait += Math.min(1.2, .5 + (d - lim)); } }
  const v = w.filter(x => x.v != null).map(x => x.v), n = v.length > 7 ? 2 : 1; let fade = 0; if (v.length > 3) fade = mid(v.slice(0, -n)) - v.slice(-n).reduce((a, b) => a + b, 0) / n;
  const off = fade > 8 ? Math.min(1.2, .5 + (fade - 8) * .1) : 0; if (slip) notes.slip = slip; if (wait) notes.wait = 1; if (off) notes.fade = 1; return { score: Math.min(2.4, slip * .8) + Math.min(1.5, soft * .4) + Math.min(2, wait) + off, ...notes };
}
// The smoothest take stays. When two are about as smooth, the one with his eyes on the camera does. Otherwise the last one, as before.
export function pickBest(S, use, lines) {
  let n = 0; (S.takes || []).forEach((g, k) => {
    g.eyes = g.opts.map(o => { const a = S.words[o[0]].a - .1, b = S.words[o[o.length - 1]].b + .1, v = (S.seen || []).filter(s => s.t >= a && s.t <= b && s.r != null).map(s => s.r); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; });
    const R = g.opts.map(o => rough(S, o)), alone = o => !o.some(i => S.words[i].guest), ok = right(S, g, lines).map((x, j) => x && (alone(g.opts[j]) || !alone(g.opts[g.pick]))); g.rough = R; if (g.why === 2 && ok.filter(Boolean).length < 2) return;
    const look = j => g.eyes[j] ?? .5; let best = g.pick, why = 0; g.opts.forEach((o, j) => { if (j === best || !ok[j]) return; const d = R[best].score - R[j].score; if (d >= .5) { best = j; why = 3; } else if (d > -.3 && g.eyes[j] != null && g.eyes[best] != null && look(j) > look(best) + .35) { best = j; why = why || 1; } });
    if (best !== g.pick) { use(S, k, best); g.why = why; n++; }
  }); return n;
}

// Somebody else stepping into the picture for a moment, like a child walking up. A video that has two people in it all along is left alone.
export function guests(S, use) {
  for (const w of S.words) delete w.guest; const C = S.crowd || [], G = C.filter(t => C.some(u => u !== t && Math.abs(u - t) < 2.2)); if (!G.length || G.length > S.looks * .3) return 0;
  const near = w => G.some(t => t >= w.a - .3 && t <= w.b + .3); let n = 0; const L = []; S.words.forEach((w, i) => { if (!L.length || /[.?!]$/.test(S.words[i - 1].w) || w.a - S.words[i - 1].b > .3 || !!w.cut !== !!S.words[i - 1].cut) L.push([]); L[L.length - 1].push(i); });
  for (const l of L) if (l.some(i => near(S.words[i]))) for (const i of l) S.words[i].guest = 1;
  (S.takes || []).forEach((g, k) => { const bad = o => o.some(i => S.words[i].guest); if (!bad(g.opts[g.pick])) return; const size = g.opts[g.pick].length; let best = -1; g.opts.forEach((o, j) => { if (j !== g.pick && !bad(o) && o.length >= size * .8 && whole(S, g, o)) best = j; }); if (best >= 0) { use(S, k, best); g.why = 2; n++; } });
  return n;
}
