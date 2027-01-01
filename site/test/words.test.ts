import { test } from 'node:test';
import assert from 'node:assert/strict';
import { icons, type IconName } from '../../src/index.ts';
import * as words from '../src/scripts/words.js';
import { data } from './built.ts';

const index = words.index(data.icons, data.small);
const read = (text: string): string[] => words.read(index, text).map(hit => `${hit.word} = ${hit.icons[0]}`);

test('a sentence gives the drawing of each word that has one, the longest phrase first', () => {
  assert.deepEqual(read('The store packs an order, a truck carries it, and the customer opens the door'), ['store = store', 'order = parcel', 'truck = truck', 'customer = person', 'opens the door = door-open']);
  assert.deepEqual(read('A sensor sees a low battery'), ['sensor = sensor', 'low battery = battery-low']);
  assert.deepEqual(read('pay by credit card'), ['credit card = card']);
});

test('a hit says where its words are in the text', () => {
  const text = '  Look: the "Trucks" <b>';
  const [hit] = words.read(index, text);
  assert.equal(text.slice(hit!.start, hit!.end), 'Trucks');
  assert.equal(hit!.word, 'Trucks');
});

test('every name, typed with spaces, finds its own icon first', () => {
  for (const name of Object.keys(icons) as IconName[]) {
    const hits = words.read(index, name.replace(/-/g, ' '));
    assert.deepEqual([hits.length, hits[0]?.icons[0]], [1, name], name);
  }
});

test('endings do not matter, and short words keep theirs', () => {
  assert.deepEqual(read('buses, boxes and trees'), ['buses = bus', ...read('box').map(hit => hit.replace('box', 'boxes')), 'trees = tree']);
  const car = words.read(index, 'car')[0]!.icons;
  for (const wrong of ['doctor', 'hospital', 'heart']) assert.ok(!car.includes(wrong), wrong);
});

test('a word does not find the icon of its opposite', () => {
  for (const [word, opposite] of [['show', 'calendar-cancelled'], ['charge', 'battery-empty'], ['reading', 'sensor-offline'], ['redundancy', 'single-point-of-failure'], ['connection', 'router-offline']]) {
    assert.ok(!words.read(index, word!).some(hit => hit.icons.includes(opposite!)), word);
  }
  assert.deepEqual(read('no charge, no-show'), ['no charge = battery-empty', 'no-show = calendar-cancelled']);
});

test('the verbs of everyday sentences have a drawing', () => {
  const verbs = { delivers: 'truck', stops: 'stop-sign', sends: 'mail', eats: 'cutlery', grows: 'sprout', decides: 'signpost', explains: 'teacher', examines: 'stethoscope', prescribes: 'medicine-bottle', celebrates: 'cake', encrypted: 'key-pair', restored: 'rollback', copied: 'printer' };
  assert.deepEqual(Object.keys(verbs).map(verb => read(verb)[0]), Object.entries(verbs).map(([verb, icon]) => `${verb} = ${icon}`));
});

test('the words for cloud things find the icon that stands for them', () => {
  const cloud = { 'nat gateway': 'gateway', 'block storage': 'hard-drive', 'audit log': 'event-log', 'call center': 'headset', 'contact center': 'headset', 'batch job': 'queue', 'bare metal': 'server', marketplace: 'store', runbook: 'book', 'private link': 'vpn' };
  assert.deepEqual(Object.keys(cloud).map(phrase => read(phrase)), Object.entries(cloud).map(([phrase, icon]) => [`${phrase} = ${icon}`]));
});

test('commas end a phrase, and letters with accents stay in their word', () => {
  assert.deepEqual(read('low, battery'), ['battery = battery']);
  assert.deepEqual(words.read(index, 'trucké'), []);
});

test('among icons with the same tag, the one that names it earlier comes first', () => {
  assert.deepEqual(words.read(index, 'delivery')[0]!.icons.slice(0, 2), ['truck', 'scooter']);
});

test('nothing is found in small words, marks or an empty text', () => {
  for (const text of ['', '   ', 'the and of', 'them while', '?!', '\n']) assert.deepEqual(words.read(index, text), []);
});

test('one unfinished word is guessed, a sentence is not', () => {
  assert.equal(words.guess(index, 'batt')[0]!.icons[0], 'battery');
  assert.equal(words.guess(index, ' Batt ')[0]!.word, 'Batt');
  for (const text of ['unicorn', 'x', '', 'batt the unic']) assert.deepEqual(words.guess(index, text), [], text);
});
