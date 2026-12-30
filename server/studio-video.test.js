import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { videoProblem, videoSeconds } from '../public/studio-video.js';

test('only the studio page can connect to regional Alibaba video hosts', async () => {
  const { headers } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const rules = headers.flatMap(({ source, headers: values }) => values
    .filter(({ key }) => key === 'Content-Security-Policy')
    .map(({ value }) => ({ source, connections: value.match(/(?:^|;\s*)connect-src\s+([^;]+)/)?.[1].split(/\s+/) ?? [] })));
  const studio = rules.find(({ source }) => source === '/:path(studio|studio\\.html)');
  assert.ok(studio);
  assert.deepEqual(rules.filter(({ connections }) => connections.some(host => host.includes('alivecdn.com'))), [studio]);
  assert.ok(studio.connections.includes('https://*.alivecdn.com'));
  assert.ok(!studio.connections.some(host => ['*', 'https:', 'wss:'].includes(host)));
});

test('studio HTML is versioned with the enforced policy and stays out of the browser cache', async () => {
  const [config, html] = await Promise.all([
    readFile(new URL('../vercel.json', import.meta.url), 'utf8'),
    readFile(new URL('../public/studio.html', import.meta.url), 'utf8'),
  ]);
  const studio = JSON.parse(config).headers.find(rule => rule.source === '/:path(studio|studio\\.html)');
  const policy = studio.headers.find(header => header.key === 'Content-Security-Policy').value;
  const version = createHash('sha256').update(policy).digest('hex');
  assert.ok(html.includes('<meta name="morphly-studio-policy" content="' + version + '">'));
  assert.equal(studio.headers.find(header => header.key === 'Cache-Control').value, 'private, no-store');
});

const box = (type, body) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(8 + body.length);
  head.write(type, 4, 'latin1');
  return Buffer.concat([head, body]);
};
function header(type, seconds) {
  const body = Buffer.alloc(32);
  body.writeUInt32BE(1000, 12);
  body.writeUInt32BE(seconds * 1000, 16);
  return box(type, body);
}
const measure = (file, reads = [], options) => videoSeconds(async (start, end) => {
  reads.push(end - start);
  return new Uint8Array(file.subarray(start, end));
}, file.length, options);

test('a video is measured without reading its picture data', async () => {
  const data = box('mdat', Buffer.alloc(500_000));
  const moov = box('moov', header('mvhd', 12.3));
  const reads = [];
  assert.equal(await measure(Buffer.concat([box('ftyp', Buffer.from('isom')), data, moov]), reads), 13);
  assert.ok(reads.reduce((sum, size) => sum + size, 0) < 300);
  assert.equal(await measure(Buffer.concat([box('ftyp', Buffer.from('qt  ')), moov, data])), 13);
});

test('Trending Replicate checks the actual duration before rounding for the hold', async () => {
  for (const duration of [4.9, 5, 180, 180.1]) {
    const file = Buffer.concat([box('ftyp', Buffer.from('isom')), box('moov', header('mvhd', duration))]);
    const measured = await measure(file, [], { roundUp: false });
    assert.equal(measured, duration);
    assert.equal(Boolean(videoProblem(measured, 'trending')), duration < 5 || duration > 180);
  }
});

test('the longest track sets the length, and unreadable files are refused', async () => {
  const long = box('moov', Buffer.concat([header('mvhd', 5), box('trak', box('mdia', header('mdhd', 90)))]));
  assert.equal(await measure(Buffer.concat([box('ftyp', Buffer.from('isom')), long])), 90);
  assert.equal(await measure(Buffer.from('not a video at all, just some text')), null);
  assert.equal(await measure(Buffer.concat([box('ftyp', Buffer.from('isom')), box('moov', header('mvhd', 0))])), null);
  assert.equal(await measure(box('ftyp', Buffer.from('isom'))), null);
  assert.match(videoProblem(null), /couldn’t be read/);
  assert.match(videoProblem(301), /5 minutes/);
  assert.equal(videoProblem(300), '');
});
