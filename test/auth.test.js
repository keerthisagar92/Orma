import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuth, noticeVersion } from '../src/auth.js';

// Signs in through a pretend Google and a pretend database that remembers one user's agreement.
async function signIn(agreed, stored = null) {
  let saved = stored;
  const pool = { async query(sql, values) {
    if (sql.includes('SET agreed_at')) {
      if (saved === values[1]) return { rowCount: 0, rows: [] };
      saved = values[1];
      return { rowCount: 1, rows: [] };
    }
    return { rowCount: 1, rows: sql.startsWith('UPDATE orma_users SET email') ? [{ id: 'u1', is_new: false }] : [] };
  } };
  const auth = createAuth(pool, { clientId: 'client', clientSecret: 'secret', baseUrl: 'http://localhost:3000', inviteCode: 'code', maxPeople: 5 });
  const { location, cookie } = auth.start('code', agreed);
  const claims = { aud: 'client', iss: 'accounts.google.com', exp: Date.now() / 1000 + 60, sub: 'g1', email: 'a@example.com', email_verified: true };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ id_token: `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.x` });
  try {
    const session = await auth.finish({ url: `/auth/callback?code=c&state=${new URL(location).searchParams.get('state')}`, headers: { cookie: cookie.split(';')[0] } });
    return { agreed: session.agreed, saved };
  } finally { globalThis.fetch = realFetch; }
}

test('ticking the box on the sign-up page records the agreement during sign-in', async () => {
  assert.deepEqual(await signIn(noticeVersion), { agreed: true, saved: noticeVersion });
});

test('signing in without the tick, or after reading an older notice, records nothing', async () => {
  assert.deepEqual(await signIn(''), { agreed: false, saved: null });
  assert.deepEqual(await signIn('2026-01-01-old'), { agreed: false, saved: null });
});

test('someone who already agreed to this notice is not counted again', async () => {
  assert.deepEqual(await signIn(noticeVersion, noticeVersion), { agreed: false, saved: noticeVersion });
});
