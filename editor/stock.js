// B roll from Pexels and Pixabay. Each person uses their own free key. It stays on their phone, in this editor's own memory,
// and goes only to the site it belongs to. It is never written into an edit, a credit list or a file.
import { keywords, clash, alike, dim } from './broll.js';
const LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
export const OPEN = !window.claude?.use; // inside Claude nothing outside can be reached
// The phone app fetches by itself, only from these places. On a web page the browser does.
const road = u => window.Phone ? '/net/' + u.replace(/^https:\/\//, '') : u;
export const SITES = {
  pexels: { name: 'Pexels', home: 'https://www.pexels.com/', get: 'https://www.pexels.com/api/', steps: ['Open pexels.com/api and make a free account, or log in.', 'Ask for your API key there. If they want to know what it is for, write that you look for clips for your own videos.', 'Copy the key and paste it here.'] },
  pixabay: { name: 'Pixabay', home: 'https://pixabay.com/', get: 'https://pixabay.com/api/docs/', steps: ['Open pixabay.com/api/docs and make a free account, or log in.', 'Scroll down to Parameters. Your key shows there, next to the word key.', 'Copy the key and paste it here.'] },
};
export const keyOf = s => LS.get('key ' + s) || '', setKey = (s, k) => { k = k.trim(); k ? LS.set('key ' + s, k) : LS.del('key ' + s); for (const x of saved()) if (x.startsWith(`found ${s} `)) LS.del(x); };
export const ready = () => OPEN ? Object.keys(SITES).filter(keyOf) : [];
const saved = () => { try { return Object.keys(localStorage).filter(k => k.startsWith('found ')); } catch { return []; } };
const words = t => String(t || '').toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2);
const nice = t => { t = t.replace(/[-\u2013\u2014_]+/g, ' ').replace(/\s+/g, ' ').trim(); return (t[0] || '').toUpperCase() + t.slice(1, 80); };
// the smallest file that still looks sharp on a phone screen
const HOST = /^https:\/\/(videos\.pexels\.com|images\.pexels\.com|cdn\.pixabay\.com)\//; // nothing is fetched from anywhere else
const best = L => { const s = f => Math.min(f.w, f.h), ok = L.filter(f => HOST.test(f.url) && f.w && f.h).sort((a, b) => s(a) - s(b)); return ok.find(f => s(f) >= 700) || ok.at(-1); };
const read = {
  pexels: d => (d.videos || []).map(v => { const slug = (String(v.url).match(/\/video\/([^/]*?)-?\d*\/?$/) || [])[1] || ''; return { site: 'pexels', id: 'pexels ' + v.id, title: nice(slug) || 'Video ' + v.id, maker: v.user?.name || '', page: v.url, thumb: v.image, dur: v.duration, has: words(slug), file: best((v.video_files || []).filter(f => /mp4/.test(f.file_type || 'mp4')).map(f => ({ url: f.link, w: f.width, h: f.height }))) }; }),
  pixabay: d => (d.hits || []).map(v => ({ site: 'pixabay', id: 'pixabay ' + v.id, title: nice(String(v.tags || '').split(',').slice(0, 3).join(', ')) || 'Video ' + v.id, maker: v.user || '', page: v.pageURL, thumb: (v.videos?.tiny || v.videos?.small || {}).thumbnail || (v.videos?.medium || {}).thumbnail, dur: v.duration, has: words(v.tags), file: best(Object.values(v.videos || {}).filter(f => f.url).map(f => ({ url: f.url, w: f.width, h: f.height }))) })),
};
const ask = {
  pexels: (q, key, signal) => fetch(road('https://api.pexels.com/v1/videos/search?' + new URLSearchParams({ query: q, orientation: 'portrait', size: 'small', per_page: 24 })), { headers: { Authorization: key }, signal }),
  pixabay: (q, key, signal) => fetch(road('https://pixabay.com/api/videos/?' + new URLSearchParams({ key, q: q.slice(0, 100), video_type: 'film', safesearch: 'true', per_page: 40 })), { signal }),
};
// One site, one search. The answer is kept for a day, as both sites ask, so the same search never goes out twice.
export async function search(site, q, signal) {
  const key = keyOf(site); q = q.toLowerCase().replace(/\s+/g, ' ').trim(); if (!key || !q) return []; const at = `found ${site} ${q}`;
  try { const c = JSON.parse(LS.get(at)); if (c && Date.now() - c.t < 864e5) return c.L; } catch { }
  const n = SITES[site].name; let r; try { r = await ask[site](q, key, signal); } catch (e) { if (e?.name === 'AbortError') throw e; throw new Error(`${n} did not answer. Check your key and your connection.`); }
  if (r.status === 429) throw new Error(`You have used up ${n}'s searches for now. Try again in an hour.`); if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error(`${n} did not take your key. Paste it again.`); if (!r.ok) throw new Error(`${n} did not answer. Try again in a moment.`);
  const L = read[site](await r.json()).filter(v => v.file && HOST.test(v.thumb) && /^https:/.test(v.page || '')); L.sort((a, b) => (b.file.h > b.file.w) - (a.file.h > a.file.w)); const old = saved(); if (old.length > 40) for (const k of old) LS.del(k); LS.set(at, JSON.stringify({ t: Date.now(), L })); return L;
}
export async function check(site) { const q = 'sea', at = `found ${site} ${q}`; LS.del(at); try { return (await search(site, q)).length ? '' : 'The key works, but the test search came back empty. Try it again.'; } catch (e) { return e.message; } }
export const picture = v => road(v.thumb);
export async function fetchClip(X, v, len, tick, signal) {
  const r = await fetch(road(v.file.url), { signal }); if (!r.ok) throw new Error('That clip did not open. Try another one.'); const b = await r.blob(); tick(.3);
  return X.snip(b, v.dur > len + 2 ? 1 : 0, Math.min(len, Math.max(1.5, v.dur - .2)), p => tick(.3 + p * .7), signal);
}
export const film = v => ({ id: v.id, t: 0, title: v.title, year: '', license: '', site: v.site, maker: v.maker, page: v.page });
export const rights = f => `Free to use, from ${SITES[f.site].name}${f.maker ? ', by ' + f.maker : ''}`;

// ---------- picking one without him ----------
// A clip counts only when its own words name what was asked for, and nothing about the line speaks against it.
const NOW = /^(car|cars|traffic|city|cities|street|road|highway|phone|smartphone|laptop|computer|office|building|buildings|skyscraper|plane|airplane|train|bus|truck|motorcycle|bike|bicycle|neon|concert|club|gym|jeans|shirt|suit|headphones|camera|drone|yacht|speedboat|motorboat|cruise|surfer|surfing|surfboard|tent|tourist|tourists|lighthouse|pier|harbor|bridge|electric|modern|urban|business|school|hospital|kitchen|restaurant|barbecue|grill|bbq|christmas|birthday|party|dance|animation|animated|cgi|cartoon|game|space|rocket|led|screen|television|factory|industrial|machine|tractor|flag|usa|american)$/;
const FOLK = /^(man|men|woman|women|people|person|girl|girls|boy|boys|child|children|kid|kids|family|couple|friends|crowd|hand|hands|someone|guy|lady|baby|student|worker|model|portrait|feet|face)$/, OLD = /^(ancient|biblical|medieval|robe|robes|costume|jesus|christ|moses|shepherd|roman|pilgrim|monk|desert|bedouin|historical|period)$/;
export function suits(v, q, said, era) {
  const own = keywords(q).filter(w => !dim(w)), hit = own.filter(w => v.has.some(x => alike(w, x))).length; if (!own.length || hit < Math.max(1, Math.ceil(own.length * .6))) return 0;
  if (clash(v.has.join(' '), said) || clash(q, said)) return 0; if (era === 'b' || era === 'o') { if (v.has.some(w => NOW.test(w))) return 0; if (v.has.some(w => FOLK.test(w)) && !v.has.some(w => OLD.test(w))) return 0; }
  return hit + (v.file.h > v.file.w ? .5 : 0) + (v.dur >= 5 ? .2 : 0);
}
export async function guess(v, { used, era, said, signal }) {
  const q = keywords(v.q || '').filter(w => !dim(w)).slice(0, 4).join(' '); if (!q) return null; const all = [];
  for (const s of ready()) { try { for (const x of await search(s, q, signal)) { const f = suits(x, v.q, said, era); if (f && !used.has(x.id + 0) && !(v.not || []).includes(x.id + 0)) all.push([f, x]); } } catch (e) { if (e?.name === 'AbortError') throw e; console.warn(e.message); } if (all.length) break; }
  all.sort((a, b) => b[0] - a[0]); if (all[0]) used.add(all[0][1].id + 0); return all[0]?.[1] || null;
}
