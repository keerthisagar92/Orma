// Fixed rules for customers and deals. No AI here: the same facts always give the same status.
const oneDay = 24 * 60 * 60 * 1000;
const quietDays = 7;
const tightDays = 2;

const plain = text => (text ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
const indiaDay = value => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(value));

// Finds the saved customer meant by a name and company. "Priya" and "Priya, Sunrise Interiors" are the
// same customer when nothing else fits. Returns every match, so the caller can ask when there are two.
export function matchCustomers(customers, { name, company }) {
  const exact = customers.filter(saved => plain(saved.name) === plain(name) && plain(saved.company) === plain(company));
  if (exact.length) return exact;
  return customers.filter(saved => {
    const shared = [[saved.name, name], [saved.company, company]].filter(([one, other]) => one && other);
    return shared.length > 0 && shared.every(([one, other]) => plain(one) === plain(other));
  });
}

// Saved customers who might be the person typed, so the owner is asked before a second record is made. “Meera” may be “Meera Nair”.
export function similarCustomers(customers, { name, company }) {
  const matches = matchCustomers(customers, { name, company });
  const sameStart = (one, other) => `${one} `.startsWith(`${other} `) || `${other} `.startsWith(`${one} `);
  return customers.filter(saved => matches.includes(saved) || (plain(name) && plain(saved.name) && sameStart(plain(saved.name), plain(name))));
}

// Only one customer's data, for a question about them, their deal or their promise. Returns null when it no longer exists.
export function narrowTo(saved, { customerId, dealId, promiseId }) {
  const promise = saved.promises.find(item => item.id === promiseId);
  const deal = saved.deals.find(item => item.id === (promise?.deal_id ?? dealId));
  const customer = saved.customers.find(item => item.id === (deal?.customer_id ?? customerId));
  if (!customer || (promiseId && !promise) || (dealId && !deal)) return null;
  const own = list => list.filter(item => item.customer_id === customer.id);
  return { ...saved, customers: [customer], deals: own(saved.deals), promises: own(saved.promises), changes: own(saved.changes),
    about: { customer: [customer.name, customer.company].filter(Boolean).join(', '), ...(deal && { deal: deal.title ?? 'Untitled deal' }), ...(promise && { promise: promise.promise_text }) } };
}

export const isOpen = promise => ['open', 'due'].includes(promise.status);

// promises and steps belong to this deal. details belong to its customer.
export function dealStatus(deal, { promises, steps, details, messages = [], now = new Date() }) {
  if (deal.outcome === 'won') return { status: 'closed', why: 'You confirmed that everything is finished.' };
  if (deal.outcome === 'lost') return { status: 'closed', why: 'You confirmed that they said no.' };

  if (messages.length) return { status: 'needs_you', why: 'They sent something from the page you shared.' };
  const open = promises.filter(isOpen);
  let checking = null;
  for (const promise of open.filter(item => item.status === 'due' || (item.due_at && new Date(item.due_at) <= now))) {
    // On hold until another promise is kept. That one is checked on its own.
    if (['open', 'due'].includes(promise.after_status)) continue;
    const step = steps.find(item => item.promise_id === promise.id);
    if (promise.owed_by === 'owner') return { status: 'needs_you', why: `Your promise is due: “${promise.promise_text}”.` };
    if (!step || step.sent_at || step.action === 'wait') {
      checking ??= step?.sent_at ? 'You sent a follow-up. Orma will check again.' : `Orma is checking on “${promise.promise_text}”.`;
      continue;
    }
    return { status: 'needs_you', why: step.message
      ? `Their promise is due: “${promise.promise_text}”. A message is ready for you to review.`
      : `“${promise.promise_text}” is due, and Orma needs your decision.` };
  }
  const question = details.find(detail => detail.kind === 'question' && detail.deal_id === deal.id && !detail.resolved_at);
  if (question) return { status: 'needs_you', why: `They are waiting for your answer: “${question.text}”.` };
  const quietFor = Math.floor((now - new Date(deal.last_activity)) / oneDay);
  // A promise with no date never comes due by itself, so it cannot hide a quiet deal.
  if (quietFor >= quietDays && !open.some(promise => promise.due_at)) {
    return { status: 'needs_you', why: open.length
      ? `No news for ${quietFor} days, and “${open[0].promise_text}” has no date. ${open[0].owed_by === 'owner' ? 'Do it, or set a date.' : 'Check in with them, or set a date.'}`
      : `No news for ${quietFor} days and nothing is planned. Check in with them.` };
  }
  if (deal.outcome === 'accepted') return { status: 'in_progress', why: 'They said yes, and you confirmed it.' };
  const theirs = open.find(promise => promise.owed_by === 'customer' && !isOpen({ status: promise.after_status }));
  if (theirs) return { status: 'waiting', why: checking ?? `They still have to do this: “${theirs.promise_text}”.` };
  return { status: 'talking', why: open.length ? 'You promised the next step. They have not said yes yet.'
    : promises.length || deal.value_text ? 'Nothing is agreed yet.' : 'Nothing is agreed yet. Add a price or a promise.' };
}

export const nextPromise = promises => promises.filter(isOpen)
  .sort((one, other) => (one.due_at ? +new Date(one.due_at) : Infinity) - (other.due_at ? +new Date(other.due_at) : Infinity))[0] ?? null;

// Warns when a promise is due too close to a date that matters to the customer, or after it.
export function dateWarnings(promises, details, now = new Date()) {
  const dates = details.filter(detail => detail.kind === 'date' && detail.date && detail.date >= indiaDay(now));
  return promises.filter(promise => isOpen(promise) && promise.due_at).flatMap(promise => dates.flatMap(detail => {
    const gap = Math.round((Date.parse(detail.date) - Date.parse(indiaDay(promise.due_at))) / oneDay);
    if (gap > tightDays) return [];
    const words = gap < 0 ? 'after' : gap === 0 ? 'on the same day as' : `only ${gap} day${gap === 1 ? '' : 's'} before`;
    return [`“${promise.promise_text}” is due ${words} “${detail.text}”.`];
  }));
}
