// Free sounds from the internet: Openverse's search, and only sounds that people on Freesound gave away with no rights kept (CC0), so no credit is needed.
// Openverse gives everybody about ten searches a day without an account. So each answer is kept for a month.
const LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
export const OPEN = !window.claude?.use, HOST = /^https:\/\/cdn\.freesound\.org\/previews\/[\w/.-]+$/;
const road = u => window.Phone ? '/net/' + u.replace(/^https:\/\//, '') : u, SPENT = 'You have used up the free searches for now. There are about ten a day. Try again tomorrow, or pick one of the sounds in the app.';
const nice = t => { t = String(t || '').replace(/\.(wav|mp3|ogg|flac|aiff?|m4a)$/i, '').replace(/[-\u2013\u2014_.]+/g, ' ').replace(/\s+/g, ' ').trim(); return ((t[0] || '').toUpperCase() + t.slice(1, 70)) || 'Sound'; };
export const read = d => (d.results || []).filter(v => /^(cc0|pdm)$/i.test(v.license) && !v.mature && HOST.test(v.url) && !(v.duration > 30000)).map(v => ({ id: String(v.id), name: nice(v.title), maker: v.creator || '', page: /^https:\/\/(www\.)?freesound\.org\//.test(v.foreign_landing_url) ? v.foreign_landing_url : '', url: v.url, secs: v.duration ? v.duration / 1000 : 0 }));
export async function search(q, signal) {
  q = q.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80); if (!q) return []; const at = 'sound found ' + q;
  try { const c = JSON.parse(LS.get(at)); if (c && Date.now() - c.t < 26e8) return c.L; } catch { }
  let r; try { r = await fetch(road('https://api.openverse.org/v1/audio/?' + new URLSearchParams({ q, license: 'cc0', source: 'freesound', length: 'shortest', page_size: 20 })), { signal }); } catch (e) { if (e?.name === 'AbortError') throw e; throw new Error('The search did not answer. Check your connection and try again.'); }
  if (r.status === 429) throw new Error(SPENT); if (!r.ok) throw new Error('The search did not answer. Try again in a moment.');
  const L = read(await r.json()); try { const old = Object.keys(localStorage).filter(k => k.startsWith('sound found ')); if (old.length > 60) for (const k of old) LS.del(k); } catch { } LS.set(at, JSON.stringify({ t: Date.now(), L })); return L;
}
export async function fetchSound(v, signal) { if (!HOST.test(v.url)) throw new Error('That sound did not open.'); let r; try { r = await fetch(road(v.url), { signal }); } catch (e) { if (e?.name === 'AbortError') throw e; r = null; } if (!r?.ok) throw new Error('That sound did not open. Try another one.'); const b = await r.blob(); return new Blob([b], { type: 'audio/mpeg' }); }
