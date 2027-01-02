import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { areas, files, iconDrawing, incomplete, readIcons, readMarks, resolve, type Entry } from '../scripts/data.ts';
import { barPlaces } from '../scripts/slots.ts';
import rules from '../scripts/contrast.json' with { type: 'json' };
import { cut, fitted } from '../scripts/shapes.ts';
import * as packed from '../src/index.ts';
import { PAINTS, THEMES, applyPaint, paint } from '../src/paint.ts';
import { contrast } from '../src/color.ts';
import { CORNERS } from '../src/place.ts';

const icons = readIcons();
const entries = Object.entries(icons);
const marks = readMarks();
const { SETS, svg } = packed;
const words = (text: string): string => text.toLowerCase().replace(/[^a-z ]/g, '').replace(/\b(a|an|the)\b/g, '').replace(/\s+/g, ' ').trim();

test('every drawing has a definition, and every definition an illustration or a mark that makes one', () => {
  const drawn = files('illustrations');
  assert.deepEqual(drawn.filter(name => !(name in icons)), []);
  for (const [name, icon] of entries) assert.ok(drawn.includes(name) !== (icon.mark !== undefined), name);
  // the small drawing may be missing here, because only a release needs all of them
  assert.deepEqual(files('icons').filter(name => !drawn.includes(name)), []);
  for (const set of ['icons', 'illustrations']) assert.deepEqual(files(`marks/${set}`), files('marks'), set);
});

test('a name without a small drawing is reported, and shows its illustration on the small canvas', () => {
  const { small: _, ...truck } = icons.truck!;
  assert.deepEqual(incomplete({ truck, home: icons.home! }), ['truck']);
  assert.match(iconDrawing(truck), /^<g transform="scale\(\.16667\)" stroke-width="1\.75">.*<\/g>$/);
  assert.doesNotMatch(iconDrawing(truck), /data-slot/);
  assert.equal(iconDrawing(truck).match(/class="act"/g)?.length, 1);
  assert.equal(iconDrawing(icons.truck!), icons.truck!.small);
});

test('a variant says what it is a variant of and how it differs, at most two steps from the default', () => {
  for (const [name, icon] of entries) {
    assert.equal(icon.variantOf === undefined, icon.differsBy === undefined, name);
    if (icon.mark !== undefined) assert.ok(icon.variantOf && icon.mark in marks, name);
    if (icon.variantOf === undefined) continue;
    assert.ok(['state', 'view', 'addition'].includes(icon.differsBy!), `${name}: ${icon.differsBy}`);
    assert.ok(name.startsWith(`${icon.variantOf}-`), `${name} is named after ${icon.variantOf}`);
    const above = icons[icon.variantOf]!;
    assert.equal(icon.area, above.area, name);
    assert.equal(above.variantOf && icons[above.variantOf]!.variantOf, undefined, `${name} is more than two steps down`);
  }
});

test('a variant takes over what it does not say, and a wrong link is named', () => {
  const base = { area: 'home', drawing: '<g class="act"/>', small: '<path class="act"/>' } as Entry;
  const own = { a: base, 'a-b': { variantOf: 'a', mark: 'dot' } as Entry, 'a-c': { variantOf: 'gone' } as Entry, d: { variantOf: 'd' } as Entry };
  const made = resolve('a-b', own, marks);
  assert.equal(made.area, 'home');
  assert.equal(made.drawing, `<g/><g class="act">${marks.dot!.drawing}</g>`);
  assert.equal(made.small, `<path/><g class="act">${marks.dot!.small}</g>`);
  const { small: _, ...large } = base;
  assert.equal(resolve('a-b', { ...own, a: large as Entry }, marks).small, undefined);
  // a corner mark follows the default to the corner it names; a mark with a place of its own stays
  const moved = { ...own, a: { ...base, markAt: 'top-left' } as Entry, 'a-e': { variantOf: 'a', mark: 'check' } as Entry };
  assert.equal(resolve('a-e', moved, marks).drawing, `<g/><g class="act"><g transform="translate(-90 -90)">${marks.check!.drawing}</g></g>`);
  assert.equal(resolve('a-e', moved, marks).small, `<path/><g class="act"><g transform="translate(-11 -11)">${marks.check!.small}</g></g>`);
  assert.equal(resolve('a-b', moved, marks).drawing, made.drawing);
  assert.throws(() => resolve('a-c', own, marks), /a-c: variantOf names "gone"/);
  assert.throws(() => resolve('d', own, marks), /d: .*circle/);
});

test('a definition is complete and uses known areas', () => {
  for (const [name, icon] of entries) {
    assert.match(name, /^[a-z]+(-[a-z]+)*$/, name);
    assert.ok(icon.area in areas, `${name}: area ${icon.area}`);
    assert.ok(!('hue' in icon), `${name}: a drawing has colours of its own, so a definition names no hue`);
    for (const field of ['standsFor', 'mustShow', 'moves'] as const) assert.ok(icon[field]?.trim(), `${name}: ${field}`);
    assert.ok(icon.tags.length > 0, `${name}: tags`);
    assert.equal(new Set(icon.tags).size, icon.tags.length, `${name}: a tag twice`);
  }
  for (const area of Object.keys(areas)) assert.ok(entries.some(([, icon]) => icon.area === area), `no icon in ${area}`);
});

test('a definition says in full sentences when to use the icon, in words of its own', () => {
  for (const [name, icon] of entries) {
    assert.match(icon.use ?? '', /^[A-Z][^]*\.$/, name);
    const length = icon.use.split(/\s+/).length;
    assert.ok(length >= 15 && length <= 60, `${name}: ${length} words`);
  }
  assert.equal(new Set(entries.map(([, icon]) => icon.use)).size, entries.length);
  for (const [name, icon] of entries) for (const [, other] of icon.use.matchAll(/`([^`]*)`/g)) assert.ok(other! in icons && other !== name, `${name}: ${other}`);
});

test('no two icons stand for the same thing', () => {
  const seen = new Map<string, string>();
  for (const [name, icon] of entries) {
    const meaning = words(icon.standsFor);
    assert.ok(!seen.has(meaning), `${name} and ${seen.get(meaning)} both stand for "${icon.standsFor}"`);
    seen.set(meaning, name);
  }
});

test('no two icons are the same drawing', () => {
  for (const drawings of [entries.map(([, icon]) => icon.drawing), entries.map(([, icon]) => iconDrawing(icon))]) assert.equal(new Set(drawings).size, entries.length);
});

test('a tag is never the name of another icon', () => {
  for (const [name, icon] of entries) for (const tag of icon.tags) assert.ok(!(tag in icons), `${name}: tag "${tag}" is an icon`);
});

test('an old name is not the name of another icon, now or before', () => {
  const old = entries.flatMap(([, icon]) => icon.formerly ?? []);
  assert.equal(new Set(old).size, old.length);
  for (const was of old) assert.ok(!(was in icons), was);
});

test('the modules can be written without the old ones', () => {
  const build = new URL('../build/', import.meta.url);
  mkdirSync(build, { recursive: true });
  const copy = mkdtempSync(fileURLToPath(new URL('gen-', build)));
  try {
    for (const part of ['scripts', 'src', 'definitions', 'icons', 'illustrations', 'marks', 'areas.json', 'package.json']) cpSync(new URL(`../${part}`, import.meta.url), join(copy, part), { recursive: true });
    rmSync(join(copy, 'src/gen'), { recursive: true });
    execFileSync('node', ['scripts/generate.ts'], { cwd: copy, stdio: 'pipe' });
    for (const file of ['theme.ts', 'icons.ts', 'marks.ts', 'icons/bell.ts']) assert.equal(readFileSync(join(copy, 'src/gen', file), 'utf8'), readFileSync(new URL(`../src/gen/${file}`, import.meta.url), 'utf8'), file);
  } finally { rmSync(copy, { recursive: true, force: true }); }
});

test('the record of released names belongs to this version', () => {
  const version = (file: string): string => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')).version;
  assert.equal(version('released.json'), version('package.json'), 'run `npm run released` after `npm version`');
});

test('every name in the last release still works', () => {
  const kept = new Set(entries.flatMap(([name, icon]) => [name, ...(icon.formerly ?? [])]));
  const { names } = JSON.parse(readFileSync(new URL('../released.json', import.meta.url), 'utf8')) as { names: string[] };
  assert.deepEqual(names.filter(name => !kept.has(name)), [], 'renamed or removed: add the old name to "formerly" of the icon that takes its place');
});

test('"not" names other icons and says the difference', () => {
  for (const [name, icon] of entries) for (const [other, difference] of Object.entries(icon.not)) {
    assert.ok(other in icons && other !== name, `${name}: not ${other}`);
    assert.ok(difference.trim(), `${name}: not ${other}, but why`);
  }
});

test('every drawing keeps the canvas and line of its set, and names one moving part', () => {
  for (const [set, canvas, line] of [['icons', 24, 1.25], ['illustrations', 144, 1.75]] as const) {
    const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas} ${canvas}" fill="none" stroke-width="${line}" stroke-linecap="round" stroke-linejoin="round">`;
    for (const folder of [set, `marks/${set}`]) for (const name of files(folder)) assert.ok(readFileSync(new URL(`../${folder}/${name}.svg`, import.meta.url), 'utf8').startsWith(head), `${folder}/${name}`);
  }
  for (const [name, icon] of entries) for (const drawing of [icon.drawing, iconDrawing(icon)]) assert.equal(drawing.match(/class="act"/g)?.length, 1, `${name}: parts with class act`);
  for (const [name, mark] of Object.entries(marks)) assert.doesNotMatch(mark.drawing + mark.small, /class=|data-slot/, name);
});

test('drawings hold paint names only: no colours, scripts, text, images or references', () => {
  const paints = new Set(['none', 'page', ...PAINTS]);
  const allowed = ['x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'd', 'fill', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'transform', 'class', 'data-area'];
  const drawings = [...entries, ...Object.entries(marks).map(([name, mark]) => [`mark ${name}`, mark] as const)]
    .flatMap(([name, { drawing, small }]) => [{ name, drawing, attributes: [...allowed, 'data-slot'] }, ...(small === undefined ? [] : [{ name: `${name}, small`, drawing: small, attributes: allowed }])]);
  for (const { name, drawing, attributes } of drawings) {
    for (const [, used] of drawing.matchAll(/(?:fill|stroke)="([^"]*)"/g)) assert.ok(paints.has(used!), `${name}: paint ${used}`);
    assert.doesNotMatch(drawing, /<g [^>]*(fill|stroke)/, `${name}: a group gives no colour, so that each shape says its own`);
    for (const [, tag] of drawing.matchAll(/<([a-zA-Z]+)/g)) assert.ok(['g', 'rect', 'circle', 'ellipse', 'path'].includes(tag!), `${name}: <${tag}>`);
    for (const [, attribute] of drawing.matchAll(/ ([a-zA-Z-]+)="/g)) assert.ok(attributes.includes(attribute!), `${name}: ${attribute}`);
    for (const [shape] of drawing.matchAll(/<[^>]* data-area[^>]*>/g)) assert.match(shape, /^(?!.*fill).* stroke="/, `${name}: data-area is for a line without a fill`);
    for (const t of THEMES) assert.doesNotMatch(applyPaint(drawing, { theme: t }), /undefined/, `${name} in ${t}`);
  }
});

test('every gap cuts something, and the drawing that comes out has none left to paint', () => {
  for (const [name, icon] of entries) for (const drawing of [icon.drawing, iconDrawing(icon)]) assert.doesNotMatch(cut(drawing, icon.mark !== undefined), /"page"/, name);
});

test('each text slot has its bar, at its place on the canvas', () => {
  for (const [name, icon] of entries) {
    const bars = [...new Set([...icon.drawing.matchAll(/data-slot="(\d+)"/g)].map(m => Number(m[1])))];
    assert.deepEqual(bars, (icon.slots ?? []).map((_, i) => i + 1), name);
    for (const [i, place] of barPlaces(icon.drawing, icon.slots ?? []).entries()) {
      const slot = icon.slots![i]!;
      assert.ok(Math.abs(slot.x - place.x) <= 1 && Math.abs(slot.y - place.y) <= 1, `${name}: slot ${i + 1} is at ${slot.x} ${slot.y}, its bar at ${place.x} ${place.y}`);
    }
  }
});

test('a corner mark leaves the whole width of a text slot free', () => {
  for (const [name, icon] of entries) {
    if (icon.mark === undefined || !marks[icon.mark]!.corner) continue;
    const at = icons[icon.variantOf!]!.markAt ?? '';
    // the gap of a corner mark: a circle of 22 round 117 117. Only the triangle of `warning` is wider, at its foot, where no icon has text
    const x = at.includes('left') ? 27 : 117, y = at.includes('top') ? 27 : 117;
    for (const [i, slot] of (icon.slots ?? []).entries()) {
      const left = slot.anchor === 'middle' ? slot.x - slot.max / 2 : slot.x;
      // the nearest point of the text, which is about 10 units high and stands on `y`
      const near = Math.hypot(Math.max(left - x, 0, x - left - slot.max), Math.max(slot.y - 10 - y, 0, y - slot.y));
      assert.ok(near >= 22, `${name}: the mark covers the end of slot ${i + 1}, so it needs \`slots\` of its own with a smaller max`);
    }
  }
});

test('an icon names a corner for marks only when it needs another one, and only corner marks say so', () => {
  for (const [name, icon] of entries) if (icon.markAt !== undefined) assert.ok(CORNERS.includes(icon.markAt), `${name}: ${icon.markAt}`);
  for (const [name, mark] of Object.entries(marks)) assert.ok(mark.corner === undefined || mark.corner === true, name);
  assert.ok(Object.values(marks).some(mark => mark.corner) && Object.values(marks).some(mark => !mark.corner));
});

test('a mark says what it means, and stands clear of any drawing', () => {
  for (const [name, mark] of Object.entries(marks)) {
    assert.ok(mark.standsFor?.trim(), name);
    if (mark.corner) for (const drawing of [mark.drawing, mark.small]) assert.match(drawing, /^<[^>]*"page"/, `${name}: a ring that keeps it clear of the drawing`);
  }
});

test('the lines of the contrast option reach 3:1 on a white page, and the moving part stays one element', () => {
  for (const set of SETS) for (const [name, { drawing, strong }] of Object.entries(packed[set])) if (strong) {
    const plain = new Set(drawing.match(/<[^>]*>/g));
    for (const [shape] of strong.matchAll(/<[^>]* data-line=""[^>]*>/g)) if (!plain.has(shape)) for (const [, line] of shape.matchAll(/ (?:fill|stroke)="(?!none)([^"]*)"/g)) assert.ok(contrast(paint(line!), '#FFFFFF') >= 3, `${set}/${name}: ${shape}`);
    assert.equal(strong.match(/class="act"/g)?.length, 1, `${set}/${name}`);
    assert.doesNotMatch(strong, /"page"/, `${set}/${name}`);
  }
});

test('contrast changes every drawing that has a pale part at its edge, in both sets', () => {
  for (const set of SETS) for (const name of ['bell', 'cloud', 'star-empty', 'tooth', 'firework'] as const) assert.ok(packed[set][name].strong, `${set}/${name}`);
});

test('a finer line is asked for by the name of an icon', () => {
  for (const name of Object.keys(rules.finer)) assert.ok(Object.hasOwn(icons, name), name);
});

test('the medical cross is white on green, never red', () => {
  for (const name of ['hospital', 'first-aid', 'ambulance']) for (const drawing of [icons[name]!.drawing, icons[name]!.small!]) {
    const shapes = [...drawing.matchAll(/<(?:path|rect|circle)[^>]*>/g)].map(([shape]) => shape);
    const cross = shapes.findIndex((shape, i) => /"(paper|white(\.l)?)"/.test(shape) && /"green(\.[ds])?"/.test(shapes[i - 1] ?? ''));
    assert.ok(cross > 0, name);
  }
});

test('the README images match the drawings', { skip: !existsSync(new URL('../assets/', import.meta.url)) }, async () => {
  const { files } = await import('../scripts/sheet.ts');
  for (const [path, text] of Object.entries(await files())) assert.equal(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'), text, `${path} is old: run npm run sheet`);
});

test('no line of the contrast option is cut by the edge of the canvas', () => {
  for (const set of SETS) for (const [name, { canvas, strong }] of Object.entries(packed[set])) if (strong) assert.ok(fitted(strong, canvas) === strong, `${set}/${name}`);
});

test('contrast with the soft finish leaves every colour of an icon at least as dark as it is flat', () => {
  const amber = iconDrawing(icons.bell);
  assert.match(amber, /amber\.d/);
  const soft = svg('bell', { set: 'icons', finish: 'soft', contrast: 'more' });
  assert.match(soft, new RegExp(`offset="0" stop-color="${paint('amber.d')}"`));
});

test('no drawing holds a shape that nobody can see', () => {
  for (const [name, icon] of entries) for (const [canvas, drawing] of [[144, icon.drawing], [24, iconDrawing(icon)]] as const) {
    for (const [shape, r] of drawing.matchAll(/<circle [^>]*?r="([\d.]+)"[^>]*>/g)) assert.ok(+r! >= canvas / 288, `${name} on ${canvas}: ${shape}`);
    for (const [shape] of drawing.matchAll(/<path [^>]*?d="[Mm][^A-Za-z]*"[^>]*>/g)) assert.fail(`${name} on ${canvas}: ${shape} has no line`);
  }
});

test('every drawing stays inside its canvas, so that no edge cuts it', () => {
  for (const [name, icon] of entries) for (const [canvas, drawing] of [[144, icon.drawing], [24, iconDrawing(icon)]] as const) {
    // the ring of a mark may stand where the drawing has nothing
    const inside = cut(drawing, icon.mark !== undefined), [group] = /^<g[^>]*>/.exec(fitted(inside, canvas)) ?? [''];
    assert.equal(fitted(inside, canvas), inside, `${name} on ${canvas} needs ${group}`);
  }
});
