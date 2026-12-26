// Helpers for Orma's official WhatsApp Business Cloud API Forward Bot.
// Pure functions so verification, parsing, quote checks and replies are unit-tested cleanly.
import { createHmac, timingSafeEqual } from 'node:crypto';

const safeEqual = (one, other) => {
  const [a, b] = [Buffer.from(String(one ?? '')), Buffer.from(String(other ?? ''))];
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
};

export function verifyWebhookQuery(query, verifyToken) {
  if (!verifyToken) return null;
  const params = new URLSearchParams(query);
  if (params.get('hub.mode') !== 'subscribe') return null;
  const challenge = params.get('hub.challenge');
  return challenge && safeEqual(params.get('hub.verify_token'), verifyToken) ? challenge : null;
}

export function verifyWebhookSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret) return true;
  if (typeof signatureHeader !== 'string' || !signatureHeader.startsWith('sha256=')) return false;
  const expected = 'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex');
  return safeEqual(signatureHeader, expected);
}

export function extractIncomingMessages(payload) {
  const out = [];
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      for (const msg of change?.value?.messages ?? []) {
        if (!msg?.id || !msg?.from) continue;
        if (msg.type === 'text' && typeof msg.text?.body === 'string' && msg.text.body.trim()) {
          out.push({ id: msg.id, from: msg.from, kind: 'text', text: msg.text.body.trim().slice(0, 6000) });
        } else if (msg.type === 'audio' && typeof msg.audio?.id === 'string') {
          const mime = (msg.audio.mime_type ?? 'audio/ogg').split(';')[0].trim();
          out.push({ id: msg.id, from: msg.from, kind: 'audio', mediaId: msg.audio.id, mimeType: mime });
        }
      }
    }
  }
  return out;
}

export const waReaderSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['person', 'promises'],
  properties: {
    person: { type: ['string', 'null'] },
    promises: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'owed_by', 'due_date', 'price_text', 'evidence'],
        properties: {
          text: { type: 'string' },
          owed_by: { type: 'string', enum: ['owner', 'customer', 'unclear'] },
          due_date: { type: ['string', 'null'] },
          price_text: { type: ['string', 'null'] },
          evidence: { type: 'string' },
        },
      },
    },
  },
};

const norm = text => String(text ?? '').normalize('NFKC')
  .replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
  .replace(/\s+/g, ' ').trim().toLocaleLowerCase();

// Drops any promise whose evidence quote is not actually in the message.
export function verifyWaPromises(parsed, sourceText) {
  const hay = norm(sourceText);
  const promises = (Array.isArray(parsed?.promises) ? parsed.promises : []).filter(item => {
    const quote = norm(item?.evidence);
    return item?.text?.trim() && quote && hay.includes(quote);
  }).map(item => ({
    text: item.text.trim().slice(0, 200),
    owed_by: ['owner', 'customer', 'unclear'].includes(item.owed_by) ? item.owed_by : 'unclear',
    due_date: /^\d{4}-\d{2}-\d{2}$/.test(item.due_date ?? '') ? item.due_date : null,
    price_text: item.price_text?.trim().slice(0, 40) || null,
    evidence: item.evidence.trim().slice(0, 160),
  }));
  const person = typeof parsed?.person === 'string' && parsed.person.trim() && hay.includes(norm(parsed.person))
    ? parsed.person.trim().slice(0, 60)
    : null;
  return { person, promises };
}

const shortDate = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });

export function formatWhatsAppReply({ person, promises }, { appUrl, transcribed = false } = {}) {
  const lines = [];
  if (transcribed) lines.push('_(Heard from your voice note)_');
  if (!promises.length) {
    lines.push('Orma did not spot a clear promise in that message.');
    lines.push('Try forwarding a message with what needs to be done and when, or check it in Orma:');
    lines.push(`${appUrl.replace(/\/$/, '')}/#new`);
    return lines.join('\n');
  }
  const heading = person ? `Found ${promises.length} ${promises.length === 1 ? 'promise' : 'promises'} for ${person}:` : `Found ${promises.length} ${promises.length === 1 ? 'promise' : 'promises'}:`;
  lines.push(heading);
  for (const item of promises.slice(0, 6)) {
    const who = item.owed_by === 'owner' ? 'You' : item.owed_by === 'customer' ? (person ?? 'Customer') : 'Check who';
    const extras = [item.due_date ? shortDate(item.due_date) : 'no date', item.price_text].filter(Boolean).join(', ');
    lines.push(`• ${who}: ${item.text} (${extras})`);
  }
  lines.push('');
  lines.push('Nothing is saved yet. Review and save in Orma:');
  lines.push(`${appUrl.replace(/\/$/, '')}/#new`);
  return lines.join('\n');
}
