import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawio, iconify } from '../scripts/exports.ts';
import { llms } from '../scripts/llms.ts';
import { modules } from '../scripts/generate.ts';
import { areas, readIcons, readMarks } from '../scripts/data.ts';
import { MARKS, SETS, THEMES, icons, svg, type IconName } from '../src/index.ts';

const names = Object.keys(icons) as IconName[];
const written = readIcons();
const renamed = { ...icons, home: { ...icons.home, formerly: ['old-home'] } };

test('the Iconify sets hold every name in finished colours, with no attribute that only this pack or the outer element reads', () => {
  for (const set of SETS) for (const theme of THEMES) {
    const made = iconify(theme, set), canvas = { icons: 24, illustrations: 144 }[set];
    assert.equal(made.prefix, `figuratively-${set}-${theme}`);
    assert.deepEqual(Object.keys(made.icons), names);
    for (const [name, { body }] of Object.entries(made.icons)) {
      assert.doesNotMatch(body, /class=|data-|Gradient|(fill|stroke)="(?!none|#)/, `${name} in ${made.prefix}`);
      assert.match(body, new RegExp(`^<g fill="none" stroke-width="${{ icons: 1.25, illustrations: 1.75 }[set]}" stroke-linecap="round" stroke-linejoin="round">`), `${name} in ${made.prefix}`);
    }
    assert.deepEqual([made.width, made.height], [canvas, canvas]);
  }
});

test('the Iconify set keeps old names as aliases', () => {
  for (const set of SETS) assert.deepEqual(iconify('light', set, renamed).aliases, { 'old-home': { parent: 'home' } });
});

test('the draw.io library holds every icon as an image that can be searched by tag', () => {
  for (const theme of THEMES) {
    const [, json] = /^<mxlibrary>(.*)<\/mxlibrary>\n$/s.exec(drawio(theme))!;
    assert.doesNotMatch(json!, /[<&]/);
    const entries = JSON.parse(json!) as { data: string; title: string; tags: string; w: number; h: number }[];
    assert.deepEqual(entries.map(entry => entry.title), names);
    for (const { data, title, tags } of entries) {
      assert.doesNotMatch(Buffer.from(data.replace('data:image/svg+xml;base64,', ''), 'base64').toString(), /Gradient|data-(line|area)|"page"/, title);
      assert.equal(Buffer.from(data.replace('data:image/svg+xml;base64,', ''), 'base64').toString(), svg(title as IconName, { theme, size: 144 }));
      assert.ok(icons[title as IconName].tags.every(tag => tags.includes(tag)), title);
    }
  }
});

test('the text for agents says what every icon stands for and how look-alikes differ', () => {
  const text = llms(icons, written, readMarks(), areas);
  for (const name of names) {
    assert.ok(text.includes(`- ${name}: ${icons[name].standsFor}. ${written[name]!.use}`), name);
    for (const [other, why] of Object.entries(icons[name].not)) assert.ok(text.includes(`${other} (${why})`), `${name}, not ${other}`);
  }
});

test('the code leaves out when to use an icon, so that an app does not ship prose', () => {
  assert.ok(!modules(written, {}, '{}')['icons.ts']!.includes(written.truck!.use));
});

test('the text for agents puts a variant under its default, and lists each mark once', () => {
  const text = llms(icons, written, readMarks(), areas);
  assert.match(text, /\n- battery: .*\n(?:  - battery-.*\n)*  - battery-low: .*Variant of battery \(state\)\.\n    - battery-low-charging: .*Variant of battery-low \(state\)\.\n/);
  assert.equal(text.match(/^ *- [a-z-]+: /gm)?.length, names.length + MARKS.length);
  for (const [name, mark] of Object.entries(readMarks())) assert.ok(text.includes(`- ${name}: ${mark.standsFor}.`), name);
});

test('an old name gets a module, a type and an entry in the list of renamed icons', () => {
  const made = modules({ ...written, home: { ...written.home!, formerly: ['old-home'] } }, {}, '{}');
  for (const set of SETS) assert.match(made[`${set}/old-home.ts`]!, /import drawing from '\.\/home\.ts'/);
  assert.match(made['icons.ts']!, /type OldName = 'old-home';/);
  assert.match(made['icons.ts']!, /renamed: Record<string, IconName> = \{"old-home":"home"\}/);
});

test('a mistake in a drawing stops the generator with the file it is in', () => {
  const useless = '<circle cx="12" cy="12" r="4" fill="page"/>';
  const { truck } = written;
  assert.throws(() => modules({ truck: { ...truck!, small: useless + truck!.small } }, {}, '{}'), /^Error: icons\/truck: a shape painted in "page" cuts nothing/);
  assert.throws(() => modules({ truck: { ...truck!, drawing: useless + truck!.drawing } }, {}, '{}'), /^Error: illustrations\/truck: /);
  assert.throws(() => modules({ truck: truck! }, { check: { standsFor: 'done', drawing: '', small: '<circle cx="12" cy="12" r="4" fill="blue" transform="skewX(9)"/>' } }, '{}'), /^Error: marks\/check: /);
});
