import assert from 'node:assert/strict';
import test from 'node:test';
import { readPushEndpoint, readPushSubscription, sendPushBriefing, writePushBriefing } from '../src/push.js';

test('accepts a valid HTTPS push subscription and rejects invalid input', () => {
  const good = readPushSubscription({
    endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
    keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' },
  });
  assert.equal(good.endpoint, 'https://fcm.googleapis.com/fcm/send/abc123');
  assert.equal(readPushSubscription({ endpoint: 'http://insecure.example/push', keys: { p256dh: 'abc', auth: 'def' } }), null);
  assert.equal(readPushSubscription({ endpoint: 'not-a-url', keys: { p256dh: 'abc', auth: 'def' } }), null);
  assert.equal(readPushSubscription({ endpoint: 'https://fcm.googleapis.com/send/1', keys: { p256dh: 'bad key!', auth: 'def' } }), null);
  assert.equal(readPushSubscription({ endpoint: 'https://fcm.googleapis.com/send/1', keys: { p256dh: 'abc' } }), null);
  assert.equal(readPushEndpoint({ endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/xyz' }), 'https://updates.push.services.mozilla.com/wpush/v2/xyz');
  assert.equal(readPushEndpoint({ endpoint: 'http://updates.push.services.mozilla.com/wpush/v2/xyz' }), null);
});

test('builds a lock-screen-safe push briefing from a digest', () => {
  assert.equal(writePushBriefing(null, 'https://orma.example'), null);
  const payload = writePushBriefing({ subject: 'Orma: 2 due, 1 deal needs you', text: 'Meera: send quote' }, 'https://orma.example/');
  assert.deepEqual(payload, {
    title: 'Orma: 2 due, 1 deal needs you',
    body: 'Open Orma to see what is due today.',
    url: 'https://orma.example/#home',
  });
  assert.doesNotMatch(JSON.stringify(payload), /Meera/);
});

test('cleans up expired subscriptions and counts deliveries and failures', async () => {
  const dropped = [];
  const subs = [
    { id: 's1', endpoint: 'https://push.example/1', p256dh: 'k1', auth: 'a1' },
    { id: 's2', endpoint: 'https://push.example/2', p256dh: 'k2', auth: 'a2' },
    { id: 's3', endpoint: 'https://push.example/3', p256dh: 'k3', auth: 'a3' },
  ];
  const result = await sendPushBriefing(subs, { title: 'Orma: 1 due', body: 'Open Orma', url: 'https://orma.example/#home' }, {
    send: async sub => {
      if (sub.endpoint.endsWith('/2')) throw Object.assign(new Error('gone'), { statusCode: 410 });
      if (sub.endpoint.endsWith('/3')) throw Object.assign(new Error('boom'), { statusCode: 500 });
    },
    drop: async id => { dropped.push(id); },
  });
  assert.deepEqual(result, { pushed: 1, expired: 1, failed: 1 });
  assert.deepEqual(dropped, ['s2']);
});
