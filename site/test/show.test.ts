import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transformSync } from 'esbuild';
import { compile } from 'svelte/compiler';
import { parse } from 'vue/compiler-sfc';
import { svg } from '../../src/draw.ts';
import { PAINTS, applyPaint } from '../../src/paint.ts';
import { CORNERS, placed } from '../../src/place.ts';
import * as pack from '../../src/index.ts';
import * as show from '../src/scripts/show.js';
import * as words from '../src/scripts/words.js';
import { data } from './built.ts';

interface Step extends Pick<pack.DrawOptions, 'hue' | 'skin' | 'finish' | 'contrast' | 'mark'> { name: pack.IconName; word: string }
const drawingOf = (name: pack.IconName) => `[${name}]`;
const index = words.index(data.icons, data.small);
/** What the first page shows for one word. */
const one = (text: string, set?: pack.IconSet): string => {
  const [hit] = words.read(index, text);
  return show.one({ at: 0, name: hit!.icons[0], word: hit!.word, hit }, [], { icons: data.icons, marks: data.marks, art: (name: string, _?: string, from = 'illustrations') => `[${from}/${name}]`, drawing: drawingOf, theme: 'light', set, sizes: data.sizes });
};

const steps: Step[] = [{ name: 'switch', word: 'switch' }, { name: 'truck', word: "driver's van" }, { name: 'truck', word: 'truck' }, { name: 'function', word: 'function' }];
const single: Step[] = [{ name: 'door-open', word: 'door open', hue: 'green', mark: 'check' }];

test('code for a row or one icon compiles in every tool', () => {
  for (const list of [steps, single]) for (const theme of ['light', 'dusk'] as const) {
    transformSync(show.code('react', list, theme), { loader: 'jsx' });
    transformSync(show.code('javascript', list, theme), { loader: 'js' });
    compile(show.code('svelte', list, theme), {});
    const vue = parse(show.code('vue', list, theme));
    assert.deepEqual(vue.errors, []);
    transformSync(vue.descriptor.scriptSetup!.content, { loader: 'js' });
  }
});

test('an icon that is used twice is imported once', () => {
  assert.equal(show.code('react', steps, 'light').match(/illustrations\/truck'/g)!.length, 1);
});

test('the JavaScript call draws what is shown', () => {
  for (const [set, size] of [['illustrations', 96], ['icons', 24]] as const) {
    const code = show.code('javascript', single, 'dusk', '', set);
    assert.ok(code.includes(`from 'figuratively-icons/${set}/door-open';`));
    const drawn = new Function('svg', 'doorOpen', `return ${/svg\((.*)\);/.exec(code)![0]}`)(svg, pack[set]['door-open']) as string;
    assert.equal(drawn, pack.svg('door-open', { set, theme: 'dusk', hue: 'green', mark: 'check', size, title: 'Door open' }));
  }
});

test('Mermaid gets a chain of named icons, and says what it cannot show', () => {
  assert.equal(show.code('mermaid', steps.slice(0, 2), 'light'), 'flowchart LR\n  a@{ icon: "figuratively:switch", label: "switch", w: 96, h: 96 }\n  b@{ icon: "figuratively:truck", label: "driver\'s van", w: 96, h: 96 }\n  a --> b');
  assert.match(show.code('mermaid', single, 'light'), /^%% .*own colours, flat, no mark\n/);
  assert.match(show.code('mermaid', steps.slice(0, 1), 'light', '', 'icons'), /^%% .*illustration.*\nflowchart LR\n/);
});

test('HTML names the finished file, or carries the drawing when no file has it', () => {
  assert.match(show.code('html', [{ name: 'truck', word: 'truck' }], 'dusk'), /<img src="node_modules\/figuratively-icons\/dist\/svg\/illustrations\/dusk\/truck\.svg" width="96" height="96" alt="Truck">/);
  assert.match(show.code('html', [{ name: 'truck', word: 'truck' }], 'dusk', '', 'icons'), /dist\/svg\/icons\/dusk\/truck\.svg" width="24" height="24"/);
  assert.equal(show.code('html', single, 'light', '<svg>drawn</svg>'), '<svg>drawn</svg>');
});

test('typed text never becomes markup', () => {
  const text = '<img src=x> & "truck"\n';
  const start = text.indexOf('truck');
  const html = show.mirror(text, [{ start, end: start + 5, word: 'truck', icons: ['truck'] }], name => `[${name}]`);
  assert.ok(html.startsWith('&lt;img src=x> &amp; &quot;<b>'));
  assert.doesNotMatch(show.nothing('<script>'), /<script>/);
});

test('the drawing of a phrase hangs on its first word, so a line break cannot move it', () => {
  const text = 'opens the door';
  assert.equal(show.mirror(text, [{ start: 0, end: 14, word: text, icons: ['door-open'] }], () => '*'), '<b><i>opens*</i> the door</b>\n');
});

test('the wall lights the icon that was named, or all that a wider word can be', () => {
  const step = (name: pack.IconName, word: string, icons: string[]) => ({ at: 0, name, word, hit: { start: 0, end: 1, word, icons } });
  assert.deepEqual([...show.lit([step('bell', 'Bell', ['bell', 'siren'])], data.icons)], ['bell']);
  assert.deepEqual([...show.lit([step('bell-off', 'bell off', ['bell-off', 'siren'])], data.icons)], ['bell']);
  assert.deepEqual([...show.lit([step('truck', 'delivery', ['truck', 'scooter'])], data.icons)], ['truck', 'scooter']);
  assert.deepEqual([...show.lit([step('truck', 'delivery', ['truck', 'scooter']), step('door-open', 'open door', ['door-open'])], data.icons)], ['truck', 'door']);
});

test('a row has each drawing, its word below, and a line between neighbours', () => {
  const row = show.picture(steps, drawingOf);
  assert.equal(row.match(/<line /g)!.length, steps.length - 1);
  assert.deepEqual([...row.matchAll(/<text [^>]*>([^<]*)</g)].map(m => m[1]), steps.map(s => s.word));
  assert.deepEqual([...row.matchAll(/<g class="step" [^>]*>\[([a-z-]+)\]/g)].map(m => m[1]), steps.map(s => s.name));
});

test('a choice is painted by the package, from the drawing on the page, and without one the drawing stays as it is', () => {
  const onPage = (shapes: string): string => shapes.replace(/(fill|stroke)="(?!none)([^"]+)"/g, (_, attribute: string, name: string) => `${attribute}="var(--i-${name.replace('.', '-')})"`);
  const all = PAINTS.map(name => `<path fill="${name}" d="M0 0"/>`).join('') + '<path stroke="page" data-area="" d="M0 0"/>';
  assert.equal(show.dressed(onPage(all), { theme: 'dusk' }), onPage(all));
  for (const options of [{ hue: 'green' }, { skin: 'dark' }, { finish: 'soft' }] as const) for (const theme of pack.THEMES) {
    const { finish, ...rest } = options as pack.DrawOptions;
    assert.equal(show.dressed(onPage(all), { theme, ...options }), applyPaint(all, { theme, ...rest, soft: finish === 'soft' }), JSON.stringify({ theme, ...options }));
  }
});

test('a choice counts only where it changes something', () => {
  const all = { hue: 'blue', skin: 'dark', finish: 'soft', contrast: 'more', mark: 'check' };
  assert.deepEqual(show.counted(all, 'light'), { hue: 'blue', finish: 'soft', contrast: 'more', mark: 'check' }, 'one tone covers the skin');
  assert.deepEqual(show.counted({ ...all, hue: '' }, 'light'), { skin: 'dark', finish: 'soft', contrast: 'more', mark: 'check' });
  assert.deepEqual(show.counted(all, 'mono'), { finish: 'soft', contrast: 'more', mark: 'check' });
  assert.deepEqual(show.counted(all, 'dusk'), { hue: 'blue', finish: 'soft', mark: 'check' });
  assert.deepEqual(show.counted({ hue: '', skin: undefined, finish: '', contrast: '', mark: '' }, 'light'), {});
});

test('the code names what was chosen, in every tool, and nothing that was not', () => {
  const doctor: Step = { name: 'doctor', word: 'doctor' };
  const options = { skin: 'dark', finish: 'soft', contrast: 'more' } as const;
  for (const tool of ['react', 'vue', 'svelte']) {
    assert.match(show.code(tool, [{ ...doctor, ...options }], 'light', '', 'icons'), /skin="dark" finish="soft" contrast="more"/, tool);
    assert.doesNotMatch(show.code(tool, [doctor], 'light'), /theme|hue|skin|finish|contrast|mark/, tool);
  }
  assert.match(show.code('javascript', [{ ...doctor, ...options }], 'light', '', 'icons'), /\{ skin: 'dark', finish: 'soft', contrast: 'more', size: 24, title: 'Doctor' \}/);
  assert.equal(show.code('html', [{ ...doctor, finish: 'soft' }], 'light', '<svg>drawn</svg>'), '<svg>drawn</svg>');
});

test('one word shows its icon and what it means, and leads to its page', () => {
  for (const [text, name] of [['bell', 'bell'], ['bell off', 'bell-off']] as const) {
    const result = one(text);
    assert.match(result, new RegExp(`<h2 id="name"[^>]*>${name}</h2>`));
    assert.ok(result.includes(`<a href="icons/${name}/">When to use ${name}</a>`));
  }
});

test('the variants are the icon with everything below it, and none for an icon that stands alone', () => {
  const variants = (name: string): string => show.variants(name, { icons: data.icons, art: (other: string) => `[${other}]`, folder: 'icons/' });
  assert.deepEqual([...variants('bell-off').matchAll(/<a href="icons\/([^"]+)\/"( aria-current="true")?>/g)].map(m => m[1]! + (m[2] ? '*' : '')), ['bell', 'bell-notification', 'bell-off*', 'bell-ringing']);
  assert.equal(variants('syringe'), '');
});

test('the marks are one choice that starts with none', () => {
  const marks = (mark?: string): string[] => [...show.marked('bell', { marks: data.marks, art: (_: string, m?: string) => `[${m ?? ''}]`, mark }).matchAll(/name="mark" value="([a-z]*)"( checked)?/g)].map(m => (m[1] || 'none') + (m[2] ? '*' : ''));
  assert.deepEqual(marks(), ['none*', ...pack.MARKS]);
  assert.deepEqual(marks('lock').filter(value => value.endsWith('*')), ['lock*']);
});

test('one icon is shown large in both sets, and one of the small set also in its real sizes', () => {
  const stage = (html: string): string => /<div class="drawn[^>]*>.*?<\/div>/s.exec(html)![0];
  assert.deepEqual([...stage(one('truck', 'icons')).matchAll(/viewBox="0 0 24 24"(?: width="(\d+)")?/g)].map(m => Number(m[1] ?? 0)), [0, 32, 24, 20, 16]);
  assert.equal(stage(one('truck', 'illustrations')).match(/viewBox="0 0 144 144"/g)?.length, 1);
});

test('the buttons under a sentence show icons, because they are smaller than 48 px', () => {
  const row = show.row([{ at: 0, ...steps[1]!, hit: { icons: ['truck'] } }], [], { icons: data.icons, art: (name: string, _?: string, from = 'illustrations') => `[${from}/${name}]`, drawing: drawingOf, theme: 'light' });
  assert.deepEqual([...new Set([...row.matchAll(/\[([a-z]+)\//g)].map(m => m[1]!))], ['icons']);
});

test('a mark stands at the corner that the icon asks for, as in the package', () => {
  for (const set of pack.SETS) {
    const canvas = set === 'icons' ? 24 : 144;
    for (const at of [undefined, ...CORNERS]) assert.ok(show.again('truck', 'check', set, at).includes(placed(`<use href="#${set === 'icons' ? 'n' : 'm'}-check"/>`, canvas, at)), `${set}, ${at}`);
  }
});

test('a text without a drawing says so, and an empty one offers a start that works', () => {
  assert.match(show.nothing('<unicorn>'), /No icon for "&lt;unicorn>" yet/);
  const start = show.start(data.tries);
  for (const text of data.tries) {
    assert.ok(start.includes(`data-try="${text}"`));
    assert.ok(words.read(index, text).length, text);
  }
});

test('a link gives the text of the sentence, and an address that gives none is told from an empty text', () => {
  const icons = { bell: {}, 'bell-off': {} };
  for (const [address, text] of [
    ['https://a.dev/#bell', 'bell'], ['https://a.dev/?set=icons#bell-off', 'bell off'], ['https://a.dev/#say=a+bell%2C+please&pick=0:bell-off', 'a bell, please'], ['https://a.dev/#say=', ''],
    ['https://a.dev/', undefined], ['https://a.dev/?set=icons', undefined], ['https://a.dev/#area-food', undefined], ['https://a.dev/#top', undefined], ['https://a.dev/#toString', undefined],
  ] as const) assert.equal(show.textOf(address, icons), text, address);
});

test('the chosen set stands in an address, and the illustrations, which come first, are not named', () => {
  assert.equal(show.withSet('https://a.dev/icons/bell/', 'icons'), 'https://a.dev/icons/bell/?set=icons');
  assert.equal(show.withSet('https://a.dev/?set=icons#say=a%20bell', 'icons'), 'https://a.dev/?set=icons#say=a%20bell');
  assert.equal(show.withSet('https://a.dev/?set=icons#area-food', 'illustrations'), 'https://a.dev/#area-food');
  for (const [address, set] of [['https://a.dev/?set=icons', 'icons'], ['https://a.dev/', 'illustrations'], ['https://a.dev/?set=nonsense', 'illustrations']]) assert.equal(show.setOf(address), set, address);
});
