// The length in seconds of an MP4 or MOV video, or null when it can't be read. The page and the
// gateway both use this, so the price shown matches the credits held. `read(start, end)` returns
// those bytes, so a large file isn't loaded whole.
import { mp4Seconds } from './studio-audio.js';

export const maxVideoBytes = 200_000_000;
export const maxVideoSeconds = 300;
const maxHeaderBytes = 20_000_000;

export async function videoSeconds(read, size) {
  let at = 0;
  // The header can come after the video data, so step over each part of the file to find it.
  for (let part = 0; part < 16 && at + 8 <= size; part++) {
    const head = await read(at, Math.min(size, at + 16));
    if (head.length < 8) return null;
    const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
    const type = String.fromCharCode(...head.subarray(4, 8));
    let length = view.getUint32(0);
    if (length === 1 && head.length >= 16) length = Number(view.getBigUint64(8));
    else if (length === 0) length = size - at;
    if (length < 8 || (part === 0 && type !== 'ftyp')) return null;
    if (type === 'moov') {
      if (length > maxHeaderBytes || at + length > size) return null;
      const bytes = await read(at, at + length);
      const seconds = mp4Seconds(bytes, new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), 0, bytes.length);
      return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null;
    }
    at += length;
  }
  return null;
}

export function videoProblem(seconds) {
  if (!seconds) return 'That video’s length couldn’t be read. Export it again as a standard MP4.';
  return seconds > maxVideoSeconds ? 'Use a video of 5 minutes or less.' : '';
}
