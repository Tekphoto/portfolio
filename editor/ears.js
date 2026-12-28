// Reads the sound of a video or a recording on phones whose browser can't do it (iPhones on iOS 18).
// Uses FFmpeg's own AAC, MP3 and Opus readers (LGPL 2.1), built small for the web. Newer phones never load this.
import * as M from './lib/mediabunny.min.mjs';
import make from './lib/ears.mjs';
const KIND = { aac: 0, mp3: 1, opus: 2 }; let W;
class Ears extends M.CustomAudioDecoder {
  static supports(codec) { return codec in KIND; }
  async init() {
    W ||= await make(); const c = this.config, d = c.description, x = d ? (ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d)) : new Uint8Array(0);
    let e = 0; if (x.length) { e = W._ear_room(x.length); W.HEAPU8.set(x, e); }
    this.k = W._ear_open(KIND[this.codec], e, x.length, c.sampleRate, c.numberOfChannels); if (!this.k) throw new Error("This phone can't read the sound of that file. Try a clip from your phone's own camera."); this.bad = 0;
  }
  decode(p) {
    const n = p.data.length, b = W._ear_room(n); W.HEAPU8.set(p.data, b); const r = W._ear_send(this.k, b, n); W._ear_free(b);
    // one broken bit of sound is skipped, a file that is broken all through is reported
    if (r < 0) { if (++this.bad > 50) throw new Error("This phone can't read the sound of that file. Try a clip from your phone's own camera."); return; }
    for (let q, t = p.timestamp; (q = W._ear_next(this.k)) > 0;) {
      if (!this.on) { this.on = 1; if (this.codec === 'opus') t += Math.max(0, p.duration - q / W._ear_rate(this.k)); } // the reader drops the empty start of an Opus file
      this.bad = 0; const C = W._ear_channels(this.k), rate = W._ear_rate(this.k), d = new Float32Array(q * C);
      for (let c = 0; c < C; c++) { const o = W._ear_plane(this.k, c) >> 2; d.set(W.HEAPF32.subarray(o, o + q), c * q); }
      this.onSample(new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: C, sampleRate: rate, timestamp: t })); t += q / rate;
    }
  }
  flush() { W._ear_flush(this.k); }
  close() { if (this.k) W._ear_close(this.k); this.k = 0; }
}
let on; export function lendEars() { if (!on) { on = 1; M.registerDecoder(Ears); } }
