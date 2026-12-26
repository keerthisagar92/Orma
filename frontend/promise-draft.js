const weekdayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const dateAtEnd = /\s+(?:(?:on|by)\s+)?(\d{4}-\d{2}-\d{2}|today|tomorrow|(?:next\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))$/i;
const personName = "[\\p{L}][\\p{L}'’-]*(?:\\s+[\\p{L}][\\p{L}'’-]*){0,2}";
const recipientAtEnd = new RegExp(`\\s+to\\s+(${personName})$`, "iu");
const customerPromise = new RegExp(`^(${personName}?)(?:\\s+from\\s+(${personName}))?\\s+(?:promised to|will|agreed to)\\s+(.+)$`, "iu");

// “Meera asked for a quote” and “I promised Meera a quote” both leave the owner with something to send.
// Only things that can be sent count after “wants”, so “Meera wants a matte finish” stays a note.
const sendable = "(?:quote|quotation|estimate|invoice|bill|proposal|contract|catalogue|brochure|price list|samples?|designs?|drawings?|photos?|pictures|mockups?|menu|itinerary|report)";
const customerAsked = new RegExp(`^(${personName}?)(?:\\s+from\\s+(${personName}))?\\s+(?:has\\s+)?(?:asked\\s+(?:me\\s+|us\\s+)?for|wants|needs|requested|is asking for)\\s+(.*\\b${sendable}\\b.*)$`, "iu");
const ownerPromised = new RegExp(`^i(?:\\s+have)?\\s+promised\\s+(${personName}?)\\s+((?:a|an|the|some|her|his|their)\\s+.+)$`, "iu");
const isSendable = new RegExp(`\\b${sendable}\\b`, "i");

// Takes out words meant for Orma, such as “please draft a reply”, so they never become part of a promise or hide its date.
export function leaveOutRequests(note) {
  const ask = "(?:please|pls|kindly|can you|could you)\\s+";
  const request = `(?:draft|write|compose|prepare)\\s+(?:me\\s+)?(?:(?:a|an|the|my)\\s+)?(?:quick\\s+|short\\s+)?(?:reply|response|message|email|follow[- ]?up)(?:\\s+(?:to|for)\\s+(?:her|him|them|me|${personName}))?(?:\\s+(?:please|pls))?`;
  const text = note.replace(new RegExp(`(?:(?:^|[.,;!?\\n])\\s*(?:(?:and|then|also)\\s+)?(?:${ask})?|\\s+(?:and|then)\\s+${ask})${request}\\s*(?=[.,;!?\\n]|$)`, "giu"), "");
  return text === note ? { text: note, left: false } : { text: text.replace(/^[\s.,;!?]+|[\s,;]+$/g, ""), left: true };
}

export function localDate(day) {
  const pad = value => String(value).padStart(2, "0");
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

function resolveDate(phrase, referenceDate) {
  if (!phrase) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(phrase)) {
    const day = new Date(phrase + "T12:00");
    return Number.isFinite(day.getTime()) && localDate(day) === phrase ? phrase : "";
  }
  const day = new Date(referenceDate + "T12:00");
  const [firstWord, secondWord] = phrase.toLowerCase().split(/\s+/);
  const weekday = weekdayNames.indexOf(secondWord || firstWord);
  let offset = firstWord === "tomorrow" ? 1 : 0;
  if (weekday >= 0) {
    offset = (weekday - day.getDay() + 7) % 7;
    if (firstWord === "next" && offset === 0) offset = 7;
  }
  day.setDate(day.getDate() + offset);
  return localDate(day);
}

const monthNames = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const months = `(?:${monthNames.map(name => `${name}|${name.slice(0, 3)}`).join("|")})`;
const dayWords = `\\d{4}-\\d{2}-\\d{2}|day after tomorrow|today|tonight|tomorrow|next week|in \\d{1,2} days?|(?:next\\s+)?(?:${weekdayNames.join("|")})|\\d{1,2}(?:st|nd|rd|th)?\\s+${months}(?:\\s+\\d{4})?|${months}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?`;
const clockWords = "(?:at|by|after|before)\\s+(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)";
const dateInside = new RegExp(`(?:^|\\s+)(?:(?:on|by|before|until|this)\\s+)?(?:the\\s+)?(${dayWords})(?=$|[\\s,.;!?])`, "i");

// Finds a date and time anywhere in a sentence. Returns the sentence without them, and nulls when there are none.
export function findDate(text, referenceDate) {
  const [found, words] = text.match(dateInside) ?? [];
  let rest = found ? text.replace(found, "") : text;
  const time = rest.match(new RegExp(`(?:^|\\s+)${clockWords}\\b`, "i"));
  if (time) rest = rest.replace(time[0], "");
  const hour = time && Number(time[1]) % 12 + (time[3].toLowerCase() === "pm" ? 12 : 0);
  return { words: words ?? null, date: words ? dayOf(words.toLowerCase(), referenceDate) || null : null, rest: rest.replace(/^[\s,]+|[\s,]+$/g, ""),
    time: time ? `${String(hour).padStart(2, "0")}:${time[2] ?? "00"}` : null };
}
function dayOf(words, referenceDate) {
  const day = new Date(referenceDate + "T12:00");
  const ahead = { tonight: 0, "day after tomorrow": 2, "next week": 7 }[words] ?? words.match(/^in (\d+)/)?.[1];
  if (ahead !== undefined) {
    day.setDate(day.getDate() + Number(ahead));
    return localDate(day);
  }
  const month = monthNames.findIndex(name => new RegExp(`\\b(?:${name}|${name.slice(0, 3)})\\b`).test(words));
  if (month < 0) return resolveDate(words, referenceDate);
  const [date, year] = [words.match(/\b\d{1,2}(?=st|nd|rd|th|\b)/), words.match(/\b\d{4}\b/)];
  const pad = value => String(value).padStart(2, "0"), iso = number => `${number}-${pad(month + 1)}-${pad(date[0])}`;
  // Without a year, a day that has passed means next year.
  const chosen = year ? iso(year[0]) : iso(day.getFullYear()) < referenceDate ? iso(day.getFullYear() + 1) : iso(day.getFullYear());
  return resolveDate(chosen, referenceDate);
}

export const capitalized = value => value.replace(/(^|\s)(\p{L})/gu, (_, space, letter) => space + letter.toUpperCase());

const irregular = { send: "sent", pay: "paid", give: "gave", get: "got", make: "made", do: "did", choose: "chose", bring: "brought", meet: "met" };
const pastOf = verb => irregular[verb] ?? (verb.endsWith("e") ? verb + "d" : /[^aeiou]y$/.test(verb) ? verb.slice(0, -1) + "ied" : verb + "ed");
const handover = ["send", "share", "supply"];
const finished = ["done", "finished", "completed", "received"];
const smallWords = ["a", "an", "the", "to", "for", "of", "and", "with"];
const wordsOf = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

// Sorts out messages that are not promises. Returns null for a promise, or the customer the news is about and the
// saved promise it finishes, each -1 when not clear. The owner confirms before anything changes.
// shortcut: simple English rules, and a message with both news and a promise is read as a promise; the live app's AI reads both.
export function readNews(note, customers) {
  const sentence = note.trim().replace(/[.!?]+$/, "");
  if (customerAsked.test(sentence) || ownerPromised.test(sentence)) return null;
  if (!customers.length || /\b(?:will|shall|promised to|agreed to|going to)\b|['’]ll\b/i.test(note)) return null;
  const words = wordsOf(note);
  const named = customers.flatMap((customer, index) => words.includes(wordsOf(customer.name)[0]) ? [index] : []);
  const past = words.some(word => finished.includes(word) || Object.values(irregular).includes(word) || /[^e]ed$/.test(word));
  if (!past && !named.some(index => wordsOf(customers[index].name)[0] === words[0])) return null;
  const undone = /\b(?:not|never)\b|n['’]t\b/i.test(note);
  const matches = undone ? [] : (named.length ? named : customers.map((_, index) => index)).flatMap(customer => customers[customer].tasks.flatMap((task, index) => {
    const [verb, ...rest] = wordsOf(task[0]);
    const verbs = handover.includes(verb) ? handover : [verb];
    const happened = finished.some(word => words.includes(word)) || verbs.some(word => words.includes(pastOf(word)));
    return !task[4] && happened && rest.every(word => smallWords.includes(word) || words.includes(word)) ? [{ customer, task: index }] : [];
  }));
  return matches.length === 1 ? matches[0] : { customer: named.length === 1 ? named[0] : -1, task: -1 };
}

export function draftPromise(note, referenceDate) {
  const sentence = note.trim().replace(/[.!?]+$/, "");
  const due = sentence.match(dateAtEnd);
  const statement = sentence.slice(0, due?.index ?? sentence.length);
  const [wanted, given] = [statement.match(customerAsked), statement.match(ownerPromised)];
  if (wanted || given) {
    const thing = (wanted?.[3] ?? given[2]).replace(/^(?:her|his|their)\s+/i, "the ");
    return { name: capitalized((wanted ?? given)[1]), company: capitalized(wanted?.[2] ?? ""), job: "", price: "", ...(wanted && { asked: true }),
      tasks: [[(isSendable.test(thing) ? "Send " : "Give ") + thing, resolveDate(due?.[1], referenceDate), false, false]], log: [] };
  }
  const owner = statement.match(/^i\s+(?:promised to|will|agreed to)\s+(.+)$/i);
  const customer = !owner && statement.match(customerPromise);
  const recipient = owner?.[1].match(recipientAtEnd);
  const action = owner ? owner[1].slice(0, recipient?.index ?? owner[1].length) : customer?.[3] ?? statement;
  return {
    name: capitalized(recipient?.[1] ?? customer?.[1] ?? ""),
    company: capitalized(customer?.[2] ?? ""),
    job: "",
    price: "",
    tasks: [[action.charAt(0).toUpperCase() + action.slice(1), resolveDate(due?.[1], referenceDate), Boolean(customer), false]],
    log: []
  };
}

// Reads “add a new customer Rohan from Lotus Cafe” or “let’s start a deal with Meera for a kitchen”.
// Returns what to fill in the Add form, or null when the message is anything else. The owner checks it before saving.
// shortcut: simple English, and the whole message must be the request; anything more is read as an update.
const nameWord = "(?!(?:a|an|the|to|on|by|in|at|of|for|from|with|about|and|or|as|is|was|has|had|who|that|this|my|me|wants|needs|said|asked|called|named)(?!\\p{L}))\\p{L}[\\p{L}\\p{M}'’.-]*";
const who = `(?<name>${nameWord}(?:\\s+${nameWord}){0,2})`;
const company = "(?:,?\\s+(?:from|at|of)\\s+(?<company>.{1,60}))?";
const lead = "^(?:(?:please|can you|could you|i (?:want|need) to|i['’]d like to|let['’]?s|let us)\\s+)*";
const client = "(?:new\\s+)?(?:customer|client)";
const deal = "(?:new\\s+)?(?<deal>deal)(?:\\s+(?:with|for)\\s+" + who + ")?(?:\\s+(?:for|about)\\s+(?:(?:a|an|the|her|his|their)\\s+)?(?<title>.{1,60}))?$";
const addRequests = [
  `${lead}(?:add|create|save|make)\\s+(?:an?\\s+|my\\s+)?${client}(?:\\s+record)?(?:\\s*:)?(?:\\s+(?:called|named|for))?(?:\\s+${who})?${company}$`,
  `${lead}(?:add|save)\\s+${who}${company}\\s+as\\s+(?:an?\\s+|my\\s+)?${client}$`,
  `^${who}\\s+is\\s+(?:a|my)\\s+new\\s+(?:customer|client)${company}$`,
  `${lead}(?:start|open|create|begin|add|make)\\s+(?:a\\s+|another\\s+)?${deal}`,
].map(pattern => new RegExp(pattern, "iu"));
const bareRequests = [`^new\\s+(?:customer|client)(?:\\s*:)?\\s+${who}${company}$`, `^${deal.replace("(?:new\\s+)?", "new\\s+")}`].map(pattern => new RegExp(pattern, "iu"));

// A message forwarded on WhatsApp: “Create a new customer Rohan, he wants a kitchen” has no promise in it, but its first part still adds someone.
export const readForwardedAdd = (text, promises) => readAddRequest(text) ?? (promises?.length === 0 ? readAddRequest(text.split(/[,.;\n]/)[0]) : null);

export function readAddRequest(text) {
  const words = text.trim().replace(/[.!?]+$/, "").replace(/\s+/g, " ");
  if (/\b(?:will|shall|promised|agreed|going to)\b|['’]ll\b|\p{L}{3}[.!?] /iu.test(words) || words.length > 160) return null;
  let found = addRequests.map(pattern => words.match(pattern)).find(Boolean);
  // Without “add”, only a capital letter tells “New customer Rohan” from “New customer visited”.
  if (!found) found = bareRequests.map(pattern => words.match(pattern)).find(match => match && !/^[a-z]/.test(match.groups.name ?? ""));
  if (!found) return null;
  const { name = "", company = "", title = "", deal } = found.groups;
  return { deal: Boolean(deal), name: capitalized(name), company: company.trim(), title: title.charAt(0).toUpperCase() + title.slice(1) };
}
