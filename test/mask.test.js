import assert from 'node:assert/strict';
import { test } from 'node:test';
import { maskDetails } from '../public/mask.js';

test('hides phone numbers, emails, UPI IDs and long ID numbers', () => {
  for (const [text, expected] of [
    ['Call +91 98765 43210', 'Call [number hidden]'],
    ['98-76-54-32-10', '[number hidden]'],
    ['फ़ोन ९८७६५४३२१०', 'फ़ोन [number hidden]'],
    ['Aadhaar 1234 5678 9012.', 'Aadhaar [number hidden].'],
    ['a.b@x.com or ravi@okaxis', '[address hidden] or [address hidden]'],
  ]) assert.equal(maskDetails(text), expected);
});

test('keeps prices and dates, and a second pass changes nothing', () => {
  const text = '₹2,50,000 or Rs. 12000000 by 2026-12-30, 30-12-2026 10:32, 25.12.26, 5 Jan, ₹10000-15000';
  assert.equal(maskDetails(text), text);
  const hidden = maskDetails('98765 43210 a@b.in');
  assert.equal(maskDetails(hidden), hidden);
});
