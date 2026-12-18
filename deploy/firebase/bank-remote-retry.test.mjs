import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestClassification } from './bank-remote-retry.mjs';

test('retries transient timeouts and returns the verified response', async () => {
  let calls = 0; const waits = [];
  const result = await requestClassification(async () => ++calls < 3 ? { status: 504, body: { error: 'timeout' } } : { status: 200, body: { assignments: [1] } },
    { delay: async ms => waits.push(ms) });
  assert.equal(calls, 3); assert.deepEqual(waits, [5000, 10000]); assert.deepEqual(result.assignments, [1]);
});

test('quota failure stops immediately and repeated timeout stops after three attempts', async () => {
  let calls = 0;
  await assert.rejects(() => requestClassification(async () => { calls++; return { status: 429, body: {} }; }, { delay: async () => {} }), { status: 429 });
  assert.equal(calls, 1);
  calls = 0;
  await assert.rejects(() => requestClassification(async () => { calls++; return { status: 504, body: {} }; }, { delay: async () => {} }), { status: 504 });
  assert.equal(calls, 3);
});
