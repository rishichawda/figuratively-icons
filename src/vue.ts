import { h, type FunctionalComponent } from 'vue';
import { parts, type Drawing, type SvgOptions } from './draw.ts';

export interface IconProps extends SvgOptions {
  /** The default export of `figuratively-icons/icons/<name>` or `figuratively-icons/illustrations/<name>`. */
  icon: Drawing;
}

/** One icon as an <svg> element. Other attributes, such as `class`, go to that element. */
export const Icon: FunctionalComponent<IconProps> = ({ icon, ...options }) => {
  const { attributes, content } = parts(icon, options);
  return h('svg', { ...attributes, innerHTML: content });
};
Icon.props = ['icon', 'size', 'title', 'theme', 'hue', 'skin', 'mark', 'finish', 'contrast', 'page'];
