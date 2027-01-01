// The page of one icon.
import { placed } from '../../../src/place.ts';
import { SETS, dressed, setOf, withSet } from './show.js';
import { $, carry, take } from './tools.js';

const stages = [...document.querySelectorAll('.drawn')], name = $('h1').textContent;
const plain = new Map(stages.map(stage => [stage, $('svg', stage).innerHTML]));
const { panel, write, theme, look } = take({
  steps: () => [{ name, word: name.replace(/-/g, ' '), ...look() }],
  drawn: () => $('svg', stages.find(stage => stage.dataset.set === set())), file: () => [name, look().mark].filter(Boolean).join('-'), set: () => set(),
  change(what) {
    if (what === 'set') {
      history.replaceState(null, '', withSet(location.href, set()));
      carry(set());
    }
    update();
  },
});
const set = () => panel.elements.set.value;
const shapes = id => document.getElementById(id).innerHTML;

function update() {
  $('#contrasts').hidden = set() !== 'icons';
  const skins = $('#skins');
  if (skins) skins.hidden = !skins.dataset.sets.split(' ').includes(set());
  const { mark, contrast, ...options } = look(), { at } = $('#marks :checked').dataset;
  for (const stage of stages) {
    stage.dataset.theme = theme();
    const { mark: id, canvas } = SETS[stage.dataset.set], shown = stage.dataset.set === set();
    const drawing = (shown && contrast ? shapes(`x-${name}`) : plain.get(stage)) + (mark ? placed(shapes(`${shown && contrast ? 'o' : id}-${mark}`), canvas, at) : '');
    // the hidden stage stays as it is, because Chrome does not find a gradient whose first owner is hidden
    for (const svg of stage.querySelectorAll('svg')) svg.innerHTML = shown ? dressed(drawing, { theme: theme(), contrast, ...options }) : drawing;
  }
  write();
}

panel.elements.set.value = setOf(location.href);
carry(set());
update();
