// The film grade: opens up flat log footage, evens the light, then a warm, soft film look. The preview and the saved video share it.
// The warm look: soft contrast, quiet shadows, cream brights.
const WARM = [[.0, .0, .0], [.024, .028, .021], [.05, .062, .05], [.112, .12, .106], [.17, .179, .164], [.262, .267, .25], [.385, .384, .35], [.546, .518, .466], [.725, .66, .588], [.838, .76, .69], [.972, .885, .8]];
// The moody look: darker, muted skin, a little green in the shadows. It adds no color of its own, so a colored light keeps its color and a plain wall stays plain.
const MOODY = [[0.027, 0.03, 0.027], [0.038, 0.049, 0.04], [0.056, 0.077, 0.06], [0.092, 0.116, 0.097], [0.117, 0.138, 0.122], [0.153, 0.174, 0.157], [0.217, 0.232, 0.214], [0.339, 0.339, 0.319], [0.509, 0.5, 0.466], [0.608, 0.59, 0.546], [0.736, 0.704, 0.653]];
// The soft look: like light from a window late in the day. Lifted shadows, less contrast, colors held back, a little gold on the skin.
const SOFT = [[.056, .05, .044], [.088, .081, .072], [.122, .114, .102], [.192, .182, .163], [.237, .225, .203], [.303, .289, .26], [.401, .383, .345], [.551, .53, .477], [.735, .713, .651], [.845, .821, .757], [.955, .93, .869]];
const MUTE = .18; // how much color the soft look holds back
const WARMTH = .74; // how much of the warm look goes on
const VS = `#version 300 es
in vec2 p;out vec2 u;uniform float flip;void main(){u=vec2(flip>0.?1.-p.x:p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler3D;in vec2 u;out vec4 o;uniform sampler2D t;uniform sampler3D lut;uniform vec4 crop,glow;uniform vec3 gain;uniform vec3 cv[11],spot;uniform float log_,film,lutN,aspect,sat,lift,haze,deep,mute,expo,con;
const float X[11]=float[11](0.,.04,.08,.155,.2,.265,.36,.515,.72,.85,1.);
float L(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 open(vec3 x){return mix((x-.0929)/6.025,(pow(vec3(10.),3.89616*x-2.27752)-.0108)/.9892,step(.14,x));}
void main(){
 vec3 c=texture(t,crop.xy+u*crop.zw).rgb;
 if(log_>1.5){float n=lutN;c=texture(lut,c*(n-1.)/n+.5/n).rgb;c=pow(pow(c,vec3(2.2))*gain,vec3(1./2.2));}
 else if(log_>.5){c=max(open(c),0.)*gain;float y=L(c);c=max(mix(vec3(y),c,mix(.7,sat,smoothstep(.01,.1,y))),0.);c=c/(c+.155)*1.019;}
 else {c=max(c-haze,0.)/(1.-haze);c=pow(c,vec3(2.2))*gain;float m=spot.z>0.?1.-smoothstep(spot.z*.75,spot.z*2.6,length((u-spot.xy)*vec2(aspect,.8))):1.,q=lift<1.?lift:1.+(lift-1.)*mix(.3,1.,m),y=max(L(c),1e-4),z=y*q/(1.+y*(q-1.));c*=z/y;z=max(c.r,max(c.g,c.b));if(z>1.)c=mix(c,vec3(1.),min(1.,(z-1.)*1.2));y=L(c);c=pow(max(mix(vec3(y),c,mix(.62,sat,smoothstep(.015,.13,y)*mix(.7,1.,m))),0.),vec3(1./2.2));}
 c=clamp(c,0.,1.);
 if(glow.w>0.){float d=length((u-glow.xy)*vec2(aspect*1.15,1.))/glow.z,k=1.+glow.w*(1.-smoothstep(.35,2.1,d));vec3 l=pow(c,vec3(2.2));float y0=max(L(l),1e-4),z0=y0*k/(1.+y0*(k-1.));l*=z0/y0;float m1=max(l.r,max(l.g,l.b));if(m1>1.)l=mix(l,vec3(1.),min(1.,(m1-1.)*1.2));c=pow(clamp(l,0.,1.),vec3(1./2.2));} // a soft lamp on the face: light only, the color of the skin stays
 if(mute>0.){c=mix(vec3(L(c)),c,1.-mute);}
 if(deep>0.){vec3 b0=c;float m0=max(c.r,max(c.g,c.b)),s0=m0>0.?(m0-min(c.r,min(c.g,c.b)))/m0:0.;c=clamp(mix(vec3(L(c)),c,mix(.92,1.14,smoothstep(.38,.62,s0))),0.,1.);c=mix(b0,c,deep);}
 float y=L(c);vec3 x=clamp(mix(vec3(y),c,1.03),0.,1.),f;       // warm look: deep green shadows, cream brights
 for(int k=0;k<3;k++){float v=x[k];int j=0;for(int i=0;i<10;i++)if(v>=X[i])j=i;f[k]=mix(cv[j][k],cv[j+1][k],(v-X[j])/(X[j+1]-X[j]));}
 c=mix(c,f,film);
 if(expo!=0.){float k1=pow(2.,expo*1.5);vec3 l=pow(max(c,0.),vec3(2.2));float y1=max(L(l),1e-5);l*=k1/(1.+y1*(k1-1.));float m2=max(l.r,max(l.g,l.b));if(m2>1.)l=mix(l,vec3(1.),min(1.,(m2-1.)*1.2));c=pow(clamp(l,0.,1.),vec3(1./2.2));} // his own light: bright spots ease off instead of burning out
 if(con!=0.){float y2=clamp(L(c),1e-4,1.),P=.36;if(con>0.){float e1=1.+con*.9,z2=y2<P?P*pow(y2/P,e1):1.-(1.-P)*pow((1.-y2)/(1.-P),e1);c=mix(c*(z2/y2),c+(z2-y2),smoothstep(P*.6,P*1.4,y2));}else c+=(P-y2)*(-con)*.55;c=clamp(c,0.,1.);}
 o=vec4(c,1.);}`;
export function makeGrader(canvas) {
  const g = canvas.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true, alpha: false }); if (!g) return null;
  const sh = (k, s) => { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
  const pr = g.createProgram(); g.attachShader(pr, sh(g.VERTEX_SHADER, VS)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(pr); g.useProgram(pr);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); const a = g.getAttribLocation(pr, 'p'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const U = n => g.getUniformLocation(pr, n), set = (T, t) => { g.texParameteri(T, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(T, g.TEXTURE_MAG_FILTER, g.LINEAR); for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T, ...(t ? [g.TEXTURE_WRAP_R] : [])]) g.texParameteri(T, w, g.CLAMP_TO_EDGE); };
  const tx = g.createTexture(), t3 = g.createTexture(); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_3D, t3); set(g.TEXTURE_3D, 1); g.texImage3D(g.TEXTURE_3D, 0, g.RGBA8, 1, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tx); set(g.TEXTURE_2D); g.uniform1i(U('t'), 0); g.uniform1i(U('lut'), 1);
  g.uniform3fv(U('cv'), WARM.flat()); let had = null, N = 1, curve = 1; const loc = Object.fromEntries(['flip', 'crop', 'gain', 'log_', 'film', 'lutN', 'aspect', 'sat', 'lift', 'spot', 'haze', 'deep', 'mute', 'glow', 'expo', 'con'].map(n => [n, U(n)]));
  return (src, sw, sh2, look) => {
    const W = canvas.width, H = canvas.height, k = Math.max(W / sw, H / sh2), cw = W / k / sw, ch = H / k / sh2; g.viewport(0, 0, W, H);
    if (look.lut && look.lut !== had) { had = look.lut; N = had.n; g.activeTexture(g.TEXTURE1); g.texImage3D(g.TEXTURE_3D, 0, g.RGBA8, N, N, N, 0, g.RGBA, g.UNSIGNED_BYTE, had.data); g.activeTexture(g.TEXTURE0); }
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
    g.uniform1f(loc.flip, look.flip ? 1 : 0); const fr = look.frame, fz = fr ? fr.z : 1; g.uniform4f(loc.crop, (1 - cw) / 2 + (fr ? fr.x * cw : 0), (1 - ch) / 2 + (fr ? fr.y * ch : 0), cw / fz, ch / fz); g.uniform3fv(loc.gain, look.gain || [1, 1, 1]); g.uniform1f(loc.log_, look.log ? (look.lut ? 2 : 1) : 0); g.uniform1f(loc.lutN, N); const kind = look.film || 0, much = kind ? look.much ?? 1 : 0; if (kind && kind !== curve) { curve = kind; g.uniform3fv(U('cv'), (kind === 3 ? SOFT : kind === 2 ? MOODY : WARM).flat()); } g.uniform1f(loc.film, much * (kind === 1 ? WARMTH : 1)); g.uniform1f(loc.deep, kind === 2 ? much : 0); g.uniform1f(loc.mute, kind === 3 ? MUTE * much : 0); g.uniform4f(loc.glow, ...(look.glow || [0, 0, 1, 0])); g.uniform1f(loc.haze, look.haze || 0); g.uniform1f(loc.expo, look.expo || 0); g.uniform1f(loc.con, look.con || 0); g.uniform1f(loc.aspect, W / H); g.uniform1f(loc.sat, look.sat || 1); g.uniform1f(loc.lift, look.lift || 1); g.uniform3fv(loc.spot, look.spot || [0, 0, 0]); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  };
}
// ---------- reading the light ----------
const open = x => x < .14 ? (x - .0929) / 6.025 : (10 ** (3.89616 * x - 2.27752) - .0108) / .9892, lum = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
// a tiny fingerprint of where he is, to notice when the place changes
let dot; export function signature(canvas) { dot ||= new OffscreenCanvas(6, 10); const x = dot.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, 0, 0, 6, 10); const d = x.getImageData(0, 0, 6, 10).data, o = []; for (let i = 0; i < 240; i++) if (i % 4 < 3) o.push(d[i] / 255); return o; }
export const differ = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i++) { const x = (i / 3 | 0) % 6, y = i / 18 | 0; if (x > 1 && x < 4 && y > 2) continue; s += Math.abs(a[i] - b[i]); n++; } return s / n; };
export function readLight(ctx, face, step = 9) { // small numbers from one still
  const { width: w, height: h } = ctx.canvas, d = ctx.getImageData(0, 0, w, h).data, px = []; let fc = [];
  for (let y = 4; y < h; y += step) for (let x = 4; x < w; x += step) { const i = (y * w + x) * 4, p = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; px.push(p); if (face) { const b = face.box, u = x / w, v = y / h; if (u > b[0] + .2 * (b[2] - b[0]) && u < b[2] - .2 * (b[2] - b[0]) && v > b[1] + .3 * (b[3] - b[1]) && v < b[3] - .15 * (b[3] - b[1])) fc.push(p); } }
  return { px, face: fc, box: face?.box };
}
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))] ?? 0; };
// How much extra light the face gets: a good deal when it is about as bright as what is around it, nothing when it already stands out or is bright. At most a little over half a stop, so every skin keeps its own tone.
const lampOf = (face, around) => +(.72 * Math.max(0, Math.min(1, (3 - face / Math.max(.01, around)) / 2)) * Math.max(0, Math.min(1, (.4 - face) / .16))).toFixed(3);
export function decide(stills, forced, lut) { // forced: 'log', 'normal' or undefined for "work it out"
  const all = stills.flatMap(s => s.px), face = stills.flatMap(s => s.face); if (!all.length) return { log: false, gain: [1, 1, 1], sat: 1 };
  const Y = all.map(p => lum(...p)), S = all.map(p => { const m = Math.max(...p); return m ? (m - Math.min(...p)) / m : 0; }), lo = q(Y, .006), hi = q(Y, .985), sat = S.reduce((a, b) => a + b, 0) / S.length;
  const flat = lo > .08 && hi < .9 && sat < .36, log = lut ? (forced ? forced === 'log' : flat) : forced === 'normal' ? false : flat || (forced === 'log' && hi < .93); // a picture with real white in it was never strong log, so the strong log curve would only burn it
  const haze = log ? 0 : +Math.max(0, Math.min(.2, (lo - .05) * .85)).toFixed(3); // a milky picture: put the blacks back
  const B = stills.map(s => s.box).filter(Boolean), md = f => +q(B.map(f), .5).toFixed(3), spot = B.length ? [md(b => (b[0] + b[2]) / 2), md(b => (b[1] + b[3]) / 2), md(b => b[3] - b[1])] : [0, 0, 0];
  const cube = p => { const n = lut.n, f = p.map(v => Math.round(Math.max(0, Math.min(1, v)) * (n - 1))), i = (f[2] * n * n + f[1] * n + f[0]) * 4; return [0, 1, 2].map(k => (lut.data[i + k] / 255) ** 2.2); };
  const lin = p => log ? (lut ? cube(p) : p.map(v => Math.max(0, open(v)))) : p.map(v => (Math.max(0, v - haze) / (1 - haze)) ** 2.2), A = all.map(lin), F = face.map(lin);
  // white balance: a gentle nudge from the greyest mid tones, never a full push
  const q1 = q(A.map(a => lum(...a)), .25), g = A.filter(p => { const m = Math.max(...p), n = Math.min(...p), y = lum(...p); return m > 0 && (m - n) / m < (log ? .3 : .38) && y > q1; }), av = k => g.reduce((s, p) => s + p[k], 0) / (g.length || 1);
  let wb = [1, 1, 1]; if (g.length > all.length * .04) { const m = [av(0), av(1), av(2)], y = lum(...m); wb = m.map(v => Math.max(.86, Math.min(1.16, (y / v) ** (log ? .6 : .4)))); }
  const at = F.length > 20 ? q(F.map(p => lum(...p)), .5) : q(A.map(p => lum(...p)), .5) * 1.25;
  if (F.length > 20) { const m = [0, 1, 2].map(k => F.reduce((s, p) => s + p[k] * wb[k], 0) / F.length), gr = m[1] / ((m[0] + m[2]) / 2); wb[1] *= Math.max(.84, Math.min(1.05, (.86 / gr) ** .8)); } // skin that leans green gets pulled back
  if (!log) { // brighten a dark face with a curve that leaves the bright window alone, and bring a face that is too bright back down
    const now = Math.max(.004, at), top = F.length > 20 ? q(F.map(p => lum(...p)), .9) : 0, dim = now < .05 ? .2 : .165, want = now < dim ? dim : Math.min(now, .34, now * Math.min(1, (.62 / Math.max(.01, top)) ** .8)), lift = Math.max(.35, Math.min(6, (want * (1 - now)) / (now * (1 - want))));
    const fs = F.length ? q(F.map(p => { const m = Math.max(...p), n = Math.min(...p); return m ? (m ** .4545 - n ** .4545) / m ** .4545 : 0; }), .5) : .32;
    const up = (y, k) => y * k / (1 + y * (k - 1)), fy = up(now, lift), by = up(Math.max(.004, q(A.map(p => lum(...p)), .5)), 1 + (lift - 1) * .3), lamp = F.length > 20 ? lampOf(fy, by) : 0;
    return { log, lamp, gain: wb.map(v => +v.toFixed(4)), lift: +lift.toFixed(3), sat: +Math.max(.95, Math.min(1.18, .33 / Math.max(.12, fs))).toFixed(3), flat, spot, haze };
  }
  const want = lut ? .27 : .2; let e = (want / Math.max(.002, at)) ** .92; e = Math.max(.3, Math.min(lut ? 1.7 : 6, e));
  // log footage loses color, so bring it back to where his finished videos sit
  const y1 = A.map(p => { const m = Math.max(...p), y = lum(...p); return m ? (m - Math.min(...p)) / m : 0; }), s1 = y1.reduce((a, b) => a + b, 0) / y1.length;
  const lamp = F.length > 20 ? lampOf(Math.min(.5, at * e), Math.min(.5, q(A.map(p => lum(...p)), .5) * e)) : 0;
  return { log, lamp, gain: wb.map(v => +(v * e).toFixed(4)), sat: log && !lut ? +Math.max(1, Math.min(1.6, .52 / Math.max(.1, s1))).toFixed(3) : 1, flat };
}
export function parseCube(text) { // the camera maker's own .cube file, if he has it
  const n = +(text.match(/LUT_3D_SIZE\s+(\d+)/) || [])[1]; if (!n || n > 65) throw new Error('That is not a 3D .cube file.');
  const v = text.split('\n').filter(l => /^\s*-?[\d.]/.test(l)).map(l => l.trim().split(/\s+/).map(Number)).filter(a => a.length === 3); if (v.length < n ** 3) throw new Error('That .cube file is cut short.');
  const data = new Uint8Array(n ** 3 * 4); for (let i = 0; i < n ** 3; i++) { for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.round(Math.max(0, Math.min(1, v[i][k])) * 255); data[i * 4 + 3] = 255; } return { n, data };
}
