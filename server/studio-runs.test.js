import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createPreviewCloud } from './preview-cloud.js';
import { createPreviewHandler } from './preview-http.js';
import { studioReserveCredits, studioDirectCharge, studioDirectTariff } from '../public/studio-pricing.js';

const origin = 'https://morphly-preview.example.test';
const cookie = '__Host-morphly-preview=' + 'a'.repeat(64);
const account = { id: randomUUID(), email: 'member@example.test' };
const hours = count => new Date(Date.now() - count * 3_600_000);

function studio({ rows = [], history = [], run, state = 'success', copy = true, session, sourceFile, actualCredits = 10, balance = 1000 }) {
  const env = {
    MORPHLY_ORIGIN: origin, MORPHLY_LIVE: '1', MORPHLY_TEXT_PROVIDER: 'runpod', MORPHLY_ACTIVATION_CREDITS: '24',
    SUPABASE_URL: 'https://morphly-test.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'fixture', SUPABASE_SERVICE_ROLE_KEY: 'fixture',
    SUPABASE_DATABASE_URL: 'postgres://fixture.example.test/db', RUNPOD_ENDPOINT_ID: 'fixture-endpoint',
    RUNPOD_LIVE_API_KEY: 'fixture', VIDU_API_KEY: 'fixture',
  };
  const queries = [];
  const settled = [];
  const hangups = [];
  const providerRequests = [];
  const removedUploads = [];
  let uploadPath, playbackReported = false;
  class Socket extends EventTarget {
    constructor(url) { super(); hangups.push(url); queueMicrotask(() => this.dispatchEvent(new Event('close'))); }
    close() {}
  }
  const cloud = createPreviewCloud({
    env, Socket,
    makePool: () => ({ async begin(work) {
      const sql = async (parts, ...values) => {
        const text = parts.join('?');
        queries.push({ text, values });
        if (text.includes('select owner_id as id, email')) {
          return values[0] === createHash('sha256').update('a'.repeat(64)).digest('hex') ? [account] : [];
        }
        if (text.includes("'{playbackReported}'")) {
          if (playbackReported || run?.id !== values[0] || run.owner_id !== values[1]) return [];
          playbackReported = true;
          return [{ id: run.id }];
        }
        if (text.includes("dispatch_input->>'live' = 'true'")) return session ? [run] : [];
        if (text.includes('with candidates as')) return !session && run ? [run] : [];
        if (text.includes('from morphly_workspace.run_history h join morphly_workspace.conversations c')) {
          return text.includes("r.provider <> 'vidu'") ? history.filter(row => row.provider !== 'vidu') : history;
        }
        if (text.includes("provider = 'vidu'")) return rows;
        if (text.includes('settle_run') || text.includes('settle_studio_direct')) {
          // Like the database, only the first settlement counts.
          if (!settled.length) settled.push({ status: values[1], credits: values[2], result: values[3] });
          return [{ applied: settled.length === 1 }];
        }
        if (text.includes('set preview_polled_at')) return [{ id: run.id }];
        if (sourceFile) {
          if (text.includes('count(*) filter')) return [{ open: 0, gpu: 0 }];
          if (text.includes('select greatest(available - referral_debit, 0) as available') && !text.includes(' as owed')) return [{ available: balance }];
          if (text.includes('select mode from morphly_workspace.conversations')) return [{ mode: 'trending' }];
          if (text.includes('insert into morphly_workspace.runs')) {
            run = { ...submitted(new Date()), status: 'reserved', mode: values[4], reserved: 0, tariff_version: values[6] };
            return [{ id: run.id }];
          }
          if (text.includes("set status = 'dispatching'")) {
            Object.assign(run, { status: 'dispatching', dispatch_input: values[0] });
            return [{ id: run.id }];
          }
          if (text.includes("set status = 'submitted'")) Object.assign(run, { status: 'submitted', provider_job_id: values[0] });
        }
        if (text.includes('from morphly_workspace.runs where owner_id = ? and environment = ? and id = ?')) {
          return [settled[0] ? { ...run, status: settled[0].status, result: settled[0].result, charged: settled[0].credits } : run];
        }
        if (text.includes(' as owed')) return [{ available: balance - (settled[0]?.credits ?? 0), owed: 0, reserved: 0, spent: settled[0]?.credits ?? 0 }];
        return [];
      };
      sql.json = value => value;
      return work(sql);
    } }),
    async transport(url, options) {
      const { hostname, pathname } = new URL(url);
      if (sourceFile && pathname.endsWith('/object/list/studio-uploads')) return Response.json([]);
      if (sourceFile && pathname.includes('/object/upload/sign/studio-uploads/')) {
        uploadPath = pathname.split('/studio-uploads/')[1];
        return Response.json({ url: '/upload-fixture' });
      }
      if (sourceFile && pathname.includes('/object/sign/studio-uploads/')) {
        return pathname.endsWith('/' + uploadPath) ? Response.json({ signedURL: '/read-fixture' }) : new Response(null, { status: 404 });
      }
      if (sourceFile && pathname.endsWith('/read-fixture')) {
        const [, first, last] = /^bytes=(\d+)-(\d+)$/.exec(options.headers.range);
        return new Response(sourceFile.subarray(Number(first), Number(last) + 1), { status: 206,
          headers: { 'content-range': `bytes ${first}-${last}/${sourceFile.length}` } });
      }
      if (sourceFile && pathname.endsWith('/object/studio-uploads') && options.method === 'DELETE') {
        removedUploads.push(...JSON.parse(options.body).prefixes);
      }
      if (pathname === '/ent/v2/trending-replicate') {
        providerRequests.push(JSON.parse(options.body));
        return Response.json({ task_id: 'task-fixture' });
      }
      if (pathname.includes('/storage/')) return Response.json({});
      if (pathname.startsWith('/live/v1/lives/')) return Response.json({ live: session });
      if (hostname === 'cdn.example.test') return new Response('video', { status: copy ? 200 : 403 });
      return Response.json({ state, credits: actualCredits, creations: [{ url: 'https://cdn.example.test/v.mp4' }] });
    },
  });
  const handle = createPreviewHandler({ env, cloud });
  return { settled, queries, hangups, providerRequests, removedUploads, get: (path, headers = { cookie }) => handle(new Request(origin + path, { headers })),
    post: (path, body) => handle(new Request(origin + path, { method: 'POST', body: JSON.stringify(body),
      headers: { cookie, origin, 'content-type': 'application/json' } })) };
}

const submitted = createdAt => ({
  id: randomUUID(), owner_id: account.id, mode: 'video', provider: 'vidu', status: 'submitted', provider_job_id: 'task-fixture',
  reserved: 500, charged: 0, purpose: 'inference', result: null, created_at: createdAt,
  dispatch_input: { mode: 'video', resolution: '720p', duration: 5 },
});

test('My creations lists running, finished and failed videos for the signed-in owner', async () => {
  const base = { mode: 'video', prompt: 'A slow push in', created_at: hours(1), result: null, dispatch_input: null };
  const { get, queries } = studio({ rows: [
    { ...base, id: 'one', status: 'submitted', dispatch_input: { resolution: '720p', duration: 5 } },
    { ...base, id: 'two', status: 'unknown', dispatch_input: { resolution: '720p', duration: 5 } },
    { ...base, id: 'three', status: 'complete', result: { video: 'https://v.example.test/v.mp4', resolution: '1080p', duration: 8 } },
    { ...base, id: 'four', status: 'failed', result: { error: 'The video could not be generated.' } },
  ] });
  const { creations } = await (await get('/api/studio/creations')).json();
  assert.deepEqual(creations.map(item => item.status), ['pending', 'pending', 'complete', 'failed']);
  assert.equal(creations[0].duration, 5);
  assert.equal(creations[0].video, undefined);
  assert.equal(creations[2].video, 'https://v.example.test/v.mp4');
  assert.equal(creations[2].resolution, '1080p');
  assert.equal(creations[3].error, 'The video could not be generated.');
  assert.equal(queries.find(query => query.text.includes("provider = 'vidu'")).values[0], account.id);
  assert.equal((await get('/api/studio/creations', {})).status, 404);
});

test('workspace session resumes chat while pending camera edits stay in Studio', async () => {
  const camera = { id: 'camera-run', thread_id: 'camera-thread', title: 'Live edit',
    provider: 'vidu', mode: 'edit', status: 'submitted', prompt: 'Change the background' };
  const chat = { id: 'chat-run', thread_id: 'chat-thread', title: 'Hello',
    provider: 'runpod', mode: 'chat', status: 'submitted', prompt: 'Hello' };
  const { get } = studio({ history: [camera, chat], rows: [camera] });
  const response = await get('/api/session');
  assert.equal(response.status, 200);
  const { history } = await response.json();
  assert.deepEqual(Object.keys(history.threads), ['chat-thread']);
  assert.equal(history.pendingRun.jobId, 'chat-run');
  const { creations } = await (await get('/api/studio/creations')).json();
  assert.deepEqual(creations.map(creation => creation.id), ['camera-run']);
});

test('a video that finished while the page was closed is still delivered', async () => {
  const { get, settled } = studio({ run: submitted(hours(1)) });
  const { job } = await (await get('/api/jobs/' + randomUUID())).json();
  assert.equal(job.status, 'complete');
  assert.match(job.output.video, /\/studio-videos\//);
  assert.equal(job.output.resolution, '720p');
  assert.equal(settled[0].status, 'complete');
});

function sourceClip(duration) {
  const file = Buffer.alloc(60);
  file.writeUInt32BE(12, 0); file.write('ftypisom', 4);
  file.writeUInt32BE(48, 12); file.write('moov', 16);
  file.writeUInt32BE(40, 20); file.write('mvhd', 24);
  file.writeUInt32BE(1000, 40); file.writeUInt32BE(duration * 1000, 44);
  return file;
}

test('Trending Replicate checks the quote and debits actual usage without a hold', async () => {
  const images = ['data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(40)];
  for (const [state, status, charge] of [['success', 'complete', studioDirectCharge(150)], ['failed', 'failed', 0]]) {
    const { get, post, settled, queries, providerRequests, removedUploads } = studio({ sourceFile: sourceClip(5.1), state, actualCredits: 150 });
    const signed = await post('/api/studio/upload', { type: 'video/mp4' });
    assert.equal(signed.status, 201);
    const { upload } = await signed.json();
    const maxCredits = studioReserveCredits('trending', '720p', 6);
    const added = await post('/api/jobs', { requestId: randomUUID(), threadId: randomUUID(), mode: 'trending',
      upload, images, resolution: '720p', aspect: '9:16', consent: true, maxCredits, videoSeconds: 1 });
    assert.equal(added.status, 202);
    const { job, wallet } = await added.json();
    assert.deepEqual([job.reserved, wallet.available, wallet.reserved, wallet.spent], [0, 1000, 0, 0]);
    assert.equal(job.status, 'pending');
    assert.deepEqual(providerRequests, [{ video_url: 'https://morphly-test.supabase.co/storage/v1/read-fixture',
      images, resolution: '720p', aspect_ratio: '9:16', remove_audio: true }]);
    const admission = queries.find(query => query.text.includes('insert into morphly_workspace.runs'));
    assert.deepEqual(admission.values.slice(4), ['trending', 'vidu', studioDirectTariff]);
    assert.equal(queries.some(query => query.text.includes('reserve_run')), false);
    const polled = (await (await get('/api/jobs/' + job.id)).json()).job;
    assert.equal(polled.status, status);
    assert.equal(settled[0].credits, charge);
    assert.equal(settled[0].result.studioBill.providerCredits, 150);
    assert.equal(polled.output.studioBill, undefined);
    if (status === 'complete') {
      assert.match(polled.output.video, /\/studio-videos\//);
      assert.equal(polled.output.duration, 6);
    }
    assert.deepEqual(removedUploads, [account.id + '/' + upload]);
  }
});

test('Trending Replicate rejects under-length uploads before any credits are held', async () => {
  const { post, queries, providerRequests } = studio({ sourceFile: sourceClip(4.9) });
  const { upload } = await (await post('/api/studio/upload', { type: 'video/quicktime' })).json();
  const result = await post('/api/jobs', { requestId: randomUUID(), threadId: randomUUID(), mode: 'trending',
    upload, images: ['data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(40)], resolution: '540p', consent: true });
  assert.equal(result.status, 400);
  assert.match((await result.json()).error, /5 and 180 seconds/);
  assert.equal(queries.some(query => query.text.includes('insert into morphly_workspace.runs')), false);
  assert.deepEqual(providerRequests, []);
});

test('the scheduled sweep settles a completed offline video with no browser polling', async () => {
  const run = { ...submitted(new Date()), tariff_version: studioDirectTariff, reserved: 0 };
  const { get, settled } = studio({ run, actualCredits: 16 });
  assert.equal((await get('/api/live-check')).status, 200);
  assert.equal(settled[0].credits, studioDirectCharge(16));
});

test('missing provider credits never turn into a guessed charge', async () => {
  const run = { ...submitted(new Date()), tariff_version: studioDirectTariff, reserved: 0 };
  const { get, settled } = studio({ run, actualCredits: null });
  assert.equal((await (await get('/api/jobs/' + run.id)).json()).job.status, 'pending');
  assert.equal(settled.length, 0);
});

test('a video that never finishes, or whose link expired, is refunded', async () => {
  const slow = studio({ run: submitted(hours(1)), state: 'processing' });
  await slow.get('/api/jobs/' + randomUUID());
  assert.deepEqual([slow.settled[0].status, slow.settled[0].credits, slow.settled[0].result.code], ['failed', 0, 'gateway-timeout']);

  const expired = studio({ run: submitted(hours(25)), copy: false });
  await expired.get('/api/jobs/' + randomUUID());
  assert.deepEqual([expired.settled[0].status, expired.settled[0].credits, expired.settled[0].result.code], ['failed', 0, 'provider-expired']);

  const recent = studio({ run: submitted(new Date()), state: 'processing' });
  assert.equal((await (await recent.get('/api/jobs/' + randomUUID())).json()).job.status, 'pending');
  assert.equal(recent.settled.length, 0);
});

function liveStudio(session, { created = hours(0), input = {}, tariff = studioDirectTariff } = {}) {
  return studio({ session, run: { ...submitted(created), mode: 'edit', provider_job_id: '123',
    tariff_version: tariff, reserved: tariff === studioDirectTariff ? 0 : 179,
    dispatch_input: { mode: 'edit', live: true, resolution: '720p', duration: 120, creditPrice: 1400, ...input } } });
}

test('live playback reports validate frame dimensions and log once for the owner', async t => {
  const log = t.mock.method(console, 'info', () => {});
  const run = submitted(hours(0));
  const { post, queries } = studio({ run });
  const dimensions = { width: 1280, height: 720 };
  const path = '/api/studio/live-playback';
  assert.equal((await post(path, { id: run.id, width: 0, height: 720 })).status, 400);
  await post(path, { id: randomUUID(), ...dimensions });
  assert.equal(log.mock.callCount(), 0);
  assert.equal((await post(path, { id: run.id, ...dimensions })).status, 200);
  assert.equal((await post(path, { id: run.id, ...dimensions })).status, 200);
  assert.equal(log.mock.callCount(), 1);
  assert.match(log.mock.calls[0].arguments[0], /camera published and edited video played \(1280x720\)/);
  assert.ok(queries.some(query => query.text.includes("'{playbackReported}'") &&
    query.text.includes("owner_id = ? and environment = 'live'")));
});
const unix = secondsAgo => String(Math.floor(Date.now() / 1000) - secondsAgo);

test('a live edit debits 2x provider credits and an old session retains its quoted tariff', async () => {
  const ended = { status: 'ended', start_time: unix(60), end_time: unix(10), close_reason: 'user_end' };
  const normal = liveStudio({ ...ended, billed_seconds: 45, credits_cost: 45 });
  const { job } = await (await normal.get('/api/jobs/' + randomUUID())).json();
  assert.deepEqual([job.status, normal.settled[0].credits, job.output.live, job.output.duration], ['complete', studioDirectCharge(45), true, 45]);

  const differentUsage = liveStudio({ ...ended, billed_seconds: 60, credits_cost: 27 });
  await differentUsage.get('/api/jobs/' + randomUUID());
  assert.equal(differentUsage.settled[0].credits, studioDirectCharge(27));

  const old = liveStudio({ ...ended, billed_seconds: 400, credits_cost: 400 }, { tariff: 'vidu-live-3x-v1' });
  await old.get('/api/jobs/' + randomUUID());
  assert.equal(old.settled[0].credits, 179);
});

test('a live edit that never started is refunded, but a late bill is waited for', async () => {
  const unused = liveStudio({ status: 'ended', start_time: '0', end_time: unix(5), billed_seconds: 0, close_reason: 'client_disconnect_before_ready' });
  await unused.get('/api/jobs/' + randomUUID());
  assert.deepEqual([unused.settled[0].status, unused.settled[0].credits], ['failed', 0]);

  const late = liveStudio({ status: 'ended', start_time: unix(60), end_time: unix(5), billed_seconds: 0 });
  assert.equal((await (await late.get('/api/jobs/' + randomUUID())).json()).job.status, 'pending');
  assert.equal(late.settled.length, 0);
});

test('the server ends a live edit that passes its limit, but not one inside it', async () => {
  const inside = liveStudio({ status: 'on_live', start_time: unix(60) });
  await inside.get('/api/jobs/' + randomUUID());
  assert.equal(inside.hangups.length, 0);
  const past = liveStudio({ status: 'on_live', start_time: unix(121) });
  await past.get('/api/jobs/' + randomUUID());
  assert.equal(past.hangups.length, 1);
  assert.equal(past.settled.length, 0);
});

test('the minute check ends live edits that are out of credits', async () => {
  const past = liveStudio({ status: 'on_live', start_time: unix(121) });
  assert.deepEqual(await (await past.get('/api/live-check')).json(), { ok: true });
  assert.equal(past.hangups.length, 1);
});

test('the page’s report on a live edit without a picture is logged as one plain line', async t => {
  const logged = t.mock.method(console, 'error', () => {});
  const failed = liveStudio({ status: 'ended', start_time: unix(100), end_time: unix(70), billed_seconds: 0, close_reason: 'timeout' });
  const reply = await failed.post('/api/jobs/' + randomUUID() + '/cancel', { report: '1s joined; 30s ended <b>\nfake line' });
  assert.equal((await reply.json()).job.status, 'failed');
  const lines = logged.mock.calls.map(call => call.arguments[0]);
  assert.deepEqual(lines, ['Morphly live edit ended unbilled: timeout after starting',
    'Morphly live edit had no picture: 1s joined; 30s ended bfake line']);
});
