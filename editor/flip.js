// Is the picture the wrong way round? Reads any lettering both ways and sees which one makes words.
export const hat = () => null;
// true: reversed. false: fine. null: no lettering seen well enough to say.
export function reversed(marks) { const a = marks.filter(Boolean).filter(m => Math.max(...m) > .6 && Math.abs(m[0] - m[1]) > .07); if (!a.length) return null; const v = a.reduce((s, m) => s + (m[1] - m[0]), 0); return Math.abs(v) / a.length < .05 ? null : v > 0; }

// ---------- any lettering ----------
let reader; async function openReader() {
  return reader ||= (async () => {
    const { big, bigUrl } = await import('./big.js'), code = await bigUrl('lib/letters.js', 'text/javascript');
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = code; s.onload = ok; s.onerror = () => no(new Error('no reader')); document.head.append(s); });
    const M = await globalThis.TesseractCore({ print() {}, printErr() {} }), data = new Uint8Array(await (await big('lib/letters.bin')).arrayBuffer());
    M.FS.writeFile('eng.traineddata', data); const api = new M.TessBaseAPI(); if (api.Init(null, 'eng', 1)) throw new Error('no reader'); api.SetVariable('tessedit_pageseg_mode', '11'); api.SetVariable('user_defined_dpi', '150'); return { M, api };
  })().catch(e => { reader = null; throw e; });
}
export function closeReader() { reader?.then(r => { r.api.End(); r.M.destroy?.(r.api); }).catch(() => {}); reader = null; }
async function score(canvas, known) { // how much real wording is there
  const { M, api } = await openReader(); M.FS.writeFile('/input', new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer())); if (api.SetImageFile(1, 0) === 1) return 0; api.Recognize(null); let s = 0;
  for (const l of api.GetTSVText(0).split('\n')) { const c = l.split('\t'); if (c.length < 12 || c[0] !== '5') continue; const p = +c[10], w = c[11].toLowerCase().replace(/[^a-z]/g, ''); if (w.length < 3) continue; if (p > 60 && known.has(w)) s += w.length * p / 100; else if (p > 92 && w.length > 4) s += w.length * .5; } return s;
}
// stills: canvases. true: reversed, false: fine, null: can't tell, so leave the picture alone.
export async function readLetters(stills, known) {
  let a = 0, b = 0; for (const c of stills) { const f = new OffscreenCanvas(c.width, c.height), x = f.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); a += await score(c, known); b += await score(f, known); if (Math.abs(a - b) > 8) break; }
  return Math.max(a, b) < 2.7 || Math.min(a, b) > Math.max(a, b) * .4 ? null : b > a;
}
