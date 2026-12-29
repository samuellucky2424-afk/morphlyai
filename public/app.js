import { maxImages, prepareImage } from './images.js';
import { modes, researchModes, researchStages, samplePrompt, suggestions, templates } from './modes.js';
import { videoCredits, studioVideoModel, videoResolutions, videoDurations } from './studio-pricing.js';
import { artifactHtml, buildPage, buildSuggestions, filledPrompt, needsBackend, nextBlank, partFromMark, siteFiles } from './artifact.js';
import { createZip } from './zip.js';
import { parseTopUpAmount, quoteTopUp, topUpCreditStops, topUpExample } from './credits.js';
import { enhancePrompt } from './prompt-enhancer.js';
import MarkdownIt from './vendor-markdown-it.js';
import { createAnswerFormatter } from './answer-format.js';

const icons = {
  mark: '<path fill="currentColor" stroke="none" d="M12 2.5 14.4 9.6 21.5 12l-7.1 2.4-2.4 7.1-2.4-7.1L2.5 12l7.1-2.4L12 2.5Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h11"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  chat: '<path d="M20 15a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/>',
  reason: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM5 15l.8 2.2L8 18l-2.2.8L5 21l-.8-2.2L2 18l2.2-.8L5 15ZM19 2v5m-2.5-2.5h5"/>',
  build: '<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M2.5 9h19M6 6.6h.01m3 0h.01"/>',
  code: '<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="m6.5 9.5 3 2.5-3 2.5M12 15h5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 4.7 5 13.3 0 18-5-4.7-5-13.3 0-18Z"/>',
  video: '<rect x="2.5" y="5" width="13" height="14" rx="2"/><path d="m15.5 10 6-3.5v11L15.5 14z"/>',
  templates: '<rect x="3" y="3" width="18" height="6" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="15" y="13" width="6" height="8" rx="1.5"/>',
  paperclip: '<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8.2-8.1"/>',
  send: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  retry: '<path d="M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6"/>',
  edit: '<path d="M4 20l4.6-1 10.9-11a2.1 2.1 0 0 0-3-3L5.5 16 4 20Zm10-12 3 3"/>',
  moon: '<path d="M20.9 13.4A9 9 0 1 1 10.6 3.1a7 7 0 0 0 10.3 10.3Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  pet: '<path d="M6 8 4 4v9a8 8 0 0 0 16 0V4l-2 4a9 9 0 0 0-12 0z"/><path d="M9 13v1m6-1v1"/>',
  profile: '<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  settings: '<path d="M4 7h16M4 12h16M4 17h16M8 5v4m8 1v4m-6 1v4"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3 2.5c-.5.3-.5.9-.5 1.5m0 3h.01"/>',
  logout: '<path d="M10 5H4v14h6m5-11 4 4-4 4m-6-4h10"/>',
};

const el = id => document.getElementById(id);
const media = matchMedia('(max-width: 760px)');
const promptInput = el('prompt');
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 7 });
const formatAnswer = createAnswerFormatter(MarkdownIt);
const sample = {
  id: 'northwind', mode: 'build', title: samplePrompt, turns: [
    { role: 'user', text: samplePrompt },
    { role: 'assistant', prompt: samplePrompt, provider: 'demo', lead: 'Demo layout.',
      text: 'I composed a local page from your prompt. The generated site is open in the preview.\n\nChange the description and send it again to rebuild the page. Open Code to see the project files.',
      artifact: buildPage(samplePrompt), example: true },
  ],
};

function readStorage(storage, key, fallback) {
  try {
    const value = storage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch { return fallback; }
}

function writeStorage(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); } catch { /* The current workspace still works without browser storage. */ }
}

let threads = {};
let activeId = null;
let userChoseView = false;
let mode = 'chat';
let account = null;
let previewModel = null;
let liveMode = false;
let modelState = null;
let localResearchProfiles = null;
let researchProfile = 'web';
let selectedQuality = null;
let activationBusy = false;
let paymentPack = null;
let paymentTopUp = null;
let renderedTopUp = '';
let checkoutBusy = false;
const checkoutRequests = new Map();
let authMode = 'login';
let authBusy = false;
let authLinks = false;
let forceBuild = false;
let previewTab = 'preview';
let mobilePreview = false;
let renderedArtifact = '';
let attachment = null;
let images = [];
// Creative Studio video settings, chosen in the studio composer panel.
let studioResolution = '720p';
let studioDuration = 5;
let studioAudio = true;
// The part of the website that the next message changes, picked in the preview.
let editPart = null;
let editing = false;
let pickedElement = null;
const sentParts = new Map();
// Sent images stay in this open page only, keyed by conversation and turn.
const sentImages = new Map();
let preparingImages = false;
let toastTimer;
let walletState = null;
let busy = null;
let currentArtifact = null;
let projectFiles = [];
const sitePhotos = {};
let loadingPhotos = false;
let projectFile = 'index.html';
let enhancement = null;
let editDraft = null;
let drawerOpen = false;
const launchParams = new URLSearchParams(location.search);
const referral = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(launchParams.get('ref') || '')
  ? launchParams.get('ref') : null;
let requestedMode = launchParams.get('mode');
if (!Object.hasOwn(modes, requestedMode)) requestedMode = null;

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function paintIcon(node, name) {
  node.dataset.icon = name;
  node.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
}

function icon(name) {
  const node = element('span');
  paintIcon(node, name);
  return node;
}

function button(label, name, className, action) {
  const node = element('button', className);
  node.type = 'button';
  if (name) node.append(icon(name));
  node.append(element('span', '', label));
  node.addEventListener('click', action);
  return node;
}

function saveThreads() {
  if (!account) writeStorage(localStorage, 'morphly-threads-v1', threads);
}

function rememberView() {
  if (!account) writeStorage(localStorage, 'morphly-active-v1', activeId);
}

function setBusy(run) {
  busy = run;
  if (!account) writeStorage(sessionStorage, 'morphly-run-v1', run);
}

function canOpenThread(thread) {
  return thread?.mode === 'image' || Object.hasOwn(modes, thread?.mode);
}

function setDrawer(open, restoreFocus = false) {
  drawerOpen = open && media.matches;
  el('app').classList.toggle('drawer-open', drawerOpen);
  el('menu').setAttribute('aria-expanded', String(drawerOpen));
  el('scrim').hidden = !drawerOpen;
  el('sidebar').inert = media.matches && !drawerOpen;
  el('main').inert = drawerOpen;
  if (drawerOpen) el('close-menu').focus();
  else if (restoreFocus) el('menu').focus();
}

function selectView(nextMode, id = null, openBuild = false) {
  if (id && !canOpenThread(threads[id])) return;
  userChoseView = true;
  activeId = id;
  mode = nextMode;
  forceBuild = openBuild;
  mobilePreview = false;
  previewTab = 'preview';
  rememberView();
  editDraft = null;
  promptInput.value = '';
  clearAttachment();
  setImages([]);
  setEditPart(null);
  setEditing(false);
  showError('');
  setDrawer(false);
  render(true);
}

function startFrom(item) {
  const chosen = images;
  selectView(item.mode);
  if (canReadImages()) setImages(chosen);
  promptInput.value = item.prompt;
  syncComposer();
  promptInput.focus();
}

function chooseFromNavigation(id) {
  const draft = promptInput.value;
  const chosen = activeId ? [] : images;
  if (id === 'build') {
    const recent = Object.values(threads).reverse().find(thread => thread.mode === 'build');
    selectView(id, recent?.id || null, !recent);
  } else {
    selectView(id);
  }
  if (canReadImages()) setImages(chosen);
  if (id !== 'templates' && draft) promptInput.value = draft;
  syncComposer();
}

function modeAvailable(id) {
  if (id === 'video') return Boolean(modelState?.video);
  return !modes[id]?.limited || Boolean(modelState?.code);
}

function renderNavigation() {
  const nav = el('navigation');
  const pills = el('pills');
  nav.replaceChildren();
  pills.replaceChildren();
  const rows = [element('div', 'pill-row'), element('div', 'pill-row')];
  pills.append(...rows);
  for (const [id, item] of Object.entries(modes)) {
    if (!modeAvailable(id)) continue;
    const link = button(item.label, item.icon, 'nav-item', () => chooseFromNavigation(id));
    if (id === mode) link.setAttribute('aria-current', 'page');
    nav.append(link);
    const pill = button(item.short || item.label, item.icon, 'pill', () => {
      const draft = promptInput.value;
      const chosen = images;
      selectView(id);
      if (canReadImages()) setImages(chosen);
      if (id !== 'templates') promptInput.value = draft;
      syncComposer();
      el('pills').querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    });
    pill.setAttribute('aria-label', item.label);
    pill.setAttribute('aria-pressed', String(mode === id));
    rows[['chat', 'reason', 'build'].includes(id) ? 0 : 1].append(pill);
  }
  // Creative Studio is its own full page (/studio), not a composer mode, so it is a link.
  const studioLink = element('a', 'nav-item');
  studioLink.href = '/studio';
  studioLink.append(icon('video'), element('span', '', 'Creative Studio'));
  nav.append(studioLink);
  const history = el('recents');
  history.replaceChildren();
  for (const thread of Object.values(threads).filter(canOpenThread).reverse().slice(0, 30)) {
    const item = button(thread.title, thread.mode === 'image' ? 'image' : modes[thread.mode]?.icon, 'recent-item', () => selectView(thread.mode, thread.id));
    item.title = thread.title;
    if (activeId === thread.id) item.setAttribute('aria-current', 'page');
    history.append(item);
  }
}

function localArtwork(artwork) {
  const canvas = element('canvas', 'artwork');
  canvas.width = 800;
  canvas.height = 490;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Local landscape study for ' + artwork.title);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const hue = artwork.seed % 360;
  const sky = ctx.createLinearGradient(0, 0, 0, 480);
  sky.addColorStop(0, 'hsl(' + hue + ' 31% 35%)');
  sky.addColorStop(1, 'hsl(' + ((hue + 46) % 360) + ' 59% 76%)');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 800, 490);
  ctx.beginPath();
  ctx.fillStyle = '#fcdfab';
  ctx.arc(240 + artwork.seed % 350, 170, 48, 0, Math.PI * 2);
  ctx.fill();
  for (let layer = 0; layer < 4; layer++) {
    ctx.beginPath();
    ctx.moveTo(0, 490);
    for (let x = 0; x <= 800; x += 10) {
      const y = 260 + layer * 45 + Math.sin(x / (92 - layer * 13) + artwork.seed % 13 + layer) * (30 - layer * 4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(800, 490);
    ctx.fillStyle = 'hsl(' + ((hue + 150 + layer * 12) % 360) + ' 22% ' + (54 - layer * 10) + '%)';
    ctx.fill();
  }
  return canvas;
}

function copyButton(value, label) {
  const node = button('Copy', 'copy', 'text-button code-copy', () => copyText(value));
  node.setAttribute('aria-label', label);
  return node;
}

function addCodeCopy(text) {
  for (const block of text.querySelectorAll('pre')) {
    const code = block.querySelector('code');
    const value = (code || block).textContent.replace(/\n$/, '');
    if (!value.trim()) continue;
    const language = code?.className.match(/^language-([\w+#.-]{1,20})$/)?.[1] || 'Code';
    const frame = element('div', 'code-block');
    const heading = element('div', 'code-block-heading');
    heading.append(element('span', '', language), copyButton(value, 'Copy code'));
    block.replaceWith(frame);
    block.tabIndex = 0;
    frame.append(heading, block);
  }
}

function renderSteps(steps, copyable = false) {
  const labels = { write_file: 'Wrote file', web_search: 'Searched the web' };
  const list = element('ol', 'code-steps');
  list.setAttribute('aria-label', 'Commands and output');
  for (const step of steps) {
    const row = element('li', 'code-step');
    const heading = element('div', 'code-step-heading');
    const command = element('code', '', step.input);
    if (step.tool === 'run_command') command.prepend(element('span', 'code-prompt', '$ '));
    else heading.append(element('span', 'code-step-label', labels[step.tool]));
    heading.append(command);
    const status = step.running ? 'Running…' : Number.isInteger(step.exitCode)
      ? step.exitCode === 0 ? 'Done' : 'Exit code ' + step.exitCode : step.failed ? 'Failed' : 'Done';
    heading.append(element('span', 'code-status' + (step.failed ? ' failed' : ''), status));
    // Long commands and files are saved with a gap, so a copy of one would not run.
    const written = step.tool === 'write_file';
    const value = written && !step.failed ? step.output : step.tool === 'run_command' ? step.input : '';
    if (copyable && value && !value.includes('\n[…]\n')) {
      heading.append(copyButton(value, written ? 'Copy file' : 'Copy command'));
    }
    row.append(heading);
    if (step.output) {
      const output = element('pre', '', step.output);
      output.tabIndex = 0;
      row.append(output);
    }
    list.append(row);
  }
  return list;
}

function renderMessages(scroll) {
  const list = el('messages');
  const inner = element('div', 'messages-inner');
  const thread = threads[activeId];
  for (const turn of thread?.turns || []) {
    const message = element('article', 'message ' + turn.role);
    message.setAttribute('aria-label', turn.role === 'user' ? 'You' : 'Morphly');
    if (turn.role === 'user') {
      const shown = sentImages.get(turnKey(thread, turn));
      if (shown) {
        const row = element('div', 'sent-images');
        for (const url of shown) row.append(picture(url, 'Image you sent'));
        message.append(row);
      }
      message.append(element('p', 'user-text', shown && !turn.attachmentName?.startsWith('Editing: ') ? turn.prompt : turn.text));
      if (!busy && thread.mode !== 'image' && (turn.prompt || turn.text)) {
        message.append(button('Edit & resend', 'edit', 'text-button edit-message', () => {
          if (!editDraft) editDraft = { text: promptInput.value, attachment, images, enhancement, reattach: false };
          editDraft.continuing = false;
          editDraft.idea = false;
          setImages(shown || []);
          setEditPart(sentParts.get(turnKey(thread, turn)) || null);
          editDraft.reattach = /(?:^|, )\d image|\.\w+$/.test(turn.attachmentName || '');
          enhancement = null;
          promptInput.value = turn.prompt || turn.text;
          clearAttachment();
          showError('');
          syncComposer();
          promptInput.focus();
          promptInput.setSelectionRange(promptInput.value.length, promptInput.value.length);
        }));
      }
    } else if (turn.video) {
      renderVideoTurn(message, turn);
    } else {
      if (turn.steps?.length) message.append(renderSteps(turn.steps, true));
      const text = element('div', 'answer-text');
      text.innerHTML = formatAnswer(turn.text);
      addCodeCopy(text);
      if (turn.researchProfile) linkResearchCitations(text, turn.sources ?? []);
      if (turn.lead) {
        let lead = text.firstElementChild;
        if (lead?.tagName !== 'P') {
          lead = element('p');
          text.prepend(lead);
        }
        lead.prepend(element('strong', '', turn.lead), lead.childNodes.length ? ' ' : '');
      }
      message.append(text);
      if (turn.artifact && turn.example) message.append(element('p', 'message-note', 'You can regenerate the example with demo credits.'));
      if (turn.sources?.length) {
        const sources = element(turn.researchProfile ? 'ol' : 'ul', 'source-list');
        for (const source of turn.sources) {
          const row = element('li');
          const link = sourceLink(source, source.label, Boolean(turn.researchProfile));
          if (!link) continue;
          if (turn.researchProfile && Number.isInteger(source.citation)) row.value = source.citation;
          row.append(link);
          if (turn.researchProfile) {
            const details = [
              source.provider, source.publishedAt ? 'Published ' + source.publishedAt : '',
              source.evidence === 'search_excerpt' ? 'Search excerpt' : '',
              new URL(link.href).hostname.endsWith('.onion') ? 'Tor Browser required' : '',
            ].filter(Boolean);
            if (details.length) row.append(element('small', '', details.join(' · ')));
          }
          sources.append(row);
        }
        message.append(sources);
      }
      if (turn.researchProfile) message.append(element('p', 'message-note', researchStages.completed));
      if (turn.researchPartial) message.append(element('p', 'message-note', 'Some searches did not complete.'));
      const drawing = turn.artwork ? localArtwork(turn.artwork) : null;
      if (drawing) message.append(drawing);
      if (/^[0-9a-f-]{36}$/.test(turn.picture || '')) {
        const image = picture('/api/pictures/' + turn.picture, turn.drawing?.text || turn.prompt);
        image.className = 'artwork';
        image.loading = 'lazy';
        message.append(image);
      }
      if (typeof turn.imageUrl === 'string' && turn.imageUrl.startsWith('https://image.runpod.ai/')) {
        const imageLink = element('a');
        const image = element('img', 'artwork');
        image.src = turn.imageUrl;
        image.alt = turn.prompt;
        image.loading = 'lazy';
        image.referrerPolicy = 'no-referrer';
        imageLink.href = turn.imageUrl;
        imageLink.target = '_blank';
        imageLink.rel = 'noopener noreferrer';
        imageLink.append(image);
        message.append(imageLink);
      }
      if (turn.artifact && thread.mode === 'build' && needsBackend(turn.prompt || '')) {
        message.append(element('p', 'message-note', 'Login, saved data, bookings and online payments do not work on this site yet. Build makes the pages visitors see.'));
      }
      if (turn.artifact && !busy && thread.mode === 'build' && thread.turns.at(-1) === turn) message.append(renderSuggestions(turn.artifact));
      const actions = element('div', 'message-actions');
      actions.append(button('Copy', 'copy', 'text-button', () => copyText((turn.lead ? turn.lead + ' ' : '') + turn.text)));
      if (turn.truncated) {
        message.append(element('p', 'message-note', 'This reply reached the response length limit.'));
        if (!busy && thread.turns.at(-1) === turn) actions.append(button('Continue', null, 'text-button', () => {
          if (!editDraft) editDraft = { text: promptInput.value, attachment, images, enhancement };
          editDraft.continuing = true;
          editDraft.idea = false;
          enhancement = null;
          clearAttachment();
          promptInput.value = 'Continue my last answer from where it stopped. Avoid repeating earlier text.\n\n' +
            'End of the previous answer: ' + JSON.stringify(turn.text.slice(-800));
          showError('');
          syncComposer();
          promptInput.focus();
        }));
      }
      if (thread.mode !== 'image') actions.append(button('Regenerate', 'retry', 'text-button', () => {
        const question = thread.turns[thread.turns.indexOf(turn) - 1];
        const earlier = sentImages.get(turnKey(thread, question));
        const part = sentParts.get(turnKey(thread, question)) || null;
        if (question?.attachmentName?.startsWith('Editing: ') && !part) showError('Click the part in the preview again to change it.');
        else if (/(?:^|, )\d image/.test(question?.attachmentName || '') && !earlier) showError('Attach the image again to ask about it.');
        else submitRun(turn.prompt, null, earlier, part);
      }));
      if (turn.picture) actions.append(button('Download image', 'download', 'text-button', () => {
        const download = element('a');
        download.href = '/api/pictures/' + turn.picture;
        download.download = 'morphly-image.jpg';
        download.click();
      }));
      if (drawing) actions.append(button('Download PNG', 'download', 'text-button', () => {
        const download = element('a');
        download.download = 'morphly-demo.png';
        download.href = drawing.toDataURL();
        download.click();
      }));
      message.append(actions);
    }
    inner.append(message);
  }
  if (busy?.threadId === activeId) {
    if (busy.steps?.length) inner.append(renderSteps(busy.steps));
    if (busy.partial) inner.append(element('div', 'streaming-answer', busy.partial));
    else {
      const stage = researchStages[busy.researchStage];
      const pending = element('p', 'pending-message');
      const dots = element('span', 'typing-dots');
      dots.setAttribute('aria-hidden', 'true');
      dots.append(element('span'), element('span'), element('span'));
      pending.append(dots, element('span', stage ? '' : 'sr-only', stage || 'Morphly is replying'));
      inner.append(pending);
    }
  }
  list.replaceChildren(inner);
  if (scroll) list.scrollTop = list.scrollHeight;
}

function sourceLink(source, label, allowHttp) {
  let url;
  try { url = new URL(source?.url); } catch { return null; }
  if (!(url.protocol === 'https:' || allowHttp && url.protocol === 'http:') || url.username || url.password) return null;
  const link = element('a', '', label);
  link.href = url.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function linkResearchCitations(container, sources) {
  // Only links created from the backend's numbered source list count as citations.
  for (const link of container.querySelectorAll('a')) link.replaceWith(...link.childNodes);
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  for (let text = walker.nextNode(); text; text = walker.nextNode()) textNodes.push(text);
  for (const text of textNodes) {
    if (text.parentElement?.closest('pre, code') || !/\[\d+\]/.test(text.textContent)) continue;
    const replacement = document.createDocumentFragment();
    for (const part of text.textContent.split(/(\[\d+\])/)) {
      const reference = /^\[(\d+)\]$/.exec(part);
      const cited = reference && sources.find((source, index) => (source.citation ?? index + 1) === Number(reference[1]));
      const link = cited && sourceLink(cited, part, true);
      replacement.append(link || part);
    }
    text.replaceWith(replacement);
  }
}

function showProjectFile(path) {
  projectFile = path;
  const content = projectFiles.find(file => file.path === path)?.content ?? '';
  const image = typeof content === 'string' ? null : Object.values(sitePhotos).find(photo => photo.bytes === content);
  el('source-code').textContent = image ? '' : content;
  el('source-image').hidden = !image;
  if (image) el('source-image').src = image.url;
  el('copy-code').disabled = Boolean(image);
  let folder = '';
  el('file-list').replaceChildren(...projectFiles.flatMap(file => {
    const name = file.path.split('/').at(-1);
    const parent = file.path.slice(0, -name.length);
    const row = button(name, null, parent && 'nested', () => {
      showProjectFile(file.path);
      el('file-list').querySelector('[aria-current]').focus();
    });
    row.title = file.path;
    if (file.path === path) row.setAttribute('aria-current', 'true');
    const label = parent && parent !== folder ? [element('p', '', parent)] : [];
    folder = parent;
    return [...label, row];
  }));
}

// Fills the composer instead of sending, because each idea needs details from the owner.
function renderSuggestions(artifact) {
  const box = element('div', 'next-ideas');
  box.append(element('p', 'next-title', 'What should we add next?'));
  for (const [label, question, prompt] of buildSuggestions(artifact)) {
    const row = button(label, null, 'next-idea', () => {
      if (!editDraft) editDraft = { text: promptInput.value, attachment, images, enhancement };
      Object.assign(editDraft, { continuing: false, reattach: false, idea: true });
      enhancement = null;
      promptInput.value = prompt;
      setEditPart(null);
      showError('');
      syncComposer();
      moveToBlank(0);
    });
    row.append(element('small', '', question));
    box.append(row);
  }
  return box;
}

function moveToBlank(from) {
  const position = nextBlank(promptInput.value, from);
  if (position < 0) return false;
  promptInput.focus();
  promptInput.setSelectionRange(position, position);
  return true;
}

function canEditParts() {
  return liveMode && !modelState?.hosted && Boolean(currentArtifact) && previewTab === 'preview';
}

function setEditPart(part) {
  editPart = part;
  el('edit-tag').hidden = !part;
  el('edit-tag-label').textContent = part ? 'Editing: ' + part.label : '';
}

function previewDocument() {
  return el('preview-frame').contentDocument;
}

// The preview runs no scripts. A clear layer above it takes the clicks and scrolls the page underneath.
function setEditing(on) {
  editing = on;
  pickedElement = null;
  el('edit-toggle').setAttribute('aria-pressed', String(on));
  el('edit-toggle-label').textContent = on ? 'Done' : 'Edit';
  el('edit-layer').hidden = !on;
  el('edit-box').hidden = true;
  el('edit-hint').hidden = !on;
  el('edit-hint').textContent = on ? 'Click the part you want to change. Menu links still open pages.' : '';
  if (on) syncEditLayer();
}

function syncEditLayer() {
  const page = previewDocument()?.scrollingElement;
  if (!editing || !page) return;
  el('edit-spacer').style.height = page.scrollHeight + 'px';
  el('edit-layer').scrollTop = page.scrollTop;
}

function outlinePart(node) {
  const box = el('edit-box');
  const rect = node?.getBoundingClientRect();
  box.hidden = !rect?.width;
  if (box.hidden) return;
  for (const [name, value] of [['left', rect.left], ['top', rect.top], ['width', rect.width], ['height', rect.height]]) box.style[name] = value + 'px';
}

function partAt(x, y) {
  const area = el('edit-layer').getBoundingClientRect();
  const target = previewDocument()?.elementFromPoint(x - area.left, y - area.top);
  const holder = target?.closest('[data-edit]');
  if (!holder) return null;
  const pieces = [['photo', '.frame, .backdrop, img'], ['icon', '.badge'], ['button', 'a.button'], ['heading', 'h1, h2, h3, summary'], ['text', 'p, li, dt, dd, figcaption, blockquote']];
  for (const [piece, selector] of pieces) {
    const node = target.closest(selector);
    if (node && node !== holder && holder.contains(node)) return { target, holder, piece, node };
  }
  return { target, holder, node: holder };
}

function pickPart({ holder, piece, node }) {
  const part = partFromMark(currentArtifact, holder.dataset.edit, piece);
  if (!part) return;
  pickedElement = node;
  outlinePart(node);
  setEditPart(part);
  showError('');
  if (media.matches) {
    mobilePreview = false;
    render();
  }
  syncComposer();
  promptInput.focus();
}

async function loadPhotos(artifact, key) {
  const missing = Object.values(artifact.pictures ?? {}).filter(id => !sitePhotos[id]);
  if (!missing.length) return;
  loadingPhotos = true;
  await Promise.all(missing.map(async id => {
    try {
      const response = await fetch('/api/pictures/' + id, { signal: AbortSignal.timeout(20000) });
      const extension = { 'image/jpeg': 'jpg', 'image/webp': 'webp' }[response.headers.get('content-type')];
      if (!response.ok || !extension) return;
      const blob = await response.blob();
      const url = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      sitePhotos[id] = { url, extension, bytes: new Uint8Array(await blob.arrayBuffer()) };
    } catch { /* The page keeps its drawn artwork. */ }
  }));
  if (key !== renderedArtifact) return;
  loadingPhotos = false;
  showArtifact(artifact);
  renderPreview();
}

function showArtifact(artifact) {
  pickedElement = null;
  el('edit-box').hidden = true;
  el('preview-frame').srcdoc = artifact ? artifactHtml(artifact, sitePhotos) : '';
  projectFiles = artifact ? siteFiles(artifact, sitePhotos) : [];
  showProjectFile('index.html');
}

function renderPreview() {
  const build = mode === 'build' && (!!activeId || forceBuild);
  el('preview').hidden = !build;
  el('show-preview').hidden = !build;
  const artifactTurn = threads[activeId]?.turns.findLast(turn => turn.artifact);
  currentArtifact = build ? artifactTurn?.artifact || null : null;
  const key = JSON.stringify(currentArtifact);
  if (key !== renderedArtifact) {
    renderedArtifact = key;
    loadingPhotos = false;
    setEditPart(null);
    setEditing(false);
    showArtifact(currentArtifact);
    if (currentArtifact) void loadPhotos(currentArtifact, key);
  }
  const code = previewTab === 'code';
  el('preview-tab').setAttribute('aria-pressed', String(!code));
  el('code-tab').setAttribute('aria-pressed', String(code));
  el('preview-stage').hidden = !currentArtifact || code;
  el('edit-toggle').hidden = !canEditParts();
  if (editing && !canEditParts()) setEditing(false);
  el('preview-browser').hidden = !currentArtifact || code;
  el('preview-empty').hidden = !!currentArtifact;
  el('copy-code').hidden = !currentArtifact || !code;
  el('download-site').disabled = !currentArtifact || loadingPhotos;
  el('code-tab').disabled = !currentArtifact;
  el('code-output').hidden = !currentArtifact || !code;
}

function render(scroll = false) {
  const workspace = el('workspace');
  const templateMode = mode === 'templates';
  const build = mode === 'build' && (!!activeId || forceBuild);
  workspace.classList.toggle('is-build', build);
  workspace.classList.toggle('is-home', !activeId && !build && !templateMode);
  workspace.classList.toggle('is-templates', templateMode);
  workspace.classList.toggle('show-preview', build && mobilePreview);
  el('composer-wrap').hidden = templateMode || mode === 'image';
  el('messages').hidden = templateMode;
  el('template-library').hidden = !templateMode;
  el('mode-heading').textContent = mode === 'image' ? 'Saved images' : modes[mode].label;
  renderNavigation();
  renderMessages(scroll);
  renderPreview();
  syncComposer();
}

function syncComposer() {
  const hasText = !!promptInput.value.trim();
  if (enhancement && enhancement.after !== promptInput.value) enhancement = null;
  const lines = promptInput.value.split('\n').length;
  // A suggested prompt shows all its blanks at once.
  promptInput.rows = editDraft?.idea ? Math.min(13, lines + 3) : Math.min(5, Math.max(2, lines));
  el('enhance-prompt-label').textContent = enhancement ? 'Undo enhancement' : 'Enhance prompt';
  el('enhance-prompt').title = enhancement ? 'Restore your original draft' : 'Refine the draft in the composer';
  el('enhance-prompt').disabled = !hasText || Boolean(busy);
  el('edit-status').hidden = !editDraft;
  promptInput.placeholder = editPart ? 'What should change here?' : modes[mode]?.placeholder || 'Ask anything';
  el('edit-status-text').textContent = editDraft?.idea ? 'Fill in your details, then send. Blank lines are left out.' : editDraft?.continuing ? 'Send to continue the previous answer.'
    : editDraft?.reattach && !attachment && !images.length ? 'Send this revision as a new turn. Reattach the file if needed.'
      : 'Send this revision as a new turn.';
  const ownRun = busy?.threadId === activeId;
  const ready = modelIsReady();
  const profiles = modelState?.researchProfiles ?? localResearchProfiles ?? ['web'];
  const profileSelect = el('research-profile');
  if (profiles.length && !profiles.includes(researchProfile)) researchProfile = profiles[0];
  profileSelect.value = researchProfile;
  const featureAvailable = modeAvailable(mode)
    && (mode !== 'research' || ((!liveMode || modelState?.research) && profiles.includes(researchProfile)))
    && (mode !== 'video' || Boolean(modelState?.video));
  el('research-options').hidden = mode !== 'research';
  el('studio-options').hidden = mode !== 'video';
  profileSelect.disabled = Boolean(busy) || !profiles.length;
  for (const option of profileSelect.options) option.disabled = !profiles.includes(option.value);
  el('research-mode-note').textContent = researchProfile === 'tor'
    ? 'Searches reviewed public onion sources. Open citations in Tor Browser.' : '';
  // Creative Studio is independent of the keep-warm text model, so it hides the Start-model panel.
  el('model-panel').hidden = !liveMode || mode === 'video';
  const readsImages = canReadImages();
  el('attach').hidden = liveMode && !readsImages;
  el('attachment').accept = liveMode ? 'image/jpeg,image/png,image/webp' : '.txt,.md,.csv,.json,.log,text/plain';
  const studio = mode === 'video';
  el('attach').disabled = Boolean(busy) || preparingImages || (studio && images.length >= 1);
  el('attach').title = studio ? 'Add a start image' : liveMode ? 'Add up to three images' : 'Attach a text file';
  el('attach-label').textContent = studio ? 'Start image' : liveMode ? 'Add image' : 'Attach file';
  if (el('attach-icon').dataset.icon !== (liveMode ? 'image' : 'paperclip')) paintIcon(el('attach-icon'), liveMode ? 'image' : 'paperclip');
  el('template-images').hidden = !readsImages;
  if (liveMode) syncModelPanel(ready, featureAvailable);
  syncStudioOptions();
  // The studio needs a start image but not the keep-warm text model; other live modes need the model ready.
  const studioMissingImage = studio && images.length !== 1;
  const modelBlocked = liveMode && !studio && !ready;
  el('send').hidden = ownRun;
  el('send').disabled = !hasText || preparingImages || !!busy || !walletState || !featureAvailable || modelBlocked || studioMissingImage;
  el('cancel-run').hidden = !ownRun || Boolean(modelState?.hosted);
  el('cancel-run').disabled = !busy?.jobId;
  const hold = studio ? videoCredits(studioVideoModel, studioResolution, studioDuration, modelState?.video?.creditPrice)
    : modelState?.hosted ? selectedQuality?.reserves[mode] : modelState?.holds?.[mode] ?? modes[mode]?.reserve;
  const showCost = hold && (studio ? images.length === 1 : hasText);
  el('composer-cost').textContent = showCost ? (modelState?.hosted ? 'Reserves up to ' : 'Up to ') + hold + ' credits' : '';
}

const resolutionLabels = { '540p': '540p', '720p': '720p · HD', '1080p': '1080p · Full HD', '4K': '4K · Ultra HD' };

function syncStudioOptions() {
  if (mode !== 'video') return;
  const options = modelState?.video || { resolutions: videoResolutions, durations: videoDurations };
  const resolution = el('studio-resolution');
  const duration = el('studio-duration');
  if (!resolution.options.length) {
    for (const value of options.resolutions) resolution.append(optionNode(value, resolutionLabels[value] || value));
    for (const value of options.durations) duration.append(optionNode(String(value), value + ' seconds'));
  }
  if (!options.resolutions.includes(studioResolution)) studioResolution = options.resolutions[0];
  if (!options.durations.includes(studioDuration)) studioDuration = options.durations[0];
  resolution.value = studioResolution;
  duration.value = String(studioDuration);
  el('studio-audio').checked = studioAudio;
  resolution.disabled = duration.disabled = el('studio-audio').disabled = Boolean(busy);
}

function optionNode(value, label) {
  const node = element('option', '', label);
  node.value = value;
  return node;
}

function modelIsReady() {
  return modelState?.state === 'ready' && (modelState.hosted || Date.parse(modelState.activeUntil) > Date.now());
}

function syncModelPanel(ready, featureAvailable) {
  const start = el('start-model');
  const minutes = modelState?.idleMinutes || 15;
  const hosted = Boolean(modelState?.hosted);
  const starting = Boolean(!hosted && account && modelState?.available && !ready && modelState.state !== 'review' &&
    (activationBusy || modelState.state === 'starting'));
  let detail = 'Log in to start Morphly.';
  let label = 'Log in';
  let hideButton = false;
  if (account && !modelState?.available) {
    detail = 'The live model is temporarily unavailable.';
    hideButton = true;
  } else if (modelState?.state === 'review') {
    detail = 'The model start is under review. Your credits are still reserved.';
    hideButton = true;
  } else if (starting) {
    detail = 'Starting the model. Loading can take several minutes.';
    label = activationBusy ? 'Starting…' : 'Check status';
  } else if (ready) {
    const remaining = Math.max(1, Math.ceil((Date.parse(modelState.activeUntil) - Date.now()) / 60000));
    detail = hosted ? 'Usage is billed by token.' : busy ? 'Model active'
      : 'Model active · Sleeps in ' + remaining + ' min if idle.';
    if (!featureAvailable) detail += ' ' + modes[mode].label + ' is currently unavailable.';
    hideButton = true;
  } else if (account) {
    detail = modelState.failure || 'The model sleeps after ' + minutes + ' minutes of inactivity.';
    label = 'Start model · ' + modelState.cost + ' credits';
    if (walletState && walletState.available < modelState.cost) detail += ' Add credits to start.';
  }
  if (el('model-activity').textContent !== detail) el('model-activity').textContent = detail;
  el('model-spinner').hidden = !starting;
  el('model-feedback').hidden = hosted && ready && featureAvailable;
  el('quality-control').hidden = !hosted || !modelState.available;
  el('quality-slider').disabled = Boolean(busy);
  start.textContent = label;
  start.hidden = hideButton;
  start.disabled = activationBusy || Boolean(busy) || Boolean(account && modelState?.state !== 'starting' &&
    (!walletState || walletState.available < modelState?.cost));
}

function showError(message) {
  // The composer is hidden while templates are open.
  for (const [id, shown] of [['form-error', mode !== 'templates'], ['template-error', mode === 'templates']]) {
    el(id).textContent = shown ? message : '';
    el(id).hidden = !shown || !message;
  }
}

function applyWallet(data) {
  walletState = data;
  const adjustment = el('wallet-referral-adjustment');
  adjustment.hidden = !data.owed;
  adjustment.textContent = data.owed ? number.format(data.owed) + ' credits from reversed referral rewards will be deducted from future credits.' : '';
  el('sidebar-balance').textContent = number.format(data.available) + ' credits';
  el('wallet-fill').style.width = Math.min(100, data.available / 80) + '%';
  const totals = el('wallet-totals');
  totals.replaceChildren();
  for (const [label, value] of [['Available', data.available], ['Reserved', data.reserved], ['Spent', data.spent]]) {
    const cell = element('div', 'wallet-total');
    cell.append(element('span', '', label), element('strong', '', number.format(value)));
    totals.append(cell);
  }
  const ledger = el('ledger');
  ledger.replaceChildren();
  const titles = { grant: liveMode ? 'Credit grant' : 'Demo credit grant', admin_grant: 'Credits granted',
    referral_reward: 'Referral reward', referral_reversal: 'Referral reward reversed',
    reserve: 'Reserved', charge: 'Charged', refund: 'Returned', purchase: 'Purchased' };
  for (const entry of data.ledger) {
    const row = element('div', 'ledger-row');
    const description = element('div');
    const timestamp = new Date(entry.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    const activity = entry.purpose === 'activation' ? 'Model activation'
      : entry.mode === 'image' ? 'Image generation' : modes[entry.mode]?.label;
    description.append(element('strong', '', titles[entry.kind]), element('small', '', [activity, timestamp].filter(Boolean).join(' · ')));
    const value = (entry.delta > 0 ? '+' : entry.delta < 0 ? '−' : '') + number.format(entry.credits) + ' credits';
    row.append(description, element('span', '', value));
    ledger.append(row);
  }
  syncComposer();
}

function browserWallet(job) {
  const initial = {
    available: 8000, reserved: 0, spent: 0,
    ledger: [{ kind: 'grant', credits: 8000, delta: 8000, createdAt: new Date().toISOString() }],
    receipts: [],
  };
  const wallet = readStorage(localStorage, 'morphly-browser-wallet-v1', initial);
  if (job && !wallet.receipts.includes(job.id)) {
    const createdAt = new Date().toISOString();
    wallet.available = Math.max(0, wallet.available - job.charged);
    wallet.spent += job.charged;
    wallet.receipts.unshift(job.id);
    const entry = { mode: job.mode, createdAt };
    wallet.ledger.unshift(
      { ...entry, kind: 'refund', credits: job.reserved - job.charged, delta: job.reserved - job.charged },
      { ...entry, kind: 'charge', credits: job.charged, delta: 0 },
      { ...entry, kind: 'reserve', credits: job.reserved, delta: -job.reserved },
    );
    wallet.receipts = wallet.receipts.slice(0, 60);
    wallet.ledger = wallet.ledger.slice(0, 50);
    writeStorage(localStorage, 'morphly-browser-wallet-v1', wallet);
  }
  return wallet;
}

async function api(path, body) {
  const options = { signal: AbortSignal.timeout(path === 'jobs' ? (modelState?.hosted ? 58000 : 25000) : 12000) };
  const headers = {};
  if (/^(jobs|model|credits|memory|referrals|feedback)(?:\/|$)/.test(path)) headers['X-Morphly-Workspace'] = account?.id || 'guest';
  if (body) {
    options.method = 'POST';
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  options.headers = headers;
  const response = await fetch('/api/' + path, options);
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
  if (path === 'session?wallet=1' && (account?.id || null) !== (result.account?.id || null)) {
    refreshAfterAuth();
    throw new Error('Session changed.');
  }
  if (result.live !== undefined) liveMode = result.live;
  if (result.model) modelState = result.model;
  if (Object.hasOwn(result, 'pack')) paymentPack = result.pack;
  if (Object.hasOwn(result, 'topUp')) paymentTopUp = result.topUp;
  if (result.wallet) applyWallet(result.wallet);
  else if (result.browserWallet) applyWallet(browserWallet(result.job));
  return result;
}

function pause(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function withRetry(action) {
  for (let attempt = 0; ; attempt++) {
    try { return await action(); }
    catch (error) {
      if (attempt === 2 || (error.status && error.status < 500)) throw error;
      await pause(350 * (attempt + 1));
    }
  }
}

async function followActivation(jobId) {
  let result;
  do {
    result = await withRetry(() => api('jobs/' + jobId));
    if (result.job.status === 'pending') await pause(2500);
  } while (result.job.status === 'pending');
  if (result.job.status === 'failed' || result.job.status === 'cancelled') {
    showError(result.job.output?.error || 'The model did not start. Your activation credits were returned.');
  } else if (result.job.status === 'complete' && !modelIsReady()) {
    showError('The earlier start finished and the model has since gone to sleep.');
  }
}

async function startModel() {
  if (!account) { showAuth('login'); return; }
  if (!modelState?.available || activationBusy || busy || modelIsReady()) return;
  activationBusy = true;
  showError('');
  syncComposer();
  try {
    if (!modelState.job) {
      const request = { requestId: crypto.randomUUID(), cost: modelState.cost };
      await withRetry(() => api('model/start', request));
    }
    if (modelState.job?.status === 'pending') await followActivation(modelState.job.id);
  } catch (error) {
    showError(error.status ? error.message : 'Connection interrupted. Check the model status to resume.');
  } finally {
    activationBusy = false;
    syncComposer();
  }
}

async function runJob(run) {
  const pollingDeadline = Date.now() + 17 * 60_000;
  try {
    let response = run.jobId
      ? await withRetry(() => api('jobs/' + run.jobId))
      : await withRetry(() => api('jobs', run.request));
    run.jobId = response.job.id;
    run.partial = response.job.partial || '';
    run.steps = response.job.steps;
    run.researchStage = response.job.researchStage || run.researchStage;
    setBusy(run);
    renderMessages(true);
    syncComposer();
    while (response.job.status === 'pending') {
      if (run.request.mode === 'research' && Date.now() >= pollingDeadline) {
        showError('Research status took too long. Reload Morphly to check this run.');
        return;
      }
      await pause(response.job.streaming ? 650 : previewModel || modelState?.hosted ? 2200 : 260);
      response = await withRetry(() => api('jobs/' + run.jobId));
      const stages = Object.keys(researchStages);
      if (stages.indexOf(response.job.researchStage) > stages.indexOf(run.researchStage)) {
        run.researchStage = response.job.researchStage;
        if (activeId === run.threadId) renderMessages(true);
      }
      if (response.job.steps && JSON.stringify(response.job.steps) !== JSON.stringify(run.steps)) {
        run.steps = response.job.steps;
        if (activeId === run.threadId) renderMessages(true);
      }
      if (response.job.status === 'pending' && response.job.partial && response.job.partial !== run.partial) {
        run.partial = response.job.partial;
        if (activeId === run.threadId) renderMessages(true);
      }
    }
    const { job } = response;
    const thread = threads[run.threadId];
    if (job.status === 'complete' && thread) {
      thread.turns.push({ ...job.output, role: 'assistant', prompt: run.request.prompt, provider: job.provider });
      saveThreads();
      // The next change applies to the new picture, not to the original upload.
      if (job.output.picture && activeId === run.threadId) setImages([]);
    } else if (thread) {
      const text = job.status === 'review' ? 'The provider has yet to confirm the outcome. The credit hold is under review.'
        : job.status === 'cancelled' ? 'Run cancelled. Your reserved credits were returned.'
          : job.output?.error || (job.provider === 'runpod'
            || job.provider === 'experiential' ? 'The model could not finish this request. Your reserved credits were returned.'
            : 'The demo run ended early. Your reserved credits were returned.');
      thread.turns.push({ role: 'assistant', prompt: run.request.prompt, text, steps: job.output?.steps,
        researchFailed: job.researchStage === 'failed' || run.researchStage === 'failed' });
      saveThreads();
    }
    setBusy(null);
    render(true);
  } catch (error) {
    if (error.status && error.status < 500) {
      setBusy(null);
      if (!run.jobId && activeId === run.threadId) {
        const turns = threads[run.threadId]?.turns;
        if (turns?.at(-1)?.role === 'user') {
          sentImages.delete(turnKey(threads[run.threadId], turns.at(-1)));
          sentParts.delete(turnKey(threads[run.threadId], turns.at(-1)));
          turns.pop();
        }
        if (!promptInput.value) promptInput.value = run.request.prompt;
        if (run.request.edit) setEditPart(run.request.edit);
        saveThreads();
      }
      showError(error.message);
      render(true);
    } else {
      showError('Connection interrupted. Reload Morphly to resume this run.');
    }
  }
}

function submitRun(text, file = null, photos = null, part = null) {
  const clean = text?.trim();
  const studio = mode === 'video';
  if (!clean || busy || preparingImages || !walletState || !modes[mode]?.model || !modeAvailable(mode)
    || (liveMode && !studio && !modelIsReady())) return;
  if (studio && (!modelState?.video || (photos || images).length !== 1)) return;
  const profiles = modelState?.researchProfiles ?? localResearchProfiles ?? ['web'];
  if (mode === 'research' && ((liveMode && !modelState.research) || !profiles.includes(researchProfile))) return;
  const hold = studio ? videoCredits(studioVideoModel, studioResolution, studioDuration, modelState?.video?.creditPrice)
    : modelState?.hosted ? selectedQuality?.reserves[mode] : modelState?.holds?.[mode] ?? modes[mode].reserve;
  if (modelState?.hosted && !hold) return;
  if (walletState.available < hold) {
    showError('You need ' + hold + ' available credits for this run.');
    return;
  }
  showError('');
  const requestId = crypto.randomUUID();
  if (!threads[activeId]) {
    activeId = crypto.randomUUID();
    threads[activeId] = { id: activeId, mode, title: clean.slice(0, 130), turns: [] };
  }
  userChoseView = true;
  rememberView();
  photos = photos?.length && canReadImages() ? photos : null;
  part = part && mode === 'build' && currentArtifact ? part : null;
  const label = [part && 'Editing: ' + part.label, photos && (photos.length === 1 ? '1 image' : photos.length + ' images'), file?.name]
    .filter(Boolean).join(', ') || undefined;
  threads[activeId].turns.push({ role: 'user', prompt: clean, attachmentName: label,
    text: clean + (label ? '\n' + label : '') });
  if (photos) sentImages.set(turnKey(threads[activeId], threads[activeId].turns.at(-1)), photos);
  if (part) sentParts.set(turnKey(threads[activeId], threads[activeId].turns.at(-1)), part);
  saveThreads();
  const run = { threadId: activeId, request: { requestId, mode, prompt: clean, attachment: file, threadId: activeId,
    ...(photos && { images: photos }), ...(part && { edit: part }),
    ...(studio && { resolution: studioResolution, duration: studioDuration, audio: studioAudio }), ...(liveMode && { maxCredits: hold }) } };
  if (mode === 'research') {
    run.request.researchProfile = researchProfile;
    if (localResearchProfiles || modelState?.researchProfiles?.includes('deep')) run.researchStage = 'preparing';
  }
  if (modelState?.hosted) run.request.quality = selectedQuality.id;
  setBusy(run);
  editDraft = null;
  promptInput.value = '';
  clearAttachment();
  // The images stay attached so follow-up questions can use them.
  setImages(photos || images, Boolean(photos));
  setEditPart(null);
  setEditing(false);
  render(true);
  void runJob(run);
}

function canReadImages() {
  if (mode === 'video') return liveMode && Boolean(modelState?.video);
  return liveMode && Boolean(modelState?.vision) && mode !== 'image';
}

function turnKey(thread, turn) {
  return thread.id + ':' + thread.turns.indexOf(turn);
}

function picture(url, alt) {
  const image = element('img');
  image.src = url;
  image.alt = alt;
  return image;
}

function renderVideoTurn(message, turn) {
  const frame = element('figure', 'studio-result');
  const video = element('video', 'studio-video');
  video.src = turn.video;
  video.controls = true;
  video.playsInline = true;
  video.preload = 'metadata';
  if (turn.cover) video.poster = turn.cover;
  frame.append(video);
  message.append(frame);
  if (turn.expires) {
    message.append(element('p', 'message-note', 'This video link is temporary — download it within 24 hours to keep it.'));
  }
  const actions = element('div', 'message-actions');
  actions.append(button('Download video', 'download', 'text-button', () => {
    const download = element('a');
    download.href = turn.video;
    download.download = 'morphly-video.mp4';
    download.target = '_blank';
    download.rel = 'noopener noreferrer';
    download.click();
  }));
  message.append(actions);
}

function setImages(next, kept = false) {
  images = next;
  const list = mode === 'templates' ? el('template-chips') : el('image-chips');
  const chips = images.map((url, index) => {
    const chip = element('div', 'image-chip');
    const remove = button('', 'close', 'icon-button', () => {
      setImages(images.filter((_, position) => position !== index), kept);
      syncComposer();
      (mode === 'templates' ? el('template-attach') : promptInput).focus();
    });
    remove.setAttribute('aria-label', 'Remove image ' + (index + 1));
    chip.append(picture(url, 'Attached image ' + (index + 1)), remove);
    return chip;
  });
  if (kept && images.length) chips.push(element('span', '', 'Kept for follow-up questions'));
  for (const node of [el('image-chips'), el('template-chips')]) {
    node.replaceChildren(...(node === list ? chips : []));
    node.hidden = node !== list || !images.length;
  }
}

async function addImages(files) {
  if (busy || preparingImages) return;
  const thread = activeId;
  const currentMode = mode;
  const room = (mode === 'video' ? 1 : maxImages) - images.length;
  showError(files.length > room ? (mode === 'video' ? 'Creative Studio animates one image.' : 'You can attach up to three images.') : '');
  preparingImages = true;
  syncComposer();
  for (const file of files.slice(0, Math.max(0, room))) {
    try {
      const url = await prepareImage(file);
      // The user may have moved to another conversation while the image was prepared.
      if (thread !== activeId || currentMode !== mode) break;
      setImages([...images, url]);
    } catch (error) { showError(error.message); }
  }
  preparingImages = false;
  syncComposer();
}

function clearAttachment() {
  attachment = null;
  el('attachment').value = '';
  el('attachment-chip').hidden = true;
}

function showAttachment(file) {
  attachment = file;
  el('attachment-name').textContent = file.name;
  el('attachment-chip').hidden = false;
}

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    notify('Copied to clipboard');
  } catch {
    notify('Clipboard unavailable');
  }
}

function notify(message) {
  clearTimeout(toastTimer);
  el('toast').textContent = message;
  el('toast').hidden = false;
  toastTimer = setTimeout(() => { el('toast').hidden = true; }, 2300);
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  el('settings-theme').value = theme;
  paintIcon(el('theme'), theme === 'dark' ? 'sun' : 'moon');
  el('theme').setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  writeStorage(localStorage, 'morphly-theme-v1', theme);
}

function setQuality(id, remember = true) {
  const tiers = modelState?.qualities || [];
  const index = tiers.findIndex(tier => tier.id === id);
  if (index < 0) return;
  selectedQuality = tiers[index];
  const slider = el('quality-slider');
  slider.value = String(index);
  slider.setAttribute('aria-valuetext', selectedQuality.label);
  el('quality-value').textContent = selectedQuality.label;
  el('settings-quality').value = selectedQuality.id;
  if (remember) writeStorage(localStorage, 'morphly-response-quality-v1', selectedQuality.id);
  syncComposer();
}

function applyProfileName(name) {
  const initial = name.charAt(0).toUpperCase();
  for (const target of ['profile-avatar', 'account-avatar', 'menu-avatar']) el(target).textContent = initial;
  el('profile-name').textContent = name;
  el('menu-name').textContent = name;
  el('profile-display-name').value = name;
}

function loadWorkspace(session) {
  authLinks = session.authLinks === true;
  editDraft = null;
  setImages([]);
  sentImages.clear();
  account = session.account;
  liveMode = Boolean(session.live);
  modelState = session.model || null;
  localResearchProfiles = session.researchProfiles || null;
  const tiers = modelState?.qualities || [];
  const preferred = readStorage(localStorage, 'morphly-response-quality-v1', null);
  el('quality-slider').max = String(Math.max(0, tiers.length - 1));
  el('settings-quality').hidden = tiers.length === 0;
  el('settings-quality-label').hidden = tiers.length === 0;
  el('settings-quality').replaceChildren(...tiers.map(tier => {
    const option = element('option', '', tier.label);
    option.value = tier.id;
    return option;
  }));
  paymentPack = session.pack || null;
  paymentTopUp = session.topUp || null;
  previewModel = session.provider === 'runpod' ? session.modelName : null;
  el('open-memory').hidden = !session.memoryAvailable;
  el('menu-feedback').hidden = !liveMode || !account;
  el('wallet-kind').textContent = liveMode ? 'Live' : 'Demo';
  el('wallet-description').textContent = liveMode ? 'Live credits and recent usage' : 'Demo credits and recent usage';
  el('guest-actions').hidden = Boolean(account) || session.authAvailable === false;
  el('account').hidden = !account;
  if (account) {
    threads = session.history.threads;
    const pending = session.history.pendingRun;
    busy = pending && canOpenThread(threads[pending.threadId]) ? pending : null;
    activeId = busy?.threadId || (media.matches ? null : Object.values(threads).findLast(canOpenThread)?.id ?? null);
    applyProfileName(readStorage(localStorage, 'morphly-profile-name:' + account.id, null) ||
      readStorage(localStorage, 'morphly-account-name:' + account.id, null) || account.email.split('@')[0]);
    el('profile-caption').textContent = 'My workspace';
    el('account-email').textContent = account.email;
    el('greeting').textContent = 'Welcome back';
    userChoseView = true;
  } else if (liveMode) {
    threads = {};
    busy = null;
    activeId = null;
    walletState = null;
    userChoseView = true;
    el('profile-name').textContent = 'Guest';
    el('profile-caption').textContent = 'Log in or sign up';
    el('greeting').textContent = 'Welcome to Morphly';
    el('sidebar-balance').textContent = 'Log in to view credits';
  } else {
    el('profile-name').textContent = 'Demo';
    el('profile-caption').textContent = 'Local workspace';
    el('greeting').textContent = 'Good morning, Demo';
    threads = readStorage(localStorage, 'morphly-threads-v1', { northwind: sample });
    busy = readStorage(sessionStorage, 'morphly-run-v1', null);
    activeId = readStorage(localStorage, 'morphly-active-v1', undefined);
    userChoseView = activeId !== undefined;
    if (activeId === undefined) activeId = media.matches ? null : 'northwind';
    if (busy && !canOpenThread(threads[busy.threadId])) setBusy(null);
  }
  if (!canOpenThread(threads[activeId])) activeId = null;
  mode = activeId ? threads[activeId].mode : 'chat';
  // Guests keep a limited mode in the link until they log in.
  if (requestedMode && !modeAvailable(requestedMode) && (account || !liveMode)) requestedMode = null;
  if (requestedMode && modeAvailable(requestedMode) && !busy) {
    activeId = null;
    mode = requestedMode;
    userChoseView = true;
    if (account || !liveMode) {
      const url = new URL(location.href);
      url.searchParams.delete('mode');
      history.replaceState(null, '', url);
      requestedMode = null;
    }
  }
  selectedQuality = null;
  setQuality(tiers.some(tier => tier.id === preferred) ? preferred : modelState?.defaultQuality, false);
  render(true);
}

async function updateMemories(change) {
  const error = el('memory-error');
  error.hidden = true;
  el('save-memory').disabled = true;
  try {
    const result = await api('memory', change);
    const rows = result.memories.map(memory => {
      const row = element('div');
      const remove = button('Remove', null, 'text-button', () => { void updateMemories({ remove: memory.id }); });
      row.append(element('span', null, memory.content), remove);
      return row;
    });
    el('memory-list').replaceChildren(...rows);
    if (change?.content) el('memory-input').value = '';
  } catch (failure) {
    error.textContent = failure.message || 'Could not update memory.';
    error.hidden = false;
  } finally {
    el('save-memory').disabled = false;
  }
}

function setAuthError(message) {
  el('auth-error').textContent = message;
  el('auth-error').hidden = !message;
}

function setPasswordVisible(visible) {
  el('auth-password').type = visible ? 'text' : 'password';
  el('toggle-password').textContent = visible ? 'Hide' : 'Show';
  el('toggle-password').setAttribute('aria-pressed', String(visible));
  el('toggle-password').setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
}

function setAuthStatus(message) {
  el('auth-status').textContent = message;
  el('auth-status').hidden = !message;
}

function setAuthBusy(value) {
  authBusy = value;
  for (const id of ['auth-submit', 'auth-switch', 'auth-google', 'auth-forgot', 'auth-close']) el(id).disabled = value;
}

const accountForms = {
  login: { title: 'Log in', detail: 'Open your Morphly workspace.', submit: 'Log in', switchLabel: 'New to Morphly?', next: 'Sign up' },
  signup: { title: 'Create an account', detail: 'Set up your Morphly workspace.', submit: 'Create account', switchLabel: 'Already have an account?', next: 'Log in' },
  forgot: { title: 'Forgot password?', detail: 'Enter the email address you use for Morphly.', submit: 'Send reset link', next: 'Back to log in' },
  reset: { title: 'Choose a new password', detail: 'Enter and confirm your new password.', submit: 'Save new password', next: 'Back to log in' },
};

function showAuth(nextMode) {
  authMode = nextMode;
  const signup = nextMode === 'signup';
  const login = nextMode === 'login';
  const reset = nextMode === 'reset';
  const addingPassword = signup || reset;
  const password = el('auth-password');
  const form = accountForms[nextMode];
  el('auth-title').textContent = form.title;
  el('auth-detail').textContent = signup && liveMode ? 'Eligible new accounts receive 100 free credits.' : form.detail;
  el('auth-submit').textContent = form.submit;
  el('auth-switch-label').textContent = form.switchLabel || '';
  el('auth-switch').textContent = form.next;
  el('auth-google').hidden = !authLinks || !(login || signup);
  el('auth-forgot').hidden = !authLinks || !login;
  el('password-hint').hidden = !addingPassword;
  for (const [id, visible] of Object.entries({ name: signup, email: !reset, password: nextMode !== 'forgot', confirm: addingPassword })) {
    const field = el('auth-' + id);
    field.disabled = !visible;
    field.required = visible;
    el('auth-' + id + '-field').hidden = !visible;
  }
  password.autocomplete = addingPassword ? 'new-password' : 'current-password';
  el('auth-email').autocomplete = signup || nextMode === 'forgot' ? 'email' : 'username';
  password.setAttribute('aria-describedby', addingPassword ? 'password-hint' : 'auth-error');
  password.minLength = addingPassword ? 12 : 1;
  password.maxLength = addingPassword ? 72 : 128;
  password.value = '';
  el('auth-confirm').value = '';
  setPasswordVisible(false);
  setAuthError('');
  setAuthStatus('');
  if (!el('auth-dialog').open) el('auth-dialog').showModal();
  el(signup ? 'auth-name' : reset ? 'auth-password' : 'auth-email').focus();
}

function refreshAfterAuth(destination) {
  writeStorage(localStorage, 'morphly-auth-refresh', crypto.randomUUID());
  if (destination) location.assign(destination);
  else location.reload();
}

function formatMoney(amountMinor, currency, preset = false) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency', currency, currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: preset && amountMinor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

function selectedTopUp() {
  return paymentPack || quoteTopUp(paymentTopUp || topUpExample, parseTopUpAmount(el('topup-amount').value));
}

function syncTopUpQuote() {
  const quote = selectedTopUp();
  const policy = paymentTopUp || topUpExample;
  const buy = el('buy-credits');
  const status = el('wallet-checkout-status');
  const amount = el('topup-amount');
  const slider = el('topup-slider');
  const error = el('topup-error');
  const checkoutAvailable = Boolean(paymentTopUp || paymentPack);
  el('topup-price').textContent = quote ? formatMoney(quote.amountMinor, quote.currency) : '—';
  el('topup-credits').textContent = quote ? number.format(quote.credits) + ' credits' : 'Enter a valid amount';
  buy.disabled = checkoutBusy || !checkoutAvailable || !quote;
  buy.textContent = checkoutBusy ? 'Opening checkout…'
    : quote ? 'Add ' + number.format(quote.credits) + ' credits' : 'Add credits';
  status.hidden = false;
  status.textContent = checkoutAvailable ? 'Bachs shows any processing fee before payment.'
    : 'Amount preview. Checkout is disabled.';
  amount.disabled = checkoutBusy;
  slider.disabled = checkoutBusy;
  amount.setAttribute('aria-invalid', String(!quote));
  error.hidden = Boolean(quote);
  if (!quote) {
    const min = formatMoney(topUpCreditStops[0] * policy.minorPerCredit, policy.currency);
    const max = formatMoney(topUpCreditStops.at(-1) * policy.minorPerCredit, policy.currency);
    const minor = parseTopUpAmount(amount.value);
    const price = formatMoney(policy.minorPerCredit, policy.currency);
    error.textContent = minor !== null && minor >= topUpCreditStops[0] * policy.minorPerCredit &&
      minor <= topUpCreditStops.at(-1) * policy.minorPerCredit
      ? 'Enter an amount in multiples of ' + price + ' per credit.'
      : 'Enter an amount from ' + min + ' to ' + max + '.';
  } else if (!paymentPack) {
    const upper = topUpCreditStops.findIndex(credits => credits >= quote.credits);
    if (upper <= 0) slider.value = '0';
    else {
      const lower = topUpCreditStops[upper - 1];
      slider.value = String((upper - 1) * 100 + Math.round((quote.credits - lower) * 100 / (topUpCreditStops[upper] - lower)));
    }
    slider.setAttribute('aria-valuetext', formatMoney(quote.amountMinor, quote.currency) + ', ' + number.format(quote.credits) + ' credits');
  }
  for (const preset of el('topup-presets').children) {
    preset.disabled = checkoutBusy;
    preset.setAttribute('aria-pressed', String(Number(preset.dataset.credits) === quote?.credits));
  }
}

function setTopUpCredits(credits) {
  const policy = paymentTopUp || topUpExample;
  el('topup-amount').value = (credits * policy.minorPerCredit / 100).toFixed(2);
  syncTopUpQuote();
}

function renderCheckout() {
  el('topup-panel').hidden = !liveMode && !paymentPack && !paymentTopUp;
  if (el('topup-panel').hidden) return;
  const policy = paymentTopUp || topUpExample;
  const identity = paymentPack ? paymentPack.id + ':' + paymentPack.amountMinor + ':' + paymentPack.credits
    : policy.currency + ':' + policy.minorPerCredit;
  if (renderedTopUp !== identity) {
    renderedTopUp = identity;
    el('topup-entry').hidden = Boolean(paymentPack);
    el('topup-picker').hidden = Boolean(paymentPack);
    el('topup-currency').textContent = policy.currency;
    el('topup-presets').replaceChildren(...topUpCreditStops.map(credits => {
      const price = formatMoney(credits * policy.minorPerCredit, policy.currency, true);
      const preset = button(price, null, '', () => setTopUpCredits(credits));
      preset.dataset.credits = String(credits);
      return preset;
    }));
    setTopUpCredits(topUpCreditStops[0]);
  } else {
    syncTopUpQuote();
  }
}

function openWallet(focusTopUp = false) {
  if (liveMode && !account) { showAuth('login'); return; }
  renderCheckout();
  el('wallet-dialog').showModal();
  if (focusTopUp && !el('topup-entry').hidden && !el('topup-panel').hidden) el('topup-amount').focus();
  void api('session?wallet=1').then(renderCheckout).catch(() => notify('Could not refresh the wallet'));
}

function toggleAccountMenu(anchor) {
  if (!account) {
    if (liveMode) showAuth('login');
    else openWallet();
    return;
  }
  const menu = el('account-menu');
  if (menu.matches(':popover-open')) {
    menu.hidePopover();
    return;
  }
  menu.dataset.anchor = anchor;
  menu.showPopover();
  el('menu-topup').focus();
}

function openAccountDialog(id) {
  el('account-menu').hidePopover();
  el(id).showModal();
}

function setWorkspacePet(visible) {
  el('workspace-pet').hidden = !visible;
  el('menu-pet').setAttribute('aria-pressed', String(visible));
  el('menu-pet-label').textContent = visible ? 'Hide pet' : 'Show pet';
  writeStorage(localStorage, 'morphly-pet-visible-v1', visible);
}

for (const node of document.querySelectorAll('[data-icon]')) paintIcon(node, node.dataset.icon);
for (const item of suggestions) el('suggestions').append(button(item.label, null, 'suggestion', () => startFrom(item)));
for (const item of templates) {
  const card = button(item.title, modes[item.mode].icon, 'template-card', () => startFrom(item));
  card.append(element('small', '', item.detail));
  el('template-grid').append(card);
}

el('menu').addEventListener('click', () => setDrawer(true));
el('close-menu').addEventListener('click', () => setDrawer(false, true));
el('scrim').addEventListener('click', () => setDrawer(false, true));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && drawerOpen && !document.querySelector('dialog[open]')) setDrawer(false, true);
});
media.addEventListener('change', () => {
  if (!userChoseView) {
    activeId = !media.matches && canOpenThread(threads.northwind) ? 'northwind' : null;
    mode = activeId ? threads[activeId].mode : 'chat';
  }
  setDrawer(false);
  render();
});
el('new-chat').addEventListener('click', () => {
  selectView('chat');
  if (!media.matches) promptInput.focus();
});
document.querySelector('.brand').addEventListener('click', event => {
  event.preventDefault();
  selectView('chat');
});
el('theme').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
el('settings-theme').addEventListener('change', event => setTheme(event.currentTarget.value));
el('login').addEventListener('click', () => showAuth('login'));
el('signup').addEventListener('click', () => showAuth('signup'));
el('account').addEventListener('click', () => toggleAccountMenu('top'));
el('sidebar-account').addEventListener('click', () => toggleAccountMenu('sidebar'));
el('account-menu').addEventListener('toggle', event => {
  const open = event.newState === 'open';
  const sidebar = event.currentTarget.dataset.anchor === 'sidebar';
  el('sidebar-account').setAttribute('aria-expanded', String(open && sidebar));
  el('account').setAttribute('aria-expanded', String(open && !sidebar));
});
el('menu-topup').addEventListener('click', () => {
  el('account-menu').hidePopover();
  openWallet(true);
});
el('menu-updates').addEventListener('click', () => openAccountDialog('updates-dialog'));
el('menu-profile').addEventListener('click', () => openAccountDialog('account-dialog'));
el('menu-settings').addEventListener('click', () => openAccountDialog('settings-dialog'));
el('menu-help').addEventListener('click', () => openAccountDialog('help-dialog'));
el('menu-feedback').addEventListener('click', () => {
  el('feedback-status').textContent = '';
  openAccountDialog('feedback-dialog');
});
el('feedback-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = el('feedback-submit');
  const status = el('feedback-status');
  submit.disabled = true;
  status.textContent = '';
  try {
    await api('feedback', { category: el('feedback-category').value, message: el('feedback-message').value });
    event.target.reset();
    el('feedback-dialog').close();
    notify('Feedback sent.');
  } catch (error) {
    status.textContent = error.status ? error.message : 'Could not send feedback. Try again.';
  } finally {
    submit.disabled = false;
  }
});
el('menu-pet').addEventListener('click', () => setWorkspacePet(el('workspace-pet').hidden));
el('menu-invite').addEventListener('click', async () => {
  const url = new URL('/', location.origin);
  const field = el('invite-url');
  const copy = el('copy-invite');
  const status = el('invite-status');
  const description = el('invite-description');
  description.textContent = 'Share your link with a friend.';
  field.value = liveMode ? '' : url.href;
  copy.disabled = liveMode;
  status.textContent = liveMode ? 'Getting your link…' : '';
  openAccountDialog('invite-dialog');
  if (!liveMode) return;
  try {
    const { code, rewardsEnabled } = await api('referrals/code');
    if (rewardsEnabled) {
      description.textContent = 'Earn 300 credits when a friend signs up through your link and completes their first eligible top-up. Reversed payments cancel the reward.';
    }
    url.searchParams.set('ref', code);
    field.value = url.href;
    copy.disabled = false;
    status.textContent = '';
  } catch {
    status.textContent = 'Could not get your link. Close and try again.';
  }
});
el('copy-invite').addEventListener('click', () => { void copyText(el('invite-url').value); });
el('profile-form').addEventListener('submit', event => {
  event.preventDefault();
  const name = el('profile-display-name').value.trim();
  if (!account || !name) return;
  writeStorage(localStorage, 'morphly-profile-name:' + account.id, name);
  applyProfileName(name);
  el('account-dialog').close();
});
el('help-wallet').addEventListener('click', () => {
  el('help-dialog').close();
  openWallet();
});
el('open-memory').addEventListener('click', () => {
  openAccountDialog('memory-dialog');
  void updateMemories();
});
el('memory-form').addEventListener('submit', event => {
  event.preventDefault();
  void updateMemories({ content: el('memory-input').value });
});
el('auth-switch').addEventListener('click', () => showAuth(authMode === 'login' ? 'signup' : 'login'));
el('auth-forgot').addEventListener('click', () => showAuth('forgot'));
el('auth-google').addEventListener('click', async () => {
  if (authBusy) return;
  setAuthBusy(true);
  setAuthError('');
  try {
    const result = await api('auth/google', referral ? { referral } : {});
    location.assign(result.destination);
  } catch (error) {
    setAuthError(error.status ? error.message : 'Google sign-in could not start. Try again.');
    setAuthBusy(false);
  }
});
el('toggle-password').addEventListener('click', () => setPasswordVisible(el('auth-password').type === 'password'));
el('auth-dialog').addEventListener('cancel', event => { if (authBusy) event.preventDefault(); });
el('auth-dialog').addEventListener('close', () => {
  el('auth-password').value = '';
  el('auth-confirm').value = '';
  setPasswordVisible(false);
  setAuthError('');
  setAuthStatus('');
});
el('auth-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (authBusy) return;
  const signup = authMode === 'signup';
  const reset = authMode === 'reset';
  const password = el('auth-password').value;
  const passwordConfirmation = el('auth-confirm').value;
  if ((signup || reset) && password !== passwordConfirmation) {
    setAuthError('Passwords must match.');
    el('auth-confirm').focus();
    return;
  }
  setAuthBusy(true);
  setAuthError('');
  setAuthStatus('');
  try {
    const result = await api('auth/' + authMode, {
      ...(!reset && { email: el('auth-email').value }),
      ...(authMode !== 'forgot' && { password }),
      ...((signup || reset) && { passwordConfirmation }),
      ...(signup && { name: el('auth-name').value, ...(referral && { referral }) }),
    });
    if (result.requested) {
      setAuthStatus('If there’s an account for this address, we’ll email a reset link. Open it in this browser.');
    } else if (result.changed) {
      refreshAfterAuth('/?auth=password-updated');
    } else if (result.verifyEmail) {
      showAuth('login');
      setAuthStatus('Check your email to confirm the account, then log in.');
    } else {
      if (result.account?.name) writeStorage(localStorage, 'morphly-account-name:' + result.account.id, result.account.name);
      refreshAfterAuth();
    }
  } catch (error) {
    if (reset && (error.status === 400 || error.status === 401)) showAuth('forgot');
    setAuthError(error.status ? error.message : 'Morphly could not connect. Try again.');
  } finally {
    setAuthBusy(false);
  }
});
el('logout').addEventListener('click', async () => {
  el('logout').disabled = true;
  try {
    await api('auth/logout', {});
    refreshAfterAuth();
  } catch {
    notify('Could not sign out. Try again.');
    el('logout').disabled = false;
  }
});
window.addEventListener('storage', event => {
  if (event.key === 'morphly-auth-refresh') location.reload();
});
for (const trigger of document.querySelectorAll('[data-wallet]')) {
  trigger.addEventListener('click', () => openWallet());
}
el('start-model').addEventListener('click', () => { void startModel(); });
el('quality-slider').addEventListener('input', event => {
  const tier = modelState?.qualities?.[Number(event.currentTarget.value)];
  if (tier) setQuality(tier.id);
});
el('settings-quality').addEventListener('change', event => setQuality(event.currentTarget.value));
el('topup-amount').addEventListener('input', syncTopUpQuote);
el('topup-amount').addEventListener('blur', () => {
  const quote = selectedTopUp();
  if (quote) el('topup-amount').value = (quote.amountMinor / 100).toFixed(2);
});
el('topup-slider').addEventListener('input', event => {
  const step = Number(event.currentTarget.value) / 100;
  const index = Math.floor(step);
  const start = topUpCreditStops[index];
  const end = topUpCreditStops[index + 1] ?? start;
  setTopUpCredits(Math.round(start + (step - index) * (end - start)));
});
el('buy-credits').addEventListener('click', async () => {
  const quote = selectedTopUp();
  if (checkoutBusy || !quote || !(paymentPack || paymentTopUp)) return;
  checkoutBusy = true;
  syncTopUpQuote();
  const packId = paymentPack?.id || 'custom';
  const selection = [packId, quote.currency, quote.amountMinor, quote.credits].join(':');
  if (!checkoutRequests.has(selection)) checkoutRequests.set(selection, crypto.randomUUID());
  try {
    const result = await api('credits/checkout', {
      requestId: checkoutRequests.get(selection), packId,
      amountMinor: quote.amountMinor, credits: quote.credits,
    });
    const checkout = new URL(result.checkoutUrl);
    if (!['https://checkout.bachs.io', 'https://sandbox-checkout.bachs.io'].includes(checkout.origin) ||
      checkout.username || checkout.password || !checkout.pathname.startsWith('/c/')) throw new Error();
    location.assign(checkout.href);
  } catch (error) {
    notify(error.status ? error.message : 'Checkout could not be opened. Try again.');
    checkoutBusy = false;
    syncTopUpQuote();
  }
});
el('show-preview').addEventListener('click', () => {
  mobilePreview = true;
  render();
  el('close-preview').focus();
});
el('close-preview').addEventListener('click', () => {
  mobilePreview = false;
  render();
  el('show-preview').focus();
});
el('edit-toggle').addEventListener('click', () => {
  setEditing(!editing);
  if (editing) el('edit-layer').focus({ preventScroll: true });
});
el('preview-frame').addEventListener('load', syncEditLayer);
el('edit-layer').addEventListener('scroll', () => {
  el('preview-frame').contentWindow.scrollTo({ top: el('edit-layer').scrollTop, behavior: 'instant' });
  outlinePart(pickedElement);
});
el('edit-layer').addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse') outlinePart(partAt(event.clientX, event.clientY)?.node);
});
el('edit-layer').addEventListener('pointerleave', () => outlinePart(pickedElement));
el('edit-layer').addEventListener('click', event => {
  const part = partAt(event.clientX, event.clientY);
  if (!part) return;
  const link = part.target.closest('.site-nav a, .menu-toggle a, .menu-toggle summary, .site-footer nav a, a.more, a.brand');
  if (!link) {
    pickPart(part);
    return;
  }
  link.click();
  pickedElement = null;
  outlinePart(null);
  requestAnimationFrame(() => requestAnimationFrame(syncEditLayer));
});
el('edit-layer').addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    setEditing(false);
    el('edit-toggle').focus();
    return;
  }
  const parts = [...previewDocument()?.querySelectorAll('[data-edit]') ?? []].filter(node => node.getClientRects().length);
  const current = parts.indexOf(pickedElement);
  if (event.key === 'Enter' && current >= 0) pickPart({ holder: pickedElement, node: pickedElement });
  else if (['ArrowDown', 'ArrowUp'].includes(event.key) && parts.length) {
    pickedElement = parts[(current + (event.key === 'ArrowDown' ? 1 : current < 0 ? 0 : -1) + parts.length) % parts.length];
    pickedElement.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    syncEditLayer();
    outlinePart(pickedElement);
    el('edit-hint').textContent = partFromMark(currentArtifact, pickedElement.dataset.edit)?.label + '. Press Enter to edit it.';
  } else return;
  event.preventDefault();
});
window.addEventListener('resize', () => {
  syncEditLayer();
  if (editing) outlinePart(pickedElement);
});
el('remove-edit-tag').addEventListener('click', () => {
  setEditPart(null);
  pickedElement = null;
  outlinePart(null);
  syncComposer();
  promptInput.focus();
});
el('preview-tab').addEventListener('click', () => { previewTab = 'preview'; renderPreview(); });
el('code-tab').addEventListener('click', () => { previewTab = 'code'; renderPreview(); });
el('copy-code').addEventListener('click', () => {
  const file = projectFiles.find(entry => entry.path === projectFile);
  if (file) void copyText(file.content);
});
el('download-site').addEventListener('click', () => {
  if (!currentArtifact || loadingPhotos) return;
  const folder = currentArtifact.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'website';
  const files = projectFiles.map(file => ({ ...file, path: folder + '/' + file.path }));
  const address = URL.createObjectURL(new Blob([createZip(files)], { type: 'application/zip' }));
  const download = element('a');
  download.download = folder + '.zip';
  download.href = address;
  download.click();
  setTimeout(() => URL.revokeObjectURL(address), 10000);
  notify('Website downloaded');
});
for (const id of ['attach', 'template-attach']) el(id).addEventListener('click', () => el('attachment').click());
el('remove-attachment').addEventListener('click', clearAttachment);
el('attachment').addEventListener('change', async () => {
  const files = [...el('attachment').files];
  const [file] = files;
  if (!file) return;
  if (liveMode) {
    el('attachment').value = '';
    await addImages(files);
    return;
  }
  if (file.size > 20000 || file.name.length > 120 || !/\.(txt|md|csv|json|log)$/i.test(file.name)) {
    clearAttachment();
    showError('Choose a text, Markdown, CSV, JSON or log file up to 20 KB.');
    return;
  }
  try {
    showAttachment({ name: file.name, text: await file.text() });
    showError('');
    syncComposer();
  } catch {
    showError('That file could not be read.');
  }
});
promptInput.addEventListener('paste', event => {
  const files = [...event.clipboardData?.files || []].filter(file => file.type.startsWith('image/'));
  if (!files.length || !canReadImages()) return;
  event.preventDefault();
  void addImages(files);
});
promptInput.addEventListener('input', syncComposer);
el('research-profile').addEventListener('change', event => {
  const profile = event.currentTarget.value;
  if (Object.hasOwn(researchModes, profile)) researchProfile = profile;
  syncComposer();
});
el('cancel-edit').addEventListener('click', () => {
  if (!editDraft) return;
  const { text, attachment: previousFile, images: previousImages, enhancement: previousEnhancement } = editDraft;
  editDraft = null;
  enhancement = previousEnhancement;
  promptInput.value = text;
  clearAttachment();
  if (previousFile) showAttachment(previousFile);
  setImages(previousImages || []);
  setEditPart(null);
  syncComposer();
  promptInput.focus();
});
el('enhance-prompt').addEventListener('click', () => {
  if (enhancement) {
    promptInput.value = enhancement.before;
    enhancement = null;
    notify('Original draft restored.');
  } else {
    const before = promptInput.value;
    const after = enhancePrompt(before, mode, currentArtifact?.title);
    if (after === before) {
      notify('Shorten the draft to make room for enhancement.');
      return;
    }
    enhancement = { before, after };
    promptInput.value = after;
    notify('Prompt enhanced. You can edit it before sending.');
  }
  syncComposer();
  promptInput.focus();
});
promptInput.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !media.matches) {
    event.preventDefault();
    // Enter walks through the blanks of a suggested prompt before it sends.
    if (editDraft?.idea && moveToBlank(promptInput.selectionStart)) return;
    el('composer').requestSubmit();
  }
});
el('composer').addEventListener('submit', event => {
  event.preventDefault();
  let text = promptInput.value;
  if (editDraft?.idea) {
    text = filledPrompt(text);
    if (text === null) {
      showError('Fill in at least one detail first.');
      moveToBlank(0);
      return;
    }
  }
  submitRun(text, attachment, images, editPart);
});
el('cancel-run').addEventListener('click', async () => {
  if (!busy?.jobId) return;
  try { await api('jobs/' + busy.jobId + '/cancel', {}); }
  catch { showError('Could not cancel the run. Try again.'); }
});
el('studio-resolution').addEventListener('change', event => { studioResolution = event.currentTarget.value; syncComposer(); });
el('studio-duration').addEventListener('change', event => { studioDuration = Number(event.currentTarget.value); syncComposer(); });
el('studio-audio').addEventListener('change', event => { studioAudio = event.currentTarget.checked; });

if (new URLSearchParams(location.hash.slice(1)).has('access_token')) {
  history.replaceState(null, '', location.pathname + location.search);
}
setTheme(readStorage(localStorage, 'morphly-theme-v1', 'light'));
setWorkspacePet(Boolean(readStorage(localStorage, 'morphly-pet-visible-v1', false)));
setDrawer(false);
el('workspace-retry').addEventListener('click', () => location.reload());
try {
  loadWorkspace(await withRetry(() => api('session')));
  el('workspace-loading').hidden = true;
  el('app').hidden = false;
  const authReturn = launchParams.get('auth');
  if (authLinks && authReturn === 'reset') showAuth('reset');
  else if (authLinks && ['google-failed', 'reset-expired', 'password-updated'].includes(authReturn)) {
    const cleaned = new URL(location.href);
    cleaned.searchParams.delete('auth');
    history.replaceState(null, '', cleaned);
    showAuth(authReturn === 'reset-expired' ? 'forgot' : 'login');
    if (authReturn === 'password-updated') setAuthStatus('Password updated. Log in with your new password.');
    else if (authReturn === 'reset-expired') setAuthError('Open the reset link in the browser where you requested it, or request a new link.');
    else setAuthError('Google sign-in could not finish. Try again.');
  } else if (!account && liveMode && referral) showAuth('signup');
  if (busy) void runJob(busy);
  if (liveMode && modelState?.job?.status === 'pending') void startModel();
  if (liveMode) {
    setInterval(syncComposer, 5000);
    const url = new URL(location.href);
    if (url.searchParams.get('credits') === 'pending') {
      notify('Check your wallet for the confirmed credit purchase.');
      url.searchParams.delete('credits');
      history.replaceState(null, '', url);
    }
  }
} catch {
  el('app').hidden = true;
  el('workspace-loading').hidden = false;
  el('workspace-spinner').hidden = true;
  el('workspace-loading-status').textContent = 'Morphly could not load your workspace.';
  el('workspace-retry').hidden = false;
}
