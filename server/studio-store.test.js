import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createStudioStore } from './studio-store.js';

function response({ ok = true, status = 200, body = '', bytes = null, contentType = 'video/mp4' }) {
  return {
    ok, status,
    text: async () => body,
    arrayBuffer: async () => (bytes ?? Buffer.from('')).buffer,
    headers: { get: name => (name === 'content-type' ? contentType : null) },
  };
}

test('upload posts the bytes with the service-role key and returns the public URL', async () => {
  const calls = [];
  const store = createStudioStore({
    url: 'https://proj.supabase.co/', key: 'service-key',
    transport: async (url, options) => { calls.push({ url, options }); return response({}); },
  });
  const publicUrl = await store.upload('owner/run.mp4', Buffer.from('v'), 'video/mp4');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://proj.supabase.co/storage/v1/object/studio-videos/owner/run.mp4');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers.authorization, 'Bearer service-key');
  assert.equal(calls[0].options.headers['x-upsert'], 'true');
  assert.equal(publicUrl, 'https://proj.supabase.co/storage/v1/object/public/studio-videos/owner/run.mp4');
});

test('upload throws with the status on a failed write', async () => {
  const store = createStudioStore({
    url: 'https://proj.supabase.co', key: 'k',
    transport: async () => response({ ok: false, status: 413, body: 'too big' }),
  });
  await assert.rejects(() => store.upload('a/b.mp4', Buffer.from('v'), 'video/mp4'), /Storage upload failed \(413\)/);
});

test('fetchAndSave downloads the source then stores it, returning the public URL', async () => {
  const seen = [];
  const store = createStudioStore({
    url: 'https://proj.supabase.co', key: 'k',
    transport: async (url, options) => {
      seen.push(url);
      if (!options) return response({ bytes: Buffer.from('movie-bytes'), contentType: 'video/mp4' });
      return response({});
    },
  });
  const url = await store.fetchAndSave('https://vidu.example/clip-24h', 'owner/run.mp4', 'video/mp4');
  assert.deepEqual(seen, ['https://vidu.example/clip-24h',
    'https://proj.supabase.co/storage/v1/object/studio-videos/owner/run.mp4']);
  assert.equal(url, 'https://proj.supabase.co/storage/v1/object/public/studio-videos/owner/run.mp4');
});

test('fetchAndSave throws when the source cannot be fetched', async () => {
  const store = createStudioStore({
    url: 'https://proj.supabase.co', key: 'k',
    transport: async () => response({ ok: false, status: 404 }),
  });
  await assert.rejects(() => store.fetchAndSave('https://vidu.example/gone', 'a/b.mp4', 'video/mp4'),
    /Could not fetch the generated media \(404\)/);
});
