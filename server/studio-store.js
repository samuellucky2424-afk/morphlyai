// Uploads Creative Studio videos to the public Supabase Storage bucket. Vidu's own download links
// expire after 24 hours, so a finished video (and its cover frame) is copied here for a stable,
// CDN-served URL. Writes use the service-role key, which bypasses the bucket's row-level security.
const bucket = 'studio-videos';

export function createStudioStore({ url, key, transport = fetch }) {
  const base = String(url).replace(/\/+$/, '');

  async function upload(path, body, contentType) {
    const response = await transport(`${base}/storage/v1/object/${bucket}/${path}`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': contentType || 'application/octet-stream',
        'cache-control': 'public, max-age=31536000, immutable',
        'x-upsert': 'true',
      },
      body,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const error = new Error(`Storage upload failed (${response.status}).`);
      error.detail = detail.slice(0, 300);
      throw error;
    }
    return `${base}/storage/v1/object/public/${bucket}/${path}`;
  }

  // Download from a (short-lived) source URL and store it, returning the stable public URL.
  async function fetchAndSave(sourceUrl, path, contentType) {
    const source = await transport(sourceUrl);
    if (!source.ok) throw new Error(`Could not fetch the generated media (${source.status}).`);
    const bytes = Buffer.from(await source.arrayBuffer());
    return upload(path, bytes, contentType || source.headers.get('content-type') || 'application/octet-stream');
  }

  return { bucket, upload, fetchAndSave };
}
