// Some files are kept in small packed pieces. This puts one back together, as a file in memory.
const PIECES = {"face/vision_wasm_internal.wasm": 2, "face/face.task": 1, "lib/letters.js": 1, "lib/rnnoise.mjs": 1, "lib/letters.bin": 1, "lib/ort-wasm-simd-threaded.wasm": 2, "model/see.bin": 6, "model/read0.bin": 5, "model/read1.bin": 5};
export async function big(path, type = '') {
  const got = await Promise.all(Array.from({ length: PIECES[path] }, async (_, i) => { const r = await fetch(new URL(`./${path}.${i}.gz`, import.meta.url)); if (!r.ok) throw new Error('A part of the page did not download over the network. Check your connection and try again.'); return r.arrayBuffer(); }));
  const b = await new Response(new Blob(got).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return new Blob([b], { type });
}
export const bigUrl = async (path, type) => URL.createObjectURL(await big(path, type));
