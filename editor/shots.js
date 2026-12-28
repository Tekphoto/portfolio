// Splits a script into the shots to film: what to say, how to stand, and where B roll does the work.
import { parseScript } from './script.js';
import { cues } from './broll.js';
const secs = L => Math.max(2, Math.round(L.flat().length / 2.5));
export function shotList(text) {
  const src = String(text || '').replace(/\r/g, ''), P = src.split(/(?:^|\n|(?<=["”.!?]\s))\s*(?=scene\s+(?:\d+|[a-z]+)\b[.:,)]?)/i).filter(p => /^scene\b/i.test(p)); let parts;
  if (P.length > 1) parts = P.map(p => ({ L: parseScript(p).lines, cue: cues(p) }));
  else { parts = []; const L = parseScript(src).lines, all = cues(src); let at = []; for (const l of L) { if (at.length && secs([...at, l]) > 14) { parts.push({ L: at, cue: [] }); at = []; } at.push(l); } if (at.length) parts.push({ L: at, cue: [] }); const low = l => l.map(w => w.toLowerCase().replace(/[^a-z0-9']/g, '')).join(' '); for (const c of all) { const head = c.at.slice(0, 3).join(' '), p = parts.find(p => p.L.some(l => low(l).includes(head))); p?.cue.push(c); } }
  parts = parts.filter(p => p.L.length); const N = parts.length, MIX = ['Take one step back, so your hands show.', 'Turn a little to the side, or use another spot.', 'Come back to chest up, a bit closer than before.']; let m = 0;
  return parts.map((p, i) => {
    const say = p.L.map(l => l.join(' ')).join(' '), verse = /\d+:\d+|(^|\s)['‘][A-Z][^]*[.,!?]['’]/.test(say);
    const how = i === 0 ? 'Chest up, eyes on the lens. Start talking right away.' : i === N - 1 ? 'Same spot as your first shot. Hold still for two seconds at the end.' : verse ? 'Closer on your face. Read it slowly.' : /\?\s*$/.test(say) ? 'Lean in a little and ask it.' : MIX[m++ % MIX.length];
    return { say, how, show: [...new Set(p.cue.map(c => c.q))], secs: secs(p.L) };
  });
}
