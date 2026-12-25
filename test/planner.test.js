import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideNextStep, parseDueDate } from '../src/planner.js';

const promise = { promise_text: 'Send the colour choices', owed_by: 'customer', deal_title: 'Kitchen',
  evidence: 'I will send the colour choices by 3 Jan', date_text: 'by 3 Jan', due_at: '2027-01-03T03:30:00Z', price_text: null };
const ai = plan => async () => ({ output: [{ content: [{ type: 'output_text', text: JSON.stringify(plan) }] }] });

test('keeps a valid follow-up', async () => {
  const step = await decideNextStep(promise, false, ai({ action: 'follow_up', message: 'Hi Meera, any news on the colours for 3 Jan?', reason: 'Due today.' }));
  assert.equal(step.action, 'follow_up');
  assert.match(step.message, /colours/);
});

test('uses the fixed next step when the AI fails, breaks a rule or invents a number', async () => {
  const bad = [
    async () => { throw new Error('OpenAI is down'); },
    ai({ action: 'suggest_close', message: null, reason: 'Done.' }),
    ai({ action: 'follow_up', message: null, reason: 'Due today.' }),
    ai({ action: 'follow_up', message: 'Reply now for 10% off', reason: 'Due today.' }),
  ];
  for (const openai of bad) {
    const step = await decideNextStep(promise, false, openai);
    assert.equal(step.action, 'ask_owner');
    assert.equal(step.message, null);
    assert.ok(step.actionText);
    assert.equal(step.failed, 'service');
  }
});

test('cannot wait twice, or wait on the owner’s own promise', async () => {
  const wait = ai({ action: 'wait', message: null, reason: 'Needs more time.' });
  assert.equal((await decideNextStep(promise, false, wait)).action, 'wait');
  assert.equal((await decideNextStep(promise, true, wait)).action, 'ask_owner');
  assert.equal((await decideNextStep({ ...promise, owed_by: 'owner' }, false, wait)).action, 'ask_owner');
});

test('stops drafting after three messages without a reply', async () => {
  const step = await decideNextStep({ ...promise, unanswered_followups: 3 }, true, () => assert.fail('AI was called'));
  assert.equal(step.action, 'ask_owner');
  assert.match(step.reason, /Three messages/);
});

test('asks the owner without calling the AI when it is unclear who owes the promise', async () => {
  const step = await decideNextStep({ ...promise, owed_by: 'unclear' }, false, () => assert.fail('AI was called'));
  assert.equal(step.action, 'ask_owner');
});

test('a stated time moves a customer’s check, but the owner is still reminded that morning', () => {
  const at = (...args) => parseDueDate('2027-01-01', ...args).toISOString();
  assert.equal(at(null, 'customer'), '2027-01-01T03:30:00.000Z');
  assert.equal(at('17:00', 'customer'), '2027-01-01T11:30:00.000Z');
  assert.equal(at('17:00', 'owner'), '2027-01-01T03:30:00.000Z');
  assert.equal(at('08:00', 'owner'), '2027-01-01T02:30:00.000Z');
  assert.throws(() => at('25:00', 'customer'), /valid time/);
});

test('adds the customer’s name after the AI writes, and never sends it', async () => {
  let sent = '';
  const step = await decideNextStep({ ...promise, customer_name: 'Priya, Sunrise Interiors' }, false, async (path, body) => {
    sent = body;
    return ai({ action: 'follow_up', message: 'Hi {name}, any news on the colours?', reason: 'Due today.' })();
  });
  assert.equal(step.message, 'Hi Priya, any news on the colours?');
  assert.doesNotMatch(sent, /Priya|Sunrise/);
});

test('a paused customer still gets the reminder, but no draft and no AI', async () => {
  const step = await decideNextStep({ ...promise, drafts_paused: true }, false, () => assert.fail('AI was called'));
  assert.deepEqual([step.action, step.message], ['ask_owner', null]);
  assert.match(step.reason, /paused/);
});

test('after two unanswered messages, the third is written to be easy to answer', async () => {
  let instructions, text;
  const step = await decideNextStep({ ...promise, unanswered_followups: 2 }, true, async (path, body) => {
    ({ instructions, text } = JSON.parse(body));
    return ai({ action: 'follow_up', message: 'Hi, shall we go ahead, wait a bit, or leave it for now?', reason: 'Two messages had no reply.' })();
  });
  assert.equal(step.action, 'follow_up');
  assert.match(instructions, /third and last message/);
  // An empty message is not possible here, or the lead would be left without a draft.
  assert.equal(text.format.schema.properties.message.type, 'string');
});
