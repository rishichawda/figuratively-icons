import theme from './gen/theme.ts';
import { luminance, mix } from './color.ts';

export type Hue = typeof theme.tones[number];
export type Skin = keyof typeof theme.skins;
export type Theme = 'light' | 'dusk' | 'mono';

export const HUES: Hue[] = [...theme.tones];
export const SKINS = Object.keys(theme.skins) as Skin[];
export const THEMES: Theme[] = ['light', 'dusk', 'mono'];

/** The tones of one family: light, middle, shade, deep, and for a hue the muted one of fine lines. */
type Tones = Partial<Record<string, string>>;
type Families = Record<string, Tones>;

/** Every name a drawing may use for a colour: a family for its middle tone, or a family and a tone, such as `blue.d`. */
export const PAINTS: string[] = Object.entries(theme.light as Families).flatMap(([family, tones]) => Object.keys(tones).map(tone => (tone === 'm' ? family : `${family}.${tone}`)));

export interface PaintOptions {
  theme?: Theme;
  /** Turns the whole drawing to one colour. Each part takes the shade that is as light as the part itself. */
  hue?: Hue;
  /** Gives every person this skin tone. Without it, each has their own. It changes nothing together with `hue` or in mono. */
  skin?: Skin;
}

function check({ theme: in_, hue, skin }: PaintOptions): void {
  if (in_ !== undefined && !THEMES.includes(in_)) throw new RangeError(`no theme is named "${in_}"`);
  if (hue !== undefined && !HUES.includes(hue)) throw new RangeError(`no hue is named "${hue}"`);
  if (skin !== undefined && !SKINS.includes(skin)) throw new RangeError(`no skin is named "${skin}"`);
}

/** The grey with the same luminance as `hex`. */
export function grey(hex: string): string {
  const l = luminance(hex);
  const value = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
  return `#${Math.round(value * 255).toString(16).padStart(2, '0').repeat(3).toUpperCase()}`;
}

/** One tone from white to near black. */
const ramp = (hue: Hue): string[] => {
  const { l, m, d } = theme.light[hue];
  return ['#FFFFFF', l, m, d, mix(d, theme.toneEnd, theme.toneDepth)];
};

/** The colour of the ramp that is as light as `hex`. */
function toned(hex: string, hue: Hue): string {
  const steps = ramp(hue), want = luminance(hex);
  const next = steps.findIndex(step => luminance(step) <= want);
  if (next === -1) return steps.at(-1)!;
  if (next === 0) return steps[0]!;
  let near = 0, far = 1;
  for (let i = 0; i < 24; i++) {
    const half = (near + far) / 2;
    if (luminance(mix(steps[next - 1]!, steps[next]!, half)) > want) near = half; else far = half;
  }
  return mix(steps[next - 1]!, steps[next]!, far);
}

/** The family and tone that stand in the place of a person's own when every person has one skin tone. */
function person(family: string, tone: string, skin: Skin): [string, string] {
  if (family === 'other-skin') return [theme.skins[skin], 's'];
  if (/^skin\d$/.test(family)) return [theme.skins[skin], tone];
  const darker = (theme.hair as Record<string, Record<string, string>>)[skin] ?? {};
  return [Object.hasOwn(darker, family) ? darker[family]! : family, tone];
}

/** The family and the tone in a paint name. */
function split(name: string, { theme: in_, hue, skin }: PaintOptions): [string, string] {
  const [family = '', tone = 'm'] = name.split('.');
  const own = Object.hasOwn(theme.light, family) ? (theme.light as Families)[family]! : {};
  if (!Object.hasOwn(own, tone)) throw new RangeError(`no paint is named "${name}"`);
  return skin === undefined || hue !== undefined || in_ === 'mono' ? [family, tone] : person(family, tone, skin);
}

function colour(family: string, tone: string, { theme: in_ = 'light', hue }: PaintOptions): string {
  const own = (theme[in_ === 'dusk' ? 'dusk' : 'light'] as Families)[family]![tone]!;
  // one tone keeps the lightness of every part, so mono looks the same with and without it
  if (in_ === 'mono') return grey(own);
  return hue === undefined ? own : toned(own, hue);
}

/** The colour of a paint name, such as the `fill` of a text place. */
export function paint(name: string, options: PaintOptions = {}): string {
  check(options);
  return colour(...split(name, options), options);
}

/** The two colours of a paint in the soft finish: a little lighter at the upper left, a little deeper at the lower right. */
export function ends(name: string, options: PaintOptions = {}, contrast = false): [string, string] {
  check(options);
  const { theme: in_, hue } = options, { lift, duskLift, sink, low } = theme.soft;
  const [family, tone] = split(name, options);
  const own = colour(family, tone, options);
  const end = in_ === 'mono' ? grey(low) : hue === undefined ? low : ramp(hue).at(-1)!;
  const next = family === 'paper' ? colour('steel', 'l', options) : family === 'slate' || tone === 'd' || tone === 'e' ? end : colour(family, tone === 'l' ? 'm' : 'd', options);
  // some hair has one colour for all its tones, so there is no deeper one to go to
  const deeper = next === own ? end : next;
  return [contrast ? own : mix(own, '#FFFFFF', in_ === 'dusk' ? duskLift : lift), mix(own, deeper, sink)];
}

/**
 * Replaces the paint names in a drawing with their colours. `page` is the colour behind the drawing, for the ring round a mark.
 * With `soft`, every area takes a gradient between the two ends of its colour, and lines stay flat. With `contrast` too, no gradient starts paler than the colour.
 */
export function applyPaint(drawing: string, { page, soft, contrast, ...options }: PaintOptions & { page?: string; soft?: boolean; contrast?: boolean } = {}): string {
  check(options);
  const behind = page ? String(page).replace(/[&"<>]/g, sign => `&#${sign.charCodeAt(0)};`) : theme.page[options.theme === 'dusk' ? 'dusk' : 'light'];
  const gradients: Record<string, string> = {};
  const painted = drawing.replace(/<\w[^>]*>/g, shape => {
    const flat = !soft || / data-line=/.test(shape) || !/ (fill="(?!none)|data-area=)/.test(shape);
    return shape.replace(/ data-(line|area)=""/g, '').replace(/ (fill|stroke)="([^"]*)"/g, (whole, attribute: string, name: string) => {
      if (name === 'none') return whole;
      if (name === 'page') return ` ${attribute}="${behind}"`;
      if (flat) return ` ${attribute}="${colour(...split(name, options), options)}"`;
      const [from, to] = ends(name, options, contrast);
      // named after its colours, so that two drawings on one page never give one name two meanings
      const id = `fi-${from.slice(1)}-${to.slice(1)}`;
      gradients[id] = `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
      // Chrome does not find a gradient whose own drawing is hidden with `display: none`; the flat colour after it is used then
      return ` ${attribute}="url(#${id}) ${colour(...split(name, options), options)}"`;
    });
  });
  const made = Object.values(gradients).join('');
  return made && `<defs>${made}</defs>` + painted || painted;
}
