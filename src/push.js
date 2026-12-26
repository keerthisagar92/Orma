// Helpers for Web Push morning briefings. No customer names or amounts ever go in push text.
const maxEndpoint = 2000;
const maxKey = 200;

export function readPushSubscription(body) {
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
  const p256dh = typeof body?.keys?.p256dh === 'string' ? body.keys.p256dh.trim() : '';
  const auth = typeof body?.keys?.auth === 'string' ? body.keys.auth.trim() : '';
  if (!endpoint || endpoint.length > maxEndpoint || !p256dh || p256dh.length > maxKey || !auth || auth.length > maxKey) return null;
  let parsed;
  try { parsed = new URL(endpoint); } catch { return null; }
  if (parsed.protocol !== 'https:') return null;
  if (!/^[A-Za-z0-9\-_+=]+$/.test(p256dh) || !/^[A-Za-z0-9\-_+=]+$/.test(auth)) return null;
  return { endpoint, p256dh, auth };
}

export function readPushEndpoint(body) {
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
  if (!endpoint || endpoint.length > maxEndpoint) return null;
  try { return new URL(endpoint).protocol === 'https:' ? endpoint : null; } catch { return null; }
}

// Reuses the digest subject (already free of customer names for lock screens).
export function writePushBriefing(digest, appUrl) {
  if (!digest) return null;
  return {
    title: digest.subject,
    body: 'Open Orma to see what is due today.',
    url: `${appUrl.replace(/\/$/, '')}/#home`,
  };
}

// Sends one morning briefing to every saved device for an owner.
// Returns { pushed, expired, failed } so expired subscriptions are cleaned up and email fallback works cleanly.
export async function sendPushBriefing(subscriptions, payload, { send, drop }) {
  let pushed = 0;
  let expired = 0;
  let failed = 0;
  const body = JSON.stringify(payload);
  for (const sub of subscriptions) {
    try {
      await send({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, body);
      pushed += 1;
    } catch (error) {
      if (error?.statusCode === 404 || error?.statusCode === 410) {
        expired += 1;
        await drop(sub.id);
      } else {
        failed += 1;
      }
    }
  }
  return { pushed, expired, failed };
}
