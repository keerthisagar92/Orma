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

// “LINK 482913”, sent once to connect the owner's number.
export const readLinkCode = text => text.match(/^\s*link\s+(\d{6})\s*$/i)?.[1] ?? null;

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
        } else if (msg.type === 'interactive' && typeof msg.interactive?.list_reply?.id === 'string') {
          out.push({ id: msg.id, from: msg.from, kind: 'pick', row: msg.interactive.list_reply.id });
        }
      }
    }
  }
  return out;
}

const shortDate = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });

const link = (appUrl, page) => `${appUrl.replace(/\/$/, '')}/#${page}`;
const waiting = appUrl => ['Nothing is saved yet. It is waiting on your Orma Home page:', link(appUrl, 'home')];
const heard = '_(Heard from your voice note)_';
const nameOf = ({ person, company }) => person ?? company ?? null;

// add: what readAddRequest found, such as “Add a new customer Rohan from Lotus Cafe”.
export function formatAddReply({ deal, name, company, title }, { appUrl, transcribed = false }) {
  const who = [name, company].filter(Boolean).join(', ');
  return [
    ...(transcribed ? [heard] : []),
    `New ${deal ? 'deal' : 'customer'}${who ? `${deal ? ' with' : ':'} ${who}` : ''}${title ? ` (${title})` : ''}`,
    '', ...waiting(appUrl),
  ].join('\n');
}

// WhatsApp does not say who wrote a forwarded message, and customers rarely sign their name. read: null when it was not read.
export const namesNobody = read => {
  const items = read && [...read.promises, ...read.details];
  return !items || (items.length > 0 && !items.some(nameOf));
};

const cut = (text, most) => (text.length > most ? text.slice(0, most - 1) + '…' : text);

// Meta allows ten rows, with 24 characters in a title and 72 in a description. Each row carries the message it answers for.
export function askWhoList(text, inboxId, { customers, open }) {
  if (!customers.length) return null;
  const order = [...new Set([...open.map(promise => promise.customer_id), ...customers.map(customer => customer.id)])];
  const rows = order.map(id => customers.find(customer => customer.id === id)).filter(Boolean).slice(0, 9).map(({ id, name, company }) => {
    const [title, full] = [cut(name ?? company, 24), [name, company].filter(Boolean).join(', ')];
    const below = title === name ? company : full;
    return { id: `from:${inboxId}:${id}`, title, ...(below && below !== title && { description: cut(below, 72) }) };
  });
  rows.push({ id: `from:${inboxId}:else`, title: 'Someone else', description: 'New, or not in this list' });
  return { type: 'interactive', interactive: { type: 'list', body: { text: `${text}\n\nWho is this from?` }, action: { button: 'Choose customer', sections: [{ title: 'Your customers', rows }] } } };
}

export function readWhoPick(row) {
  const [, inboxId, customerId] = row.match(/^from:([0-9a-f-]{36}):([0-9a-f-]{36}|else)$/) ?? [];
  return inboxId ? { inboxId, customerId: customerId === 'else' ? null : customerId } : null;
}

export const formatPickReply = (name, { appUrl }) => `${name ? `Got it, from ${name}.` : 'OK. Add who it is from when you review it.'} It is waiting on your Orma Home page:\n${link(appUrl, 'home')}`;

const newsWords = { kept: 'done', closed: 'no longer needed' };

// read: a checked reader result, the same one Home shows for review, or null when it could not be read now.
export function formatWhatsAppReply(read, { appUrl, transcribed = false }) {
  if (!read) return [...(transcribed ? [heard] : []), 'Got it.', ...waiting(appUrl)].join('\n');
  const { promises, details, updates = [] } = read;
  const questions = details.filter(detail => detail.kind === 'question');
  const lines = transcribed ? [heard] : [];
  if (!promises.length && !questions.length && !updates.length) {
    return [...lines, 'Orma did not spot a promise, request or question in that message.', 'It is waiting on your Orma Home page if you want to add something by hand:', link(appUrl, 'home')].join('\n');
  }
  const names = [...new Set([...promises, ...questions].map(nameOf).filter(Boolean))];
  const found = [[promises.length, 'promise'], [questions.length, 'question'], [updates.length, 'update']].filter(([count]) => count).map(([count, word]) => `${count} ${word}${count === 1 ? '' : 's'}`);
  lines.push(`Found ${found.join(' and ')}${names.length === 1 ? ` for ${names[0]}` : ''}:`);
  for (const item of promises.slice(0, 6)) {
    const who = item.owed_by === 'owner' ? 'You' : item.owed_by === 'customer' ? nameOf(item) ?? 'Customer' : 'Check who';
    // The words are shown when the date is not clear, such as “next week”.
    const extras = [item.due_date ? shortDate(item.due_date) : item.date_text ?? 'no date', item.price_text, item.request && 'they asked for this', item.certainty === 'tentative' && 'not certain'].filter(Boolean).join(', ');
    lines.push(`• ${who}: ${item.text.trim().replace(/[.]$/, '')} (${extras})`);
  }
  for (const item of questions.slice(0, 6)) lines.push(`• They asked: ${item.text.trim()}`);
  for (const item of updates.slice(0, 6)) lines.push(`• Update: ${item.text} (${item.result === 'moved' ? `moved to ${shortDate(item.dueDate)}` : newsWords[item.result] ?? item.result})`);
  return [...lines, '', ...waiting(appUrl)].join('\n');
}
