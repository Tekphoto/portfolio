// A video made from a script, with nobody on camera: when each word shows, and the quiet sound file underneath.
const long = w => { const n = w.replace(/[^a-z0-9]/gi, '').length; return .17 + .05 * Math.min(12, n) + (/\d/.test(w) ? .12 * n : 0); }, rest = w => /[.?!…]['"’”)]*$/.test(w) ? .5 : /[,;:]['"’”)]*$/.test(w) ? .22 : 0;
// Reading speed: about 140 words a minute, slower than talking, and no line is gone in under 1.4 seconds.
export function pace(lines) {
  let t = .1; const words = [];
  for (const l of lines) {
    const d = l.map((w, i) => long(w) + (rest(w) || (i === l.length - 1 ? .5 : 0))), sum = d.reduce((a, b) => a + b, 0), k = Math.max(1, 1.4 / sum);
    l.forEach((w, i) => { words.push({ w, a: +t.toFixed(3), b: +(t + d[i] * k).toFixed(3), p: 1 }); t += d[i] * k; });
  }
  if (words.length) words.at(-1).b = +(t + .5).toFixed(3); return { words, dur: t + .6 };
}
// When the phone can't listen to the voice it just made: spread the words over each breath by how long they are.
export function along(lines, at) {
  const W = lines.flat(), all = W.reduce((a, w) => a + long(w) + rest(w) * .6, 0), talk = at.reduce((a, [x, y]) => a + y - x, 0), out = []; let k = 0, left = at[0] ? at[0][1] - at[0][0] : 0, t = at[0]?.[0] || 0;
  for (const w of W) { let d = (long(w) + rest(w) * .6) / all * talk; if (left < d * .5 && k + 1 < at.length) { k++; t = at[k][0]; left = at[k][1] - at[k][0]; } out.push({ w, a: +t.toFixed(3), b: +Math.min(at[k][1], t + d).toFixed(3), p: 1 }); t += d; left -= d; } return out;
}
// Quiet, at the lowest rate that every phone plays. The length is a little random, because an edit is kept by the size of its file.
export function silence(sec) {
  const n = Math.round(sec * 8000) + Math.floor(Math.random() * 2400), b = new DataView(new ArrayBuffer(44 + n * 2)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  t(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, n * 2, true); return b.buffer;
}
