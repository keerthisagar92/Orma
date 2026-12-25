const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();

function answerQuestion(text, customers, today, formatDate) {
  const query = " " + normalize(text) + " ";
  const mentions = customers.filter(customer => {
    const name = normalize(customer.name);
    return Boolean(name) && (query.includes(" " + name + " ") || query.includes(" " + name.split(" ")[0] + " "));
  });
  const replies = /\b(reply|replies|responded|respond|waiting|attention|follow up|asking)\b/.test(query);
  const overdue = query.includes(" overdue ");
  const todayOnly = query.includes(" today ");
  const tomorrowOnly = query.includes(" tomorrow ");
  const promises = /\b(promise|promises|promised|due|owe|owes|pending|outstanding|task|tasks|send|status)\b/.test(query);
  const scopedQuery = /\b(?:for|about|from|with)\s+([\p{L}]+)/u.exec(query);
  const genericScope = ["me", "today", "tomorrow", "all", "any", "customers", "my", "a", "the"];
  if (!mentions.length && scopedQuery && !genericScope.includes(scopedQuery[1])) {
    return { summary: "I couldn’t match a saved customer in that question. Try using the name shown in Customers." };
  }
  const selected = mentions.length ? mentions : customers;
  if (replies) {
    const pending = selected.filter(customer => customer.question);
    return pending.length
      ? { summary: "These customers have replies or requests waiting for you.", lines: pending.map(customer => customer.name + ": " + customer.question) }
      : { summary: "There are no customer replies waiting for you in those records." };
  }
  if (!mentions.length && !promises && !overdue && !todayOnly && !tomorrowOnly) {
    return { summary: "Ask me about open promises, due dates or customer replies. Try one of the questions below." };
  }
  const nextDay = new Date(today + "T12:00:00Z");
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const tomorrow = nextDay.toISOString().slice(0, 10);
  const open = selected.flatMap(customer => customer.tasks.filter(task => !task[4]).map(task => ({ customer, task })));
  const matches = open.filter(({ task }) => {
    if (overdue) return task[1] && task[1] < today;
    if (todayOnly) return task[1] === today;
    if (tomorrowOnly) return task[1] === tomorrow;
    return true;
  }).sort((a, b) => (a.task[1] || "9999").localeCompare(b.task[1] || "9999"));
  return matches.length ? {
    summary: overdue ? "Overdue promises" : todayOnly ? "Promises due today" : tomorrowOnly ? "Promises due tomorrow" : "Open promises",
    lines: matches.map(({ customer, task }) => [
      task[0], task[2] ? customer.name + " owes this" : "You owe this to " + customer.name,
      task[1] ? formatDate(task[1]) : "No due date"
    ].join(" · "))
  } : { summary: "I found no open promises matching that question." };
}

// Answers the suggested questions from the priorities list, and leaves other questions to the rules above.
// record is the customer the chat is about and task one promise of theirs, when chosen.
// shortcut: fixed English questions, because the demo has no AI; the live app's AI answers in the owner's own words.
export function answerAbout(text, { items, rows, record, task, today, date }) {
  const say = (list, summary, none) => list.length ? { summary, lines: list.map(row => [row.name, row.action, row.reason, row.due && "Due " + date(row.due)].filter(Boolean).join(" · ")) } : { summary: none };
  const words = normalize(text);
  const [promise] = record && task ? record.tasks.filter(item => item[0] === task) : [];
  if (promise && /^when is this due/.test(words)) return { summary: promise[1] ? "This is due on " + date(promise[1]) + (promise[1] < today ? ", so it is overdue." : promise[1] === today ? ", which is today." : ".") : "This has no date yet." };
  if (promise && /depend on this/.test(words)) {
    const next = record.tasks.filter(item => !item[4] && item[5] === task).map(item => item[0]);
    return next.length ? { summary: "Yes. These wait for this promise.", lines: next } : { summary: "No. Nothing else is waiting for this promise." };
  }
  if (record && /^what else is open/.test(words)) {
    const others = record.tasks.filter(item => !item[4] && item[0] !== task);
    return others.length ? { summary: "Also open with " + record.name, lines: others.map(item => item[0] + (item[1] ? " · Due " + date(item[1]) : "")) } : { summary: "Nothing else is open with " + record.name + "." };
  }
  if (record && /^what changed/.test(words)) return record.log.length ? { summary: "Latest changes", lines: record.log.slice(0, 3) } : { summary: "Nothing has changed yet." };
  if (/^what should i do next/.test(words)) return say(rows.filter(row => row.rank < 4).slice(0, 4), "Start here, based on your agreements.", "No action needed right now.");
  if (/^what is (on hold|this waiting for)/.test(words)) return say(rows.filter(row => row.rank === 5 || row.label === "Review"), "Promises waiting on another step", "No linked promises are on hold.");
  if (/^what am i waiting for/.test(words)) return say(rows.filter(row => row.label === "Waiting"), "You are waiting for these.", "You are not waiting for anything.");
  if (/^what do they need a reply to/.test(words)) return say(rows.filter(row => row.label === "Reply needed"), "They are waiting for your reply.", "No reply is needed.");
  if (record && /^what is still open/.test(words)) return say(rows, "Still open", "Nothing is open.");
  const named = customer => (" " + words + " ").includes(" " + normalize(customer.name).split(" ")[0] + " ");
  if (record && !named(record) && items.some(named)) return { summary: "This chat is about " + record.name + ". Choose “Ask about everything” below to ask about someone else." };
  return answerQuestion(text, record ? [record] : items, today, date);
}
