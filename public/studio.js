// Creative Studio — the dedicated video-generation page. The layout and styling come from the
// design preview; this script wires it to the real Morphly backend: it reads the session and
// wallet, shows a real credit estimate, and runs each generation through the same reserve →
// dispatch → poll /api/jobs flow the workspace uses. Finished videos are stored in Supabase
// Storage by the gateway and shown here; "My creations" lists every run the gateway has recorded.
import { studioTools, studioToolOrder, isStudioVideoTool, trendingPromptLimit } from './studio-tools.js';
import { videoCredits, studioVideoModel, videoDurations, videoAspects, studioDurationLimits, studioReserveCredits, scriptSeconds, scriptProblem, trackProblem, liveCredits, liveResolutions, maxLiveSeconds, minLiveSeconds } from './studio-pricing.js';
import { videoSeconds, videoProblem, maxVideoBytes } from './studio-video.js';
import { prepareLive, joinLive, liveFullscreen } from './studio-live.js';
import { audioSeconds } from './studio-audio.js';
import { retryStudioRequest, isStudioRetryable, studioImageLimit } from './studio-requests.js';

// Short Drama Ads accepts these exact durations (seconds); the gateway validates the same set.
const dramaAdsDurations = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 25, 30];

const $ = id => document.getElementById(id);

const icons = {
  video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  ads: '<path d="M5 8h4l8-4v16l-8-4H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zM8 16l2 5M20 9l2-1m-2 7 2 1"/>',
  drama: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M3 12h18M4 8l3-5 15 4M9 4l3 4m4-2 3 3"/>',
  avatar: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2c0-4 4-6 8-6s8 2 8 6v2M9 18h6"/>',
  mv: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  trending: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  edit: '<path d="m4 20 12-12 4 4L8 24M14 6l4-4m-2 2 4 4M4 4v5m-2-2h5M7 13v4m-2-2h4M20 17v4m-2-2h4"/>',
  message: '<path d="M4 4h16v13H9l-5 4z"/>', sparkles: '<path d="m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3zM20 2v4m-2-2h4"/>',
  folder: '<path d="M3 6h7l2 3h9v11H3z"/>', code: '<path d="m8 5-6 7 6 7m8-14 6 7-6 7M14 3l-4 18"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  templates: '<rect x="3" y="3" width="18" height="6" rx="1"/><rect x="3" y="12" width="8" height="9" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/>',
};
const icon = k => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (icons[k] || '') + '</svg>';

// Per-tool UI defaults + the Generate button label. Capability (endpoint, resolutions, maxImages,
// wired) comes from the shared studio-tools catalog so the UI and the gateway never drift.
const toolMeta = {
  video: { verb: 'Generate video', defaults: { source: 'Image to video', prompt: '', duration: '5 seconds', resolution: '1080p', ratio: '16:9', audio: true } },
  ads: { verb: 'Generate ad', defaults: { product: '', prompt: '', duration: '8 seconds', resolution: '720p', ratio: '9:16', audio: true } },
  drama: { verb: 'Generate scene', defaults: { prompt: '', duration: '12 seconds', resolution: '720p', ratio: '16:9', audio: true } },
  avatar: { verb: 'Generate avatar', defaults: { speech: 'Write a script', prompt: '', direction: '', voice: 'Natural', duration: '8 seconds', resolution: '720p', ratio: '9:16', audio: true, consent: false } },
  edit: { verb: 'Edit video', defaults: { source: 'Upload video', prompt: '', effect: 'Background', resolution: '720p', consent: false } },
  dramaads: { verb: 'Generate drama ad', defaults: { prompt: '', duration: '15 seconds', resolution: '1080p', ratio: '16:9', bgm: true } },
  mv: { verb: 'Generate music video', defaults: { prompt: '', resolution: '1080p', ratio: '9:16', quality: 'Standard', lipSync: false, subtitle: false, language: '' } },
  shortplay: { verb: 'Generate drama', defaults: { title: '', script: '', resolution: '1080p', ratio: '9:16', style: '', language: 'English', speed: 'Normal', lipsync: true, subtitle: false } },
  trending: { verb: 'Generate', defaults: { prompt: '', resolution: '1080p', ratio: '16:9', consent: false } },
  ecom: { verb: 'Generate', defaults: { prompt: '', resolution: '1080p', ratio: '9:16' } },
};
const modes = studioToolOrder.map(id => ({ ...studioTools[id], ...toolMeta[id] }));
const toolById = id => modes.find(m => m.id === id);

let account = null, wallet = null, serverTools = null, live = false, loaded = false;
let selected = 'video', formState = {}, fileState = {}, creations = [], creationsFailed = false, following = null, creditPrice, videoCostKobo, currentPage = 'studio', busy = false, lastOutput = null, toastTimer;
let liveSession = null; // The live camera edit in progress, if any.

function mode() { return toolById(selected); }
function state() { return formState[selected] ?? (formState[selected] = { ...mode().defaults }); }
function files() { return fileState[selected] ?? (fileState[selected] = {}); }
function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function durationInt(v) { const n = parseInt(v, 10); return videoDurations.includes(n) ? n : 5; }
// A tool is usable only when the backend reports it wired (the server view wins over the static catalog).
function toolWired(id) { const t = serverTools?.find(x => x.id === id); return t ? t.wired : toolById(id)?.wired; }
function resolutionsFor(id) { return serverTools?.find(x => x.id === id)?.resolutions || toolById(id).resolutions; }

// ---- session + wallet -------------------------------------------------------
async function api(path, body) {
  // The poll that finds a finished video also copies it into storage, so job calls can be slow.
  const options = { signal: AbortSignal.timeout(/^(jobs|live)/.test(path) ? 58000 : /^studio\/upload/.test(path) ? 30000 : 12000), headers: {} };
  // The session is identified by the auth cookie. Only job and creation calls carry the workspace header, and
  // only once we know the account id — the server rejects a header that doesn't match the session.
  if (/^(jobs|live|studio\/)/.test(path) && account?.id) options.headers['X-Morphly-Workspace'] = account.id;
  if (body) { options.method = 'POST'; options.headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(body); }
  const response = await fetch('/api/' + path, options);
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const message = result?.error || (response.status === 413 ? 'These files are too large together. Try smaller images or fewer files.' : 'Request failed.');
    throw Object.assign(new Error(message), { status: response.status });
  }
  if (!result) throw Object.assign(new Error('Studio did not receive a valid response.'), { status: 502 });
  if (result.live !== undefined) live = result.live;
  if (result.model?.video) {
    serverTools = result.model.video.tools || serverTools;
    creditPrice = result.model.video.creditPrice || creditPrice;
    videoCostKobo = result.model.video.costKobo || videoCostKobo;
  }
  if (result.wallet) { wallet = result.wallet; renderWallet(); }
  return result;
}

async function loadSession() {
  try {
    const result = await api('session?wallet=1');
    account = result.account || null;
    const studio = result.model?.video;
    if (account) {
      $('accountName').textContent = account.name || 'My workspace';
      $('accountEmail').textContent = account.email || 'Morphly AI';
      const initial = (account.name || account.email || 'M').trim().charAt(0).toUpperCase();
      $('accountAvatar').textContent = initial || 'M';
    }
    loaded = true;
    if (!account) { $('estimateNote').textContent = 'Sign in on Morphly to generate.'; }
    else if (!studio) { $('estimateNote').textContent = 'Creative Studio is not enabled on this account.'; }
    loadCreations();
    renderNav(); renderForm();
  } catch (error) {
    $('estimateNote').textContent = 'Could not load your session. Reload the page.';
  }
}

function renderWallet() {
  if (!wallet) return;
  $('walletCredits').textContent = Number(wallet.available).toLocaleString() + ' credits';
  $('walletNote').textContent = wallet.reserved ? Number(wallet.reserved).toLocaleString() + ' reserved' : 'Available to spend';
  $('walletStatus').textContent = live ? 'Live' : '';
}

// ---- credit estimate --------------------------------------------------------
const narrationSpeed = st => st.speed === 'Slow' ? 1 : st.speed === 'Fast' ? 1.5 : 1.2;
function finite(cost) { return Number.isFinite(cost) ? cost : null; }
function estimate() {
  const st = state();
  if (isStudioVideoTool(selected)) return finite(videoCredits(studioVideoModel, st.resolution, durationInt(st.duration), creditPrice, videoCostKobo));
  // Solution tools price per second on their own rates; their length comes from the chosen duration,
  // the uploaded audio, or the script. Returns null until that length is known, so the UI can prompt.
  if (selected === 'dramaads') return finite(studioReserveCredits('dramaads', st.resolution, parseInt(st.duration, 10), { creditPrice, costKobo: videoCostKobo }));
  if (selected === 'mv') {
    const s = files().track?.[0]?.seconds;
    return s ? finite(studioReserveCredits('mv', st.resolution, s, { creditPrice, costKobo: videoCostKobo, high: st.quality === 'High', lipSync: st.lipSync })) : null;
  }
  if (selected === 'shortplay') return st.script?.trim()
    ? finite(studioReserveCredits('shortplay', st.resolution, scriptSeconds(st.script, narrationSpeed(st)), { creditPrice, costKobo: videoCostKobo })) : null;
  if (selected === 'trending') { const s = files().video?.[0]?.seconds; return s ? finite(studioReserveCredits('trending', st.resolution, s, { creditPrice, costKobo: videoCostKobo })) : null; }
  if (isLiveEdit()) return finite(liveCredits(maxLiveSeconds, creditPrice, videoCostKobo));
  if (selected === 'edit') { const s = files().video?.[0]?.seconds; return s ? finite(studioReserveCredits('edit', st.resolution, s, { creditPrice, costKobo: videoCostKobo })) : null; }
  return null;
}
const isLiveEdit = () => selected === 'edit' && state().source === 'Live camera';
// The credits needed to start. A live edit then runs for as long as the wallet can pay.
const needed = cost => isLiveEdit() ? liveCredits(minLiveSeconds, creditPrice, videoCostKobo) : cost;
function renderEstimate() {
  const wired = toolWired(selected);
  const cost = estimate();
  if (!wired) {
    $('estimateValue').textContent = 'Not available yet';
    $('estimateNote').textContent = 'Coming soon.';
    return;
  }
  if (!account) { $('estimateValue').textContent = 'Sign in to generate'; $('estimateNote').textContent = 'Open Morphly to sign in.'; return; }
  if (cost == null) {
    $('estimateValue').textContent = 'Credit estimate';
    $('estimateNote').textContent = selected === 'mv' ? 'Attach an audio track to see the price.'
      : selected === 'shortplay' ? 'Write a script to see the price.'
      : selected === 'trending' || selected === 'edit' ? 'Add a video to see the price.'
      : 'Choose a resolution and duration.';
    return;
  }
  $('estimateValue').textContent = isLiveEdit() ? 'About ' + (cost / maxLiveSeconds * 60).toFixed(0) + ' credits a minute' : 'Estimated ' + cost.toLocaleString() + ' credits';
  const short = wallet && wallet.available < needed(cost);
  $('estimateNote').textContent = short ? 'Not enough credits — add more on Morphly.'
    : isLiveEdit() ? 'Runs until you end it or your credits run out.' : 'Charged only for what the video uses.';
}

// ---- image encoding ---------------------------------------------------------
// Convert the selected references to JPEG within the shared request budget.
async function encodeImage(file, maxDim, { maxLength, checkAspect = false }) {
  const invalid = message => Object.assign(new Error(message), { status: 400 });
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { naturalWidth: width, naturalHeight: height } = img;
    if (checkAspect && Math.max(width, height) >= 4 * Math.min(width, height)) {
      throw invalid('Use reference images with an aspect ratio between 1:4 and 4:1.');
    }
    const scale = Math.min(1, maxDim / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45, 0.35]) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.startsWith('data:image/jpeg;base64,') && data.length <= maxLength) return data;
    }
    throw invalid('These images are too large together. Try smaller images or fewer files.');
  } catch (error) {
    if (error.status === 400) throw error;
    throw invalid('A reference image couldn’t be read. Re-export it as JPEG or PNG and try again.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function encodeAll(list, maxDimOverride, { reservedBytes = 0, checkAspect = false } = {}) {
  const maxDim = maxDimOverride || (list.length > 1 ? 1024 : 1280);
  const maxLength = studioImageLimit(list.length, reservedBytes);
  if (maxLength <= 0) throw Object.assign(new Error('The attached files are too large together.'), { status: 413 });
  // Decode one reference at a time so large phone photos don't compete for memory.
  const images = [];
  for (const item of list) images.push(await encodeImage(item.file, maxDim, { maxLength, checkAspect }));
  return images;
}

// ---- audio encoding (Music Video) -------------------------------------------
// Read an audio file to a base64 data URI (what the gateway forwards to Vidu). The whole request must stay under Vercel's 4.5 MB body limit, so the clip is capped here.
function readDataUri(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('That file could not be read.'));
    reader.readAsDataURL(file);
  });
}

// ---- generation -------------------------------------------------------------
// Compose the single prompt string the gateway forwards to Vidu, framed per tool.
function composePrompt() {
  const st = state();
  if (selected === 'ads') return (st.product ? st.product + ' — ' : '') + st.prompt;
  if (selected === 'avatar') {
    const say = st.prompt ? 'The character says: "' + st.prompt.trim() + '".' : '';
    const dir = st.direction ? ' ' + st.direction.trim() : '';
    const voice = st.voice && st.voice !== 'Natural' ? ' Voice: ' + st.voice + '.' : '';
    return (say + voice + dir).trim();
  }
  if (selected === 'edit') {
    const [alone, withImage] = editInstructions[st.effect];
    return ((files().reference?.length ? withImage : alone) + ' ' + st.prompt.trim()).trim();
  }
  return st.prompt;
}
// What each editing type asks for, without and with a reference image. <Image1> is Vidu's name for it.
const editInstructions = {
  Background: ['Replace the background and keep the people and their movement unchanged.', 'Replace the background with the one in <Image1> and keep the people and their movement unchanged.'],
  Outfit: ['Change the person’s outfit and keep everything else unchanged.', 'Change the person’s outfit to the one in <Image1> and keep everything else unchanged.'],
  Style: ['Change the visual style of the whole video.', 'Change the whole video to the visual style of <Image1>.'],
  Character: ['Replace the main character and keep their movement unchanged.', 'Replace the main character with the one in <Image1> and keep their movement unchanged.'],
  Object: ['Edit only the object described here.', 'Replace the object described here with the one in <Image1>.'],
};

function validate() {
  if (!toolWired(selected)) return 'This tool is coming soon.';
  if (!account) return 'Sign in on Morphly to generate.';
  const st = state(), f = files();
  const imgs = f.reference || [];
  if (isStudioVideoTool(selected)) {
    if (!imgs.length) return selected === 'avatar' ? 'Add a character image first.'
      : selected === 'ads' ? 'Add a product image first.' : 'Add a starting or reference image.';
    if (selected === 'avatar') {
      if (st.speech === 'Upload audio') return 'Uploaded-voice avatars need Vidu’s real-time engine — use “Write a script” for now.';
      if (!st.prompt.trim()) return 'Write what the character should say.';
      if (!st.consent) return 'Confirm you have permission to use this likeness and voice.';
    } else if (!st.prompt.trim()) {
      return 'Enter your creative brief first.';
    }
  } else if (selected === 'dramaads') {
    if (!imgs.length) return 'Add at least one product or scene image.';
    if (!st.prompt.trim()) return 'Enter your ad brief first.';
  } else if (selected === 'mv') {
    if (!imgs.length) return 'Add at least one image.';
    if (!f.track?.[0]) return 'Attach an audio track (MP3, WAV, AAC or M4A).';
    const problem = trackProblem(f.track[0].seconds, st.resolution, st.lipSync);
    if (problem) return problem;
  } else if (selected === 'shortplay') {
    if (!st.title?.trim()) return 'Give your drama a title.';
    if (st.title.trim().length > 20) return 'The title must be 20 characters or fewer.';
    if (!st.script?.trim()) return 'Write the drama script first.';
    if (scriptProblem(st.script)) return scriptProblem(st.script);
  } else if (selected === 'trending') {
    if (!f.video?.[0]) return 'Add a source video.';
    if (!imgs.length) return 'Add at least one reference image.';
    if (st.prompt.length > trendingPromptLimit) return 'Use a prompt of up to ' + trendingPromptLimit + ' characters.';
    if (!st.consent) return 'Confirm you have permission to use the footage and images.';
  } else if (selected === 'edit') {
    if (!isLiveEdit() && !f.video?.[0]) return 'Add a video to edit.';
    if (!st.prompt.trim() && !imgs.length) return 'Describe the edit or add a reference image.';
    if (!st.prompt.trim() && st.effect === 'Object') return 'Describe which object to change.';
    if (!st.consent) return 'Confirm you have permission to edit this footage.';
  }
  const cost = estimate();
  if (cost == null) return selected === 'mv' ? 'Attach an audio track to price this.'
    : selected === 'shortplay' ? 'Write a script to price this.' : 'Choose a supported resolution and duration.';
  if (wallet && wallet.available < needed(cost)) return 'You need ' + (isLiveEdit() ? 'at least ' : '') + needed(cost).toLocaleString() + ' available credits for this.';
  return '';
}

// Build the per-tool /api/jobs request body. Field names match the gateway's validateStudio contract.
async function buildRequest() {
  const st = state();
  const base = { requestId: crypto.randomUUID(), threadId: crypto.randomUUID(), mode: selected, resolution: st.resolution, maxCredits: estimate() };
  const aspect = st.ratio && st.ratio !== 'Original' ? st.ratio : undefined;
  if (isStudioVideoTool(selected)) {
    return { ...base, prompt: composePrompt().slice(0, 6000) || 'Generate a video.', images: await encodeAll(files().reference),
      duration: durationInt(st.duration), audio: selected === 'avatar' ? true : st.audio !== false, aspect,
      ...(selected === 'video' ? { source: st.source === 'Reference to video' ? 'reference' : 'image' } : {}) };
  }
  if (selected === 'dramaads') {
    return { ...base, prompt: st.prompt.slice(0, 2000), images: await encodeAll(files().reference),
      duration: parseInt(st.duration, 10), bgm: st.bgm === true, aspect };
  }
  if (selected === 'mv') {
    const track = files().track[0];
    return { ...base, prompt: st.prompt.slice(0, 3000), images: await encodeAll(files().reference, 768, { reservedBytes: track.dataUri.length }), track: track.dataUri, aspect,
      mvQuality: st.quality === 'High' ? 'high' : 'standard', lipSync: st.lipSync === true, addSubtitle: st.subtitle === true };
  }
  if (selected === 'shortplay') {
    const refs = files().reference || [];
    const assets = refs.length ? (await encodeAll(refs, 896, { reservedBytes: 120_000 })).map((image, i) => ({
      id: 'c' + (i + 1), type: 'character', name: 'Character ' + (i + 1), image,
    })) : undefined;
    return { ...base, scriptName: st.title.trim().slice(0, 20), scriptContent: st.script, aspect,
      ...(assets ? { assets } : {}), ...(st.style?.trim() ? { style: st.style.trim().slice(0, 30) } : {}),
      language: st.language === 'Chinese' ? 'zh' : 'en',
      ttsSpeed: narrationSpeed(st),
      lipsync: st.lipsync !== false, addSubtitle: st.subtitle === true };
  }
  if (selected === 'trending') {
    const { video: [source], reference } = files();
    const images = await encodeAll(reference, undefined, { checkAspect: true });
    return { ...base, prompt: st.prompt, images, aspect, consent: st.consent, upload: await uploadVideo(source.file) };
  }
  if (selected === 'edit') {
    const edit = { ...base, ...await editRequest() };
    return isLiveEdit() ? { ...edit, source: 'live' }
      : { ...edit, source: 'upload', upload: await uploadVideo(files().video[0].file) };
  }
  return base;
}

async function editRequest() {
  const images = files().reference || [];
  return { prompt: composePrompt().slice(0, 6000), ...(images.length && { images: await encodeAll(images) }) };
}

// Send a source video straight to storage, because it is too large for an API request.
async function uploadVideo(file) {
  const { upload, url } = await api('studio/upload', { type: videoType(file) });
  await new Promise((resolve, reject) => {
    const failed = (text, status = 400) => reject(Object.assign(new Error(text), { status }));
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.setRequestHeader('Content-Type', videoType(file));
    request.upload.onprogress = event => {
      if (event.lengthComputable) $('outputHint').textContent = 'Uploading your video… ' + Math.floor(event.loaded / event.total * 100) + '%';
    };
    request.onload = () => request.status < 300 ? resolve()
      : failed(request.status === 413 || /exceeded the maximum/i.test(request.responseText)
        ? 'That video is too large to upload. Use a shorter or smaller one.' : 'The video didn’t upload. Try again.');
    request.onerror = () => failed('The upload was interrupted. Try again.');
    request.send(file);
  });
  $('outputHint').textContent = 'Preparing your video…';
  return upload;
}
// Some browsers leave the type of a MOV file empty.
function videoType(file) {
  return file.type || (/\.mov$/i.test(file.name) ? 'video/quicktime' : /\.(mp4|m4v)$/i.test(file.name) ? 'video/mp4' : '');
}

// A short label for "My creations" and the result meta, per tool.
function displayPrompt(st) {
  if (selected === 'shortplay') return st.title || 'Narrated drama';
  return st.prompt || composePrompt() || mode().name;
}

async function generate() {
  if (busy) return;
  const err = validate();
  if (err) { toast(err); return; }
  closeReview();
  if (isLiveEdit()) return goLive();
  busy = true; lastOutput = null;
  let request, jobId = null, statusNotice;
  renderForm();
  const generating = 'Generating… this can take a minute or two.';
  $('outputHint').textContent = generating;
  $('previewStage').innerHTML = '<div class="empty-preview"><div class="film-icon generating"><b>◴</b></div><strong>Generating…</strong><p>Hold tight — your video is being created.</p></div>';
  try {
    const st = state();
    request = await buildRequest();
    const submitted = await retryStudioRequest(() => studioJob('jobs', request), {
      // Reuse the same request ID. Uploaded sources can already have been cleaned up by the first request.
      delays: request.upload ? [] : [1500, 4000],
      onRetry: () => { $('outputHint').textContent = 'Reconnecting to confirm your request…'; },
    });
    jobId = following = submitted.id;
    $('outputHint').textContent = generating;
    loadCreations();
    const job = await settledJob(submitted, retrying => {
      $('outputHint').textContent = retrying ? 'Reconnecting to check your video…' : generating;
    });
    if (job.status === 'complete' && job.output?.video) {
      lastOutput = { ...job.output, mode: selected, model: mode().model, prompt: displayPrompt(st),
        resolution: st.resolution, duration: job.output.duration ?? st.duration, ratio: st.ratio, date: new Date().toISOString(), id: jobId };
      renderResult(lastOutput);
      toast('Video ready.');
    } else {
      const text = job.output?.error || (job.status === 'cancelled'
        ? 'Generation was cancelled. No credits were charged.'
        : 'The video could not be generated. No credits were charged.');
      toast(text);
      renderPreview();
    }
  } catch (error) {
    if (request && isStudioRetryable(error)) {
      statusNotice = jobId ? 'Your video was submitted. Check My creations to see its status.'
        : 'Studio couldn’t confirm your request. Check My creations before generating again.';
      toast(statusNotice);
    } else {
      toast(error.status && error.status < 500 ? error.message : 'Studio couldn’t prepare your files. Try again.');
    }
    renderPreview();
  } finally {
    busy = false;
    if (following === jobId) following = null;
    renderForm();
    if (statusNotice) $('outputHint').textContent = statusNotice;
    loadCreations();
  }
}

// Run a live camera edit within the checked balance and charge after the provider reports usage.
async function goLive() {
  busy = true; lastOutput = null;
  renderForm();
  $('outputHint').textContent = 'Starting your camera…';
  $('downloadVideo').hidden = true;
  $('previewStage').innerHTML = '<div class="live-stage" id="liveStage"><video id="liveOutput" autoplay playsinline muted></video>' +
    '<div class="live-wait" id="liveWait"><strong>Connecting…</strong><p>This can take up to a minute. You aren’t charged until the edited picture starts.</p></div>' +
    '<video id="livePreview" class="live-self" autoplay playsinline muted aria-label="Your camera"></video>' +
    '<div class="live-bar"><span id="liveTime" role="timer">Connecting</span><div class="live-actions">' +
    '<button type="button" id="liveFullscreen" aria-controls="liveStage" hidden>Fullscreen</button>' +
    '<button type="button" id="liveEnd">End session</button></div></div></div>';
  const resetFullscreen = liveFullscreen($('liveStage'), $('liveFullscreen'));
  $('previewStage').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  let clock, limit, jobId = null;
  try {
    const Engine = await prepareLive();
    const result = await api('live', await buildRequest());
    jobId = following = result.job.id;
    limit = result.live.seconds;
    const outcome = await new Promise(resolve => {
      let startedAt = 0;
      const session = joinLive({ Engine, session: result.live, output: $('liveOutput'), preview: $('livePreview'), onEnd: resolve,
        onPlaybackVerified(dimensions) {
          void api('studio/live-playback', { id: jobId, ...dimensions }).catch(() => {});
        },
        onPicture() {
          startedAt = Date.now();
          $('liveWait').hidden = true;
          $('liveFullscreen').hidden = false;
          $('outputHint').textContent = 'You’re live. Change the edit at any time.';
          const tick = () => {
            const seconds = Math.floor((Date.now() - startedAt) / 1000);
            const left = limit - seconds;
            $('liveTime').textContent = clockTime(seconds) + (left <= 60 ? ' · ends in ' + clockTime(Math.max(0, left)) : '');
            if (seconds >= limit) session.end('limit');
          };
          tick(); clock = setInterval(tick, 500);
          renderForm();
        } });
      liveSession = { ...session, isPlaying: () => startedAt > 0 };
      $('liveEnd').onclick = () => session.end('user');
      renderForm();
    });
    clearInterval(clock);
    resetFullscreen();
    $('liveTime').textContent = 'Ending…'; $('liveEnd').hidden = true; $('liveFullscreen').hidden = true;
    const recording = await liveSession.recording;
    liveSession = null;
    // If the page couldn't tell Vidu to stop, the server does. It also logs why no picture came.
    if (!outcome.played) console.warn('Live edit: ' + outcome.report);
    if (!outcome.told || !outcome.played) await api('jobs/' + jobId + '/cancel', { report: outcome.report }).catch(() => {});
    renderForm();
    $('outputHint').textContent = 'Session ended. Working out the credits used…';
    const job = await settledJob(result.job);
    if (recording) {
      lastOutput = { video: URL.createObjectURL(recording), file: 'morphly-live-edit.' + (recording.type.includes('mp4') ? 'mp4' : 'webm') };
      renderResult(lastOutput);
    } else renderPreview();
    toast(job.status === 'complete'
      ? (outcome.reason === 'audit' ? 'The edit didn’t pass the content check, so the session ended. ' : outcome.reason === 'limit' ? limit < maxLiveSeconds ? 'Your credits ran out, so the session ended. ' : 'One session can last an hour. Start another to continue. ' : 'Session ended. ') + Number(job.charged).toLocaleString() + ' credits used.'
      : job.output?.error || 'The live session ended. Check your wallet for the final charge.');
  } catch (error) {
    toast(error.status || !jobId ? error.message : 'Connection interrupted. Check My creations for your session status and wallet for the final charge.');
    if (!lastOutput) renderPreview();
  } finally {
    resetFullscreen();
    clearInterval(clock);
    busy = false; liveSession = null;
    if (following === jobId) following = null;
    renderForm(); loadCreations();
  }
}
const clockTime = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');

async function applyLiveEdit() {
  const session = liveSession, err = validateLiveEdit();
  if (err) { toast(err); return; }
  const button = document.querySelector('.primary[type=submit]');
  button.disabled = true;
  try {
    const worked = await session.apply({ images: [], ...await editRequest() });
    if (session === liveSession) toast(worked ? 'Edit applied.' : worked === null ? 'No answer yet. Check the picture before trying again.' : 'That edit couldn’t be applied. Try different instructions.');
  } catch (error) { toast(error.message); }
  finally { if (session === liveSession) button.disabled = false; }
}
function validateLiveEdit() {
  const st = state();
  if (!st.prompt.trim() && (!files().reference?.length || st.effect === 'Object')) return 'Describe the edit first.';
  return '';
}

async function studioJob(path, body) {
  const { job } = await api(path, body);
  if (!job?.id || !job.status) throw Object.assign(new Error('Studio did not receive a job status.'), { status: 502 });
  return job;
}

// A slow connection does not stop a submitted video. Reconnect to the same job.
async function settledJob(job, onConnectionState) {
  while (job.status === 'pending' || job.status === 'review') {
    await new Promise(resolve => setTimeout(resolve, 2500));
    job = await retryStudioRequest(() => studioJob('jobs/' + job.id), {
      delays: [2500, 5000, 10000, 20000, 30000, 30000],
      onRetry: () => onConnectionState?.(true),
    });
    onConnectionState?.(false);
  }
  return job;
}

// ---- rendering --------------------------------------------------------------
function renderNav() {
  document.querySelectorAll('.nav-icon').forEach(el => { const k = el.textContent.trim(); if (icons[k]) el.innerHTML = icon(k); });
  $('sideModes').innerHTML = modes.map(m => '<button class="nav-item ' + (selected === m.id && currentPage === 'studio' ? 'active' : '') +
    '" data-mode="' + m.id + '"><span class="nav-icon">' + icon(m.icon) + '</span>' + esc(m.model) + '</button>').join('');
  $('studioNav').classList.toggle('current', currentPage === 'studio');
  $('creationsNav').classList.toggle('current', currentPage === 'creations');
  $('draftCount').textContent = creations.length || '';
  document.querySelectorAll('[data-mode]').forEach(el => el.onclick = () => selectMode(el.dataset.mode));
}
function renderTools() {
  $('tools').innerHTML = modes.map(m => '<button type="button" class="tool-card ' + (m.id === selected ? 'selected' : '') +
    '" data-mode="' + m.id + '" aria-pressed="' + (m.id === selected) + '"><span class="tool-icon">' + icon(m.icon) +
    '</span><strong>' + esc(m.name) + '</strong><small>' + esc(m.sub) + '</small></button>').join('');
  document.querySelectorAll('.tool-card[data-mode]').forEach(el => el.onclick = () => selectMode(el.dataset.mode));
}
function field(label, key, inner, hint = '') { return '<div class="field"><label class="field-title" for="' + key + '">' + label + (hint ? '<small>' + hint + '</small>' : '') + '</label>' + inner + '</div>'; }
function area(label, key, placeholder, hint = '', maxLength) { return field(label, key, '<textarea class="textarea" id="' + key + '" data-field="' + key + '" placeholder="' + esc(placeholder) + '"' + (maxLength ? ' maxlength="' + maxLength + '"' : '') + '>' + esc(state()[key]) + '</textarea>', hint); }
function input(label, key, placeholder) { return field(label, key, '<input type="text" id="' + key + '" data-field="' + key + '" placeholder="' + esc(placeholder) + '" value="' + esc(state()[key]) + '">'); }
function dropdown(label, key, opts) { return field(label, key, '<select id="' + key + '" data-field="' + key + '">' + opts.map(o => '<option' + (state()[key] === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>'); }
function segments(label, key, opts) { return '<div class="field"><div class="field-title">' + label + '</div><div class="segmented" role="group" aria-label="' + label + '">' + opts.map(o => '<button type="button" data-segment="' + key + '" data-value="' + esc(o) + '" class="' + (state()[key] === o ? 'on' : '') + '" aria-pressed="' + (state()[key] === o) + '">' + esc(o) + '</button>').join('') + '</div></div>'; }
function upload(label, key, accept, description, multi = false) {
  const list = files()[key] || [];
  return field(label, key, '<label class="upload" data-upload="' + key + '"><input id="' + key + '" type="file" accept="' + accept + '" ' + (multi ? 'multiple' : '') +
    '><span class="upload-body"><span class="upload-icon">＋</span><span class="upload-text"><strong>' + esc(description) + '</strong><small>Choose file' + (multi ? 's' : '') + ' or drag and drop</small></span></span></label>' +
    list.map((f, i) => '<div class="file-chip"><img src="' + f.url + '" alt=""><span title="' + esc(f.name) + '">' + esc(f.name) + '</span><button type="button" aria-label="Remove" data-remove="' + key + '" data-index="' + i + '">×</button></div>').join(''));
}
function check(key, label) { return '<label class="checkline"><input type="checkbox" data-field="' + key + '" ' + (state()[key] ? 'checked' : '') + '>' + label + '</label>'; }
function config(video = true) {
  const resolutions = resolutionsFor(selected);
  const durations = videoDurations.map(n => n + ' seconds');
  return '<div class="selects">' +
    dropdown('Duration', 'duration', durations) +
    dropdown('Resolution', 'resolution', resolutions) +
    (video ? '' : dropdown('Aspect ratio', 'ratio', ['9:16', '16:9', '1:1'])) +
    '</div>' + (video ? segments('Aspect ratio', 'ratio', ['16:9', '9:16', '1:1', '4:3', '3:4']) : '');
}
// An audio-file picker (Music Video). Audio isn't an image, so it gets its own chip without a thumbnail.
function audioUpload(label, key, description, hint = '') {
  const item = (files()[key] || [])[0];
  return field(label, key, '<label class="upload" data-audio="' + key + '"><input id="' + key + '" type="file" accept="audio/*"><span class="upload-body"><span class="upload-icon">♪</span><span class="upload-text"><strong>' + esc(description) +
    '</strong><small>Choose an audio file or drag and drop</small></span></span></label>' +
    (item ? '<div class="file-chip audio-chip"><span class="audio-mark">♪</span><span title="' + esc(item.name) + '">' + esc(item.name) + (item.seconds ? ' · ' + item.seconds + 's' : '') +
      '</span><button type="button" aria-label="Remove" data-remove-audio="' + key + '">×</button></div>' : ''), hint);
}
// A source-video picker for Video Edit and Trending Replicate.
function videoUpload(label, key, description, hint = '') {
  const item = (files()[key] || [])[0];
  return field(label, key, '<label class="upload" data-video="' + key + '"><input id="' + key + '" type="file" accept="video/mp4,video/quicktime,.mp4,.mov"><span class="upload-body"><span class="upload-icon">＋</span><span class="upload-text"><strong>' + esc(description) +
    '</strong><small>Choose a video or drag and drop</small></span></span></label>' +
    (item ? '<div class="file-chip audio-chip"><span class="audio-mark">▷</span><span title="' + esc(item.name) + '">' + esc(item.name) + ' · ' + clockTime(item.seconds) +
      '</span><button type="button" aria-label="Remove" data-remove="' + key + '" data-index="0">×</button></div>' : ''), hint);
}
// Resolution + aspect (+ extra) selects for the solution tools, which don't use the video duration set.
function solutionSelects(aspects, extra = '') {
  return '<div class="selects">' + dropdown('Resolution', 'resolution', resolutionsFor(selected)) +
    dropdown('Aspect ratio', 'ratio', aspects) + extra + '</div>';
}

function renderForm() {
  const m = mode();
  $('toolLabel').textContent = m.model;
  $('panelTitle').textContent = m.title;
  $('panelDescription').textContent = m.description;
  $('generateText').textContent = !toolWired(selected) ? 'Coming soon' : liveSession ? 'Apply edit' : isLiveEdit() ? 'Start live edit' : m.verb;
  let h = '';
  if (selected === 'video') {
    h = segments('Generation mode', 'source', ['Image to video', 'Reference to video']) +
      upload('Reference media', 'reference', 'image/png,image/jpeg', state().source === 'Image to video' ? 'Upload your starting image' : 'Add reference images', state().source === 'Reference to video') +
      area('Motion & scene prompt', 'prompt', 'Describe what should happen in the video. For example, a slow camera push-in as soft sunlight illuminates the scene.') +
      config() + check('audio', 'Include generated sound and dialogue');
  } else if (selected === 'ads') {
    h = upload('Product image', 'reference', 'image/png,image/jpeg', 'Upload your product photography', true) +
      input('Product or brand name', 'product', 'e.g. Aura Skincare') +
      area('Advertisement brief', 'prompt', 'Describe the audience, key benefits, scene, and call to action.') +
      config() + check('audio', 'Include generated sound and dialogue');
  } else if (selected === 'drama') {
    h = upload('Characters & locations', 'reference', 'image/png,image/jpeg', 'Upload reference images', true) +
      area('Scene, dialogue & action', 'prompt', 'Write the scene: the setting, character dialogue, camera framing, and emotional delivery.') +
      config() + check('audio', 'Include dialogue and sound');
  } else if (selected === 'avatar') {
    h = upload('Character image', 'reference', 'image/png,image/jpeg', 'Upload a portrait') +
      segments('Speech source', 'speech', ['Write a script', 'Upload audio']) +
      (state().speech === 'Write a script'
        ? area('What should the character say?', 'prompt', 'Write the dialogue your avatar should speak.') + dropdown('Voice style', 'voice', ['Natural', 'Warm', 'Energetic', 'Professional'])
        : '<p class="helper">Uploaded-voice avatars need Vidu’s real-time engine. Use “Write a script” to generate now.</p>') +
      area('Performance direction', 'direction', 'Describe facial expressions, gestures and movement.', 'Optional') +
      config(false) + check('consent', 'I own or have permission to use this likeness and voice.');
  } else if (selected === 'edit') {
    h = segments('Video source', 'source', ['Upload video', 'Live camera']) +
      (isLiveEdit() ? '' : videoUpload('Your video', 'video', 'Upload an MP4 or MOV', 'Up to 5 minutes and 200 MB')) +
      segments('Editing type', 'effect', Object.keys(editInstructions)) +
      upload('Reference images', 'reference', 'image/png,image/jpeg', 'Add up to 2 images (optional)', true) +
      area('Editing instructions', 'prompt', 'Describe what you want to replace or transform. Call your images “Image 1” and “Image 2”.') +
      '<div class="selects">' + (isLiveEdit()
        ? dropdown('Resolution', 'resolution', liveResolutions)
        : dropdown('Resolution', 'resolution', resolutionsFor('edit'))) + '</div>' +
      check('consent', isLiveEdit() ? 'Everyone on camera agrees to be edited.' : 'I own this footage or have permission to edit it and the people in it.');
  } else if (selected === 'dramaads') {
    h = upload('Reference media', 'reference', 'image/png,image/jpeg', 'Upload product or scene images', true) +
      area('Ad brief', 'prompt', 'Describe the product, the story beats, the hook and the call to action.') +
      solutionSelects(['16:9', '9:16', '1:1'], dropdown('Duration', 'duration', dramaAdsDurations.map(n => n + ' seconds'))) +
      check('bgm', 'Add background music');
  } else if (selected === 'mv') {
    h = upload('Images', 'reference', 'image/png,image/jpeg', 'Upload 1–7 images (people or scenes)', true) +
      audioUpload('Audio track', 'track', 'Upload MP3, WAV, AAC or M4A', 'The music video follows this track') +
      area('Prompt', 'prompt', 'Optional — describe the mood, style or story of the music video.', 'Optional') +
      solutionSelects(['9:16', '16:9', '1:1'], dropdown('Quality', 'quality', ['Standard', 'High'])) +
      check('lipSync', 'Lip-sync the first image to the vocals') + check('subtitle', 'Burn in subtitles');
  } else if (selected === 'shortplay') {
    h = input('Title', 'title', 'e.g. The Last Letter') +
      area('Script', 'script', 'Write the narrated drama. Each beat of narration or dialogue becomes a scene.') +
      upload('Characters', 'reference', 'image/png,image/jpeg', 'Optional reference images for characters', true) +
      solutionSelects(['9:16', '16:9'],
        dropdown('Language', 'language', ['English', 'Chinese']) + dropdown('Narration speed', 'speed', ['Slow', 'Normal', 'Fast'])) +
      input('Visual style', 'style', 'e.g. cinematic, soft lighting') +
      check('lipsync', 'Lip-sync characters') + check('subtitle', 'Add subtitles');
  } else if (selected === 'trending') {
    const { min, max } = studioDurationLimits.trending;
    const hasSource = Boolean(files().video?.length);
    h = videoUpload('Source video', 'video', 'Upload the video you want to adapt', `MP4 or MOV, ${min}–${max} seconds`) +
      (hasSource ? '' : '<p class="helper">Add a source video to enable reference images and the prompt.</p>') +
      '<fieldset class="replica-customization" aria-label="Reference images and prompt"' + (hasSource ? '' : ' disabled') + '>' +
      upload('Reference images', 'reference', 'image/png,image/jpeg,image/webp', 'Upload 1–7 product or character images', true) +
      area('Prompt', 'prompt', 'Describe what you want to change.', 'Optional', trendingPromptLimit) +
      '</fieldset>' + solutionSelects(videoAspects) +
      '<p class="helper">Source audio is removed.</p>' +
      check('consent', 'I have permission to use this footage and these images.');
  } else if (selected === 'ecom') {
    h = '<p class="helper">E-commerce One-Click builds a product video from a store link. Vidu doesn’t offer a public link-import API yet, so this one isn’t self-serve in Creative Studio — coming soon.</p>' +
      area('Product link or brief', 'prompt', 'Paste your product link or describe the product.', 'Optional') +
      solutionSelects(['9:16', '16:9', '1:1']);
  }
  $('dynamicFields').innerHTML = h;
  // Disable the whole form while busy or when the tool isn't wired.
  const disabled = busy || !toolWired(selected);
  const playing = liveSession?.isPlaying();
  document.querySelector('.primary[type=submit]').disabled = playing ? false : disabled;
  $('reset').disabled = busy;
  // The edit itself can change during a live session.
  if (playing) $('dynamicFields').querySelectorAll('[data-segment="source"],#resolution,[data-field="consent"]').forEach(el => el.disabled = true);
  else if (busy) $('dynamicFields').querySelectorAll('input,textarea,select,button').forEach(el => el.disabled = true);
  bindFields();
  renderEstimate();
  if (!busy && !lastOutput) renderPreview(); else renderPreviewMeta();
}

function bindFields() {
  document.querySelectorAll('[data-field]').forEach(el => {
    const update = () => { state()[el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value; renderPreviewMeta(); renderEstimate(); };
    el.addEventListener('input', update); el.addEventListener('change', update);
  });
  document.querySelectorAll('[data-segment]').forEach(btn => btn.onclick = () => {
    const st = state();
    st[btn.dataset.segment] = btn.dataset.value;
    if (isLiveEdit() && !liveResolutions.includes(st.resolution)) st.resolution = '1080p';
    renderForm();
  });
  document.querySelectorAll('.upload[data-upload]').forEach(box => {
    const key = box.dataset.upload; const inputEl = box.querySelector('input');
    const set = incoming => {
      if (!inputEl.matches(':disabled')) setFiles(key, incoming, inputEl.multiple);
    };
    inputEl.onchange = () => set(inputEl.files);
    box.addEventListener('dragover', e => {
      e.preventDefault();
      if (!inputEl.matches(':disabled')) box.classList.add('drag');
    });
    box.addEventListener('dragleave', () => box.classList.remove('drag'));
    box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('drag'); set(e.dataTransfer.files); });
  });
  document.querySelectorAll('[data-remove]').forEach(btn => btn.onclick = () => {
    const list = files()[btn.dataset.remove]; const removed = list.splice(Number(btn.dataset.index), 1)[0];
    if (removed?.url) URL.revokeObjectURL(removed.url); renderForm();
  });
  document.querySelectorAll('.upload[data-audio],.upload[data-video]').forEach(box => {
    const set = incoming => box.dataset.audio ? setAudio(box.dataset.audio, incoming) : setVideo(box.dataset.video, incoming);
    const inputEl = box.querySelector('input');
    inputEl.onchange = () => set(inputEl.files);
    box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('drag'); });
    box.addEventListener('dragleave', () => box.classList.remove('drag'));
    box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('drag'); set(e.dataTransfer.files); });
  });
  document.querySelectorAll('[data-remove-audio]').forEach(btn => btn.onclick = () => { delete files()[btn.dataset.removeAudio]; renderForm(); });
}

async function setAudio(key, incoming) {
  const file = incoming && incoming[0];
  if (!file) return;
  if (!/^audio\//.test(file.type)) { toast('Choose an audio file (MP3, WAV, AAC or M4A).'); return; }
  if (file.size > 3_000_000) { toast('That track is too large. Use a clip under ~3 MB so it fits in one request.'); return; }
  try {
    const seconds = audioSeconds(new Uint8Array(await file.arrayBuffer()));
    const problem = trackProblem(seconds);
    if (problem) { toast(problem); return; }
    const dataUri = await readDataUri(file);
    files()[key] = [{ name: file.name, dataUri, seconds }];
    renderForm();
  } catch { toast('That audio file could not be read.'); }
}

async function setVideo(key, incoming) {
  const file = incoming && incoming[0];
  if (!file) return;
  if (!['video/mp4', 'video/quicktime'].includes(videoType(file))) { toast('Choose an MP4 or MOV video.'); return; }
  if (file.size > maxVideoBytes) { toast('Use a video of 200 MB or less.'); return; }
  try {
    const inputMode = selected;
    const target = files();
    const seconds = await videoSeconds(async (start, end) => new Uint8Array(await file.slice(start, end).arrayBuffer()), file.size, { roundUp: false });
    const problem = videoProblem(seconds, inputMode);
    if (selected !== inputMode || target !== files()) return;
    if (problem) { toast(problem); return; }
    target[key] = [{ name: file.name, file, seconds: Math.ceil(seconds) }];
    renderForm();
  } catch { toast('That video could not be read.'); }
}

function setFiles(key, incoming, multi) {
  const cap = multi ? (toolById(selected).maxImages || 7) : 1;
  const list = [];
  Array.from(incoming).slice(0, cap).forEach(f => { if (/^image\/(png|jpeg|jpg|webp)$/.test(f.type)) list.push({ name: f.name, type: f.type, file: f, url: URL.createObjectURL(f) }); });
  if (!list.length) { toast(selected === 'trending' ? 'Choose a PNG, JPEG, or WebP image.' : 'Choose a PNG or JPEG image.'); return; }
  (files()[key] || []).forEach(f => URL.revokeObjectURL(f.url));
  files()[key] = list;
  renderForm();
}

function renderPreviewMeta() {
  $('previewAspect').textContent = selected === 'edit' ? (isLiveEdit() ? 'Live' : 'Original') : state().ratio || '16:9';
  $('previewMeta').textContent = [state().resolution, isLiveEdit() ? '' : state().duration, state().ratio].filter(Boolean).join(' · ') || 'Video output';
}
function renderPreview() {
  renderPreviewMeta();
  $('downloadVideo').hidden = true;
  const f = (files().reference || [])[0];
  $('outputHint').textContent = f ? 'Your generated video will appear here.' : 'Your video will appear here.';
  if (f) {
    $('previewStage').innerHTML = '<img src="' + f.url + '" alt="Reference preview"><span class="image-caption">Reference</span>';
  } else {
    $('previewStage').innerHTML = '<div class="empty-preview"><div class="film-icon"><span></span><span></span><span></span><b>▷</b></div><strong>Ready when you are.</strong><p>Add your creative brief and generate a video.</p></div>';
  }
}
function renderResult(out) {
  renderPreviewMeta();
  $('outputHint').textContent = out.file ? 'Download your recording now. It isn’t saved in My creations.' : out.expires ? 'This link expires. Download your video now.' : 'Your video is ready.';
  $('previewStage').innerHTML = '<video controls playsinline ' + (out.cover ? 'poster="' + esc(out.cover) + '"' : '') + ' src="' + esc(out.video) + '"></video>';
  const dl = $('downloadVideo'); dl.hidden = false; dl.onclick = () => {
    if (!out.file) { window.open(out.video, '_blank', 'noopener'); return; }
    const link = Object.assign(document.createElement('a'), { href: out.video, download: out.file });
    link.click();
  };
}

// ---- my creations -----------------------------------------------------------
async function loadCreations() {
  if (!account) return;
  try {
    creations = (await retryStudioRequest(() => api('studio/creations'), { delays: [1000, 2500] })).creations;
    creationsFailed = false;
  } catch { creationsFailed = true; }
  renderNav();
  if (currentPage === 'creations') renderDrafts();
  // Pick up a video that was still generating when the page was closed or reloaded.
  const pending = creations.find(d => d.status === 'pending');
  if (!pending || following) return;
  following = pending.id;
  try {
    const job = await settledJob(pending);
    if (following === pending.id) following = null;
    toast(job.status === 'complete' ? (job.output?.live ? 'Your live session ended. ' + Number(job.charged).toLocaleString() + ' credits used.' : 'Video ready in My creations.') : job.output?.error || 'The video could not be generated.');
    loadCreations();
  } catch { if (following === pending.id) following = null; }
}
function creationCard(d) {
  const ready = d.status === 'complete' && d.video;
  const state = ready ? '' : d.live && d.status !== 'failed' ? (d.status === 'pending' ? 'Live session in progress' : 'Live session. Recordings aren’t saved here.')
    : d.status === 'pending' ? 'Generating…' : d.error || 'This video could not be generated.';
  const details = [new Date(d.date).toLocaleDateString(), d.resolution, d.duration && d.duration + ' seconds'].filter(Boolean).join(' · ');
  const tag = ready ? 'button' : 'div';
  return '<' + tag + ' class="draft"' + (ready ? ' data-open="' + esc(d.id) + '"' : '') + '><h3>' + esc(toolById(d.mode)?.model || 'Morphly') +
    '</h3><p>' + esc((d.prompt || 'Saved video').replace(/<(Image)(\d)>/g, '$1 $2')) + '</p>' + (state ? '<p class="draft-state">' + esc(state) + '</p>' : '') +
    '<small>' + esc(details) + '</small></' + tag + '>';
}
function renderDrafts() {
  const empty = !account ? ['Sign in to see your creations.', 'Open Morphly to sign in.']
    : creationsFailed ? ['Couldn’t load your creations.', 'Check your connection, then open this page again.']
    : ['No creations yet.', 'Generate a video in Creative Studio to see it here.'];
  $('draftsList').innerHTML = creations.length ? creations.map(creationCard).join('')
    : '<div class="empty-drafts"><h2>' + empty[0] + '</h2><p>' + empty[1] + '</p></div>';
  document.querySelectorAll('[data-open]').forEach(btn => btn.onclick = () => {
    const d = creations.find(x => x.id === btn.dataset.open); if (!d) return;
    if (busy) { toast('Wait for the current video to finish first.'); return; }
    selected = d.mode; lastOutput = d; showStudio(); renderTools(); renderNav(); renderForm(); renderResult(d);
  });
}

// ---- navigation / modal / theme --------------------------------------------
function selectMode(id) {
  if (!toolById(id) || busy) return;
  selected = id; lastOutput = null; showStudio(); renderTools(); renderNav(); renderForm(); closeMenu();
}
function showStudio() { currentPage = 'studio'; $('studio').hidden = false; $('creations').hidden = true; }
function showCreations() { currentPage = 'creations'; $('studio').hidden = true; $('creations').hidden = false; renderDrafts(); renderNav(); closeMenu(); loadCreations(); }
function reset() {
  if (busy) return;
  Object.values(files()).flat().forEach(item => { if (item.url) URL.revokeObjectURL(item.url); });
  fileState[selected] = {}; formState[selected] = { ...mode().defaults }; lastOutput = null;
  renderForm(); toast('Form reset.');
}
function openMenu() { $('sidebar').classList.add('open'); $('scrim').classList.add('show'); $('openNav').setAttribute('aria-expanded', 'true'); }
function closeMenu() { $('sidebar').classList.remove('open'); $('scrim').classList.remove('show'); $('openNav').setAttribute('aria-expanded', 'false'); }
function toast(message) { clearTimeout(toastTimer); $('toast').textContent = message; $('toast').hidden = false; toastTimer = setTimeout(() => $('toast').hidden = true, 3600); }

function openReview() {
  const err = validate();
  if (err) { toast(err); return; }
  const st = state(), cost = estimate();
  const sourceVideo = files().video?.[0];
  const detail = [
    ['Creative tool', mode().model],
    ['Source', selected === 'trending' ? sourceVideo.name : selected === 'video' || selected === 'edit' ? st.source : selected === 'avatar' ? st.speech : 'Reference media'],
    ['Editing type', st.effect],
    ['Resolution', st.resolution], ['Duration', sourceVideo && !isLiveEdit() ? clockTime(sourceVideo.seconds) : st.duration],
    ['Length', isLiveEdit() && 'Until you end it, up to 1 hour'], ['Price', isLiveEdit() && 'About ' + (cost / maxLiveSeconds * 60).toFixed(0) + ' credits a minute'],
    ['Aspect ratio', st.ratio], ['Sound', selected !== 'edit' && ((selected === 'avatar' || st.audio) ? 'On' : 'Off')],
    [isLiveEdit() ? 'Session budget' : 'Estimated charge',
      (isLiveEdit() ? Math.min(cost, Math.floor(wallet?.available ?? cost)) : cost).toLocaleString() + ' credits'],
  ];
  $('review').innerHTML = detail.filter(x => x[1]).map(x => '<div><span>' + esc(x[0]) + '</span><strong>' + esc(x[1]) + '</strong></div>').join('');
  $('modalNote').textContent = isLiveEdit()
    ? 'Your camera is sent to Vidu. Morphly checks your balance before starting and charges 2× the provider’s reported usage after the session ends.'
    : 'Morphly checks your balance before starting. When Vidu reports the completed video’s cost, your wallet is charged 2× that amount. The final charge can differ from the estimate.';
  $('confirmText').textContent = isLiveEdit() ? 'Start live edit' : mode().verb;
  $('modalBackdrop').hidden = false; $('closeModal').focus();
}
function closeReview() { $('modalBackdrop').hidden = true; }

// ---- wiring -----------------------------------------------------------------
$('creationForm').onsubmit = e => { e.preventDefault(); if (liveSession) applyLiveEdit(); else openReview(); };
window.addEventListener('pagehide', () => liveSession?.end('left'));
$('confirmGenerate').onclick = generate;
$('reset').onclick = reset;
$('newProject').onclick = () => { if (busy) return; selectMode('video'); reset(); };
$('studioNav').onclick = () => selectMode(selected);
$('creationsNav').onclick = showCreations;
$('topCreations').onclick = showCreations;
$('backToStudio').onclick = () => { selectMode('video'); };
$('openNav').onclick = openMenu; $('closeNav').onclick = closeMenu; $('scrim').onclick = closeMenu;
$('closeModal').onclick = closeReview; $('cancelModal').onclick = closeReview;
$('modalBackdrop').onclick = e => { if (e.target === $('modalBackdrop')) closeReview(); };
// Theme is shared with the main workspace: the same data-theme attribute and localStorage key, so a
// user's choice carries across both pages and they read as one product.
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
  $('theme').textContent = theme === 'dark' ? '☀︎' : '☾';
}
$('theme').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('morphly-theme-v1', next); } catch {}
};
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('modalBackdrop').hidden) closeReview(); else closeMenu(); } });

try { applyTheme(localStorage.getItem('morphly-theme-v1') || 'light'); } catch { applyTheme('light'); }
selected = 'video';
renderTools(); renderNav(); renderForm();
loadSession();
