import assert from 'node:assert/strict';
import test from 'node:test';
import { artifactHtml, buildSummary, normalizePage, pageOutline, pagePhotos, parsePage, siteFiles } from '../public/artifact.js';
import { createZip } from '../public/zip.js';
import { createSitePictures, editEndpoint, editInput, editWaitMs, pictureEndpoint, pictureInput, pictureWaitMs, planPictures } from './site-pictures.js';

const outline = [
  '# site', 'title: Mama Tee Kitchen', 'layout: cover', 'photo: jollof rice on a wooden table', 'headline: Good food', 'text: Rice and fish.',
  '# features', 'title: Food', '- Jollof | Rice | food', '- Fish | Grilled | food',
  '# about', 'title: About us', 'text: A small kitchen.', 'photo: a cook at a "grill"',
  '# gallery', 'title: Dishes', '- Rice | Plate | food | a plate of rice', '- Fish | Whole | a whole fish on a charcoal grill', '- Party | Table | users',
  '# cta', 'title: Visit us', 'button: Visit',
].join('\n');
const id = number => '00000000-0000-4000-8000-00000000000' + number;
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const saved = { url: 'data:image/jpeg;base64,/9j/4AECAw==', extension: 'jpg', bytes: jpeg };

test('reads photo descriptions and keeps them through a revision', () => {
  const page = parsePage(outline);
  assert.deepEqual(pagePhotos(page).map(photo => [photo.name, photo.size]), [
    ['hero', '1280*720'], ['about', '1024*768'], ['work-1', '1024*768'], ['work-2', '1024*768'], ['work-3', '1024*768'],
  ]);
  assert.deepEqual(pagePhotos(parsePage(pageOutline({ ...page, pictures: { hero: id(1) } }))), pagePhotos(page));
  assert.doesNotMatch(pageOutline({ ...page, pictures: { hero: id(1) } }), /pictures|0000/);
  const old = parsePage(outline.replace(/^photo:.*\n/gm, '').replace(/ \| a .*$/gm, ''));
  assert.deepEqual(pagePhotos(old), []);
  assert.equal(pagePhotos(page).at(-1).text, 'Party, Table');
});

test('shows photos in the preview and exports them as files', () => {
  const page = { ...parsePage(outline), pictures: { hero: id(1), about: id(2), 'work-1': id(3) } };
  const photos = { [id(1)]: saved, [id(2)]: saved };
  const html = artifactHtml(page, photos);
  assert.match(html, /<div class="backdrop"><img class="art" src="data:image\/jpeg;base64,/);
  assert.match(html, /alt="a cook at a &quot;grill&quot;"/);
  const files = siteFiles(page, photos);
  assert.deepEqual(files.map(file => file.path).filter(path => path.startsWith('images/')).sort(),
    ['images/about.jpg', 'images/hero.jpg', 'images/icon.svg', 'images/work-1.svg', 'images/work-2.svg', 'images/work-3.svg']);
  assert.match(files[0].content, /src="images\/hero\.jpg"/);
  assert.doesNotMatch(files.map(file => typeof file.content === 'string' ? file.content : '').join(''), /data:image|0000-4000/);
  assert.ok(Buffer.from(createZip(files)).includes(Buffer.from(jpeg)));
  assert.match(buildSummary(page), /photos are AI-made examples/);
  assert.equal(normalizePage({ ...page, pictures: { hero: '"><script>', other: id(1) } }).pictures, undefined);
});

test('makes only the photos that changed', () => {
  const previous = { ...parsePage(outline), pictures: { hero: id(1), about: id(2), 'work-1': id(3), 'work-2': id(4), 'work-3': id(5) } };
  const { kept, wanted } = planPictures(parsePage(outline.replace('a plate of rice', 'a bowl of soup')), previous);
  assert.deepEqual(kept, { hero: id(1), about: id(2), 'work-2': id(4), 'work-3': id(5) });
  assert.deepEqual(wanted.map(photo => [photo.name, photo.text]), [['work-1', 'a bowl of soup']]);
  assert.equal(planPictures(parsePage(outline), undefined).wanted.length, 5);
  assert.equal(pictureInput(wanted[0]).enable_safety_checker, true);
});

test('sends the uploaded image to the edit endpoint in its own shape', async () => {
  // A JPEG header for a 1080 by 1920 photo, after an APP0 block.
  const photo = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0x07, 0x80, 0x04, 0x38, 3, 1, 0x22]).toString('base64');
  assert.deepEqual(editInput({ text: 'Make the door green', images: [photo] }),
    { prompt: 'Make the door green', images: [photo], size: '768*1360', output_format: 'jpeg', enable_safety_checker: true });
  assert.equal(editInput({ text: 'x', images: ['data:image/jpeg;base64,/9j/4AECAw=='] }).size, '1024*1024');
  const calls = [];
  const pictures = createSitePictures({
    inference: {
      async picture(input, target) { calls.push([target, input.images]); return 'job-1'; },
      async status(job, target) { calls.push([target]); return { status: 'IN_PROGRESS' }; },
      async cancel(job, target) { calls.push([target]); },
    },
  });
  const jobs = await pictures.submit([{ name: 'drawing', text: 'x', images: [photo] }]);
  const drawing = { shape: 'same' };
  assert.equal(await pictures.collect({ jobs, drawing, startedAt: Date.now() - pictureWaitMs }), null);
  const log = console.error;
  console.error = () => {};
  try { assert.deepEqual(await pictures.collect({ jobs, drawing, startedAt: Date.now() - editWaitMs }), {}); } finally { console.error = log; }
  assert.deepEqual(calls, [[editEndpoint, [photo]], [editEndpoint], [editEndpoint], [editEndpoint]]);
});

test('waits for photos and skips the ones that fail', async () => {
  let states = { a: 'IN_PROGRESS', b: 'COMPLETED', c: 'FAILED' };
  const cancelled = [];
  const pictures = createSitePictures({
    inference: {
      async picture(input, target) { assert.equal(target, pictureEndpoint); if (input.prompt.includes('bad')) throw new Error('No'); return 'job-1'; },
      async status(job) { return { status: states[job], output: { result: 'https://image.runpod.ai/' + job + '.jpeg' } }; },
      async cancel(job) { cancelled.push(job); },
    },
    transport: async url => new Response(url.endsWith('a.jpeg') ? '<html>' : jpeg),
  });
  const log = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(await pictures.submit([{ name: 'hero', text: 'rice' }, { name: 'about', text: 'bad' }]), { hero: 'job-1' });
    const jobs = { hero: 'a', about: 'b', 'work-1': 'c' };
    assert.equal(await pictures.collect({ jobs, startedAt: Date.now() }), null);
    assert.deepEqual(Object.keys(await pictures.collect({ jobs, startedAt: Date.now() - pictureWaitMs })), ['about']);
    assert.deepEqual(cancelled, ['a']);
    states = { a: 'COMPLETED', b: 'COMPLETED', c: 'COMPLETED' };
    assert.deepEqual(Object.keys(await pictures.collect({ jobs, startedAt: Date.now() })), ['about', 'work-1']);
    assert.equal(await pictures.collect({ startedAt: Date.now() }), null);
    assert.deepEqual(await pictures.collect({ startedAt: 1 }), {});
  } finally { console.error = log; }
});
