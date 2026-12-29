// The length in seconds of an MP3, AAC, WAV or M4A track, or null when it can't be read. The page
// and the gateway both use this, so the price shown matches the credits held.
const bitrates = {
  // MPEG-1 layers II and III, then the MPEG-2/2.5 rates both layers share (kbit/s).
  12: [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  13: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const mp3Rates = [44100, 48000, 32000];
const aacRates = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

export function audioSeconds(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 64) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const seconds = name(bytes, 0) === 'RIFF' ? wavSeconds(bytes, view)
    : name(bytes, 4) === 'ftyp' ? mp4Seconds(bytes, view, 0, bytes.length)
    : frameSeconds(bytes);
  // Encoder padding adds a few hundredths of a second, which shouldn't be billed as another second.
  return Number.isFinite(seconds) && seconds > 0 ? Math.max(1, Math.ceil(seconds - 0.1)) : null;
}

function name(bytes, at) {
  return String.fromCharCode(...bytes.subarray(at, at + 4));
}

function wavSeconds(bytes, view) {
  let rate = 0;
  for (let at = 12; at + 8 <= bytes.length;) {
    const size = view.getUint32(at + 4, true);
    if (name(bytes, at) === 'fmt ' && at + 24 <= bytes.length) rate = view.getUint32(at + 16, true);
    if (name(bytes, at) === 'data') return rate ? Math.min(size, bytes.length - at - 8) / rate : 0;
    at += 8 + size + size % 2;
  }
  return 0;
}

// The longest duration given by the movie header or any track header.
export function mp4Seconds(bytes, view, start, end) {
  let longest = 0;
  for (let at = start; at + 8 <= end;) {
    const type = name(bytes, at + 4);
    let size = view.getUint32(at);
    let header = 8;
    if (size === 1 && at + 16 <= end) { size = Number(view.getBigUint64(at + 8)); header = 16; }
    else if (size === 0) size = end - at;
    if (size < header) break;
    const next = Math.min(end, at + size);
    if (['moov', 'trak', 'mdia'].includes(type)) longest = Math.max(longest, mp4Seconds(bytes, view, at + header, next));
    if (['mvhd', 'mdhd'].includes(type) && at + header + 32 <= next) {
      const wide = bytes[at + header] === 1;
      const scale = view.getUint32(at + header + (wide ? 20 : 12));
      const duration = wide ? Number(view.getBigUint64(at + header + 24)) : view.getUint32(at + header + 16);
      if (scale) longest = Math.max(longest, duration / scale);
    }
    at = next;
  }
  return longest;
}

// Count every MP3 or ADTS AAC frame, which is exact for variable bitrates too.
function frameSeconds(bytes) {
  let at = 0;
  if (String.fromCharCode(...bytes.subarray(0, 3)) === 'ID3') {
    at = 10 + (bytes[6] << 21 | bytes[7] << 14 | bytes[8] << 7 | bytes[9]) + (bytes[5] & 16 ? 10 : 0);
  }
  let seconds = 0;
  let synced = false;
  while (at + 7 <= bytes.length) {
    const frame = readFrame(bytes, at);
    // Two frames in a row are needed to lock on, because the sync bytes also occur inside data.
    if (!frame || (!synced && readFrame(bytes, at + frame.size)?.kind !== frame.kind)) {
      synced = false;
      at++;
      continue;
    }
    synced = true;
    seconds += frame.seconds;
    at += frame.size;
  }
  return seconds;
}

function readFrame(bytes, at) {
  if (at + 7 > bytes.length || bytes[at] !== 0xff || (bytes[at + 1] & 0xe0) !== 0xe0) return null;
  const layer = bytes[at + 1] >> 1 & 3;
  if (layer === 0) {
    const rate = aacRates[bytes[at + 2] >> 2 & 15];
    const size = (bytes[at + 3] & 3) << 11 | bytes[at + 4] << 3 | bytes[at + 5] >> 5;
    if ((bytes[at + 1] & 0xf0) !== 0xf0 || !rate || size < 7) return null;
    return { kind: 'aac' + rate, size, seconds: 1024 * ((bytes[at + 6] & 3) + 1) / rate };
  }
  const version = bytes[at + 1] >> 3 & 3; // 3 is MPEG-1, 2 is MPEG-2 and 0 is MPEG-2.5.
  const base = mp3Rates[bytes[at + 2] >> 2 & 3];
  if (version === 1 || layer === 3 || !base) return null;
  const bitrate = bitrates[version === 3 ? (layer === 2 ? 12 : 13) : 2][bytes[at + 2] >> 4];
  if (!bitrate) return null;
  const rate = base / (version === 3 ? 1 : version === 2 ? 2 : 4);
  const samples = layer === 1 && version !== 3 ? 576 : 1152;
  return {
    kind: 'mpeg' + version + layer + rate, seconds: samples / rate,
    size: Math.floor(samples / 8 * bitrate * 1000 / rate) + (bytes[at + 2] >> 1 & 1),
  };
}
