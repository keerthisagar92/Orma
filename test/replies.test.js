import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hideName } from '../src/planner.js';
import { checkReply } from '../src/replies.js';

const said = [{ ref: 'S1', id: 'a', question: 'Do you deliver outside Kochi?', answer: 'Yes, for a fee of ₹500.', isReply: true }];
const context = { question: 'Do you deliver to Thrissur?', said, business: { area: 'Kochi' }, name: 'Arun' };
const plan = more => ({ status: 'ready', sources: ['S1'], draft: 'Hi {name}, yes, for ₹500.', check: null, ...more });

test('a draft needs a source, and an amount from one customer is flagged', () => {
  assert.deepEqual(checkReply(plan(), context), { status: 'ready', text: 'Hi Arun, yes, for ₹500.', from: ['a'], one_off: true });
  assert.equal(checkReply(plan({ sources: [] }), context).status, 'none');
  assert.equal(checkReply(plan({ draft: 'Yes, for a fee.' }), context).one_off, false);
});

test('a number the owner never gave is never shown', () => {
  assert.equal(checkReply(plan({ draft: 'Yes, for ₹700.' }), context).status, 'none');
});

test('a missing fact becomes a question for the owner', () => {
  assert.deepEqual(checkReply(plan({ status: 'check', draft: null, check: 'Is there a fee for Thrissur?' }), context), { status: 'check', check: 'Is there a fee for Thrissur?', from: ['a'] });
});

test('customer names are taken out of examples, whole words only', () => {
  assert.equal(hideName('Hi Meera, tell Meera Nair the Meeras.', 'Meera Nair'), 'Hi {name}, tell {name} the Meeras.');
  assert.equal(hideName('ഹായ് മീര, ശരി', 'മീര'), 'ഹായ് {name}, ശരി');
});
