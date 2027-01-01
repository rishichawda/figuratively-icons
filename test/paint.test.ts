import { test } from 'node:test';
import assert from 'node:assert/strict';
import { luminance } from '../src/color.ts';
import { HUES, PAINTS, SKINS, THEMES, applyPaint, ends, grey, paint, type Hue, type Skin, type Theme } from '../src/paint.ts';

test('light has the approved colours', () => {
  const light = { blue: '#7DB7FB', 'blue.d': '#2F6FD0', skin3: '#D3A077', paper: '#FFFFFF', white: '#E4E9F3', slate: '#4A5675' };
  for (const [name, hex] of Object.entries(light)) assert.equal(paint(name), hex, name);
  for (const [name, same] of [['black', 'ink'], ['brown', 'umber'], ['black-hair', 'ink'], ['brown-hair', 'umber'], ['shell', 'skin1'], ['tan', 'skin2'], ['fawn', 'skin3'], ['other-skin', 'skin5']]) assert.equal(paint(name!), paint(same!), name);
});

test('dusk keeps faces dark and lifts what meets the page', () => {
  for (const name of ['ink', 'ink.l', 'umber', 'umber.d', 'skin1', 'skin5.d', 'tan', 'brown-hair.d', 'black-hair.d']) assert.equal(paint(name, { theme: 'dusk' }), paint(name), name);
  const dusk = { black: '#4B5468', 'black.d': '#3B4355', brown: '#78574A', 'black-hair': '#4B3B38', 'black-hair.s': '#40322F', white: '#D9DFEB', 'white.l': '#F1F4FA', paper: '#E6EBF4', 'cocoa.d': '#8B664E' };
  for (const [name, hex] of Object.entries(dusk)) assert.equal(paint(name, { theme: 'dusk' }), hex, name);
});

test('one tone keeps the lightness of every paint', () => {
  for (const theme of ['light', 'dusk'] as const) for (const hue of HUES) {
    const darkest = Math.min(...PAINTS.map(name => luminance(paint(name, { theme, hue }))));
    for (const name of PAINTS) {
      const own = luminance(paint(name, { theme })), toned = luminance(paint(name, { theme, hue }));
      assert.ok(Math.abs(own - toned) < 0.01 || (own < toned && toned - darkest < 0.001), `${theme} ${hue} ${name}: ${own} and ${toned}`);
    }
  }
});

test('mono is the grey of light mode, whatever the hue or skin', () => {
  for (const name of PAINTS) for (const hue of [undefined, ...HUES]) assert.equal(paint(name, { theme: 'mono', hue, skin: 'dark' }), grey(paint(name)), name);
});

test('skin changes people and nothing else', () => {
  assert.equal(paint('skin2', { skin: 'dark' }), paint('skin5'));
  assert.equal(paint('skin2.s', { skin: 'dark' }), paint('skin5.s'));
  assert.equal(paint('other-skin', { skin: 'light' }), paint('skin1.s'));
  assert.equal(paint('brown-hair', { skin: 'dark' }), paint('black-hair'));
  assert.equal(paint('light-brown-hair', { skin: 'dark' }), paint('black-hair'));
  assert.equal(paint('blond-hair', { skin: 'medium-dark' }), paint('brown-hair'));
  assert.equal(paint('brown-hair', { skin: 'medium-dark' }), paint('brown-hair'));
  for (const name of ['shell', 'tan', 'fawn', 'cocoa', 'ink', 'umber', 'brown']) for (const skin of SKINS) assert.equal(paint(name, { skin }), paint(name), name);
  assert.equal(paint('skin2', { skin: 'dark', hue: 'blue' }), paint('skin2', { hue: 'blue' }));
});

test('soft goes from a little lighter to a little deeper', () => {
  for (const theme of THEMES) for (const hue of [undefined, 'green'] as const) for (const name of PAINTS) {
    const [from, to] = ends(name, { theme, hue }), own = luminance(paint(name, { theme, hue }));
    assert.ok(luminance(from) >= own && luminance(to) <= own, `${theme} ${hue} ${name}`);
  }
  assert.deepEqual(ends('blue'), ['#9CC8FC', '#6CA7F2']);
  for (const end of ends('blue.d', { theme: 'mono' })) assert.equal(end, grey(end));
});

test('a drawing gets the colours of its paint names, and nothing else in it changes', () => {
  assert.equal(applyPaint('<path fill="none" stroke="skin1.d" d="M0 0"/><g fill="black-hair"/>', { theme: 'dusk' }), '<path fill="none" stroke="#D49C78" d="M0 0"/><g fill="#4B3B38"/>');
});

test('an unknown paint, theme, hue or skin is an error that names it, inherited names included', () => {
  for (const name of ['blu', 'blue.x', 'constructor', 'blue.constructor', 'paper.l', 'hue', '']) assert.throws(() => paint(name), { name: 'RangeError', message: new RegExp(`"${name}"`) });
  assert.throws(() => paint('blue', { hue: 'teal' as Hue }), /RangeError: no hue is named "teal"/);
  assert.throws(() => paint('blue', { skin: 'toString' as Skin }), /RangeError: no skin is named "toString"/);
  assert.throws(() => paint('blue', { theme: 'dark' as Theme }), /RangeError: no theme is named "dark"/);
  assert.throws(() => applyPaint('<path fill="blu"/>'), /"blu"/);
});

test('in the soft finish every colour gets deeper to the lower right, also one whose tones are all the same', () => {
  for (const name of PAINTS) for (const theme of ['light', 'dusk'] as const) {
    const [from, to] = ends(name, { theme });
    assert.ok(luminance(to) < luminance(from), `${name} in ${theme}`);
    if (name.endsWith('-hair')) assert.ok(luminance(to) < luminance(paint(name, { theme })), `${name} in ${theme} goes under its own colour`);
  }
});

test('a gradient names the flat colour too, for a browser that cannot reach the gradient of a hidden drawing', () => {
  assert.match(applyPaint('<path fill="blue" d="M0 0"/>', { soft: true }), /<path fill="url\(#fi-9CC8FC-6CA7F2\) #7DB7FB" d="M0 0"\/>/);
});

test('an empty page colour counts as left out, and a value that is no text does not stop the drawing', () => {
  const ring = '<path fill="page"/>';
  for (const theme of THEMES) assert.equal(applyPaint(ring, { theme, page: '' }), applyPaint(ring, { theme }));
  assert.equal(applyPaint(ring, { page: 123456 as unknown as string }), '<path fill="123456"/>');
});

test('with contrast the soft finish starts at the colour itself, so no part gets paler than it is flat', () => {
  for (const name of PAINTS) for (const hue of [undefined, 'amber'] as const) {
    const [, from, to, flat] = /stop-color="(#\w+)".*stop-color="(#\w+)".*(#\w{6})"\/>$/.exec(applyPaint(`<path fill="${name}"/>`, { hue, soft: true, contrast: true }))!;
    assert.equal(from, flat, name);
    // the darkest tone has none below it, and stays flat
    assert.ok(luminance(to!) < luminance(from!) || /^(ink|black|black-hair)\.d$/.test(name), `${name} is still shaded`);
  }
});
