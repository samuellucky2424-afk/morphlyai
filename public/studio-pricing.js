// Shared Creative Studio pricing — imported by both the browser UI (to show the price before a
// user generates) and the server gateway (to reserve and charge). Keep it dependency-free so it
// loads in the browser.
//
// Vidu bills per task in "credits" at a published unit price; the exact credits a video consumes
// are returned by the API, but the cost is deterministic per model/resolution/duration, so we can
// show and reserve the price up front. Rates are credits/second from
// https://platform.vidu.com/docs/overview/pricing (viduq4-preview; img2video and reference2video
// share the same rates). 2K is accepted by the model but has no published rate, so we estimate it
// at 40 — on the high side on purpose: the final charge is capped at the credits Vidu actually
// reports, so over-estimating only holds a little extra briefly (refunded on settle) and never
// causes an over-charge.
export const viduVideoRates = {
  'viduq4-preview': { '540p': 9, '720p': 16, '1080p': 16, '2K': 40, '4K': 64 },
};

// The model every Creative Studio video tool runs on, and the full option sets.
export const studioVideoModel = 'viduq4-preview';
export const videoResolutions = Object.freeze(['540p', '720p', '1080p', '2K', '4K']);
export const videoDurations = Object.freeze([3, 5, 8, 10, 12, 16]);
export const videoAspects = Object.freeze(['16:9', '9:16', '1:1', '4:3', '3:4']);

// Conversion to Morphly credits. 1 Vidu credit = $0.005; Morphly charges 3x the provider cost;
// 1 Morphly credit = 14 NGN and 1 USD = 1,388 NGN. If any of these change, update them here.
export const viduCreditUsd = 0.005;
export const studioMarkup = 3;
export const ngnPerUsd = 1388;
export const ngnPerCredit = 14;
export const morphlyPerViduCredit = viduCreditUsd * studioMarkup * (ngnPerUsd / ngnPerCredit);

export function studioDuration(value) {
  const seconds = Math.round(Number(value));
  if (!Number.isFinite(seconds)) return 5;
  return Math.min(16, Math.max(3, seconds));
}

// Vidu credits a given configuration consumes, or null if the model/resolution is unknown.
export function viduVideoCredits(model, resolution, duration) {
  const rate = viduVideoRates[model]?.[resolution];
  if (!rate) return null;
  return rate * studioDuration(duration);
}

// Morphly credits to reserve and (at most) charge for a configuration. At least 1, rounded up.
export function videoCredits(model, resolution, duration) {
  const vidu = viduVideoCredits(model, resolution, duration);
  if (vidu == null) return null;
  return Math.max(1, Math.ceil(vidu * morphlyPerViduCredit));
}

// Morphly credits from the credits Vidu actually reports for a finished task.
export function videoCreditsFromVidu(credits) {
  const n = Number(credits);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.max(1, Math.ceil(n * morphlyPerViduCredit));
}

// ---- Creative Studio "Solution" tools (separate Vidu endpoints) -------------------------------
// These tools don't run on viduq4-preview's per-second video rates; each Vidu solution has its own
// per-second pricing (https://platform.vidu.com/docs/overview/pricing). We reserve up front from
// these rates and the output's duration, then settle at the credits Vidu actually reports (capped
// at the reservation), exactly like the video tools. Rates are deliberately conservative (rounded
// up / to the higher published tier) so the hold is never short; over-holding is refunded on settle.
export const studioRates = {
  mv: { '540p': 6, '720p': 8, '1080p': 10 },            // One-click AI-MV V1
  dramaads: { '540p': 20, '720p': 30, '1080p': 40 },     // Short Drama Ads template (conservative)
  shortplay: { '720p': 30, '1080p': 40 },                // Narrated Drama (conservative)
  trending: { '540p': 12, '720p': 16, '1080p': 24 },     // One-click Trending Replicate
};

// How each tool's output length is bounded, and the default used when a length isn't known yet.
export const studioDurationLimits = {
  mv: { min: 10, max: 300, default: 30 },                // follows the uploaded audio
  dramaads: { min: 4, max: 30, default: 15 },            // user-chosen
  shortplay: { min: 10, max: 900, default: 60 },         // follows the script (~400 chars/min)
  trending: { min: 5, max: 180, default: 15 },           // follows the source video
};

// Clamp a solution tool's output length (seconds) to its accepted range.
export function studioSeconds(mode, seconds) {
  const limit = studioDurationLimits[mode];
  if (!limit) return null;
  const n = Math.round(Number(seconds));
  if (!Number.isFinite(n)) return limit.default;
  return Math.min(limit.max, Math.max(limit.min, n));
}

// Estimate a narrated-drama script's spoken length: roughly 400 characters per minute.
export function scriptSeconds(text) {
  const chars = typeof text === 'string' ? text.trim().length : 0;
  return studioSeconds('shortplay', Math.ceil((chars / 400) * 60) || studioDurationLimits.shortplay.min);
}

// Morphly credits to reserve for a solution tool, or null if the tool/resolution is unknown.
export function studioReserveCredits(mode, resolution, seconds) {
  const rate = studioRates[mode]?.[resolution];
  const clamped = studioSeconds(mode, seconds);
  if (!rate || clamped == null) return null;
  return Math.max(1, Math.ceil(rate * clamped * morphlyPerViduCredit));
}
