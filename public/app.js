import { maskDetails } from './mask.js';

const $ = selector => document.querySelector(selector);
const [status, readerResult, plannerResult, promisesResult] = ['#page-status', '#reader-result', '#planner-result', '#promises-result'].map($);
const [updateInput, exampleInput, jobInput, sourceInput, sampleBox, readUpdate] = ['#update', '#example', '#job', '#source', '#is-sample', '#read-update'].map($);
const speakerInput = $('#speaker');
const sourceNames = { whatsapp: 'WhatsApp', email: 'Email', call: 'Phone call', in_person: 'In person' };
const owedNames = { owner: 'You', customer: 'Customer', unclear: 'Not clear' };
let noticeVersion;
let lastRead = '';
let waitingForJob = false;
let speakerChosen = false;

const dayFormat = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' });
const day = value => dayFormat.format(new Date(value));
const clock = time => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', timeStyle: 'short' }).format(new Date(`1970-01-01T${time.slice(0, 5)}Z`));
const when = (date, time) => (time ? `${day(date)}, ${clock(time)}` : day(date));
const isoDay = value => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(value));

function element(tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
const line = text => element('p', text);

function show(id) {
  for (const section of ['signed-out', 'notice', 'app']) $(`#${section}`).hidden = section !== id;
}

async function call(path, body) {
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

// Runs one action, shows its result or error beside the button, and allows a retry after an error.
function actionButton(label, className, run) {
  const area = document.createElement('div');
  area.setAttribute('aria-live', 'polite');
  const button = element('button', label, className);
  button.type = 'button';
  const result = document.createElement('div');
  button.addEventListener('click', async () => {
    button.disabled = true;
    result.textContent = 'Working…';
    try {
      const nodes = await run();
      button.remove();
      result.replaceChildren(...nodes);
      await loadLists();
    } catch (error) {
      result.textContent = error.message;
      button.disabled = false;
    }
  });
  area.append(button, result);
  return area;
}

function calendarLink(job, dueAt, dueTime) {
  const start = new Date(`${isoDay(dueAt)}T${dueTime?.slice(0, 5) ?? '09:00'}:00+05:30`);
  const stamp = date => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const link = element('a', 'Add to Google Calendar');
  // Only the job name goes to the calendar, not the promise.
  link.href = `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE', text: `Orma: ${job}`, dates: `${stamp(start)}/${stamp(new Date(+start + 15 * 60_000))}`, ctz: 'Asia/Kolkata', details: location.origin,
  })}`;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}

function jumpButton(promiseId, date) {
  return actionButton(`See what happens on ${day(date)}`, 'secondary', async () => {
    const data = await call('/api/samples/jump', { promiseId });
    return [line(`Pretend date: ${day(data.pretendDate)}. Nothing was sent.`), stepCard(data.step)];
  });
}

function stepCard(step) {
  const card = document.createElement('article');
  card.className = 'card';
  card.append(element('h3', step.action_text), line(`Job: ${step.customer_label}`), line(`Promise: ${step.promise_text}`));
  if (step.message) card.append(line(`Draft message${step.sent_at ? '' : ' (not sent)'}: “${step.message}”`));
  card.append(line(`Why: ${step.reason}`), line(`Due: ${when(step.due_at, step.due_time)}`));
  if (step.message && !step.sent_at) {
    const link = element('a', 'Open in WhatsApp');
    link.href = `https://wa.me/?text=${encodeURIComponent(step.message)}`;
    link.target = '_blank';
    link.rel = 'noopener';
    card.append(link, actionButton('I sent it', 'secondary', async () => {
      const { checkAt } = await call('/api/next-steps/sent', { stepId: step.id });
      return [line(`Marked as sent. Orma checks again on ${day(checkAt)}.`),
        ...(step.is_sample ? [jumpButton(step.promise_id, checkAt)] : [calendarLink(step.customer_label, checkAt)])];
    }));
  }
  if (step.sent_at) card.append(line(`You sent this. Orma checks again on ${day(step.check_at)}.`));
  if (step.check_at && step.is_sample) card.append(jumpButton(step.promise_id, step.check_at));
  return card;
}

function updateCard(update) {
  const card = document.createElement('article');
  card.className = 'card';
  const [title, label] = {
    kept: ['Done', 'Yes, mark as done'],
    moved: ['New date', `Yes, move to ${update.dueDate && when(`${update.dueDate}T09:00:00+05:30`, update.dueTime)}`],
    closed: ['No longer needed', 'Yes, close it'],
  }[update.result];
  card.append(element('h3', `${title}: ${update.text}`), line(`From your message: “${update.evidence}”`), actionButton(label, '', async () => {
    const { dueAt } = await call('/api/promises/result', { promiseId: update.promiseId, result: update.result, dueDate: update.dueDate, dueTime: update.dueTime });
    return [line(dueAt ? `Saved. The new date is ${when(dueAt, update.dueTime)}.` : 'Saved. Orma will stop following up on this.')];
  }));
  return card;
}

function field(label, input) {
  const wrapper = element('label', label);
  wrapper.append(input);
  return wrapper;
}

function timeInput(value) {
  const input = document.createElement('input');
  input.type = 'time';
  input.value = value?.slice(0, 5) ?? '';
  return input;
}

function ownerChoice(promise, changed) {
  const group = document.createElement('fieldset');
  group.append(element('legend', 'Who will do this?'));
  const buttons = [['customer', 'Customer'], ['owner', 'Me']].map(([value, label]) => {
    const button = element('button', label, 'secondary');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(promise.owed_by === value));
    button.addEventListener('click', () => {
      promise.owed_by = value;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      changed();
    });
    return button;
  });
  group.append(...buttons);
  return group;
}

// The owner can correct everything the AI found before saving it.
function promiseCard(promise, context) {
  const card = document.createElement('article');
  card.className = 'card';
  const text = document.createElement('input');
  text.type = 'text';
  text.maxLength = 300;
  text.value = promise.text;
  const date = document.createElement('input');
  date.type = 'date';
  date.value = promise.due_date ?? '';
  const time = timeInput(promise.due_time);
  const save = actionButton('Confirm and save', '', async () => {
    const saved = await call('/api/promises/confirm', { promise: {
      ...context, text: text.value, owed_by: promise.owed_by, certainty: promise.certainty,
      date_text: promise.date_text, due_date: date.value || null, due_time: time.value || null, price_text: promise.price_text,
    } });
    form.remove();
    if (!saved.dueAt) return [line(`Saved: ${text.value}. It has no date, so Orma will not remind you.`)];
    return [line(`Saved: ${text.value}. Due ${when(saved.dueAt, time.value)}.`),
      context.isSample ? jumpButton(saved.id, saved.dueAt) : calendarLink(context.job, saved.dueAt, time.value || null)];
  });
  const button = save.querySelector('button');
  button.disabled = promise.owed_by === 'unclear';
  const form = document.createElement('div');
  form.append(
    element('h3', promise.certainty === 'tentative' ? 'Maybe a promise' : 'Promise'),
    field('What', text), field('Due date', date), field('Time (optional)', time), ownerChoice(promise, () => { button.disabled = false; }),
    line(`Amount: ${promise.price_text ?? 'Not stated'}`),
    line(`From your message: “${promise.evidence}”`),
  );
  card.append(form, save);
  return card;
}

function showReaderResult(data, context) {
  readerResult.replaceChildren(
    ...data.updates.map(updateCard),
    ...data.promises.map(promise => promiseCard(promise, { ...context, language: data.language })),
    ...data.questions.map(question => line(`Question for you: ${question}`)),
    ...data.notes.map(note => line(`Check: ${note}`)),
  );
  if (data.promises.length || data.updates.length) return;
  readerResult.prepend(line('No clear promises found.'));
  if (speakerInput.value !== 'customer') return;
  const mine = element('button', 'I wrote this myself', 'secondary');
  mine.type = 'button';
  mine.addEventListener('click', () => {
    speakerInput.value = 'owner';
    findPromises();
  });
  readerResult.append(line('Orma read this as your customer’s words.'), mine);
}

function promiseSummary(promise) {
  const card = document.createElement('article');
  card.className = 'card';
  const state = { open: '', due: 'Due · ', kept: 'Done · ', closed: 'Closed · ' }[promise.status];
  card.append(element('h3', promise.promise_text),
    line(`${state}${promise.customer_label} · ${owedNames[promise.owed_by]}${promise.price_text ? ` · ${promise.price_text}` : ''}`),
    line(`${promise.due_at ? `Due ${when(promise.due_at, promise.due_time)}` : 'No date'} · From ${sourceNames[promise.source]}${promise.is_sample ? ' · Made up' : ''}`));
  return card;
}

function savedCard(promise) {
  const card = promiseSummary(promise);
  const open = ['open', 'due'].includes(promise.status);
  if (open) {
    const date = document.createElement('input');
    date.type = 'date';
    if (promise.due_at) date.value = isoDay(promise.due_at);
    const time = timeInput(promise.due_time);
    const change = document.createElement('details');
    change.append(element('summary', 'Change'),
      actionButton('Mark as done', 'secondary', async () => {
        await call('/api/promises/result', { promiseId: promise.id, result: 'kept' });
        return [line('Saved.')];
      }),
      field('New date', date),
      field('New time (optional)', time),
      actionButton('Save new date', 'secondary', async () => {
        await call('/api/promises/result', { promiseId: promise.id, result: 'moved', dueDate: date.value, dueTime: time.value || null });
        return [line('Saved.')];
      }));
    if (promise.due_at && !promise.is_sample) card.append(calendarLink(promise.customer_label, promise.due_at, promise.due_time));
    if (promise.due_at && promise.is_sample && promise.status === 'open') card.append(jumpButton(promise.id, promise.due_at));
    card.append(change);
  }
  card.append(actionButton('Delete', 'danger', async () => {
    if (!confirm('Delete this promise for good?')) throw new Error('Not deleted.');
    await call('/api/promises/delete', { promiseId: promise.id });
    return [line('Deleted.')];
  }));
  return card;
}

async function loadLists() {
  await Promise.all([
    [plannerResult, '/api/planner/next-steps', data => data.nextSteps.map(stepCard), 'Nothing is due.'],
    [promisesResult, '/api/promises', data => {
      $('#jobs').replaceChildren(...[...new Set(data.promises.map(promise => promise.customer_label))].map(job => new Option(job)));
      return data.promises.map(savedCard);
    }, 'No promises saved yet.'],
  ].map(async ([area, path, cards, empty]) => {
    try {
      const nodes = cards(await call(path));
      area.replaceChildren(...(nodes.length ? nodes : [line(empty)]));
    } catch (error) {
      const retry = element('button', 'Try again', 'secondary');
      retry.type = 'button';
      retry.addEventListener('click', loadLists);
      area.replaceChildren(line(error.message), retry);
    }
  }));
}

async function start() {
  status.textContent = 'Loading…';
  try {
    const me = await call('/api/me');
    noticeVersion = me.noticeVersion;
    $('#email').textContent = `Signed in as ${me.email}`;
    $('#voice').hidden = !me.voice;
    $('#ask-voice').hidden = !me.voice;
    $('#contact').textContent = me.contact;
    $('#contact').href = `mailto:${me.contact}`;
    status.textContent = '';
    show(me.agreed ? 'app' : 'notice');
    if (me.agreed) await loadLists();
  } catch (error) {
    const query = new URLSearchParams(location.search);
    if (query.has('invite')) $('#sign-in').search = new URLSearchParams({ invite: query.get('invite') });
    const problem = {
      failed: 'Google sign-in did not finish. Try again.',
      invite: 'Orma is only open to invited testers. Open the invite link you were sent, then sign in.',
      full: 'Orma is full for now, so new people cannot join. If you joined before, sign in with the same Google account.',
    }[query.get('signin')];
    status.textContent = $('#signed-out').hidden ? error.message : problem ?? '';
  }
}

exampleInput.addEventListener('change', () => {
  if (!exampleInput.value) return;
  updateInput.value = exampleInput.value;
  jobInput.value ||= 'Example job';
  speakerInput.value = exampleInput.selectedOptions[0].dataset.speaker;
  sampleBox.checked = true;
  findPromises();
});

// Chats and emails are usually the customer's words. After a call or meeting, the owner sums it up.
const usualSpeaker = () => (['call', 'in_person'].includes(sourceInput.value) ? 'owner' : 'customer');
sourceInput.addEventListener('change', () => { speakerInput.value = usualSpeaker(); });
speakerInput.addEventListener('change', () => { speakerChosen = true; });

// Pasted words are usually the customer's; typed words are the owner's own. A choice made by hand wins.
updateInput.addEventListener('beforeinput', event => {
  const { value, selectionStart, selectionEnd } = updateInput;
  const startsNew = !(value.slice(0, selectionStart) + value.slice(selectionEnd)).trim();
  if (speakerChosen || !startsNew || !event.inputType.startsWith('insert')) return;
  speakerInput.value = event.inputType === 'insertFromPaste' ? usualSpeaker() : 'owner';
});

updateInput.addEventListener('paste', () => {
  // A new message replaces one that was already read, so its promises are not found twice.
  if (updateInput.value === lastRead) updateInput.select();
  setTimeout(findPromises);
});
jobInput.addEventListener('change', () => { if (waitingForJob) findPromises(); });
readUpdate.addEventListener('click', findPromises);

async function findPromises() {
  if (readUpdate.disabled) return;
  // Hidden in the box itself, so the owner sees exactly what was sent.
  updateInput.value = maskDetails(updateInput.value);
  waitingForJob = Boolean(updateInput.value.trim()) && !jobInput.value.trim();
  for (const [input, problem] of [[jobInput, 'Give this job a short name first.'], [updateInput, 'Paste or type an update first.']]) {
    if (!input.value.trim()) {
      readerResult.textContent = problem;
      input.focus();
      return;
    }
  }
  const context = { job: jobInput.value.trim(), source: sourceInput.value, isSample: sampleBox.checked };
  readUpdate.disabled = true;
  lastRead = updateInput.value;
  readerResult.textContent = 'Reading the update…';
  try {
    showReaderResult(await call('/api/read-update', { ...context, speaker: speakerInput.value, message: updateInput.value }), context);
  } catch (error) {
    readerResult.textContent = error.message;
  } finally {
    readUpdate.disabled = false;
  }
}

// Turns a button into a recorder and hands the spoken words to onText.
function voiceButton(button, result, { hint, language, onText }) {
  const label = button.textContent;
  let recorder = null;

  async function send(audio) {
    button.disabled = true;
    result.textContent = 'Turning your voice into text…';
    try {
      const response = await fetch(`/api/transcribe?language=${language()}`, { method: 'POST', body: audio });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      result.textContent = '';
      onText(data.text);
    } catch (error) {
      result.textContent = error instanceof TypeError
        ? 'Could not reach Orma. Check your connection and record again.' : error.message;
    } finally {
      button.disabled = false;
    }
  }

  button.addEventListener('click', async () => {
    if (recorder) {
      recorder.stop();
      return;
    }
    button.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported(type));
      const chunks = [];
      recorder = new MediaRecorder(stream, { mimeType });
      // Sarvam accepts up to 30 seconds.
      const timer = setTimeout(() => recorder?.stop(), 28_000);
      recorder.addEventListener('dataavailable', event => chunks.push(event.data));
      recorder.addEventListener('stop', () => {
        clearTimeout(timer);
        for (const track of stream.getTracks()) track.stop();
        recorder = null;
        button.textContent = label;
        send(new Blob(chunks, { type: mimeType }));
      }, { once: true });
      recorder.start();
      button.textContent = 'Stop recording';
      result.textContent = hint;
    } catch {
      recorder = null;
      result.textContent = 'Could not use the microphone. Allow it in your browser, or type instead.';
    } finally {
      button.disabled = false;
    }
  });
}

const voiceResult = $('#voice-result');
voiceButton($('#record'), voiceResult, {
  hint: 'Recording, up to 28 seconds. Say the job, who will do what, and when. Leave out names and phone numbers.',
  language: () => $('#language').value,
  onText(text) {
    const typed = updateInput.value === lastRead ? '' : updateInput.value.trim();
    updateInput.value = [typed, text].filter(Boolean).join('\n');
    speakerInput.value = 'owner';
    voiceResult.textContent = 'Check the details below, especially dates and amounts.';
    findPromises();
  },
});

const [questionInput, askButton, askResult] = ['#question', '#ask', '#ask-result'].map($);
$('#ask-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (askButton.disabled) return;
  questionInput.value = maskDetails(questionInput.value.trim());
  if (!questionInput.value) {
    askResult.textContent = 'Type or say a question first.';
    questionInput.focus();
    return;
  }
  askButton.disabled = true;
  askResult.textContent = 'Checking your promises…';
  try {
    const { answer, promises } = await call('/api/ask', { question: questionInput.value });
    askResult.replaceChildren(line(answer), ...promises.map(promise => promiseSummary(promise)));
  } catch (error) {
    askResult.textContent = error.message;
  } finally {
    askButton.disabled = false;
  }
});
voiceButton($('#ask-voice'), $('#ask-voice-result'), {
  hint: 'Listening, up to 28 seconds. Leave out names and phone numbers. Sarvam AI may keep recordings and use them to improve its AI.',
  language: () => '',
  onText(text) {
    questionInput.value = text;
    $('#ask-form').requestSubmit();
  },
});

$('#agree-box').addEventListener('change', event => { $('#agree').disabled = !event.target.checked; });
$('#agree').addEventListener('click', async () => {
  try {
    await call('/api/agree', { noticeVersion });
    await start();
  } catch (error) {
    $('#agree-result').textContent = error.message;
  }
});

async function leave(path) {
  try {
    await call(path, {});
    location.replace('/');
  } catch (error) {
    $('#account-result').textContent = error.message;
  }
}
$('#sign-out').addEventListener('click', () => leave('/api/sign-out'));
$('#delete-account').addEventListener('click', () => {
  if (confirm('Delete your account and every saved promise for good? This cannot be undone.')) leave('/api/account/delete');
});

start();
