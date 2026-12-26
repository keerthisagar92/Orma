import assert from 'node:assert/strict';
import test from 'node:test';
import { tokenCounts } from '../src/tokens.js';

test('token counts keep only the three numbers', () => {
  assert.deepEqual(tokenCounts({ input_tokens: 4200, input_tokens_details: { cached_tokens: 1024 }, output_tokens: 310, note: 'Meera' }),
    { input_tokens: 4200, cached_tokens: 1024, output_tokens: 310 });
  assert.equal(tokenCounts({ input_tokens: 10, output_tokens: 5 }).cached_tokens, 0);
});

test('a reply without token counts is not counted as zero', () => {
  assert.equal(tokenCounts(undefined), null);
  assert.equal(tokenCounts({ input_tokens: 10 }), null);
});
