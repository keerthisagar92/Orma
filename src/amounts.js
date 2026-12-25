// Deal prices in rupees. Shared by the server and the pages, so both read a price the same way.
const units = { k: 1e3, thousand: 1e3, l: 1e5, lac: 1e5, lacs: 1e5, lakh: 1e5, lakhs: 1e5, cr: 1e7, crore: 1e7, crores: 1e7 };

// Below 100 crore, so a ten-digit phone number is never kept as an amount.
export const isAmount = value => typeof value === 'number' && value > 0 && value < 1e9;

// Reads one exact amount, such as “45k”, “1.2 lakh” or “Rs 45,000”. Anything else, such as “around 50k”, gives null.
export function readAmount(text) {
  const words = String(text ?? '').trim().toLowerCase().replace(/^(?:₹|inr\b|rs\b\.?|rupees\b)\s*/, '').replace(/\s*(?:\/-|₹|inr|rs\.?|rupees)$/, '');
  const [, digits, decimals = '', unit] = words.match(/^(\d+|\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(\.\d+)?\s*([a-z]+)?$/) ?? [];
  if (!digits || (unit && !Object.hasOwn(units, unit))) return null;
  const amount = Math.round(Number(digits.replaceAll(',', '') + decimals) * (units[unit] ?? 1) * 100) / 100;
  return isAmount(amount) ? amount : null;
}

// The AI's number is used only when the rule above agrees or cannot read the words. Otherwise the owner decides.
export function checkAmount(text, suggested) {
  const [rule, ai] = [readAmount(text), isAmount(suggested) ? suggested : null];
  return rule === null || rule === ai ? ai : null;
}

export const rupees = amount => '₹' + amount.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 });

// “1.2 lakh (₹1,20,000)”, or the words alone when they already say it.
export const priceLabel = (text, amount) => (!amount || text.replace(/\s/g, '') === rupees(amount) ? text : `${text} (${rupees(amount)})`);

// “₹1,20,000, 2 not counted”, or null when no deal has an amount.
export function totalLabel(amounts) {
  const counted = amounts.filter(isAmount);
  if (!counted.length) return null;
  const left = amounts.length - counted.length;
  return rupees(counted.reduce((sum, amount) => sum + Math.round(amount * 100), 0) / 100) + (left ? `, ${left} not counted` : '');
}
