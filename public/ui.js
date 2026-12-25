// Small building blocks shared by every page.
export const $ = selector => document.querySelector(selector);

const dayFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' });
const shortFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
export const day = value => dayFormat.format(new Date(value));
export const shortDay = value => shortFormat.format(new Date(value));
export const clock = time => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', timeStyle: 'short' }).format(new Date(`1970-01-01T${time.slice(0, 5)}Z`));
export const when = (date, time) => (time ? `${day(date)}, ${clock(time)}` : day(date));
export const isoDay = value => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(value));

export function element(tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
export const line = (text, className) => element('p', text, className);

export function box(tag, className, ...children) {
  const node = element(tag, '', className);
  node.append(...children);
  return node;
}

export function link(text, href, className) {
  const node = element('a', text, className);
  node.href = href;
  if (!href.startsWith('#')) {
    node.target = '_blank';
    node.rel = 'noopener';
  }
  return node;
}

export function show(id) {
  for (const section of ['signed-out', 'notice', 'app']) $(`#${section}`).hidden = section !== id;
}

export async function call(path, body) {
  let response;
  try {
    response = await fetch(path, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach Orma. Check your connection and try again.');
  }
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) show('signed-out');
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

let refresh = async () => {};
export const afterEveryChange = work => { refresh = work; };

let toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 6000);
}

// Runs one action, shows its result or error beside the button, and allows a retry after an error.
export function actionButton(label, className, run) {
  const button = element('button', label, className);
  button.type = 'button';
  const result = element('div', '', 'action-result');
  const area = box('div', 'action', button, result);
  area.setAttribute('aria-live', 'polite');
  button.addEventListener('click', async () => {
    button.disabled = true;
    result.textContent = 'Working…';
    try {
      const nodes = await run();
      button.remove();
      result.replaceChildren(...nodes);
      const message = result.querySelector('p')?.textContent;
      await refresh();
      // The page was redrawn with the change, so the message moves to the corner.
      if (!area.isConnected && message) toast(message);
    } catch (error) {
      result.textContent = error.message;
      button.disabled = false;
    }
  });
  return area;
}

export function field(label, input) {
  const wrapper = element('label', label);
  wrapper.append(input);
  return wrapper;
}

export function input(type, value, maxLength) {
  const node = document.createElement('input');
  node.type = type;
  if (maxLength) node.maxLength = maxLength;
  node.value = (type === 'time' ? value?.slice(0, 5) : value) ?? '';
  return node;
}

export function more(label, ...children) {
  return box('details', '', element('summary', label), ...children);
}
