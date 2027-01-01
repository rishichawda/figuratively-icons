// The library in the formats of other tools. files.ts writes them into dist/.
import { readFileSync } from 'node:fs';
import * as library from '../src/index.ts';
import type { Icon, IconSet, Theme } from '../src/index.ts';
import * as draw from '../src/draw.ts';

const { version, repository } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string; repository: { url: string } };
const url = repository.url.replace(/^git\+|\.git$/g, '');

/** The set in Iconify's format, which Mermaid and the Iconify tools read. An icon there cannot take options, so each theme is a set, for either size. */
export function iconify(theme: Theme, set: IconSet, icons: Record<string, Icon> = library[set]) {
  const canvas = set === 'icons' ? 24 : 144;
  return {
    prefix: `figuratively-${set}-${theme}`,
    info: {
      name: `figuratively ${set}, ${theme}`, version, total: Object.keys(icons).length,
      author: { name: 'figuratively icons', url }, license: { title: 'Apache 2.0', spdx: 'Apache-2.0', url: `${url}/blob/main/LICENSE` },
      palette: theme !== 'mono',
    },
    icons: Object.fromEntries(Object.entries(icons).map(([name, icon]) => {
      const { attributes: { viewBox: _, width: __, height: ___, 'aria-hidden': ____, ...line }, content } = draw.parts(icon, { theme });
      const inherited = Object.entries(line).map(([key, value]) => `${key}="${value}"`).join(' ');
      return [name, { body: `<g ${inherited}>${content.replace(/ (class|data-slot)="[^"]*"/g, '')}</g>` }];
    })),
    aliases: Object.fromEntries(Object.entries(icons).flatMap(([name, icon]) => (icon.formerly ?? []).map(was => [was, { parent: name }]))),
    width: canvas, height: canvas,
  };
}

/** A shape library for draw.io, which places a shape at 96 px and so takes the illustrations. Its search reads the tags. */
export function drawio(theme: Theme): string {
  const entries = Object.entries(library.illustrations).map(([name, icon]) => ({
    data: `data:image/svg+xml;base64,${Buffer.from(draw.svg(icon, { theme, size: 144 })).toString('base64')}`,
    w: 96, h: 96, aspect: 'fixed', title: name, tags: [name, ...icon.tags].join(' '),
  }));
  // the JSON sits inside XML
  return `<mxlibrary>${JSON.stringify(entries).replace(/&/g, '\\u0026').replace(/</g, '\\u003c')}</mxlibrary>\n`;
}
