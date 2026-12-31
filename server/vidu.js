// Vidu video-generation provider (https://platform.vidu.com/docs). Vidu is a create-then-poll
// REST service: a create call returns a task_id, and the gateway polls the task until it reaches
// a terminal state. This module is the thin HTTP client; the gateway owns reserve/dispatch/
// reconcile/settle, exactly as it does for the Runpod worker.
import { randomUUID } from 'node:crypto';

const taskId = /^[A-Za-z0-9_-]{6,120}$/;
const rejectedSubmissionStatuses = new Set([400, 401, 402, 403, 404, 405, 413, 415, 422, 429]);
const resolutions = new Set(['540p', '720p', '1080p', '2K', '4K']);
const aspectRatios = new Set(['16:9', '9:16', '1:1', '4:3', '3:4']);
const endpoints = new Set(['img2video', 'reference2video']);
const terminalStates = new Set(['success', 'failed']);
const mvQualities = new Set(['high', 'standard']);
const dramaAdsTemplates = new Set(['short_drama_ads', 'short_drama_ads_fast', 'short_drama_ads_turbo', 'short_drama_ads_turbo_fast']);
const liveId = /^[A-Za-z0-9_-]{1,120}$/;
const narratedAssetTypes = new Set(['character', 'scene', 'tool']);

// Resolution pinned to a solution tool's supported set (most solutions don't offer 2K/4K).
function solutionResolution(value, allowed = ['540p', '720p', '1080p']) {
  return allowed.includes(value) ? value : allowed.includes('720p') ? '720p' : allowed[0];
}

// Vidu model id per Morphly Creative Studio tool. Every Creative Studio video tool runs on the
// same viduq4-preview model; the tools differ in which endpoint and prompt framing they use
// (see server/studio-tools.js), not the model.
export const viduModels = {
  video: 'viduq4-preview',
  ads: 'viduq4-preview',
  drama: 'viduq4-preview',
  avatar: 'viduq4-preview',
};

// Clamp a requested duration to Vidu's accepted 3-16 second range; default 5.
export function viduDuration(value) {
  const seconds = Math.round(Number(value));
  if (!Number.isFinite(seconds)) return 5;
  return Math.min(16, Math.max(3, seconds));
}

export function viduResolution(value) {
  return resolutions.has(value) ? value : '720p';
}

export function viduAspect(value) {
  return aspectRatios.has(value) ? value : '16:9';
}

// True once a polled task can no longer change (so the gateway can settle it).
export function viduSettled(result) {
  return terminalStates.has(result?.state);
}

// The finished video from a successful creations response, or null if it is not ready/usable.
// Vidu creation URLs are only valid for 24 hours, so the caller must persist the bytes.
export function viduVideo(result) {
  if (result?.state !== 'success') return null;
  const creation = Array.isArray(result.creations) ? result.creations[0] : null;
  if (!creation || typeof creation.url !== 'string') return null;
  return {
    url: creation.url,
    cover: typeof creation.cover_url === 'string' ? creation.cover_url : null,
  };
}

// Credits Vidu reports for a task (used to charge 2x), or null when not yet reported.
export function viduCredits(result) {
  const raw = result?.credits;
  if (typeof raw !== 'number' && (typeof raw !== 'string' || !raw.trim())) return null;
  const credits = Number(raw);
  return Number.isFinite(credits) && credits >= 0 ? credits : null;
}

export function createVidu({ key, transport = fetch, base = 'https://api.vidu.com/ent/v2', Socket = WebSocket }) {
  if (!key || typeof key !== 'string' || key.length > 400) throw new Error('Invalid Vidu configuration.');
  // Host origin (…/ent/v2 → …), used for the few endpoints that live under /ent/v1.
  const origin = base.replace(/\/ent\/v\d+\/?$/, '');
  async function call(url, body, timeout = 15000, headers = {}) {
    const response = await transport(url, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Token ' + key, 'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) {
      const error = Object.assign(new Error('Vidu request failed.'), { status: response.status });
      if (body && rejectedSubmissionStatuses.has(response.status)) {
        const reason = await response.json().catch(() => null);
        const detail = [reason?.err_code, reason?.error, reason?.message]
          .filter(value => typeof value === 'string').join(' ').slice(0, 500);
        const billing = response.status === 402 ||
          /(?:insufficient|low|negative|out of|not enough)\s+(?:account\s+)?(?:funds|balance|credits?|quota)|balance.*(?:too low|insufficient|negative)|credits?.*(?:insufficient|exhausted|not enough)/i.test(detail);
        error.rejection = billing ? 'provider-billing' : 'provider-rejected';
      }
      throw error;
    }
    return response.json();
  }
  // POST a create call under /ent/v2 (or, with v1=true, under /ent/v1) and return the new task id.
  async function create(path, body, { timeout = 30000, v1 = false } = {}) {
    const result = await call((v1 ? origin + '/ent/v1' : base) + path, body, timeout);
    const id = result?.task_id ?? result?.id;
    if (!taskId.test(id || '')) throw new Error('Vidu did not return a task ID.');
    return id;
  }
  const vidu = (path, body, timeout = 15000) => call(base + path, body, timeout);
  const images = value => (Array.isArray(value) ? value : [value]).filter(v => typeof v === 'string' && v);
  return {
    // Stored in runs.endpoint_id so the gateway knows a run is a Vidu task when it polls.
    endpoint: 'vidu',
    // Create a video task. Each image is a base64 data URI or a public URL (Vidu accepts either);
    // the whole request body must stay under 20MB, which the gateway enforces on upload.
    //   endpoint 'img2video'       — animate exactly one start image (Creative Studio "Video").
    //   endpoint 'reference2video' — reference 1-15 subject/scene images, with an aspect ratio
    //                                (Ads, Drama, Avatar, and Video's reference mode).
    async submit({ endpoint = 'img2video', model = viduModels.video, image, images: imageList, prompt, duration, resolution, aspect, audio = true, seed = 0 }) {
      const path = endpoints.has(endpoint) ? endpoint : 'img2video';
      const list = images(Array.isArray(imageList) ? imageList : image);
      if (!list.length) throw new Error('At least one image is required.');
      if (path === 'img2video' && list.length !== 1) throw new Error('Image to video accepts exactly one image.');
      if (path === 'reference2video' && list.length > 15) throw new Error('Reference to video accepts at most 15 images.');
      const hasPrompt = typeof prompt === 'string' && prompt.trim().length > 0;
      return create('/' + path, {
        model,
        images: list,
        ...(hasPrompt ? { prompt: prompt.trim().slice(0, 20000), is_rec: false } : { is_rec: true }),
        duration: viduDuration(duration),
        resolution: viduResolution(resolution),
        ...(path === 'reference2video' ? { aspect_ratio: viduAspect(aspect) } : {}),
        audio: audio !== false,
        seed: Number.isInteger(seed) ? seed : 0,
      });
    },
    // One-click AI-MV (V1): POST /ent/v2/one-click/mv — images + an audio track → a music video.
    // audio is a base64 data URI or a public URL; the gateway caps the request body size.
    async submitMv({ images: imageList, audio, prompt, style, quality, aspect, resolution, lipSync, addSubtitle, language }) {
      const list = images(imageList);
      if (list.length < 1 || list.length > 7) throw new Error('One to seven images are required.');
      if (typeof audio !== 'string' || !audio) throw new Error('An audio track is required.');
      return create('/one-click/mv', {
        images: list, audio_url: audio,
        ...(typeof prompt === 'string' && prompt.trim() ? { prompt: prompt.trim().slice(0, 3000) } : {}),
        ...(typeof style === 'string' && style.trim() ? { style: style.trim().slice(0, 100) } : {}),
        quality: mvQualities.has(quality) ? quality : 'standard',
        aspect_ratio: viduAspect(aspect),
        resolution: solutionResolution(resolution),
        lip_sync: lipSync === true,
        add_subtitle: addSubtitle === true,
        ...(typeof language === 'string' && language ? { language: language.slice(0, 8) } : {}),
      }, { timeout: 45000 });
    },
    // Short Drama Ads: POST /ent/v2/template — a story-driven ad from product images + a brief.
    async submitDramaAds({ template, duration, prompt, images: imageList, aspect, resolution, bgm, seed }) {
      const list = images(imageList);
      return create('/template', {
        template: dramaAdsTemplates.has(template) ? template : 'short_drama_ads',
        duration: Math.min(30, Math.max(4, Math.round(Number(duration)) || 15)),
        prompt: (typeof prompt === 'string' ? prompt.trim() : '').slice(0, 2000) || 'A short ad.',
        ...(list.length ? { images: list } : {}),
        aspect_ratio: viduAspect(aspect),
        resolution: solutionResolution(resolution, ['720p', '1080p']),
        bgm: bgm === true,
        seed: Number.isInteger(seed) ? seed : 0,
      }, { timeout: 45000 });
    },
    // One-click Narrated Drama: POST /ent/v1/explain-comic/tasks — a multi-shot drama from a
    // title, a script and optional character/scene assets. Output can run to several minutes.
    async submitNarrated({ scriptName, scriptContent, assets, resolution, aspect, style, language, ttsSpeed, lipsync, addSubtitle, bgm }) {
      if (typeof scriptName !== 'string' || !scriptName.trim()) throw new Error('A title is required.');
      if (typeof scriptContent !== 'string' || !scriptContent.trim()) throw new Error('A script is required.');
      const list = (Array.isArray(assets) ? assets : []).slice(0, 14).map((asset, index) => ({
        id: String(asset?.id ?? index + 1).slice(0, 8),
        type: narratedAssetTypes.has(asset?.type) ? asset.type : 'character',
        name: String(asset?.name || 'Asset ' + (index + 1)).slice(0, 30),
        ...(typeof asset?.image === 'string' && asset.image ? { image_uri: asset.image } : {}),
      }));
      return create('/explain-comic/tasks', {
        script_name: scriptName.trim().slice(0, 20),
        script_content: scriptContent.trim().slice(0, 60000),
        ...(list.length ? { assets: list } : {}),
        resolution: solutionResolution(resolution, ['720p', '1080p']),
        aspect_ratio: viduAspect(aspect),
        ...(typeof style === 'string' && style.trim() ? { style: style.trim().slice(0, 30) } : {}),
        language: language === 'en' ? 'en' : 'zh',
        ...(Number.isFinite(Number(ttsSpeed)) ? { tts_speed: Math.min(1.5, Math.max(1, Number(ttsSpeed))) } : {}),
        enable_lipsync: lipsync !== false,
        add_subtitle: addSubtitle === true,
        ...(typeof bgm === 'string' && bgm ? { comic_bgm: bgm } : {}),
      }, { timeout: 45000, v1: true });
    },
    // One-click Trending Replicate: POST /ent/v2/trending-replicate — re-create a source video with
    // your product/character images. video is a public URL (uploaded out-of-band; too big for base64).
    async submitTrending({ video, images: imageList, prompt, aspect, resolution }) {
      if (typeof video !== 'string' || !video) throw new Error('A source video is required.');
      const list = images(imageList);
      if (list.length < 1 || list.length > 7) throw new Error('One to seven images are required.');
      return create('/trending-replicate', {
        video_url: video, images: list,
        ...(typeof prompt === 'string' && prompt.trim() ? { prompt: prompt.trim().slice(0, 2000) } : {}),
        aspect_ratio: viduAspect(aspect),
        resolution: solutionResolution(resolution),
        remove_audio: true,
      }, { timeout: 45000 });
    },
    // S3 Editing, offline: POST /ent/s_editing/offline — edit an uploaded video. The output keeps the
    // source's length and shape. requestId makes a retried request return the same task.
    async submitEdit({ video, images: imageList, prompt, resolution, requestId }) {
      if (typeof video !== 'string' || !video) throw new Error('A source video is required.');
      const list = images(imageList);
      if (list.length > 2) throw new Error('Video editing accepts at most two images.');
      const result = await call(origin + '/ent/s_editing/offline', {
        model: 'vidu-s3', video, resolution: solutionResolution(resolution, ['720p', '1080p', '2K']), watermark: false,
        actions: [{ time_s: 0, prompt: prompt.trim().slice(0, 8192), ...(list.length ? { images: list } : {}) }],
      }, 30000, requestId ? { 'X-Request-ID': requestId } : {});
      if (!taskId.test(result?.task_id || '')) throw new Error('Vidu did not return a task ID.');
      return result.task_id;
    },
    // S3 Editing, real time: create a session the browser joins with a one-session secret. Nothing is
    // billed until the edited picture starts.
    async createLive({ prompt, images: imageList, resolution }) {
      const result = await call(origin + '/live/v1/streams', {
        model: 'vidu-s3', prompt: prompt.trim(), images: images(imageList),
        resolution: solutionResolution(resolution, ['720p', '1080p']),
      }, 30000);
      const id = String(result?.live?.id ?? '');
      if (!liveId.test(id) || result.live.model !== 'vidu-s3' || !result.client_secret || !result.rtc?.token || !result.render_uid) {
        throw new Error('Vidu did not return a live session.');
      }
      return { id, secret: result.client_secret, renderUid: result.render_uid,
        rtc: { token: result.rtc.token, userId: result.rtc.user_id }, maxSeconds: Number(result.live.live_duration) || null };
    },
    // A live session's state and bill.
    async live(id) {
      if (!liveId.test(id || '')) throw new Error('Invalid Vidu session ID.');
      const result = await call(origin + '/live/v1/lives/' + id);
      return result?.live ?? result;
    },
    // End a live session from the server by taking over its control connection. Never rejects: check
    // live() for the outcome.
    endLive(id) {
      return new Promise(resolve => {
        const connection = randomUUID();
        const send = (type, seq, payload) => socket.send(JSON.stringify({ type, live_id: id, conn_id: connection, seq_id: seq, payload }));
        const finish = () => { clearTimeout(timer); try { socket.close(); } catch {} resolve(); };
        const timer = setTimeout(finish, 8000);
        const socket = new Socket(origin.replace(/^http/, 'ws') + '/live/s_editing/realtime/' + id + '/stream?conn_id=' + connection,
          { headers: { Authorization: 'Token ' + key } });
        socket.addEventListener('open', () => send(1, 1, { conn_init: { version: 1 } }));
        socket.addEventListener('message', event => {
          let message;
          try { message = JSON.parse(event.data); } catch { return; }
          if (message.type !== 2) return;
          send(5, 2, { hangup: { hangup_reason: 'user_hangup' } });
          setTimeout(finish, 500);
        });
        socket.addEventListener('close', finish);
        socket.addEventListener('error', finish);
      });
    },
    // Poll a task's creations (status + consumed credits + result URLs when finished).
    status(id) {
      if (!taskId.test(id || '')) throw new Error('Invalid Vidu task ID.');
      return vidu('/tasks/' + id + '/creations', undefined, 15000);
    },
  };
}
