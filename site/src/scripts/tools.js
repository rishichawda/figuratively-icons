// What all pages share: the page's colour, copying, saving, and the panel to change and take a drawing.
import { SETS, code, counted, withSet } from './show.js';

const $ = (selector, within = document) => within.querySelector(selector);
const page = document.documentElement;
/** Remembers a choice on this device. A browser that forbids it just forgets. */
const keep = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
const kept = key => { try { return localStorage.getItem(key); } catch { return null; } };

const colour = $('#theme');
const tell = () => colour.setAttribute('aria-checked', page.dataset.theme === 'dusk');
tell();
colour.addEventListener('click', () => {
  page.dataset.theme = page.dataset.theme === 'dusk' ? 'light' : 'dusk';
  keep('theme', page.dataset.theme);
  tell();
  document.dispatchEvent(new Event('page-colour'));
});

const VARIABLE = /var\((--[\w-]+)\)/g;
/** A drawing on the page as a file: its colours written out as they are shown. */
function finished(shown, size) {
  const svg = shown.cloneNode(true);
  const from = [shown, ...shown.querySelectorAll('*')], to = [svg, ...svg.querySelectorAll('*')];
  to.forEach((part, i) => {
    const uses = [...part.attributes].filter(({ value }) => value.includes('var('));
    const style = uses.length && getComputedStyle(from[i]);
    for (const use of uses) use.value = use.value.replace(VARIABLE, (_, name) => style.getPropertyValue(name).trim());
    for (const note of ['data-line', 'data-area']) part.removeAttribute(note);
  });
  svg.removeAttribute('class');
  const { width, height } = shown.viewBox.baseVal;
  // a figure has a size of its own; a single drawing has the size of its set, like the files of the package
  const own = Object.values(SETS).find(({ canvas }) => canvas === width && canvas === height)?.size;
  const [w, h] = size ?? (own ? [own, own] : [width, height]);
  for (const [name, value] of Object.entries({ xmlns: 'http://www.w3.org/2000/svg', width: w, height: h, fill: 'none', 'stroke-width': width === 24 ? '1.25' : '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) svg.setAttribute(name, value);
  return new XMLSerializer().serializeToString(svg);
}

/** Runs what a button does, and shows for a moment, on it and to screen readers, how it went. It can be pressed again at once. */
const labels = new Map();
async function press(button, done, work) {
  const label = labels.get(button)?.label ?? button.textContent;
  let words = done;
  try { await work(); } catch { words = "Didn't work"; }
  clearTimeout(labels.get(button)?.timer);
  button.textContent = words;
  $('#said').textContent = words;
  labels.set(button, { label, timer: setTimeout(() => { button.textContent = label; $('#said').textContent = ''; labels.delete(button); }, 1600) });
}
const copy = (button, words) => press(button, 'Copied', () => navigator.clipboard.writeText(words));
for (const button of document.querySelectorAll('.copy')) button.addEventListener('click', () => copy(button, $('code', button.parentElement).textContent));

function save(blob, name) {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** The typeface of a figure's words, for the picture: a picture cannot use the fonts of the page. */
async function typeface() {
  try {
    const face = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules]).find(rule => rule instanceof CSSFontFaceRule && /Gabarito/.test(rule.style.fontFamily) && rule.style.fontWeight === '600');
    const file = await (await fetch(new URL(/url\("?([^")]+)/.exec(face.style.src)[1], face.parentStyleSheet.href ?? location.href))).blob();
    const address = await new Promise((done, fail) => { const reader = new FileReader(); reader.onload = () => done(reader.result); reader.onerror = fail; reader.readAsDataURL(file); });
    return `<style>@font-face { font-family: Gabarito; font-weight: 600; src: url(${address}); }</style>`;
  } catch { return ''; } // the words take the reader's own typeface
}

/** A drawing as a PNG on a clear ground: 1024 px for one icon, three times its size for a figure. */
async function png(shown) {
  const { width, height } = shown.viewBox.baseVal;
  const scale = width === height ? 1024 / width : Math.min(3, 8192 / width);
  const size = [Math.round(width * scale), Math.round(height * scale)];
  let drawing = finished(shown, size);
  if (shown.querySelector('text')) drawing = drawing.replace('>', `>${await typeface()}`);
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(drawing)}`;
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: size[0], height: size[1] });
  canvas.getContext('2d').drawImage(image, 0, 0, ...size);
  return new Promise((done, fail) => canvas.toBlob(blob => (blob ? done(blob) : fail(new Error('no picture'))), 'image/png'));
}

/**
 * Connects the panel. `steps` gives the icons to write code for, `drawn` the drawing on the page, `file` its name,
 * `set` the set it is from, and `change` is called with the name of what was chosen. `look` gives the choices for one drawing that count.
 */
function take({ steps, drawn, file, set, change }) {
  const panel = $('#take'), chosen = panel.elements, tool = $('#for-tool');
  const theme = () => chosen.theme.value;
  /** A row that is hidden has nothing to choose. */
  const look = () => counted(Object.fromEntries([...panel.querySelectorAll('.row:not([hidden]) input:checked')].map(({ name, value }) => [name, value])), theme());
  /** Switches off the rows that change nothing beside the other choices. */
  function limit() {
    const mono = theme() === 'mono';
    for (const [row, off] of [['#hues', mono], ['#skins', mono || Boolean(chosen.hue.value)], ['#contrasts', theme() === 'dusk']]) for (const input of panel.querySelectorAll(`${row} input`)) input.disabled = off;
  }
  /** While a drawing is still on its way there is nothing to take. `failed` says that it will not come. */
  let waiting = false;
  function wait(on, failed = false) {
    waiting = on;
    for (const button of panel.querySelectorAll('.acts button')) button.disabled = on;
    $('#missing').hidden = !failed;
  }
  function write() {
    limit();
    if (!steps().length) return;
    $('#lines').textContent = code(tool.value, steps(), theme(), tool.value === 'html' && !waiting ? finished(drawn()) : '', set());
    $('#setup').href = $('#setup').href.replace(/#.*/, `#${tool.value}`);
  }
  chosen.theme.value = page.dataset.theme;
  if ([...tool.options].some(({ value }) => value === kept('tool'))) tool.value = kept('tool');
  document.addEventListener('page-colour', () => { chosen.theme.value = page.dataset.theme; change(); });
  panel.addEventListener('submit', event => event.preventDefault());
  panel.addEventListener('change', ({ target }) => {
    if (target === tool) { keep('tool', tool.value); write(); } else change(target.name);
  });
  $('#copy-png').addEventListener('click', ({ currentTarget }) => press(currentTarget, 'Copied', () => navigator.clipboard.write([new ClipboardItem({ 'image/png': png(drawn()) })])));
  $('#save-png').addEventListener('click', ({ currentTarget }) => press(currentTarget, 'Saved', async () => save(await png(drawn()), `${file()}.png`)));
  $('#copy-svg').addEventListener('click', ({ currentTarget }) => copy(currentTarget, finished(drawn())));
  $('#save-svg').addEventListener('click', ({ currentTarget }) => press(currentTarget, 'Saved', async () => save(new Blob([finished(drawn())], { type: 'image/svg+xml' }), `${file()}.svg`)));
  return { panel, write, wait, theme, look };
}

/** Puts the chosen set in every link to a page that shows it, so that it is kept on the way there and back. */
function carry(set, within = document) {
  for (const link of within.querySelectorAll('a[href]:not([href^="#"], [download])')) {
    if (link.origin === location.origin && link.pathname.endsWith('/') && !link.pathname.endsWith('/use/')) link.href = withSet(link.href, set);
  }
}

export { $, keep, kept, take, carry };
