// Films inside the app, with the script rolling right under the lens. The text sits at the top, so his eyes stay near the camera.
const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
const KINDS = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=h264,opus', 'video/webm;codecs=vp9,opus', 'video/webm'];
const why = e => e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? "I'm not allowed to use the camera and microphone yet. Allow both in your phone's settings, then try again." : e?.name === 'NotFoundError' ? 'I found no camera on this phone.' : e?.name === 'NotReadableError' ? 'Another app is using the camera. Close it, then try again.' : 'The camera did not open here. You can film with your phone\u2019s own camera instead.';
// opts: lines, set { pace, size, back }, remember(set). Gives back a File, or null when he closes it.
export function film({ lines, set, remember, awake, fix, keep }) {
  return new Promise(done => {
    const root = el('section', 'prompt'), cam = el('video'), roll = el('div', 'roll'), text = el('div', 'text'), note = el('p', 'note'), foot = el('div', 'foot'), big = el('div', 'count'); root.id = 'prompt'; cam.muted = cam.playsInline = true; cam.autoplay = true; roll.append(text); root.append(cam, roll, big, foot); document.body.append(root);
    text.append(...lines.map(l => el('p', '', l))); let stream, rec, parts = [], raf, y = 0, last = 0, going = false, took = 0, over = false, clip, url; const words = lines.join(' ').split(/\s+/).length;
    const btn = (t, f, c = '') => { const b = el('button', c, t); b.onclick = f; return b; }, two = (...b) => { const d = el('div', 'two'); d.append(...b); return d; }, clock = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const place = () => { text.style.transform = `translateY(${-y}px)`; }, full = () => Math.max(1, text.scrollHeight), speed = () => full() / (words / set.pace * 60), size = () => { text.style.fontSize = `${set.size}px`; place(); };
    const quit = f => { over = true; cancelAnimationFrame(raf); if (rec?.state === 'recording') { rec.onstop = null; rec.stop(); } stream?.getTracks().forEach(t => t.stop()); if (url) URL.revokeObjectURL(url); document.removeEventListener('visibilitychange', away); awake(false); root.remove(); done(f); };
    const away = () => { if (document.hidden && rec?.state === 'recording') stop(); }; document.addEventListener('visibilitychange', away);
    async function open() {
      stream?.getTracks().forEach(t => t.stop()); note.textContent = 'Opening the camera';
      try {
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('no camera here');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: set.back ? 'environment' : 'user', width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 1 } } });
        if (over) return stream.getTracks().forEach(t => t.stop()); cam.srcObject = stream; cam.classList.toggle('mirror', !set.back); await cam.play().catch(() => {}); ready();
      } catch (e) { console.warn('camera', e?.name, e?.message); foot.replaceChildren(el('p', '', why(e)), two(btn('Close', () => quit(null)), btn('Try again', open, 'go'))); }
    }
    function ready() {
      y = 0; place(); root.className = 'prompt'; roll.scrollTop = 0; const range = (name, min, max, key, f) => { const i = document.createElement('input'), l = el('label', '', name); i.type = 'range'; i.min = min; i.max = max; i.value = set[key]; i.oninput = () => { set[key] = +i.value; remember(set); f?.(); }; l.append(i); return l; };
      foot.replaceChildren(el('p', '', 'Said it wrong? Just say the line again. I keep the best one.'), two(range('Speed', 80, 220, 'pace', preview), range('Text size', 22, 46, 'size', size)), btn('Start filming', count, 'go'), two(btn('Close', () => quit(null)), btn(set.back ? 'Use the front camera' : 'Use the back camera', () => { set.back = !set.back; remember(set); open(); })));
    }
    let shown; function preview() { clearTimeout(shown); if (!going) { going = 'look'; last = 0; tick(); } shown = setTimeout(() => { if (going === 'look') { going = false; y = 0; place(); } }, 2600); } // lets him see the speed he picks
    const tick = t => { if (!going) return; if (last && t) y = Math.min(full(), y + speed() * Math.min(.1, (t - last) / 1000)); last = t || 0; place(); if (going === 'film') { const s = (performance.now() - took) / 1000; note.textContent = clock(s); } raf = requestAnimationFrame(tick); };
    async function count() { going = false; y = 0; place(); await awake(true); foot.replaceChildren(btn('Stop', () => { big.textContent = ''; stopCount = true; ready(); }, '')); let stopCount = false; for (const n of [3, 2, 1]) { big.textContent = n; await new Promise(r => setTimeout(r, 800)); if (stopCount || over) return; } big.textContent = ''; start(); }
    function start() {
      parts = []; const type = KINDS.find(k => MediaRecorder.isTypeSupported(k)) || ''; try { rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), videoBitsPerSecond: 14e6, audioBitsPerSecond: 192e3 }); } catch { rec = new MediaRecorder(stream); }
      rec.ondataavailable = e => e.data.size && parts.push(e.data); rec.onstop = finish; rec.start(1000); took = performance.now(); root.classList.add('on'); let hold = false; roll.onclick = () => { hold = !hold; going = hold ? false : 'film'; last = 0; if (!hold) raf = requestAnimationFrame(tick); tip.textContent = hold ? 'Tap the words to roll again' : 'Tap the words to hold them'; };
      const tip = el('p', '', 'Tap the words to hold them'); note.textContent = '0:00'; foot.replaceChildren(note, tip, btn('Stop filming', stop, 'go')); going = 'film'; last = 0; raf = requestAnimationFrame(tick);
    }
    function stop() { roll.onclick = null; going = false; cancelAnimationFrame(raf); if (rec?.state === 'recording') rec.stop(); }
    async function finish() {
      foot.replaceChildren(el('p', '', 'Getting your take ready')); root.classList.remove('on'); const type = (rec.mimeType || 'video/mp4').split(';')[0], raw = new Blob(parts, { type }); parts = [];
      const d = new Date(), name = `Filmed ${d.getFullYear()} ${d.getMonth() + 1} ${d.getDate()} ${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}`; clip = await fix(raw, name).catch(e => { console.warn('kept as filmed', e?.message); return new File([raw], `${name}.${type.endsWith('webm') ? 'webm' : 'mp4'}`, { type }); }); if (over) return;
      root.classList.add('see'); cam.srcObject = null; url = URL.createObjectURL(clip); cam.classList.remove('mirror'); cam.src = url; cam.muted = false; cam.controls = cam.loop = true; cam.play().catch(() => {}); const said = el('p', '', 'How does it look?');
      foot.replaceChildren(said, btn('Use this take', () => quit(clip), 'go'), two(btn('Film it again', () => { URL.revokeObjectURL(url); url = ''; cam.removeAttribute('src'); cam.muted = true; cam.controls = cam.loop = false; open(); }), btn('Save the original', async () => { said.textContent = 'Saving it'; said.textContent = await keep(clip, said) || ''; })));
    }
    size(); foot.append(note); open();
  });
}
