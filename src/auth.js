import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { noticeVersion } from './notice.js';

const hash = value => createHash('sha256').update(value).digest('base64url');
const sessionDays = 30;

export { noticeVersion };

export function readCookies(request) {
  return Object.fromEntries((request.headers.cookie ?? '').split(';').map(part => part.trim().split('=')));
}

export function createAuth(pool, { clientId, clientSecret, baseUrl, inviteCode, maxPeople }) {
  const redirectUri = `${baseUrl}/auth/callback`;
  const secure = baseUrl.startsWith('https:') ? '; Secure' : '';
  const cookie = (name, value, maxAge) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;

  // Returns whether this was new: false when they had already agreed to this notice.
  const agree = async userId => (await pool.query(
    `UPDATE orma_users SET agreed_at = now(), notice_version = $2
     WHERE id = $1 AND (agreed_at IS NULL OR notice_version IS DISTINCT FROM $2)`, [userId, noticeVersion])).rowCount > 0;

  return {
    clearSession: cookie('orma_session', '', 0),
    // agreed is the version of the notice the person ticked on the sign-up page, if any.
    start(invite, agreed) {
      const state = randomBytes(24).toString('base64url');
      const verifier = randomBytes(48).toString('base64url');
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.search = new URLSearchParams({
        client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email',
        state, code_challenge: hash(verifier), code_challenge_method: 'S256', prompt: 'select_account',
      });
      return { location: url.href, cookie: cookie('orma_login', `${state}.${verifier}.${hash(invite)}.${agreed === noticeVersion ? 'agreed' : ''}`, 600) };
    },
    // Returns the cookies for a new session, null when the sign-in cannot be trusted,
    // or why a new person cannot join: no invite link, or Orma is full.
    async finish(request) {
      const query = new URL(request.url, baseUrl).searchParams;
      const [state, verifier, invite, ticked] = (readCookies(request).orma_login ?? '').split('.');
      if (!state || !verifier || query.get('state') !== state || !query.get('code')) return null;
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        body: new URLSearchParams({
          client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri,
          grant_type: 'authorization_code', code: query.get('code'), code_verifier: verifier,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        console.error('Google sign-in failed', response.status);
        return null;
      }
      // The token comes straight from Google over HTTPS, so its claims are checked but not its signature.
      const claims = JSON.parse(Buffer.from((await response.json()).id_token.split('.')[1], 'base64url').toString('utf8'));
      if (claims.aud !== clientId || !['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss)
          || claims.exp * 1000 < Date.now() || !claims.sub || !claims.email_verified) return null;
      let { rows: [user] } = await pool.query(
        'UPDATE orma_users SET email = $2 WHERE google_sub = $1 RETURNING id, false AS is_new', [claims.sub, claims.email]);
      if (!user) {
        if (invite !== hash(inviteCode)) return { refused: 'invite' };
        // shortcut: people joining in the same instant can pass the cap by a few; lock the table if that ever matters.
        user = (await pool.query(
          `INSERT INTO orma_users (id, google_sub, email)
           SELECT $1, $2, $3 WHERE (SELECT count(*) FROM orma_users) < $4
           ON CONFLICT (google_sub) DO UPDATE SET email = EXCLUDED.email
           RETURNING id, (xmax = 0) AS is_new`, [randomUUID(), claims.sub, claims.email, maxPeople])).rows[0];
        if (!user) return { refused: 'full' };
      }
      const agreed = ticked === 'agreed' && await agree(user.id);
      const token = randomBytes(32).toString('base64url');
      await pool.query('DELETE FROM orma_sessions WHERE expires_at < now()');
      await pool.query(
        `INSERT INTO orma_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))`,
        [hash(token), user.id, sessionDays]);
      return { user, agreed, cookies: [cookie('orma_session', token, sessionDays * 86_400), cookie('orma_login', '', 0)] };
    },
    async currentUser(request) {
      const token = readCookies(request).orma_session;
      if (!token) return null;
      return (await pool.query(
        `SELECT u.id, u.email, u.welcomed_at IS NOT NULL AS welcomed, u.daily_email, u.agreed_at IS NOT NULL AND u.notice_version = $2 AS agreed
         FROM orma_sessions s JOIN orma_users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > now()`, [hash(token), noticeVersion])).rows[0] ?? null;
    },
    agree,
    welcome: userId => pool.query('UPDATE orma_users SET welcomed_at = coalesce(welcomed_at, now()) WHERE id = $1', [userId]),
    signOut: request => pool.query(
      'DELETE FROM orma_sessions WHERE token_hash = $1', [hash(readCookies(request).orma_session ?? '')]),
  };
}
