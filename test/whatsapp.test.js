import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { extractIncomingMessages, formatAddReply, formatWhatsAppReply, verifyWebhookQuery, verifyWebhookSignature } from '../src/whatsapp.js';
import { readAddRequest } from '../frontend/promise-draft.js';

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
          ],
        },
      }],
    }],
  });
  assert.deepEqual(msgs, [
    { id: 'm1', from: '919876543210', kind: 'text', text: 'I will send the quote Friday' },
    { id: 'm2', from: '919876543210', kind: 'audio', mediaId: 'media-1', mimeType: 'audio/ogg' },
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
  assert.match(reply, /Nothing is saved yet[^]*https:\/\/orma\.example\/#new$/);
  assert.match(formatWhatsAppReply({ promises: [], details: [] }, { appUrl }), /did not spot/);
});

test('a message that adds a customer or deal is answered as one', () => {
  assert.match(formatAddReply(readAddRequest('Add a new customer Rohan from Lotus Cafe'), { appUrl }), /^New customer: Rohan, Lotus Cafe\n[^]*Nothing is saved yet[^]*#add$/);
  assert.match(formatAddReply(readAddRequest('New deal with Meera for a kitchen'), { appUrl }), /^New deal with Meera \(Kitchen\)\n[^]*#add\/deal$/);
});
