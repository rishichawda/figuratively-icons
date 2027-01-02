import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { readIcons } from '../../scripts/data.ts';
import { MARKS, SETS, icons, illustrations, svg, type IconName } from '../../src/index.ts';
import { HUES, PAINTS, SKINS, THEMES, paint } from '../../src/paint.ts';
import areas from '../../areas.json' with { type: 'json' };
import { data, files, local } from './built.ts';

const written = readIcons();
const names = Object.keys(icons) as IconName[];
const variants = names.filter(name => icons[name].variantOf);
const defaults = names.filter(name => !icons[name].variantOf);
const page = local['index.html']!;
const css = (): string => `${readFileSync(new URL('../src/styles/style.css', import.meta.url), 'utf8')}
${local['paint.css']}`;
const main = (html: string): string => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const wall = page.slice(page.indexOf('id="wall"'), page.indexOf('</nav>', page.indexOf('id="wall"')));

test('the wall has every icon once, as a link that works without a script, and no variant', () => {
  // an id that is the bare name would make the browser scroll to the wall for a link such as #bell
  const links = [...wall.matchAll(/<a href="icons\/([a-z-]+)\/" id="w-([a-z-]+)"/g)];
  assert.deepEqual(links.map(m => m[1]).sort(), defaults);
  for (const [, file, id] of links) assert.equal(file, id);
  assert.ok(page.includes(`${defaults.length} icons and illustrations, plus ${variants.length} variants, drawn for apps, diagrams, docs and slides.`));
});

test('every area on the wall links to its page and says how many icons it has, and a menu lists the areas', () => {
  const heads = [...wall.matchAll(/<h2 id="area-([a-z]+)"><a href="areas\/([a-z]+)\/">([^<]+)<\/a> ?<small>(\d+) icons<\/small><\/h2>/g)].map(m => m.slice(1));
  assert.deepEqual(heads, Object.entries(areas).map(([area, title]) => [area, area, title, String(defaults.filter(name => icons[name].area === area).length)]));
  const menu = /<select id="goto">(.*?)<\/select>/s.exec(page)![1]!;
  assert.deepEqual([...menu.matchAll(/<option value="([a-z]+)">([^<]+)<\/option>/g)].map(m => m.slice(1)), Object.entries(areas));
});

test('the pages of the areas show every icon and variant once, under the icon it belongs to, in both sets and with its meaning', () => {
  const shown: string[] = [];
  for (const [area, title] of Object.entries(areas)) {
    const html = local[`areas/${area}/index.html`]!, shelf = /<ul role="list" class="shelf">(.*?)<\/ul>/s.exec(html)![1]!;
    assert.match(html, new RegExp(`<h1[^>]*>${title}</h1>`));
    for (const [, entry] of shelf.matchAll(/<li>(.*?)<\/li>/gs)) {
      const [first, ...rest] = [...entry!.matchAll(/<a href="\.\.\/\.\.\/icons\/([a-z0-9-]+)\/"/g)].map(m => m[1] as IconName);
      assert.equal(icons[first!].area, area, first);
      assert.ok(!icons[first!].variantOf && rest.every(name => name.startsWith(`${first}-`)), `${first}: ${rest.join(' ')}`);
      const { standsFor } = icons[first!];
      assert.ok(entry!.replace(/&#39;/g, "'").includes(`<span>${standsFor[0]!.toUpperCase()}${standsFor.slice(1)}</span>`), first);
      for (const canvas of [24, 144]) assert.equal(entry!.split(`viewBox="0 0 ${canvas} ${canvas}"`).length - 1, rest.length + 1, `${first}, ${canvas}`);
      shown.push(first!, ...rest);
    }
    const others = /<nav class="areas"[^>]*>(.*?)<\/nav>/s.exec(html)![1]!;
    assert.deepEqual([...others.matchAll(/<a href="\.\.\/([a-z]+)\/"/g)].map(m => m[1]), Object.keys(areas));
    assert.match(others, new RegExp(`<a href="\\.\\./${area}/" aria-current="page"`));
    assert.match(html, /<form class="sets" id="sets"/);
  }
  assert.deepEqual(shown.sort(), [...names].sort());
});

test('the page of an icon leads to the page of its area', () => {
  for (const name of names) assert.ok(main(local[`icons/${name}/index.html`]!).includes(`<a href="../../areas/${icons[name].area}/">${areas[icons[name].area as keyof typeof areas]}</a>`), name);
});

test('the page arrives with its example drawn', () => {
  const { text } = JSON.parse(readFileSync(new URL('../src/data/example.json', import.meta.url), 'utf8')) as { text: string };
  assert.ok(page.includes(`>${text}</textarea>`));
  const shown = [...page.matchAll(/<g class="step" transform/g)].length;
  assert.ok(shown >= 3, `${shown} drawings`);
  assert.equal([...wall.matchAll(/class="lit"/g)].length, shown);
});

const hero = page.slice(page.indexOf('<div class="hero">'), page.indexOf('<div class="say">'));
const columns = hero.split('<div class="moving" aria-hidden="true">')[1]?.split('<div>').slice(1).map(column => [...column.matchAll(/<use href="#d-([a-z-]+)"/g)].map(m => m[1]! as IconName)) ?? [];

test('the banner stands above the sentence and says in words what the pack is, and its drawings are not read aloud', () => {
  assert.match(hero, /^<div class="hero"><p>Free icons and illustrations for apps, diagrams, docs and slides<\/p><div class="moving" aria-hidden="true">/);
  const shown = columns.flat();
  assert.equal(shown.length, hero.split('<svg').length - 1);
  // a variant comes in a file, after the page
  assert.deepEqual(shown.filter(name => !defaults.includes(name)), []);
  assert.ok(new Set(shown.map(name => icons[name].area)).size >= 8, 'many categories');
});

test('search results say that the icons are free', () => {
  assert.ok(page.includes('<title>figuratively icons: free SVG icons and illustrations</title>'));
  assert.match(page, new RegExp(`<meta name="description" content="[^"]*${defaults.length} free icons and illustrations, plus ${variants.length} variants`));
});

test('the long columns of the banner are cut by their own box, because they would stretch the banner and push its line out of sight', () => {
  assert.match(css(), /^\.moving \{[^}]*overflow: hidden;/m);
});

test('the banner moves without end, and not with reduced motion', () => {
  const styles = css(), moves = /@media \(prefers-reduced-motion: no-preference\) \{.*?\n\}/s.exec(styles)![0];
  const animated = /\.moving[^{}]*\{[^}]*animation(?:-name)?:[^}]*\}/g;
  const inside = moves.match(animated) ?? [];
  assert.match(inside[0] ?? '', / linear infinite;/);
  assert.equal(styles.match(animated)!.length, inside.length);
});

test('each column of the banner holds its drawings four times and moves by one of the four, so that it starts again unseen', () => {
  assert.match(css(), /@keyframes drift \{ to \{ translate: 0 -25%; \} \}/);
  assert.match(css(), /@keyframes across \{ to \{ translate: -25%; \} \}/);
  assert.equal(columns.length, 4);
  for (const shown of columns) {
    const once = shown.slice(0, shown.length / 4);
    assert.ok(once.length >= 5);
    assert.deepEqual(shown, [...once, ...once, ...once, ...once]);
  }
});

test('the field says that it can be typed in, in words that are also in its name', () => {
  const hint = /<label[^>]* for="field"[^>]*>([^<]+)</.exec(page)![1]!;
  assert.match(hint, /type/i);
  assert.ok(/<textarea[^>]* aria-label="([^"]+)"/.exec(page)![1]!.startsWith(hint));
});

test('the first page carries the illustrations of its wall and the marks, and files of their own carry the rest, each drawing once', () => {
  const ids = (html: string): string[] => [...html.matchAll(/<g id="([a-z]-[a-z0-9-]+)"/g)].map(m => m[1]!).sort();
  assert.deepEqual(ids(page), [...defaults.map(name => `d-${name}`), ...MARKS.flatMap(mark => [`m-${mark}`, `n-${mark}`])].sort());
  assert.deepEqual(ids(local['drawings/variants.svg']!), variants.map(name => `d-${name}`).sort());
  assert.deepEqual(ids(local['drawings/icons.svg']!), names.map(name => `s-${name}`).sort());
  assert.deepEqual(ids(local['drawings/contrast.svg']!), [...names.map(name => `x-${name}`), ...MARKS.map(mark => `o-${mark}`)].sort());
  assert.deepEqual(ids(local['drawings/contrast-illustrations.svg']!), [...names.map(name => `y-${name}`), ...MARKS.map(mark => `p-${mark}`)].sort());
});

test('the wall has a switch for the two sets, which says what each is for and starts with the illustrations', () => {
  const form = /<form class="sets".*?<\/form>/s.exec(page)![0];
  assert.deepEqual([...form.matchAll(/<input type="radio" name="set" value="([a-z]+)"( checked)?>/g)].map(m => [m[1], Boolean(m[2])]), [['icons', false], ['illustrations', true]]);
  assert.match(form, /<legend[^>]*>[^<]+<\/legend>/);
  assert.match(form, /16 to 47 px/);
  assert.match(form, /48 px/);
  assert.equal(wall.match(/<svg class="art" viewBox="0 0 144 144"/g)?.length, defaults.length);
  assert.equal(wall.match(/<svg class="art small" viewBox="0 0 24 24"/g)?.length, defaults.length);
});

test('the page of an icon offers the contrast for both sets, and carries the drawings with it', () => {
  for (const name of ['bell', 'music', 'server-warning'] as const) {
    const html = local[`icons/${name}/index.html`]!;
    assert.match(html, /<div class="row" id="contrasts"(?![^>]*hidden)/, name);
    for (const [id, set] of [['x', 'icons'], ['y', 'illustrations']] as const) {
      const drawn = new RegExp(`<g id="${id}-${name}">(.*?)</g>(?=<g id=|</svg>)`, 's').exec(html)![1]!;
      const own = { icons, illustrations }[set][name];
      assert.equal(drawn.match(/<(path|rect|circle|ellipse)/g)?.length, (own.strong ?? own.drawing).match(/<(path|rect|circle|ellipse)/g)?.length, `${set}/${name}`);
    }
    for (const mark of MARKS) for (const id of ['o', 'p']) assert.ok(html.includes(`<g id="${id}-${mark}">`), `${name}: ${id}-${mark}`);
  }
});

/** The sets in which the option `skin` changes something. Hair gets darker with it as well. */
const skinned = (name: IconName) => SETS.filter(set => SKINS.some(skin => svg(name, { set, skin }) !== svg(name, { set })));
/** The choices of the panel, by the name that stands in front of each: the values, with the chosen one marked. Not a fieldset, because Safari 27 cannot place a legend beside its choices. */
const choices = (html: string): Record<string, string[]> => Object.fromEntries([...html.matchAll(/<div class="row" id="[a-z]+" role="radiogroup" aria-labelledby="([a-z-]+)"[^>]*><b id="\1">([^<]+)<\/b>(.*?)<\/div><\/div>/gs)].map(([, , name, own]) =>
  [name!, [...own!.matchAll(/<input type="radio" name="[a-z]+" value="([a-z-]*)"( checked)?/g)].map(([, value, on]) => `${value || 'none'}${on ? '*' : ''}`)]));

test('the page of an icon shows one large drawing for each set, and the icon also in its real sizes', () => {
  for (const name of names) {
    const see = /<div class="see">(.*?)<form class="take"/s.exec(local[`icons/${name}/index.html`]!)![1]!;
    assert.equal(see.split('viewBox="0 0 144 144"').length, 2, name);
    assert.deepEqual([...see.matchAll(/viewBox="0 0 24 24"(?: width="(\d+)" height="\1")?/g)].map(m => Number(m[1] ?? 0)), [0, 32, 24, 20, 16], name);
  }
});

test('the panel names every choice, and the choices stand before what can be taken', () => {
  assert.ok(local['icons/bell/index.html']!.includes(`<code id="lines">import { Icon } from 'figuratively-icons/react';`.replaceAll("'", '&#39;')) || local['icons/bell/index.html']!.includes(`<code id="lines">import { Icon } from 'figuratively-icons/react';`), 'the code is there before the script');
  for (const name of names) {
    const html = local[`icons/${name}/index.html`]!, form = /<form class="take".*?<\/form>/s.exec(html)![0];
    assert.deepEqual(choices(form), {
      Mark: ['none*', ...MARKS], Size: ['icons', 'illustrations*'], Colours: ['light*', 'dusk', 'mono'], 'One tone': ['none*', ...HUES],
      ...(skinned(name).length && { Skin: ['none*', ...SKINS] }), Finish: ['none*', 'soft'], Contrast: ['none*', 'more'],
    }, name);
    const order = ['Change it</h2>', 'Take it</h2>', '>Copy image<', '>Copy SVG<', '>Download PNG<', '>Download SVG<', 'Code for', 'id="lines"'].map(part => form.indexOf(part));
    assert.ok(order.every((at, i) => at > (order[i - 1] ?? -1)), `${name}: ${order.join(' ')}`);
    for (const id of [`s-${name}`, `x-${name}`, ...MARKS.flatMap(mark => [`m-${mark}`, `n-${mark}`, `o-${mark}`])]) assert.equal(html.split(`id="${id}"`).length, 2, `${name}, ${id}`);
  }
  assert.deepEqual(Object.keys(choices(/<form class="take".*?<\/form>/s.exec(page)![0])), ['Mark', 'Size', 'Colours', 'One tone', 'Skin', 'Finish', 'Contrast']);
});

test('the first page knows in which set the skin option changes a drawing', () => {
  for (const name of names) assert.deepEqual(data.icons[name].skin ?? [], skinned(name), name);
  assert.deepEqual(['doctor', 'truck', 'egg', 'browser-login', 'meeting'].map(name => skinned(name as IconName).length), [2, 0, 0, 1, skinned('meeting').length]);
  assert.ok(skinned('meeting').includes('illustrations'), 'its hair changes');
});

test('the variants of an icon are links in the panel, and an icon without any has no row for them', () => {
  const variants = (name: string): string[] => [...(/<nav class="row" id="variants"[^>]*><b id="variant">Variant<\/b>(.*?)<\/nav>/s.exec(local[`icons/${name}/index.html`]!)?.[1] ?? '').matchAll(/<a href="\.\.\/([a-z-]+)\/"( aria-current="page")?/g)].map(m => m[1]! + (m[2] ? '*' : ''));
  assert.deepEqual(variants('bell-off'), ['bell', 'bell-notification', 'bell-off*', 'bell-ringing']);
  assert.deepEqual(variants('syringe'), []);
});

test('the guide has one part for each tool, and nothing else', () => {
  const guide = local['use/index.html']!;
  const asked = [...guide.slice(guide.indexOf('class="tools'), guide.indexOf('</nav>', guide.indexOf('class="tools'))).matchAll(/href="#([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual([...guide.matchAll(/<section class="part" id="([a-z]+)"/g)].map(m => m[1]), asked);
  const offered = [.../<select id="for-tool".*?<\/select>/s.exec(page)![0].matchAll(/<option value="([a-z]+)"/g)].map(m => m[1]!);
  assert.ok(offered.length > 4 && offered.every(tool => asked.includes(tool)), offered.join(' '));
});

test('the page of an icon shows its default and all its variants', () => {
  for (const name of ['battery', 'battery-low', 'battery-low-charging']) {
    const section = /<section class="variants">(.*?)<\/section>/s.exec(local[`icons/${name}/index.html`]!)![1]!;
    assert.deepEqual([...section.matchAll(/<a href="\.\.\/([a-z-]+)\/"/g)].map(m => m[1]), ['battery', 'battery-charging', 'battery-empty', 'battery-low', 'battery-low-charging'], name);
    assert.match(section, new RegExp(`<a href="\\.\\./${name}/" aria-current="page"`));
  }
  assert.match(local['icons/battery-low/index.html']!, /This is a variant of <a href="\.\.\/battery\/">battery<\/a>/);
  assert.doesNotMatch(local['icons/syringe/index.html']!, /class="variants"|A variant of/);
});

test('every icon has a page with its definition, its files and the icons it can be confused with', () => {
  for (const name of names) {
    const html = local[`icons/${name}/index.html`]!;
    assert.match(html, new RegExp(`<h1[^>]*>${name}</h1>`));
    assert.ok(main(html).includes(`<p>${written[name]!.use.replace(/`([^`]+)`/g, '<a href="../$1/">$1</a>')}</p>`), `${name}: when to use it`);
    for (const set of SETS) for (const theme of THEMES) assert.ok(html.includes(`href="../../svg/${set}/${theme}/${name}.svg"`), `${name}, ${set} in ${theme}`);
    const alike = new Set([...Object.keys(icons[name].not), ...names.filter(other => name in icons[other].not)]);
    for (const other of alike) assert.ok(main(html).includes(`href="../${other}/"`), `${name}, ${other}`);
  }
});

test('nothing is left to fill in, every link leads to a file of the site, and every fragment to an id used once', () => {
  const found = new Map(Object.entries(local).filter(([path]) => path.endsWith('.html')).map(([path, html]) => [path, [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]!)]));
  // the first page gets these after it has been drawn
  const later = ['icons', 'variants'].flatMap(file => [...local[`drawings/${file}.svg`]!.matchAll(/ id="([^"]+)"/g)].map(m => m[1]!));
  for (const [path, ids] of found) {
    const html = local[path]!;
    assert.doesNotMatch(html, /\{\{|undefined|\[object/, path);
    assert.equal(new Set(ids).size, ids.length, `${path}: ${ids.filter((id, i) => ids.indexOf(id) !== i).join(' ')}`);
    for (const [, target] of html.matchAll(/<[a-z][^>]* (?:href|src)="([^"]+)"/g)) {
      if (/^https:/.test(target!)) continue;
      const { pathname, hash } = new URL(target!, `http://site/${path}`);
      assert.doesNotMatch(target!, /\.html/, `${path}: ${target}`);
      const file = pathname.slice(1).replace(/(^|\/)$/, '$1index.html');
      assert.ok(file in local, `${path}: ${target}`);
      if (hash) assert.ok(found.get(file)?.includes(hash.slice(1)) || (path === 'index.html' && later.includes(hash.slice(1))) || (file === 'index.html' && Object.hasOwn(icons, hash.slice(1))), `${path}: ${target}`);
    }
  }
});

/** The width and height in the header of a PNG. */
const size = (png: string): number[] => [16, 20].map(at => Buffer.from(png, 'latin1').readUInt32BE(at));

test('every page shows the logo beside the name, which alone names the link', () => {
  for (const [path, html] of Object.entries(local)) if (path.endsWith('.html')) assert.match(html, /<a class="brand" href="[^"]+"><svg [^>]*aria-hidden="true"[^>]*>.*?<\/svg>figuratively icons<\/a>/s, path);
});

test('every page has the tab icon as SVG and as PNG, and the icon for a home screen', () => {
  for (const [path, html] of Object.entries(local)) if (path.endsWith('.html')) for (const icon of [
    /<link rel="icon" href="[^"]*favicon\.svg" type="image\/svg\+xml">/, /<link rel="icon" href="[^"]*favicon\.png" type="image\/png" sizes="96x96">/, /<link rel="apple-touch-icon" href="[^"]*apple-touch-icon\.png">/,
  ]) assert.match(html, icon, path);
  assert.deepEqual([size(local['favicon.png']!), size(local['apple-touch-icon.png']!)], [[96, 96], [180, 180]]);
});

test('the picture of a shared link says the same line as the first page', () => {
  const said = local['index.html']!.match(/<div class="hero"><p>([^<]+)<\/p>/)![1]!;
  const alt = local['index.html']!.match(/<meta property="og:image:alt" content="([^"]+)"/)![1]!;
  assert.ok(alt.includes(said), `"${alt}" does not say "${said}"`);
});

test('a link to any page shows the banner, in the size and the type that the page names', () => {
  const { homepage } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { homepage: string };
  for (const [path, html] of Object.entries(local)) if (path.endsWith('.html')) {
    const tag = (name: string): string | undefined => new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)">`).exec(html)?.[1];
    assert.deepEqual([tag('og:type'), tag('og:image'), tag('og:image:type'), tag('twitter:card')], ['website', `${homepage}/banner.png`, 'image/png', 'summary_large_image'], path);
    assert.deepEqual([Number(tag('og:image:width')), Number(tag('og:image:height'))], size(local['banner.png']!), path);
    assert.ok(tag('og:image:alt'), path);
    for (const name of ['title', 'description', 'image', 'image:alt']) assert.equal(tag(`twitter:${name}`), tag(`og:${name}`), `${path}: ${name}`);
    assert.equal(tag('og:url'), /<link rel="canonical" href="([^"]+)">/.exec(html)?.[1], path);
  }
  // GitHub takes a picture below 1 MB for the links to the repository
  assert.ok(local['banner.png']!.length < 1_000_000);
});

test('titles and descriptions differ between pages', () => {
  for (const tag of [/<title>(.*?)<\/title>/, /<meta name="description" content="(.*?)">/]) {
    const found = Object.entries(local).filter(([p]) => p.endsWith('.html')).map(([, html]) => tag.exec(html)![1]);
    assert.equal(new Set(found).size, found.length);
  }
});

test('every page names its address, and the first page names the site', () => {
  const { homepage } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { homepage: string };
  assert.ok(local['icons/truck/index.html']!.includes(`<link rel="canonical" href="${homepage}/icons/truck/">`));
  const site = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(page)![1]!) as Record<string, string>;
  assert.deepEqual([site['@type'], site.name, site.url], ['WebSite', 'figuratively icons', `${homepage}/`]);
  for (const path of ['icons/truck', ...Object.keys(areas).map(area => `areas/${area}`)]) assert.ok(local['sitemap.xml']!.includes(`<loc>${homepage}/${path}/</loc>`), path);
});

test('an address without a page gets one that works from any folder', () => {
  const missing = local['404.html']!;
  assert.doesNotMatch(missing, /canonical/);
  for (const [, target] of missing.matchAll(/ href="([^"#]+)"/g)) assert.match(target!, /^\//, target);
  assert.ok(!local['sitemap.xml']!.includes('404'));
});

test('the site also works below a folder', () => {
  // astro moves files there with a rename, which fails when the temp folder is on another drive
  const folder = mkdtempSync(fileURLToPath(new URL('../../build/site-', import.meta.url)));
  try {
    const site = fileURLToPath(new URL('../', import.meta.url));
    execFileSync(process.execPath, [join(site, 'node_modules/astro/bin/astro.mjs'), 'build', '--site', 'https://icons.example', '--base', '/pack', '--outDir', folder], { cwd: site, stdio: 'pipe' });
    const online = files(folder);
    assert.ok(online['icons/truck/index.html']!.includes('<link rel="canonical" href="https://icons.example/pack/icons/truck/">'));
    assert.ok(online['index.html']!.includes('<link rel="canonical" href="https://icons.example/pack/">'));
    assert.ok(online['index.html']!.includes('<meta property="og:image" content="https://icons.example/pack/banner.png">'));
    assert.match(online['index.html']!, /<link rel="stylesheet" href="\/pack\/_astro\//);
    const listed = [...online['sitemap.xml']!.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
    assert.equal(listed.length, names.length + Object.keys(areas).length + 2);
    assert.ok(listed.includes('https://icons.example/pack/icons/truck/'));
    assert.match(online['robots.txt']!, /Sitemap: https:\/\/icons\.example\/pack\/sitemap\.xml/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('the files to download are the drawings of the package', () => {
  for (const set of SETS) for (const theme of THEMES) for (const name of names) assert.equal(local[`svg/${set}/${theme}/${name}.svg`], svg(name, { set, theme }), `${name}, ${set} in ${theme}`);
});

test('every colour a drawing asks for is defined, in the value the package gives it', () => {
  for (const theme of THEMES) {
    const block = local['paint.css']!.split('\n').find(line => line.includes(`[data-theme='${theme}']`))!;
    for (const name of PAINTS) assert.ok(block.includes(`--i-${name.replace('.', '-')}: ${paint(name, { theme })};`), `${name} in ${theme}`);
  }
  for (const [path, html] of Object.entries(local)) if (/^(index|use|icons.doctor|areas|drawings)/.test(path)) for (const [, name] of html.matchAll(/var\((--i-[a-z0-9-]+)\)/g)) assert.ok(local['paint.css']!.includes(`${name}:`), `${path}: ${name}`);
});

test('every kind of place for a drawing gives it a width, because browsers disagree about one without', () => {
  const styles = css();
  const places = new Set(Object.values(local).flatMap(html => [...html.matchAll(/<(?:div|ul|nav|section) (?:[^>]* )?class="(rules|unlike|near|variants|part|try|wall|pics|drawn|also|shelf|moving)[" ]/g)].map(m => m[1]!)));
  assert.ok(places.size > 6);
  for (const place of [...places, 'rules']) assert.match(styles, new RegExp(`\\.${place}[^{}]*svg[^{}]*\\{[^}]*width:`), place);
});

test('the page colour is a switch with a name', () => {
  for (const path of ['index.html', 'use/index.html', 'icons/bell/index.html']) assert.match(local[path]!, /<button [^>]*role="switch"[^>]*aria-checked="false"[^>]*aria-label="Dark mode"/, path);
});

test('without a script the first page offers no switch to the small set, whose drawings come in a file', () => {
  assert.match(page, /<noscript><style>[^<]*#sets \{ display: none/);
  for (const area of Object.keys(areas)) assert.doesNotMatch(local[`areas/${area}/index.html`]!, /#sets \{ display: none/, area);
});

test('a drawing in one tone comes in the tones of the light page and of the dark one, and CSS shows one of them', () => {
  const guide = local['use/index.html']!, shown = (theme: 'light' | 'dusk') => new RegExp(`<svg class="art ${theme === 'light' ? 'day' : 'night'}"[^>]*>(.*?)</svg>`).exec(guide)?.[1];
  for (const theme of ['light', 'dusk'] as const) {
    const colours = (drawing: string) => [...drawing.matchAll(/(?:fill|stroke)="(#\w+)"/g)].map(m => m[1]);
    assert.deepEqual(colours(shown(theme) ?? ''), colours(svg('truck', { set: 'illustrations', hue: 'green', theme })), theme);
  }
  assert.match(css(), /\[data-theme='dusk'\] \.day, \[data-theme='light'\] \.night \{ display: none; \}/);
});
