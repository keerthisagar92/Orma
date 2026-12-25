// The morning email: what is due and which deals need the owner. No AI here, and nothing is sent to customers.
import { isOpen } from './deals.js';

const mostLines = 10;
export const indiaDay = value => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(value));
const shortDay = value => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' }).format(new Date(value));
const section = (title, lines) => (lines.length
  ? [title, ...lines.slice(0, mostLines).map(line => `- ${line}`), ...(lines.length > mostLines ? [`- and ${lines.length - mostLines} more in Orma`] : []), '']
  : []);

// saved is what the Home page shows. Returns null when nothing is pending, so no empty email is sent.
export function writeDigest(saved, { appUrl, stopUrl, now = new Date() }) {
  const today = indiaDay(now);
  const deals = new Map(saved.deals.filter(deal => deal.status !== 'closed').map(deal => [deal.id, deal]));
  const real = new Set(saved.customers.filter(customer => !customer.is_sample).map(customer => customer.id));
  // A follow-up was sent, so Orma is waiting for the reply.
  const waiting = new Set(saved.nextSteps.filter(step => step.sent_at).map(step => step.promise_id));
  const due = saved.promises.filter(promise => isOpen(promise) && promise.due_at && indiaDay(promise.due_at) <= today
    && !promise.is_sample && deals.has(promise.deal_id) && !isOpen({ status: promise.after_status }) && !waiting.has(promise.id));
  const line = promise => `${promise.customer_name || 'A customer'}: ${promise.promise_text}${indiaDay(promise.due_at) < today ? ` (was due ${shortDay(promise.due_at)})` : ''}`;
  const mine = due.filter(promise => promise.owed_by === 'owner');
  const theirs = due.filter(promise => promise.owed_by !== 'owner');
  const listed = new Set(due.map(promise => promise.deal_id));
  const names = new Map(saved.customers.map(customer => [customer.id, [customer.name, customer.company].filter(Boolean).join(', ')]));
  const others = [...deals.values()].filter(deal => deal.status === 'needs_you' && real.has(deal.customer_id) && !listed.has(deal.id));
  if (!due.length && !others.length) return null;
  const subject = [due.length && `${due.length} due`, others.length && `${others.length} ${others.length === 1 ? 'deal needs' : 'deals need'} you`].filter(Boolean).join(', ');
  return {
    // No customer names here: a subject shows on a locked phone.
    subject: `Orma: ${subject}`,
    text: [
      saved.business?.owner ? `Good morning ${saved.business.owner},` : 'Good morning,', '',
      ...section('You promised', mine.map(line)),
      ...section('They promised', theirs.map(line)),
      ...section('Also needs you', others.map(deal => `${names.get(deal.customer_id) || 'A customer'}: ${deal.why}`)),
      `Open Orma: ${appUrl}`, '',
      `Stop these emails: ${stopUrl}`,
    ].join('\n'),
  };
}
