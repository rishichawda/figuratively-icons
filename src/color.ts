const channels = (hex: string): number[] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** The relative luminance of WCAG, from 0 for black to 1 for white. */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map(v => linear(v / 255)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** The colour that lies the share `by` of the way from `a` to `b`. */
export function mix(a: string, b: string, by: number): string {
  const to = channels(b);
  return `#${channels(a).map((v, i) => Math.round(v + (to[i]! - v) * by).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
