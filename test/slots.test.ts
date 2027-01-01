import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barPlaces } from '../scripts/slots.ts';
import { shapes, type Drawing } from '../src/draw.ts';

test('a bar gives the left end or the centre of its text, and a baseline 7 units under its top', () => {
  const bar = '<rect data-slot="1" x="10" y="20" width="30" height="5" rx="2.5" fill="slate"/>';
  assert.deepEqual(barPlaces(bar, [{ anchor: 'start' }]), [{ x: 10, y: 27 }]);
  assert.deepEqual(barPlaces(bar, [{ anchor: 'middle' }]), [{ x: 25, y: 27 }]);
  assert.deepEqual(barPlaces(`<g transform="translate(4 -2)">${bar}</g>`, [{ anchor: 'start' }]), [{ x: 14, y: 25 }]);
});

test('a line can be a bar too: its round end and its upper edge count', () => {
  assert.deepEqual(barPlaces('<path data-slot="1" d="M12 22H40" stroke="slate" stroke-width="4"/>', [{ anchor: 'start' }]), [{ x: 10, y: 27 }]);
  assert.deepEqual(barPlaces('<path data-slot="1" d="M12 22H40" stroke="slate" stroke-width="4"/>', [{ anchor: 'middle' }]), [{ x: 26, y: 27 }]);
  assert.deepEqual(barPlaces('<path data-slot="1" d="M12 22h28" stroke="slate" stroke-width="4"/>', [{ anchor: 'middle' }]), [{ x: 26, y: 27 }]);
});

test('bars with one number stand for one text: the first gives the place, and all make room for the words', () => {
  const drawing = '<path data-slot="1" d="M12 22H40" stroke="slate" stroke-width="4"/><rect data-slot="1" x="10" y="30" width="9" height="4" fill="blue"/><circle cx="9" cy="9" r="3" fill="blue"/>';
  assert.deepEqual(barPlaces(drawing, [{ anchor: 'start' }]), [{ x: 10, y: 27 }]);
  const icon: Drawing = { canvas: 144, drawing };
  assert.match(shapes(icon), /^<circle [^>]*\/>$/);
});
