import assert from 'node:assert/strict';
import test from 'node:test';
import { suggestQuestions } from '../frontend/ask.mjs';
import { chatSubject, isDoubtful, livePriorities, reviewScore, planUse } from '../frontend/live.mjs';

const at = day => `${day}T09:00:00+05:30`;
const promise = (id, owed_by, day, more = {}) => ({ id, owed_by, due_at: day && at(day), status: 'open', promise_text: id, customer_id: 'c1', customer_name: 'Meera', ...more });

test('home shows overdue first, then questions, then today, then waiting', () => {
  const rows = livePriorities({
    customers: [{ id: 'c1', name: 'Meera', company: null, details: [{ kind: 'question', text: 'Installation?' }, { kind: 'question', text: 'Old', resolved_at: at('2026-12-20') }] }],
    deals: [{ id: 'd1', customer_id: 'c1', title: 'Kitchen', status: 'needs_you', open_promises: 0, why: 'No news for 7 days.' }],
    promises: [
      promise('later', 'customer', '2026-12-30'), promise('chase', 'customer', '2026-12-25'), promise('mine', 'owner', '2026-12-25'),
      promise('late', 'owner', '2026-12-24'), promise('undated', 'owner', null), promise('sent', 'customer', '2026-12-20'), promise('done', 'owner', '2026-12-01', { status: 'kept' }),
    ],
    messages: [],
    nextSteps: [{ promise_id: 'sent', sent_at: at('2026-12-24'), check_at: at('2026-12-27'), reason: 'x' }],
  }, '2026-12-25');
  assert.deepEqual(rows.map(row => `${row.label}:${row.action}`), [
    'Overdue:late', 'Reply needed:Installation?', 'Follow up:chase', 'Today:mine', 'No date:undated', 'Quiet:Kitchen', 'Waiting:sent', 'Waiting:later',
  ]);
});

test('a promise that waits for another is on hold, and comes back for review when the plan no longer works', () => {
  const linked = (id, status, after) => promise(id, 'owner', '2026-12-29', { after_id: 'x', after_text: 'Measurements', after_owed_by: 'customer', after_status: status, after_due: at(after) });
  const rows = livePriorities({ customers: [], deals: [], nextSteps: [], promises: [
    linked('hold', 'open', '2026-12-28'), linked('late', 'open', '2026-12-30'), linked('dropped', 'closed', '2026-12-28'), linked('ready', 'kept', '2026-12-28'),
  ] }, '2026-12-25');
  assert.deepEqual(rows.map(row => `${row.label}:${row.action}`), ['Review:late', 'Review:dropped', 'Upcoming:ready', 'On hold:hold']);
});

test('the short review needs five reviews with four in five right, and opens doubtful items', () => {
  const yes = n => Array(n).fill(true);
  assert.equal(reviewScore([]).trusted, false);
  assert.equal(reviewScore(yes(4)).trusted, false);
  assert.equal(reviewScore([false, ...yes(4)]).trusted, true);
  assert.equal(reviewScore([false, false, ...yes(4)]).trusted, false);
  assert.deepEqual(reviewScore([...yes(10), ...Array(10).fill(false)]).before, { right: 0, total: 10 });
  const clear = { owed_by: 'customer', certainty: 'firm', date_text: 'Friday', due_date: '2027-01-01' };
  assert.equal(isDoubtful(clear, []), false);
  assert.equal(isDoubtful({ ...clear, due_date: null }, []), true);
  assert.equal(isDoubtful({ ...clear, owed_by: 'unclear' }, []), true);
});

test('Home shows a quiet deal even when it has a promise with no date', () => {
  const rows = livePriorities({
    customers: [{ id: 'c1', name: 'Ravi', details: [] }],
    deals: [{ id: 'd1', customer_id: 'c1', title: 'Signboard', status: 'needs_you', open_promises: 1, why: 'No news for 9 days, and “Send the logo” has no date.' }],
    promises: [{ id: 'p1', deal_id: 'd1', customer_id: 'c1', customer_name: 'Ravi', promise_text: 'Send the logo', owed_by: 'customer', status: 'open', due_at: null }],
    nextSteps: [],
  }, '2026-12-25');
  assert.ok(rows.some(row => row.label === 'Quiet'));
});

test('the free plan says nothing early, warns at four fifths, and never says stop', () => {
  const plan = used => planUse({ used: { updates: 0, voice_notes: 0, spoken: 0, ...used }, free: { updates: 20, voice_notes: 10, spoken: 5 }, resets: '2027-01-01' });
  assert.deepEqual(plan({ updates: 15 }).notes, []);
  assert.deepEqual(plan({ updates: 16 }).notes, ['You have 4 free updates left this month.']);
  assert.deepEqual(plan({ updates: 19, voice_notes: 9 }).notes, ['You have 1 free update and 1 free voice note left this month.']);
  const [note, ...others] = plan({ updates: 23 }).notes;
  assert.match(note, /^You’ve used your 20 free updates for this month\. You can keep going.*wait until 1 January\.$/);
  assert.equal(others.length, 0);
  assert.deepEqual(plan({ updates: 12 }).lines, ['12 of 20 updates', '0 of 10 voice notes', '0 of 5 replies read aloud']);
});

test('suggested questions fit what is open, and move on after each one is asked', () => {
  const row = (label, rank) => ({ label, rank });
  assert.deepEqual(suggestQuestions([], null), ['What should I do next and why?']);
  assert.deepEqual(suggestQuestions([row('Overdue', 0), row('Waiting', 4)], null), ['What should I do next and why?', 'Any overdue promises?', 'What am I waiting for?']);
  const meera = { kind: 'customer', name: 'Meera', changed: true };
  assert.deepEqual(suggestQuestions([row('Waiting', 4)], meera), ['What am I waiting for from Meera?', 'What is still open?', 'What changed recently?']);
  assert.deepEqual(suggestQuestions([row('Waiting', 4)], meera, ['What is still open?']), ['What am I waiting for from Meera?', 'What changed recently?']);
  assert.deepEqual(suggestQuestions([row('On hold', 5)], { kind: 'promise', name: 'Meera' })[0], 'What is this waiting for?');
  const asked = ['When is this due?', 'Does anything else depend on this?'];
  assert.deepEqual(suggestQuestions([], { kind: 'promise', name: 'Meera' }, asked), ['When is this due?']);
});

test('the chat is about the promise, the deal, the customer, or everything', () => {
  const saved = { customers: [{ id: 'c1', name: 'Meera Nair', company: null, details: [] }], deals: [{ id: 'd1', customer_id: 'c1', title: 'Kitchen', status: 'waiting', why: '' }],
    promises: [promise('p1', 'owner', '2026-12-25', { deal_id: 'd1' }), promise('p2', 'customer', '2026-12-30', { deal_id: 'd1' })], nextSteps: [], changes: [] };
  assert.equal(chatSubject(saved, {}), null);
  assert.equal(chatSubject(saved, { customerId: 'gone' }), null);
  assert.deepEqual([chatSubject(saved, { customerId: 'c1' }).label, chatSubject(saved, { dealId: 'd1' }).label, chatSubject(saved, { promiseId: 'p1' }).label], ['Meera Nair', 'Meera Nair · Kitchen', 'p1']);
  const about = chatSubject(saved, { promiseId: 'p1' });
  assert.deepEqual(livePriorities(saved, '2026-12-25').filter(row => row[about.field] === about.id).map(row => row.action), ['p1']);
});
