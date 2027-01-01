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

test('contrast puts a line round a pale part, in the deep tone of its family', () => {
  // `data-line` keeps the line flat in the soft finish, which would make its light end too pale
  assert.equal(strong(disc(8, 'blue')), '<circle data-line="" cx="12" cy="12" r="8" fill="blue.d" stroke="blue.d" stroke-width="1.8" stroke-linejoin="round"/>' + disc(8, 'blue'));
  for (const [paint, line] of [['paper', 'steel.d'], ['white', 'steel.d'], ['amber', 'amber.d'], ['lemon', 'fawn.d'], ['skin1', 'fawn.d'], ['skin5.d', 'cocoa.d'], ['other-skin', 'cocoa.d']]) assert.match(strong(disc(8, paint!)), new RegExp(`fill="${line}"`), paint);
});

test('contrast leaves alone what stands out by itself', () => {
  for (const paint of ['ink', 'blue.d', 'slate', 'green.d']) assert.equal(strong(disc(8, paint)), disc(8, paint));
  const tick = '<path d="M9 12L11 14L15 10" fill="none" stroke="white.l" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
  assert.equal(strong(disc(8, 'green.d') + tick), disc(8, 'green.d') + tick, 'a white tick on a deep mark');
  assert.match(strong(disc(8, 'cocoa') + tick), /stroke="steel.d" stroke-width="3.4"/, 'a white line on a middle tone');
});

test('the line of the contrast option keeps its width in a group that is scaled', () => {
  assert.match(strong('<g transform="scale(0.5)"><circle cx="24" cy="24" r="16" fill="blue"/></g>'), /stroke-width="3.6"/);
});

test('the line moves with the part that moves', () => {
  assert.match(strong(disc(8, 'blue', ' class="act"')), /^<g class="act"><circle [^>]*fill="blue.d"[^>]*\/><circle [^>]*fill="blue"\/><\/g>$/);
});

test('contrast drops the ring round a part, keeps a hole open and draws a marked gap as a line', () => {
  const ring = strong(disc(10, 'blue') + disc(5, 'page') + disc(4, 'green.d'));
  assert.ok(!ring.includes('page') && !cut(ring).includes('evenodd'));
  const bar = '<rect x="8" y="11" width="8" height="2" rx="1"';
  assert.ok(!strong(`${disc(11, 'blue')}${bar} fill="page" stroke="page" stroke-width="2.2"/>${bar} fill="amber"/>`).includes('page'), 'the ring of a thin bar is larger than the bar');
  const hole = strong(disc(10, 'blue') + disc(4, 'page'));
  assert.match(hole, /fill="blue.d" stroke="blue.d" stroke-width="1.8" stroke-linejoin="round"\/><circle cx="12" cy="12" r="4" fill="page"\/>$/);
  assert.match(strong(disc(10, 'rose') + '<rect x="11" y="0" width="2" height="24" fill="page" data-line=""/>'), /<rect x="11" y="0" width="2" height="24" fill="rose.d" data-line=""\/>$/);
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
