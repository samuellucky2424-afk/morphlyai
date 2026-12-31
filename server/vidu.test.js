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
  await assert.rejects(() => vidu.submit({ image: '' }), /image is required/);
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
  assert.equal(viduCredits({ credits: null }), null);
  assert.equal(viduCredits({ credits: '' }), null);
  assert.equal(viduCredits({ credits: 0 }), 0);
});

test('submitMv posts images + audio to the MV endpoint and returns the task id', async () => {
  const { transport, calls } = stubTransport({ body: { task_id: 'mv_task_01' } });
  const vidu = createVidu({ key: 'k', transport });
  const id = await vidu.submitMv({
    images: ['data:image/jpeg;base64,/9j/'], audio: 'data:audio/mpeg;base64,SUQ=', prompt: ' upbeat ',
    quality: 'high', aspect: '9:16', resolution: '1080p', lipSync: true, addSubtitle: true, language: 'en',
  });
  assert.equal(id, 'mv_task_01');
  assert.equal(calls[0].url, 'https://api.vidu.com/ent/v2/one-click/mv');
  assert.deepEqual(calls[0].body.images, ['data:image/jpeg;base64,/9j/']);
  assert.equal(calls[0].body.audio_url, 'data:audio/mpeg;base64,SUQ=');
  assert.equal(calls[0].body.quality, 'high');
  assert.equal(calls[0].body.resolution, '1080p');
  assert.equal(calls[0].body.lip_sync, true);
  assert.equal(calls[0].body.add_subtitle, true);
  assert.equal(calls[0].body.prompt, 'upbeat');
  await assert.rejects(() => vidu.submitMv({ images: [], audio: 'data:audio/mpeg;base64,x' }), /images are required/);
  await assert.rejects(() => vidu.submitMv({ images: ['data:image/jpeg;base64,x'], audio: '' }), /audio track is required/);
});

test('submitDramaAds posts to the template endpoint with a clamped duration', async () => {
  const { transport, calls } = stubTransport({ body: { task_id: 'ad_task_01' } });
  const vidu = createVidu({ key: 'k', transport });
  const id = await vidu.submitDramaAds({ duration: 99, prompt: 'Sell it', images: ['data:image/png;base64,iVB'], aspect: '16:9', resolution: '1080p', bgm: true });
  assert.equal(id, 'ad_task_01');
  assert.equal(calls[0].url, 'https://api.vidu.com/ent/v2/template');
  assert.equal(calls[0].body.template, 'short_drama_ads');
  assert.equal(calls[0].body.duration, 30);
  assert.equal(calls[0].body.resolution, '1080p');
  assert.equal(calls[0].body.bgm, true);
});

test('submitNarrated posts to the v1 explain-comic endpoint and maps assets to image_uri', async () => {
  const { transport, calls } = stubTransport({ body: { id: 'np_task_01' } });
  const vidu = createVidu({ key: 'k', transport });
  const id = await vidu.submitNarrated({
    scriptName: 'The Last Letter', scriptContent: 'Scene one. Scene two.',
    assets: [{ id: 'c1', type: 'character', name: 'Mara', image: 'data:image/jpeg;base64,/9j/' }],
    resolution: '1080p', aspect: '9:16', style: 'cinematic', language: 'en', ttsSpeed: 1.2, lipsync: true, addSubtitle: false,
  });
  assert.equal(id, 'np_task_01');
  assert.equal(calls[0].url, 'https://api.vidu.com/ent/v1/explain-comic/tasks');
  assert.equal(calls[0].body.script_name, 'The Last Letter');
  assert.equal(calls[0].body.language, 'en');
  assert.equal(calls[0].body.assets[0].image_uri, 'data:image/jpeg;base64,/9j/');
  assert.equal(calls[0].body.assets[0].name, 'Mara');
  assert.equal(calls[0].body.enable_lipsync, true);
  assert.equal(calls[0].body.tts_speed, 1.2);
  await assert.rejects(() => vidu.submitNarrated({ scriptName: '', scriptContent: 'x' }), /title is required/);
  await assert.rejects(() => vidu.submitNarrated({ scriptName: 'T', scriptContent: '' }), /script is required/);
});

test('submitTrending sends the source and references with source audio removed', async () => {
  const { transport, calls } = stubTransport({ body: { task_id: 'tr_task_01' } });
  const vidu = createVidu({ key: 'k', transport });
  const id = await vidu.submitTrending({ video: 'https://v/clip.mp4', images: ['data:image/png;base64,iVB'], aspect: '3:4', resolution: '720p', removeAudio: false });
  assert.equal(id, 'tr_task_01');
  assert.equal(calls[0].url, 'https://api.vidu.com/ent/v2/trending-replicate');
  assert.deepEqual(calls[0].body, { video_url: 'https://v/clip.mp4', images: ['data:image/png;base64,iVB'],
    aspect_ratio: '3:4', resolution: '720p', remove_audio: true });
  await assert.rejects(() => vidu.submitTrending({ video: '', images: ['data:image/png;base64,x'] }), /source video is required/);
});

test('submitEdit sends the video, prompt and images to the offline S3 editor', async () => {
  const { transport, calls } = stubTransport({ body: { task_id: '900000000000000103', state: 'created' } });
  const vidu = createVidu({ key: 'k', transport });
  assert.equal(await vidu.submitEdit({ video: 'https://v.example.test/a.mp4', prompt: ' Snow ', images: ['data:a'], resolution: '2K', requestId: 'run-1' }), '900000000000000103');
  assert.equal(calls[0].url, 'https://api.vidu.com/ent/s_editing/offline');
  assert.equal(calls[0].options.headers['X-Request-ID'], 'run-1');
  assert.deepEqual(calls[0].body, { model: 'vidu-s3', video: 'https://v.example.test/a.mp4', resolution: '2K', watermark: false,
    actions: [{ time_s: 0, prompt: 'Snow', images: ['data:a'] }] });
});

test('createLive returns only what the browser needs, and refuses an incomplete session', async () => {
  const body = { live: { id: '123', model: 'vidu-s3', live_duration: 600 }, client_secret: 's', render_uid: 'r', rtc: { token: 't', user_id: 'u', app_id: 'a' } };
  const vidu = createVidu({ key: 'k', transport: stubTransport({ body }).transport });
  assert.deepEqual(await vidu.createLive({ prompt: 'Snow', resolution: '720p' }),
    { id: '123', secret: 's', renderUid: 'r', rtc: { token: 't', userId: 'u' }, maxSeconds: 600 });
  const old = createVidu({ key: 'k', transport: stubTransport({ body: { ...body, live: { id: '123', model: 'vidu-s2' } } }).transport });
  await assert.rejects(() => old.createLive({ prompt: 'Snow' }), /did not return a live session/);
});

test('endLive takes over the control connection and hangs up', async () => {
  const sent = [];
  class Socket extends EventTarget {
    constructor(url, options) {
      super();
      assert.match(url, /^wss:\/\/api\.vidu\.com\/live\/s_editing\/realtime\/123\/stream\?conn_id=/);
      assert.equal(options.headers.Authorization, 'Token k');
      queueMicrotask(() => this.dispatchEvent(new Event('open')));
    }
    send(text) {
      const message = JSON.parse(text);
      sent.push(message.type);
      if (message.type === 1) this.dispatchEvent(Object.assign(new Event('message'), { data: JSON.stringify({ type: 2, payload: { conn_init_ack: { success: true } } }) }));
      if (message.type === 5) this.dispatchEvent(new Event('close'));
    }
    close() {}
  }
  await createVidu({ key: 'k', Socket }).endLive('123');
  assert.deepEqual(sent, [1, 5]);
});
