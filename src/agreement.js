// What a message changes about an agreement: which promise waits for which, and what is part of the work.
// No AI here. These rules check what the Reader returned before the owner sees it.
export const scopeStates = ['included', 'on_hold', 'dropped'];

export const scopeRules = [
  'scope: parts of the customer’s order that this message clearly adds, brings back, puts on hold or drops. A part is a product, room or service, such as “Wardrobes”, never a task, a design, a quote, a payment or a date. included: they want it. on_hold: not now, maybe later. dropped: they no longer want it. “Let’s leave the loft for now” is on_hold; “Skip the loft” is dropped; “Add the loft too” is included. Liking, asking about, or having doubts about a part is not a change.',
  'item is the name of the part in at most four words, in the language of the message, starting with a capital letter. If it is already in that customer’s saved scope, return that name exactly. When a whole order is agreed or priced, return each part they name as included.',
];

export const linkRules = [
  'ref: number the promises and requests together as N1, N2, N3, with no repeats.',
  'link: only when the message itself says that one action comes before or after another one, such as “after that”, “once she pays”, “before that” or “then I will”. to is the ref of the other promise, request or saved promise. after: this action can start only when the other one is done. before: this action must be done before the other one. words is the exact short quote that says so. Two actions in one message, or two dates, are not a link. Otherwise link is null.',
  'Words such as “after that” or “before that” are not a date: leave date_text and due_date null, and do not ask for the date.',
];

export const requestRules = [
  'requests: things the customer asks the owner to do that the owner has not agreed to in this message, such as “Can you send the revised quote?”, “Please call my partner” or “Fix the drawer too”, also when the owner reports it: “Meera asked for a quote by Friday” is the request “Send a quote”, due Friday. A request is a task the owner can carry out and finish. text is the task as the owner would do it, such as “Send the revised quote”, following the same rules as a promise’s text, date and price fields. If the owner already agreed to it, it is a promise instead.',
  'Asking for something to be prepared and sent, such as a quote, estimate, invoice, sample or design, is a request, with its date. Asking only “How much is it?” is not.',
  'Words that tell Orma, the app, to write something, such as “please draft a reply” at the end of the owner’s note, are not an item of any kind. Leave them out.',
  'Asking for information, a price, a discount, a date, or whether something is possible is not a request; it belongs in customer_asked. Never return the same words in both.',
];

const plain = text => (text ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

// “Wardrobe” and “Wardrobes” are one part of the work.
const partKey = text => plain(text).replace(/(?<=[a-z]{3})s$/, '');

const dayBefore = date => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

// Keeps a link only when its words are in the message, both promises exist and are about one customer, and it makes no circle.
// saved: open promises as { ref, id, text, due, customerId }. "Before that" also gives a deadline when the other has a date.
export function checkLinks(promises, saved, contains, today) {
  const all = new Map(saved.map(promise => [promise.ref, { ...promise, key: promise.id }]));
  for (const promise of promises) all.set(promise.ref, { key: promise.ref, text: promise.text, due: promise.due_date, customerId: promise.customerId, person: promise.person, company: promise.company });
  const waits = new Map(); // key -> keys it waits for
  const reaches = (from, to) => from === to || (waits.get(from) ?? []).some(next => reaches(next, to));
  for (const promise of promises) {
    const { link } = promise;
    promise.link = null;
    const own = all.get(promise.ref);
    const other = link && all.get(link.to);
    if (!other || other === own || !['before', 'after'].includes(link.relation) || !link.words?.trim() || !contains(link.words)) continue;
    const same = own.customerId || other.customerId ? own.customerId === other.customerId : own.person === other.person && own.company === other.company;
    const [waiting, first] = link.relation === 'after' ? [own.key, other.key] : [other.key, own.key];
    if (!same || reaches(first, waiting)) continue;
    waits.set(waiting, [...(waits.get(waiting) ?? []), first]);
    promise.link = { to: other.key, relation: link.relation, words: link.words.trim(), text: other.text, dated: false };
    if (link.relation === 'before' && !promise.due_date && other.due && other.due >= today) {
      promise.due_date = dayBefore(other.due) < today ? other.due : dayBefore(other.due);
      promise.link.dated = true;
    }
  }
}

// Keeps real changes only, each with what was saved before. known: that customer's saved scope.
export function checkScope(items, scopeOf, contains) {
  const seen = new Set();
  return (items ?? []).flatMap(entry => {
    const item = entry.item?.trim().slice(0, 60);
    if (!item || !scopeStates.includes(entry.state) || !entry.evidence?.trim() || !contains(entry.evidence)) return [];
    const saved = scopeOf(entry).find(part => partKey(part.item) === partKey(item));
    const key = `${entry.customerId ?? plain(entry.person)}:${partKey(item)}`;
    if (seen.has(key) || saved?.state === entry.state) return [];
    seen.add(key);
    return [{ ...entry, item: saved?.item ?? item, before: saved?.state ?? null }];
  });
}
