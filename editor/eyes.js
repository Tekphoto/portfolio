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
// Does this take get to the same last word as the one in use, with no fumble right after it?
const bare = w => (w?.w || '').toLowerCase().replace(/[^a-z0-9]/g, ''), whole = (S, g, o) => { const z = o[o.length - 1], y = g.opts[g.pick]; return bare(S.words[z]) === bare(S.words[y[y.length - 1]]) && !(S.words[z + 1]?.auto && !S.words[z + 1].hum && S.words[z + 1].a - S.words[z].b < .8); };
// Prefer the take with his eyes on the camera, but only over another complete take, and only when it's clearly better.
export function pickByEyes(S, use) {
  if (!S.seen?.length) return 0; let n = 0;
  S.takes.forEach((g, k) => {
    g.eyes = g.opts.map(o => { const a = S.words[o[0]].a - .1, b = S.words[o[o.length - 1]].b + .1, v = S.seen.filter(s => s.t >= a && s.t <= b && s.r != null).map(s => s.r); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; });
    const long = Math.max(...g.opts.map(o => o.length)), size = g.opts[g.pick].length; let best = g.pick;
    g.opts.forEach((o, j) => { if ((j === g.pick || whole(S, g, o)) && o.length >= Math.max(size, long * .9) - 1 && Math.abs(o.length - size) <= 2 && g.eyes[j] != null && g.eyes[g.pick] != null && g.eyes[j] > g.eyes[best] + (best === g.pick ? .35 : 0)) best = j; });
    if (best !== g.pick) { use(S, k, best); g.why = 1; n++; }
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
