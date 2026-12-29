import { timingSafeEqual } from 'node:crypto';
import { editPieces, editTypes } from '../public/artifact.js';
import { modes, researchModes } from '../public/modes.js';
import { videoDurations, videoAspects } from '../public/studio-pricing.js';
import { studioTool } from '../public/studio-tools.js';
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

export function validateRun(body) {
  const prompt = typeof body?.prompt === 'string' ? body.prompt.replaceAll('\0', '').trim() : '';
  // A run's mode is either a Creative Studio tool (video/ads/drama/avatar/edit) or a regular
  // workspace mode that has a model.
  if (!body || typeof body.mode !== 'string' ||
      (!studioTool(body.mode) && (!Object.hasOwn(modes, body.mode) || !modes[body.mode].model)) ||
      typeof body.requestId !== 'string' || !uuid.test(body.requestId) ||
      typeof body.threadId !== 'string' || !uuid.test(body.threadId) ||
      !prompt || body.prompt.length > 6000 ||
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
  const studio = studioTool(body.mode);
  const images = body.images;
  if (images !== undefined && !studio) {
    if (!Array.isArray(images) || images.length < 1 || images.length > 3 ||
        images.some(image => typeof image !== 'string' || image.length > 1_400_000 || !imageData.test(image))) {
      throw new PreviewError(400, 'Attach up to three JPEG or PNG images.');
    }
  }
  let video;
  if (studio) {
    // Creative Studio run. Video Edit (studio.wired === false) uses Vidu S3 real-time streaming,
    // which the async reserve/dispatch/settle job model can't drive, so it is rejected here.
    if (!studio.wired) throw new PreviewError(400, studio.name + ' isn’t available yet.');
    if (!Array.isArray(images) || images.length < 1 || images.length > studio.maxImages ||
        images.some(image => typeof image !== 'string' || image.length > 1_400_000 || !imageData.test(image))) {
      throw new PreviewError(400, studio.maxImages === 1
        ? 'Attach one JPEG or PNG image.'
        : 'Attach 1 to ' + studio.maxImages + ' JPEG or PNG images.');
    }
    const source = body.mode === 'video' ? (body.source === 'reference' ? 'reference' : 'image') : undefined;
    if (source === 'image' && images.length !== 1) {
      throw new PreviewError(400, 'Image to video takes exactly one image.');
    }
    if (typeof body.resolution !== 'string' || !studio.resolutions.includes(body.resolution)) {
      throw new PreviewError(400, 'Choose a supported resolution.');
    }
    if (!Number.isInteger(body.duration) || !videoDurations.includes(body.duration)) {
      throw new PreviewError(400, 'Choose a supported duration.');
    }
    if (body.audio !== undefined && typeof body.audio !== 'boolean') {
      throw new PreviewError(400, 'The audio setting must be on or off.');
    }
    if (body.aspect !== undefined && (typeof body.aspect !== 'string' || !videoAspects.includes(body.aspect))) {
      throw new PreviewError(400, 'Choose a supported aspect ratio.');
    }
    if (body.seed !== undefined && (!Number.isInteger(body.seed) || body.seed < 0 || body.seed > 2_147_483_647)) {
      throw new PreviewError(400, 'The seed must be a whole number.');
    }
    video = {
      resolution: body.resolution, duration: body.duration, audio: body.audio !== false,
      ...(source && { source }),
      ...(body.aspect !== undefined && { aspect: body.aspect }),
      ...(body.seed !== undefined && { seed: body.seed }),
    };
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
    requestId: body.requestId, threadId: body.threadId, mode: body.mode, prompt,
    attachment: attachment ? { name: attachment.name, text: attachment.text } : null,
    ...(body.researchProfile !== undefined && { researchProfile: body.researchProfile }),
    ...(body.quality !== undefined ? { quality: body.quality } : {}),
    ...(images && { images }),
    ...(video && video),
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
      return send({ error: status === 500 ? 'Morphly couldn’t finish the request.' : error.message }, status);
    }
  };
}
