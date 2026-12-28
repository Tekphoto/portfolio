// Runs the voice away from the screen. Voice model: Kokoro 82M (Apache 2.0).
import * as ort from './lib/ort.wasm.min.mjs';
import { pointer } from './asr.js';
import { big } from './big.js';
let s;
onmessage = async ({ data: d }) => {
  try {
    if (d.open) {
      ort.env.wasm.wasmPaths = d.wasm; ort.env.wasm.wasmBinary = await (await big('lib/ort-wasm-simd-threaded.wasm')).arrayBuffer(); ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
      s = await ort.InferenceSession.create(pointer(d.open), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableMemPattern: false, enableCpuMemArena: false, externalData: [{ path: 'speech', data: d.open }] }); return postMessage({ ready: 1 });
    }
    const r = await s.run({ tokens: new ort.Tensor('int64', BigInt64Array.from(d.ids, BigInt), [1, d.ids.length]), style: new ort.Tensor('float32', d.style, [1, 256]), speed: new ort.Tensor('float32', new Float32Array([d.speed || 1]), [1]) }), a = r.audio.data.slice();
    postMessage({ id: d.id, a }, [a.buffer]);
  } catch (e) { postMessage({ id: d.id, error: String(e && e.message || e) }); }
};
