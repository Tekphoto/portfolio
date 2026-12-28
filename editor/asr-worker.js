// Runs the speech model away from the screen, so the page stays smooth.
import { open, hear } from './asr.js';
let model;
onmessage = async ({ data: d }) => {
  try {
    if (d.open) { model = await open(d.open, d.tokens, d.wasm, 1, d.lean); postMessage({ ready: 1 }); }
    else postMessage({ id: d.id, words: await hear(model, d.pcm) });
  } catch (e) { postMessage({ id: d.id, error: String(e && e.message || e) }); }
};
