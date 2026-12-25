const weekdayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const dateAtEnd = /\s+(?:(?:on|by)\s+)?(\d{4}-\d{2}-\d{2}|today|tomorrow|(?:next\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))$/i;
const personName = "[\\p{L}][\\p{L}'’-]*(?:\\s+[\\p{L}][\\p{L}'’-]*){0,2}";
const recipientAtEnd = new RegExp(`\\s+to\\s+(${personName})$`, "iu");
const customerPromise = new RegExp(`^(${personName})\\s+(?:promised to|will|agreed to)\\s+(.+)$`, "iu");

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

const capitalized = value => value.replace(/(^|\s)(\p{L})/gu, (_, space, letter) => space + letter.toUpperCase());

export function draftPromise(note, referenceDate) {
  const sentence = note.trim().replace(/[.!?]+$/, "");
  const due = sentence.match(dateAtEnd);
  const statement = sentence.slice(0, due?.index ?? sentence.length);
  const owner = statement.match(/^i\s+(?:promised to|will|agreed to)\s+(.+)$/i);
  const customer = !owner && statement.match(customerPromise);
  const recipient = owner?.[1].match(recipientAtEnd);
  const action = owner ? owner[1].slice(0, recipient?.index ?? owner[1].length) : customer?.[2] ?? statement;
  return {
    name: capitalized(recipient?.[1] ?? customer?.[1] ?? ""),
    job: "",
    price: "",
    tasks: [[action.charAt(0).toUpperCase() + action.slice(1), resolveDate(due?.[1], referenceDate), Boolean(customer), false]],
    log: []
  };
}
