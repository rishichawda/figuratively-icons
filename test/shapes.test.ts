import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cut, fitted, strong } from '../scripts/shapes.ts';

const disc = (r: number, paint: string, more = ''): string => `<circle cx="12" cy="12" r="${r}" fill="${paint}"${more}/>`;
const count = (text: string, part: string): number => text.split(part).length - 1;

test('a gap is cut out of what was painted before it', () => {
  const out = cut(disc(10, 'blue') + disc(4, 'page'));
  assert.match(out, /^<path d="[^"]+" fill="blue" fill-rule="evenodd"\/>$/);
  assert.equal(count(out, 'M'), 2, 'the outer edge and the hole');
});

test('what a gap does not touch stays as written', () => {
  const far = '<rect x="0" y="0" width="1" height="1" fill="rose.d"/>', after = disc(2, 'ink');
  const out = cut(far + disc(6, 'blue') + disc(4, 'page') + after);
  assert.ok(out.startsWith(far) && out.endsWith(after));
  assert.equal(cut(disc(6, 'blue')), disc(6, 'blue'));
});

test('a gap is cut in the place that groups give it', () => {
  const inside = '<g transform="translate(12 12) scale(2)"><circle cx="0" cy="0" r="5" fill="blue"/></g>';
  const out = cut(inside + disc(4, 'page'));
  assert.match(out, /^<g transform="translate\(12 12\) scale\(2\)"><path /);
  // in the group's own units the hole has a radius of 2, so nothing of it lies further out than the disc
  const numbers = [...out.matchAll(/-?\d+(?:\.\d+)?/g)].slice(3).map(Number);
  assert.ok(numbers.every(n => Math.abs(n) <= 5.01), out);
  assert.ok(numbers.some(n => Math.abs(Math.abs(n) - 2) < 0.02), out);
});

test('a cut line becomes a shape that stays flat, and a cut body one that does not', () => {
  const line = '<path d="M2 12H22" fill="none" stroke="ink" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"', gap = disc(4, 'page');
  assert.match(cut(`${line}/>${gap}`), /^<path d="[^"]+" fill="ink"(?: fill-rule="evenodd")? data-line=""\/>$/);
  assert.doesNotMatch(cut(`${line} data-area=""/>${gap}`), /data-/);
});

test('a line with an own fill is cut in both', () => {
  const out = cut(`<circle cx="12" cy="12" r="8" fill="blue" stroke="ink" stroke-width="2"/><rect x="10" y="0" width="4" height="24" fill="page"/>`);
  assert.match(out, /fill="blue"[^>]*\/><path d="[^"]+" fill="ink"[^>]* data-line=""\/>$/);
});

test('the moving part stays marked, and a part that is cut away whole is gone', () => {
  assert.match(cut(disc(8, 'blue', ' class="act"') + disc(4, 'page')), /class="act"/);
  assert.equal(cut(disc(3, 'rose') + disc(8, 'blue') + disc(4, 'page')).includes('rose'), false);
});

test('a gap that cuts nothing, or a text place, is an error', () => {
  assert.throws(() => cut(disc(4, 'page') + disc(8, 'blue')), /cuts nothing/);
  assert.equal(cut(disc(4, 'page') + disc(8, 'blue'), true), disc(8, 'blue'), 'the ring of a mark may lie beside the drawing');
  assert.throws(() => cut('<rect x="0" y="0" width="2" height="2" fill="blue"/>' + disc(4, 'page')), /cuts nothing/);
  assert.throws(() => cut('<rect data-slot="0" x="6" y="10" width="12" height="4" fill="paper"/>' + disc(4, 'page')), /text place/);
});

/** What the contrast option adds: the shapes before the drawing itself. */
const added = (out: string, drawing: string): string => (assert.ok(out.endsWith(drawing), out), out.slice(0, -drawing.length));
/** How far the corners of a path are from the middle of the canvas, each distance once. */
const radii = (shape: string): number[] => [...new Set([.../ d="([^"]+)"/.exec(shape)![1]!.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)(?=[A-Z]|$)/g)].map(([, x, y]) => +Math.hypot(Number(x) - 12, Number(y) - 12).toFixed(1)))].sort((a, b) => a - b);

test('contrast puts a line behind a pale part, in the deep tone of its family', () => {
  // `data-line` keeps the line flat in the soft finish, which would make its light end too pale
  assert.equal(strong(disc(8, 'blue'), 24), '<circle cx="12" cy="12" r="8" fill="blue.d" stroke="blue.d" stroke-width="1.8" data-line=""/>' + disc(8, 'blue'));
  assert.match(strong(disc(8, 'blue'), 144), /stroke-width="6"/, 'the line of an illustration');
  for (const [paint, line] of [['paper', 'steel.d'], ['white', 'steel.d'], ['amber', 'amber.d'], ['lemon', 'fawn.d'], ['skin1', 'fawn.d'], ['skin5.d', 'cocoa.d'], ['other-skin', 'cocoa.d']]) assert.match(strong(disc(8, paint!), 24), new RegExp(`fill="${line}"`), paint);
});

test('contrast leaves alone what stands out by itself, and the inside of a drawing', () => {
  for (const paint of ['ink', 'blue.d', 'slate', 'green.d']) assert.equal(strong(disc(8, paint), 24), disc(8, paint));
  const inside = disc(4, 'amber') + '<path d="M9 12L11 14L15 10" stroke="white.l" stroke-width="1.6"/>';
  assert.equal(strong(disc(8, 'green.d') + inside, 24), disc(8, 'green.d') + inside);
  assert.equal(added(strong(disc(8, 'cocoa.l') + inside, 24), disc(8, 'cocoa.l') + inside).match(/<\w+/g)?.length, 1, 'the body alone gets a line');
});

test('a thin line that stands free takes the deep tone itself, and a thick one gets a line behind it', () => {
  const ray = (paint: string, width: number, more = ''): string => `<path d="M2 12H22" stroke="${paint}" stroke-width="${width}"${more}/>`;
  assert.equal(strong(ray('amber', 1.5), 24), ray('amber.d', 1.5));
  assert.equal(strong(ray('amber', 1.5, ' data-area=""'), 24), ray('amber.d', 1.5, ' data-area=""'));
  assert.equal(strong(ray('amber', 7), 144), ray('amber.d', 7));
  assert.match(strong(ray('amber', 3), 24), /^<path d="M2 12H22" fill="none" stroke="amber.d" stroke-width="4.8" data-line=""\/><path [^>]*stroke="amber"/);
});

test('the firework gets a finer line, because its rays would grow together', () => {
  assert.match(strong(disc(8, 'blue'), 24, 'firework'), /stroke-width="0.81"/);
});

test('the line of the contrast option keeps its width in a group that is scaled', () => {
  const half = '<g transform="scale(0.5)"><circle cx="24" cy="24" r="16" fill="blue"/></g>';
  assert.match(added(strong(half, 24), half), /^<circle cx="24" cy="24" r="16" transform="matrix\(0.5 0 0 0.5 0 0\)"[^>]* stroke-width="3.6"/);
});

test('the gap round a part stays clear of lines, and a hole gets one along its edge', () => {
  const ring = added(strong(disc(10, 'blue') + disc(5, 'page') + disc(4, 'amber'), 24), cut(disc(10, 'blue') + disc(5, 'page') + disc(4, 'amber')));
  assert.equal(ring.match(/<\w+/g)?.length, 1, 'the part in the gap has the gap, and needs no line');
  assert.deepEqual(radii(ring), [5, 10.9]);
  const hole = added(strong(disc(10, 'blue') + disc(4, 'page'), 24), cut(disc(10, 'blue') + disc(4, 'page')));
  assert.deepEqual(radii(hole), [3.1, 10.9], 'the line stands in the hole');
});

test('the line moves with the part that moves, which stays one element', () => {
  const line = (r: number): string => `<circle cx="12" cy="12" r="${r}" fill="blue.d" stroke="blue.d" stroke-width="1.8" data-line=""/>`;
  assert.equal(strong(disc(8, 'blue', ' class="act"'), 24), `<g class="act">${line(8)}${disc(8, 'blue')}</g>`);
  const group = `<g class="act" transform="translate(2 0)">${disc(6, 'blue')}</g>`;
  assert.equal(strong(group, 24), group.replace('<circle', `${line(6)}<circle`));
});

test('the line of the part that moves stays off what it lies on', () => {
  const body = '<rect x="2" y="4" width="10" height="16" fill="blue.d"/>', arm = '<rect x="8" y="8" width="12" height="8" fill="amber"/>';
  const out = strong(body + arm.replace('/>', ' class="act"/>'), 24);
  const [, line] = /^<rect [^>]*\/><g class="act">(<path [^>]*\/>)<rect [^>]*\/><\/g>$/.exec(out)!;
  const across = [...line!.matchAll(/[ML]\s?(-?[\d.]+)/g)].map(m => Number(m[1]));
  assert.ok(Math.min(...across) >= 11.7, line);
});

test('a moving part that shares its edge with a part on top leaves its line behind the drawing, in the order of the parts', () => {
  const ball = '<rect x="4" y="4" width="16" height="16" fill="blue" class="act"/>', end = '<rect x="4" y="4" width="6" height="16" fill="rose"/>';
  assert.match(added(strong(ball + end, 24), ball + end), /^<rect x="4" y="4" width="16"[^>]*fill="blue.d"[^>]*\/><rect x="4" y="4" width="6"[^>]*fill="rose.d"[^>]*\/>$/);
});

test('the line of the part that moves ends at the gap, also where the gap is narrower than the line', () => {
  // the two masks of `theatre-masks`: taking the gap and the blue mask out one after the other left a strip on the blue one
  const back = '<path d="M12 7.7c3.5.7 6.5.2 9.9-1 .9 6.5-.9 12.5-6.9 15-4-2.5-5-7-5-10z" fill="blue"/><path d="M16.5 11.7c.8-.6 1.7-.6 2.5 0M14.7 18.2c1-1.3 2.3-1.7 3.7-1" stroke="ink" stroke-width="1.5" data-area=""/>';
  const front = '<path d="M1.3 2.8c4.2 1 8.5 0 13-2 2.5 8 .3 15.5-5.8 21.2C3 17 .6 10.7 1.3 2.8z" fill="page"/><path d="M1.9 3.7c4 .9 8-.1 12-1.9 2.2 7.5.2 14.2-5.2 17.4C3.7 16.5 1.3 10.5 1.9 3.7z" fill="rose" class="act"/>';
  const line = /<g class="act">(<path [^>]*\/>)/.exec(strong(back + front, 24))![1]!;
  assert.throws(() => cut(`${line}<rect x="15.4" y="8.8" width="0.2" height="0.2" fill="page"/>`), /cuts nothing/, 'nothing of it lies on the blue mask');
});

test('a gap drawn after the moving part opens the parts below it for the line too', () => {
  const halves = '<rect x="2" y="4" width="10" height="16" fill="blue"/><rect x="12" y="4" width="10" height="16" fill="rose" class="act"/><path d="M12 4V20" stroke="page" stroke-width="0.9"/>';
  const line = /<g class="act">(<path [^>]*\/>)/.exec(strong(halves, 24))![1]!;
  assert.doesNotThrow(() => cut(`${line}<rect x="11.6" y="10" width="0.1" height="2" fill="page"/>`), 'it fills its side of the gap, up to the blue half');
});

test('the line of the part that moves does not show between two parts below it that touch', () => {
  const facets = '<rect x="2" y="2" width="9" height="12" fill="blue.d"/><rect x="11" y="2" width="9" height="12" fill="blue.d"/>';
  const line = /<g class="act">(<path [^>]*\/>)/.exec(strong(facets + '<rect x="6" y="10" width="10" height="10" fill="amber" class="act"/>', 24))![1]!;
  const down = [...line.matchAll(/[MLQ][^A-Z]*?(-?[\d.]+)(?=[A-Z])/g)].map(m => Number(m[1]));
  assert.ok(Math.min(...down) >= 13.7, line);
});

test('the line of the part that moves does not enter the gap between it and what it lies on', () => {
  const out = strong('<rect x="2" y="2" width="12" height="20" fill="amber"/>' + disc(6, 'page') + disc(5, 'blue', ' class="act"'), 24);
  const line = /<g class="act">(<path [^>]*\/>)/.exec(out)![1]!;
  // on the side of the amber part nothing is left of it
  const across = [...line.matchAll(/[ML]\s?(-?[\d.]+)/g)].map(m => Number(m[1]));
  assert.ok(Math.min(...across) >= 13.7, line);
});

test('a drawing whose contrast line passes the edge of the canvas is moved or made smaller, so that no line is cut', () => {
  const inside = '<rect x="4" y="4" width="16" height="16" fill="amber.l"/>';
  assert.equal(fitted(inside, 24), inside);
  // there is room on the other side
  assert.equal(fitted('<rect x="-1" y="4" width="10" height="16" fill="blue"/>', 24), '<g transform="translate(1 0)"><rect x="-1" y="4" width="10" height="16" fill="blue"/></g>');
  const wide = fitted('<rect x="-1.5" y="4" width="147.006" height="16" fill="blue"/>', 144);
  assert.equal(fitted(wide, 144), wide, 'once is enough, whatever the size rounds to');
  // a line counts with its width: this one reaches from -1 to 25
  assert.equal(fitted('<rect x="0" y="0" width="24" height="24" fill="blue" stroke="blue.d" stroke-width="2"/>', 24), '<g transform="translate(0.923 0.923) scale(0.923)"><rect x="0" y="0" width="24" height="24" fill="blue" stroke="blue.d" stroke-width="2"/></g>');
});
