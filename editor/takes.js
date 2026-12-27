// Finds the lines he said more than once. Works on the words alone; the eyes are scored elsewhere.
const N = { 0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };
export const norm = w => { const x = w.toLowerCase().replace(/[^a-z0-9]/g, ''); return N[x] || x; };
function dist(a, b, max) { if (Math.abs(a.length - b.length) > max) return 9; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; }
export function same(a, b) { if (a === b) return true; const m = Math.min(a.length, b.length); if (m >= 4 && (a.startsWith(b) || b.startsWith(a))) return true; const k = m >= 7 ? 2 : m >= 4 ? 1 : 0; return k > 0 && dist(a, b, k) <= k; }
// Longest run of A's words found in order in B: [how many, where in B the last one sits]
function match(A, B) {
  const n = A.length, m = B.length, T = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = same(A[i], B[j]) ? 1 + T[i + 1][j + 1] : Math.max(T[i + 1][j], T[i][j + 1]);
  let i = 0, j = 0, last = -1; while (i < n && j < m) { if (same(A[i], B[j]) && T[i][j] === 1 + T[i + 1][j + 1]) { last = j; i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
  return [T[0][0], last];
}
const FILL = /^(um+|uh+|uhm+|erm?|hmm+|mm+)$/;
const ASIDE = /^((ok|okay|alright|all right|so|and|um|uh|sorry|now|lets|let me|i will|ill|do|try|say|that|it|this|one|once|more|again|start|over|from the top|time|cut|scene|take|number|hold on|wait|next|line|zero|one|two|three|four|five|six|seven|eight|nine|ten)( |$))+$/;
const ASIDE_KEY = /\b(again|over|one more time|once more|scene|take|cut|hold on|wait|from the top|sorry|ok|okay|alright|all right)\b/;
// blah blah, and other sounds that are not words
const BLAH = /^(b+l+[aeu]+h*|bl?[aeu]h+|[mnd]uh+|ugh+|a+rgh|gah|yada|numa?|(la|na|ba|da|bla|blah|buh|duh|wah|ma|ga){2,})$/, squeeze = x => x.replace(/(.)\1+/g, '$1');
const HANG = new Set('the a an and of to in for with my your his her our their is are was that when if but so because from at on by as into he she we they i'.split(' ')); // a line can't end on these
const SMALL = new Set('the a an and of to in it is he i we you they that this was were are be been so but for my your his at on with if when what who as do did does right just really very even there here have has had him her them its would could should'.split(' '));
const ECHO = new Set('the a an and of to in it is he i we you they that this was so but for my your his at on with if when what who as be are do'.split(' '));

// Things he says to himself before trying a line again. The first list is plain enough to trust. The second could be part of a real line,
// so it only counts standing apart, with the line really said again after it.
const RETRY = [/^(let me |lemme |ill |i will |im gonna |i gotta |i need to |gotta |let us |lets |can i )?(please )?(just )?(do|say|try|start|take|read|run|redo|repeat) (that |it |this |that one |that line |that part |this one )?(all )?(over again|over|again|one more time|once more|from the top)\b/, /^(let me |lemme |ill |im gonna |i gotta |i need to )(redo|repeat|restart|retry|fix)( that| it| this)?( line| part| one)?\b/, /^(scratch|strike) that\b/, /^(i )?(messed|screwed) (that |it |this )?up\b/, /^take that again\b/, /^(let me|lemme|lets) see( here| now)?\b/, /^why (can|cant|cannot|can not) i (talk|speak|say (it|this|that)|read|get this)( today| right)?\b/, /^i (cant|cannot|can not) (even )?(talk|speak|say it|read)( today)?\b/, /^where was i\b/, /^how (do|would|should) (i|you) (say|pronounce|read) (that|this|it)\b/, /^what am i (saying|doing)\b/];
// said to somebody who walked in, not to the camera
const HEY = /^(please )?((dont|do not|stop|quit) (get|getting|come|coming|go|going|be|being|stand|standing|walk|walking|jump|jumping|run|running) (in|on|into|through|in front of|behind) (my |the |this )?(camera|shot|way|video|frame|picture|screen)|(dont|do not|stop) (touch|touching|bother|bothering) (that|me|the camera|it)|get out( of (my|the|here)( camera| shot| way| frame| video| picture)?)?|(go|step|move) (away|back inside|over there)|(im|i am|daddys|dads|moms|mommys) (filming|recording|making a video)|not (right )?now (buddy|son|honey|sweetie|baby))\b(( please| stop| ok| okay| buddy| son| honey| now)\b)*/;
const MAYBE = [/^(im sorry|sorry|my bad|excuse me|oops|whoops|dang it|dang|darn|shoot|hold on|hang on|wait a minute|wait|no wait|no no no|no no|nope|start over|try again|again|from the top|one more|once more|another one|do over|not that|that was bad|that was wrong|thats wrong|thats not right)\b/];
export function findTakes(words, known) {
  const L0 = i => W.slice(Math.max(0, i - 25), i);
  const n = words.length, W = words.map(w => norm(w.w)), aside = new Set(), gap = i => i ? words[i].a - words[i - 1].b : 9;
  // things he says to himself, standing alone between pauses
  for (let i = 0; i < n;) { let j = i + 1; while (j < n && gap(j) < .3 && !/[.?!]$/.test(words[j - 1].w)) j++; const t = W.slice(i, j).join(' '); if (j - i <= 7 && ASIDE.test(t) && ASIDE_KEY.test(t) && gap(i) > .3 && (j === n || gap(j) > .3)) for (let k = i; k < j; k++) aside.add(k); i = j; }
  // the same cues said in one breath with a line: "one more time", "scene two", "use that one"
  const cue = new Set(), num = /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)$/, edge = i => i <= 0 || i >= n || gap(i) > .2 || /[.,?!]$/.test(words[i - 1].w);
  // a few words to somebody else, with their name in front, all in one go
  for (let i = 0; i < n; i++) { const m = W.slice(i, i + 14).join(' ').match(HEY); if (!m) continue; let j = i + m[0].trim().split(' ').length, h = i; if (/^(said|say|says|told|to|you|they|we|he|she|please|will|can|id|ill)$/.test(W[i - 1] || '') && !edge(i)) continue; if (!edge(j) && !/^(and|but|so)$/.test(W[j] || '')) continue; while (h > 0 && i - h < 3 && gap(h) < .25 && !/[.?!]$/.test(words[h - 1].w) && (/,$/.test(words[h - 1].w) || (words[h - 1].p ?? 1) < .6 || h < i)) h--; if (h < i && gap(h) < .2 && h > 0 && !/[.,?!]$/.test(words[h - 1].w)) h = i; for (let k = h; k < j; k++) aside.add(k); cue.add(j); i = j - 1; }
  // la la la, na na na
  for (let i = 0; i < n;) { let j = i; while (j < n && /^(l+a+h?|na+h?|ba+h?|da+h?|wa+h?|ya+h?|du+h?|bu+h?|bla+h?)$/.test(W[j])) j++; if (j - i >= 2 && !W.slice(i, j).every(x => /^(yah|yeah)$/.test(x))) { for (let k = i; k < j; k++) aside.add(k); cue.add(j); } i = Math.max(j, i + 1); }
  // is what comes next something he just said?
  const again2 = (i, j) => { while (j < n && /^(ok|okay|so|and|um|uh|oh|all|right|alright|sorry|im)$/.test(W[j]) && j < i + 14) j++; const b = W.slice(Math.max(0, i - 25), i), x = W[j], y = W[j + 1]; return !!x && b.some((q, k) => same(q, x) && (!b[k + 1] || (y && (same(b[k + 1], y) || same(b[k + 1], W[j + 2] || '')))));  };
  // after "I'm sorry" he may back up a few words first: do three words in a row from just before come back soon?
  const again3 = (i, j) => { const b = W.slice(Math.max(0, i - 25), i); for (let q = j; q < Math.min(n - 2, j + 7); q++) for (let k = 0; k + 2 < b.length; k++) if (b[k] === W[q] && b[k + 1] === W[q + 1] && b[k + 2] === W[q + 2] && [b[k], b[k + 1], b[k + 2]].some(x => !ECHO.has(x))) return true; return false; };
  for (let i = 0; i < n; i++) {
    let j = 0; const at = (...w) => w.every((x, k) => W[i + k] && same(W[i + k], x));
    if (at('one', 'more', 'time') || at('once', 'more', 'time')) j = i + 3; else if (at('let', 'me') && /^(do|try)$/.test(W[i + 2]) && W.slice(i + 3, i + 6).some(x => /^(again|over)$/.test(x))) j = i + 3 + W.slice(i + 3, i + 6).findIndex(x => /^(again|over)$/.test(x)) + 1;
    else if (/^(scene|sene|cene|seene)$/.test(squeeze(W[i])) && num.test(W[i + 1] || '') && (edge(i) || edge(i + 2))) j = i + 2; else if (/^(seen|sen|en|ene|seem)$/.test(W[i]) && num.test(W[i + 1] || '') && edge(i) && edge(i + 2)) j = i + 2; else if ((words[i].p ?? 1) < .55 && /^[sc]/.test(W[i]) && W[i].length < 6 && num.test(W[i + 1] || '') && edge(i) && edge(i + 2)) j = i + 2; else if (at('use', 'that', 'one') && edge(i)) j = i + 3; else if (at('take') && num.test(W[i + 1] || '') && edge(i) && edge(i + 2)) j = i + 2;
    if (!j) { const t = W.slice(i, i + 11).join(' '), hit = R => { for (const r of R) { const m = t.match(r); if (m) return i + m[0].trim().split(' ').length; } return 0; };
      if ((edge(i) || /^(let|lemme|sorry)$/.test(W[i])) && (j = hit(RETRY))) { if ((!edge(j) || W.slice(i, j).some(x => /^(say|read|repeat)$/.test(x))) && !again2(i, j) && !(/^how$/.test(W[i]) && W.slice(Math.max(0, i - 5), i).some(x => x.length > 3 && W.slice(j, j + 8).some(y => same(x, y))))) j = 0; else if (/^(it|this|that)$/.test(W[j])) j++; }
      else if (edge(i) && (j = hit(MAYBE))) { if (!edge(j) || !(again2(i, j) || again3(i, j))) j = 0; } }
    if (!j) { const junk = k => k < n && W[k] && (BLAH.test(W[k]) || (known && words[k].p < .55 && !known.has(W[k]) && !/\d/.test(W[k]) && (W[k].length < 6 || (k > i && k - i < 6)) && (k > i || edge(i) || junk2(k + 1)))), junk2 = k => k < n && W[k] && (BLAH.test(W[k]) || (words[k].p < .55 && known && !known.has(W[k])));
      let e = i; while (junk(e)) e++; if (e === i) continue; for (let k = i; k < e; k++) aside.add(k); cue.add(e); i = e - 1; continue; }
    const back = L0(i), next = W.slice(j, j + 3); // in the middle of a sentence it only counts if he then says something again
    if (!edge(i) && !edge(j) && !next.some((x, k) => x && back.includes(x) && next[k + 1] && back.includes(next[k + 1]))) continue;
    let h = i; while (h > 0 && /^(im|i|am|sorry|ok|okay|oh|or|um|uh|no|wait|alright|and|so)$/.test(W[h - 1]) && (/^(sorry|ok|okay|oh|or|um|uh|no|wait|alright)$/.test(W[h - 1]) || aside.has(h)) && i - h < 4) { aside.add(h - 1); h--; }
    if (W[i] === 'one' && W[i - 1] === 'more' && /^(one|once)$/.test(W[i - 2])) { aside.add(i - 1); aside.add(i - 2); }
    for (let k = i; k < j; k++) aside.add(k); if (!/^use$/.test(W[i])) cue.add(j); i = j - 1;
  }
  for (let i = 0; i < n; i++) if (FILL.test(W[i]) || words[i].hum) aside.add(i);
  for (let i = 0; i < n - 1; i++) if (/^(the|a|an)$/.test(W[i]) && /^(when|if|and|but|he|she|they|we|you|his|her|my|your|because)$/.test(W[i + 1]) && !/[.?!]$/.test(words[i].w) && (gap(i) >= .15 || aside.has(i - 1) || /[.?!,]$/.test(words[i - 1].w))) aside.add(i); // "the when his": a start he dropped
  // a word he broke off, "just tw | he just twisted": the broken bit goes, with the words before it that he then said again
  for (let i = 0; i < n - 1; i++) if (W[i] && !aside.has(i) && known && !known.has(W[i]) && W[i].length < 7 && !/\d/.test(W[i]) && (gap(i + 1) >= .06 || /[.?!,]$/.test(words[i].w))) for (let k = i + 1; k <= Math.min(n - 1, i + 7); k++) if (W[k].length > W[i].length && W[k].startsWith(W[i]) && (W[i].length > 1 || k === i + 1)) { let b = 0; while (b < 6 && W[i - 1 - b] && W[i - 1 - b] === W[k - 1 - b] && i - 1 - b >= 0 && k - 1 - b > i) b++; for (let q = i - b; q <= i; q++) aside.add(q); cue.add(i + 1); break; }
  // a wrong word fixed right away: "axed, asked Peter" or "axed Peter, I mean asked Peter"
  const like = (a, b) => a !== b && a.length > 2 && b.length > 2 && (/^ax(e|ed|t)?$/.test(a) && /^ask/.test(b) || a[0] === b[0] && dist(a, b, 2) <= (Math.max(a.length, b.length) > 5 ? 2 : 1) && !a.startsWith(b) && !b.startsWith(a));
  for (let i = 0; i < n - 1; i++) { if (aside.has(i) || !W[i]) continue;
    for (let k = i + 1; k <= Math.min(n - 1, i + 3); k++) { const t = W.slice(k, k + 4).join(' '), m = t.match(/^(i mean|im sorry|sorry|excuse me|no wait|no i mean|or rather|wait)\b/), j = m ? k + m[0].split(' ').length : k; if (!m && k > i + 1) continue; if (!W[j] || !like(W[i], W[j])) continue;
      const over = W.slice(i + 1, k).every((x, q) => same(x, W[j + 1 + q] || '')), odd = (words[i].p ?? 1) < .6 || (known && !known.has(W[i])) || /^ax/.test(W[i]); if (over && (m || (odd && (words[j].p ?? 1) > (words[i].p ?? 1) - .2))) { for (let q = i; q < j; q++) aside.add(q); break; } } }
  // "oh, okay" on its own, or in front of a line. Never after "said", never as a question, never in the middle of a sentence.
  const FL = /^(oh|o|ok|okay|kay|okey|alright|um|uh|hmm)$/;
  for (let i = 0; i < n; i++) { if (!FL.test(W[i]) || aside.has(i)) continue; let j = i; while (j < n && (FL.test(W[j]) || aside.has(j)) && !/[?]$/.test(words[j].w)) j++; if (j === i) continue;
    const start = !i || aside.has(i - 1) || /[.?!]['"’]?$/.test(words[i - 1].w) || gap(i) >= .22, alone = j >= n || /[.!,]$/.test(words[j - 1].w) || gap(j) >= .12, oh = W.slice(i, j).every(x => x === 'oh' || x === 'o');
    if (start && alone && !/^(said|say|says|is|was|its|be|im|are|was|were|not)$/.test(W[i - 1] || '') && (!oh || gap(j) >= .3)) for (let k = i; k < j; k++) aside.add(k); i = j - 1; }
  // right after a remark to himself he tries the word again and again: the last try stays
  for (let i = 0; i < n; i++) { if (!W[i] || aside.has(i) || W[i].length < 4) continue; let j = i + 1; while (j < n && (!W[j] || aside.has(j))) j++; if (j >= n || W[j] !== W[i] || words[j].a - words[i].b < .35) continue; let k = i, c = 0; while (k > 0 && words[i].a - words[k - 1].b < 4) { k--; if (aside.has(k) && W[k]) c++; } if (c > 2) for (let q = i; q < j; q++) aside.add(q); }
  const L = []; for (let i = 0; i < n; i++) if (W[i] && !aside.has(i)) L.push(i);
  const fresh = q => { const i = L[q]; return !q || L[q - 1] !== i - 1 || gap(i) >= .22 || /[.?!,]$/.test(words[i - 1].w); };
  const freshIn = i => !i || gap(i) >= .22 || /[.?!,]$/.test(words[i - 1].w) || aside.has(i - 1);
  let seq = [], groups = []; const gave = [];
  const drop = (from, B) => { // seq[from..] is an earlier take of the words in B
    const old = seq.slice(from), g0 = groups.find(g => g.live[0] === old[0]);
    const inside = groups.filter(g => old.includes(g.live[0])); groups = groups.filter(g => !inside.includes(g));
    const kept = g0 && Math.abs(g0.live.length - old.length) <= Math.max(3, old.length * .4) ? g0.opts.slice(0, -1) : [];
    seq = seq.slice(0, from); groups.push({ opts: [...kept, old, B], live: B, pick: kept.length + 1 });
  };
  for (let q = 0; q < L.length; q++) {
    const called = cue.has(L[q]), f = called || fresh(q), ahead = k => L.slice(q, q + k).map(i => W[i]);
    let best = null, again = 0;
    do { best = null;
    for (let s = seq.length - 1; s >= Math.max(0, seq.length - 170); s--) {
      const A = seq.slice(s), a = A.map(i => W[i]), len = a.length; if (!same(a[0], W[L[q]]) && !(called && len > 1 && len < 9 && same(a[1], W[L[q + 1]] || '') && (s === 0 || freshIn(A[0])))) continue;
      if (words[L[q]].a - words[A[0]].a > 100) break;
      if (len < (called ? 5 : 4) && len > 1 && freshIn(A[0]) && !/[.?!]$/.test(words[A[len - 1]].w) && (called ? A.every((x, k) => !k || x === A[k - 1] + 1) && (aside.has(A[len - 1] + 1) || A[len - 1] + 1 === L[q]) : gap(L[q]) >= .15 && HANG.has(a[len - 1]) && A[len - 1] + 1 === L[q]) && q + len < L.length) { best = [s, 1, 1]; continue; } // gave up after a word or two and began again
      if (len === 1) { if (called) { best = [s, 1]; continue; } if (L[q] === A[0] + 1 && a[0] === W[L[q]] && ECHO.has(a[0]) && !/[.?!;:]$/.test(words[A[0]].w)) best = [s, 1]; else if (f && a[0] !== W[L[q]] && W[L[q]].startsWith(a[0]) && a[0].length > 2) best = [s, 1]; continue; }
      const b = ahead(len + Math.max(2, Math.ceil(len * .25))); if (!same(a[1], b[1] || '') && !(len > 3 && (same(a[1], b[2] || '') || same(a[2], b[1] || '') || same(a[2], b[2] || '')))) continue;
      const [m, last] = match(a, b), need = called && len <= 12 ? Math.max(1, Math.ceil(len * .55)) : len <= 3 ? len : f ? Math.max(3, Math.ceil(len * (len < 8 ? .75 : .7))) : len;
      // "Some people will leave you. Some people will pray for you." is a speaker's rhythm, not a retake: whole sentences, no pause, only the point changes
      if (!called && m < len && len <= 9 && /[.!]['"’]?$/.test(words[A[len - 1]].w) && gap(L[q]) < .6 && (words[A[len - 1]].p ?? 1) >= .7) { const x = a.findIndex((v, k) => !same(v, b[k] || '')), y = b[x]; if (x >= 2 && !SMALL.has(a[x]) && y && !SMALL.has(y) && (words[L[q + x]].p ?? 1) >= .7 && !(a[len - 1].length > 3 && b.slice(x, len + 2).some(v => same(v, a[len - 1])))) continue; if (x === len - 1 && x >= 3 && !SMALL.has(a[x])) continue; }
      if (m >= need && (f || len <= 14)) best = [s, last + 1];
    }
    if (best) { // if this try really began a word or two earlier, keep those words
      let tail = 0; if (!f && !again) { while (tail < 4 && seq.length - tail > 0 && seq[seq.length - 1 - tail] === L[q - 1 - tail] && !(tail && freshIn(seq[seq.length - tail]))) tail++; if (tail > 3 || seq.length - tail <= best[0] || !freshIn(seq[seq.length - tail])) tail = 0; }
      if (best[2]) gave.push(...seq.slice(best[0]));
      const t = seq.splice(seq.length - tail, tail); drop(best[0], [...t, ...L.slice(q, q + best[1])]); seq.push(...t); again++; if (tail) break;
    }
    } while (best && again < 4);
    if (!again && f && seq.length) { // the same line said again in slightly other words, right after it
      const b = ahead(26); let hit = -1;
      for (let s = seq.length - 1; s >= Math.max(0, seq.length - 22); s--) {
        const A = seq.slice(s), a = A.map(i => W[i]), len = a.length; if (!(s === 0 || freshIn(A[0]) || A[0] !== seq[s - 1] + 1) || !same(a[0], b[0]) || !same(a[1] || '', b[1] || '')) continue;
        if (len >= 3 && len <= 4 && a.slice(0, -1).every((x, k) => same(x, b[k] || '')) && ((words[A[len - 1]].p ?? 1) < .7 || HANG.has(a[len - 1]))) { hit = s; continue; } // "I give uh, I give God all the glory"
        if (len < 6 || !/[.?!,]$/.test(words[A[len - 1]].w) && gap(L[q]) < .22) continue; const big = a.filter(x => !SMALL.has(x)), bb = b.slice(0, len + 5).filter(x => !SMALL.has(x)); if (big.length < 2) continue;
        const m = match(a, b.slice(0, len + 4))[0], c = match(big, bb)[0]; if (c === big.length && m >= Math.ceil(len * (big.length > 3 ? .5 : .68))) hit = s;
      }
      if (hit >= 0) { let e = q + 1; while (e < L.length && !fresh(e)) e++; drop(hit, L.slice(q, e)); again = 1; }
    }
    if (!again && f && seq.length) { // a retry that trails off: the earlier, longer one is the good one
      let e = q + 1; while (e < L.length && !fresh(e)) e++;
      const B = L.slice(q, e), b = B.map(i => W[i]);
      if (b.length >= 3 && b.length <= 30 && (e >= L.length || gap(L[e]) > .4) && !/[.?!]$/.test(words[B[B.length - 1]].w)) for (let s = seq.length - 1; s >= Math.max(0, seq.length - 60); s--) {
        if (!same(W[seq[s]], b[0])) continue; const a = seq.slice(s, s + b.length + 1).map(i => W[i]); if (seq.length - s < b.length + 2 || seq.length - s > 26) continue;
        if (match(b, a)[0] >= b.length - (b.length > 5 ? 1 : 0)) { const A = seq.slice(s); groups.push({ opts: [A, B], live: A, pick: 0, short: 1 }); q = e - 1; B.done = 1; break; }
      }
      if (B.done) continue;
    }
    seq.push(L[q]);
  }
  // one word slips need no take list, just a cut
  const slips = [], takes = [];
  for (const g of groups) { const real = g.opts.filter((o, k) => k === g.pick || o.length >= 3); if (real.length < 2) slips.push(...g.opts.flatMap((o, k) => k === g.pick ? [] : o)); else { slips.push(...g.opts.filter((o, k) => k !== g.pick && o.length < 3).flat()); takes.push({ opts: real, pick: real.indexOf(g.opts[g.pick]) }); } }
  const live = new Set(seq), lost = L.filter(i => !live.has(i) && !takes.some(t => t.opts.some(o => o.includes(i))) && !slips.includes(i));
  return { takes, gave, asides: [...aside], slips: [...slips, ...lost] };
}
// Mark the words so only the chosen take is left.
export function applyTakes(S, found) {
  for (const i of [...found.asides, ...found.slips]) S.words[i].cut = S.words[i].auto = 1;
  S.takes = found.takes.map(t => ({ opts: t.opts, pick: t.pick })); S.takes.forEach((_, k) => use(S, k, S.takes[k].pick));
}
export function use(S, k, pick) { const t = S.takes[k]; t.opts.forEach((o, j) => { if (j !== pick) for (const i of o) S.words[i].cut = 1; }); for (const i of t.opts[pick]) if (!S.words[i].auto) delete S.words[i].cut; t.pick = pick; }
