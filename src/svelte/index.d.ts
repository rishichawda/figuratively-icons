import type { Component } from 'svelte';
import type { SVGAttributes } from 'svelte/elements';
import type { Drawing, SvgOptions } from '../draw.js';

export interface IconProps extends SvgOptions, Omit<SVGAttributes<SVGSVGElement>, keyof SvgOptions | 'children'> {
  /** The default export of `figuratively-icons/icons/<name>` or `figuratively-icons/illustrations/<name>`. */
  icon: Drawing;
}

/** One icon as an <svg> element. Other attributes, such as `class`, go to that element. */
export declare const Icon: Component<IconProps>;
