import { marks, type Mark } from './gen/marks.ts';
import { applyPaint, type PaintOptions } from './paint.ts';
import { placed, type Corner } from './place.ts';

export { HUES, SKINS, THEMES, paint, type Hue, type PaintOptions, type Skin, type Theme } from './paint.ts';
export { type Mark } from './gen/marks.ts';
export { type Corner } from './place.ts';

export const MARKS = Object.keys(marks) as Mark[];

/** Where a drawing holds text. `x` and `y` are on the 144 canvas, `max` is the width the text may take. */
export interface Slot {
  x: number;
  y: number;
  max: number;
  anchor: 'start' | 'middle';
  /** A paint name. `paint(fill, { theme })` gives its colour. */
  fill: string;
}

/**
 * What it takes to draw one picture: the default export of `figuratively-icons/icons/<name>`, for 16 to 47 px,
 * and of `figuratively-icons/illustrations/<name>`, for 48 px and larger.
 */
export interface Drawing {
  /** 24 for an icon, 144 for an illustration. Its line, its marks and its size follow from it. */
  canvas: 24 | 144;
  slots?: Slot[];
  drawing: string;
  /** The drawing with `contrast: 'more'`, where that differs. */
  strong?: string;
  /** The corner for a mark, when the bottom right one holds a part the drawing needs. */
  markAt?: Corner;
}

/** The colours of a drawing, its finish, and a mark over it. */
export interface DrawOptions extends PaintOptions {
  /** A small state over the drawing, such as `check` or `off`. It keeps its own colours unless `hue` is set. */
  mark?: Mark;
  /** `soft` gives every area a slight gradient. Left out, the drawing is flat. */
  finish?: 'flat' | 'soft';
  /** `more` puts a line round the pale parts of an icon, for a white page. It changes nothing in dusk or in an illustration. */
  contrast?: 'more';
  /** The colour behind the drawing, for the ring that keeps a mark clear of it. Left out, it is the page colour of the theme. */
  page?: string;
}

export interface SvgOptions extends DrawOptions {
  /** Width and height in px. Left out, an icon is 24 and an illustration 96, unless CSS says otherwise. */
  size?: number;
  /** Read by screen readers. Left out, the icon is marked as decoration. */
  title?: string;
}

/** What each canvas needs: the width of a line that names none, and the size when nobody gives one. */
const CANVAS = { 24: { line: 1.25, size: 24 }, 144: { line: 1.75, size: 96 } };

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function painted(icon: Drawing, { mark, finish, contrast, ...options }: DrawOptions, bars = true): string {
  if (mark !== undefined && !Object.hasOwn(marks, mark)) throw new RangeError(`no mark is named "${mark}"`);
  if (finish !== undefined && finish !== 'flat' && finish !== 'soft') throw new RangeError(`no finish is named "${finish}"`);
  if (contrast !== undefined && contrast !== 'more') throw new RangeError(`no contrast is named "${contrast}"`);
  const { canvas, markAt } = icon, more = contrast && canvas === 24 && options.theme !== 'dusk';
  const drawing = more && icon.strong || icon.drawing;
  const sign = mark && marks[mark];
  const over = sign ? placed(more && sign.strong || sign[canvas], canvas, sign.corner && markAt) : '';
  return applyPaint((bars ? drawing : drawing.replace(/<[a-z]+ data-slot="[^>]*\/>/g, '')) + over, { ...options, soft: finish === 'soft', contrast: Boolean(more) });
}

/** The attributes of the <svg> element and the markup inside it, for a component that makes the element itself. */
export function parts(icon: Drawing, { size = CANVAS[icon.canvas].size, title, ...options }: SvgOptions = {}): { attributes: Record<string, string | number>; content: string } {
  return {
    attributes: {
      viewBox: `0 0 ${icon.canvas} ${icon.canvas}`, width: size, height: size,
      fill: 'none', 'stroke-width': CANVAS[icon.canvas].line, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      ...(title === undefined ? { 'aria-hidden': 'true' } : { role: 'img' }),
    },
    content: (title === undefined ? '' : `<title>${escape(title)}</title>`) + painted(icon, options),
  };
}

/** One icon as a standalone SVG. */
export function svg(icon: Drawing, options?: SvgOptions): string {
  const { attributes, content } = parts(icon, options);
  return `<svg xmlns="http://www.w3.org/2000/svg" ${Object.entries(attributes).map(([name, value]) => `${name}="${value}"`).join(' ')}>${content}</svg>`;
}

/**
 * The shapes of one icon without the <svg> around them or the bars that stand for text,
 * for a figure that places the icon and writes real text at the icon's `slots`.
 * The parent needs round caps and joins, fill none, and stroke-width 1.75, or 1.25 for an icon of the small set.
 */
export function shapes(icon: Drawing, options: DrawOptions = {}): string {
  return painted(icon, options, false);
}
