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

test('studioReserveCredits prices the solution tools per second and rounds up', async () => {
  const { studioReserveCredits, studioSeconds, scriptSeconds, morphlyPerViduCredit } = await import('../public/studio-pricing.js');
  // Short Drama Ads at 1080p = 40 credits/s; 15s => 600 Vidu credits.
  assert.equal(studioReserveCredits('dramaads', '1080p', 15), Math.ceil(40 * 15 * morphlyPerViduCredit));
  // Music Video at 1080p = 10 credits/s.
  assert.equal(studioReserveCredits('mv', '1080p', 30), Math.ceil(10 * 30 * morphlyPerViduCredit));
  // Short Play at 720p = 30 credits/s; length comes from the script.
  assert.equal(studioReserveCredits('shortplay', '720p', 60), Math.ceil(30 * 60 * morphlyPerViduCredit));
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
  // ~400 chars per minute; 800 chars => ~120s, clamped to shortplay range.
  assert.equal(scriptSeconds('a'.repeat(800)), 120);
  assert.equal(scriptSeconds(''), studioDurationLimits.shortplay.min);
});
