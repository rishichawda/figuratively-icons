// Finds where a drawing's text bars sit on the canvas, through any groups that move or scale them.
import type { Slot } from '../src/index.ts';

type Place = [scale: number, x: number, y: number];

/** The box of a bar: a rectangle, or a line with round ends that goes to the right. A bent line gives its left end only. */
function box(tag: string): { x: number; y: number; width: number } {
  const at = (name: string): number => Number(new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1]);
  const [, x, y, to, end] = / d="M([\d.]+)[ ,]([\d.]+)(?:([Hh])([\d.]+)")?/.exec(tag) ?? [];
  if (x === undefined) return { x: at('x'), y: at('y'), width: at('width') };
  const line = at('stroke-width');
  return { x: Number(x) - line / 2, y: Number(y) - line / 2, width: Number(end) - (to === 'H' ? Number(x) : 0) + line };
}

/** The canvas position of each text: the left end or centre of its first bar, and a baseline 7 units under the top of that bar. */
export function barPlaces(drawing: string, slots: Pick<Slot, 'anchor'>[]): { x: number; y: number }[] {
  const places: { x: number; y: number }[] = [];
  const groups: Place[] = [[1, 0, 0]], seen = new Set<string>();
  for (const [tag] of drawing.matchAll(/<\/?[a-z]+[^>]*>/g)) {
    const [scale, left, top] = groups.at(-1)!;
    if (tag === '</g>') groups.pop();
    else if (tag.startsWith('<g')) {
      const moves = /transform="([^"]*)"/.exec(tag)?.[1] ?? '';
      if (moves.includes('rotate')) { groups.push([NaN, NaN, NaN]); continue; }
      const [dx = 0, dy = 0] = (/translate\(([^)]*)\)/.exec(moves)?.[1] ?? '0 0').split(/[ ,]+/).map(Number);
      const by = Number(/scale\(([^)]*)\)/.exec(moves)?.[1] ?? 1);
      groups.push([scale * by, left + scale * dx, top + scale * dy]);
    } else {
      const number = /data-slot="(\d+)"/.exec(tag)?.[1];
      if (number === undefined || seen.has(number)) continue;
      seen.add(number);
      const { x, y, width } = box(tag);
      places.push({ x: left + scale * (x + (slots[places.length]?.anchor === 'middle' ? width / 2 : 0)), y: top + scale * (y + 7) });
    }
  }
  return places;
}
