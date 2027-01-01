// The whole library, looked up by name. An app that draws a few icons takes `figuratively-icons/draw`
// with `figuratively-icons/icons/<name>` or `figuratively-icons/illustrations/<name>` instead, and ships only those.
import * as draw from './draw.ts';
import { icons, illustrations, renamed, type IconName, type OldName } from './gen/icons.ts';

export { HUES, MARKS, SKINS, THEMES, paint, type Corner, type Drawing, type DrawOptions, type Hue, type Mark, type PaintOptions, type Skin, type Slot, type SvgOptions, type Theme } from './draw.ts';
export { icons, illustrations, type IconName, type OldName } from './gen/icons.ts';

const sets = { icons, illustrations };
/** Two drawings of every name: `icons` for 16 to 47 px, `illustrations` for 48 px and larger. */
export type IconSet = keyof typeof sets;
export const SETS = Object.keys(sets) as IconSet[];

/** Which of the two drawings to take. Left out, it is the illustration. */
export interface SetOption {
  set?: IconSet;
}

export interface Icon extends draw.Drawing {
  area: string;
  standsFor: string;
  /** What the drawing cannot lose and still be this icon. */
  mustShow: string;
  /** The part an animation may move: the element with class `act`. */
  moves: string;
  /** Icons that look or sound close, and what sets this one apart. */
  not: Record<string, string>;
  tags: string[];
  /** The icon this one is a variant of: the same thing in another state, from another side, or with something added. */
  variantOf?: string;
  differsBy?: 'state' | 'view' | 'addition';
  /** The mark this variant is made with, when it has no drawing of its own. */
  mark?: draw.Mark;
  /** Names this icon had in earlier versions. They still work. */
  formerly?: string[];
}

function known(name: string, set: IconSet = 'illustrations'): Icon {
  if (!Object.hasOwn(sets, set)) throw new RangeError(`no set is named "${set}"`);
  const current = Object.hasOwn(renamed, name) ? renamed[name]! : name;
  if (!Object.hasOwn(icons, current)) throw new RangeError(`no icon is named "${name}"`);
  return sets[set][current as IconName];
}

/** One icon as a standalone SVG. */
export const svg = (name: IconName | OldName, { set, ...options }: draw.SvgOptions & SetOption = {}): string => draw.svg(known(name, set), options);

/** The shapes of one icon, without the <svg> around them or the bars that stand for text. */
export const shapes = (name: IconName | OldName, { set, ...options }: draw.DrawOptions & SetOption = {}): string => draw.shapes(known(name, set), options);
