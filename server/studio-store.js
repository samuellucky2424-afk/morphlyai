// Supabase Storage for Creative Studio. Calls use the service-role key, which bypasses the buckets'
// row-level security.
//
// Finished videos go in a public bucket: Vidu's own download links expire, so a video
// (and its cover frame) is copied here for a stable, CDN-served URL. Source videos for Video Edit go
// in a private bucket, straight from the browser, and are removed once the edit ends.
const bucket = 'studio-videos';
const uploads = 'studio-uploads';
const uploadLimit = 5;

export function createStudioStore({ url, key, transport = fetch }) {
  const base = String(url).replace(/\/+$/, '') + '/storage/v1';
  const auth = { authorization: `Bearer ${key}`, apikey: key };

  async function upload(path, body, contentType, signal) {
    const response = await transport(`${base}/object/${bucket}/${path}`, {
      method: 'POST',
      headers: {
        ...auth,
        'content-type': contentType || 'application/octet-stream',
        'cache-control': 'public, max-age=31536000, immutable',
        'x-upsert': 'true',
      },
      body, signal,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const error = new Error(`Storage upload failed (${response.status}).`);
      error.detail = detail.slice(0, 300);
      throw error;
    }
    return `${base}/object/public/${bucket}/${path}`;
  }

  // Download from a (short-lived) source URL and store it, returning the stable public URL. The time
  // limit leaves room to record the run before the request that copies a long video runs out.
  async function fetchAndSave(sourceUrl, path, contentType, timeout = 32_000) {
    const signal = AbortSignal.timeout(timeout);
    const source = await transport(sourceUrl, { signal });
    if (!source.ok) throw new Error(`Could not fetch the generated media (${source.status}).`);
    const bytes = Buffer.from(await source.arrayBuffer());
    return upload(path, bytes, contentType || source.headers.get('content-type') || 'application/octet-stream', signal);
  }

  function call(path, body, method = 'POST') {
    return transport(base + path, {
      method, headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  }

  const removeUploads = paths => call('/object/' + uploads, { prefixes: paths }, 'DELETE');

  // A one-time link the browser uploads a source video to, or null if the owner has too many waiting.
  async function uploadLink(owner, name) {
    const listed = await call('/object/list/' + uploads, { prefix: owner, limit: 100 });
    const files = listed.ok ? await listed.json() : [];
    if (Array.isArray(files) && files.length) {
      // Left behind when a page closed between uploading and starting the edit.
      const stale = files.filter(file => Date.now() - Date.parse(file.created_at) > 3 * 3_600_000);
      if (stale.length) await removeUploads(stale.map(file => owner + '/' + file.name));
      if (files.length - stale.length >= uploadLimit) return null;
    }
    const sign = () => call(`/object/upload/sign/${uploads}/${owner}/${name}`, {});
    let response = await sign();
    if (!response.ok) {
      // The bucket is created the first time it's needed.
      await call('/bucket', { id: uploads, name: uploads, public: false, allowed_mime_types: ['video/mp4', 'video/quicktime'] });
      response = await sign();
    }
    if (!response.ok) throw new Error(`Storage upload link failed (${response.status}).`);
    return base + (await response.json()).url;
  }

  // A link Vidu can read a source video from, or null if it was never uploaded.
  async function readLink(path) {
    const response = await call(`/object/sign/${uploads}/${path}`, { expiresIn: 86400 });
    return response.ok ? base + (await response.json()).signedURL : null;
  }

  async function readSize(link) {
    const response = await transport(link, { headers: { range: 'bytes=0-0' }, signal: AbortSignal.timeout(10000) });
    await response.body?.cancel();
    return response.status === 206 ? Number(response.headers.get('content-range')?.split('/')[1]) || 0 : 0;
  }

  async function readRange(link, start, end) {
    const response = await transport(link, { headers: { range: `bytes=${start}-${end - 1}` }, signal: AbortSignal.timeout(20000) });
    if (response.status !== 206) { await response.body?.cancel(); throw new Error(`Storage read failed (${response.status}).`); }
    return new Uint8Array(await response.arrayBuffer());
  }

  return { bucket, upload, fetchAndSave, uploadLink, readLink, readSize, readRange, removeUploads };
}
