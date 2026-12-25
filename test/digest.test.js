import assert from 'node:assert/strict';
import { test } from 'node:test';
import { writeDigest } from '../src/digest.js';

const now = new Date('2026-12-28T09:15:00+05:30');
const options = { appUrl: 'https://orma.example', stopUrl: 'https://orma.example/email/stop?token=t', now };
const promise = (id, change) => ({ id, deal_id: 'd1', customer_id: 'c1', customer_name: 'Meera', promise_text: id, owed_by: 'owner', status: 'open', due_at: '2026-12-28T03:30:00Z', after_status: null, is_sample: false, ...change });
const saved = change => ({ business: null, promises: [], nextSteps: [], customers: [{ id: 'c1', name: 'Meera', company: null, is_sample: false }],
  deals: [{ id: 'd1', customer_id: 'c1', status: 'talking', why: '' }], ...change });

test('lists what is due today or late, by who promised it', () => {
  const { subject, text } = writeDigest(saved({ promises: [
    promise('Send the quote'), promise('Pay the advance', { owed_by: 'customer', due_at: '2026-12-26T03:30:00Z', status: 'due' }),
    promise('Later', { due_at: '2026-12-29T03:30:00Z' }), promise('No date', { due_at: null }), promise('Finished', { status: 'kept' }),
  ] }), options);
  assert.equal(subject, 'Orma: 2 due');
  assert.match(text, /You promised\n- Meera: Send the quote\n\nThey promised\n- Meera: Pay the advance \(was due 26 Dec\)/);
  assert.doesNotMatch(text, /Later|No date|Finished/);
  assert.match(text, /email\/stop\?token=t/);
});

test('leaves out what the owner cannot act on, and sends nothing when nothing is left', () => {
  const quiet = [promise('On hold', { after_status: 'open' }), promise('Made up', { is_sample: true }), promise('Asked already', { owed_by: 'customer', status: 'due' })];
  assert.equal(writeDigest(saved({ promises: quiet, nextSteps: [{ promise_id: 'Asked already', sent_at: now }] }), options), null);
  assert.equal(writeDigest(saved({ promises: [promise('Closed deal')], deals: [{ id: 'd1', customer_id: 'c1', status: 'closed' }] }), options), null);
});

test('adds quiet deals once, and keeps names out of the subject', () => {
  const { subject, text } = writeDigest(saved({ deals: [{ id: 'd1', customer_id: 'c1', status: 'needs_you', why: 'No news for 9 days.' }] }), options);
  assert.equal(subject, 'Orma: 1 deal needs you');
  assert.match(text, /Also needs you\n- Meera: No news for 9 days\./);
  const both = writeDigest(saved({ promises: [promise('Send the quote')], deals: [{ id: 'd1', customer_id: 'c1', status: 'needs_you', why: 'Your promise is due' }] }), options);
  assert.equal(both.subject, 'Orma: 1 due');
});

test('a long list is cut short', () => {
  const { text } = writeDigest(saved({ promises: Array.from({ length: 13 }, (_, index) => promise(`Job ${index}`)) }), options);
  assert.match(text, /and 3 more in Orma/);
});
