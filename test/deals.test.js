import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateWarnings, dealStatus, matchCustomers, narrowTo, similarCustomers } from '../src/deals.js';

const now = new Date('2026-12-25T06:00:00Z');
const deal = { id: 'd', outcome: null, last_activity: '2026-12-24T06:00:00Z' };
const theirs = { id: 'p', promise_text: 'Pay', owed_by: 'customer', status: 'open', due_at: '2026-12-30T03:30:00Z' };
const status = (change, facts) => dealStatus({ ...deal, ...change }, { promises: [], steps: [], details: [], now, ...facts }).status;

test('works out each deal status from the facts', () => {
  assert.equal(status(), 'talking');
  assert.equal(status({}, { promises: [theirs] }), 'waiting');
  assert.equal(status({ outcome: 'accepted' }, { promises: [theirs] }), 'in_progress');
  assert.equal(status({}, { promises: [{ ...theirs, owed_by: 'owner' }] }), 'talking');
  assert.equal(status({}, { promises: [{ ...theirs, owed_by: 'owner', status: 'due' }] }), 'needs_you');
  assert.equal(status({ outcome: 'won' }), 'closed');
  assert.equal(status({ outcome: 'lost' }, { promises: [{ ...theirs, status: 'due' }] }), 'closed');
});

test('needs the owner when a follow-up is ready, and waits again once it is sent', () => {
  const promises = [{ ...theirs, status: 'due' }];
  const step = { promise_id: 'p', action: 'follow_up', message: 'Hi', sent_at: null };
  assert.equal(status({ outcome: 'accepted' }, { promises, steps: [step] }), 'needs_you');
  assert.equal(status({}, { promises, steps: [{ ...step, sent_at: now }] }), 'waiting');
  assert.equal(status({}, { promises, steps: [{ ...step, action: 'wait', message: null }] }), 'waiting');
});

test('an open question needs the owner until it is answered', () => {
  const question = { kind: 'question', deal_id: 'd', text: 'Installation?', resolved_at: null };
  assert.equal(status({}, { details: [question] }), 'needs_you');
  assert.equal(status({}, { details: [{ ...question, resolved_at: now }] }), 'talking');
  assert.equal(status({}, { details: [{ ...question, deal_id: 'other' }] }), 'talking');
});

test('a quiet deal needs the owner and is never closed by silence', () => {
  assert.equal(status({ last_activity: '2025-12-01T06:00:00Z' }), 'needs_you');
  assert.equal(status({ last_activity: '2026-12-19T06:00:00Z' }), 'talking');
  assert.equal(status({ last_activity: '2025-12-01T06:00:00Z' }, { promises: [theirs] }), 'waiting');
});

test('a promise with no date does not hide a quiet deal', () => {
  const old = { ...deal, last_activity: '2026-12-15T06:00:00Z' };
  const check = (promise, change) => dealStatus({ ...old, ...change }, { promises: [{ ...theirs, due_at: null, ...promise }], steps: [], details: [], now });
  assert.equal(check().status, 'needs_you');
  assert.match(check().why, /No news for 10 days.*“Pay” has no date/);
  assert.equal(check({ owed_by: 'owner' }).status, 'needs_you');
  assert.equal(check({}, { last_activity: '2026-12-24T06:00:00Z' }).status, 'waiting');
  assert.equal(dealStatus(old, { promises: [{ ...theirs, due_at: null }, { ...theirs, id: 'q' }], steps: [], details: [], now }).status, 'waiting');
});

test('matches a customer with or without the company, and reports two matches', () => {
  const priya = { id: 1, name: 'Priya', company: null };
  const sunrise = { id: 2, name: 'Priya', company: 'Sunrise' };
  const ids = (list, about) => matchCustomers(list, about).map(customer => customer.id);
  assert.deepEqual(ids([priya], { name: 'priya ', company: 'Sunrise' }), [1]);
  assert.deepEqual(ids([sunrise], { name: 'Priya', company: null }), [2]);
  assert.deepEqual(ids([sunrise], { name: null, company: 'SUNRISE' }), [2]);
  assert.deepEqual(ids([sunrise], { name: 'Priya', company: 'Moon' }), []);
  assert.deepEqual(ids([sunrise], { name: 'Rahul', company: 'Sunrise' }), []);
  assert.deepEqual(ids([sunrise, { ...sunrise, id: 3, company: 'Moon' }], { name: 'Priya', company: null }), [2, 3]);
  assert.deepEqual(ids([priya], { name: null, company: null }), []);
});

test('warns when a promise is due after, or just before, a date that matters', () => {
  const wedding = [{ kind: 'date', text: 'Wedding', date: '2027-01-20' }];
  const due = day => [{ ...theirs, due_at: `${day}T03:30:00Z` }];
  assert.match(dateWarnings(due('2027-01-22'), wedding, now)[0], /after “Wedding”/);
  assert.match(dateWarnings(due('2027-01-19'), wedding, now)[0], /only 1 day before/);
  assert.deepEqual(dateWarnings(due('2027-01-10'), wedding, now), []);
  assert.deepEqual(dateWarnings(due('2027-01-22'), [{ ...wedding[0], date: '2026-12-01' }], now), []);
});

test('a customer promise that waits for the owner does not make the deal wait for the customer', () => {
  const deal = { id: 'd', outcome: null, last_activity: new Date('2026-12-25T10:00:00+05:30') };
  const promises = [
    { id: 'quote', status: 'open', owed_by: 'owner', promise_text: 'Send the quote', due_at: new Date('2026-12-29T09:00:00+05:30') },
    { id: 'budget', status: 'open', owed_by: 'customer', promise_text: 'Confirm the budget', due_at: new Date('2026-12-30T09:00:00+05:30'), after_id: 'quote', after_status: 'open' },
  ];
  const result = dealStatus(deal, { promises, steps: [], details: [], now: new Date('2026-12-25T12:00:00+05:30') });
  assert.equal(result.status, 'talking');
  assert.match(result.why, /You promised the next step/);
});

test('asks about a customer who might already be saved, without joining different names', () => {
  const saved = [{ id: 1, name: 'Meera Nair', company: null }, { id: 2, name: 'Arun', company: 'Lotus Cafe' }, { id: 3, name: null, company: 'Hillview' }];
  const ids = typed => similarCustomers(saved, { name: '', company: '', ...typed }).map(customer => customer.id);
  assert.deepEqual(ids({ name: 'meera' }), [1]);
  assert.deepEqual(ids({ name: 'Meera Nair Rao' }), [1]);
  assert.deepEqual(ids({ name: 'Arun', company: 'Other Shop' }), [2]);
  assert.deepEqual(ids({ company: 'hillview' }), [3]);
  assert.deepEqual(ids({ name: 'Mee' }), []);
  assert.deepEqual(ids({ name: 'Rohan' }), []);
  assert.deepEqual(ids({}), []);
});

test('a question about one customer, deal or promise carries only that customer’s data', () => {
  const saved = { business: { name: 'Mira' }, customers: [{ id: 'c1', name: 'Meera', company: null }, { id: 'c2', name: 'Arun', company: 'Lotus' }],
    deals: [{ id: 'd1', customer_id: 'c1', title: 'Kitchen' }, { id: 'd2', customer_id: 'c2', title: null }],
    promises: [{ id: 'p1', deal_id: 'd1', customer_id: 'c1', promise_text: 'Pay' }, { id: 'p2', deal_id: 'd2', customer_id: 'c2', promise_text: 'Call' }], changes: [{ customer_id: 'c2' }] };
  const one = narrowTo(saved, { promiseId: 'p1' });
  assert.deepEqual(one.about, { customer: 'Meera', deal: 'Kitchen', promise: 'Pay' });
  assert.deepEqual([one.customers.length, one.deals.length, one.promises.map(item => item.id), one.changes.length], [1, 1, ['p1'], 0]);
  assert.deepEqual(narrowTo(saved, { dealId: 'd2' }).about, { customer: 'Arun, Lotus', deal: 'Untitled deal' });
  assert.deepEqual(narrowTo(saved, { customerId: 'c2' }).about, { customer: 'Arun, Lotus' });
  for (const gone of [{}, { promiseId: 'x', customerId: 'c1' }, { dealId: 'x' }, { customerId: 'x' }]) assert.equal(narrowTo(saved, gone), null);
});

test('a deal with only a title says what to add', () => {
  const why = (change, promises = []) => dealStatus({ ...deal, ...change }, { promises, steps: [], details: [], now }).why;
  assert.equal(why({ value_text: null }), 'Nothing is agreed yet. Add a price or a promise.');
  assert.equal(why({ value_text: '₹45,000' }), 'Nothing is agreed yet.');
});
