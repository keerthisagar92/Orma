import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { askWhoList, askToSave, canSaveInChat, extractIncomingMessages, formatAddReply, formatWhatsAppReply, namesNobody, readLinkCode, readSaveTap, readWhoPick, updateToSave, verifyWebhookQuery, verifyWebhookSignature } from '../src/whatsapp.js';
import { readAddRequest, readForwardedAdd } from '../frontend/promise-draft.js';

test('verifies Meta webhook GET handshake and rejects wrong token', () => {
  assert.equal(verifyWebhookQuery('hub.mode=subscribe&hub.verify_token=secret123&hub.challenge=98765', 'secret123'), '98765');
  assert.equal(verifyWebhookQuery('hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=98765', 'secret123'), null);
  assert.equal(verifyWebhookQuery('hub.mode=other&hub.verify_token=secret123&hub.challenge=98765', 'secret123'), null);
});

test('verifies Meta webhook HMAC signature when app secret is set', () => {
  const body = Buffer.from('{"entry":[]}');
  const sig = 'sha256=' + createHmac('sha256', 'mysecret').update(body).digest('hex');
  assert.equal(verifyWebhookSignature(body, sig, 'mysecret'), true);
  assert.equal(verifyWebhookSignature(body, 'sha256=bad', 'mysecret'), false);
  assert.equal(verifyWebhookSignature(body, undefined, 'mysecret'), false);
  assert.equal(verifyWebhookSignature(body, undefined, ''), true);
});

test('extracts text and audio messages and ignores status receipts', () => {
  const msgs = extractIncomingMessages({
    entry: [{
      changes: [{
        value: {
          statuses: [{ id: 'st1', status: 'delivered' }],
          messages: [
            { id: 'm1', from: '919876543210', type: 'text', text: { body: ' I will send the quote Friday ' } },
            { id: 'm2', from: '919876543210', type: 'audio', audio: { id: 'media-1', mime_type: 'audio/ogg; codecs=opus' } },
            { id: 'm3', from: '919876543210', type: 'reaction', reaction: { emoji: '👍' } },
            { id: 'm4', from: '919876543210', type: 'interactive', interactive: { type: 'list_reply', list_reply: { id: 'row', title: 'Rohan' } } },
            { id: 'm5', from: '919876543210', type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: 'button', title: 'Save' } } },
          ],
        },
      }],
    }],
  });
  assert.deepEqual(msgs, [
    { id: 'm1', from: '919876543210', kind: 'text', text: 'I will send the quote Friday' },
    { id: 'm2', from: '919876543210', kind: 'audio', mediaId: 'media-1', mimeType: 'audio/ogg' },
    { id: 'm4', from: '919876543210', kind: 'pick', row: 'row' },
    { id: 'm5', from: '919876543210', kind: 'pick', row: 'button' },
  ]);
});

const promise = more => ({ text: 'Send the quote', owed_by: 'owner', person: 'Meera', company: null, due_date: '2026-12-28', date_text: 'by Monday', price_text: null, certainty: 'firm', ...more });
const appUrl = 'https://orma.example/';

test('a request, an unclear date and a question are all shown in the reply', () => {
  const reply = formatWhatsAppReply({
    promises: [promise({ request: true }), promise({ owed_by: 'customer', text: 'Let you know.', due_date: null, date_text: 'next week', certainty: 'tentative' })],
    details: [{ kind: 'question', text: 'Is delivery free?', person: null, company: null }, { kind: 'preference', text: 'Likes matte' }],
  }, { appUrl });
  assert.match(reply, /Found 2 promises and 1 question for Meera:/);
  assert.match(reply, /You: Send the quote \(Mon,? 28 Dec, they asked for this\)/);
  assert.match(reply, /Meera: Let you know \(next week, not certain\)/);
  assert.match(reply, /They asked: Is delivery free\?/);
  assert.match(reply, /Nothing is saved yet[^]*https:\/\/orma\.example\/#home$/);
  assert.match(formatWhatsAppReply({ promises: [], details: [], updates: [{ text: 'Send the design', result: 'kept' }, { text: 'Pay', result: 'moved', dueDate: '2026-12-29' }] }, { appUrl }), /Found 2 updates:\n• Update: Send the design \(done\)\n• Update: Pay \(moved to Tue,? 29 Dec\)/);
  assert.match(formatWhatsAppReply(null, { appUrl }), /^Got it\.\nNothing is saved yet/);
  assert.match(formatWhatsAppReply({ promises: [], details: [] }, { appUrl }), /did not spot/);
});

test('a message that adds a customer or deal is answered as one', () => {
  assert.match(formatAddReply(readAddRequest('Add a new customer Rohan from Lotus Cafe'), { appUrl }), /^New customer: Rohan, Lotus Cafe\n[^]*Nothing is saved yet[^]*#home$/);
  assert.match(formatAddReply(readAddRequest('New deal with Meera for a kitchen'), { appUrl }), /^New deal with Meera \(Kitchen\)\n[^]*#home$/);
  assert.equal(readForwardedAdd('Please create new customer Rohan, he wants a kitchen', []).name, 'Rohan');
  assert.equal(readForwardedAdd('Please create new customer Rohan, he will pay on Friday', [{}]), null);
});

test('only a whole message with a six-digit code connects a number', () => {
  assert.equal(readLinkCode(' link 482913 '), '482913');
  for (const text of ['LINK 48291', 'Please LINK 482913', '482913', 'LINK 4829134']) assert.equal(readLinkCode(text), null, text);
});

test('Orma asks who a message is from only when it names nobody', () => {
  const nameless = { person: null, company: null };
  assert.equal(namesNobody(null), true);
  assert.equal(namesNobody({ promises: [promise(nameless)], details: [] }), true);
  assert.equal(namesNobody({ promises: [promise(nameless), promise()], details: [] }), false);
  assert.equal(namesNobody({ promises: [], details: [], updates: [{ text: 'Pay', result: 'kept' }] }), false);
});

test('the list has customers with open promises first, fits Meta’s limits, and a tap leads back to its message', () => {
  const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const customers = Array.from({ length: 12 }, (_, n) => ({ id: id(n), name: n === 1 ? null : `Customer ${n}`, company: n === 1 ? 'A very long company name, Bengaluru' : n === 11 ? 'Lotus Cafe' : null }));
  const { interactive } = askWhoList('Found 1 promise', id(99), { customers, open: [{ customer_id: id(11) }, { customer_id: id(11) }] });
  const { rows } = interactive.action.sections[0];
  assert.equal(rows.length, 10);
  assert.deepEqual([rows[0].title, rows[1].title, rows[9].title], ['Customer 11', 'Customer 0', 'Someone else']);
  assert.ok(rows.every(row => row.title.length <= 24 && (row.description ?? '').length <= 72) && interactive.action.button.length <= 20);
  assert.deepEqual([rows[0].description, rows[1].description, rows[2].description], ['Lotus Cafe', undefined, 'A very long company name, Bengaluru']);
  assert.equal(interactive.body.text, 'Found 1 promise\n\nWho is this from?');
  assert.deepEqual(readWhoPick(rows[0].id), { inboxId: id(99), customerId: id(11) });
  assert.deepEqual(readWhoPick(rows[9].id), { inboxId: id(99), customerId: null });
  assert.equal(readWhoPick('from:x:y'), null);
  assert.equal(askWhoList('Found', id(99), { customers: [], open: [] }), null);
});

const [rohan, meera, waitingId] = [1, 2, 3].map(n => `00000000-0000-4000-8000-00000000000${n}`);
const request = promise({ person: null, request: true, evidence: 'Can you send the quote by Monday?' });
const pays = promise({ person: null, owed_by: 'customer', text: 'Pay the advance', price_text: '₹5,000', due_date: '2027-01-01', due_time: '17:00', evidence: 'I will pay' });
const read = more => ({ language: 'English', promises: [request, pays], details: [], deal_news: [], scope: [], updates: [], questions: [], notes: [], ...more });

test('only a clear update for one saved customer can be saved in the chat', () => {
  const can = (more, who = rohan) => canSaveInChat(read(more), who, '2026-12-26');
  assert.equal(can(), true);
  assert.equal(can({ promises: [promise({ customerId: rohan })] }), true);
  assert.equal(canSaveInChat(null, rohan, '2026-12-26'), false);
  assert.equal(can({}, null), false);
  assert.equal(canSaveInChat(read(), rohan, '2026-12-29'), false, 'a date has passed since');
  for (const more of [
    { promises: [] }, { promises: [promise({ customerId: meera })] }, { promises: [promise({ person: 'New person', customerId: null })] },
    { promises: [{ ...pays, certainty: 'tentative' }] }, { promises: [{ ...pays, owed_by: 'unclear' }] }, { promises: [{ ...pays, due_date: null, date_text: 'next week' }] },
    { promises: [{ ...pays, link: { relation: 'after' } }] }, { promises: [{ ...pays, like_left_out: ['Pay'] }] }, { promises: [{ ...pays, deal: 'Kitchen' }, { ...request, deal: 'Bedroom' }] },
    { details: [{ kind: 'date', text: 'Moving in', date: null }] },
    ...['updates', 'deal_news', 'scope', 'questions', 'notes'].map(name => ({ [name]: ['x'] })),
  ]) assert.equal(can(more), false, JSON.stringify(more));
});

test('the buttons show everything they save, and remember the message and the customer shown', () => {
  const details = [{ kind: 'question', text: 'Is delivery free?' }, { kind: 'preference', text: 'Likes matte' }];
  const ask = more => askToSave(read(more), { inboxId: waitingId, customerId: rohan, name: 'Rohan, Lotus Cafe', appUrl });
  const { body, action } = ask({ details, promises: [{ ...request, deal: 'Cafe seating' }, pays] }).interactive;
  for (const words of ['From Rohan, Lotus Cafe:', 'Deal: Cafe seating', 'You: Send the quote (Mon', 'they asked for this', 'Customer: Pay the advance (Fri', '17:00', '₹5,000', 'They asked: Is delivery free?', 'Remember: Likes matte']) assert.ok(body.text.includes(words), words);
  assert.deepEqual(action.buttons.map(button => button.reply.title), ['Yes, save all', 'Not decided yet', 'Don’t save']);
  assert.deepEqual(readSaveTap(action.buttons[1].reply.id), { choice: 'later', inboxId: waitingId, customerId: rohan });
  assert.deepEqual(ask({ promises: [pays] }).interactive.action.buttons.map(button => button.reply.title), ['Save', 'Don’t save']);
  assert.equal(ask({ promises: [{ ...pays, text: 'x'.repeat(1000) }] }), null, 'too long to show in full');
  assert.equal(readSaveTap(`from:${waitingId}:${rohan}`), null);
});

test('an undecided request is saved as an open question, not a promise', () => {
  const yes = updateToSave(read(), rohan, 'yes'), later = updateToSave(read(), rohan, 'later');
  assert.deepEqual([yes.customerId, yes.source, yes.promises.length, yes.details.length], [rohan, 'whatsapp', 2, 0]);
  assert.deepEqual(yes.promises[1].suggested, { text: 'Pay the advance', owed_by: 'customer', due_date: '2027-01-01', due_time: '17:00', price_text: '₹5,000' });
  assert.deepEqual(later.promises.map(item => item.text), ['Pay the advance']);
  assert.deepEqual(later.details, [{ kind: 'question', text: 'Can you send the quote by Monday?', evidence: 'Can you send the quote by Monday?' }]);
});
