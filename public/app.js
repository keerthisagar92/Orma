import { maskDetails } from './mask.js';
import { $, actionButton, afterEveryChange, box, call, clock, day, element, field, input, isoDay, line, link, more, shortDay, show, when } from './ui.js';

const [status, readerResult] = ['#page-status', '#reader-result'].map($);
const [updateInput, exampleInput, customerInput, sourceInput, speakerInput, sampleBox, readUpdate] = ['#update', '#example', '#customer', '#source', '#speaker', '#is-sample', '#read-update'].map($);
const sourceNames = { whatsapp: 'WhatsApp', email: 'Email', call: 'Phone call', in_person: 'In person' };
const owedNames = { owner: 'You', customer: 'Customer', unclear: 'Not clear' };
const statusNames = { needs_you: 'Needs you', waiting: 'Waiting for customer', in_progress: 'In progress', talking: 'Talking', closed: 'Closed' };
const detailNames = { preference: 'Preference', decider: 'Who decides', question: 'Question or worry', date: 'Important date', contact: 'How to reach them' };
const newsNames = { said_yes: 'They said yes', said_no: 'They said no', finished: 'Everything is finished', value: 'Price of the whole deal' };
const newsOutcomes = { said_yes: 'accepted', said_no: 'lost', finished: 'won' };
let noticeVersion;
let lastRead = '';
let speakerChosen = false;
// Everything saved, as the server last sent it. Every page is drawn from this.
let saved = { customers: [], deals: [], promises: [], nextSteps: [], lessons: [] };
let dealFilter = 'all';
let customerTab = 'now';

const nameOf = customer => [customer?.name, customer?.company].filter(Boolean).join(', ');
const customerById = id => saved.customers.find(customer => customer.id === id);
const dealTitle = deal => deal.title ?? 'Untitled deal';
const isOpen = promise => ['open', 'due'].includes(promise.status);
const pill = deal => element('span', deal.status === 'closed' ? `Closed, ${deal.outcome}` : statusNames[deal.status], `pill ${deal.status}`);

function avatar(customer) {
  const initials = (customer.name ?? customer.company).split(/\s+/).map(word => [...word][0]).join('').slice(0, 2).toUpperCase();
  const node = element('span', initials, 'avatar');
  node.setAttribute('aria-hidden', 'true');
  return node;
}

function row(customer, title, text, end) {
  const node = link('', `#customer/${customer.id}`, 'row');
  node.append(avatar(customer), box('span', 'row-text', element('strong', title), element('span', text)), ...(end ? [end] : []));
  return node;
}

function calendarLink(title, dueAt, dueTime) {
  const start = new Date(`${isoDay(dueAt)}T${dueTime?.slice(0, 5) ?? '09:00'}:00+05:30`);
  const stamp = date => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
  // Only the deal title goes to the calendar, not the promise or the name.
  return link('Add to Google Calendar', `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE', text: title ? `Orma: ${title}` : 'Orma: check a promise', dates: `${stamp(start)}/${stamp(new Date(+start + 15 * 60_000))}`, ctz: 'Asia/Kolkata', details: location.origin,
  })}`);
}

function jumpButton(promiseId, date) {
  return actionButton(`See what happens on ${day(date)}`, 'secondary', async () => {
    const data = await call('/api/samples/jump', { promiseId });
    return [line(`Pretend date: ${day(data.pretendDate)}. Nothing was sent.`), stepCard(data.step)];
  });
}

function historyLine(history) {
  if (!history) return [];
  const counts = [[history.kept_on_time, 'kept on time'], [history.kept_late, 'kept late'], [history.date_changes, 'moved to a new date'], [history.cancelled, 'cancelled']]
    .filter(([count]) => count).map(([count, words]) => `${count} ${words}`);
  return counts.length ? [line(`Their promises so far: ${counts.join(', ')}.`)] : [];
}

// What the owner should have in mind before writing to this customer.
function reminders(customer) {
  const useful = (customer?.details ?? []).filter(detail => ['preference', 'decider', 'contact'].includes(detail.kind));
  return useful.length ? [line(`Remember: ${useful.map(detail => detail.text).join('; ')}.`)] : [];
}

function changePromise(promise) {
  const date = input('date', promise.due_at && isoDay(promise.due_at));
  const time = input('time', promise.due_time);
  const result = body => call('/api/promises/result', { promiseId: promise.id, ...body });
  return box('div', '', actionButton('Mark as done', 'secondary', async () => {
    await result({ result: 'kept' });
    return [line('Saved as done.')];
  }), more('New date, or not needed?',
    field('New date', date), field('New time (optional)', time),
    actionButton('Save new date', 'secondary', async () => {
      await result({ result: 'moved', dueDate: date.value, dueTime: time.value || null });
      return [line('New date saved.')];
    }),
    actionButton('No longer needed', 'secondary', async () => {
      await result({ result: 'closed' });
      return [line('Closed. Orma will stop following up on this.')];
    })));
}

function stepCard(step) {
  const card = box('article', 'card', element('h3', step.action_text));
  const customer = customerById(step.customer_id);
  const promise = saved.promises.find(item => item.id === step.promise_id);
  card.append(link([step.customer_name, step.deal_title].filter(Boolean).join(' · '), `#customer/${step.customer_id}`),
    ...(step.promise_text === step.action_text ? [] : [line(`Promise: ${step.promise_text}`)]), line(`Due: ${when(step.due_at, step.due_time)}`), ...reminders(customer), ...historyLine(step.history));
  if (step.message) card.append(line(`Draft message${step.sent_at ? '' : ' (not sent)'}: “${step.message}”`, 'draft'));
  card.append(line(`Why: ${step.reason}`, 'hint'));
  if (step.message && !step.sent_at) {
    card.append(link('Open in WhatsApp', `https://wa.me/?text=${encodeURIComponent(step.message)}`), actionButton('I sent it', 'secondary', async () => {
      const { checkAt } = await call('/api/next-steps/sent', { stepId: step.id });
      return [line(`Marked as sent. Orma checks again on ${day(checkAt)}.`),
        ...(step.is_sample ? [jumpButton(step.promise_id, checkAt)] : [calendarLink(step.deal_title, checkAt)])];
    }));
  }
  if (step.sent_at) card.append(line(`You sent this. Orma checks again on ${day(step.check_at)}.`));
  if (step.check_at && step.is_sample) card.append(jumpButton(step.promise_id, step.check_at));
  if (promise && isOpen(promise)) card.append(changePromise(promise));
  return card;
}

function promiseSummary(promise, withCustomer) {
  const state = { open: '', due: 'Due · ', kept: 'Done · ', closed: 'Closed · ' }[promise.status];
  const about = withCustomer ? [link([promise.customer_name, promise.deal_title].filter(Boolean).join(' · '), `#customer/${promise.customer_id}`)] : [];
  return box('article', 'card', element('h3', promise.promise_text), ...about,
    line(`${state}${owedNames[promise.owed_by]}${promise.certainty === 'tentative' ? ' (maybe)' : ''}${promise.price_text ? ` · ${promise.price_text}` : ''}`),
    line(`${promise.due_at ? `Due ${when(promise.due_at, promise.due_time)}` : 'No date'} · From ${sourceNames[promise.source] ?? 'an earlier update'}`));
}

function promiseCard(promise) {
  const step = saved.nextSteps.find(item => item.promise_id === promise.id);
  if (isOpen(promise) && step) return stepCard(step);
  const card = promiseSummary(promise);
  if (isOpen(promise)) {
    if (promise.due_at && !promise.is_sample) card.append(calendarLink(promise.deal_title, promise.due_at, promise.due_time));
    if (promise.due_at && promise.is_sample && promise.status === 'open') card.append(jumpButton(promise.id, promise.due_at));
    card.append(changePromise(promise));
  }
  card.append(actionButton('Delete', 'danger', async () => {
    if (!confirm('Delete this promise for good?')) throw new Error('Not deleted.');
    await call('/api/promises/delete', { promiseId: promise.id });
    return [line('Promise deleted.')];
  }));
  return card;
}

/* Home */

const answered = detail => actionButton('I have answered this', 'secondary', async () => {
  await call('/api/details/answered', { detailId: detail.id });
  return [line('Saved. Orma will stop reminding you about this.')];
});

function drawHome() {
  $('#today').textContent = day(Date.now());
  const count = status => saved.deals.filter(deal => deal.status === status).length;
  $('#counts').replaceChildren(...['needs_you', 'waiting', 'in_progress'].map(status => {
    const node = link('', `#deals/${status}`);
    node.append(element('strong', String(count(status))), element('span', statusNames[status]));
    return node;
  }));
  // A customer waiting for the owner comes first, then the owner's own promises, then follow-ups, then quiet deals.
  const questions = saved.customers.flatMap(customer => customer.details.filter(detail => detail.kind === 'question' && !detail.resolved_at)
    .map(detail => box('article', 'card', element('h3', `Waiting for your answer: ${detail.text}`), link(nameOf(customer), `#customer/${customer.id}`), answered(detail))));
  const steps = saved.nextSteps.filter(step => !step.sent_at && step.action !== 'wait');
  const covered = new Set([...steps.map(step => step.promise_id)]);
  const quiet = saved.deals.filter(deal => deal.status === 'needs_you' && !deal.open_promises && deal.why.startsWith('No news'))
    .map(deal => box('article', 'card', element('h3', deal.why), link(`${nameOf(customerById(deal.customer_id))} · ${dealTitle(deal)}`, `#customer/${deal.customer_id}`)));
  // Due, but the background check has not written its next step yet.
  const late = saved.promises.filter(promise => promise.status === 'open' && promise.owed_by === 'owner' && promise.due_at && new Date(promise.due_at) <= new Date() && !covered.has(promise.id))
    .map(promise => promiseSummary(promise, true));
  const cards = [...questions, ...steps.filter(step => step.owed_by === 'owner').map(stepCard), ...late, ...steps.filter(step => step.owed_by !== 'owner').map(stepCard), ...quiet];
  $('#home-now').replaceChildren(...(cards.length ? cards : [box('div', 'card', line(saved.customers.length
    ? 'Nothing needs you right now. Orma will show things here when they are due.' : 'Start by telling Orma what you agreed with a customer.'), link('Tell Orma', '#new', 'button'))]));
  const remembered = saved.customers.map(customer => [customer, [
    ...customer.warnings, ...customer.details.filter(detail => detail.kind !== 'question').map(detail => (detail.date ? `${detail.text}, ${shortDay(`${detail.date}T12:00:00+05:30`)}` : detail.text)),
  ].join(' · ')]).filter(([, text]) => text).slice(0, 5);
  $('#home-details').replaceChildren(...(remembered.length
    ? remembered.map(([customer, text]) => box('p', '', link(nameOf(customer), `#customer/${customer.id}`), element('span', text)))
    : [line('What customers like, who decides and dates that matter will appear here.')]));
}

/* Deals */

function dealRow(deal) {
  const customer = customerById(deal.customer_id);
  const next = deal.next && `Next: ${deal.next.promise_text} (${owedNames[deal.next.owed_by].toLowerCase()}${deal.next.due_at ? `, ${shortDay(deal.next.due_at)}` : ''})`;
  return row(customer, nameOf(customer), [dealTitle(deal), deal.value_text, deal.status === 'needs_you' ? deal.why : next || deal.why].filter(Boolean).join(' · '), pill(deal));
}

function drawDeals() {
  const filters = ['all', ...Object.keys(statusNames)];
  const matching = filter => saved.deals.filter(deal => filter === 'all' || deal.status === filter);
  $('#deal-filters').replaceChildren(...filters.map(filter => {
    const node = link(`${statusNames[filter] ?? 'All'} ${matching(filter).length}`, filter === 'all' ? '#deals' : `#deals/${filter}`);
    if (filter === dealFilter) node.setAttribute('aria-current', 'true');
    return node;
  }));
  const rank = Object.keys(statusNames);
  const rows = matching(dealFilter).sort((one, other) => rank.indexOf(one.status) - rank.indexOf(other.status)).map(dealRow);
  $('#deal-list').replaceChildren(...(rows.length ? rows : [line(saved.deals.length ? 'No deals here.' : 'No deals yet. Orma starts one when you save an update.')]));
}

function dealCard(deal) {
  const promises = saved.promises.filter(promise => promise.deal_id === deal.id);
  const outcome = (label, value, message, className = 'secondary', question = '') => actionButton(label, className, async () => {
    if (question && !confirm(question)) throw new Error('Nothing changed.');
    await call('/api/deals/outcome', { dealId: deal.id, outcome: value });
    return [line(message)];
  });
  const closed = deal.status === 'closed';
  const buttons = closed ? [outcome('Reopen this deal', 'open', 'Reopened.')] : [
    ...(deal.outcome === 'accepted' ? [outcome('They have not said yes', 'open', 'Changed.')] : [outcome('They said yes', 'accepted', 'Saved. This deal is in progress.')]),
    outcome('Finished', 'won', 'Saved. This deal is closed as won.'),
    outcome('They said no', 'lost', 'Saved. This deal is closed as lost.', 'secondary', 'Close this deal as lost? Its open promises close too.'),
  ];
  const title = input('text', deal.title, 60);
  const value = input('text', deal.value_text, 60);
  const finished = promises.filter(promise => !isOpen(promise));
  return box('section', 'deal', box('div', 'deal-head', element('h2', dealTitle(deal)), pill(deal)),
    ...(deal.value_text ? [line(deal.value_text)] : []), line(`Why: ${deal.why}`, 'hint'),
    ...promises.filter(isOpen).map(promiseCard),
    box('div', 'actions', ...buttons),
    more('Change title or price', field('What they are buying', title), field('Price of the whole deal', value), actionButton('Save', 'secondary', async () => {
      await call('/api/deals/save', { dealId: deal.id, title: title.value, value: value.value });
      return [line('Saved.')];
    })),
    ...(finished.length ? [more(`Finished promises (${finished.length})`, ...finished.map(promiseCard))] : []));
}

/* Customers */

function drawCustomers() {
  const search = $('#customer-search').value.trim().toLowerCase();
  const rows = saved.customers.filter(customer => nameOf(customer).toLowerCase().includes(search)).map(customer => {
    const deals = saved.deals.filter(deal => deal.customer_id === customer.id);
    const main = deals.find(deal => deal.status === 'needs_you') ?? deals.find(deal => deal.status !== 'closed') ?? deals[0];
    return row(customer, nameOf(customer), [deals.map(dealTitle).join(', ') || 'No deals yet', customer.is_sample ? 'Made up' : ''].filter(Boolean).join(' · '), main && pill(main));
  });
  $('#customer-list').replaceChildren(...(rows.length ? rows : [line(saved.customers.length ? 'No customer matches.' : 'No customers yet. Orma adds them when you save an update.')]));
}

function detailForm(detail, customerId) {
  const kind = document.createElement('select');
  kind.append(...Object.entries(detailNames).map(([value, label]) => new Option(label, value)));
  kind.value = detail.kind ?? 'preference';
  const [text, date, time] = [input('text', detail.text, 160), input('date', detail.date), input('time', detail.contact_time ?? detail.time)];
  const [dateField, timeField] = [field('Date', date), field('Not before (optional)', time)];
  const fit = () => {
    dateField.hidden = kind.value !== 'date';
    timeField.hidden = kind.value !== 'contact';
  };
  kind.addEventListener('change', fit);
  fit();
  return {
    nodes: [...(detail.id ? [] : [field('Kind', kind)]), field('Detail', text), dateField, timeField],
    read: () => ({ kind: kind.value, text: text.value, date: date.value || null, time: time.value || null, evidence: detail.evidence, ...(detail.id ? { detailId: detail.id } : { customerId }) }),
  };
}

function detailCard(detail) {
  const form = detailForm(detail);
  return box('article', 'card', element('h3', detail.text),
    line([detailNames[detail.kind], detail.date && day(`${detail.date}T12:00:00+05:30`), detail.contact_time && `not before ${clock(detail.contact_time)}`, detail.resolved_at && 'answered'].filter(Boolean).join(' · ')),
    ...(detail.quote ? [line(`From your message: “${detail.quote}”`, 'hint')] : []),
    ...(detail.kind === 'question' && !detail.resolved_at ? [answered(detail)] : []),
    more('Change', ...form.nodes, actionButton('Save', 'secondary', async () => {
      await call('/api/details/save', form.read());
      return [line('Saved.')];
    }), actionButton('Delete', 'danger', async () => {
      await call('/api/details/delete', { detailId: detail.id });
      return [line('Detail deleted.')];
    })));
}

function knowsTab(customer) {
  const form = detailForm({}, customer.id);
  const [name, company] = [input('text', customer.name, 60), input('text', customer.company, 60)];
  const history = historyLine(customer.history);
  return [
    ...(history.length ? history : [line('No finished promises yet, so Orma cannot say how reliable they are.')]),
    ...customer.details.map(detailCard),
    more('Add a detail', ...form.nodes, actionButton('Add', 'secondary', async () => {
      await call('/api/details/save', form.read());
      return [line('Added.')];
    })),
    more('Change name or company', field('Person', name), field('Company', company), actionButton('Save', 'secondary', async () => {
      await call('/api/customers/save', { customerId: customer.id, person: name.value, company: company.value });
      return [line('Saved.')];
    })),
    actionButton('Delete this customer', 'danger', async () => {
      if (!confirm(`Delete ${nameOf(customer)} and all their deals, promises and details for good?`)) throw new Error('Not deleted.');
      await call('/api/customers/delete', { customerId: customer.id });
      await load();
      location.hash = '#customers';
      return [line('Customer deleted.')];
    }),
    line('Orma knows only what you told it here. It does not look people up.', 'hint'),
  ];
}

const eventWords = {
  promise: event => `${event.info === 'owner' ? 'You' : 'They'} promised: ${event.text}`,
  kept: event => `Done: ${event.text}`,
  moved: event => `Moved to ${shortDay(`${event.info}T12:00:00+05:30`)}: ${event.text}`,
  closed: event => `No longer needed: ${event.text}`,
  sent: event => `You sent: “${event.text}”`,
  detail: event => `${detailNames[event.info]}: ${event.text}`,
  answered: event => `You answered: ${event.text}`,
  deal: event => `${{ open: 'Reopened', accepted: 'They said yes', won: 'Finished', lost: 'They said no' }[event.info]}: ${event.text}`,
};

async function historyTab(customer, area) {
  try {
    const { events } = await call(`/api/customers/events?id=${customer.id}`);
    area.replaceChildren(...events.map(event => box('div', 'event', element('time', shortDay(event.at)), element('span', eventWords[event.kind](event)))));
    if (!events.length) area.append(line('Nothing yet.'));
  } catch (error) {
    area.replaceChildren(line(error.message));
  }
}

function drawCustomer(id) {
  const page = $('#customer-page');
  const customer = customerById(id);
  if (!customer) return page.replaceChildren(line('This customer no longer exists.'));
  const heading = element('h1', customer.name ?? customer.company);
  heading.tabIndex = -1;
  const deals = saved.deals.filter(deal => deal.customer_id === id).sort((one, other) => (one.status === 'closed') - (other.status === 'closed'));
  const panel = box('div', 'panel');
  const tabs = box('div', 'filters', ...Object.entries({ now: 'Now', history: 'History', knows: 'What Orma knows' }).map(([key, label]) => {
    const button = element('button', label, 'tab');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(customerTab === key));
    button.addEventListener('click', () => {
      customerTab = key;
      drawCustomer(id);
      page.querySelector('.tab[aria-pressed="true"]').focus();
    });
    return button;
  }));
  if (customerTab === 'history') historyTab(customer, panel);
  else if (customerTab === 'knows') panel.append(...knowsTab(customer));
  else {
    panel.append(...customer.warnings.map(text => line(`Check the date: ${text}`, 'warning')), ...reminders(customer).map(node => { node.className = 'remembered'; return node; }),
      ...customer.details.filter(detail => detail.kind === 'question' && !detail.resolved_at).map(detailCard),
      ...(deals.length ? deals.map(dealCard) : [line('No deals yet.')]));
  }
  page.replaceChildren(box('div', 'customer-head', avatar(customer), box('div', '', heading, ...(customer.name && customer.company ? [line(customer.company)] : []))),
    ...(customer.is_sample ? [line('Made up, so you can jump ahead to due dates.', 'hint')] : []), tabs, panel);
}

/* Memory */

function drawMemory() {
  $('#lessons').replaceChildren(...(saved.lessons.length ? [
    ...saved.lessons.map(({ kind, words, means }) => line(kind === 'who'
      ? `Promises like “${words}” are for ${means === 'owner' ? 'you' : 'the customer'} to do.`
      : `“${words}” means ${kind === 'time' ? clock(means) : means}.`)),
    actionButton('Forget all of this', 'secondary', async () => {
      await call('/api/lessons/forget', {});
      return [line('Forgotten.')];
    })] : [line('Nothing yet.')]));
}

/* Moving between pages */

const pages = { home: drawHome, deals: drawDeals, customers: drawCustomers, customer: drawCustomer, memory: drawMemory };

function currentPage() {
  const [name, id] = location.hash.slice(1).split('/');
  return document.querySelector(`[data-view="${CSS.escape(name)}"]`) ? { name, id } : { name: 'home' };
}

function draw() {
  const { name, id } = currentPage();
  if (name === 'deals') dealFilter = Object.hasOwn(statusNames, id ?? '') ? id : 'all';
  for (const view of document.querySelectorAll('[data-view]')) view.hidden = view.dataset.view !== name;
  for (const item of document.querySelectorAll('aside a')) {
    if (item.hash === `#${name === 'customer' ? 'customers' : name}`) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  pages[name]?.(id);
}

let lastPage;
addEventListener('hashchange', () => {
  const { name, id } = currentPage();
  if (name === 'customer' && lastPage !== id) customerTab = 'now';
  lastPage = id;
  draw();
  scrollTo(0, 0);
  document.querySelector(`[data-view="${name}"] h1`)?.focus();
});
$('#customer-search').addEventListener('input', drawCustomers);

async function load() {
  saved = await call('/api/overview');
  const chosen = customerInput.value;
  customerInput.replaceChildren(new Option('Let Orma work it out', ''), ...saved.customers.map(customer => new Option(nameOf(customer), customer.id)));
  customerInput.value = customerById(chosen) ? chosen : '';
  $('#deal-titles').replaceChildren(...[...new Set(saved.deals.filter(deal => deal.status !== 'closed' && deal.title).map(deal => deal.title))].map(title => new Option(title)));
  draw();
}
afterEveryChange(() => load().catch(error => { status.textContent = error.message; }));

async function start() {
  status.textContent = 'Loading…';
  try {
    const me = await call('/api/me');
    noticeVersion = me.noticeVersion;
    $('#email').textContent = `Signed in as ${me.email}`;
    $('#voice').hidden = !me.voice;
    $('#ask-voice').hidden = !me.voice;
    $('#contact').textContent = me.contact;
    $('#contact').href = `mailto:${me.contact}`;
    if (me.agreed) await load();
    status.textContent = '';
    show(me.agreed ? 'app' : 'notice');
  } catch (error) {
    const query = new URLSearchParams(location.search);
    if (query.has('invite')) $('#sign-in').search = new URLSearchParams({ invite: query.get('invite') });
    const problem = {
      failed: 'Google sign-in did not finish. Try again.',
      invite: 'Orma is only open to invited testers. Open the invite link you were sent, then sign in.',
      full: 'Orma is full for now, so new people cannot join. If you joined before, sign in with the same Google account.',
    }[query.get('signin')];
    status.textContent = $('#signed-out').hidden ? error.message : problem ?? '';
  }
}

/* Reviewing what the AI found. Nothing is saved until the owner says so. */

function updateCard(update) {
  const [title, label] = {
    kept: ['Done', 'Yes, mark as done'],
    moved: ['New date', `Yes, move to ${update.dueDate && when(`${update.dueDate}T09:00:00+05:30`, update.dueTime)}`],
    closed: ['No longer needed', 'Yes, close it'],
  }[update.result];
  return box('article', 'card', element('h3', `${title}: ${update.text}`), line(`For: ${update.customer}`), line(`From your message: “${update.evidence}”`, 'hint'), actionButton(label, '', async () => {
    const { dueAt } = await call('/api/promises/result', { promiseId: update.promiseId, result: update.result, dueDate: update.dueDate, dueTime: update.dueTime });
    return [line(dueAt ? `Saved. The new date is ${when(dueAt, update.dueTime)}.` : 'Saved. Orma will stop following up on this.')];
  }));
}

function ownerChoice(promise) {
  const group = box('fieldset', '', element('legend', 'Who will do this?'));
  const buttons = [['customer', 'Customer'], ['owner', 'Me']].map(([value, label]) => {
    const button = element('button', label, 'secondary');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(promise.owed_by === value));
    button.addEventListener('click', () => {
      promise.owed_by = value;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
    });
    return button;
  });
  group.append(...buttons);
  return group;
}

// One thing Orma found, with a tick to leave it out. read() returns what the owner left in the boxes.
function reviewItem(title, quote, nodes, read) {
  const tick = input('checkbox');
  tick.checked = true;
  const label = box('label', 'check', tick, element('strong', title));
  const fields = box('div', '', ...nodes, line(`From your message: “${quote}”`, 'hint'));
  tick.addEventListener('change', () => { fields.hidden = !tick.checked; });
  return { node: box('div', 'found', label, fields), read: () => (tick.checked ? read() : null) };
}

function promiseItem(promise) {
  const suggested = { owed_by: promise.owed_by, due_date: promise.due_date, due_time: promise.due_time, price_text: promise.price_text };
  const [text, date, time, amount] = [input('text', promise.text, 300), input('date', promise.due_date), input('time', promise.due_time), input('text', promise.price_text, 60)];
  return reviewItem(promise.certainty === 'tentative' ? 'Maybe a promise' : 'Promise', promise.evidence, [
    field('What', text), box('div', 'pair', field('Due date', date), field('Time (optional)', time)), ownerChoice(promise), field('Amount (optional)', amount),
    ...promise.learned.map(words => line(`Learned from you: ${words}.`)),
  ], () => {
    if (promise.owed_by === 'unclear') throw new Error(`Choose who will do “${text.value}”.`);
    return { text: text.value, suggested, owed_by: promise.owed_by, certainty: promise.certainty, date_text: promise.date_text,
      due_date: date.value || null, due_time: time.value || null, price_text: amount.value.trim() || null, price_words: promise.price_words,
      english: text.value === promise.text ? promise.english : { ...promise.english, action: null } };
  });
}

function detailItem(detail) {
  const form = detailForm(detail);
  return reviewItem(detailNames[detail.kind], detail.evidence, form.nodes, form.read);
}

function newsItem(news) {
  const value = input('text', news.value_text, 60);
  return reviewItem(newsNames[news.news], news.evidence, news.news === 'value' ? [field('Price', value)] : [],
    () => (news.news === 'value' ? { value: value.value } : { outcome: newsOutcomes[news.news] }));
}

// Puts everything about one customer and deal together, so the owner checks the name once.
function groupByCustomer(data) {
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

function groupCard(group, context, language) {
  const chosen = customerById(context.customerId);
  const [person, company, deal] = [input('text', group.person ?? context.person, 60), input('text', group.company, 60), input('text', group.deal, 60)];
  deal.setAttribute('list', 'deal-titles');
  const [promises, news, details] = [group.promises.map(promiseItem), group.news.map(newsItem), group.details.map(detailItem)];
  const form = box('div', '',
    ...(chosen ? [element('h3', nameOf(chosen))] : [element('h3', 'Who is this about?'), box('div', 'pair', field('Person', person), field('Company (optional)', company))]),
    ...(promises.length || news.length || group.details.some(detail => detail.kind === 'question') ? [field('What they are buying (optional)', deal)] : []),
    ...[...news, ...promises, ...details].map(item => item.node));
  const save = actionButton('Save', '', async () => {
    const read = items => items.map(item => item.read()).filter(Boolean);
    const kept = read(promises);
    const result = await call('/api/confirm', {
      customerId: chosen?.id, person: person.value, company: company.value, deal: deal.value, source: context.source, language, isSample: context.isSample,
      promises: kept, details: read(details), ...Object.assign({}, ...read(news)),
    });
    form.remove();
    return [line('Saved.'), link('Open the customer page', `#customer/${result.customerId}`), ...kept.flatMap((promise, index) => {
      const { id, dueAt } = result.promises[index];
      if (!dueAt) return [line(`${promise.text}: no date, so Orma will not remind you.`)];
      return [line(`${promise.text}: due ${when(dueAt, promise.due_time)}.`),
        result.isSample ? jumpButton(id, dueAt) : calendarLink(deal.value.trim(), dueAt, promise.due_time)];
    })];
  });
  return box('article', 'card', form, save);
}

function showReaderResult(data, context) {
  const groups = groupByCustomer(data);
  readerResult.replaceChildren(
    ...data.updates.map(updateCard),
    ...groups.map(group => groupCard(group, context, data.language)),
    ...data.questions.map(question => line(`Question for you: ${question}`)),
    ...data.notes.map(note => line(`Check: ${note}`)),
  );
  if (!groups.length && !data.updates.length) readerResult.prepend(line('Nothing to save was found.'));
  if (data.promises.length || data.updates.length || speakerInput.value !== 'customer') return;
  const mine = element('button', 'I wrote this myself', 'secondary');
  mine.type = 'button';
  mine.addEventListener('click', () => {
    speakerInput.value = 'owner';
    findPromises();
  });
  readerResult.append(line('No clear promises found. Orma read this as your customer’s words.'), mine);
}

exampleInput.addEventListener('change', () => {
  if (!exampleInput.value) return;
  updateInput.value = exampleInput.value;
  customerInput.value = '';
  speakerInput.value = exampleInput.selectedOptions[0].dataset.speaker;
  sampleBox.checked = true;
  findPromises(exampleInput.selectedOptions[0].dataset.person);
});

// Chats and emails are usually the customer's words. After a call or meeting, the owner sums it up.
const usualSpeaker = () => (['call', 'in_person'].includes(sourceInput.value) ? 'owner' : 'customer');
sourceInput.addEventListener('change', () => { speakerInput.value = usualSpeaker(); });
speakerInput.addEventListener('change', () => { speakerChosen = true; });

// Pasted words are usually the customer's; typed words are the owner's own. A choice made by hand wins.
updateInput.addEventListener('beforeinput', event => {
  const { value, selectionStart, selectionEnd } = updateInput;
  const startsNew = !(value.slice(0, selectionStart) + value.slice(selectionEnd)).trim();
  if (speakerChosen || !startsNew || !event.inputType.startsWith('insert')) return;
  speakerInput.value = event.inputType === 'insertFromPaste' ? usualSpeaker() : 'owner';
});

updateInput.addEventListener('paste', () => {
  // A new message replaces one that was already read, so its promises are not found twice.
  if (updateInput.value === lastRead) updateInput.select();
  setTimeout(() => findPromises());
});
readUpdate.addEventListener('click', () => findPromises());

// person: who a made-up example is from, when its text does not say.
async function findPromises(person) {
  if (readUpdate.disabled) return;
  // Hidden in the box itself, so the owner sees exactly what was sent.
  updateInput.value = maskDetails(updateInput.value);
  if (!updateInput.value.trim()) {
    readerResult.textContent = 'Paste or type an update first.';
    updateInput.focus();
    return;
  }
  const known = person && saved.customers.find(customer => customer.name === person);
  const context = { person, customerId: customerInput.value || known?.id, source: sourceInput.value, isSample: sampleBox.checked };
  readUpdate.disabled = true;
  lastRead = updateInput.value;
  readerResult.textContent = 'Reading the update…';
  try {
    showReaderResult(await call('/api/read-update', { customerId: context.customerId, source: context.source, isSample: context.isSample, speaker: speakerInput.value, message: updateInput.value }), context);
    readerResult.scrollIntoView();
  } catch (error) {
    readerResult.textContent = error.message;
  } finally {
    readUpdate.disabled = false;
  }
}

// Turns a button into a recorder and hands the spoken words to onText.
function voiceButton(button, result, { hint, language, onText }) {
  const label = button.textContent;
  let recorder = null;

  async function send(audio) {
    button.disabled = true;
    result.textContent = 'Turning your voice into text…';
    try {
      const response = await fetch(`/api/transcribe?language=${language()}`, { method: 'POST', body: audio });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      result.textContent = '';
      onText(data.text);
    } catch (error) {
      result.textContent = error instanceof TypeError
        ? 'Could not reach Orma. Check your connection and record again.' : error.message;
    } finally {
      button.disabled = false;
    }
  }

  button.addEventListener('click', async () => {
    if (recorder) {
      recorder.stop();
      return;
    }
    button.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported(type));
      const chunks = [];
      recorder = new MediaRecorder(stream, { mimeType });
      // Sarvam accepts up to 30 seconds.
      const timer = setTimeout(() => recorder?.stop(), 28_000);
      recorder.addEventListener('dataavailable', event => chunks.push(event.data));
      recorder.addEventListener('stop', () => {
        clearTimeout(timer);
        for (const track of stream.getTracks()) track.stop();
        recorder = null;
        button.textContent = label;
        send(new Blob(chunks, { type: mimeType }));
      }, { once: true });
      recorder.start();
      button.textContent = 'Stop recording';
      result.textContent = hint;
    } catch {
      recorder = null;
      result.textContent = 'Could not use the microphone. Allow it in your browser, or type instead.';
    } finally {
      button.disabled = false;
    }
  });
}

const voiceResult = $('#voice-result');
voiceButton($('#record'), voiceResult, {
  hint: 'Recording, up to 28 seconds. Say the customer, who will do what, and when. Use made-up names, and leave out phone numbers.',
  language: () => $('#language').value,
  onText(text) {
    const typed = updateInput.value === lastRead ? '' : updateInput.value.trim();
    updateInput.value = [typed, text].filter(Boolean).join('\n');
    speakerInput.value = 'owner';
    voiceResult.textContent = 'Check the details below, especially dates and amounts.';
    findPromises();
  },
});

const [questionInput, askButton, askResult] = ['#question', '#ask', '#ask-result'].map($);
$('#ask-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (askButton.disabled) return;
  questionInput.value = maskDetails(questionInput.value.trim());
  if (!questionInput.value) {
    askResult.textContent = 'Type or say a question first.';
    questionInput.focus();
    return;
  }
  askButton.disabled = true;
  askResult.textContent = 'Checking what you saved…';
  try {
    const { answer, promises } = await call('/api/ask', { question: questionInput.value });
    askResult.replaceChildren(line(answer), ...promises.map(promise => promiseSummary(promise, true)));
  } catch (error) {
    askResult.textContent = error.message;
  } finally {
    askButton.disabled = false;
  }
});
voiceButton($('#ask-voice'), $('#ask-voice-result'), {
  hint: 'Listening, up to 28 seconds. Leave out phone numbers. Sarvam AI may keep recordings and use them to improve its AI.',
  language: () => '',
  onText(text) {
    questionInput.value = text;
    $('#ask-form').requestSubmit();
  },
});

$('#agree-box').addEventListener('change', event => { $('#agree').disabled = !event.target.checked; });
$('#agree').addEventListener('click', async () => {
  try {
    await call('/api/agree', { noticeVersion });
    await start();
  } catch (error) {
    $('#agree-result').textContent = error.message;
  }
});

async function leave(path) {
  try {
    await call(path, {});
    location.replace('/');
  } catch (error) {
    $('#account-result').textContent = error.message;
  }
}
$('#sign-out').addEventListener('click', () => leave('/api/sign-out'));
$('#delete-account').addEventListener('click', () => {
  if (confirm('Delete your account and everything you saved for good? This cannot be undone.')) leave('/api/account/delete');
});

start();
