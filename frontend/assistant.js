const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();

export function answerQuestion(text, customers, today, formatDate) {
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
