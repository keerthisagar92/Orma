import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerLanguage, englishName, findCorrections, findLessons, learningWords, nameStem } from '../src/lessons.js';

const date = (phrase, chosen, day) => ({ kind: 'date', phrase, chosen, day });

test('learns a date only after the same correction twice', () => {
  const second = date('by the weekend', '2027-01-03', '2026-12-30');
  const first = date('this weekend', '2026-12-27', '2026-12-25');
  assert.deepEqual(findLessons([first]), []);
  assert.deepEqual(findLessons([second, first]), [{ kind: 'date', words: 'weekend', means: 'Sunday' }]);
});

test('learns days after the message when the weekday differs', () => {
  const rows = [date('soon', '2027-01-01', '2026-12-30'), date('soon', '2026-12-27', '2026-12-25')];
  assert.deepEqual(findLessons(rows), [{ kind: 'date', words: 'soon', means: '2 days after the message' }]);
});

test('drops a lesson when the latest correction disagrees', () => {
  const rows = ['19:00', '18:00', '18:00'].map(chosen => ({ kind: 'time', phrase: 'Friday evening', chosen }));
  assert.deepEqual(findLessons(rows), []);
  assert.deepEqual(findLessons(rows.slice(1)), [{ kind: 'time', words: 'evening', means: '18:00' }]);
});

test('learns who does a kind of work from two examples', () => {
  const rows = ['Buy the tiles', 'Buy the paint'].map(phrase => ({ kind: 'who', phrase, chosen: 'customer' }));
  assert.deepEqual(findLessons(rows), [{ kind: 'who', words: 'Buy the tiles; Buy the paint', means: 'customer' }]);
});

test('the same correction in two languages is learned once, in English', () => {
  const correct = (words, english, language) => findCorrections({ due_date: null },
    { dateText: words, dueDate: '2026-12-27' }, { dateText: learningWords(words, english, language) })
    .map(row => ({ ...row, day: '2026-12-25' }));
  const rows = [...correct('ഈ ആഴ്ചാവസാനം', 'this weekend', 'Malayalam'), ...correct('by the weekend', 'at the end of the week', 'English')];
  assert.deepEqual(findLessons(rows), [{ kind: 'date', words: 'weekend', means: 'Sunday' }]);
});

test('names are saved in English letters, or as written when there is no usable English spelling', () => {
  const names = [{ written: 'പ്രിയ', english: 'Priya' }, { written: 'राहुल', english: 'राहुल' }];
  assert.equal(englishName(names, 'പ്രിയ'), 'Priya');
  assert.equal(englishName(names, 'राहुल'), 'राहुल');
  assert.equal(englishName(names, 'மீரா'), 'மீரா');
  assert.equal(englishName(names, 'Zoë'), 'Zoë');
  assert.equal(englishName(names, null), null);
});

test('a name is found when the sentence changes its last letter', () => {
  assert.ok('രാഹുലിന് ഞാൻ ക്വട്ടേഷൻ അയക്കും'.includes(nameStem('രാഹുൽ')));
  assert.equal(nameStem('Rahul'), 'Rahul');
});

test('answers in the language the question is written in, whatever names it holds', () => {
  assert.equal(answerLanguage('ನಮಸ್ಕಾರ'), 'Kannada');
  assert.equal(answerLanguage('Priya എന്താണ് ചെയ്യാനുള്ളത്?'), 'Malayalam');
  assert.match(answerLanguage('Hi, how are you?'), /^English/);
});
