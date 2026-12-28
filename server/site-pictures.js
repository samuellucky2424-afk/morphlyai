import { pagePhotos } from '../public/artifact.js';
import { generatedImage } from './inference.js';

// Runpod hosts this model and bills each picture, so there is no GPU to start or leave idle.
export const pictureEndpoint = 'z-image-turbo';
// Changes a picture it receives, which the endpoint above cannot do.
export const editEndpoint = 'qwen-image-edit-2511';
export const pictureWaitMs = 60000;
export const editWaitMs = 120000;
const submitWaitMs = 30000;
const pictureBytes = 2_000_000;
export const pictureTypes = { 'image/jpeg': 'jpg', 'image/webp': 'webp' };

export function pictureInput({ text, size, exact = false }) {
  return {
    prompt: exact ? text : 'Realistic editorial photograph. ' + text.replace(/[.\s]+$/, '') + '. Natural light, sharp focus, true-to-life colors.',
    size, output_format: 'jpeg', enable_safety_checker: true,
  };
}

// Reads the size from a JPEG or PNG header.
function imageSize(bytes) {
  if (bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47) return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  for (let at = 2; at + 9 < bytes.length && bytes[at] === 0xff;) {
    const marker = bytes[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return [1, 1];
}

// Keeps the shape of the first image at about one megapixel. The images are data URLs.
export function editInput({ text, images }) {
  const [width, height] = imageSize(Buffer.from(images[0].slice(images[0].indexOf(',') + 1), 'base64'));
  const ratio = Math.min(2.5, Math.max(0.4, width / height || 1));
  const side = pixels => Math.round(pixels / 16) * 16;
  return {
    prompt: text, images, size: side(1024 * Math.sqrt(ratio)) + '*' + side(1024 / Math.sqrt(ratio)),
    output_format: 'jpeg', enable_safety_checker: true,
  };
}

// Keeps the picture for every description that did not change, so a revision only makes new ones.
export function planPictures(page, previous) {
  const saved = new Map(pagePhotos(previous).filter(photo => previous.pictures?.[photo.name])
    .map(photo => [photo.size + photo.text, previous.pictures[photo.name]]));
  const kept = {};
  const wanted = [];
  for (const photo of pagePhotos(page)) {
    const id = saved.get(photo.size + photo.text);
    if (id) kept[photo.name] = id; else wanted.push(photo);
  }
  return { kept, wanted };
}

function pictureType(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export function createSitePictures({ inference, transport = fetch }) {
  async function download(url) {
    const response = await transport(url, { redirect: 'error', signal: AbortSignal.timeout(7000) });
    if (!response.ok || Number(response.headers.get('content-length')) > pictureBytes) throw new Error('Picture unavailable.');
    const bytes = Buffer.from(await response.arrayBuffer());
    const type = pictureType(bytes);
    if (!type || bytes.length > pictureBytes) throw new Error('Unsupported picture.');
    return { bytes, type };
  }

  return {
    // Returns job IDs by picture name. A picture that cannot start is left out.
    async submit(wanted) {
      const results = await Promise.allSettled(wanted.map(photo => photo.images
        ? inference.picture(editInput(photo), editEndpoint) : inference.picture(pictureInput(photo), pictureEndpoint)));
      const failed = results.find(result => result.status === 'rejected');
      if (failed) console.error('Morphly picture request failed: ' + (failed.reason?.status || failed.reason?.name || 'Error'));
      return Object.fromEntries(wanted.flatMap(({ name }, index) => results[index].status === 'fulfilled' ? [[name, results[index].value]] : []));
    },

    // Returns null while pictures are still being made. A failed picture never fails the website.
    async collect({ jobs, startedAt, drawing }, stop = false) {
      const [target, wait] = drawing?.shape === 'same' ? [editEndpoint, editWaitMs] : [pictureEndpoint, pictureWaitMs];
      const elapsed = Date.now() - startedAt;
      if (!jobs) return stop || elapsed > submitWaitMs ? {} : null;
      const names = Object.keys(jobs);
      const states = await Promise.all(names.map(name => inference.status(jobs[name], target).catch(() => ({ status: 'UNKNOWN' }))));
      const waiting = names.filter((name, index) => ['IN_QUEUE', 'IN_PROGRESS', 'UNKNOWN'].includes(states[index].status));
      if (waiting.length && !stop && elapsed < wait) return null;
      if (waiting.length) await Promise.allSettled(waiting.map(name => inference.cancel(jobs[name], target)));
      const pictures = await Promise.all(names.map(async (name, index) => {
        const url = states[index].status === 'COMPLETED' && generatedImage(states[index].output);
        return url ? download(url).then(picture => [name, picture]).catch(() => null) : null;
      }));
      const ready = pictures.filter(Boolean);
      if (ready.length < names.length) console.error('Morphly pictures missing: ' + (names.length - ready.length) + ' of ' + names.length);
      return Object.fromEntries(ready);
    },
  };
}
