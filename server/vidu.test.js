import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createVidu, viduModels, viduDuration, viduResolution, viduSettled, viduVideo, viduCredits } from './vidu.js';

function stubTransport(response) {
  const calls = [];
  const transport = async (url, options) => {
    calls.push({ url, options, body: options.body ? JSON.parse(options.body) : null });
    return {
      ok: response.ok ?? true,
      status: response.status ?? 200,
      json: async () => response.body ?? {},
    };
  };
  return { transport, calls };
}

test('createVidu rejects an empty configuration', () => {
  assert.throws(() => createVidu({ key: '' }), /Invalid Vidu configuration/);
  assert.throws(() => createVidu({ key: 'x'.repeat(401) }), /Invalid Vidu configuration/);
});

test('submit posts an image-to-video task with the Token header and returns the task id', async () => {
  const { transport, calls } = stubTransport({ body: { task_id: 'task_abc123', state: 'created' } });
  const vidu = createVidu({ key: 'secret-key', transport });
  const id = await vidu.submit({ image: 'data:image/png;base64,AAAA', prompt: '  a slow push in  ', duration: 99, resolution: 'bogus', seed: 7 });
  assert.equal(id, 'task_abc123');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.vidu.com/ent/v2/img2video');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers.Authorization, 'Token secret-key');
  assert.deepEqual(calls[0].body, {
    model: viduModels.video,
    images: ['data:image/png;base64,AAAA'],
    prompt: 'a slow push in',
    is_rec: false,
    duration: 16,
    resolution: '720p',
    audio: true,
    seed: 7,
  });
});

test('submit asks Vidu to recommend a prompt when none is given', async () => {
  const { transport, calls } = stubTransport({ body: { task_id: 'task_def456' } });
  const vidu = createVidu({ key: 'k', transport });
  await vidu.submit({ image: 'https://example.com/a.png', resolution: '1080p', audio: false });
  assert.equal(calls[0].body.is_rec, true);
  assert.equal('prompt' in calls[0].body, false);
  assert.equal(calls[0].body.resolution, '1080p');
  assert.equal(calls[0].body.audio, false);
  assert.equal(calls[0].body.duration, 5);
});

test('submit requires an image and a returned task id', async () => {
  const vidu = createVidu({ key: 'k', transport: stubTransport({ body: { task_id: 'task_ok1234' } }).transport });
  await assert.rejects(() => vidu.submit({ image: '' }), /start image is required/);
  const noId = createVidu({ key: 'k', transport: stubTransport({ body: { state: 'created' } }).transport });
  await assert.rejects(() => noId.submit({ image: 'data:image/png;base64,AA' }), /did not return a task ID/);
});

test('submit flags an out-of-credits rejection so the gateway refunds', async () => {
  const vidu = createVidu({ key: 'k', transport: stubTransport({ ok: false, status: 402, body: { err_code: 'insufficient credits' } }).transport });
  await vidu.submit({ image: 'data:image/png;base64,AA' }).then(
    () => assert.fail('expected rejection'),
    error => assert.equal(error.rejection, 'provider-billing'),
  );
});

test('status polls the creations endpoint and validates the id', async () => {
  const { transport, calls } = stubTransport({ body: { id: 'task_abc123', state: 'processing' } });
  const vidu = createVidu({ key: 'k', transport });
  const result = await vidu.status('task_abc123');
  assert.equal(result.state, 'processing');
  assert.equal(calls[0].url, 'https://api.vidu.com/ent/v2/tasks/task_abc123/creations');
  assert.equal(calls[0].options.method, 'GET');
  assert.throws(() => vidu.status('bad id!'), /Invalid Vidu task ID/);
});

test('helpers clamp inputs and read a creations result', () => {
  assert.equal(viduDuration(2), 3);
  assert.equal(viduDuration(20), 16);
  assert.equal(viduDuration('x'), 5);
  assert.equal(viduResolution('4K'), '4K');
  assert.equal(viduResolution('nope'), '720p');

  assert.equal(viduSettled({ state: 'processing' }), false);
  assert.equal(viduSettled({ state: 'success' }), true);
  assert.equal(viduSettled({ state: 'failed' }), true);

  assert.equal(viduVideo({ state: 'processing' }), null);
  assert.deepEqual(
    viduVideo({ state: 'success', creations: [{ url: 'https://v/clip.mp4', cover_url: 'https://v/cover.jpg' }] }),
    { url: 'https://v/clip.mp4', cover: 'https://v/cover.jpg' },
  );
  assert.equal(viduVideo({ state: 'success', creations: [] }), null);

  assert.equal(viduCredits({ credits: 4 }), 4);
  assert.equal(viduCredits({ credits: -1 }), null);
  assert.equal(viduCredits({}), null);
});
