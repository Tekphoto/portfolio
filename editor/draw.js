// Draws one finished frame: the picture, then the captions. The preview and the saved video both use this.
export const LOOK = { size: .05, middle: .78, floor: .88, side: .86, hot: '#F5F01E' };
// Every font here is free to use, also for paid work (SIL Open Font License). k evens out how big each one looks.
export const FONTS = { Anton: { k: 1 }, 'Bebas Neue': { k: 1.12 }, Oswald: { k: .92, w: 700 }, Montserrat: { k: .74, w: 800 }, Poppins: { k: .76, w: 800 }, 'Archivo Black': { k: .74 }, Bangers: { k: 1.02 }, Lora: { k: .84, w: 700 } };
let type = { cap: 'Anton', ttl: 'Anton', upper: true };
export const setType = t => { type = { ...type, ...t }; };
export const face = (name, px) => `${FONTS[name]?.w || 400} ${px}px "${name}", Impact, sans-serif`;
export const loadType = t => Promise.all([...[t.cap, t.ttl].map(n => face(n, 40)), VF(40)].map(f => document.fonts.load(f).catch(() => {})));
const kc = () => FONTS[type.cap]?.k || 1, kt = () => FONTS[type.ttl]?.k || 1, font = px => face(type.cap, px), tfont = px => face(type.ttl, px);
const VF = px => `700 ${px}px RC, "Roboto Condensed", sans-serif`;
let mc; export function measure(H) { mc ||= new OffscreenCanvas(8, 8).getContext('2d'); mc.font = font(H * LOOK.size * kc()); return t => mc.measureText(t).width; }
export function caption(c, W, H, pages, t, middle = LOOK.middle) {
  let lo = 0, hi = pages.length - 1, pg = null;
  while (lo <= hi) { const m = lo + hi >> 1; if (pages[m].o <= t + 1e-4) { pg = pages[m]; lo = m + 1; } else hi = m - 1; }
  if (!pg || t >= pg.e) return;
  let on = -1; for (const r of pg.rows) for (const w of r) if (w.o <= t + 1e-4) on = w.i;
  const px = H * LOOK.size * kc(), lh = H * LOOK.size * 1.2;
  c.save(); c.font = font(px); c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round';
  const wide = Math.max(...pg.rows.map(r => c.measureText(r.map(w => w.t).join(' ')).width)), k = Math.min(1, W * LOOK.side / wide);
  const h = pg.rows.length * lh * k, mid = Math.min(H * middle, H * LOOK.floor - h / 2);
  c.translate(W / 2, mid); c.scale(k, k);
  const gap = c.measureText(' ').width;
  pg.rows.forEach((r, i) => {
    let x = -c.measureText(r.map(w => w.t).join(' ')).width / 2; const y = (i - (pg.rows.length - 1) / 2) * lh;
    for (const w of r) {
      c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = px * .16; c.shadowOffsetY = px * .05;
      c.strokeStyle = '#000'; c.lineWidth = px * .1; c.strokeText(w.t, x, y);
      c.shadowColor = 'rgba(245,240,30,.35)'; c.shadowBlur = px * .1; c.shadowOffsetY = 0;
      c.fillStyle = w.i === on ? LOOK.hot : '#fff'; c.fillText(w.t, x, y);
      x += c.measureText(w.t).width + gap;
    }
  });
  c.restore();
}
// Fill the frame without stretching.
export function cover(sw, sh, W, H) { const k = Math.max(W / sw, H / sh), w = sw * k, h = sh * k; return [(W - w) / 2, (H - h) / 2, w, h]; }

// One B roll picture. It fills the screen, or shows whole over a soft copy of itself. A still photo drifts closer, so it never looks frozen.
let soft; export function roll(c, W, H, src, w, h, v, t) {
  c.save(); c.imageSmoothingQuality = 'high'; const z = v.pic ? 1 + .07 * Math.max(0, Math.min(1, t / Math.max(1, v.e - v.o))) : v.still && t > v.still ? 1 + Math.min(.12, .02 * (t - v.still)) : 1;
  if (v.fit === 'all') { soft ||= document.createElement('canvas'); soft.width = 27; soft.height = Math.round(27 * H / W); const x = soft.getContext('2d'); x.drawImage(src, ...cover(w, h, soft.width, soft.height)); c.drawImage(soft, 0, 0, W, H); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H); const k = Math.min(W / w, H / h) * z; c.drawImage(src, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); }
  else { const [x, y, a, b] = cover(w, h, W * z, H * z); c.drawImage(src, x - W * (z - 1) / 2, y - H * (z - 1) / 2, a, b); }
  c.restore();
}

// The opening title: each line bursts in huge and see through, slides across, then drops into place at the top left. Gone at 3.2 seconds.
export const TITLE = 3.2;
const ease = x => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3, mix = (a, b, k) => a + (b - a) * k;
export function halves(t) { const w = t.toUpperCase().replace(/["“”]/g, '').replace(/[.,;:]+$/, '').split(/\s+/).filter(Boolean); if (w.length < 3) return [w.join(' ')]; let b = 1, bd = 1e9; for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(' ').length * .95 - w.slice(i).join(' ').length); if (d < bd) { bd = d; b = i; } } return [w.slice(0, b).join(' '), w.slice(b).join(' ')]; }
let tiny; function word(c, s, x, y, px, alpha, blocky) { // baseline at y
  c.save(); c.globalAlpha = alpha; c.font = tfont(px); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  if (blocky > 1) { const w = Math.ceil(c.canvas.width / blocky), h = Math.ceil(px * 1.3 / blocky); tiny ||= new OffscreenCanvas(8, 8); tiny.width = w; tiny.height = h; const t = tiny.getContext('2d'); t.font = tfont(px / blocky); t.fillStyle = '#fff'; t.fillText(s, x / blocky, px / blocky); c.imageSmoothingEnabled = false; c.drawImage(tiny, 0, 0, w, h, 0, y - px, w * blocky, h * blocky); }
  else { c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = px * .1; c.shadowOffsetY = px * .03; c.fillStyle = '#fff'; c.fillText(s, x, y); }
  c.restore();
}
export function title(c, W, H, text, t) {
  if (!text || t >= TITLE) return; const L = halves(text), u = W / 1080, x0 = 90 * u, room = W * .8; c.save(); c.font = tfont(100);
  const px = L.map((s, i) => Math.min((i ? 172 : 150) * u * kt(), room / c.measureText(s).width * 100)); let y = 40 * H / 1920;
  L.forEach((s, i) => {
    y += px[i] * 1.18; const st = i * .9, k = t - st; if (k < 0) return; const big = 640 * kt() * H / 1920 * (L.length > 1 || s.length < 14 ? 1 : .8), wide = c.measureText(s).width / 100 * big;
    const slide = ease(k / .62), drop = ease((k - .58) / .32), size = mix(big, px[i], drop), x = mix(mix(W * .06, Math.min(W * .06, W * .94 - wide), slide), x0, drop), by = mix(H * .47, y, drop);
    word(c, s, x, by, size, k < .3 ? .35 + .65 * k / .3 : 1, k < .3 ? Math.max(1, Math.round((1 - k / .3) * 14 * u)) : 1);
    if (k < .24) { word(c, s, x + 26 * u, by - 14 * u, size, .22, 6); word(c, s, x - 22 * u, by + 18 * u, size, .18, 6); }
  }); c.restore();
}

// The verse reference at the top while he reads it: bold white letters between two thin bars, and a line under them that fills up as he goes.
// Sizes and places were measured on finished videos, on a picture 1080 wide. "room" is how far down the top of his head is, when that is known.
export const VERSE = { y: 224, top: 150, end: 327, px: 113, bar: 6, tall: 150, gap: 47, line: 500 };
export function verse(c, W, H, list, t, move = 0, room = 0) {
  const v = list?.find(v => t >= v.o - 1e-4 && t < v.e); if (!v) return; const u = Math.min(W, H) / 1080 * (W > H ? .8 : 1), top0 = 96, tall = VERSE.end - VERSE.top;
  let k = 1, top = VERSE.top; if (room && W < H) { const low = room * 1920 - 14; if (low < VERSE.end) { top = Math.max(top0, low - tall); k = Math.max(.72, Math.min(1, (low - top) / tall)); } } top = Math.max(40, top + move * 1920);
  const fade = Math.min(1, (t - v.o) / .17 + .1, (v.e - t) / .17), at = Math.max(0, Math.min(1, (t - v.o) / (v.e - v.o)));
  c.save(); c.globalAlpha = Math.max(0, fade); c.font = VF(VERSE.px); const w = c.measureText(v.text).width; k = Math.min(k, (W / u * .94) / (w + 2 * VERSE.gap + 12));
  c.translate(W / 2, top * u); c.scale(u * k, u * k); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(0,0,0,.9)'; c.fillStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 9; c.strokeText(v.text, 3, 109); c.strokeText(v.text, 0, 106); c.fillStyle = '#fff'; c.fillText(v.text, 0, 106);
  c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 5 * u; const x = w / 2 + VERSE.gap - 4; c.fillRect(-x - VERSE.bar, 0, VERSE.bar, VERSE.tall); c.fillRect(x, 0, VERSE.bar, VERSE.tall);
  c.fillStyle = '#FFE900'; c.fillRect(-VERSE.line / 2, 172, VERSE.line * at, VERSE.bar); c.restore();
}
