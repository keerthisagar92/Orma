// Learns from what the owner changes before saving. A change counts only when the latest two
// corrections for the same words agree, so a one-off edit never becomes a habit.
const dayMs = 24 * 60 * 60 * 1000;
const fillers = /\b(by|on|before|until|till|around|at|in|the|this)\b/g;
const weekdays = /\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/g;

export function phraseKey(kind, phrase) {
  let key = (phrase ?? '').normalize('NFKC').toLowerCase();
  if (kind === 'date' || kind === 'time') key = key.replace(fillers, ' ');
  if (kind === 'time') key = key.replace(weekdays, ' ');
  return key.replace(/\s+/g, ' ').trim();
}

// The script says which language to answer in. Left to itself, the AI sometimes answered “Hi” in Tamil.
const scripts = [
  [/\p{Script=Malayalam}/u, 'Malayalam'], [/\p{Script=Tamil}/u, 'Tamil'], [/\p{Script=Telugu}/u, 'Telugu'],
  [/\p{Script=Kannada}/u, 'Kannada'], [/\p{Script=Devanagari}/u, 'Hindi'],
];
export const answerLanguage = question => scripts.find(([script]) => script.test(question))?.[1]
  ?? 'English, or the question’s own language if it is clearly another one typed in English letters. Use English letters only.';

const speechCodes = { Malayalam: 'ml-IN', Tamil: 'ta-IN', Telugu: 'te-IN', Kannada: 'kn-IN', Hindi: 'hi-IN' };
export const speechLanguage = text => speechCodes[scripts.find(([script]) => script.test(text))?.[1]] ?? 'en-IN';

const isLatin = text => /^[\p{Script=Latin}\p{Script=Common}]+$/u.test(text);

// Indian languages change a name's last letter inside a sentence: “രാഹുൽ” becomes “രാഹുലിന്”.
export const nameStem = name => (isLatin(name) || name.length < 4 ? name : name.slice(0, -1));

// Customer names are saved in English letters, so one person is not saved once per script.
// names is the AI's list of { written, english }. Without a usable entry the name stays as written.
export function englishName(names, name) {
  if (!name || isLatin(name)) return name;
  const english = names.find(entry => entry.written?.normalize('NFKC').trim() === name.normalize('NFKC').trim())?.english?.trim();
  return english && english.length <= 60 && isLatin(english) ? english : name;
}

// The words used for learning. English words stay as they are; others use the AI's English version.
export const learningWords = (words, english, language) => words && (language === 'English' && isLatin(words) ? words : english?.trim() || words);

// What the owner changed from Orma's own suggestion, so it can learn from it.
export function findCorrections(suggested, saved, english) {
  if (!suggested || typeof suggested !== 'object') return [];
  return [
    ['date', english.dateText ?? saved.dateText, suggested.due_date, saved.dueDate],
    ['time', english.dateText ?? saved.dateText, suggested.due_time, saved.dueTime],
    ['amount', english.priceWords ?? saved.priceWords, suggested.price_text, saved.priceText],
    ['who', english.action ?? saved.text, suggested.owed_by, saved.owedBy],
    ['wording', suggested.text, suggested.text, saved.text],
  ].filter(([, phrase, before, chosen]) => phrase && chosen && (before ?? null) !== chosen)
    .map(([kind, phrase, , chosen]) => ({ kind, phrase, chosen }));
}

// True when the owner saved the promise exactly as Orma suggested it.
export const isUnchanged = (suggested, saved) => Boolean(suggested) && [
  [suggested.text, saved.text], [suggested.owed_by, saved.owedBy], [suggested.due_date, saved.dueDate],
  [suggested.due_time, saved.dueTime], [suggested.price_text, saved.priceText],
].every(([before, after]) => (before || null) === (after || null));

// Habits that need judging by meaning, so the Reader gets the owner's own examples. One example is never a habit.
export function findHabits(rows) {
  const of = kind => { const own = rows.filter(row => row.kind === kind).slice(0, 8); return own.length > 1 ? own : []; };
  return {
    // times: the same words left out twice are two examples.
    removed: [...Map.groupBy(of('removed'), row => row.phrase)].map(([text, same]) => ({ text, times: same.length })),
    missed: of('missed').map(row => row.phrase),
    wording: of('wording').map(row => ({ from: row.phrase, to: row.chosen })),
  };
}

// Phrases corrected so far, so the AI words the same thing the same way next time.
export const correctedPhrases = rows => [...new Set(rows.filter(row => ['date', 'time', 'amount'].includes(row.kind)).map(row => phraseKey(row.kind, row.phrase)))].filter(Boolean).slice(0, 30);

const weekday = day => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long' });

// rows: newest first, each { kind, phrase, chosen, day }, where day is the India date of the correction.
export function findLessons(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (['removed', 'missed', 'wording'].includes(row.kind)) continue; // See findHabits.
    const key = row.kind === 'who' ? '' : phraseKey(row.kind, row.phrase);
    if (row.kind !== 'who' && !key) continue;
    const id = `${row.kind}:${key}`;
    if (!groups.has(id)) groups.set(id, { kind: row.kind, key, rows: [] });
    groups.get(id).rows.push(row);
  }
  return [...groups.values()].flatMap(({ kind, key, rows: [last, before, ...older] }) => {
    if (!before) return [];
    if (kind === 'date') {
      const daysAfter = row => Math.round((Date.parse(row.chosen) - Date.parse(row.day)) / dayMs);
      if (weekday(last.chosen) === weekday(before.chosen)) return [{ kind, words: key, means: weekday(last.chosen) }];
      if (daysAfter(last) === daysAfter(before)) return [{ kind, words: key, means: `${daysAfter(last)} days after the message` }];
      return [];
    }
    if (last.chosen !== before.chosen) return [];
    if (kind === 'who') {
      const examples = [last, before, ...older].filter(row => row.chosen === last.chosen).slice(0, 5).map(row => row.phrase);
      return [{ kind, words: examples.join('; '), means: last.chosen }];
    }
    return [{ kind, words: key, means: last.chosen }];
  });
}
