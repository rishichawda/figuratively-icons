// What a drawing needs geometry for: cutting its gaps, and the lines of the contrast option. Both run when the modules are written, so no app carries this.
import pathkit, { type Path } from 'pathkit-wasm';
import { createRequire } from 'node:module';
import contrastRules from './contrast.json' with { type: 'json' };
import { contrast } from '../src/color.ts';
import { paint } from '../src/paint.ts';

const kit = await load();
/** The library would fetch its file where `fetch` exists, which fails for a path, and it leaves handlers on the process that hide where an error came from. */
async function load() {
  const { fetch } = globalThis, events = ['uncaughtException', 'unhandledRejection'] as const;
  const before = events.map(event => process.listeners(event as 'uncaughtException'));
  Reflect.set(globalThis, 'fetch', undefined);
  try {
    return await pathkit({ locateFile: file => createRequire(import.meta.url).resolve(`pathkit-wasm/bin/${file}`) });
  } finally {
    Reflect.set(globalThis, 'fetch', fetch);
    events.forEach((event, i) => {
      for (const listener of process.listeners(event as 'uncaughtException')) if (!before[i]!.includes(listener)) process.off(event, listener);
    });
  }
}

/** a, b, c, d, e, f of an SVG matrix. */
type Matrix = [number, number, number, number, number, number];
const PLAIN: Matrix = [1, 0, 0, 1, 0, 0];
const times = (m: Matrix, n: Matrix): Matrix => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const inverse = ([a, b, c, d, e, f]: Matrix): Matrix => {
  const size = a * d - b * c;
  return [d / size, -b / size, -c / size, a / size, (c * f - d * e) / size, (b * e - a * f) / size];
};

function matrix(transform = ''): Matrix {
  return [...transform.matchAll(/(\w+)\(([^)]*)\)/g)].reduce((m, [, kind, text]) => {
    const [a = 0, b, c] = text!.trim().split(/[\s,]+/).map(Number);
    switch (kind) {
      case 'translate': return times(m, [1, 0, 0, 1, a, b ?? 0]);
      case 'scale': return times(m, [a, 0, 0, b ?? a, 0, 0]);
      case 'matrix': return times(m, text!.trim().split(/[\s,]+/).map(Number) as Matrix);
      case 'rotate': {
        const turn = (a * Math.PI) / 180, [x, y] = [b ?? 0, c ?? 0];
        return times(times(times(m, [1, 0, 0, 1, x, y]), [Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), 0, 0]), [1, 0, 0, 1, -x, -y]);
      }
      default: throw new Error(`a drawing cannot use the transform "${kind}"`);
    }
  }, PLAIN);
}

type Attributes = Record<string, string>;
const INHERITED = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'];
const GEOMETRY = ['d', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'transform'];
const text = (tag: string, attributes: Attributes): string => `<${tag}${Object.entries(attributes).map(([name, value]) => ` ${name}="${value}"`).join('')}/>`;
const short = (n: number): string => String(+n.toFixed(2));

/** One shape of a drawing: where it stands in the text, and how it looks with what its groups give it. */
interface Shape {
  token: number;
  tag: string;
  own: Attributes;
  look: Attributes;
  at: Matrix;
  /** The element with class `act` that it is, or that holds it, and the place of what that element holds. */
  act?: { token: number; at: Matrix };
}

const FORMS = ['path', 'rect', 'circle', 'ellipse'];

function read(drawing: string): { tokens: string[]; shapes: Shape[] } {
  const tokens = drawing.match(/<[^>]*>|[^<]+/g) ?? [], shapes: Shape[] = [];
  const groups: Pick<Shape, 'at' | 'look' | 'act'>[] = [{ at: PLAIN, look: { fill: 'none', stroke: 'none' } }];
  tokens.forEach((token, i) => {
    if (token.startsWith('</')) return void groups.pop();
    const tag = /^<(\w+)/.exec(token)?.[1];
    if (tag !== 'g' && !FORMS.includes(tag ?? '')) return;
    const own = Object.fromEntries([...token.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name!, value!])), above = groups.at(-1)!;
    const at = times(above.at, matrix(own.transform)), look = { ...above.look, ...Object.fromEntries(INHERITED.filter(name => name in own).map(name => [name, own[name]!])) };
    if (tag === 'g') groups.push({ at, look, act: own.class === 'act' ? { token: i, at } : above.act });
    else shapes.push({ token: i, tag: tag!, own, look, at, act: own.class === 'act' ? { token: i, at: above.at } : above.act });
  });
  return { tokens, shapes };
}

const oval = (x: number, y: number, a: number, b: number): string => `M${x - a} ${y}A${a} ${b} 0 1 1 ${x + a} ${y}A${a} ${b} 0 1 1 ${x - a} ${y}Z`;
function outline({ tag, own }: Shape): string {
  if (tag === 'path') return own.d!;
  const [x, y, cx, cy, width, height] = ['x', 'y', 'cx', 'cy', 'width', 'height'].map(name => Number(own[name] ?? 0)) as [number, number, number, number, number, number];
  if (tag === 'circle') return oval(cx, cy, Number(own.r), Number(own.r));
  if (tag === 'ellipse') return oval(cx, cy, Number(own.rx), Number(own.ry));
  const a = Math.min(Number(own.rx ?? own.ry ?? 0), width / 2), b = Math.min(Number(own.ry ?? own.rx ?? 0), height / 2);
  if (!a || !b) return `M${x} ${y}h${width}v${height}h${-width}Z`;
  const turn = (dx: number, dy: number): string => `a${a} ${b} 0 0 1 ${dx} ${dy}`;
  return `M${x + a} ${y}h${width - 2 * a}${turn(a, b)}v${height - 2 * b}${turn(-a, b)}h${2 * a - width}${turn(-a, -b)}v${2 * b - height}${turn(a, -b)}Z`;
}

const { UNION, INTERSECT, DIFFERENCE } = kit.PathOp;
const empty = (path: Path): boolean => path.toSVGString() === '';
const sizeOf = (m: Matrix): number => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
const moved = (path: Path, m: Matrix): Path => path.copy().transform(m[0], m[2], m[4], m[1], m[3], m[5], 0, 0, 1);
const combined = (a: Path, b: Path, how: typeof UNION): Path => {
  const out = a.copy();
  out.op(b, how);
  return out;
};
const together = (paths: Path[]): Path => paths.reduce((sum, path) => combined(sum, path, UNION), kit.NewPath());
const filled = (shape: Shape): Path => kit.FromSVGString(outline(shape));
/** The area of a shape's line, `more` wider than drawn. */
function lined(shape: Shape, more = 0): Path {
  const { 'stroke-width': width, 'stroke-linecap': cap, 'stroke-linejoin': join } = shape.look;
  // the outer element of every drawing asks for round ends and joins
  return filled(shape).stroke({ width: Number(width ?? 0) + more, cap: cap === 'butt' ? kit.StrokeCap.BUTT : kit.StrokeCap.ROUND, join: join === 'miter' ? kit.StrokeJoin.MITER : kit.StrokeJoin.ROUND });
}
/** All that a shape paints, on the canvas. `grown` adds that much on every side. */
function area(shape: Shape, grown = 0): Path {
  const { fill, stroke } = shape.look, scale = sizeOf(shape.at);
  const drawn = stroke !== 'none' || grown > 0 ? lined({ ...shape, look: { ...shape.look, 'stroke-width': stroke === 'none' ? '0' : shape.look['stroke-width']! } }, (2 * grown) / scale) : undefined;
  const whole = fill === 'none' ? drawn! : drawn ? combined(filled(shape), drawn, UNION) : filled(shape);
  return moved(whole, shape.at);
}
const isPage = ({ look }: Shape): boolean => look.fill === 'page' || look.stroke === 'page';

/**
 * Cuts every shape painted in `page` out of what was painted before it, and leaves the shape itself out.
 * A shape that no gap touches stays as written. A gap that cuts nothing is a mistake in a drawing, but not in the ring round a
 * mark, which may lie beside the drawing: `clear` allows it.
 */
export function cut(drawing: string, clear = false): string {
  const { tokens, shapes } = read(drawing);
  carve(tokens, shapes, clear);
  return tokens.join('');
}

/** Does the cutting, in the tokens themselves. */
function carve(tokens: string[], shapes: Shape[], clear: boolean): void {
  if (!shapes.some(isPage)) return;
  const below: { shape: Shape; fill?: Path; stroke?: Path; touched: boolean }[] = [];
  for (const shape of shapes) {
    const { fill, stroke } = shape.look;
    if (!isPage(shape)) {
      const same = fill === stroke;
      below.push({
        shape, touched: false,
        ...(fill !== 'none' && { fill: same ? combined(filled(shape), lined(shape), UNION) : filled(shape) }),
        ...(stroke !== 'none' && !same && { stroke: lined(shape) }),
      });
      continue;
    }
    tokens[shape.token] = '';
    const knife = area(shape);
    let used = false;
    for (const part of below) {
      const own = moved(knife, inverse(part.shape.at));
      for (const layer of ['fill', 'stroke'] as const) {
        const path = part[layer];
        if (!path || empty(combined(path, own, INTERSECT))) continue;
        if ('data-slot' in part.shape.own) throw new Error('a gap cuts a text place');
        used = part.touched = true;
        part[layer] = combined(path, own, DIFFERENCE);
      }
    }
    if (!used && !clear) throw new Error(`a shape painted in "page" cuts nothing: ${text(shape.tag, shape.own)}`);
  }
  for (const { shape, fill, stroke, touched } of below) {
    if (!touched) continue;
    const { class: act, 'data-area': body, ...kept } = Object.fromEntries(Object.entries(shape.own).filter(([name]) => name !== 'transform' && !GEOMETRY.includes(name) && !INHERITED.includes(name)));
    // a path of its own must not take the line its group gives
    const plain = shape.own.stroke === undefined && shape.look.stroke !== 'none' ? { stroke: 'none' } : {};
    const layers = ([[fill, shape.look.fill, {}], [stroke, shape.look.stroke, body === undefined ? { 'data-line': '' } : {}]] as [Path | undefined, string, Attributes][])
      .filter(([path]) => path && !empty(path))
      .map(([path, name, line]) => text('path', {
        d: path!.toSVGString().replace(/-?\d*\.\d+/g, n => short(Number(n))), fill: name, ...plain,
        ...(path!.getFillTypeString() === 'evenodd' && { 'fill-rule': 'evenodd' }), ...line, ...(shape.own.transform && { transform: shape.own.transform }), ...kept,
      }));
    tokens[shape.token] = act === undefined || !layers.length ? layers.join('') : layers.length === 1 ? layers[0]!.replace('/>', ` class="${act}"/>`) : `<g class="${act}">${layers.join('')}</g>`;
  }
}

/**
 * A drawing that reaches over the edge of its canvas, moved inside, and made smaller where it is too large for that.
 * The lines of the contrast option need it: they lie half outside the parts they go round.
 */
export function fitted(drawing: string, canvas: number): string {
  const boxes = read(drawing).shapes.map(shape => area(shape).computeTightBounds());
  const left = Math.min(...boxes.map(box => box.fLeft)), top = Math.min(...boxes.map(box => box.fTop));
  const right = Math.max(...boxes.map(box => box.fRight)), bottom = Math.max(...boxes.map(box => box.fBottom));
  // less than this cannot be seen
  if (Math.min(left, top) > -0.05 && Math.max(right, bottom) < canvas + 0.05) return drawing;
  // rounded down, so that the rounding cannot push an edge out again
  const size = Math.min(1, Math.floor(1000 * Math.min(canvas / (right - left), canvas / (bottom - top))) / 1000);
  /** The smallest move that brings both ends inside. */
  const move = (from: number, to: number): number => Math.max(-from * size, Math.min(0, canvas - to * size));
  const round = (n: number): number => +n.toFixed(3);
  return `<g transform="translate(${round(move(left, right))} ${round(move(top, bottom))})${size < 1 ? ` scale(${round(size)})` : ''}">${drawing}</g>`;
}

const bounds = (path: Path): number => {
  const { fLeft, fTop, fRight, fBottom } = path.getBounds();
  return Math.max(0, fRight - fLeft) * Math.max(0, fBottom - fTop);
};
const family = (name: string): string => name.split('.')[0]!;
const against = (name: string, ground: string): boolean => contrast(paint(name), paint(ground)) >= contrastRules.need;
const skin = contrastRules.skin as Record<string, string>;
/** The colour of the line round a part: the deep tone of its family, or a darker one where that is too light on a white page. */
function lineOf(name: string): string {
  const own = family(name);
  if (contrastRules.white.includes(own)) return contrastRules.whiteLine;
  return skin[own] ?? [`${own}.d`, ...contrastRules.ladder].find(line => against(line, 'paper'))!;
}

/** Whether a part is hard to see on a white page. Skin always counts, because the option `skin` may give it a lighter tone. */
const pale = (name: string): boolean => family(name) in skin || !against(name, 'paper');
/** What meets the page is the line of a part, where it has one. */
const edgeOf = ({ look }: Shape): string => (look.stroke === 'none' ? look.fill! : look.stroke!);
const isThin = ({ look, at }: Shape, thin: number): boolean => look.fill === 'none' && Number(look['stroke-width']) * sizeOf(at) <= thin;

/** The drawing with each thin line that stands free in its deep tone: a line behind it would make it heavy. */
function deepened(drawing: string, thin: number): string {
  const { tokens, shapes } = read(drawing), all = shapes.map(shape => area(shape));
  shapes.forEach((shape, i) => {
    if (isPage(shape) || !isThin(shape, thin) || !pale(edgeOf(shape))) return;
    const free = combined(all[i]!, together(all.filter((_, j) => j < i && !isPage(shapes[j]!))), DIFFERENCE);
    if (bounds(free) > 0.3 * bounds(all[i]!)) tokens[shape.token] = text(shape.tag, { ...shape.own, stroke: lineOf(edgeOf(shape)) });
  });
  return tokens.join('');
}

/**
 * A drawing for `contrast: 'more'`: a line behind the outline where a pale part meets the page, and the inside as it is.
 * It needs the drawing before the cut, because the gap round a part stays clear of lines, and a hole that stays open gets one along its edge.
 */
export function strong(drawing: string, canvas: 24 | 144, name = ''): string {
  const { line, thin } = contrastRules.canvas[canvas], width = line * ((contrastRules.finer as Record<string, number>)[name] ?? 1);
  const { tokens, shapes } = read(deepened(drawing, thin)), all = shapes.map(shape => area(shape));
  const solid = together(all.filter((_, i) => !isPage(shapes[i]!)));
  const gaps = shapes.map((shape, i) => {
    if (!isPage(shape)) return undefined;
    const gap = all[i]!, round = shapes.some((other, j) => j > i && !isPage(other) && (outline(other) === outline(shape) || bounds(combined(gap, all[j]!, INTERSECT)) > bounds(gap) / 2));
    if (!round) return { before: combined(gap, gap.copy().stroke({ width: 2 * width, cap: kit.StrokeCap.ROUND, join: kit.StrokeJoin.ROUND }), DIFFERENCE) };
    return { before: gap, after: combined(gap, together(all.filter((_, j) => j < i && !isPage(shapes[j]!))), INTERSECT) };
  });
  /** What is left of a line after the knives, or nothing where none of them touches it. They cut as one, because the library errs where a knife runs along an edge that another one made. */
  const without = (line: Path, knives: (Path | undefined)[]): Path | undefined => {
    const met = knives.filter(knife => knife && !empty(combined(line, knife, INTERSECT))) as Path[];
    return met.length ? combined(line, together(met), DIFFERENCE) : undefined;
  };
  // what the drawing hides is left out, and so is a sliver that nobody can see
  const seen = (line: Path): boolean => bounds(combined(line, solid, DIFFERENCE)) >= 0.5 * (canvas / 144) ** 2;
  const lines = shapes.map((shape, i) => {
    if (isPage(shape) || isThin(shape, thin) || !pale(edgeOf(shape))) return undefined;
    const whole = area(shape, width), knives = gaps.map((gap, j) => (j > i ? gap?.before : gap?.after)), rest = without(whole, knives);
    return seen(rest ?? whole) ? { whole, knives, rest } : undefined;
  });
  /**
   * The line of a moving part stands in that part and not behind the drawing, so what the parts below show is taken out of it.
   * Their outer edge is taken a little smaller, so that no light shows between.
   */
  const below = (shape: Shape, i: number): Path => {
    let shown = kit.NewPath(), whole = kit.NewPath();
    shapes.forEach((other, j) => {
      if (isPage(other)) shown = combined(shown, all[j]!, DIFFERENCE);
      else if (j < i && other.act?.token !== shape.act!.token) [shown, whole] = [combined(shown, all[j]!, UNION), combined(whole, all[j]!, UNION)];
    });
    return combined(shown, whole.copy().stroke({ width: width / 4.5 }), DIFFERENCE);
  };
  /** Whether a part on top has its own line where this one is. Two lines that only cross share less than 4 squares of their width. */
  const shared = (line: Path, shape: Shape, i: number): boolean => lines.some((other, j) => other && j > i && shapes[j]!.act?.token !== shape.act!.token
    && bounds(combined(combined(line, other.rest ?? other.whole, INTERSECT), solid, DIFFERENCE)) > 4 * width ** 2);
  const cuts = new Map<string, Path>(), uncut: string[] = [], moving = new Map<number, string[]>();
  const written = (path: Path, colour: string): string => text('path', {
    d: path.toSVGString().replace(/-?\d*\.\d+/g, n => String(+Number(n).toFixed(canvas === 24 ? 2 : 1))), fill: colour, ...(path.getFillTypeString() === 'evenodd' && { 'fill-rule': 'evenodd' }), 'data-line': '',
  });
  shapes.forEach((shape, i) => {
    if (!lines[i]) return;
    const { look } = shape, colour = lineOf(edgeOf(shape)), { whole, knives } = lines[i], own = shape.act && without(whole, [...knives, below(shape, i)]);
    const act = shape.act && !shared(own ?? whole, shape, i) ? shape.act : undefined, rest = act ? own : lines[i].rest;
    if (rest && !seen(rest)) return;
    if (rest && !act) return void cuts.set(colour, cuts.has(colour) ? combined(cuts.get(colour)!, rest, UNION) : rest);
    const home = act ? inverse(act.at) : PLAIN, at = times(home, shape.at);
    // a part that nothing cuts is written again with a wider line, which is shorter than its area
    const out = rest ? written(moved(rest, home), colour) : text(shape.tag, {
      ...Object.fromEntries(Object.entries(shape.own).filter(([key]) => GEOMETRY.includes(key) && key !== 'transform')),
      ...(at.some((n, k) => Math.abs(n - PLAIN[k]!) > 1e-6) && { transform: `matrix(${at.map(n => +n.toFixed(3)).join(' ')})` }),
      fill: look.fill === 'none' ? 'none' : colour, stroke: colour, 'stroke-width': short((look.stroke === 'none' ? 0 : Number(look['stroke-width'])) + (2 * width) / sizeOf(shape.at)), 'data-line': '',
    });
    if (act) moving.set(act.token, [...(moving.get(act.token) ?? []), out]); else uncut.push(out);
  });
  carve(tokens, shapes, true);
  // the line of the moving part is in the one element that moves, behind everything else in it
  for (const [token, own] of moving) {
    const part = tokens[token]!;
    if (part) tokens[token] = part.startsWith('<g') && shapes.every(shape => shape.token !== token) ? part + own.join('') : `<g class="act">${own.join('')}${part.replace(' class="act"', '')}</g>`;
  }
  return [...cuts].map(([colour, path]) => written(path, colour)).join('') + uncut.join('') + tokens.join('');
}
