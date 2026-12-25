import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateWarnings, dealStatus, matchCustomers } from '../src/deals.js';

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
