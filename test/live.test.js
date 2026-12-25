import assert from 'node:assert/strict';
import test from 'node:test';
import { livePriorities } from '../frontend/live.mjs';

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
