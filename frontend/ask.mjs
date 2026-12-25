// Questions to suggest in Ask Orma, from what is open right now. Shared by the demo and the live site.
// rows come from the priorities list, already cut down to what the chat is about. about is null for everything.
export function suggestQuestions(rows, about, asked = []) {
  const has = (...labels) => rows.some(row => labels.includes(row.label));
  const mine = rows.some(row => row.rank < 4);
  const list = (about?.kind === "promise" ? [
    has("On hold", "Review") && "What is this waiting for?",
    "When is this due?",
    "Does anything else depend on this?",
    about.others && `What else is open with ${about.name}?`,
  ] : about ? [
    mine && `What should I do next for ${about.name}?`,
    has("Reply needed") && "What do they need a reply to?",
    has("Waiting") && `What am I waiting for from ${about.name}?`,
    has("On hold", "Review") && "What is on hold?",
    "What is still open?",
    about.changed && "What changed recently?",
  ] : [
    "What should I do next and why?",
    has("Overdue") && "Any overdue promises?",
    has("Today") && "What’s due today?",
    has("Reply needed") && "Who’s waiting for a reply?",
    has("Waiting") && "What am I waiting for?",
    has("On hold", "Review") && "What is on hold?",
  ]).filter(Boolean);
  const fresh = list.filter(question => !asked.includes(question));
  // When all have been asked, offer them again, but not the one just answered.
  return (fresh.length ? fresh : list.filter(question => question !== asked.at(-1))).slice(0, asked.length ? 3 : 5);
}
