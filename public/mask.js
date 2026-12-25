// Runs in the browser before sending and again on the server, so both use the same rules.
// shortcut: hides emails, UPI IDs and long numbers only, not names. Add name detection if owners forget to remove them.
const pattern = /(\p{Nd}{4}-\p{Nd}{2}-\p{Nd}{2}|(?:0?[1-9]|[12]\d|3[01])[-.](?:0?[1-9]|[12]\d|3[01])[-.]\d{2,4})(?![-.]?\p{Nd})|((?:₹|\brs\.?|\binr)\s*\p{Nd}[\p{Nd},.]*(?:\s*-\s*\p{Nd}[\p{Nd},.]*)?)|([\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+)|(\+?\p{Nd}(?:[ ().-]{0,2}\p{Nd}){7,})/giu;

export function maskDetails(text) {
  return text.replace(pattern, (match, date, amount, address) =>
    date || amount ? match : address ? '[address hidden]' : '[number hidden]');
}
