import { createElement, type ReactElement, type SVGProps } from 'react';
import { parts, type Drawing, type SvgOptions } from './draw.ts';

export interface IconProps extends SvgOptions, Omit<SVGProps<SVGSVGElement>, keyof SvgOptions | 'children' | 'dangerouslySetInnerHTML'> {
  /** The default export of `figuratively-icons/icons/<name>` or `figuratively-icons/illustrations/<name>`. */
  icon: Drawing;
}

/** One icon as an <svg> element. Other props, such as `className`, go to that element. */
export function Icon({ icon, size, title, theme, hue, skin, mark, finish, contrast, page, ...rest }: IconProps): ReactElement {
  const { attributes, content } = parts(icon, { size, title, theme, hue, skin, mark, finish, contrast, page });
  // React names SVG attributes in camel case, and ARIA attributes as HTML does
  const named = Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name.startsWith('aria-') ? name : name.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase()), value]));
  return createElement('svg', { ...named, ...rest, dangerouslySetInnerHTML: { __html: content } });
}
