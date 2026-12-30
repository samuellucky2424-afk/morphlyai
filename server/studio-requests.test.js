import assert from 'node:assert/strict';
import { test } from 'node:test';
import { retryStudioRequest, studioImageLimit } from '../public/studio-requests.js';

test('a lost Studio submission response retries the same request', async () => {
  const submission = { requestId: 'same-client-request' };
  const requests = [], pauses = [];
  const result = await retryStudioRequest(async () => {
    requests.push(submission);
    if (requests.length === 1) throw new TypeError('Network disconnected');
    return { id: 'existing-job' };
  }, { delays: [1500, 4000], pause: async milliseconds => { pauses.push(milliseconds); } });
  assert.deepEqual(result, { id: 'existing-job' });
  assert.deepEqual(requests, [submission, submission]);
  assert.deepEqual(pauses, [1500]);
});

test('Studio reconnects on temporary errors and surfaces input errors immediately', async () => {
  const responses = [504, 429, 413];
  let reconnects = 0;
  await assert.rejects(retryStudioRequest(async () => {
    throw Object.assign(new Error('Failed request'), { status: responses.shift() });
  }, { delays: [1, 2, 3], onRetry: () => { reconnects++; }, pause: async () => {} }), { status: 413 });
  assert.equal(reconnects, 2);
  assert.equal(responses.length, 0);
});

test('all seven ad references fit the Studio upload budget', () => {
  assert.equal(studioImageLimit(1), 1_350_000);
  assert.ok(studioImageLimit(7) * 7 <= 4_000_000);
  assert.ok(studioImageLimit(7, 2_000_000) * 7 + 2_000_000 <= 4_000_000);
});
