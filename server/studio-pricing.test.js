import assert from 'node:assert/strict';
import { test } from 'node:test';

import { videoCredits, videoCreditsFromVidu, viduVideoCredits, studioDuration, morphlyPerViduCredit } from '../public/studio-pricing.js';

test('morphlyPerViduCredit derives from the documented rate', () => {
  // 0.005 USD/credit * 3x markup * (1388 NGN/USD / 14 NGN/credit)
  assert.ok(Math.abs(morphlyPerViduCredit - 1.4871428) < 1e-6);
});

test('viduVideoCredits multiplies the per-second rate by the clamped duration', () => {
  assert.equal(viduVideoCredits('viduq4-preview', '720p', 5), 80);
  assert.equal(viduVideoCredits('viduq4-preview', '540p', 5), 45);
  assert.equal(viduVideoCredits('viduq4-preview', '4K', 5), 320);
  assert.equal(viduVideoCredits('viduq4-preview', '1080p', 20), 256); // clamped to 16s
  assert.equal(viduVideoCredits('viduq4-preview', '2K', 5), 200); // 40 credits/sec (estimated; charge caps at actual)
  assert.equal(viduVideoCredits('unknown', '720p', 5), null);
});

test('videoCredits is the ceil of Vidu credits times the conversion, at least 1', () => {
  assert.equal(videoCredits('viduq4-preview', '540p', 5), 67);
  assert.equal(videoCredits('viduq4-preview', '720p', 5), 119);
  assert.equal(videoCredits('viduq4-preview', '1080p', 8), 191);
  assert.equal(videoCredits('viduq4-preview', '1080p', 16), 381);
  assert.equal(videoCredits('viduq4-preview', '4K', 5), 476);
  assert.equal(videoCredits('viduq4-preview', '2K', 5), 298); // ceil(200 * 1.4871428)
});

test('videoCreditsFromVidu converts Vidu-reported credits and guards bad input', () => {
  assert.equal(videoCreditsFromVidu(80), 119);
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
