// Helpers for the live site: dates in India time, calls to the server, and what needs the owner first.
const dayFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' });
const shortFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
export const day = value => dayFormat.format(new Date(value));
export const shortDay = value => shortFormat.format(new Date(value));
export const clock = time => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', timeStyle: 'short' }).format(new Date(`1970-01-01T${time.slice(0, 5)}Z`));
export const when = (date, time) => (time ? `${day(date)}, ${clock(time)}` : day(date));
export const isoDay = value => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(value));

export const nameOf = customer => [customer?.name, customer?.company].filter(Boolean).join(', ');
export const dealTitle = deal => deal.title ?? 'Untitled deal';
export const isOpen = promise => ['open', 'due'].includes(promise.status);

export async function call(path, body) {
  let response;
  try {
    response = await fetch(path, body === undefined ? {} : body instanceof Blob ? { method: 'POST', body } : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach Orma. Check your connection and try again.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { status: response.status });
  return data;
}

// One row for everything open, in the order the owner should look at it. Ranks match the demo: 0-3 are the owner's, 4 is waiting.
export const messageWords = message => ({
  accept: 'Said yes to the proposal', decline: 'Said no to the proposal', message: message.text, call: 'Asked you to call them', report: 'Reported this page',
  done: `Says this is done: ${message.promise_text}`, more_time: `Wants more time: ${message.promise_text}`,
}[message.kind]);

export function livePriorities({ customers, deals, promises, nextSteps, messages = [] }, today) {
  const rows = [];
  for (const message of messages) {
    rows.push({ rank: 1, label: 'Reply needed', action: messageWords(message), reason: 'Sent from the page you shared.', due: '', id: message.customer_id, name: nameOf(customers.find(customer => customer.id === message.customer_id)) });
  }
  for (const customer of customers) {
    for (const detail of customer.details) {
      if (detail.kind === 'question' && !detail.resolved_at) {
        rows.push({ rank: 1, label: 'Reply needed', action: detail.text, reason: 'Your customer asked this. Mark it answered on their page.', due: '', id: customer.id, name: nameOf(customer) });
      }
    }
  }
  for (const promise of promises.filter(isOpen)) {
    const step = nextSteps.find(item => item.promise_id === promise.id);
    const due = promise.due_at ? isoDay(promise.due_at) : '';
    let [rank, label] = !due ? [3, 'No date'] : due < today ? [0, 'Overdue'] : due === today ? [2, 'Today'] : [3, 'Upcoming'];
    if (promise.owed_by === 'customer') [rank, label] = due && due <= today ? [2, 'Follow up'] : [4, 'Waiting'];
    let reason = step?.reason ?? `${promise.owed_by === 'customer' ? 'Your customer agreed to this' : 'You agreed to this'}${promise.deal_title ? ` for ${promise.deal_title}` : ''}.`;
    if (step?.sent_at) [rank, label, reason] = [4, 'Waiting', `You sent a follow-up.${step.check_at ? ` Orma checks again on ${shortDay(step.check_at)}.` : ''}`];
    else if (step?.action === 'wait') [rank, label] = [4, 'Waiting'];
    if (promise.after_id && promise.after_status !== 'kept') {
      const before = promise.after_text;
      if (promise.after_status === 'closed') [rank, label, reason] = [1, 'Review', `“${before}” was closed without being done. Check if this is still needed.`];
      else if (due && promise.after_due && isoDay(promise.after_due) > due) [rank, label, reason] = [1, 'Review', `“${before}” is due later than this promise.`];
      else [rank, label, reason] = [5, 'On hold', `Waiting for ${promise.after_owed_by === 'customer' ? 'your customer' : 'you'} to do “${before}”.`];
    }
    rows.push({ rank, label, action: promise.promise_text, reason, due, id: promise.customer_id, name: promise.customer_name });
  }
  for (const deal of deals) {
    if (deal.status === 'needs_you' && !deal.open_promises && deal.why.startsWith('No news')) {
      rows.push({ rank: 3, label: 'Quiet', action: dealTitle(deal), reason: deal.why, due: '', id: deal.customer_id, name: nameOf(customers.find(customer => customer.id === deal.customer_id)) });
    }
  }
  return rows.sort((one, other) => one.rank - other.rank || (one.due || '9').localeCompare(other.due || '9'));
}

// Puts everything about one customer and deal together, so the owner checks the name once.
export function groupByCustomer(data) {
  const groups = [];
  const find = (item, needsDeal) => {
    const same = groups.filter(group => group.person === item.person && group.company === item.company);
    let group = same.find(entry => !item.deal || !entry.deal || entry.deal === item.deal);
    if (!group && (needsDeal || !same.length)) groups.push(group = { person: item.person, company: item.company, deal: null, promises: [], details: [], news: [] });
    group ??= same[0];
    group.deal ??= item.deal ?? null;
    return group;
  };
  for (const promise of data.promises) find(promise, true).promises.push(promise);
  for (const news of data.deal_news) find(news, true).news.push(news);
  for (const detail of data.details) find(detail, false).details.push(detail);
  return groups;
}
