// The first page: a text becomes drawings while it is written.
import { placed } from '../../../src/place.ts';
import * as show from './show.js';
import { $, carry, take } from './tools.js';
import * as words from './words.js';

const data = JSON.parse($('#data').textContent), index = words.index(data.icons, data.small);
const field = $('#field'), mirror = $('#mirror'), result = $('#result'), wall = $('#wall');
const first = field.value;

/** The corner that an icon asks for, if the mark is one that stands in a corner. */
const corner = (name, mark) => (data.corners.includes(mark) ? data.icons[name].markAt : undefined);
const art = (name, mark, set) => show.again(name, mark, set, corner(name, mark));

/** Only the illustrations of the wall and the marks are in the page. The rest comes in files, by the first letter of its ids. */
const FILES = { s: 'icons', d: 'variants', x: 'contrast', o: 'contrast', y: 'contrast-illustrations', p: 'contrast-illustrations' }, asked = {};
/** Gets a file once. A <use> that waits for one of its drawings shows it by itself. */
const load = file => (asked[file] ??= fetch(`drawings/${file}.svg`).then(async answer => {
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  $('#store').insertAdjacentHTML('beforeend', await answer.text());
  return true;
}).catch(() => { delete asked[file]; })); // asked again the next time it is needed
/** Whether the last drawing asked for is still on its way. */
let late = false;
/** The shapes of a drawing. One that is not here yet is drawn as soon as its file has come. */
function shapes(id) {
  const found = document.getElementById(id);
  if (!found) {
    late = true;
    load(FILES[id[0]]).then(came => { if (came && document.getElementById(id)) draw(); else if (late) panel.wait(true, true); });
  }
  return found?.innerHTML ?? '';
}
const drawing = (name, mark, set = 'illustrations', strong = false) => shapes(`${show.SETS[set][strong ? 'strong' : 'name']}-${name}`)
  + (mark ? placed(shapes(`${show.SETS[set][strong ? 'over' : 'mark']}-${mark}`), show.SETS[set].canvas, corner(name, mark)) : '');

/** What the visitor chose for a found word, by its place: another icon, or null to leave it out. */
let picks = new Map(), hits = [], steps = [], before = new Set();

const sets = $('#sets').elements;
/** The set of the wall, and of what one icon gives. A sentence is a large picture, so it always takes the illustrations. */
const set = () => (steps.length > 1 ? 'illustrations' : sets.set.value);

const panel = take({
  set,
  steps: () => steps.map(({ name, word }) => ({ name, word, ...(steps.length === 1 && panel.look()) })),
  drawn: () => $('.drawn > svg', result),
  file: () => (steps.length > 1 ? steps.map(({ name }) => name).join('-').slice(0, 80) : [steps[0].name, panel.look().mark].filter(Boolean).join('-')),
  change(what) {
    if (what === 'set') return choose(panel.panel.elements.set.value);
    dress();
  },
});

/** Puts what was chosen on the drawing. */
function dress() {
  const drawn = $('.drawn', result);
  if (!drawn) return;
  drawn.dataset.theme = panel.theme();
  if (steps.length === 1) {
    late = false;
    const look = panel.look(), made = show.dressed(drawing(steps[0].name, look.mark, set(), Boolean(look.contrast)), { theme: panel.theme(), ...look });
    // the drawing before it stays until the new one is here
    if (!late) for (const shown of drawn.querySelectorAll('svg')) shown.innerHTML = made;
  }
  panel.wait(late);
  panel.write();
}

/** The line runs from drawing to drawing, so it does not show through an open one. */
function tie() {
  const sides = [...result.querySelectorAll('.figure .drawn > svg > .step')].map(group => {
    const { x, width } = group.getBBox(), at = group.transform.baseVal.consolidate().matrix.e;
    return [at + x, at + x + width];
  });
  result.querySelectorAll('.figure .drawn > svg > line').forEach((line, i) => {
    line.setAttribute('x1', sides[i][1] + 8);
    line.setAttribute('x2', Math.max(sides[i][1] + 8, sides[i + 1][0] - 8));
  });
}

/** Each found word with its count, so that a second "truck" is told from the first. */
const labels = () => { const seen = {}; return hits.map(({ word }) => { const w = word.toLowerCase(); return `${w} ${seen[w] = (seen[w] ?? 0) + 1}`; }); };

/** The text as it lies under the field, with the drawings of the words that have one. */
const under = (text, steps) => show.mirror(text, steps.map(({ hit, name }) => ({ ...hit, icons: [name] })), art);

function draw() {
  stop();
  const text = field.value;
  const found = words.read(index, text);
  hits = (found.length ? found : words.guess(index, text)).map((hit, at) => ({ ...hit, at }));
  const last = steps.length === 1 ? steps[0].name : '';
  steps = hits.filter(({ at }) => picks.get(at) !== null).map(hit => ({ at: hit.at, name: picks.get(hit.at) ?? hit.icons[0], word: hit.word, hit }));
  const left = hits.filter(({ at }) => picks.get(at) === null);
  const only = steps.length === 1 ? steps[0].name : '';
  if (only !== last) {
    $('#variants .pics').innerHTML = only && show.variants(only, { icons: data.icons, art, folder: 'icons/' });
    $('#marks .pics').innerHTML = only && show.marked(only, { marks: data.marks, art });
  }

  late = false;
  mirror.innerHTML = under(text, steps);
  // only a drawing that was not there a moment ago appears with a movement
  const now = new Set();
  mirror.querySelectorAll('b').forEach((phrase, i) => {
    const key = `${steps[i].word} ${steps[i].name}`;
    phrase.classList.toggle('new', !before.has(key));
    now.add(key);
  });
  before = now;

  const view = { icons: data.icons, art, drawing, theme: panel.theme(), set: set(), sizes: data.sizes };
  result.innerHTML = steps.length > 1 ? show.row(steps, left, view) : only ? show.one(steps[0], left, view)
    : left.length ? show.start([]) + show.leftOut(left) : text.trim() ? show.nothing(text) : show.start(data.tries);
  $('#zone').dataset.view = steps.length > 1 ? 'row' : only ? 'one' : 'none';
  panel.panel.hidden = !steps.length;
  for (const row of ['#marks', '#which', '#hues', '#finishes', '#contrasts']) $(row).hidden = !only;
  $('#skins').hidden = !only || !data.icons[only].skin?.includes(set());
  $('#variants').hidden = !$('#variants a');
  panel.panel.elements.set.value = sets.set.value;
  carry(sets.set.value, $('#zone'));
  tie();
  dress();

  light(steps);
  invite();
}

function light(steps) {
  const lit = show.lit(steps, data.icons);
  for (const old of wall.querySelectorAll('.lit')) if (!lit.has(old.dataset.icon)) old.classList.remove('lit');
  for (const name of lit) document.getElementById(`w-${name}`).classList.add('lit');
}

/** While the example stands there untouched, a cursor and a hint say that the text can be changed. */
function invite() {
  $('.caret', mirror)?.remove();
  const untouched = field.value === first && !picks.size;
  $('#hint').classList.toggle('gone', !untouched);
  if (!untouched || document.activeElement === field) return;
  const { lastChild: end } = mirror; // the text under the field ends with a line break, and the cursor goes before it
  end.splitText(end.length - 1).before(caret());
}
const caret = () => Object.assign(document.createElement('span'), { className: 'caret' });

// The example is typed once, as a visitor would type it. Only its look changes: the field and the figure hold all of it
// from the start, so nothing moves, and a screen reader reads the whole text.
const root = document.documentElement;
let typing;
function type() {
  const text = field.value, all = kind => [...result.querySelectorAll(`.figure ${kind}`)];
  // what appears with each drawing: the drawing, its word, its buttons, and the line to the one before
  const parts = [all('.drawn > svg > .step'), all('.drawn > svg > text'), all('li'), [undefined, ...all('.drawn > svg > line')]];
  let shown = -1;
  const step = at => {
    const written = steps.filter(({ hit }) => hit.end <= at);
    mirror.innerHTML = under(text.slice(0, at), written).slice(0, -1);
    mirror.append(caret(), Object.assign(document.createElement('span'), { className: 'rest', textContent: `${text.slice(at)}\n` }));
    const drawn = written.length > shown;
    if (drawn) {
      shown = written.length;
      if (shown) [...mirror.querySelectorAll('b')].at(-1).classList.add('new');
      for (const part of parts) part.forEach((element, i) => element?.classList.toggle('later', i >= shown));
      light(written);
    }
    if (at === text.length) typing = setTimeout(stop, 250);
    // a moment to see each drawing arrive
    else typing = setTimeout(step, drawn ? 250 : 45, at + 1);
  };
  root.dataset.example = 'typed';
  step(0);
}
/** Shows all of the example at once. */
function stop() {
  if (!typing) return;
  clearTimeout(typing);
  typing = undefined;
  delete root.dataset.example;
  for (const part of result.querySelectorAll('.later')) part.classList.remove('later');
  mirror.innerHTML = under(field.value, steps);
  light(steps);
  invite();
}

// The address holds what is on the page: #bell for an icon, #say=… for a text, with the drawings that were swapped,
// and before it ?set=icons if the small set is chosen. An address that starts with # leaves that part as it is.
const address = () => {
  if (field.value === first && !picks.size) return location.pathname + location.search;
  const name = field.value.trim().toLowerCase().replace(/ /g, '-');
  if (!picks.size && Object.hasOwn(data.icons, name)) return `#${name}`;
  return `#${new URLSearchParams({ say: field.value, ...(picks.size && { pick: [...picks].map(([at, icon]) => `${at}:${icon ?? ''}`).join(',') }) })}`;
};
let waiting;
const written = () => { clearTimeout(waiting); history.replaceState(null, '', address()); };
const announce = () => { $('#said').textContent = steps.length > 1 ? `${steps.length} drawings: ${steps.map(({ name }) => name).join(', ')}` : steps.length ? steps[0].name : field.value.trim() ? 'Nothing found' : ''; };

/** Shows the other set on the wall, and in the result if it is one icon. */
function choose(name) {
  sets.set.value = name;
  if (name === 'icons') load('icons');
  history.replaceState(null, '', show.withSet(location.href, name));
  carry(name);
  draw();
}
$('#sets').addEventListener('change', ({ target }) => {
  if (target.id !== 'goto') return choose(sets.set.value);
  document.getElementById(`area-${target.value}`)?.scrollIntoView();
  target.value = ''; // so that the same category can be chosen again
});
$('#sets').addEventListener('submit', event => event.preventDefault());

/** Whether the page was opened with Back or a reload, or was scrolled before this script came. */
let returned = performance.getEntriesByType('navigation')[0]?.type !== 'navigate' || scrollY > 0;
function follow() {
  sets.set.value = show.setOf(location.href);
  if (sets.set.value === 'icons') load('icons');
  carry(sets.set.value);
  const hash = location.hash.slice(1), said = new URLSearchParams(hash);
  if (hash.startsWith('area-')) return;
  picks = new Map((said.get('pick') ?? '').split(',').map(pair => pair.split(':')).filter(([at, icon]) => /^\d+$/.test(at) && (icon === '' || Object.hasOwn(data.icons, icon ?? ' '))).map(([at, icon]) => [Number(at), icon || null]));
  const text = show.textOf(location.href, data.icons);
  stop(); // while the field still holds the example that is being typed
  field.value = text?.slice(0, field.maxLength) ?? first;
  draw();
  // a link opens at the sentence, below the banner. After Back or a reload the browser returns to the old place by itself
  if (text !== undefined && !returned) $('.say').scrollIntoView();
  returned = false;
}

field.addEventListener('input', () => {
  try { sessionStorage.setItem('wrote', 'yes'); } catch {}
  // what was chosen for a word stays with it while the text around it changes
  const chosen = new Map(labels().map((label, at) => [label, picks.get(at)]).filter(([, pick]) => pick !== undefined));
  picks = new Map();
  draw();
  if (chosen.size) {
    labels().forEach((label, at) => { if (chosen.has(label)) picks.set(at, chosen.get(label)); });
    if (picks.size) draw();
  }
  clearTimeout(waiting);
  waiting = setTimeout(() => { written(); announce(); }, 500);
});
field.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  if (matchMedia('(pointer: coarse)').matches) field.blur(); // puts the phone's keyboard away
});
// the example gives way to the first thing that is typed
// (some browsers set the cursor only after the click, so both events are answered, and a moment later)
for (const event of ['focus', 'click']) field.addEventListener(event, () => setTimeout(() => { if (field.value === first && document.activeElement === field) field.select(); }), { once: true });

result.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { swap, leave, back, at, try: text } = button.dataset;
  let next;
  if (text !== undefined) {
    field.value = text;
    field.focus();
  } else if (swap) {
    picks.set(Number(at), swap);
    next = `[data-at="${at}"], #name`;
  } else if (leave) {
    picks.set(Number(leave), null);
    next = `[data-back="${leave}"]`;
  } else if (back) {
    picks.delete(Number(back));
    next = `[data-leave="${back}"], #name`;
  }
  if (text !== undefined) picks = new Map();
  draw();
  written();
  announce();
  // the button that was pressed has been drawn again
  if (next) $(next, result)?.focus();
});

for (const event of ['focus', 'blur']) field.addEventListener(event, invite);
for (const event of ['pointerdown', 'keydown', 'focusin']) document.addEventListener(event, stop, true);

follow();
if (root.dataset.link) root.dataset.link = 'drawn';
addEventListener('popstate', follow);
// the buttons, the wall of small icons and the variants are ready before they are asked for, but not before the page is there
const rest = () => {
  // the browser has laid out the drawing of a link by the second frame
  requestAnimationFrame(() => requestAnimationFrame(() => { delete root.dataset.link; }));
  setTimeout(() => load('icons').then(() => load('variants')));
};
if (document.readyState === 'complete') rest(); else addEventListener('load', rest);
// a page that opens in the background waits until it is seen
if (root.dataset.example) {
  root.dataset.example = 'typed';
  requestAnimationFrame(type);
}
