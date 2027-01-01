// Writes the files the package serves beside its code, into dist/. Runs after `tsc`.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { areas, incomplete, readIcons, readMarks } from './data.ts';
import { drawio, iconify } from './exports.ts';
import { llms } from './llms.ts';
import { SETS, THEMES, icons, svg, type IconName } from '../src/index.ts';

const dist = new URL('../dist/', import.meta.url);
const names = Object.keys(icons) as IconName[];
const write = (path: string, text: string): void => {
  const file = new URL(path, dist);
  mkdirSync(new URL('./', file), { recursive: true });
  writeFileSync(file, text);
};

for (const set of SETS) for (const theme of THEMES) for (const name of names) for (const as of [name, ...(icons[name].formerly ?? [])]) write(`svg/${set}/${theme}/${as}.svg`, svg(name, { set, theme }));
for (const theme of THEMES) {
  for (const set of SETS) write(`iconify/${set}-${theme}.json`, JSON.stringify(iconify(theme, set)));
  // draw.io titles the panel with the file name
  write(`drawio/figuratively-${theme}.xml`, drawio(theme));
}
const written = readIcons();
write('llms.txt', llms(icons, written, readMarks(), areas));
// the Svelte component ships as source, for the app's own compiler
cpSync(new URL('../src/svelte/', import.meta.url), new URL('svelte/', dist), { recursive: true });
write('icons.json', JSON.stringify({ icons: Object.fromEntries(Object.entries(written).map(([name, { drawing: _, small: __, ...definition }]) => [name, definition])), marks: Object.fromEntries(Object.entries(readMarks()).map(([name, { standsFor }]) => [name, { standsFor }])) }, null, 1));
console.log(`${names.length} names, variants included, in ${SETS.length} sets and ${THEMES.length} themes`);
const missing = incomplete(written);
if (missing.length) console.log(`Before a release, these need a small drawing in icons/: ${missing.join(', ')}`);
