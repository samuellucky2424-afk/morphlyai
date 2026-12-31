import { timingSafeEqual } from 'node:crypto';
import { editPieces, editTypes } from '../public/artifact.js';
import { modes, researchModes } from '../public/modes.js';
import { videoDurations, videoAspects, scriptProblem, trackProblem, liveResolutions } from '../public/studio-pricing.js';
import { audioSeconds } from '../public/studio-audio.js';
import { studioTool, trendingPromptLimit } from '../public/studio-tools.js';
import { codeToolPath } from './code-tools.js';
import { searchBrave } from './inference.js';

export const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export class PreviewError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function send(data, status = 200, extra = {}) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', ...extra },
  });
}

export async function requestBytes(request, limit) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    throw new PreviewError(415, 'Expected a JSON request.');
  }
  if (!request.body || Number(request.headers.get('content-length')) > limit) {
    throw new PreviewError(413, 'Request body is too large or missing.');
  }
  const reader = request.body.getReader();
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new PreviewError(413, 'Request body is too large.');
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks, size);
  } catch (error) {
    if (error instanceof PreviewError) throw error;
    throw new PreviewError(400, 'Invalid JSON.');
  } finally {
    reader.releaseLock();
  }
}

export async function requestJson(request, limit = 61440) {
  const body = await requestBytes(request, limit);
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
  } catch {
    throw new PreviewError(400, 'Invalid JSON.');
  }
}

// Vercel accepts request bodies up to 4.5 MB.
export const imageRequestLimit = 4_200_000;
const imageData = /^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$/;
const audioData = /^data:audio\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/]+={0,2}$/;
// Short Drama Ads accepts 4-15s, plus 20, 25 and 30 (https://platform.vidu.com/docs).
const dramaAdsDurations = new Set([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 25, 30]);

// A list of 1..max base64 image data URIs, each within the per-image cap.
function validImages(list, max) {
  return Array.isArray(list) && list.length >= 1 && list.length <= max &&
    list.every(image => typeof image === 'string' && image.length <= 1_400_000 && imageData.test(image));
}

function validVideoUpload(value) {
  const name = typeof value === 'string' ? /^(.{36})\.(?:mp4|mov)$/.exec(value)?.[1] : '';
  return uuid.test(name || '');
}

function studioImagesMessage(studio) {
  return studio.maxImages === 1 ? 'Attach one JPEG or PNG image.' : 'Attach 1 to ' + studio.maxImages + ' JPEG or PNG images.';
}

// Validate a Creative Studio run and return its normalised fields (without requestId/threadId).
// Each tool has its own body shape; `prompt` and `images` in the result, when present, are lifted
// into the run by validateRun. Throws PreviewError on anything malformed.
function validateStudio(studio, body, prompt) {
  if (!studio.wired) throw new PreviewError(400, studio.name + ' isn’t available yet.');
  const api = studio.api;
  const aspect = () => {
    if (body.aspect !== undefined && (typeof body.aspect !== 'string' || !videoAspects.includes(body.aspect))) {
      throw new PreviewError(400, 'Choose a supported aspect ratio.');
    }
    return body.aspect !== undefined ? { aspect: body.aspect } : {};
  };
  const resolution = () => {
    if (typeof body.resolution !== 'string' || !studio.resolutions.includes(body.resolution)) {
      throw new PreviewError(400, 'Choose a supported resolution.');
    }
    return body.resolution;
  };
  const seed = () => {
    if (body.seed !== undefined && (!Number.isInteger(body.seed) || body.seed < 0 || body.seed > 2_147_483_647)) {
      throw new PreviewError(400, 'The seed must be a whole number.');
    }
    return body.seed !== undefined ? { seed: body.seed } : {};
  };

  if (api === 'video' || api === 'reference2video') {
    if (!validImages(body.images, studio.maxImages)) throw new PreviewError(400, studioImagesMessage(studio));
    const source = studio.id === 'video' ? (body.source === 'reference' ? 'reference' : 'image') : undefined;
    if (source === 'image' && body.images.length !== 1) throw new PreviewError(400, 'Image to video takes exactly one image.');
    if (!Number.isInteger(body.duration) || !videoDurations.includes(body.duration)) throw new PreviewError(400, 'Choose a supported duration.');
    if (body.audio !== undefined && typeof body.audio !== 'boolean') throw new PreviewError(400, 'The audio setting must be on or off.');
    return { images: body.images, resolution: resolution(), duration: body.duration, audio: body.audio !== false,
      ...(source && { source }), ...aspect(), ...seed() };
  }
  if (api === 'dramaads') {
    if (!validImages(body.images, studio.maxImages)) throw new PreviewError(400, studioImagesMessage(studio));
    if (!Number.isInteger(body.duration) || !dramaAdsDurations.has(body.duration)) throw new PreviewError(400, 'Choose a supported duration.');
    if (body.bgm !== undefined && typeof body.bgm !== 'boolean') throw new PreviewError(400, 'The music setting must be on or off.');
    return { prompt, images: body.images, resolution: resolution(), duration: body.duration, bgm: body.bgm === true, ...aspect(), ...seed() };
  }
  if (api === 'mv') {
    if (!validImages(body.images, studio.maxImages)) throw new PreviewError(400, studioImagesMessage(studio));
    if (typeof body.track !== 'string' || !audioData.test(body.track) || body.track.length > imageRequestLimit) {
      throw new PreviewError(400, 'Attach an audio track (MP3, WAV, AAC or M4A).');
    }
    if (body.images.reduce((n, i) => n + i.length, 0) + body.track.length > imageRequestLimit) {
      throw new PreviewError(413, 'The images and audio are too large together. Use fewer images or a shorter clip.');
    }
    // The hold depends on the track's length, so measure it here instead of trusting the page.
    const seconds = audioSeconds(new Uint8Array(Buffer.from(body.track.slice(body.track.indexOf(',') + 1), 'base64')));
    const problem = trackProblem(seconds, resolution(), body.lipSync === true);
    if (problem) throw new PreviewError(400, problem);
    if (body.mvQuality !== undefined && !['high', 'standard'].includes(body.mvQuality)) throw new PreviewError(400, 'Choose a supported quality.');
    if (body.language !== undefined && (typeof body.language !== 'string' || body.language.length > 8)) throw new PreviewError(400, 'Choose a supported language.');
    return { prompt, images: body.images, track: body.track, resolution: resolution(),
      ...aspect(), audioSeconds: seconds,
      ...(body.mvQuality !== undefined && { mvQuality: body.mvQuality }),
      lipSync: body.lipSync === true, addSubtitle: body.addSubtitle === true,
      ...(body.language !== undefined && { language: body.language }) };
  }
  if (api === 'narrated') {
    if (typeof body.scriptName !== 'string' || !body.scriptName.trim() || body.scriptName.length > 20 || /[\x00-\x1f]/.test(body.scriptName)) {
      throw new PreviewError(400, 'Enter a title of up to 20 characters.');
    }
    const script = typeof body.scriptContent === 'string' ? body.scriptContent.replaceAll('\0', '') : '';
    if (!script.trim() || Buffer.byteLength(script) > 120000) throw new PreviewError(400, 'Enter a script of up to 120 KB.');
    if (scriptProblem(script)) throw new PreviewError(400, scriptProblem(script));
    let assets;
    if (body.assets !== undefined) {
      if (!Array.isArray(body.assets) || body.assets.length > studio.maxImages) throw new PreviewError(400, 'Add up to ' + studio.maxImages + ' characters or scenes.');
      let bytes = 0;
      assets = body.assets.map(asset => {
        if (!asset || typeof asset.name !== 'string' || !asset.name.trim() || asset.name.length > 30 ||
            !['character', 'scene', 'tool'].includes(asset.type)) throw new PreviewError(400, 'Give each character a name and type.');
        if (asset.image !== undefined && (typeof asset.image !== 'string' || asset.image.length > 1_400_000 || !imageData.test(asset.image))) {
          throw new PreviewError(400, 'Each character image must be a JPEG or PNG.');
        }
        if (typeof asset.image === 'string') bytes += asset.image.length;
        return { id: String(asset.id ?? '').slice(0, 8) || undefined, type: asset.type, name: asset.name.trim(),
          ...(typeof asset.image === 'string' ? { image: asset.image } : {}) };
      });
      if (bytes > imageRequestLimit) throw new PreviewError(413, 'The character images are too large together.');
    }
    if (body.style !== undefined && (typeof body.style !== 'string' || body.style.length > 30)) throw new PreviewError(400, 'The style must be 30 characters or fewer.');
    if (body.language !== undefined && !['zh', 'en'].includes(body.language)) throw new PreviewError(400, 'Choose a supported language.');
    if (body.ttsSpeed !== undefined && (typeof body.ttsSpeed !== 'number' || body.ttsSpeed < 1 || body.ttsSpeed > 1.5)) throw new PreviewError(400, 'The narration speed is invalid.');
    return { prompt: body.scriptName.trim(), scriptName: body.scriptName.trim(), scriptContent: script.trim(),
      ...(assets && { assets }), resolution: resolution(), ...aspect(),
      ...(body.style !== undefined && { style: body.style }), ...(body.language !== undefined && { language: body.language }),
      ...(body.ttsSpeed !== undefined && { ttsSpeed: body.ttsSpeed }),
      lipsync: body.lipsync !== false, addSubtitle: body.addSubtitle === true };
  }
  if (api === 'trending') {
    if (!validVideoUpload(body.upload)) throw new PreviewError(400, 'Add an uploaded source video.');
    if (!validImages(body.images, studio.maxImages)) throw new PreviewError(400, studioImagesMessage(studio));
    if (body.prompt !== undefined && (typeof body.prompt !== 'string' || body.prompt.length > trendingPromptLimit)) {
      throw new PreviewError(400, 'Use a prompt of up to ' + trendingPromptLimit + ' characters.');
    }
    if (body.consent !== true) throw new PreviewError(400, 'Confirm you have permission to use the footage and images.');
    return { upload: body.upload, images: body.images, trendingPrompt: prompt, resolution: resolution(), ...aspect() };
  }
  if (api === 'edit') {
    if (body.images !== undefined && !validImages(body.images, studio.maxImages)) throw new PreviewError(400, studioImagesMessage(studio));
    const fields = { ...(body.images && { images: body.images }), resolution: resolution() };
    if (body.source === 'live') {
      if (!liveResolutions.includes(body.resolution)) throw new PreviewError(400, 'Live editing supports 720p and 1080p.');
      if (Buffer.byteLength(prompt) > 8192) throw new PreviewError(400, 'Shorten the editing instructions.');
      return { ...fields, source: 'live' };
    }
    if (!validVideoUpload(body.upload)) throw new PreviewError(400, 'Add a video to edit.');
    return { ...fields, source: 'upload', upload: body.upload };
  }
  throw new PreviewError(400, studio.name + ' isn’t available yet.');
}

export function validateRun(body) {
  const prompt = typeof body?.prompt === 'string' ? body.prompt.replaceAll('\0', '').trim() : '';
  const studio = body && typeof body.mode === 'string' ? studioTool(body.mode) : null;
  // Narrated drama uses a title + script; MV and trending take an optional prompt. Every other
  // mode requires a prompt.
  const promptOptional = studio && ['mv', 'narrated', 'trending'].includes(studio.api);
  if (!body || typeof body.mode !== 'string' ||
      (!studio && (!Object.hasOwn(modes, body.mode) || !modes[body.mode].model)) ||
      typeof body.requestId !== 'string' || !uuid.test(body.requestId) ||
      typeof body.threadId !== 'string' || !uuid.test(body.threadId) ||
      (typeof body.prompt === 'string' && body.prompt.length > 6000) || (!promptOptional && !prompt) ||
      (body.quality !== undefined && (typeof body.quality !== 'string' || body.quality.length > 20))) {
    throw new PreviewError(400, 'Choose a mode and enter a prompt of up to 6,000 characters.');
  }
  const attachment = body.attachment;
  if (body.researchProfile !== undefined && (body.mode !== 'research' ||
      typeof body.researchProfile !== 'string' || !Object.hasOwn(researchModes, body.researchProfile))) {
    throw new PreviewError(400, 'Choose a supported research mode.');
  }
  if (attachment != null && (typeof attachment.name !== 'string' || !attachment.name ||
      attachment.name.length > 120 || /[\x00-\x1f]/.test(attachment.name) ||
      typeof attachment.text !== 'string' || Buffer.byteLength(attachment.text) > 20000)) {
    throw new PreviewError(400, 'Attach one text file of up to 20 KB.');
  }
  const images = body.images;
  let studioFields, runImages, finalPrompt = prompt;
  if (images !== undefined && !studio) {
    if (!Array.isArray(images) || images.length < 1 || images.length > 3 ||
        images.some(image => typeof image !== 'string' || image.length > 1_400_000 || !imageData.test(image))) {
      throw new PreviewError(400, 'Attach up to three JPEG or PNG images.');
    }
    runImages = images;
  }
  // The most credits the page showed. It can stop a request after a price change but never sets the charge.
  if (body.maxCredits !== undefined && (!Number.isSafeInteger(body.maxCredits) || body.maxCredits < 1)) {
    throw new PreviewError(400, 'The credit limit is invalid.');
  }
  if (studio) {
    studioFields = validateStudio(studio, body, prompt);
    if (studioFields.images) { runImages = studioFields.images; delete studioFields.images; }
    if ('prompt' in studioFields) { if (studioFields.prompt) finalPrompt = studioFields.prompt; delete studioFields.prompt; }
    // Solution tools may carry no prompt; use the tool name so the run always has a thread title.
    if (!finalPrompt) finalPrompt = studio.name;
  }
  const edit = body.edit;
  if (edit !== undefined && (body.mode !== 'build' || !edit || !editTypes.includes(edit.type) ||
      !Number.isInteger(edit.section) || edit.section < -1 || edit.section > 8 ||
      (edit.item !== undefined && (!Number.isInteger(edit.item) || edit.item < 0 || edit.item > 9)) ||
      (edit.piece !== undefined && !editPieces.includes(edit.piece)) ||
      typeof edit.label !== 'string' || !edit.label || edit.label.length > 80 || /[\x00-\x1f]/.test(edit.label))) {
    throw new PreviewError(400, 'Choose a part of the website to change.');
  }
  return {
    requestId: body.requestId, threadId: body.threadId, mode: body.mode, prompt: finalPrompt,
    attachment: attachment ? { name: attachment.name, text: attachment.text } : null,
    ...(body.researchProfile !== undefined && { researchProfile: body.researchProfile }),
    ...(body.quality !== undefined ? { quality: body.quality } : {}),
    ...(runImages && { images: runImages }),
    ...(studioFields || {}),
    ...(body.maxCredits !== undefined && { maxCredits: body.maxCredits }),
    ...(edit && { edit: { section: edit.section, type: edit.type, item: edit.item, piece: edit.piece, label: edit.label } }),
  };
}

function trustedOrigins(env) {
  const origins = [
    env.MORPHLY_ORIGIN,
    env.MORPHLY_CUSTOM_ORIGIN,
    ...[env.VERCEL_URL, env.VERCEL_BRANCH_URL].filter(Boolean).map(host => 'https://' + host),
  ];
  return new Set(origins.filter(value => typeof value === 'string' && value.startsWith('https://')));
}

// Say what failed without the message: database errors can quote user data in it.
function failureSummary(request, error) {
  const url = new URL(request.url);
  const route = (url.pathname === '/api/gateway' ? url.searchParams.get('route') : url.pathname.slice(5)) || 'none';
  const name = /^\w{1,40}$/.test(error?.name ?? '') ? error.name : 'Error';
  const code = [error?.code, error?.cause?.code].find(value => /^\w{1,40}$/.test(value ?? ''));
  const at = String(error?.stack || '').split('\n')
    .map(line => /^\s+at .*[/\\]((?:server|api)[/\\][\w.-]+\.js:\d+)/.exec(line)?.[1]).find(Boolean);
  // Long path segments are IDs or tokens.
  const safeRoute = route.replace(/[^/]{20,}/g, ':id').replace(/[^\w/:.-]/g, '_').slice(0, 80);
  return [request.method, safeRoute, name, code && 'code=' + code, at && 'at=' + at].filter(Boolean).join(' ');
}

export function createPreviewHandler({ demoProvider, cloud, env = process.env, transport = fetch }) {
  const origins = trustedOrigins(env);
  const fallbackToken = env.MORPHLY_RESEARCH_FALLBACK_TOKEN;
  const expectedResearchAuth = fallbackToken?.length >= 32 ? Buffer.from('Bearer ' + fallbackToken) : null;
  return async function preview(request) {
    try {
      const url = new URL(request.url);
      const route = url.pathname === '/api/gateway' ? url.searchParams.get('route') : url.pathname.slice(5);
      if (route === 'research/web-fallback' && url.pathname.startsWith('/api/') && origins.has(url.origin)) {
        if (!expectedResearchAuth || !env.BRAVE_SEARCH_API_KEY) throw new PreviewError(404, 'Endpoint unavailable.');
        if (request.method !== 'POST') throw new PreviewError(405, 'Expected a search POST.');
        const auth = Buffer.from(request.headers.get('authorization') || '');
        if (auth.length !== expectedResearchAuth.length || !timingSafeEqual(auth, expectedResearchAuth)) {
          throw new PreviewError(401, 'Authentication required.');
        }
        const body = await requestJson(request, 2048);
        const query = typeof body?.query === 'string' ? body.query.trim() : '';
        if (query.length < 2 || query.length > 350 || !Number.isInteger(body.limit) || body.limit < 1 || body.limit > 8) {
          throw new PreviewError(400, 'Enter a bounded public search query.');
        }
        const results = await searchBrave(query, env.BRAVE_SEARCH_API_KEY, transport, body.limit).catch(() => null);
        if (!results) throw new PreviewError(503, 'Web search provider unavailable.');
        return send({ results: results.map(({ label, snippet, url, date }) => ({ title: label, body: snippet, url, page_age: date })) });
      }
      if (['payments/webhook', 'payments/webhook/sandbox'].includes(route) &&
          (origins.has(url.origin) || url.origin === env.BACHS_WEBHOOK_ORIGIN)) {
        if (request.method !== 'POST') throw new PreviewError(405, 'Expected a webhook POST.');
        if (!cloud) throw new PreviewError(503, 'Payments are unavailable.');
        return await cloud.webhook(request, route === 'payments/webhook/sandbox');
      }
      // Vercel sends the cron secret when it has been configured.
      if (route === 'live-check' && request.method === 'GET') {
        const expected = env.CRON_SECRET && Buffer.from('Bearer ' + env.CRON_SECRET);
        const supplied = Buffer.from(request.headers.get('authorization') || '');
        if (expected && (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))) {
          throw new PreviewError(401, 'Authentication required.');
        }
        await cloud?.checkStudio?.();
        return send({ ok: true });
      }
      if (route === codeToolPath && url.pathname.startsWith('/api/') && origins.has(url.origin)) {
        if (!cloud?.tool) throw new PreviewError(404, 'Endpoint unavailable.');
        if (request.method !== 'POST') throw new PreviewError(405, 'Expected a tool POST.');
        return await cloud.tool(request);
      }
      const callback = request.method === 'GET' && url.origin === env.MORPHLY_CUSTOM_ORIGIN &&
        ['auth/google/callback', 'auth/recover/callback'].includes(route) &&
        [null, 'navigate'].includes(request.headers.get('sec-fetch-mode'));
      if (!origins.has(url.origin) || (!callback && ['cross-site','same-site'].includes(request.headers.get('sec-fetch-site'))) ||
          (request.method !== 'GET' && request.headers.get('origin') !== url.origin)) {
        throw new PreviewError(403, 'Request origin rejected.');
      }
      if (!url.pathname.startsWith('/api/') || !route) throw new PreviewError(404, 'Endpoint unavailable.');
      if (route === 'health' && request.method === 'GET') {
        if (url.searchParams.get('check') !== 'supabase') return send({ status: 'ok' });
        if (!cloud) return send({ status: 'unconfigured' }, 503);
        const dependencies = await cloud.readiness();
        const ready = dependencies.database === 'ready' && dependencies.auth === 'ready';
        return send({ status: ready ? 'ready' : 'unavailable', ...dependencies }, ready ? 200 : 503);
      }
      const cloudResult = cloud ? await cloud.handle(request, route, url) : null;
      if (cloudResult) return cloudResult;
      if (request.headers.get('x-morphly-workspace') && request.headers.get('x-morphly-workspace') !== 'guest') {
        throw new PreviewError(401, 'Your session changed. Reload Morphly.');
      }
      if (route === 'session' && request.method === 'GET') {
        if (env.MORPHLY_LIVE === '1') return send({ account: null, authAvailable: Boolean(cloud), live: true });
        return send({ account: null, authAvailable: Boolean(cloud), browserWallet: true, provider: 'demo' });
      }
      if (route === 'jobs' && request.method === 'POST') {
        if (env.MORPHLY_LIVE === '1') throw new PreviewError(401, 'Log in to use Morphly.');
        const run = validateRun(await requestJson(request));
        if (run.images) throw new PreviewError(400, 'Images need the live model.');
        if (run.edit) throw new PreviewError(400, 'Editing one part needs the live model.');
        if (modes[run.mode].limited) throw new PreviewError(403, modes[run.mode].label + ' is unavailable for this account.');
        const output = await demoProvider.run(run, request.signal);
        return send({
          browserWallet: true,
          job: {
            id: run.requestId, mode: run.mode, status: 'complete', provider: 'demo',
            reserved: modes[run.mode].reserve, charged: modes[run.mode].charge, output,
          },
        }, 202);
      }
      throw new PreviewError(404, 'Endpoint unavailable.');
    } catch (error) {
      const status = error instanceof PreviewError ? error.status : 500;
      if (status === 500) console.error('Morphly request failed: ' + failureSummary(request, error));
      return send({ error: status === 500 ? 'Morphly couldn’t finish the request.' : error.message }, status);
    }
  };
}
