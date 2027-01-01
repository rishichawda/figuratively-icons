import { HUES, MARKS, SKINS, THEMES, icons, svg, type DrawOptions, type IconName, type IconSet } from '../src/index.ts';

const form = document.querySelector<HTMLFormElement>('#choices')!;
const list = document.querySelector<HTMLUListElement>('#icons')!;
const { find, set, theme, hue, skin, finish, contrast, mark } = form.elements as unknown as { find: HTMLInputElement } & Record<'set' | 'theme' | 'hue' | 'skin' | 'finish' | 'contrast' | 'mark', HTMLSelectElement>;
/** The size a drawing is placed at: its own canvas. */
const PLACED: Record<IconSet, number> = { icons: 24, illustrations: 144 };
theme.append(...THEMES.map(name => new Option(name)));
hue.append(...HUES.map(name => new Option(name)));
skin.append(...SKINS.map(name => new Option(name)));
mark.append(...MARKS.map(name => new Option(name)));

/** What is chosen, without the choices that are left as they are or change nothing. */
const options = (): DrawOptions => Object.fromEntries(Object.entries({ theme, hue, skin, finish, contrast, mark }).filter(([, choice]) => choice.value && !choice.disabled).map(([name, choice]) => [name, choice.value]));
const drawn = (name: IconName, size?: number): string => svg(name, { set: set.value as IconSet, ...options(), size });

const tiles = (Object.keys(icons) as IconName[]).map(name => {
  const tile = document.createElement('li'), button = document.createElement('button');
  button.type = 'button';
  button.title = icons[name].standsFor;
  button.addEventListener('click', () => parent.postMessage({ pluginMessage: { name: [name, mark.value].filter(Boolean).join('-'), svg: drawn(name, PLACED[set.value as IconSet]) } }, '*'));
  tile.append(button);
  return { name, tile, button, words: ` ${[name, name.replace(/-/g, ' '), icons[name].standsFor, ...icons[name].tags].join(' ').toLowerCase()}` };
});

function draw(): void {
  hue.disabled = theme.value === 'mono';
  skin.disabled = hue.disabled || hue.value !== '';
  contrast.disabled = theme.value === 'dusk' || set.value !== 'icons';
  list.dataset.theme = theme.value;
  list.dataset.set = set.value;
  for (const { name, button } of tiles) button.innerHTML = `${drawn(name)}<span>${name}</span>`;
}
function search(): void {
  const words = find.value.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const found = tiles.filter(({ words: own }) => words.every(word => own.includes(` ${word}`)));
  // taken out and not hidden, because Chrome does not find a gradient whose first owner is hidden
  list.replaceChildren(...found.map(({ tile }) => tile));
  document.querySelector<HTMLElement>('#none')!.hidden = found.length > 0;
}
// not on the form: leaving the search box is a change too, and drawing again under a pressed button loses the click
for (const choice of [set, theme, hue, skin, finish, contrast, mark]) choice.addEventListener('change', draw);
find.addEventListener('input', search);
form.addEventListener('submit', event => event.preventDefault());
draw();
search();
