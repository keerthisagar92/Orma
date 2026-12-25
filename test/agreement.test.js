import assert from 'node:assert/strict';
import test from 'node:test';
import { checkLinks, checkScope } from '../src/agreement.js';

const inside = message => words => message.toLowerCase().includes(words.toLowerCase());
const item = (ref, text, more = {}) => ({ ref, text, customerId: 'c1', due_date: null, link: null, ...more });
const link = (to, relation, words) => ({ to, relation, words });

test('“before that” makes the other promise wait and gives a date the day before it', () => {
  const list = [item('N1', 'Confirm the budget', { due_date: '2026-12-30' }), item('N2', 'Send the quote', { link: link('N1', 'before', 'before that') })];
  checkLinks(list, [], inside('Send it before that?'), '2026-12-25');
  assert.equal(list[1].due_date, '2026-12-29');
  assert.deepEqual(list[1].link, { to: 'N1', relation: 'before', words: 'before that', text: 'Confirm the budget', dated: true });
});

test('a deadline from a link is never in the past, and never replaces a stated date', () => {
  const list = [item('N1', 'Pay', { due_date: '2026-12-25' }), item('N2', 'Send', { link: link('N1', 'before', 'before that') }),
    item('N3', 'Call', { due_date: '2026-12-24', link: link('N1', 'before', 'before that') })];
  checkLinks(list, [], inside('before that'), '2026-12-25');
  assert.equal(list[1].due_date, '2026-12-25');
  assert.equal(list[2].due_date, '2026-12-24');
});

test('“after that” links to a saved promise and sets no date', () => {
  const list = [item('N1', 'Visit the site', { link: link('P1', 'after', 'after that') })];
  checkLinks(list, [{ ref: 'P1', id: 'uuid-1', text: 'Pay the advance', due: '2026-12-26', customerId: 'c1' }], inside('after that'), '2026-12-25');
  assert.equal(list[0].link.to, 'uuid-1');
  assert.equal(list[0].due_date, null);
});

test('links with invented words, unknown promises, other customers or a circle are dropped', () => {
  const list = [item('N1', 'A', { link: link('N2', 'after', 'after that') }), item('N2', 'B', { link: link('N1', 'after', 'after that') }),
    item('N3', 'C', { link: link('N1', 'after', 'once done') }), item('N4', 'D', { link: link('N9', 'after', 'after that') }),
    item('N5', 'E', { customerId: 'c2', link: link('N1', 'after', 'after that') }), item('N6', 'F', { link: link('N6', 'after', 'after that') })];
  checkLinks(list, [], inside('after that'), '2026-12-25');
  assert.deepEqual(list.map(entry => entry.link?.to ?? null), ['N2', null, null, null, null, null]);
});

test('scope keeps only real, quoted changes and shows what was saved before', () => {
  const saved = [{ item: 'Wardrobe', state: 'on_hold' }, { item: 'Kitchen', state: 'included' }];
  const part = (name, state, evidence = 'include the wardrobes') => ({ item: name, state, evidence, customerId: 'c1' });
  const found = checkScope([part('wardrobes', 'included'), part('Kitchen', 'included'), part('Loft', 'dropped', 'skip the loft')], () => saved, inside('Let’s include the wardrobes too'));
  assert.deepEqual(found.map(entry => [entry.item, entry.before, entry.state]), [['Wardrobe', 'on_hold', 'included']]);
});
