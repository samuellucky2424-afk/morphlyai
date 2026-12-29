// Creative Studio — the dedicated video-generation page. The layout and styling come from the
// design preview; this script wires it to the real Morphly backend: it reads the session and
// wallet, shows a real credit estimate, and runs each generation through the same reserve →
// dispatch → poll /api/jobs flow the workspace uses. Finished videos are stored in Supabase
// Storage by the gateway and shown here; "My creations" remembers them per account in the browser.
import { studioTools, studioToolOrder } from './studio-tools.js';
import { videoCredits, studioVideoModel, videoDurations } from './studio-pricing.js';

const $ = id => document.getElementById(id);

const icons = {
  video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  ads: '<path d="M5 8h4l8-4v16l-8-4H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zM8 16l2 5M20 9l2-1m-2 7 2 1"/>',
  drama: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M3 12h18M4 8l3-5 15 4M9 4l3 4m4-2 3 3"/>',
  avatar: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2c0-4 4-6 8-6s8 2 8 6v2M9 18h6"/>',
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
  edit: { verb: 'Generate', defaults: { source: 'Upload video', prompt: '', effect: 'Background', duration: '5 seconds', resolution: '720p', ratio: 'Original', consent: false } },
};
const modes = studioToolOrder.map(id => ({ ...studioTools[id], ...toolMeta[id] }));
const toolById = id => modes.find(m => m.id === id);

let account = null, wallet = null, serverTools = null, live = false, loaded = false;
let selected = 'video', formState = {}, fileState = {}, creations = [], currentPage = 'studio', busy = false, lastOutput = null, toastTimer;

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
  const options = { signal: AbortSignal.timeout(path === 'jobs' ? 25000 : 12000), headers: {} };
  if (/^(jobs|session)/.test(path)) options.headers['X-Morphly-Workspace'] = account?.id || 'guest';
  if (body) { options.method = 'POST'; options.headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(body); }
  const response = await fetch('/api/' + path, options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'Request failed.'), { status: response.status });
  if (result.live !== undefined) live = result.live;
  if (result.model?.video) serverTools = result.model.video.tools || serverTools;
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
function estimate() {
  const cost = videoCredits(studioVideoModel, state().resolution, durationInt(state().duration));
  return Number.isFinite(cost) ? cost : null;
}
function renderEstimate() {
  const wired = toolWired(selected);
  const cost = estimate();
  if (!wired) {
    $('estimateValue').textContent = 'Real-time only';
    $('estimateNote').textContent = selected === 'edit'
      ? 'Video editing runs on Vidu’s real-time stream — coming soon.' : 'Coming soon.';
    return;
  }
  if (!account) { $('estimateValue').textContent = 'Sign in to generate'; $('estimateNote').textContent = 'Open Morphly to sign in.'; return; }
  if (cost == null) { $('estimateValue').textContent = 'Credit estimate'; $('estimateNote').textContent = 'Choose a resolution and duration.'; return; }
  $('estimateValue').textContent = 'Up to ' + cost.toLocaleString() + ' credits';
  const short = wallet && wallet.available < cost;
  $('estimateNote').textContent = short ? 'Not enough credits — add more on Morphly.' : 'Charged only for what the video uses.';
}

// ---- image encoding ---------------------------------------------------------
// Convert a chosen file to a compressed JPEG data URI the gateway accepts (<=1.4 MB each; the whole
// request must stay under Vercel's 4.5 MB body limit, so several images are downscaled more).
function encodeImage(file, maxDim) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      const scale = Math.min(1, maxDim / Math.max(width, height));
      width = Math.max(1, Math.round(width * scale)); height = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      let quality = 0.85, data = canvas.toDataURL('image/jpeg', quality);
      while (data.length > 1_350_000 && quality > 0.4) { quality -= 0.1; data = canvas.toDataURL('image/jpeg', quality); }
      if (data.length > 1_350_000) reject(new Error('That image is too large. Try a smaller one.'));
      else resolve(data);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
    img.src = url;
  });
}

async function encodeAll(list) {
  const maxDim = list.length > 1 ? 1024 : 1280;
  return Promise.all(list.map(item => encodeImage(item.file, maxDim)));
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
  return st.prompt;
}

function validate() {
  if (!toolWired(selected)) return selected === 'edit'
    ? 'Video editing needs Vidu’s real-time streaming — it’s coming soon.' : 'This tool is coming soon.';
  if (!account) return 'Sign in on Morphly to generate.';
  const st = state(), f = files();
  const imgs = f.reference || [];
  if (!imgs.length) return selected === 'avatar' ? 'Add a character image first.'
    : selected === 'ads' ? 'Add a product image first.' : 'Add a starting or reference image.';
  if (selected === 'avatar') {
    if (st.speech === 'Upload audio') return 'Uploaded-voice avatars need Vidu’s real-time engine — use “Write a script” for now.';
    if (!st.prompt.trim()) return 'Write what the character should say.';
    if (!st.consent) return 'Confirm you have permission to use this likeness and voice.';
  } else if (!st.prompt.trim()) {
    return 'Enter your creative brief first.';
  }
  const cost = estimate();
  if (cost == null) return 'Choose a supported resolution and duration.';
  if (wallet && wallet.available < cost) return 'You need ' + cost.toLocaleString() + ' available credits for this.';
  return '';
}

async function generate() {
  if (busy) return;
  const err = validate();
  if (err) { toast(err); return; }
  closeReview();
  busy = true; lastOutput = null;
  renderForm();
  $('outputHint').textContent = 'Generating… this can take a minute or two.';
  $('previewStage').innerHTML = '<div class="empty-preview"><div class="film-icon generating"><b>◴</b></div><strong>Generating…</strong><p>Hold tight — your video is being created.</p></div>';
  try {
    const images = await encodeAll(files().reference);
    const st = state();
    const request = {
      requestId: crypto.randomUUID(), threadId: crypto.randomUUID(), mode: selected,
      prompt: composePrompt().slice(0, 6000) || 'Generate a video.', images,
      resolution: st.resolution, duration: durationInt(st.duration),
      audio: selected === 'avatar' ? true : st.audio !== false,
      aspect: st.ratio && st.ratio !== 'Original' ? st.ratio : undefined,
      ...(selected === 'video' ? { source: st.source === 'Reference to video' ? 'reference' : 'image' } : {}),
    };
    let response = await api('jobs', request);
    let jobId = response.job.id;
    while (response.job.status === 'pending') {
      await new Promise(r => setTimeout(r, 2500));
      response = await api('jobs/' + jobId);
    }
    const job = response.job;
    if (job.status === 'complete' && job.output?.video) {
      lastOutput = { ...job.output, mode: selected, model: mode().model, prompt: st.prompt || composePrompt(),
        resolution: st.resolution, duration: st.duration, ratio: st.ratio, date: new Date().toISOString(), id: jobId };
      rememberCreation(lastOutput);
      renderResult(lastOutput);
      toast('Video ready.');
    } else {
      const text = job.output?.error || (job.status === 'cancelled'
        ? 'Generation was cancelled. Your reserved credits were returned.'
        : 'The video could not be generated. Your reserved credits were returned.');
      toast(text);
      renderPreview();
    }
  } catch (error) {
    toast(error.status && error.status < 500 ? error.message : 'Connection interrupted. Check “My creations” shortly.');
    renderPreview();
  } finally {
    busy = false;
    renderForm();
  }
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
function area(label, key, placeholder, hint = '') { return field(label, key, '<textarea class="textarea" id="' + key + '" data-field="' + key + '" placeholder="' + esc(placeholder) + '">' + esc(state()[key]) + '</textarea>', hint); }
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
    (video ? '' : dropdown('Aspect ratio', 'ratio', selected === 'edit' ? ['Original', '16:9', '9:16', '1:1'] : ['9:16', '16:9', '1:1'])) +
    '</div>' + (video ? segments('Aspect ratio', 'ratio', ['16:9', '9:16', '1:1', '4:3', '3:4']) : '');
}

function renderForm() {
  const m = mode();
  $('toolLabel').textContent = m.model;
  $('panelTitle').textContent = m.title;
  $('panelDescription').textContent = m.description;
  $('generateText').textContent = toolWired(selected) ? m.verb : 'Coming soon';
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
      '<p class="helper">Video Edit uses Vidu S3 real-time streaming (per-second billing) for live character, outfit and background replacement. It can’t run as a standard job, so it’s coming to Creative Studio soon.</p>' +
      upload('Reference image', 'reference', 'image/png,image/jpeg', 'Reference image for the edit') +
      segments('Editing type', 'effect', ['Background', 'Outfit', 'Style', 'Character', 'Object']) +
      area('Editing instructions', 'prompt', 'Describe exactly what you want to replace or transform.') +
      config(false);
  }
  $('dynamicFields').innerHTML = h;
  // Disable the whole form while busy or when the tool isn't wired.
  const disabled = busy || !toolWired(selected);
  document.querySelector('.primary[type=submit]').disabled = busy || !toolWired(selected);
  $('reset').disabled = busy;
  if (busy) $('dynamicFields').querySelectorAll('input,textarea,select,button').forEach(el => el.disabled = true);
  bindFields();
  renderEstimate();
  if (!busy && !lastOutput) renderPreview(); else renderPreviewMeta();
}

function bindFields() {
  document.querySelectorAll('[data-field]').forEach(el => {
    const update = () => { state()[el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value; renderPreviewMeta(); renderEstimate(); };
    el.addEventListener('input', update); el.addEventListener('change', update);
  });
  document.querySelectorAll('[data-segment]').forEach(btn => btn.onclick = () => { state()[btn.dataset.segment] = btn.dataset.value; renderForm(); });
  document.querySelectorAll('.upload[data-upload]').forEach(box => {
    const key = box.dataset.upload; const inputEl = box.querySelector('input');
    inputEl.onchange = () => setFiles(key, inputEl.files, inputEl.multiple);
    box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('drag'); });
    box.addEventListener('dragleave', () => box.classList.remove('drag'));
    box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('drag'); setFiles(key, e.dataTransfer.files, inputEl.multiple); });
  });
  document.querySelectorAll('[data-remove]').forEach(btn => btn.onclick = () => {
    const list = files()[btn.dataset.remove]; const removed = list.splice(Number(btn.dataset.index), 1)[0];
    if (removed) URL.revokeObjectURL(removed.url); renderForm();
  });
}

function setFiles(key, incoming, multi) {
  const cap = multi ? (toolById(selected).maxImages || 7) : 1;
  const list = [];
  Array.from(incoming).slice(0, cap).forEach(f => { if (/^image\/(png|jpeg|jpg|webp)$/.test(f.type)) list.push({ name: f.name, type: f.type, file: f, url: URL.createObjectURL(f) }); });
  if (!list.length) { toast('Choose a PNG or JPEG image.'); return; }
  (files()[key] || []).forEach(f => URL.revokeObjectURL(f.url));
  files()[key] = list;
  renderForm();
}

function renderPreviewMeta() {
  $('previewAspect').textContent = (state().ratio && state().ratio !== 'Original') ? state().ratio : (selected === 'edit' ? 'Original' : '16:9');
  $('previewMeta').textContent = [state().resolution, state().duration, state().ratio].filter(v => v && v !== 'Original').join(' · ') || 'Video output';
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
  $('outputHint').textContent = out.expires ? 'Ready — this link expires in 24 hours, so download it.' : 'Your video is ready.';
  $('previewStage').innerHTML = '<video controls playsinline ' + (out.cover ? 'poster="' + esc(out.cover) + '"' : '') + ' src="' + esc(out.video) + '"></video>';
  const dl = $('downloadVideo'); dl.hidden = false; dl.onclick = () => window.open(out.video, '_blank', 'noopener');
}

// ---- my creations (per-account, in the browser) -----------------------------
function creationsKey() { return 'morphly-studio-creations-' + (account?.id || 'guest'); }
function loadCreations() {
  try { creations = JSON.parse(localStorage.getItem(creationsKey()) || '[]'); if (!Array.isArray(creations)) creations = []; } catch { creations = []; }
  renderNav();
}
function rememberCreation(out) {
  creations.unshift(out); creations = creations.slice(0, 60);
  try { localStorage.setItem(creationsKey(), JSON.stringify(creations)); } catch {}
  renderNav();
}
function renderDrafts() {
  $('draftsList').innerHTML = creations.length ? creations.map(d =>
    '<button class="draft" data-open="' + esc(d.id) + '"><h3>' + esc(toolById(d.mode)?.model || 'Morphly') + '</h3><p>' + esc(d.prompt || 'Saved video') +
    '</p><small>' + esc(new Date(d.date).toLocaleDateString()) + ' · ' + esc([d.resolution, d.duration].filter(Boolean).join(' · ')) + '</small></button>').join('')
    : '<div class="empty-drafts"><h2>No creations yet.</h2><p>Generate a video in Creative Studio to see it here.</p></div>';
  document.querySelectorAll('[data-open]').forEach(btn => btn.onclick = () => {
    const d = creations.find(x => x.id === btn.dataset.open); if (!d) return;
    selected = d.mode; lastOutput = d; showStudio(); renderTools(); renderNav(); renderForm(); renderResult(d);
  });
}

// ---- navigation / modal / theme --------------------------------------------
function selectMode(id) {
  if (!toolById(id) || busy) return;
  selected = id; lastOutput = null; showStudio(); renderTools(); renderNav(); renderForm(); closeMenu();
}
function showStudio() { currentPage = 'studio'; $('studio').hidden = false; $('creations').hidden = true; }
function showCreations() { currentPage = 'creations'; $('studio').hidden = true; $('creations').hidden = false; renderDrafts(); renderNav(); closeMenu(); }
function reset() {
  if (busy) return;
  Object.values(files()).flat().forEach(item => URL.revokeObjectURL(item.url));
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
  const detail = [
    ['Creative tool', mode().model],
    ['Source', selected === 'video' ? st.source : selected === 'avatar' ? st.speech : 'Reference media'],
    ['Resolution', st.resolution], ['Duration', st.duration],
    ['Aspect ratio', st.ratio], ['Sound', (selected === 'avatar' || st.audio) ? 'On' : 'Off'],
    ['Credit hold', 'Up to ' + cost.toLocaleString() + ' credits'],
  ];
  $('review').innerHTML = detail.filter(x => x[1]).map(x => '<div><span>' + esc(x[0]) + '</span><strong>' + esc(x[1]) + '</strong></div>').join('');
  $('confirmText').textContent = mode().verb;
  $('modalBackdrop').hidden = false; $('closeModal').focus();
}
function closeReview() { $('modalBackdrop').hidden = true; }

// ---- wiring -----------------------------------------------------------------
$('creationForm').onsubmit = e => { e.preventDefault(); openReview(); };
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
$('theme').onclick = () => {
  document.body.classList.toggle('dark');
  try { localStorage.setItem('morphly-studio-theme', document.body.classList.contains('dark') ? 'dark' : 'light'); } catch {}
  $('theme').textContent = document.body.classList.contains('dark') ? '☀' : '☾';
};
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('modalBackdrop').hidden) closeReview(); else closeMenu(); } });

try { if (localStorage.getItem('morphly-studio-theme') === 'dark') { document.body.classList.add('dark'); $('theme').textContent = '☀'; } } catch {}
selected = 'video';
renderTools(); renderNav(); renderForm();
loadSession();
