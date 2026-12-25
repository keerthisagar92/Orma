import assert from 'node:assert/strict';
import test from 'node:test';
import { checkAmount, priceLabel, readAmount, totalLabel } from '../src/amounts.js';

test('reads the exact amounts owners type and nothing vague', () => {
  const clear = { '₹45,000': 45000, '45k': 45000, '45 K': 45000, '1.2 lakh': 120000, '₹1.5L': 150000, 'Rs 45,000': 45000, 'Rs. 45,000/-': 45000,
    '45,000 rupees': 45000, '45000': 45000, 'INR 500.50': 500.5, '₹1,20,000': 120000, '120,000': 120000, '2 crore': 20000000, '1.15 lakh': 115000 };
  for (const [text, amount] of Object.entries(clear)) assert.equal(readAmount(text), amount, text);
  for (const text of ['around 50k', '40-50k', '50k to 60k', '₹4,50', '500 per plate', '$500', '45 units', 'constructor', '9876543210', '0', '', null]) assert.equal(readAmount(text), null, String(text));
});

test('the owner decides when the rule and the AI disagree', () => {
  assert.equal(checkAmount('1.2 lakh', 120000), 120000);
  assert.equal(checkAmount('1.2 lakh', 12000), null);
  assert.equal(checkAmount('50k', null), null);
  assert.equal(checkAmount('forty-five thousand', 45000), 45000);
  assert.equal(checkAmount('forty-five thousand', '45000'), null);
});

test('totals say how many deals were left out', () => {
  assert.equal(totalLabel([120000, 500.5]), '₹1,20,500.50');
  assert.equal(totalLabel([45000, null, undefined]), '₹45,000, 2 not counted');
  assert.equal(totalLabel([null]), null);
  assert.equal(priceLabel('1.2 lakh', 120000), '1.2 lakh (₹1,20,000)');
  assert.equal(priceLabel('₹45,000', 45000), '₹45,000');
  assert.equal(priceLabel('around 50k', null), 'around 50k');
});
