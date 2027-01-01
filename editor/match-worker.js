// Looks at his clips away from the screen, so the page stays smooth.
import { scores } from './match.js';
onmessage = async ({ data: d }) => { try { postMessage({ done: await scores(d.clips, d.known, d.texts, p => postMessage({ p })) }); } catch (e) { postMessage({ error: String(e && e.message || e) }); } };
