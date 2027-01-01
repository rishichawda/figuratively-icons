import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { HUES, MARKS, SETS, SKINS, THEMES, icons, illustrations, paint, shapes, svg, type IconName, type IconSet, type Mark } from '../src/index.ts';
import { readMarks } from '../scripts/data.ts';
import { placed } from '../src/place.ts';

const names = Object.keys(icons) as IconName[];
const defaults = names.filter(name => !icons[name].variantOf);
const root = fileURLToPath(new URL('../', import.meta.url));

test('svg gives a finished file in every theme', () => {
  for (const set of SETS) for (const theme of THEMES) for (const name of names) {
    const out = svg(name, { set, theme });
    assert.match(out, /^<svg [^>]*aria-hidden="true">.*<\/svg>$/s, name);
    assert.doesNotMatch(out, /(fill|stroke)="(?!none|#)/, `${name} in ${theme} has a paint name left`);
  }
});

test('both sets have the same names and definitions, each with a drawing, a canvas, a line and a size of its own', () => {
  assert.deepEqual(Object.keys(illustrations), names);
  for (const name of names) {
    const { canvas: small, drawing: simple, strong: _s, ...icon } = icons[name], { canvas: large, drawing: full, strong: _t, slots: _, ...illustration } = illustrations[name];
    assert.deepEqual([small, large], [24, 144], name);
    assert.notEqual(simple, full, name);
    // an icon has no room for text, so it has no `slots`
    assert.deepEqual(icon, illustration, name);
  }
  assert.match(svg('truck', { set: 'icons' }), /viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-width="1.25"/);
  assert.match(svg('truck'), /viewBox="0 0 144 144" width="96" height="96" fill="none" stroke-width="1.75"/);
  assert.equal(svg('truck', { set: 'illustrations' }), svg('truck'));
  assert.match(svg('truck', { set: 'icons', size: 16 }), /width="16" height="16"/);
  assert.equal(svg('truck', { set: 'icons', mark: 'off' }), svg('truck', { set: 'icons' }).replace('</svg>', '') + svg('home', { set: 'icons', mark: 'off' }).slice(svg('home', { set: 'icons' }).length - '</svg>'.length));
  assert.ok(svg('truck', { set: 'icons' }).includes(shapes('truck', { set: 'icons' })));
});

test('an unknown set is an error, inherited names included', () => {
  for (const set of ['icon', 'toString', '']) for (const draw of [svg, shapes]) assert.throws(() => draw('truck', { set: set as IconSet }), /RangeError: no set is named/, set);
});

test('mono has greys only', () => {
  for (const set of SETS) for (const name of names) for (const [, r, g, b] of svg(name, { set, theme: 'mono' }).matchAll(/"#(..)(..)(..)"/g)) assert.ok(r === g && g === b, `${name}: #${r}${g}${b}`);
});

test('a title names the icon and cannot add markup', () => {
  const out = svg('home', { title: '<script>&', size: 48 });
  assert.match(out, /width="48" height="48"/);
  assert.match(out, /role="img"><title>&lt;script>&amp;<\/title>/);
});

test('hue gives the whole drawing one tone, the mark included', () => {
  const others = (out: string): string[] => [...out.matchAll(/(?:fill|stroke)="(#[^"]*)"/g)].map(([, hex]) => hex!).filter(hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
    return !(r <= g && g <= b);
  });
  assert.ok(others(svg('home')).length > 0);
  for (const set of SETS) for (const theme of ['light', 'dusk'] as const) assert.deepEqual(others(svg('home', { set, theme, hue: 'blue', mark: 'cross' })), [], `${set} ${theme}`);
  assert.equal(svg('home', { hue: undefined }), svg('home'));
});

test('skin gives people, their hands and their ears one tone, and changes nothing else', () => {
  for (const set of SETS) {
    for (const name of ['doctor', 'hand', 'ear', 'spy', 'multi-tenancy'] as const) assert.equal(new Set(SKINS.map(skin => svg(name, { set, skin }))).size, SKINS.length, name);
    for (const name of ['truck', 'egg', 'egg-fried', 'bandage', 'monkey', 'teddy-bear'] as const) for (const skin of SKINS) assert.equal(svg(name, { set, skin }), svg(name, { set }), name);
  }
});

test('soft shades every area with a gradient of its own colours, and leaves lines flat', () => {
  const ids = new Map<string, string>();
  for (const set of SETS) for (const options of [{}, { theme: 'dusk' }, { theme: 'mono' }, { hue: 'rose' }, { hue: 'rose', theme: 'dusk' }] as const) for (const name of names) {
    const out = svg(name, { ...options, set, finish: 'soft' });
    const made = [...out.matchAll(/<linearGradient id="([^"]*)"[^>]*>.*?<\/linearGradient>/g)], used = [...out.matchAll(/url\(#([^)]*)\)/g)].map(([, id]) => id!);
    assert.deepEqual(made.map(([, id]) => id).sort(), [...new Set(used)].sort(), name);
    // a page may hold many drawings, so one name must never mean two gradients
    for (const [whole, id] of made) assert.equal(ids.get(id!) ?? whole, (ids.set(id!, whole), whole), id);
    assert.doesNotMatch(out, /(fill|stroke)="(?!none|#|url\(#)|undefined/, name);
  }
  assert.match(svg('person', { finish: 'soft' }), /stroke="#2E3B52"|stroke="#46302A"/, 'the brows');
  assert.equal(svg('person', { finish: 'flat' }), svg('person'));
});

test('contrast draws lines on a white page, in both sets and round a mark, and changes nothing in dusk', () => {
  for (const set of SETS) for (const mark of [undefined, 'warning'] as const) {
    for (const theme of ['light', 'mono'] as const) assert.notEqual(svg('truck', { set, theme, mark, contrast: 'more' }), svg('truck', { set, theme, mark }));
    assert.equal(svg('truck', { set, theme: 'dusk', mark, contrast: 'more' }), svg('truck', { set, theme: 'dusk', mark }));
  }
  const over = (set: 'icons' | 'illustrations'): string => svg('music', { set, mark: 'warning', contrast: 'more' }).replace(svg('music', { set, contrast: 'more' }).replace('</svg>', ''), '');
  for (const set of SETS) assert.ok(over(set).includes(paint('amber.d')), `the line of the mark in ${set}`);
});

test('page is the colour of the ring round a mark, and cannot add markup', () => {
  const rings = { light: '#FFFFFF', dusk: '#1B2233', mono: '#FFFFFF' };
  for (const set of SETS) for (const theme of THEMES) {
    assert.ok(svg('truck', { set, theme, mark: 'check' }).slice(svg('truck', { set, theme }).length - 6).includes(`"${rings[theme]}"`));
    assert.ok(svg('truck', { set, theme, mark: 'check', page: '#F6C453' }).includes('"#F6C453"'));
  }
  assert.equal(svg('truck', { page: '#F6C453' }), svg('truck'), 'a drawing has real gaps');
  const out = svg('truck', { mark: 'check', page: '"><script>alert(1)</script>' });
  assert.doesNotMatch(out, /<script/);
  assert.equal(out.match(/</g)!.length, svg('truck', { mark: 'check' }).match(/</g)!.length);
});

test('the marks of the source files stay out of what is served', () => {
  for (const set of SETS) for (const name of names) for (const options of [{}, { finish: 'soft' }, { contrast: 'more' }] as const) assert.doesNotMatch(svg(name, { set, ...options }), /data-(line|area)|"page"/, name);
});

test('an unknown value of an option is an error that names it, inherited names included', () => {
  for (const [option, value] of [['theme', 'dark'], ['hue', 'teal'], ['skin', 'toString'], ['finish', 'shiny'], ['contrast', 'less'], ['contrast', '']]) assert.throws(() => svg('truck', { [option!]: value }), { name: 'RangeError', message: new RegExp(`"${value}"`) }, option);
});

test('every mark goes over every icon in finished colours, and leaves the icon as it is', () => {
  assert.deepEqual(MARKS, Object.keys(readMarks()));
  for (const set of SETS) for (const theme of THEMES) for (const name of names) {
    const bare = svg(name, { set, theme }).replace('</svg>', '');
    for (const mark of MARKS) {
      const out = svg(name, { set, theme, mark });
      assert.ok(out.startsWith(bare) && out.length > bare.length, `${name} with ${mark} in ${theme}`);
      assert.doesNotMatch(out, /(fill|stroke)="(?!none|#)|undefined/, `${name} with ${mark} in ${theme}`);
    }
  }
});

test('a corner mark goes to the corner the icon names, and the other marks stay where they are', () => {
  const over = (name: IconName, set: IconSet, mark: Mark): string => svg(name, { set, mark }).slice(svg(name, { set }).length - '</svg>'.length, -'</svg>'.length);
  const moved = names.filter(name => icons[name].markAt);
  assert.ok(moved.length > 0 && icons.home.markAt === undefined);
  const corner = readMarks();
  for (const set of SETS) for (const name of moved) for (const mark of MARKS) {
    const { canvas, markAt } = { icons, illustrations }[set][name];
    assert.equal(over(name, set, mark), corner[mark]!.corner ? placed(over('home', set, mark), canvas, markAt) : over('home', set, mark), `${name} with ${mark}`);
  }
});

test('a mark keeps its colours over every icon', () => {
  for (const mark of MARKS) assert.equal(new Set((['home', 'camera', 'bell'] as const).map(name => svg(name, { mark }).slice(svg(name).length - '</svg>'.length))).size, 1, mark);
});

test('shapes keeps the mark when it leaves out the bars', () => {
  const out = shapes('truck', { mark: 'check' });
  assert.doesNotMatch(out, /data-slot/);
  assert.equal(out, shapes('truck') + svg('truck', { mark: 'check' }).slice(svg('truck').length - '</svg>'.length, -'</svg>'.length));
});

test('an unknown mark is an error, inherited names included', () => {
  for (const mark of ['nope', 'toString', '']) assert.throws(() => svg('truck', { mark: mark as Mark }), RangeError, mark);
  assert.equal(svg('truck', { mark: undefined }), svg('truck'));
});

test('shapes leaves out the bars, for real text', () => {
  for (const name of names) assert.doesNotMatch(shapes(name), /data-slot|<svg/, name);
});

test('paint gives the colour of a text place in each theme', () => {
  assert.equal(paint('ink'), '#2E3B52');
  assert.equal(paint('black', { theme: 'dusk' }), '#4B5468');
  for (const name of names) for (const { fill } of illustrations[name].slots ?? []) for (const theme of THEMES) assert.match(paint(fill, { theme }), /^#[0-9A-F]{6}$/, `${name}: ${fill}`);
  assert.throws(() => paint('nope'), RangeError);
});

test('an unknown name is an error, inherited names included', () => {
  assert.throws(() => svg('toString' as IconName), RangeError);
  assert.throws(() => shapes('nope' as IconName), RangeError);
});

test('the README counts are right', () => {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  assert.ok(readme.includes(`- ${defaults.length} icons in ${new Set(names.map(n => icons[n].area)).size} areas`));
  assert.ok(readme.includes(`${names.length - defaults.length} variants`));
  assert.ok(readme.includes(`${MARKS.length} marks`));
  for (const [, count] of readme.matchAll(/(\d+) icons/g)) assert.equal(Number(count), defaults.length);
});

// what a person who installs the package gets
const run = (command: string, args: string[], cwd: string): string => execFileSync(command, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' });
let dir: string;
let files: string[];

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'icons-'));
  const packed = JSON.parse(run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', dir], root)) as { filename: string; files: { path: string }[] }[] | Record<string, { filename: string; files: { path: string }[] }>;
  const [pack] = Object.values(packed);
  files = pack!.files.map(f => f.path);
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  run('npm', ['install', '--offline', '--no-audit', '--no-fund', `./${pack!.filename}`], dir);
});
after(() => rmSync(dir, { recursive: true, force: true }));

test('the heading of the README is the logo for each page colour, with the name as its text', () => {
  const heading = /^<h1 align="center">(.*)<\/h1>$/m.exec(readFileSync(join(root, 'README.md'), 'utf8'))![1]!;
  assert.deepEqual([...heading.matchAll(/<img src="([^"#]+)#gh-(\w+)-mode-only" alt="([^"]*)"/g)].map(m => m.slice(1)), [['assets/logo.dusk.svg', 'dark', 'figuratively icons'], ['assets/logo.light.svg', 'light', 'figuratively icons']]);
  // a README picture has no access to the typeface
  for (const look of ['light', 'dusk']) assert.doesNotMatch(readFileSync(join(root, `assets/logo.${look}.svg`), 'utf8'), /<text/);
});

test('the README for npm has full addresses and one picture for each light and dark pair', () => {
  const file = join(dir, 'README.md'), source = readFileSync(join(root, 'README.md'), 'utf8');
  writeFileSync(file, source);
  run('node', ['scripts/readme.ts', file], root);
  const readme = readFileSync(file, 'utf8');
  assert.doesNotMatch(readme, /-mode-only/);
  assert.equal(readme.match(/<picture>/g)?.length, source.match(/<img [^>]*#gh-dark-mode-only/g)!.length);
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
  for (const [, tag, inText] of readme.matchAll(/(?:src|srcset|href)="([^"]+)"|\]\(([^)]+)\)/g)) {
    const address = (tag ?? inText)!;
    assert.match(address, /^(https:|#)/);
    const ours = address.split(`/v${version}/`)[1];
    if (ours) assert.ok(existsSync(join(root, ours)), address);
  }
});

test('the packed package holds the build and the legal files only', () => {
  assert.deepEqual(files.filter(p => !/^(dist\/|LICENSE$|NOTICE$|README\.md$|CHANGELOG\.md$|package\.json$)/.test(p)), []);
});

test('the installed package serves code, single icons, files and the catalogue', () => {
  writeFileSync(join(dir, 'use.js'), `import { svg } from 'figuratively-icons';
import { svg as draw } from 'figuratively-icons/draw';
import home from 'figuratively-icons/illustrations/home';
import small from 'figuratively-icons/icons/home';
import catalogue from 'figuratively-icons/icons.json' with { type: 'json' };
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const read = path => readFileSync(fileURLToPath(import.meta.resolve('figuratively-icons/' + path)), 'utf8');
const file = read('svg/illustrations/dusk/home.svg');
for (const path of ['iconify/icons-light.json', 'iconify/illustrations-light.json', 'drawio/figuratively-light.xml', 'llms.txt', 'svelte']) read(path);
console.log(JSON.stringify([file === svg('home', { theme: 'dusk' }), draw(home, { theme: 'dusk' }) === file, draw(small) === svg('home', { set: 'icons' }) && draw(small) === read('svg/icons/light/home.svg'), Object.keys(catalogue.icons).length, Object.keys(catalogue.marks)]));`);
  assert.deepEqual(JSON.parse(run('node', ['use.js'], dir)), [true, true, true, names.length, MARKS]);
});

test('an app that draws one name ships that drawing only', async () => {
  for (const set of SETS) {
    const result = await build({
      stdin: { contents: `import { svg } from 'figuratively-icons/draw'; import truck from 'figuratively-icons/${set}/truck'; console.log(svg(truck));`, resolveDir: dir },
      bundle: true, minify: true, format: 'esm', write: false, logLevel: 'silent',
    });
    const code = result.outputFiles[0]!.text;
    const drawn = SETS.flatMap(own => names.filter(name => code.includes({ icons, illustrations }[own][name].drawing)).map(name => `${own}/${name}`));
    assert.deepEqual(drawn, [`${set}/truck`]);
    const size = gzipSync(code).length;
    assert.ok(size < 6600, `${set}: ${size} bytes`);
  }
});

test('the types work without JSON modules, and refuse a wrong name', () => {
  writeFileSync(join(dir, 'use.ts'), `import { svg, type IconName } from 'figuratively-icons';
import { svg as draw } from 'figuratively-icons/draw';
import truck from 'figuratively-icons/icons/truck';
import large from 'figuratively-icons/illustrations/truck';
const name: IconName = 'truck';
export const out: string[] = [svg(name, { theme: 'dusk' }), draw(truck, { hue: 'green' }), draw(large), svg(name, { set: 'icons' })];
// @ts-expect-error no icon has this name
svg('no-such-icon');
// @ts-expect-error no theme has this name
svg('truck', { theme: 'neon' });
svg('door-open', { mark: 'check' });
// @ts-expect-error no set has this name
svg('truck', { set: 'icon' });
// @ts-expect-error no mark has this name
svg('truck', { mark: 'nope' });`);
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  for (const [module, resolution] of [['node16', 'node16'], ['nodenext', 'nodenext'], ['esnext', 'bundler']]) {
    const args = [tsc, '--noEmit', '--strict', '--target', 'es2022', '--module', module!, '--moduleResolution', resolution!, '--resolveJsonModule', 'false', '--types', '', 'use.ts'];
    try { execFileSync(process.execPath, args, { cwd: dir, encoding: 'utf8' }); } catch (error) { assert.fail(`${module}: ${(error as { stdout: string }).stdout}`); }
  }
});

test('a release stops while a name has no small drawing, and says which', () => {
  const copy = join(dir, 'copy');
  for (const part of ['definitions', 'icons', 'illustrations', 'marks', 'scripts', 'src/place.ts', 'areas.json', 'package.json']) cpSync(join(root, part), join(copy, part), { recursive: true });
  const check = (): { status: number | null; stderr: string } => spawnSync(process.execPath, [join(copy, 'scripts/complete.ts')], { encoding: 'utf8' });
  // a drawing that is missing already must not hide the one taken away here
  const before = check();
  rmSync(join(copy, 'icons/truck.svg'));
  const { status, stderr } = check();
  assert.equal(status, 1);
  assert.match(stderr, /\btruck\b/);
  assert.doesNotMatch(before.stderr, /\btruck\b/);
});
