// Shared Creative Studio pricing — imported by both the browser UI (to show the price before a
// user generates) and the server gateway (to reserve and charge). Keep it dependency-free so it
// loads in the browser.
//
// Vidu bills per task in "credits" at a published unit price; the exact credits a video consumes
// are returned by the API, but the cost is deterministic per model/resolution/duration, so we can
// show and reserve the price up front. Rates are credits/second from
// https://platform.vidu.com/docs/overview/pricing (viduq4-preview; img2video and reference2video
// share the same rates).
export const viduVideoRates = {
  'viduq4-preview': { '540p': 9, '720p': 16, '1080p': 16, '2K': 32, '4K': 64 },
};

// The model every Creative Studio video tool runs on, and the full option sets.
export const studioVideoModel = 'viduq4-preview';
export const videoResolutions = Object.freeze(['540p', '720p', '1080p', '2K', '4K']);
export const videoDurations = Object.freeze([3, 5, 8, 10, 12, 16]);
export const videoAspects = Object.freeze(['16:9', '9:16', '1:1', '4:3', '3:4']);

// Conversion to Morphly credits. The standard Vidu rate is $0.005 per credit.
// What a Morphly credit is worth depends on the price set in the admin app, given here in kobo per
// credit, so a video costs the same in naira at any credit price. Update the rest here if it changes.
export const viduCreditUsd = 0.005;
export const studioMarkup = 2;
export const ngnPerUsd = 1388;
export const defaultCreditPrice = 1400;
export const standardVideoCostKobo = viduCreditUsd * ngnPerUsd * 100;
export const studioDirectTariff = 'vidu-direct-2x-v1';

export function morphlyPerViduCredit(creditPrice = defaultCreditPrice, markup = studioMarkup, costKobo = standardVideoCostKobo) {
  return costKobo * markup / creditPrice;
}

export function studioDirectCharge(credits, creditPrice, costKobo) {
  if (credits == null || !Number.isFinite(Number(credits)) || Number(credits) < 0) return null;
  return Number((Number(credits) * morphlyPerViduCredit(creditPrice, studioMarkup, costKobo)).toFixed(9));
}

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
export function videoCredits(model, resolution, duration, creditPrice, costKobo) {
  const vidu = viduVideoCredits(model, resolution, duration);
  if (vidu == null) return null;
  return Math.max(1, Math.ceil(vidu * morphlyPerViduCredit(creditPrice, studioMarkup, costKobo)));
}

// Morphly credits from the credits Vidu actually reports for a finished task.
export function videoCreditsFromVidu(credits, creditPrice, markup) {
  const n = Number(credits);
  if (credits == null || !Number.isFinite(n) || n < 0) return null;
  return Math.max(1, Math.ceil(n * morphlyPerViduCredit(creditPrice, markup)));
}

// Live camera editing costs 1 Vidu credit per provider-billed second.
export const liveResolutions = Object.freeze(['720p', '1080p']);
// A session runs until it's ended or the credits run out. Vidu's session credentials last an hour.
export const maxLiveSeconds = 3600;
export const minLiveSeconds = 30;
export function liveCredits(seconds, creditPrice, costKobo) {
  return Math.ceil(studioDirectCharge(seconds, creditPrice, costKobo));
}

// ---- Creative Studio "Solution" tools (separate Vidu endpoints) -------------------------------
// These tools don't run on viduq4-preview's per-second video rates; each Vidu solution has its own
// per-second pricing (https://platform.vidu.com/pricing). These rates are for the upfront
// balance check. The wallet is debited using the provider's final bill.
export const studioRates = {
  mv: { '540p': 6, '720p': 8, '1080p': 10 },             // One-click AI-MV V1
  // "High" uses Vidu's MIX pipeline, whose price isn't listed. These are the viduq3-mix rates.
  mvHigh: { '540p': 24, '720p': 24, '1080p': 29 },
  dramaads: { '720p': 34, '1080p': 86 },                 // Short Drama Ads, Standard
  shortplay: { '720p': 58, '1080p': 58 },                // Short Play upper estimate, both resolutions
  trending: { '540p': 12, '720p': 16, '1080p': 20 },     // One-click Trending Replicate
  edit: { '720p': 1, '1080p': 1, '2K': 1 },              // S3 Editing, uploaded video
};
const mvLipSyncRate = 4; // Extra credits per second.

// How each tool's output length is bounded, and the default used when a length isn't known yet.
export const studioDurationLimits = {
  mv: { min: 10, max: 300, default: 30 },                // follows the uploaded audio
  dramaads: { min: 4, max: 30, default: 15 },            // user-chosen
  shortplay: { min: 10, max: 900, default: 60 },         // follows the script
  trending: { min: 5, max: 180, default: 15 },           // follows the source video
  edit: { min: 1, max: 300, default: 60 },               // follows the source video
};

// Clamp a solution tool's output length (seconds) to its accepted range.
export function studioSeconds(mode, seconds) {
  const limit = studioDurationLimits[mode];
  if (!limit) return null;
  const n = Math.round(Number(seconds));
  if (!Number.isFinite(n)) return limit.default;
  return Math.min(limit.max, Math.max(limit.min, n));
}

// Estimate a narrated-drama script's spoken length. Vidu gives roughly 400 characters per minute at
// speed 1.3, "with some variation", so allow 10% more.
export function scriptSeconds(text, speed = 1.1) {
  const chars = typeof text === 'string' ? text.trim().length : 0;
  return studioSeconds('shortplay', Math.ceil(chars / (400 * speed / 1.3) * 60 * 1.1) || studioDurationLimits.shortplay.min);
}

// Vidu splits scripts over 3,000 English or 1,200 Chinese characters into several videos, but a run
// delivers and prices one.
export function scriptProblem(text) {
  const script = typeof text === 'string' ? text.trim() : '';
  const wide = script.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g)?.length ?? 0;
  return script.length - wide + wide * 2.5 > 3000
    ? 'Shorten the script to 3,000 characters, or 1,200 in Chinese.' : '';
}

// Why Vidu would refuse a Music Video track, or an empty string. Seconds come from audioSeconds().
export function trackProblem(seconds, resolution, lipSync) {
  if (!seconds) return 'That track’s length couldn’t be read. Save it as an MP3 and try again.';
  const { min, max } = studioDurationLimits.mv;
  if (seconds < min || seconds > max) return 'Use a track between 10 seconds and 5 minutes long.';
  if (lipSync && resolution === '540p') return 'Lip-sync needs 720p or 1080p.';
  if (lipSync && seconds > 180) return 'Lip-sync needs a track of 3 minutes or less.';
  return '';
}

// Morphly credits to reserve for a solution tool, or null if the tool/resolution is unknown.
export function studioReserveCredits(mode, resolution, seconds, { creditPrice, costKobo, high = false, lipSync = false } = {}) {
  const rate = studioRates[mode === 'mv' && high ? 'mvHigh' : mode]?.[resolution];
  const clamped = studioSeconds(mode, seconds);
  if (!rate || clamped == null) return null;
  const perSecond = rate + (mode === 'mv' && lipSync ? mvLipSyncRate : 0);
  return Math.max(1, Math.ceil(perSecond * clamped * morphlyPerViduCredit(creditPrice, studioMarkup, costKobo)));
}
