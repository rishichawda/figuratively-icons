// Finds the icons that a text is about. No AI and no request: it compares words with names, tags and meanings.
// The build uses this file too, so it touches nothing of the browser.
const LONGEST = 4; // words in one phrase
const TOKEN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

/** A word without its ending, so that "trucks" and "truck" are the same. Short words are left alone. */
function stem(word) {
  let w = word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (w.length > 4 && /ie[sd]$/.test(w)) w = `${w.slice(0, -3)}y`;
  else if (/(x|ch|sh|ss|us)es$/.test(w)) w = w.slice(0, -2);
  else if (w.length > 3 && /[^s]s$/.test(w)) w = w.slice(0, -1);
  const short = w.replace(/(ing|ed)$/, '');
  if (short !== w && short.length > 2 && /[aeiouy]/.test(short)) w = short.replace(/([bdgmnprt])\1$/, '$1');
  return w.length > 4 ? w.replace(/e$/, '') : w;
}
const same = list => [...list].sort().join(' ');

function index(icons, small) {
  const skip = new Set(small);
  const stems = text => (text.match(TOKEN) ?? []).flatMap(w => w.split('-')).filter(w => !skip.has(w.toLowerCase())).map(stem);
  const entries = Object.entries(icons).map(([name, { tags, standsFor, variantOf }]) => {
    const own = stems(name);
    const tagged = tags.map(stems);
    return { name, variant: Boolean(variantOf), own, key: same(own), tagged, keys: tagged.map(same), stands: stems(standsFor) };
  });
  return { entries, skip };
}

/** Icons for these words, best first: the name, then a tag, where an earlier tag counts more. The plain icon comes before a variant. Two names can have the same words, as in text-to-speech and speech-to-text, and then the order of the words decides. */
function exact({ entries }, stems) {
  const key = same(stems), typed = stems.join(' ');
  return entries.map(entry => [entry.key === key ? (entry.own.join(' ') === typed ? -2 : -1) : entry.keys.includes(key) ? entry.keys.indexOf(key) + (entry.variant ? 100 : 0) : Infinity, entry.name])
    .filter(([place]) => place < Infinity).sort((a, b) => a[0] - b[0]).map(([, name]) => name);
}

const tokens = (text, skip) => [...text.matchAll(TOKEN)].map(m => ({ word: m[0], start: m.index, end: m.index + m[0].length, small: skip.has(m[0].toLowerCase()) }));

/** The words of a text that have a drawing, in order: where they are, and their icons with the best one first. */
function read(index, text) {
  const all = tokens(text, index.skip), hits = [];
  for (let i = 0; i < all.length;) {
    let used = 1;
    for (let n = all[i].small ? 0 : Math.min(LONGEST, all.length - i); n; n--) {
      const part = all.slice(i, i + n), { start } = part[0], { end } = part.at(-1);
      // a phrase ends with a word of its own, and does not go over a comma or a line
      if (part.at(-1).small || /[^\p{L}\p{N}\s'’-]|\n/u.test(text.slice(start, end))) continue;
      const icons = exact(index, part.filter(t => !t.small).flatMap(t => t.word.split('-')).map(stem));
      if (!icons.length) continue;
      if (hits.at(-1)?.icons[0] !== icons[0]) hits.push({ start, end, word: text.slice(start, end).replace(/\s+/g, ' '), icons });
      used = n;
      break;
    }
    i += used;
  }
  return hits;
}

/** For a single word that names nothing yet: icons whose name, tag or meaning has it or starts with it. */
function guess(index, text) {
  const [only, ...more] = tokens(text, index.skip).filter(t => !t.small);
  if (!only || more.length || only.word.length < 2) return [];
  const w = stem(only.word), raw = only.word.toLowerCase();
  const starts = raw.length > 2 ? part => part.startsWith(raw) || part.startsWith(w) : () => false;
  const score = e => e.own.includes(w) ? 6 : e.name.startsWith(raw) ? 5 : e.tagged.flat().includes(w) ? 4 : e.stands.includes(w) ? 3 : e.own.some(starts) ? 2 : e.tagged.flat().some(starts) ? 1 : 0;
  const icons = index.entries.map(e => [score(e) && score(e) - (e.variant ? 0.5 : 0), e.name]).filter(([s]) => s).sort((a, b) => b[0] - a[0]).map(([, name]) => name);
  return icons.length ? [{ start: only.start, end: only.end, word: only.word, icons }] : [];
}

export { index, read, guess };
