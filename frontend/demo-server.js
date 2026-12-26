// Stands in for the server in the demo, so the demo shows the real app's own screens. Everything stays in this page and
// disappears on reload. The paths and replies match src/server.js. Status rules come from src/deals.js, shared with the live site.
import { answerAbout } from "./assistant.js";
import { readUpdate } from "./demo-reader.js";
import { workspace } from "./industries.mjs";
import { chatSubject, day, isoDay, livePriorities, nameOf, shortDay } from "./live.mjs";
import { findMemoryRule } from "./memory.mjs";
import { readAmount, rupees } from "../src/amounts.js";
import { dateWarnings, dealStatus, isOpen, matchCustomers, nextPromise } from "../src/deals.js";

const oneDay = 86_400_000;
const same = (one, other) => (one ?? "").trim().toLowerCase() === (other ?? "").trim().toLowerCase();
const first = customer => customer.name?.split(" ")[0] ?? customer.company;
const copy = value => JSON.parse(JSON.stringify(value));

// sample: one of the made-up businesses. business: the visitor's own, starting empty. count: told about each kind of action.
export function startDemo({ sample, business, count = () => {} }) {
  const data = { customers: [], deals: [], promises: [], details: [], steps: [], events: [], answers: [], shares: [], messages: [], scope: [], edits: 0, business: null };
  let made = 0;
  const newId = () => `demo-${++made}`;
  const now = () => new Date().toISOString();
  const find = (list, id, gone) => {
    const item = data[list].find(entry => entry.id === id);
    if (!item) throw new Error(gone ?? "This no longer exists. Go back and try again.");
    return item;
  };
  const log = (customerId, kind, info, text) => data.events.unshift({ customer_id: customerId, kind, info, text, at: now() });
  const customerOf = promise => find("customers", find("deals", promise.deal_id).customer_id);
  function dueAt(date, time, owedBy, customerId) {
    if (!date) return null;
    const contact = owedBy === "customer" && data.details.find(item => item.customer_id === customerId && item.kind === "contact" && item.contact_time)?.contact_time;
    return new Date(`${date}T${time || contact || "09:00"}:00+05:30`).toISOString();
  }

  function addCustomer(name, company) {
    if (data.customers.some(item => same(item.name, name) && same(item.company, company))) throw new Error("You already have a customer with this name and company. Add a surname or company to tell them apart.");
    const customer = { id: newId(), name: name || null, company: company || null, is_sample: true, note: null, drafts_paused: false, created_at: now() };
    data.customers.unshift(customer);
    return customer;
  }
  function addDeal(customerId, title, value, amount) {
    const deal = { id: newId(), customer_id: customerId, title: title || null, value_text: value || null, value_amount: amount ?? null, outcome: null, created_at: now(), last_activity: now() };
    data.deals.unshift(deal);
    return deal;
  }
  function addPromise(deal, { text, owed_by, due_date, due_time, price_text, certainty = "firm", source = "whatsapp", shared = false }) {
    const promise = { id: newId(), deal_id: deal.id, promise_text: text, owed_by, due_at: dueAt(due_date, due_time, owed_by, deal.customer_id), due_time: due_time || null,
      price_text: price_text || null, certainty, source, status: "open", is_sample: true, is_shared: shared, after_id: null, moves: 0 };
    data.promises.push(promise);
    deal.last_activity = now();
    return promise;
  }
  function addDetail(customerId, dealId, { kind, text, date, time, evidence }) {
    const known = data.details.find(item => item.customer_id === customerId && item.kind === kind && same(item.text, text) && !item.resolved_at);
    if (known) return known;
    const detail = { id: newId(), customer_id: customerId, deal_id: kind === "question" ? dealId : null, kind, text, date: date || null, contact_time: time || null, quote: evidence || null,
      resolved_at: null, reply: null, learn: true, draft: null, created_at: now() };
    data.details.unshift(detail);
    log(customerId, "detail", kind, text);
    return detail;
  }
  function saveBusiness(profile) {
    data.business = profile;
    const lines = [["What services do you offer?", profile.services], ["Where do you work?", profile.area], ["What are your business hours?", profile.hours]];
    data.answers = [...lines.filter(([, answer]) => answer).map(([question, answer]) => ({ id: newId(), question, answer, source: "profile" })), ...data.answers.filter(item => item.source !== "profile")];
  }
  function setScope(deal, item, state) {
    const known = data.scope.find(part => part.deal_id === deal.id && same(part.item, item));
    if ((known?.state ?? null) === state) return;
    log(deal.customer_id, "scope", `${known?.state ?? ""}/${state ?? ""}`, item);
    if (!state) data.scope = data.scope.filter(part => part !== known);
    else if (known) known.state = state;
    else data.scope.push({ deal_id: deal.id, item, state });
  }
  function setOutcome(deal, outcome) {
    const open = data.promises.filter(promise => promise.deal_id === deal.id && isOpen(promise));
    if (outcome === "won" && open.length) throw new Error(`“${open[0].promise_text}” is still open. Mark it as done first, then finish the deal.`);
    if (outcome === "lost") for (const promise of open) promise.status = "closed";
    deal.outcome = outcome === "open" ? null : outcome;
    deal.last_activity = now();
    log(deal.customer_id, "deal", outcome, deal.title ?? "Untitled deal");
  }
  // A promise that waited for this one is planned again.
  const release = id => {
    for (const promise of data.promises.filter(item => item.after_id === id && item.status === "due")) {
      promise.status = "open";
      data.steps = data.steps.filter(step => step.promise_id !== promise.id);
    }
  };

  function overview() {
    const promises = data.promises.map(promise => {
      const deal = find("deals", promise.deal_id), after = data.promises.find(item => item.id === promise.after_id);
      return { ...promise, customer_id: deal.customer_id, customer_name: nameOf(find("customers", deal.customer_id)), deal_title: deal.title, date_changes: promise.moves,
        after_text: after?.promise_text ?? null, after_status: after?.status ?? null, after_due: after?.due_at ?? null, after_owed_by: after?.owed_by ?? null };
    }).sort((one, other) => isOpen(other) - isOpen(one) || (one.due_at ?? "9").localeCompare(other.due_at ?? "9"));
    const own = id => promises.filter(promise => promise.customer_id === id);
    const history = id => {
      const theirs = own(id).filter(promise => promise.owed_by === "customer");
      const counts = { kept_on_time: 0, kept_late: 0, date_changes: theirs.reduce((sum, promise) => sum + promise.moves, 0), cancelled: theirs.filter(promise => promise.status === "closed").length };
      for (const promise of theirs) if (promise.status === "kept") counts[promise.due_at && isoDay(promise.kept_at) > isoDay(promise.due_at) ? "kept_late" : "kept_on_time"]++;
      return counts;
    };
    const steps = data.steps.map(step => {
      const promise = promises.find(item => item.id === step.promise_id);
      return { ...step, customer_id: promise.customer_id, customer_name: promise.customer_name, deal_title: promise.deal_title, promise_text: promise.promise_text, owed_by: promise.owed_by,
        due_time: promise.due_time, due_at: promise.due_at, is_sample: true, history: history(promise.customer_id), status: promise.status };
    }).filter(step => step.status === "due");
    const messages = data.messages.filter(message => !message.handled);
    return copy({
      customers: data.customers.map(customer => {
        const details = data.details.filter(detail => detail.customer_id === customer.id);
        return { ...customer, details, history: history(customer.id), warnings: dateWarnings(own(customer.id), details) };
      }),
      deals: data.deals.map(deal => {
        const theirs = promises.filter(promise => promise.deal_id === deal.id);
        return { ...deal, ...dealStatus(deal, { promises: theirs, steps, details: data.details.filter(detail => detail.customer_id === deal.customer_id), messages: messages.filter(message => message.deal_id === deal.id) }),
          scope: data.scope.filter(part => part.deal_id === deal.id), share: data.shares.find(share => share.deal_id === deal.id) ?? null, next: nextPromise(theirs), open_promises: theirs.filter(isOpen).length };
      }),
      promises, nextSteps: steps, business: data.business, answers: data.answers, messages, reviews: [], style_edits: data.edits,
      changes: data.events.filter(event => ["moved", "closed", "scope"].includes(event.kind) && event.info !== "/included"),
      lessons: [], habits: { removed: [], missed: [], wording: [] },
    });
  }

  // What the real app's AI would suggest once a date arrives, from fixed words.
  function planStep(promise, again) {
    const customer = customerOf(promise), due = day(promise.due_at);
    const before = data.promises.find(item => item.id === promise.after_id);
    const step = { id: newId(), promise_id: promise.id, action: "ask_owner", action_text: promise.promise_text, message: null, reason: "", decided_for: promise.due_at, check_at: null, sent_at: null, created_at: now() };
    if (before && before.status !== "kept") Object.assign(step, { action_text: `On hold. First: ${before.promise_text}`, reason: `You linked this to “${before.promise_text}”, which is not done yet.` });
    else if (promise.owed_by !== "customer") step.reason = `You promised this for ${due}.`;
    else if (customer.drafts_paused) step.reason = "You paused the assistant for this customer, so there is no draft.";
    else {
      const thing = promise.promise_text.charAt(0).toLowerCase() + promise.promise_text.slice(1).replace(/[.!?]+$/, "");
      step.action = "follow_up";
      step.action_text = `Follow up with ${first(customer)}`;
      step.reason = again ? `You asked ${first(customer)} about this before, and there is no reply yet.` : `${first(customer)} agreed to this for ${due}, and it is not marked as done.`;
      step.message = again ? `Hi ${first(customer)}, checking once more about this: “${thing}”. Has the date changed? A new date is fine too.` : `Hi ${first(customer)}, a quick reminder about this: “${thing}”. Is it still on for today?`;
    }
    data.steps = [...data.steps.filter(item => item.promise_id !== promise.id), step];
    promise.status = "due";
    return step;
  }

  function sharePage(token) {
    const share = data.shares.find(item => item.token === token);
    if (!share) throw new Error("This page is no longer shared.");
    const deal = find("deals", share.deal_id), customer = find("customers", deal.customer_id);
    const frame = { owner: data.business.owner, business: data.business.name };
    if (share.paused) return { share, deal, page: { ...frame, paused: true } };
    return { share, deal, page: copy({ ...frame, customer: first(customer), title: deal.title, value_text: deal.value_text,
      promises: data.promises.filter(promise => promise.deal_id === deal.id && promise.is_shared && promise.status !== "closed").map(promise => ({ id: promise.id, text: promise.promise_text, owed_by: promise.owed_by, due_at: promise.due_at, due_time: promise.due_time, status: promise.status })),
      messages: data.messages.filter(message => message.deal_id === deal.id && message.kind !== "report").map(message => ({ ...message, seen: message.handled })) }) };
  }

  function ask({ question, about }) {
    const saved = overview(), today = isoDay(Date.now());
    const subject = about && chatSubject(saved, about);
    const words = event => ({ moved: `New date for “${event.text}”`, closed: `No longer needed: ${event.text}`, scope: `Part of the work changed: ${event.text}`, promise: `Promised: ${event.text}`, kept: `Done: ${event.text}`, detail: `Noted: ${event.text}` }[event.kind]);
    const items = saved.customers.map(customer => ({ id: customer.id, name: nameOf(customer), question: customer.details.find(detail => detail.kind === "question" && !detail.resolved_at)?.text ?? "",
      tasks: saved.promises.filter(promise => promise.customer_id === customer.id && (!about?.dealId || promise.deal_id === about.dealId)).map(promise => [promise.promise_text, promise.due_at ? isoDay(promise.due_at) : "", promise.owed_by === "customer", promise.is_shared, isOpen(promise) ? null : promise.status, promise.after_text]),
      log: data.events.filter(event => event.customer_id === customer.id && words(event)).map(event => `${shortDay(event.at)} · ${words(event)}`) }));
    const rows = livePriorities(saved, today).filter(row => !subject || row[subject.field] === subject.id);
    const customerId = subject && (about.customerId ?? saved.deals.find(deal => deal.id === about.dealId)?.customer_id ?? saved.promises.find(promise => promise.id === about.promiseId)?.customer_id);
    const { summary, lines = [] } = answerAbout(question, { items, rows, record: items.find(item => item.id === customerId), task: subject?.kind === "promise" ? subject.label : null, today, date: value => shortDay(`${value}T12:00:00+05:30`) });
    return { answer: summary, lines, promises: [] };
  }

  const routes = {
    "/api/overview": overview,
    "/api/customers/events": (_, query) => ({ events: copy(data.events.filter(event => event.customer_id === query.get("id"))) }),
    "/api/read-update": body => readUpdate(body, overview(), isoDay(Date.now())),
    "/api/ask": ask,
    "/api/confirm": body => {
      if (!body.customerId && !body.person && !body.company) throw new Error("Add the customer’s name or company first.");
      const matches = body.customerId ? [find("customers", body.customerId)] : matchCustomers(data.customers, { name: body.person, company: body.company });
      if (matches.length > 1) throw new Error("You have more than one customer with this name. Add their company to tell them apart.");
      const customer = matches[0] ?? addCustomer(body.person, body.company);
      if (body.company) customer.company ??= body.company;
      const { promises = [], details = [], scope = [], links = [], deal: title, value, outcome } = body;
      let deal = null;
      if (title || value || outcome || promises.length || scope.length || details.some(detail => detail.kind === "question")) {
        const open = data.deals.filter(item => item.customer_id === customer.id && (!item.outcome || item.outcome === "accepted"));
        deal = title ? open.find(item => same(item.title, title)) ?? open.find(item => !item.title) : open[0];
        deal ??= addDeal(customer.id, title);
        deal.title ??= title || null;
      }
      const ids = new Map();
      const saved = promises.map(item => {
        const promise = addPromise(deal, { ...item, source: body.source });
        ids.set(item.ref, promise.id);
        log(customer.id, "promise", promise.owed_by, promise.promise_text);
        return { id: promise.id, dueAt: promise.due_at };
      });
      for (const { promise, after } of links) routes["/api/promises/link"]({ promiseId: ids.get(promise) ?? promise, afterId: ids.get(after) ?? after });
      for (const part of scope) setScope(deal, part.item, part.state);
      for (const detail of details) addDetail(customer.id, deal?.id, detail);
      if (value) Object.assign(deal, { value_text: value, value_amount: body.amount ?? null });
      if (outcome) setOutcome(deal, outcome);
      return { customerId: customer.id, dealId: deal?.id ?? null, isSample: true, promises: saved };
    },
    "/api/customers/add": ({ customerId, person, company, deal, value, amount }) => {
      const customer = customerId ? find("customers", customerId, "This customer no longer exists. Choose again.") : addCustomer(person, company);
      if (company) customer.company ??= company;
      if (!deal) return { customerId: customer.id, dealId: null };
      if (data.deals.some(item => item.customer_id === customer.id && same(item.title, deal) && (!item.outcome || item.outcome === "accepted"))) throw new Error(`They already have an open deal called “${deal}”.`);
      return { customerId: customer.id, dealId: addDeal(customer.id, deal, value, amount).id };
    },
    "/api/customers/save": ({ customerId, person, company }) => {
      if (!person && !company) throw new Error("Add their name or company first.");
      if (data.customers.some(item => item.id !== customerId && same(item.name, person) && same(item.company, company))) throw new Error("You already have a customer with this name and company. Add a surname or company to tell them apart.");
      Object.assign(find("customers", customerId), { name: person || null, company: company || null });
    },
    "/api/customers/note": ({ customerId, note }) => { find("customers", customerId).note = note || null; },
    "/api/customers/pause": ({ customerId, paused }) => { find("customers", customerId).drafts_paused = paused; },
    "/api/customers/delete": ({ customerId }) => {
      const deals = data.deals.filter(deal => deal.customer_id === customerId).map(deal => deal.id);
      const promises = data.promises.filter(promise => deals.includes(promise.deal_id)).map(promise => promise.id);
      data.steps = data.steps.filter(step => !promises.includes(step.promise_id));
      for (const list of ["promises", "deals", "shares", "messages", "scope"]) data[list] = data[list].filter(item => !deals.includes(list === "deals" ? item.id : item.deal_id));
      for (const list of ["customers", "details", "events"]) data[list] = data[list].filter(item => (list === "customers" ? item.id : item.customer_id) !== customerId);
    },
    "/api/deals/outcome": ({ dealId, outcome }) => setOutcome(find("deals", dealId), outcome),
    "/api/deals/save": ({ dealId, title, value, amount }) => { Object.assign(find("deals", dealId), { title: title || null, value_text: value || null, value_amount: amount ?? null }); },
    "/api/deals/scope": ({ dealId, item, state }) => setScope(find("deals", dealId), item, state),
    "/api/details/save": body => {
      if (!body.detailId) return void addDetail(body.customerId, data.deals.find(deal => deal.customer_id === body.customerId)?.id ?? null, body);
      Object.assign(find("details", body.detailId), { text: body.text, date: body.date, contact_time: body.time });
    },
    "/api/details/delete": ({ detailId }) => { data.details = data.details.filter(detail => detail.id !== detailId); },
    "/api/details/draft": ({ detailId }) => {
      const detail = find("details", detailId);
      const said = [...data.details.filter(item => item.reply && item.learn).map(item => ({ id: item.id, question: item.text, answer: item.reply })), ...data.answers];
      const words = text => [...new Set(text.toLowerCase().match(/\p{L}{4,}/gu) ?? [])];
      const asked = words(detail.text);
      const close = said.find(item => { const shared = words(item.question).filter(word => asked.includes(word)).length; return shared >= 2 && shared / Math.max(1, Math.min(asked.length, words(item.question).length)) >= 0.6; });
      const match = findMemoryRule(detail.text, said) ?? close;
      return { ...(detail.draft = match ? { status: "ready", text: match.answer, from: [match.id], one_off: false } : { status: "none" }) };
    },
    "/api/details/answered": ({ detailId, reply }) => {
      const detail = find("details", detailId);
      Object.assign(detail, { reply: reply.trim() || null, resolved_at: now() });
      for (const other of data.details) if (!other.resolved_at) other.draft = null;
      log(detail.customer_id, "answered", detail.reply, detail.text);
    },
    "/api/details/learn": ({ detailId, learn }) => { find("details", detailId).learn = learn; },
    "/api/answers/save": ({ id, question, answer }) => { if (id) Object.assign(find("answers", id), { question, answer }); else data.answers.push({ id: newId(), question, answer, source: "owner" }); },
    "/api/answers/delete": ({ id }) => { data.answers = data.answers.filter(item => item.id !== id); },
    "/api/business/save": saveBusiness,
    "/api/lessons/forget": () => { data.edits = 0; },
    "/api/messages/handled": ({ messageId, reply }) => { Object.assign(find("messages", messageId), { handled: true, reply: reply || null }); },
    "/api/next-steps/sent": ({ stepId, message }) => {
      const step = find("steps", stepId, "This next step has changed. Refresh the list."), promise = find("promises", step.promise_id);
      if (message.trim() && message.trim() !== step.message) { data.edits++; step.message = message.trim(); }
      Object.assign(step, { sent_at: now(), check_at: new Date(Math.max(Date.now(), +new Date(step.decided_for)) + 2 * oneDay).toISOString() });
      log(customerOf(promise).id, "sent", null, step.message);
      return { checkAt: step.check_at };
    },
    "/api/promises/result": ({ promiseId, result, dueDate, dueTime }) => {
      const promise = find("promises", promiseId), customer = customerOf(promise);
      if (!isOpen(promise)) throw new Error("This promise is already finished or no longer exists.");
      find("deals", promise.deal_id).last_activity = now();
      if (result === "moved") {
        const before = promise.due_at;
        Object.assign(promise, { due_at: dueAt(dueDate, dueTime, promise.owed_by, customer.id), due_time: dueTime || null, status: "open" });
        data.steps = data.steps.filter(step => step.promise_id !== promise.id);
        if (!before || isoDay(before) !== dueDate) { if (before) promise.moves++; log(customer.id, "moved", `${before ? isoDay(before) : ""}/${dueDate}`, promise.promise_text); }
        return { dueAt: promise.due_at };
      }
      Object.assign(promise, { before: promise.status, status: result, kept_at: now() });
      log(customer.id, result, null, promise.promise_text);
      release(promise.id);
      return { dueAt: null };
    },
    "/api/promises/undo": ({ promiseId }) => {
      const promise = find("promises", promiseId);
      if (!promise.before || isOpen(promise) || ["won", "lost"].includes(find("deals", promise.deal_id).outcome)) throw new Error("This can no longer be undone.");
      data.events.splice(data.events.findIndex(event => event.kind === promise.status && event.text === promise.promise_text), 1);
      Object.assign(promise, { status: promise.before, before: null });
      release(promise.id);
    },
    "/api/promises/share": ({ promiseId, shared }) => { find("promises", promiseId).is_shared = shared; },
    "/api/promises/link": ({ promiseId, afterId }) => {
      for (let next = data.promises.find(item => item.id === afterId); next; next = data.promises.find(item => item.id === next.after_id)) if (next.id === promiseId) throw new Error("These two promises would wait for each other. Choose a different one.");
      const promise = find("promises", promiseId);
      Object.assign(promise, { after_id: afterId, status: "open" });
      data.steps = data.steps.filter(step => step.promise_id !== promiseId);
    },
    "/api/promises/delete": ({ promiseId }) => {
      release(promiseId);
      data.steps = data.steps.filter(step => step.promise_id !== promiseId);
      data.promises = data.promises.filter(promise => promise.id !== promiseId);
      for (const promise of data.promises) if (promise.after_id === promiseId) promise.after_id = null;
    },
    "/api/samples/jump": ({ promiseId }) => {
      const promise = find("promises", promiseId), step = data.steps.find(item => item.promise_id === promiseId);
      const pretendDate = step?.check_at ?? promise.due_at;
      planStep(promise, Boolean(step?.sent_at)).decided_for = pretendDate;
      return { pretendDate };
    },
    "/api/shares/change": ({ dealId, action }) => {
      const share = data.shares.find(item => item.deal_id === dealId);
      if (action === "on" && !share) data.shares.push({ deal_id: dealId, token: newId(), paused: false });
      else if (action === "stop") { data.shares = data.shares.filter(item => item !== share); data.messages = data.messages.filter(message => message.deal_id !== dealId); }
      else if (share) share.paused = action === "pause";
    },
    "/api/shared": (body, query) => {
      const token = body?.token ?? query.get("token"), { share, deal, page } = sharePage(token);
      if (!body) return page;
      if (page.paused) throw new Error("This page is paused. Please contact the business directly.");
      const { kind, promiseId = null, text = null, newDate = null } = body;
      if (["accept", "decline"].includes(kind)) {
        if (!page.value_text && !page.promises.length) throw new Error("There is nothing to agree to yet. Send a message instead.");
        data.messages = data.messages.filter(message => message.handled || message.deal_id !== deal.id || !["accept", "decline"].includes(message.kind));
      }
      data.messages.unshift({ id: newId(), kind, promise_id: promiseId, text, new_date: newDate, created_at: now(), deal_id: deal.id, customer_id: deal.customer_id, promise_text: data.promises.find(promise => promise.id === promiseId)?.promise_text ?? null, reply: null, handled: false });
      log(deal.customer_id, "page", kind, text ?? "");
      if (kind === "report") share.paused = true;
      return sharePage(token).page;
    },
  };

  if (sample) {
    const start = workspace(sample, isoDay(Date.now()));
    saveBusiness({ owner: sample.owner, name: sample.business, industry: sample.name, services: sample.jobs.join(", "), area: "", hours: sample.hours });
    data.answers.push(...start.rules.slice(1).map(({ question, answer }) => ({ id: newId(), question, answer, source: "owner" })));
    for (const record of [...start.records].reverse()) {
      const customer = addCustomer(record.name, record.company), amount = readAmount(record.price);
      customer.note = record.note || null;
      const deal = addDeal(customer.id, record.job, rupees(amount), amount);
      const promises = record.tasks.map(([text, date, theirs, shared]) => addPromise(deal, { text, owed_by: theirs ? "customer" : "owner", due_date: theirs ? isoDay(Date.now()) : date, shared }));
      record.tasks.forEach((task, index) => { promises[index].after_id = promises[record.tasks.findIndex(other => other[0] === task[5])]?.id ?? null; });
      for (const promise of promises) log(customer.id, "promise", promise.owed_by, promise.promise_text);
      // Due today, so the demo opens with a follow-up already drafted.
      for (const promise of promises) if (promise.owed_by === "customer") planStep(promise);
      if (record.question) addDetail(customer.id, deal.id, { kind: "question", text: record.question });
    }
  } else saveBusiness(business);

  const actions = { "/api/read-update": "read update", "/api/confirm": "saved update", "/api/customers/add": "added customer", "/api/promises/result": "updated promise", "/api/ask": "asked question", "/api/shares/change": "shared page", "/api/details/answered": "answered question" };
  return async (path, body) => {
    const [route, query] = path.split("?");
    if (!Object.hasOwn(routes, route)) throw new Error("This is not part of the demo.");
    const reply = await routes[route](body && copy(body), new URLSearchParams(query));
    if (actions[route]) count(actions[route]);
    return reply ?? {};
  };
}
