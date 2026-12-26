import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { extractIncomingMessages, formatWhatsAppReply, verifyWaPromises, verifyWebhookQuery, verifyWebhookSignature } from '../src/whatsapp.js';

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

test('keeps only quoted promises and formats WhatsApp reply safely', () => {
  const source = 'Spoke to Meera. I will send the design Friday. She will send measurements tomorrow.';
  const verified = verifyWaPromises({
    person: 'Meera',
    promises: [
      { text: 'Send the design', owed_by: 'owner', due_date: '2026-12-27', price_text: null, evidence: 'I will send the design Friday' },
      { text: 'Fake promise', owed_by: 'owner', due_date: null, price_text: null, evidence: 'not in message' },
    ],
  }, source);
  assert.equal(verified.person, 'Meera');
  assert.equal(verified.promises.length, 1);
  const reply = formatWhatsAppReply(verified, { appUrl: 'https://orma.example/' });
  assert.match(reply, /Found 1 promise for Meera:/);
  assert.match(reply, /You: Send the design/);
  assert.match(reply, /Nothing is saved yet/);
  assert.match(reply, /https:\/\/orma\.example\/#new/);
});
