import assert from 'node:assert/strict';
import { test } from 'node:test';

import { videoCredits, videoCreditsFromVidu, viduVideoCredits, studioDuration, morphlyPerViduCredit } from '../public/studio-pricing.js';

test('morphlyPerViduCredit derives from the documented rate', () => {
  // 0.005 USD/credit * 2x markup * (1388 NGN/USD / 14 NGN/credit)
  assert.ok(Math.abs(morphlyPerViduCredit() - 0.9914286) < 1e-6);
});

test('viduVideoCredits multiplies the per-second rate by the clamped duration', () => {
  assert.equal(viduVideoCredits('viduq4-preview', '720p', 5), 80);
  assert.equal(viduVideoCredits('viduq4-preview', '540p', 5), 45);
  assert.equal(viduVideoCredits('viduq4-preview', '4K', 5), 320);
  assert.equal(viduVideoCredits('viduq4-preview', '1080p', 20), 256); // clamped to 16s
  assert.equal(viduVideoCredits('viduq4-preview', '2K', 5), 160);
  assert.equal(viduVideoCredits('unknown', '720p', 5), null);
});

test('videoCredits is the ceil of Vidu credits times the conversion, at least 1', () => {
  assert.equal(videoCredits('viduq4-preview', '540p', 5), 45);
  assert.equal(videoCredits('viduq4-preview', '720p', 5), 80);
  assert.equal(videoCredits('viduq4-preview', '1080p', 8), 127);
  assert.equal(videoCredits('viduq4-preview', '1080p', 16), 254);
  assert.equal(videoCredits('viduq4-preview', '4K', 5), 318);
  assert.equal(videoCredits('viduq4-preview', '2K', 5), 159);
});

test('videoCreditsFromVidu converts Vidu-reported credits and guards bad input', () => {
  assert.equal(videoCreditsFromVidu(80), 80);
  assert.equal(videoCreditsFromVidu(0), 1);
  assert.equal(videoCreditsFromVidu(-1), null);
  assert.equal(videoCreditsFromVidu('x'), null);
});

test('studioDuration clamps to the 3-16 second range', () => {
  assert.equal(studioDuration(1), 3);
  assert.equal(studioDuration(99), 16);
  assert.equal(studioDuration('x'), 5);
  assert.equal(studioDuration(8), 8);
});

test('studioReserveCredits prices the solution tools per second and rounds up', async () => {
  const { studioReserveCredits, studioSeconds, scriptSeconds, morphlyPerViduCredit } = await import('../public/studio-pricing.js');
  // The Standard 1080p Short Drama Ads rate is 86 Vidu credits/sec.
  assert.equal(studioReserveCredits('dramaads', '1080p', 15), Math.ceil(86 * 15 * morphlyPerViduCredit()));
  // Music Video at 1080p = 10 credits/s.
  assert.equal(studioReserveCredits('mv', '1080p', 30), Math.ceil(10 * 30 * morphlyPerViduCredit()));
  // Short Play uses the published upper rate in its quote; length comes from the script.
  assert.equal(studioReserveCredits('shortplay', '720p', 60), Math.ceil(58 * 60 * morphlyPerViduCredit()));
  // Unknown tool/resolution => null.
  assert.equal(studioReserveCredits('mv', '2K', 30), null);
  assert.equal(studioReserveCredits('nope', '1080p', 10), null);
  // At least 1 credit.
  assert.ok(studioReserveCredits('mv', '540p', 10) >= 1);
});

test('studioSeconds clamps to each tool range and scriptSeconds estimates from length', async () => {
  const { studioSeconds, scriptSeconds, studioDurationLimits } = await import('../public/studio-pricing.js');
  assert.equal(studioSeconds('dramaads', 999), 30);
  assert.equal(studioSeconds('dramaads', 1), 4);
  assert.equal(studioSeconds('mv', 'x'), studioDurationLimits.mv.default);
  // 400 characters a minute at speed 1.3, plus 10%. Slower narration runs longer.
  assert.equal(scriptSeconds('a'.repeat(800), 1.3), 132);
  assert.ok(scriptSeconds('a'.repeat(800), 1) > scriptSeconds('a'.repeat(800), 1.5));
  assert.equal(scriptSeconds(''), studioDurationLimits.shortplay.min);
});

test('Music Video holds include lip-sync and the High pipeline', async () => {
  const { studioReserveCredits } = await import('../public/studio-pricing.js');
  const hold = options => studioReserveCredits('mv', '1080p', 60, options);
  assert.equal(hold(), Math.ceil(10 * 60 * morphlyPerViduCredit()));
  assert.equal(hold({ lipSync: true }), Math.ceil(14 * 60 * morphlyPerViduCredit()));
  assert.equal(hold({ high: true, lipSync: true }), Math.ceil(33 * 60 * morphlyPerViduCredit()));
  assert.equal(studioReserveCredits('dramaads', '540p', 10), null);
});

test('Trending Replicate reserves at the shared video billing rate for each resolution', async () => {
  const { studioReserveCredits } = await import('../public/studio-pricing.js');
  for (const [resolution, rate] of [['540p', 12], ['720p', 16], ['1080p', 20]]) {
    assert.equal(studioReserveCredits('trending', resolution, 25), videoCreditsFromVidu(rate * 25));
    assert.equal(studioReserveCredits('trending', resolution, 25, { creditPrice: 2800 }), videoCreditsFromVidu(rate * 25, 2800));
  }
});

test('videos keep their naira price when the credit price changes', () => {
  assert.equal(videoCredits('viduq4-preview', '1080p', 5, 1400), 80);
  assert.equal(videoCredits('viduq4-preview', '1080p', 5, 2800), 40);
  assert.equal(videoCredits('viduq4-preview', '1080p', 5, 700), 159);
  assert.equal(videoCreditsFromVidu(80, 2800), 40);
});

test('scripts and tracks Vidu would split or refuse are caught first', async () => {
  const { scriptProblem, trackProblem } = await import('../public/studio-pricing.js');
  assert.equal(scriptProblem('a'.repeat(3000)), '');
  assert.match(scriptProblem('a'.repeat(3001)), /3,000/);
  assert.equal(scriptProblem('\u6545'.repeat(1200)), '');
  assert.match(scriptProblem('\u6545'.repeat(1201)), /1,200/);
  assert.equal(trackProblem(180, '720p', true), '');
  for (const track of [[null], [9], [301], [181, '720p', true], [60, '540p', true]]) assert.ok(trackProblem(...track));
});

test('audioSeconds measures WAV, MP3, AAC and M4A tracks', async () => {
  const { audioSeconds } = await import('../public/studio-audio.js');
  const wav = Buffer.alloc(44 + 8000 * 12);
  wav.write('RIFF'); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt32LE(8000, 28);
  wav.write('data', 36); wav.writeUInt32LE(8000 * 12, 40);
  assert.equal(audioSeconds(new Uint8Array(wav)), 12);
  // A header can't claim more audio than the file holds.
  wav.writeUInt32LE(0xffffffff, 40);
  assert.equal(audioSeconds(new Uint8Array(wav)), 12);

  // MPEG-1 layer III, 128 kbit/s, 44.1 kHz: 417 bytes and 1152 samples a frame, after an ID3 tag.
  const mp3 = Buffer.alloc(30 + 417 * 1149);
  mp3.write('ID3'); mp3[9] = 20;
  for (let at = 30; at < mp3.length; at += 417) mp3.set([0xff, 0xfb, 0x90, 0], at);
  assert.equal(audioSeconds(new Uint8Array(mp3)), 30);

  const aac = Buffer.alloc(100 * 646);
  for (let at = 0; at < aac.length; at += 100) aac.set([0xff, 0xf1, 0x50, 0x80, 100 >> 3, (100 & 7) << 5, 0xfc], at);
  assert.equal(audioSeconds(new Uint8Array(aac)), 15);

  const mvhd = Buffer.alloc(108);
  mvhd.writeUInt32BE(108); mvhd.write('mvhd', 4); mvhd.writeUInt32BE(1000, 20); mvhd.writeUInt32BE(42_000, 24);
  const moov = Buffer.alloc(8); moov.writeUInt32BE(116); moov.write('moov', 4);
  const ftyp = Buffer.alloc(16); ftyp.writeUInt32BE(16); ftyp.write('ftypM4A ', 4);
  assert.equal(audioSeconds(new Uint8Array(Buffer.concat([ftyp, moov, mvhd]))), 42);

  assert.equal(audioSeconds(new Uint8Array(500)), null);
});

test('new live and offline edits quote the same 2x provider rate', async () => {
  const { liveCredits, studioReserveCredits, studioDirectCharge } = await import('../public/studio-pricing.js');
  // Both cost 1 Vidu credit, or 0.005 USD, per second.
  assert.equal(liveCredits(60), Math.ceil(60 * 0.005 * 2 * 1388 / 14));
  assert.equal(liveCredits(60, 3000), Math.ceil(60 * 0.005 * 2 * 1388 / 30));
  assert.equal(studioReserveCredits('edit', '1080p', 60), Math.ceil(60 * 0.005 * 2 * 1388 / 14));
  assert.equal(studioReserveCredits('edit', '4K', 60), null);
  assert.equal(studioDirectCharge(60, 3000), 27.76);
  assert.equal(studioDirectCharge(60, 3000, 600), 24);
  assert.equal(studioDirectCharge(null, 3000), null);
  assert.equal(studioDirectCharge(0, 3000), 0);
});
