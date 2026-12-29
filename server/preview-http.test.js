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
  assert.throws(() => validateRun({ ...base, mode: 'edit', images: [image] }), /isn’t available yet/);
  const ad = validateRun({ requestId: randomUUID(), threadId: randomUUID(), mode: 'ads',
    prompt: 'a bright product spot', images: [image], resolution: '720p', duration: 8 });
  assert.equal(ad.mode, 'ads');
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
