// Vidu video-generation provider (https://platform.vidu.com/docs). Vidu is a create-then-poll
// REST service: a create call returns a task_id, and the gateway polls the task until it reaches
// a terminal state. This module is the thin HTTP client; the gateway owns reserve/dispatch/
// reconcile/settle, exactly as it does for the Runpod worker.
const taskId = /^[A-Za-z0-9_-]{6,120}$/;
const rejectedSubmissionStatuses = new Set([400, 401, 402, 403, 404, 405, 413, 415, 422, 429]);
const resolutions = new Set(['540p', '720p', '1080p', '2K', '4K']);
const aspectRatios = new Set(['16:9', '9:16', '1:1', '4:3', '3:4']);
const endpoints = new Set(['img2video', 'reference2video']);
const terminalStates = new Set(['success', 'failed']);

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

// Credits Vidu reports for a task (used to charge 3x), or null when not yet reported.
export function viduCredits(result) {
  const credits = Number(result?.credits);
  return Number.isFinite(credits) && credits >= 0 ? credits : null;
}

export function createVidu({ key, transport = fetch, base = 'https://api.vidu.com/ent/v2' }) {
  if (!key || typeof key !== 'string' || key.length > 400) throw new Error('Invalid Vidu configuration.');
  async function vidu(path, body, timeout = 15000) {
    const response = await transport(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Token ' + key, 'Content-Type': 'application/json' },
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
  return {
    // Stored in runs.endpoint_id so the gateway knows a run is a Vidu task when it polls.
    endpoint: 'vidu',
    // Create a video task. Each image is a base64 data URI or a public URL (Vidu accepts either);
    // the whole request body must stay under 20MB, which the gateway enforces on upload.
    //   endpoint 'img2video'       — animate exactly one start image (Creative Studio "Video").
    //   endpoint 'reference2video' — reference 1-15 subject/scene images, with an aspect ratio
    //                                (Ads, Drama, Avatar, and Video's reference mode).
    async submit({ endpoint = 'img2video', model = viduModels.video, image, images, prompt, duration, resolution, aspect, audio = true, seed = 0 }) {
      const path = endpoints.has(endpoint) ? endpoint : 'img2video';
      const list = (Array.isArray(images) ? images : [image]).filter(v => typeof v === 'string' && v);
      if (!list.length) throw new Error('At least one image is required.');
      if (path === 'img2video' && list.length !== 1) throw new Error('Image to video accepts exactly one image.');
      if (path === 'reference2video' && list.length > 15) throw new Error('Reference to video accepts at most 15 images.');
      const hasPrompt = typeof prompt === 'string' && prompt.trim().length > 0;
      const result = await vidu('/' + path, {
        model,
        images: list,
        ...(hasPrompt ? { prompt: prompt.trim().slice(0, 20000), is_rec: false } : { is_rec: true }),
        duration: viduDuration(duration),
        resolution: viduResolution(resolution),
        ...(path === 'reference2video' ? { aspect_ratio: viduAspect(aspect) } : {}),
        audio: audio !== false,
        seed: Number.isInteger(seed) ? seed : 0,
      }, 30000);
      if (!taskId.test(result.task_id || '')) throw new Error('Vidu did not return a task ID.');
      return result.task_id;
    },
    // Poll a task's creations (status + consumed credits + result URLs when finished).
    status(id) {
      if (!taskId.test(id || '')) throw new Error('Invalid Vidu task ID.');
      return vidu('/tasks/' + id + '/creations', undefined, 15000);
    },
  };
}
