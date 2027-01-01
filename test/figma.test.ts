import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { plugin } from '../scripts/figma.ts';
import { readMarks } from '../scripts/data.ts';
import { SETS, icons, svg } from '../src/index.ts';

const files = await plugin();

test('the Figma manifest names files that are built, and asks for no network', () => {
  const manifest = JSON.parse(files['manifest.json']!) as { main: string; ui: string; networkAccess: { allowedDomains: string[] } };
  assert.ok(files[manifest.main] && files[manifest.ui]);
  assert.deepEqual(manifest.networkAccess.allowedDomains, ['none']);
});

test('the Figma window is one file with every icon in it, and loads nothing', () => {
  const ui = files['ui.html']!;
  for (const icon of Object.values(icons)) assert.ok(ui.includes(icon.standsFor), icon.standsFor);
  for (const name of ['mark', 'hue', 'skin', 'finish', 'contrast']) assert.match(ui, new RegExp(`<select name="${name}">`));
  const sets = /<select name="set">(.*?)<\/select>/.exec(ui)![1]!;
  assert.deepEqual([...sets.matchAll(/value="([a-z]+)"/g)].map(m => m[1]).sort(), SETS);
  for (const { drawing, small } of Object.values(readMarks())) for (const one of [drawing, small]) assert.ok(ui.includes(one.slice(0, 60)), one);
  assert.doesNotMatch(ui, /<(?:script|link|img)[^>]*(?:src|href)=/);
  assert.equal(ui.match(/<\/script>/g)?.length, 1);
});

test('a chosen icon lands in the middle of the view, named and selected', () => {
  const page = { selection: [] as object[] };
  const said: string[] = [];
  const figma = {
    ui: { onmessage: (_: object): void => {} }, viewport: { center: { x: 500, y: 300 } }, currentPage: page,
    showUI: (): void => {}, notify: (text: string): void => { said.push(text); },
    createNodeFromSvg: (source: string) => ({ source, name: '', width: 144, height: 144, x: 0, y: 0 }),
  };
  runInNewContext(files['code.js']!, { figma, __html__: '' });
  figma.ui.onmessage({ name: 'truck', svg: svg('truck', { size: 144 }) });
  // the plugin runs in a world of its own, so its array is copied before the comparison
  assert.deepEqual([...page.selection], [{ source: svg('truck', { size: 144 }), name: 'truck', width: 144, height: 144, x: 428, y: 228 }]);
  assert.equal(said.length, 1);
});
