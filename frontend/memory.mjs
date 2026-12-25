function memoryKey(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

export function memoryIntent(question) {
  const text = memoryKey(question);
  const measurement = /\b(measurements?|dimensions?|room sizes?)\b/.test(text);
  const delivery = /\b(send|share|submit|provide|get .* to you)\b/.test(text);
  const asksHow = /\b(how|where|best way|preferred way|preferred format|what format)\b/.test(text);
  const specificCondition = /\b(email|whatsapp|pdf|tomorrow|today|instead|only|without|weekends?|saturday|sunday|before|after|address)\b/.test(text);
  if (specificCondition || /\b(and what|and when|and how|or should)\b/.test(text)) return "";
  if (measurement && delivery && asksHow && !/\b(which|what) (room |wall )?(measurements?|dimensions?)\b/.test(text)) return "measurement-submission";
  if (/\b(studio hours|opening hours|business hours|what time .* (open|close)|when .* (visit|consultation))\b/.test(text)) return "consultation-hours";
  return "";
}

export function findMemoryRule(question, rules) {
  const intent = memoryIntent(question);
  const matches = intent ? rules.filter(rule => memoryIntent(rule.question) === intent) : [];
  return matches.length === 1 ? matches[0] : null;
}

export function learnFromReply(memory, customer, question, answer) {
  const key = memoryIntent(question);
  if (!key || memory.rules.some(rule => memoryIntent(rule.question) === key) || memory.removed.includes(key)) return memory;
  const observations = [...(memory.observations[key] ?? []).filter(entry => entry.customer !== customer), { customer, answer }];
  const updated = { ...memory, observations: { ...memory.observations, [key]: observations } };
  // Require consistent instructions before creating a business-wide rule.
  if (observations.length < 3 || observations.some(entry => memoryKey(entry.answer) !== memoryKey(answer))) return updated;
  return { ...updated, rules: [...memory.rules, { question, answer, source: "Learned from " + observations.length + " customer replies" }] };
}
