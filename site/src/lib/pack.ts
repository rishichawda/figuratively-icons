// What the pages know of the package: its icons, and its colours as CSS variables.
import areas from '../../../areas.json';
import { marks as drawnMarks } from '../../../src/gen/marks.ts';
import { MARKS, SETS, icons, illustrations, type Icon, type IconName, type IconSet, type Mark } from '../../../src/index.ts';
import { HUES, PAINTS, SKINS, THEMES, applyPaint, paint, type Hue, type Theme } from '../../../src/paint.ts';
import example from '../data/example.json';
import setTexts from '../data/sets.json';
import small from '../data/small-words.json';
import type { Drawing } from '../../../src/draw.ts';
import { placed } from '../../../src/place.ts';
import * as show from '../scripts/show.js';

export { HUES, MARKS, SETS, SKINS, THEMES, areas, example, icons, illustrations };
export type { Hue, IconName, IconSet, Mark, Theme };

/** What the pages say about each set, and the sizes they show it in. */
export const sets = setTexts as (Omit<typeof setTexts[number], 'id'> & { id: IconSet })[];

const named = <T>(files: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(files).map(([path, file]) => [/([^/]+)\.json$/.exec(path)![1]!, file]));
/** The definitions as written, with the text on when to use an icon. The package's code does not carry that text. */
export const written = named(import.meta.glob<{ use: string }>('../../../definitions/*.json', { eager: true, import: 'default' }));
export const marks = named(import.meta.glob<{ standsFor: string }>('../../../marks/*.json', { eager: true, import: 'default' }));

export const names = Object.keys(icons) as IconName[];
export const above = (name: IconName): IconName | undefined => icons[name].variantOf as IconName | undefined;
export const defaults = names.filter(name => !above(name));
export const sentence = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

/** The page draws every shape once and changes its colours with CSS, so a paint name becomes a CSS variable. */
const themed = (drawing: string): string => drawing.replace(/(fill|stroke)="([^"]+)"/g, (whole, attribute: string, name: string) => (name === 'none' ? whole : `${attribute}="${variable(name)}"`));
const property = (name: string): string => `--i-${name.replace('.', '-')}`;
const variable = (name: string): string => `var(${property(name)})`;

/** The colours of each theme. What a visitor chooses beyond that is painted by the package, in show.js. */
export const paintCss = (): string => THEMES.map(theme => `${theme === 'light' ? ':root, ' : ''}[data-theme='${theme}'] { ${
  [['page', pageColour(theme)] as const, ...PAINTS.map(name => [name, paint(name, { theme })] as const)].map(([name, value]) => `${property(name)}: ${value};`).join(' ')} }`).join('\n');
const pageColour = (theme: Theme): string => /"(#\w+)"/.exec(applyPaint('<path fill="page"/>', { theme }))![1]!;

const drawings = { icons, illustrations };
const CANVAS: Record<IconSet, 24 | 144> = { icons: 24, illustrations: 144 };
const markShapes = (mark: Mark, set: IconSet = 'illustrations'): string => themed(drawnMarks[mark][CANVAS[set]]);
/** The corner that an icon asks for, if the mark is one that stands in a corner. */
export const markAt = (name: IconName, mark?: Mark) => (mark && drawnMarks[mark].corner ? illustrations[name].markAt : undefined);
export const drawingOf = (name: IconName, mark?: Mark, set: IconSet = 'illustrations'): string => themed(drawings[set][name].drawing) + (mark ? placed(markShapes(mark, set), CANVAS[set], markAt(name, mark)) : '');
/** The paints that `skin` changes: skin itself, and hair that is too near to a dark tone. */
const personal = new Set(PAINTS.filter(name => SKINS.some(skin => paint(name, { skin }) !== paint(name))));
/** The sets in which `skin` changes the drawing. */
export const skinned = (name: IconName): IconSet[] => SETS.filter(set => [...drawings[set][name].drawing.matchAll(/="([^"]+)"/g)].some(([, value]) => personal.has(value!)));
export interface ArtOptions { hue?: Hue; mark?: Mark; set?: IconSet; /** In px. Left out, the place gives the size. */ size?: number }
/** A drawing with its shapes. One tone has other colours on a dark page, so such a drawing comes twice, and CSS shows the one that fits. */
export const art = (name: IconName, { hue, mark, set = 'illustrations', size }: ArtOptions = {}): string => {
  const start = show.open(set, size), drawing = drawingOf(name, mark, set);
  if (!hue) return `${start}${drawing}</svg>`;
  return (['light', 'dusk'] as const).map(theme => `${start.replace('class="art', `$&${theme === 'light' ? ' day' : ' night'}`)}${show.dressed(drawing, { theme, hue })}</svg>`).join('');
};
/** A drawing whose shapes are already on the page. */
export const again = (name: IconName, mark?: Mark, set: IconSet = 'illustrations'): string => show.again(name, mark, set, markAt(name, mark));
/** The marks for both sets. */
export const markStore = MARKS.flatMap(mark => [`<g id="m-${mark}">${markShapes(mark)}</g>`, `<g id="n-${mark}">${markShapes(mark, 'icons')}</g>`]).join('');
const strongMarks = (set: IconSet): string => MARKS.map(mark => `<g id="${show.SETS[set].over}-${mark}">${themed(drawnMarks[mark].strong?.[CANVAS[set]] ?? drawnMarks[mark][CANVAS[set]])}</g>`).join('');
const smallOf = (name: IconName): string => `<g id="s-${name}">${drawingOf(name, undefined, 'icons')}</g>`;
const strongOf = (name: IconName, set: IconSet): string => `<g id="${show.SETS[set].strong}-${name}">${themed(drawings[set][name].strong ?? drawings[set][name].drawing)}</g>`;
/** The shapes that the page of an icon keeps: its small drawing for the marks, and what `contrast` needs. */
export const storeOf = (name: IconName): string => smallOf(name) + markStore + SETS.map(set => strongOf(name, set) + strongMarks(set)).join('');
/** What the first page needs beside the illustrations on its wall comes in these files. */
export const files = {
  icons: (): string => names.map(smallOf).join(''),
  variants: (): string => names.filter(above).map(name => `<g id="d-${name}">${drawingOf(name)}</g>`).join(''),
  contrast: (): string => names.map(name => strongOf(name, 'icons')).join('') + strongMarks('icons'),
  'contrast-illustrations': (): string => names.map(name => strongOf(name, 'illustrations')).join('') + strongMarks('illustrations'),
};

/** What the first page knows about the icons, beside their drawings. */
export const data = {
  small, tries: example.tries, sizes: sets.find(({ id }) => id === 'icons')!.shown,
  icons: Object.fromEntries(names.map(name => {
    const { standsFor, tags, not, variantOf } = icons[name];
    const { markAt } = illustrations[name];
    return [name, { standsFor, tags, not, ...(variantOf && { variantOf }), ...(markAt && { markAt }), ...(skinned(name).length && { skin: skinned(name) }) }];
  })) as Record<IconName, Pick<Icon, 'standsFor' | 'tags' | 'not' | 'variantOf'> & Pick<Drawing, 'markAt'> & { skin?: IconSet[] }>,
  /** The marks that stand in a corner. */
  corners: MARKS.filter(mark => drawnMarks[mark].corner),
  marks: Object.fromEntries(MARKS.map(mark => [mark, marks[mark]!.standsFor])),
};
