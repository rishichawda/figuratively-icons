// Reads the drawings and definitions. Everything the package serves comes from here.
import { readFileSync, readdirSync } from 'node:fs';
import { placed } from '../src/place.ts';
import type { Icon } from '../src/index.ts';

const root = new URL('../', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, root), 'utf8');

export const areas: Record<string, string> = JSON.parse(read('areas.json'));

/** The names of the files in a folder, without their endings. */
export const files = (folder: string): string[] => readdirSync(new URL(`${folder}/`, root)).filter(file => /\.(json|svg)$/.test(file)).map(file => file.replace(/\.\w+$/, '')).sort();

/** The markup inside the <svg> of a file. */
const drawing = (path: string): string => {
  const file = read(path);
  return file.slice(file.indexOf('>') + 1, file.lastIndexOf('</svg>')).replace(/\n\s*/g, '');
};

/** An icon with everything its files say. `drawing` is the illustration. */
export interface Entry extends Omit<Icon, 'canvas' | 'strong'> {
  /** When to choose this icon, in full sentences. For readers: the code does not carry it. */
  use: string;
  /** The drawing for small sizes. It may be missing until a release. */
  small?: string;
}

/** A small state that goes over any icon. */
export interface MarkEntry {
  standsFor: string;
  /** It sits in a corner, and an icon may name another corner for it. */
  corner?: true;
  drawing: string;
  small: string;
}

export function readMarks(): Record<string, MarkEntry> {
  return Object.fromEntries(files('marks').map(name => [name, { ...JSON.parse(read(`marks/${name}.json`)), drawing: drawing(`marks/illustrations/${name}.svg`), small: drawing(`marks/icons/${name}.svg`) }]));
}

/**
 * A complete icon. A variant takes its area from the icon it is a variant of.
 * One that is made with a mark takes the drawings too, and its moving part is the mark. It takes the text slots as well, unless it names its own.
 */
export function resolve(name: string, own: Record<string, Entry>, marks: Record<string, MarkEntry>, below: string[] = []): Entry {
  const icon = own[name]!;
  if (icon.variantOf === undefined) return icon;
  if (!Object.hasOwn(own, icon.variantOf)) throw new Error(`${name}: variantOf names "${icon.variantOf}", which is not an icon`);
  if (below.includes(name)) throw new Error(`${name}: variantOf goes in a circle`);
  const above = resolve(icon.variantOf, own, marks, [...below, name]);
  const whole = { ...icon, area: above.area };
  if (icon.mark === undefined) return whole;
  if (!Object.hasOwn(marks, icon.mark)) throw new Error(`${name}: there is no mark "${icon.mark}"`);
  const put = (below: string, mark: string): string => `${below.replace(' class="act"', '')}<g class="act">${mark}</g>`;
  const { drawing, small, corner } = marks[icon.mark]!;
  const at = corner ? above.markAt : undefined;
  const slots = icon.slots ?? above.slots;
  return { ...whole, ...(slots && { slots }), drawing: put(above.drawing, placed(drawing, 144, at)), ...(above.small && { small: put(above.small, placed(small, 24, at)) }) };
}

export function readIcons(): Record<string, Entry> {
  const [large, small] = ['illustrations', 'icons'].map(folder => new Set(files(folder))) as [Set<string>, Set<string>];
  const own = Object.fromEntries(files('definitions').map(name => [name, {
    ...JSON.parse(read(`definitions/${name}.json`)),
    ...(large.has(name) && { drawing: drawing(`illustrations/${name}.svg`) }),
    ...(small.has(name) && { small: drawing(`icons/${name}.svg`) }),
  } as Entry]));
  const marks = readMarks();
  return Object.fromEntries(Object.keys(own).map(name => [name, resolve(name, own, marks)]));
}

/** What the icon set shows for a name: the small drawing or, until there is one, the full one on the small canvas. */
export const iconDrawing = ({ small, drawing }: Pick<Entry, 'small' | 'drawing'>): string =>
  small ?? `<g transform="scale(.16667)" stroke-width="1.75">${drawing.replace(/ data-slot="\d+"/g, '')}</g>`;

/** The names that still need a small drawing. A release stops until there are none. */
export const incomplete = (icons: Record<string, Entry>): string[] => Object.keys(icons).filter(name => icons[name]!.small === undefined);
