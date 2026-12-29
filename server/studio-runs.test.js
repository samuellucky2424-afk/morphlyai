import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createPreviewCloud } from './preview-cloud.js';
import { createPreviewHandler } from './preview-http.js';

const origin = 'https://morphly-preview.example.test';
const cookie = '__Host-morphly-preview=' + 'a'.repeat(64);
const account = { id: randomUUID(), email: 'member@example.test' };
const hours = count => new Date(Date.now() - count * 3_600_000);

function studio({ rows = [], run, state = 'success', copy = true }) {
  const env = {
    MORPHLY_ORIGIN: origin, MORPHLY_LIVE: '1', MORPHLY_TEXT_PROVIDER: 'runpod', MORPHLY_ACTIVATION_CREDITS: '24',
    SUPABASE_URL: 'https://morphly-test.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'fixture', SUPABASE_SERVICE_ROLE_KEY: 'fixture',
    SUPABASE_DATABASE_URL: 'postgres://fixture.example.test/db', RUNPOD_ENDPOINT_ID: 'fixture-endpoint',
    RUNPOD_LIVE_API_KEY: 'fixture', VIDU_API_KEY: 'fixture',
  };
  const queries = [];
  const settled = [];
  const cloud = createPreviewCloud({
    env,
    makePool: () => ({ async begin(work) {
      const sql = async (parts, ...values) => {
        const text = parts.join('?');
        queries.push({ text, values });
        if (text.includes('select owner_id as id, email')) {
          return values[0] === createHash('sha256').update('a'.repeat(64)).digest('hex') ? [account] : [];
        }
        if (text.includes("provider = 'vidu'")) return rows;
        if (text.includes('settle_run')) {
          // Like the database, only the first settlement counts.
          if (!settled.length) settled.push({ status: values[1], credits: values[2], result: values[3] });
          return [{ applied: settled.length === 1 }];
        }
        if (text.includes('set preview_polled_at')) return [{ id: run.id }];
        if (text.includes('from morphly_workspace.runs where owner_id = ? and environment = ? and id = ?')) {
          return [settled[0] ? { ...run, status: settled[0].status, result: settled[0].result, charged: settled[0].credits } : run];
        }
        if (text.includes(' as owed')) return [{ available: 0, owed: 0, reserved: 0, spent: 0 }];
        return [];
      };
      sql.json = value => value;
      return work(sql);
    } }),
    async transport(url) {
      const { hostname, pathname } = new URL(url);
      if (pathname.includes('/storage/')) return Response.json({});
      if (hostname === 'cdn.example.test') return new Response('video', { status: copy ? 200 : 403 });
      return Response.json({ state, credits: 10, creations: [{ url: 'https://cdn.example.test/v.mp4' }] });
    },
  });
  const handle = createPreviewHandler({ env, cloud });
  return { settled, queries, get: (path, headers = { cookie }) => handle(new Request(origin + path, { headers })) };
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

test('a video that finished while the page was closed is still delivered', async () => {
  const { get, settled } = studio({ run: submitted(hours(1)) });
  const { job } = await (await get('/api/jobs/' + randomUUID())).json();
  assert.equal(job.status, 'complete');
  assert.match(job.output.video, /\/studio-videos\//);
  assert.equal(job.output.resolution, '720p');
  assert.equal(settled[0].status, 'complete');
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
