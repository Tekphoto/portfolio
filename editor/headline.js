// An opening title from what was said, for a video without a script. It uses the person's own words and stays empty when no short line stands on its own.
const key = w => w.toLowerCase().replace(/[^a-z0-9']/g, ''), LOOSE = new Set('the a an and or but so of to in on at by for from with as than that who which when while if because into is are was were be been am will would can could should do does did has have had my your his her its our their this these those not very just about like then'.split(' '));
const OPEN = new Set('and but so because then or also now well okay ok yeah yes no um uh like'.split(' ')), POINT = new Set('he she it they him her them this that these those there here his its their'.split(' '));
const CHAT = /\b(welcome|subscribe|follow|like and|link in|hey guys|hi guys|hello|good morning|my name|today we|today i|in this video|comment|channel|merch|shop)\b/i;
const STOCK = /^(here['’]?s|there['’]?s|it['’]?s|let['’]?s|that['’]?s|i['’]?m|just|imagine|look|listen|let me|one of)\b|\b(day|step|part|number) \w+$/i;
export function headline(words) {
  const W = words.filter(w => !w.cut && !w.hum && !w.mute), lines = []; let cur = [];
  W.forEach((w, i) => { cur.push(w.w); if (/[.?!]["'”’)]*$/.test(w.w) || i === W.length - 1) { lines.push(cur); cur = []; } });
  const cand = [];
  lines.slice(0, 4).forEach((L, n) => {
    let a = [...L]; while (a.length > 2 && OPEN.has(key(a[0]))) a.shift(); const ask = /\?/.test(L.at(-1)), text = a.join(' '); if (CHAT.test(text) || a.length < 2 || STOCK.test(text)) return;
    // a line that is short enough, or the start of a longer one up to its first comma
    const upto = a.findIndex(w => /[,;:]$/.test(w)) + 1, tries = [[a, 0]]; if (!ask && upto >= 3 && upto < a.length) tries.push([a.slice(0, upto), 1.2]);
    for (const [t, less] of tries) {
      const k = t.map(key), solid = k.filter(w => !LOOSE.has(w) && !POINT.has(w) && w.length > 2).length; if (t.length < 2 || t.length > 8 || solid < (ask ? 1 : 2) || LOOSE.has(k.at(-1)) || k.some((w, i) => i && w === k[i - 1])) continue;
      cand.push([(ask ? 2.2 : 1) + solid * .35 - n * .55 - Math.max(0, t.length - 6) * .5 - less - (POINT.has(k[0]) ? 1.3 : 0) - k.slice(1).filter(w => POINT.has(w)).length * .35, t]);
    }
  });
  cand.sort((x, y) => y[0] - x[0]); if (!cand.length || cand[0][0] < 1.2) return '';
  const t = cand[0][1].join(' ').replace(/[.,;:!"“”]+$/g, '').replace(/["“”]/g, ''); return t[0].toUpperCase() + t.slice(1);
}
