import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createPreviewCloud } from './preview-cloud.js';
import { createPreviewHandler, validateRun } from './preview-http.js';

const origin = 'https://morphly-preview.example.test';
let calls = 0;
const handle = createPreviewHandler({
  env: { MORPHLY_ORIGIN: origin },
  demoProvider: { async run() { calls++; return { text: 'Final answer.' }; } },
});

function job(body = {}, requestOrigin = origin) {
  return new Request(origin + '/api/jobs', {
    method: 'POST', headers: { Origin: requestOrigin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestId: randomUUID(), threadId: randomUUID(), mode: 'reason', prompt: 'Demo question', ...body }),
  });
}

test('validateRun accepts a well-formed Creative Studio video request', () => {
  const image = 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(40);
  const run = validateRun({
    requestId: randomUUID(), threadId: randomUUID(), mode: 'video', prompt: 'a slow push in',
    images: [image], resolution: '720p', duration: 8, seed: 42,
  });
  assert.equal(run.mode, 'video');
  assert.equal(run.resolution, '720p');
  assert.equal(run.duration, 8);
  assert.equal(run.audio, true);
  assert.equal(run.seed, 42);
  assert.deepEqual(run.images, [image]);
});

test('validateRun rejects malformed Creative Studio video requests', () => {
  const image = 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(40);
  const base = { requestId: randomUUID(), threadId: randomUUID(), mode: 'video', prompt: 'move it',
    images: [image], resolution: '720p', duration: 5 };
  assert.throws(() => validateRun({ ...base, images: undefined }), /JPEG or PNG images/);
  assert.throws(() => validateRun({ ...base, images: [image, image] }), /exactly one image/);
  assert.throws(() => validateRun({ ...base, resolution: '8K' }), /resolution/);
  assert.throws(() => validateRun({ ...base, duration: 7 }), /duration/);
  assert.throws(() => validateRun({ ...base, audio: 'yes' }), /audio/);
  assert.throws(() => validateRun({ ...base, seed: -1 }), /seed/);
  assert.throws(() => validateRun({ ...base, aspect: '5:2' }), /aspect ratio/);
  // Reference-to-video and the other reference tools accept several images.
  const ref = validateRun({ ...base, source: 'reference', images: [image, image], aspect: '16:9' });
  assert.equal(ref.source, 'reference');
  assert.equal(ref.aspect, '16:9');
  const ad = validateRun({ requestId: randomUUID(), threadId: randomUUID(), mode: 'ads',
    prompt: 'a bright product spot', images: [image], resolution: '720p', duration: 8 });
  assert.equal(ad.mode, 'ads');
});

test('validateRun accepts the Vidu solution tools and normalizes their fields', () => {
  const image = 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(40);
  const track = seconds => {
    const wav = Buffer.alloc(44 + 100 * seconds);
    wav.write('RIFF'); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt32LE(100, 28);
    wav.write('data', 36); wav.writeUInt32LE(100 * seconds, 40);
    return 'data:audio/wav;base64,' + wav.toString('base64');
  };
  const audio = track(42);
  const id = () => ({ requestId: randomUUID(), threadId: randomUUID() });

  // Short Drama Ads: images + brief + a duration from its own set + optional background music.
  const dramaads = validateRun({ ...id(), mode: 'dramaads', prompt: 'Launch our sneaker', images: [image], resolution: '1080p', duration: 20, bgm: true });
  assert.equal(dramaads.mode, 'dramaads');
  assert.equal(dramaads.duration, 20);
  assert.equal(dramaads.bgm, true);
  assert.deepEqual(dramaads.images, [image]);
  assert.throws(() => validateRun({ ...id(), mode: 'dramaads', prompt: 'x', images: [image], resolution: '1080p', duration: 17 }), /duration/);

  // Music Video: prompt optional, audio track required, length measured on the server.
  const mv = validateRun({ ...id(), mode: 'mv', images: [image], track: audio, resolution: '1080p', audioSeconds: 10, mvQuality: 'high', lipSync: true });
  assert.equal(mv.mode, 'mv');
  assert.equal(mv.track, audio);
  assert.equal(mv.audioSeconds, 42);
  assert.equal(mv.mvQuality, 'high');
  assert.equal(mv.lipSync, true);
  assert.equal(mv.prompt, 'Music Video'); // falls back to the tool name when no prompt is given
  assert.throws(() => validateRun({ ...id(), mode: 'mv', images: [image], track: 'not-audio', resolution: '1080p' }), /audio track/);
  for (const [seconds, options, message] of [[400, {}, /5 minutes/], [200, { lipSync: true }, /3 minutes/], [42, { lipSync: true, resolution: '540p' }, /720p/]]) {
    assert.throws(() => validateRun({ ...id(), mode: 'mv', images: [image], track: track(seconds), resolution: '1080p', ...options }), message);
  }
  assert.throws(() => validateRun({ ...id(), mode: 'mv', images: [image], track: 'data:audio/mpeg;base64,' + 'A'.repeat(200), resolution: '1080p' }), /couldn’t be read/);
  assert.throws(() => validateRun({ ...id(), mode: 'dramaads', prompt: 'x', images: [image], resolution: '540p', duration: 15 }), /resolution/);
  assert.throws(() => validateRun({ ...id(), mode: 'shortplay', scriptName: 'T', scriptContent: 'a'.repeat(3001), resolution: '1080p' }), /3,000/);

  // Short Play (narrated drama): title + script, optional character assets.
  const play = validateRun({ ...id(), mode: 'shortplay', scriptName: 'The Last Letter', scriptContent: 'Scene one. Scene two.',
    assets: [{ id: 'c1', type: 'character', name: 'Mara', image }], resolution: '1080p', language: 'en', ttsSpeed: 1.2 });
  assert.equal(play.mode, 'shortplay');
  assert.equal(play.scriptName, 'The Last Letter');
  assert.equal(play.prompt, 'The Last Letter');
  assert.equal(play.assets[0].name, 'Mara');
  assert.equal(play.language, 'en');
  assert.throws(() => validateRun({ ...id(), mode: 'shortplay', scriptName: '', scriptContent: 'x', resolution: '1080p' }), /title of up to 20/);
  assert.throws(() => validateRun({ ...id(), mode: 'shortplay', scriptName: 'T', scriptContent: '', resolution: '1080p' }), /script of up to/);

});

test('Trending Replicate requires an owned upload reference, usable images and permission', () => {
  const upload = randomUUID() + '.mov';
  const image = 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(40);
  const base = { requestId: randomUUID(), threadId: randomUUID(), mode: 'trending', upload,
    images: Array(7).fill(image), resolution: '1080p', aspect: '4:3', consent: true };
  const run = validateRun({ ...base, videoSeconds: 1, removeAudio: false });
  assert.deepEqual([run.upload, run.images.length, run.resolution, run.aspect], [upload, 7, '1080p', '4:3']);
  assert.deepEqual([run.prompt, run.trendingPrompt, run.videoSeconds, run.removeAudio], ['Trending Replicate', '', undefined, undefined]);
  assert.equal(validateRun({ ...base, prompt: ' Change the background. ' }).trendingPrompt, 'Change the background.');
  for (const [fields, message] of [
    [{ upload: undefined, video: 'https://example.test/video.mp4' }, /uploaded source video/],
    [{ upload: '../' + upload }, /uploaded source video/],
    [{ images: Array(8).fill(image) }, /1 to 7/],
    [{ images: [] }, /1 to 7/],
    [{ aspect: '4:1' }, /aspect ratio/],
    [{ resolution: '2K' }, /resolution/],
    [{ prompt: 'x'.repeat(2001) }, /2000 characters/],
    [{ consent: 'true' }, /permission/],
  ]) assert.throws(() => validateRun({ ...base, ...fields }), message);
});

test('the Vercel guest preview only invokes the demo and sets credit amounts on the server', async () => {
  const status = await handle(new Request(origin + '/api/session'));
  assert.equal((await status.json()).authAvailable, false);
  const response = await handle(job({ charged: 0, provider: 'runpod', endpoint: 'untrusted' }));
  assert.equal(response.status, 202);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const result = await response.json();
  assert.equal(result.job.charged, 22);
  assert.equal(result.job.output.text, 'Final answer.');
});

test('request verification rejects foreign writes, invalid modes and oversized content', async () => {
  const before = calls;
  assert.equal((await handle(job({}, 'https://other.example.test'))).status, 403);
  assert.equal((await handle(job({ mode: '__proto__' }))).status, 400);
  assert.equal((await handle(job({ prompt: 'a'.repeat(6100) }))).status, 400);
  assert.equal((await handle(job({ other: 'a'.repeat(64000) }))).status, 413);
  assert.equal(calls, before);
});

test('accepts the configured custom host and keeps writes same-origin', async () => {
  const customOrigin = 'https://ai.example.test';
  const preview = createPreviewHandler({
    env: { MORPHLY_ORIGIN: origin, MORPHLY_CUSTOM_ORIGIN: customOrigin, MORPHLY_LIVE: '1' },
    cloud: { async handle() { return null; } },
  });
  const session = await preview(new Request(customOrigin + '/api/session'));
  assert.equal(session.status, 200);
  assert.deepEqual(await session.json(), { account: null, authAvailable: true, live: true });
  assert.equal((await preview(new Request(origin + '/api/session'))).status, 200);
  assert.equal((await preview(new Request('https://other.example.test/api/session'))).status, 403);
  for (const requestOrigin of [origin, 'https://other.example.test']) {
    const logout = new Request(customOrigin + '/api/auth/logout', {
      method: 'POST', headers: { Origin: requestOrigin },
    });
    assert.equal((await preview(logout)).status, 403);
  }
  const sameOriginWrite = new Request(customOrigin + '/api/jobs', {
    method: 'POST', headers: { Origin: customOrigin, 'Sec-Fetch-Site': 'same-origin' },
  });
  assert.equal((await preview(sameOriginWrite)).status, 401);
});

test('a new signed-in live account can reach model activation without a tester list or checkout', async () => {
  const account = { id: randomUUID(), email: 'new-account@example.test' };
  const cookie = '__Host-morphly-preview=' + 'a'.repeat(64);
  const env = {
    MORPHLY_ORIGIN: origin, MORPHLY_LIVE: '1', MORPHLY_TEXT_PROVIDER: 'runpod', MORPHLY_ACTIVATION_CREDITS: '24',
    SUPABASE_URL: 'https://morphly-test.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'fixture-supabase-key',
    SUPABASE_DATABASE_URL: 'postgres://fixture.example.test/db', RUNPOD_ENDPOINT_ID: 'fixture-endpoint',
    RUNPOD_LIVE_API_KEY: 'fixture-runpod-key',
  };
  const cloud = createPreviewCloud({
    env,
    makePool: () => ({ async begin(work) {
      return work(async (parts) => {
        const sql = parts.join(' ');
        if (sql.includes('select owner_id as id, email')) return [account];
        if (sql.includes(' as owed')) return [{ available: 0, owed: 0, reserved: 0, spent: 0 }];
        if (sql.includes('count(*) filter')) return [{ open: 0, gpu: 0 }];
        if (sql.includes('greatest(available - referral_debit')) return [{ available: 0 }];
        return [];
      });
    } }),
    transport() { assert.fail('These requests must not spend GPU credits'); },
  });
  const live = createPreviewHandler({ env, cloud });
  const session = await live(new Request(origin + '/api/session?wallet', { headers: { cookie } }));
  const state = await session.json();
  assert.equal(session.status, 200);
  assert.equal(state.provider, 'runpod');
  assert.equal(state.model.available, true);
  assert.equal(state.model.state, 'asleep');

  const start = headers => live(new Request(origin + '/api/model/start', {
    method: 'POST', headers: { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ requestId: randomUUID(), cost: 24 }),
  }));
  assert.equal((await start({})).status, 404);
  assert.equal((await start({ cookie })).status, 402);
});

test('Supabase readiness reports only component status on the protected deployment', async () => {
  const url = new Request(origin + '/api/health?check=supabase');
  assert.equal((await handle(url)).status, 503);
  const withCloud = createPreviewHandler({
    env: { MORPHLY_ORIGIN: origin },
    cloud: { async readiness() { return { database: 'ready', auth: 'unavailable' }; } },
  });
  const response = await withCloud(url);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { status: 'unavailable', database: 'ready', auth: 'unavailable' });
});

test('the web fallback requires its service token and only forwards the public query', async () => {
  const token = 'a'.repeat(40);
  let sent;
  const preview = createPreviewHandler({
    env: { MORPHLY_ORIGIN: origin, MORPHLY_RESEARCH_FALLBACK_TOKEN: token, BRAVE_SEARCH_API_KEY: 'fixture-brave' },
    async transport(url, options) {
      sent = new URL(url);
      assert.equal(options.headers['X-Subscription-Token'], 'fixture-brave');
      assert.equal(options.headers.Authorization, undefined);
      return Response.json({ web: { results: [{ title: 'Fixture', url: 'https://example.org/', description: 'Article' }] } });
    },
  });
  const search = authorization => preview(new Request(origin + '/api/research/web-fallback', {
    method: 'POST', headers: { authorization, 'content-type': 'application/json' },
    body: JSON.stringify({ query: 'project alice@example.test', limit: 3 }),
  }));
  assert.equal((await search('Bearer invalid')).status, 401);
  assert.equal(sent, undefined);
  const response = await search('Bearer ' + token);
  assert.equal(response.status, 200);
  assert.equal(sent.searchParams.get('q'), 'project [redacted]');
  assert.equal(sent.searchParams.get('count'), '3');
  assert.deepEqual((await response.json()).results, [{ title: 'Fixture', url: 'https://example.org/', body: 'Article' }]);
});

test('unexpected failures are logged with a cause but no private data', async t => {
  const logged = t.mock.method(console, 'error', () => {});
  const fail = error => createPreviewHandler({
    env: { MORPHLY_ORIGIN: origin }, demoProvider: {}, cloud: { async handle() { throw error; } },
  });
  const request = path => new Request(origin + path, { headers: { Cookie: 'private-cookie' } });
  const id = randomUUID();
  const denied = Object.assign(new Error('password authentication failed for user "private-user"'),
    { name: 'PostgresError', code: '28P01' });

  const response = await fail(denied)(request('/api/jobs/' + id + '?q=private-query'));
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Morphly couldn’t finish the request.' });
  const [line] = logged.mock.calls[0].arguments;
  assert.match(line, /^Morphly request failed: GET jobs\/:id PostgresError code=28P01 at=server\/preview-http\.test\.js:\d+$/);

  await fail(new TypeError('private text'))(request('/api/gateway?route=' + encodeURIComponent('session\nforged!')));
  assert.match(logged.mock.calls[1].arguments[0], /^Morphly request failed: GET session_forged_ TypeError at=\S+$/);

  // Thrown values without the usual error fields still get a response.
  assert.equal((await fail(null)(request('/api/session'))).status, 500);
  assert.equal(logged.mock.calls[2].arguments[0], 'Morphly request failed: GET session Error');
  assert.equal(logged.mock.callCount(), 3);
});

test('expected refusals are not logged as failures', async t => {
  const logged = t.mock.method(console, 'error', () => {});
  assert.equal((await handle(new Request(origin + '/api/missing'))).status, 404);
  assert.equal(logged.mock.callCount(), 0);
});

test('validateRun accepts video edits from an upload or a live camera', () => {
  const image = 'data:image/png;base64,iVBORw0KGgoAAAA';
  const base = { requestId: randomUUID(), threadId: randomUUID(), mode: 'edit', prompt: 'Make it snow', resolution: '1080p' };
  const upload = randomUUID() + '.mp4';
  assert.equal(validateRun({ ...base, upload }).upload, upload);
  assert.deepEqual(validateRun({ ...base, upload, images: [image, image] }).images, [image, image]);
  assert.throws(() => validateRun(base), /Add a video/);
  for (const name of ['../' + upload, upload + '/x', randomUUID() + '.webm', 'x'.repeat(36) + '.mp4']) {
    assert.throws(() => validateRun({ ...base, upload: name }), /Add a video/);
  }
  assert.throws(() => validateRun({ ...base, upload, images: [image, image, image] }), /1 to 2/);
  const live = validateRun({ ...base, source: 'live', duration: 120 });
  assert.deepEqual([live.source, live.duration, live.upload], ['live', undefined, undefined]);
  assert.throws(() => validateRun({ ...base, source: 'live', resolution: '2K' }), /720p and 1080p/);
  assert.throws(() => validateRun({ ...base, source: 'live', prompt: '雪'.repeat(3000) }), /Shorten/);
});
