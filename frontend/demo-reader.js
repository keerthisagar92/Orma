// Reads an update in the demo with fixed English rules, in the shape the live site's AI returns.
// shortcut: simple sentences only, one promise in each; the live site's AI reads long chats and other languages.
import { capitalized, draftPromise, findDate, leaveOutRequests, readNews } from "./promise-draft.js";
import { isOpen, isoDay, nameOf } from "./live.mjs";
import { readAmount } from "../src/amounts.js";
import { similarCustomers } from "../src/deals.js";

const pronoun = /^(?:he|she|they|i|we|you|it|him|her|them|me|us|this|that|there|the|my|our|your|a|an|yes|no|ok|okay|price|maybe|please|spoke|talked|met|call|customer|client)$/i;
const amounts = /(?:₹|\brs\.?|\binr)\s*\d[\d,.]*\d(?:\s*(?:lakhs?|crores?|k)\b)?|(?:₹|\brs\.?|\binr)\s*\d(?:\s*(?:lakhs?|crores?|k)\b)?/i;
// “Call Meera tomorrow” is something the owner plans to do.
const toDo = /^(?:send|share|call|email|message|meet|visit|prepare|finish|deliver|order|book|confirm|check|give|make|pay|follow up)\b/i;
const small = ["a", "an", "the", "to", "for", "of", "and", "with", "my", "your", "our", "her", "his", "their"];
const wordsOf = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const sentenceCase = text => text.charAt(0).toUpperCase() + text.slice(1);
const properName = "\\p{Lu}[\\p{L}'’-]*(?:\\s+\\p{Lu}[\\p{L}'’-]*){0,2}";
// The owner's own note about a customer, even when it was pasted.
const fromOutside = new RegExp(`^(${properName})(?:\\s+from\\s+${properName})?\\s+(?:has\\s+)?(?:will|asked|wants|needs|said|says|promised|agreed|prefers|likes|is|sent|approved|accepted|confirmed)\\b`, "u");

const detailRules = [
  ["question", /\b(?:worried|concerned|too (?:high|expensive|costly|much)|bit (?:high|expensive|costly|much)|expensive|not sure about|asked (?:if|whether|about|how|when|what))\b/i],
  ["contact", /\b(?:call|message|contact|reach|text|whatsapp|email)\b.*\b(?:only|after|before)\b|\b(?:only|prefers?)\b.*\b(?:calls?|whatsapp|email|messages?)\b/i],
  ["decider", /\b(?:decides?|final (?:say|decision)|has to approve)\b/i],
  ["preference", /\b(?:prefers?|likes?|loves?|hates?|does ?n[o'’]t like|doesn['’]t like|favou?rite|wants?|would like)\b/i],
  ["date", /\b(?:opening|wedding|birthday|anniversary|launch|event|function|inauguration)\b/i],
];

export function readUpdate({ message, speaker, customerId }, saved, today) {
  const { text, left } = leaveOutRequests(message);
  const found = { language: "en", promises: [], details: [], deal_news: [], scope: [], updates: [], questions: [], notes: left ? ["The demo can’t draft a reply from an update, so that part is left out."] : [] };
  const chosen = saved.customers.find(customer => customer.id === customerId);
  let unclear = false;

  function known(name, company) {
    // “Arun from Lotus Cafe” is not the saved Arun from another company.
    const matches = name || company ? similarCustomers(saved.customers, { name, company }).filter(customer => !company || !customer.company || customer.company.toLowerCase() === company.toLowerCase()) : [];
    if (matches.length > 1 && !unclear) { unclear = true; found.questions.push(`Which ${name} do you mean? You have ${matches.length} customers with this name.`); }
    return matches.length === 1 ? matches[0] : null;
  }
  const personOf = (customer, name = null, company = null) => {
    const open = customer ? saved.deals.filter(deal => deal.customer_id === customer.id && deal.status !== "closed") : [];
    return { id: customer?.id, person: customer?.name ?? (name || null), company: customer?.company ?? (company || null), deal: open.length === 1 ? open[0].title : null };
  };
  let about = personOf(chosen);
  const talkAbout = (name, company) => { if (!chosen && name && !pronoun.test(name)) about = personOf(known(name, company), name, company); };
  // A saved customer named anywhere in the sentence.
  const mention = sentence => {
    if (chosen) return;
    const from = sentence.match(new RegExp(`^(${properName})\\s+from\\s+(${properName})`, "u"));
    if (from) return talkAbout(from[1], from[2]);
    const words = wordsOf(sentence);
    const named = saved.customers.filter(customer => customer.name && words.includes(wordsOf(customer.name)[0]));
    if (named.length === 1) about = personOf(named[0]);
  };
  const who = () => ({ person: about.person, company: about.company, deal: about.deal });
  const theirs = owedBy => saved.promises.filter(promise => promise.customer_id === about.id && isOpen(promise) && (!owedBy || promise.owed_by === owedBy));

  function addPromise(text, owedBy, date, sentence, more = {}) {
    const words = wordsOf(text);
    const already = !more.request && theirs(owedBy).find(promise => wordsOf(promise.promise_text).every(word => small.includes(word) || words.includes(word)));
    if (already) {
      if (date.date && (!already.due_at || isoDay(already.due_at) !== date.date)) found.updates.push({ promiseId: already.id, customer: already.customer_name, text: already.promise_text, result: "moved", dueDate: date.date, dueTime: date.time, evidence: sentence });
      else found.notes.push(`“${already.promise_text}” is already saved.`);
      return;
    }
    const price = text.match(amounts)?.[0] ?? null;
    found.promises.push({ ref: `N${found.promises.length + 1}`, ...who(), text: sentenceCase(text), owed_by: owedBy, certainty: /\b(?:maybe|might|probably|hopefully|try to)\b/i.test(sentence) ? "tentative" : "firm",
      date_text: date.words, due_date: date.date, due_time: date.time, price_text: price, price_words: null, evidence: sentence, english: {}, learned: [], like_left_out: [], ...more });
  }
  const addDetail = (kind, text, sentence, more = {}) => found.details.push({ ...who(), kind, text: sentenceCase(text), date: null, time: null, evidence: sentence, like_left_out: [], ...more });

  function news(clause, sentence, voice) {
    const mine = voice === "customer" ? about.id : null;
    if (voice === "customer" && !mine) return false;
    const people = saved.customers.filter(customer => (chosen || mine) ? customer.id === about.id : true);
    const open = people.map(customer => saved.promises.filter(promise => promise.customer_id === customer.id && isOpen(promise) && (voice !== "customer" || promise.owed_by === "customer")));
    const match = readNews(clause, people.map((customer, index) => ({ name: nameOf(customer), tasks: open[index].map(promise => [promise.promise_text, "", promise.owed_by === "customer", false, null]) })));
    if (!match || match.task < 0) return false;
    const promise = open[match.customer][match.task];
    about = chosen ? about : personOf(people[match.customer]);
    found.updates.push({ promiseId: promise.id, customer: promise.customer_name, text: promise.promise_text, result: "kept", dueDate: null, dueTime: null, evidence: sentence });
    return true;
  }

  function readClause(clause, sentence, voice) {
    if (/\b(?:said yes|go(?:ing)? ahead|approved|accepted|confirmed the (?:order|deal|booking))\b/i.test(clause) && !/\b(?:not|never)\b|n['’]t\b/i.test(clause)) return void found.deal_news.push({ ...who(), news: "said_yes", value_text: null, value_amount: null, evidence: sentence });
    if (/\b(?:said no|not interested|declined|cancell?ed (?:the |her |his |their )?(?:order|deal|booking|project))\b/i.test(clause)) return void found.deal_news.push({ ...who(), news: "said_no", value_text: null, value_amount: null, evidence: sentence });
    const talk = clause.match(new RegExp(`^(?:i\\s+)?(?:spoke|talked|met|chatted|called)\\s*(?:to|with)?\\s+(${properName})(?:\\s+about\\s+(?:(?:a|an|the|her|his|their)\\s+)?(.+?))?(?:\\s+for\\s+${amounts.source})?$`, "iu"));
    if (talk && !pronoun.test(talk[1])) {
      talkAbout(talk[1]);
      if (talk[2]) about = { ...about, deal: about.deal ?? sentenceCase(talk[2]).slice(0, 60) };
    }
    const price = clause.match(amounts)?.[0];
    if (price && (talk || /\b(?:price|quote|total|budget|cost|deal|agreed)\b/i.test(clause))) return void found.deal_news.push({ ...who(), news: "value", value_text: price, value_amount: readAmount(price), evidence: sentence });
    if (/[?？]$/.test(clause)) return void addDetail("question", clause, sentence);
    for (const [kind, rule] of detailRules) {
      if (!rule.test(clause)) continue;
      const date = findDate(clause, today);
      const subject = new RegExp(`^(?:(?:he|she|they|i)|${properName})(?:\\s+from\\s+${properName})?\\s+(?=(?:really\\s+)?(?:prefer|like|love|hate|want|does|is |ask|would|need))`, "iu");
      if (kind === "date" && !date.date) continue;
      return void addDetail(kind, (kind === "preference" ? clause.replace(subject, "") : clause).replace(/[.!]+$/, ""), sentence, kind === "date" ? { date: date.date } : kind === "contact" ? { time: clause.match(/\d/) ? date.time : null } : {});
    }
  }

  for (const raw of text.split(/\n+|(?<=[.!?？])(?<!\b(?:Rs|Mr|Mrs|Ms|Dr)\.)\s+|,?\s+and\s+(?=(?:I|he|she|they|we|you|\p{Lu}\p{L}+)(?:\s+will\b|['’]ll\b))/u)) {
    let sentence = raw.trim();
    if (!sentence) continue;
    let voice = speaker === "customer" && !fromOutside.test(sentence) ? "customer" : "owner";
    // “Meera: I’ll pay on Friday” in a pasted chat.
    const line = speaker === "both" && sentence.match(/^([\p{L}][\p{L}\s]{0,40}):\s*(.+)$/u);
    if (line) {
      sentence = line[2];
      voice = /^(?:me|you|i)$/i.test(line[1]) || wordsOf(line[1])[0] === wordsOf(saved.business?.owner ?? "")[0] ? "owner" : "customer";
      if (voice === "customer") talkAbout(capitalized(line[1]));
    }
    mention(sentence);
    const plain = sentence.replace(/[.!]+$/, "").replace(/\s+instead of\s+.+$/i, "").replace(/['’]ll\b/g, " will").replace(/\bwe will\b/gi, "I will")
      .replace(/^(?:(?:and|then|also|so|ok|okay|yes|sure|great|thanks)\b,?\s+)+/i, "");
    const asksForInformation = /^(?:can|could|would|will) you (?:please )?(?:tell|confirm|say|explain|let me know)\b/i.test(plain);
    const request = voice === "customer" && !asksForInformation && (plain.match(/^(?:can|could|would|will) you (?:please )?(.+?)\??$/i) ?? plain.match(/^please (.+)$/i));
    if (request) {
      const date = findDate(request[1], today);
      addPromise(date.rest.replace(/^(send|give|show|email|share)\s+(?:me|us)\s+/i, "$1 "), "owner", date, sentence, { request: true });
      continue;
    }
    if (/[?？]$/.test(plain)) {
      const clauses = plain.split(/,\s*(?:and\s+|but\s+)?/);
      for (const clause of clauses) readClause(clause, sentence, voice);
      continue;
    }
    const date = findDate(plain, today);
    // “for the wedding album” names the deal, and the promise reads better without it.
    const deal = date.rest.match(/\s+for the ([^,]{3,60})$/i);
    const ownDeal = deal && saved.deals.find(item => item.title?.toLowerCase() === deal[1].toLowerCase());
    const rest = ownDeal ? date.rest.slice(0, deal.index) : date.rest;
    const drafted = draftPromise(rest, today);
    if (voice === "owner" && drafted.asked) {
      talkAbout(drafted.name, drafted.company);
      addPromise(drafted.tasks[0][0], "owner", date, sentence, { request: true });
      continue;
    }
    if (voice === "owner" && /^i(?:\s+have)?\s+promised\s+(?!to\b)/i.test(rest) && drafted.name) {
      talkAbout(drafted.name);
      addPromise(drafted.tasks[0][0], "owner", date, sentence);
      continue;
    }
    const gave = voice === "owner" && rest.match(/^i(?:\s+have)?\s+promised\s+((?:a|an|the|some)\s+.+)$/i)?.[1];
    if (gave || (voice === "owner" && date.date && toDo.test(rest))) {
      addPromise(gave ? `Send ${gave}` : rest, "owner", date, sentence);
      continue;
    }
    const said = rest.match(/^(?:maybe\s+|probably\s+)?(.{1,80}?)\s+(?:will|shall|promised to|agreed to|is going to|am going to|are going to)\s+(?:probably\s+|try to\s+)?(.+)$/i);
    if (said) {
      let [, subject, action] = said;
      subject = subject.replace(/^(?:maybe|probably)\s+/i, "");
      const self = /^(?:i|we)$/i.test(subject);
      const from = subject.match(new RegExp(`^(.+?)\\s+from\\s+(.+)$`, "iu"));
      if (!self) talkAbout(capitalized(from?.[1] ?? subject).slice(0, 60), from && capitalized(from[2]));
      const owedBy = voice === "customer" ? (self ? "customer" : /^you$/i.test(subject) ? "owner" : "customer") : self ? "owner" : "customer";
      if (self && voice === "owner") {
        // “send Rohan the samples” and “send the samples to Rohan”.
        const inside = action.match(new RegExp(`^(\\p{L}+)\\s+(${properName})\\s+((?:a|an|the|some|his|her|their)\\s+.+)$`, "u"));
        const end = action.match(new RegExp(`\\s+(?:to|for|with)\\s+(${properName})$`, "u"));
        if (inside) { talkAbout(inside[2]); action = `${inside[1]} ${inside[3]}`; }
        else if (end && !pronoun.test(end[1])) { talkAbout(end[1]); action = action.slice(0, end.index); }
      }
      if (ownDeal) about = { ...about, deal: ownDeal.title };
      addPromise(action, owedBy, date, sentence);
      continue;
    }
    if (news(plain, sentence, voice)) continue;
    const outside = sentence.match(fromOutside);
    if (outside && voice === "owner" && !about.id) talkAbout(outside[1], sentence.match(new RegExp(`^${properName}\\s+from\\s+(${properName})`, "u"))?.[1]);
    for (const clause of amounts.test(plain) ? [plain] : plain.split(/,\s*(?:and\s+|but\s+)?/)) readClause(clause, sentence, voice);
  }
  const empty = !found.promises.length && !found.details.length && !found.deal_news.length && !found.updates.length;
  if (empty) found.notes.push("The demo reads simple English sentences with fixed rules, such as “Meera will pay the advance on Friday”. The real app’s AI understands more.");
  return found;
}
