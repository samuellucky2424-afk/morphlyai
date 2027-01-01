import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { artifactHtml, buildPage } from '../public/artifact.js';
import { modes, researchModes } from '../public/modes.js';
import { createAccounts } from './accounts.js';
import { demoProvider, providerConfig } from './providers.js';
import { HttpError, openWalletStore } from './wallet.js';
import { features } from '../site/pages.mjs';
import { localResearchClient } from './local-research.js';

if (providerConfig.selected !== 'demo') {
  throw new Error('This build serves demo runs. Live provider dispatch requires the production controls in README.md.');
}

const dbPath = resolve(process.env.MORPHLY_DB_PATH || '.data/morphly.sqlite');
mkdirSync(dirname(dbPath), { recursive: true });
const wallet = openWalletStore(dbPath);
const accounts = createAccounts(wallet.accountDb);
wallet.recoverDemoJobs();

const pending = new Map();
const localResearch = localResearchClient();
const researchProgress = new Map();
const staticFiles = new Map([
  ['/','workspace.html', 'text/html; charset=utf-8'],
  ['/privacy', 'privacy.html', 'text/html; charset=utf-8'],
  ['/terms', 'terms.html', 'text/html; charset=utf-8'],
  ['/acceptable-use', 'acceptable-use.html', 'text/html; charset=utf-8'],
  ['/refunds', 'refunds.html', 'text/html; charset=utf-8'],
  ['/marketing.css', 'marketing.css', 'text/css; charset=utf-8'],
  ['/marketing.js', 'marketing.js', 'text/javascript; charset=utf-8'],
  ['/pricing.js', 'pricing.js', 'text/javascript; charset=utf-8'],
  ['/manifest.webmanifest', 'manifest.webmanifest', 'application/manifest+json'],
  ['/morphly-icon-32.png', 'morphly-icon-32.png', 'image/png'],
  ['/morphly-icon-180.png', 'morphly-icon-180.png', 'image/png'],
  ['/morphly-icon-192.png', 'morphly-icon-192.png', 'image/png'],
  ['/morphly-icon-512.png', 'morphly-icon-512.png', 'image/png'],
  ['/morphly-logo.png', 'morphly-logo.png', 'image/png'],
  ['/morphly-social.png', 'morphly-social.png', 'image/png'],
  ['/styles.css', 'styles.css', 'text/css; charset=utf-8'],
  ['/app.js', 'app.js', 'text/javascript; charset=utf-8'],
  ['/modes.js', 'modes.js', 'text/javascript; charset=utf-8'],
  ['/studio-pricing.js', 'studio-pricing.js', 'text/javascript; charset=utf-8'],
  ['/studio-audio.js', 'studio-audio.js', 'text/javascript; charset=utf-8'],
  ['/studio-video.js', 'studio-video.js', 'text/javascript; charset=utf-8'],
  ['/studio-requests.js', 'studio-requests.js', 'text/javascript; charset=utf-8'],
  ['/studio-live.js', 'studio-live.js', 'text/javascript; charset=utf-8'],
  ['/studio-tools.js', 'studio-tools.js', 'text/javascript; charset=utf-8'],
  ['/studio', 'studio.html', 'text/html; charset=utf-8'],
  ['/studio.css', 'studio.css', 'text/css; charset=utf-8'],
  ['/studio.js', 'studio.js', 'text/javascript; charset=utf-8'],
  ['/artifact.js', 'artifact.js', 'text/javascript; charset=utf-8'],
  ['/zip.js', 'zip.js', 'text/javascript; charset=utf-8'],
  ['/credits.js', 'credits.js', 'text/javascript; charset=utf-8'],
  ['/images.js', 'images.js', 'text/javascript; charset=utf-8'],
  ['/prompt-enhancer.js', 'prompt-enhancer.js', 'text/javascript; charset=utf-8'],
  ['/answer-format.js', 'answer-format.js', 'text/javascript; charset=utf-8'],
  ['/instrument-serif.woff2', 'instrument-serif.woff2', 'font/woff2'],
  ['/instrument-serif-license.txt', 'instrument-serif-license.txt', 'text/plain; charset=utf-8'],
].map(([url, file, type]) => [url, { type, body: readFileSync(new URL('../public/' + file, import.meta.url)) }]));
for (const [path, name, type] of [
  ['/welcome', 'marketing-home.html', 'text/html; charset=utf-8'],
  ['/pricing', 'marketing-pricing.html', 'text/html; charset=utf-8'],
  ...features.map(({ slug }) => ['/features/' + slug, 'marketing-' + slug + '.html', 'text/html; charset=utf-8']),
  ['/robots.txt', 'robots.txt', 'text/plain; charset=utf-8'],
  ['/sitemap.xml', 'sitemap.xml', 'application/xml; charset=utf-8'],
]) {
  const file = new URL('../public/' + name, import.meta.url);
  if (existsSync(file)) staticFiles.set(path, { type, body: readFileSync(file) });
}
staticFiles.set('/vendor-markdown-it.js', {
  type: 'text/javascript; charset=utf-8',
  body: readFileSync(new URL('../node_modules/markdown-it/dist/browser/markdown-it.esm.min.mjs', import.meta.url)),
});

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const port = Number(process.env.PORT || 4173);
const trustedHosts = new Set(['localhost:' + port, '127.0.0.1:' + port]);
const previewStyles = artifactHtml(buildPage('')).match(/<style>([\s\S]*?)<\/style>/)[1];
const previewStyleHash = createHash('sha256').update(previewStyles).digest('base64');
const securityHeaders = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'sha256-" + previewStyleHash + "'; font-src 'self'; img-src 'self' data:; manifest-src 'self'; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function json(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

async function parseBody(req, limit = 61440) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw new HttpError(415, 'Expected JSON.');
  const chunks = [];
  let size = 0;
  if (Number(req.headers['content-length']) > limit) throw new HttpError(413, 'The request is too large.');
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'The request is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Invalid JSON.');
  }
}

function validatedRun(body, account) {
  if (!body || !Object.hasOwn(modes, body.mode) || !modes[body.mode].model
      || typeof body.requestId !== 'string' || !uuid.test(body.requestId)
      || typeof body.prompt !== 'string' || !body.prompt.trim() || body.prompt.length > 6000) {
    throw new HttpError(400, 'Enter a prompt of up to 6,000 characters and choose a mode.');
  }
  if (account && (typeof body.threadId !== 'string' || !uuid.test(body.threadId))) {
    throw new HttpError(400, 'The conversation ID is invalid.');
  }
  const { name, text } = body.attachment || {};
  if (body.researchProfile !== undefined && (body.mode !== 'research' ||
      typeof body.researchProfile !== 'string' || !Object.hasOwn(researchModes, body.researchProfile))) {
    throw new HttpError(400, 'Choose a supported research mode.');
  }
  if (modes[body.mode].limited) throw new HttpError(503, modes[body.mode].label + ' needs the hosted workspace.');
  if (!localResearch && body.researchProfile && body.researchProfile !== 'web') {
    throw new HttpError(503, 'Configure the local research service to use this mode.');
  }
  if (body.attachment != null && (typeof name !== 'string' || !name || name.length > 120 || /[\x00-\x1f]/.test(name) ||
      typeof text !== 'string' || Buffer.byteLength(text) > 20000)) {
    throw new HttpError(400, 'Attach one text file of up to 20 KB.');
  }
  return {
    requestId: body.requestId, mode: body.mode, prompt: body.prompt.trim(),
    attachment: name ? { name, text } : null, threadId: account ? body.threadId : null,
    ...(body.researchProfile && { researchProfile: body.researchProfile }),
  };
}

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(/;\s*/).map(pair => pair.split('=', 2)));
}

function cookie(name, value, expires) {
  return name + '=' + value + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + expires;
}

function startDemo(id, run) {
  const controller = new AbortController();
  pending.set(id, controller);
  const lookup = localResearch && run.mode === 'research';
  if (lookup) researchProgress.set(id, 'preparing');
  const timeout = setTimeout(() => controller.abort(), lookup ? 32_000 : 10_000);
  void (async () => {
    try {
      const output = lookup ? await localResearch(run, controller.signal, stage => researchProgress.set(id, stage))
        : await demoProvider.run(run, controller.signal);
      wallet.finish(id, 'complete', output);
    } catch {
      try {
        wallet.finish(id, 'failed', lookup ? { researchFailed: true,
          error: 'Research did not complete. Your reserved credits were returned.' } : null);
      } catch (error) {
        console.error('Unable to settle demo job', id, error.message);
      }
    } finally {
      clearTimeout(timeout);
      pending.delete(id);
      researchProgress.delete(id);
    }
  })();
}

function localJob(owner, id) {
  const job = wallet.getJob(owner, id);
  if (job.output?.researchFailed) return { ...job, researchStage: 'failed' };
  if (job.output?.researchProfile) return { ...job, researchStage: 'completed' };
  const researchStage = researchProgress.get(id);
  return researchStage ? { ...job, researchStage, streaming: true } : job;
}

async function handle(req, res) {
  if (!trustedHosts.has(req.headers.host)) throw new HttpError(400, 'Invalid host.');
  if (req.headers['sec-fetch-site'] === 'cross-site') throw new HttpError(403, 'Cross-site request blocked.');
  if (req.method === 'POST' && req.headers.origin !== 'http://' + req.headers.host) {
    throw new HttpError(403, 'Invalid request origin.');
  }
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;
  const file = staticFiles.get(path);
  if (req.method === 'GET' && file) {
    res.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': 'no-cache' });
    res.end(file.body);
    return;
  }
  const { morphly_session: guestToken, morphly_account: accountToken } = cookies(req);
  if (req.method === 'POST' && (path === '/api/auth/signup' || path === '/api/auth/login')) {
    const body = await parseBody(req, 4096);
    const signup = path === '/api/auth/signup';
    const { account, token } = await (signup ? accounts.signup(body, accountToken) : accounts.login(body, accountToken));
    return json(res, signup ? 201 : 200, { account }, {
      'Set-Cookie': cookie('morphly_account', token, accounts.sessionLifetime),
    });
  }
  if (req.method === 'POST' && path === '/api/auth/logout') {
    accounts.revoke(accountToken);
    return json(res, 200, { account: null }, { 'Set-Cookie': cookie('morphly_account', '', 0) });
  }
  const account = accounts.current(accountToken);
  let owner = account?.id || wallet.authenticate(guestToken);
  if (path === '/api/session' && req.method === 'GET') {
    const headers = {};
    if (!owner) {
      const session = wallet.createSession();
      owner = session.id;
      headers['Set-Cookie'] = cookie('morphly_session', session.token, 2592000);
    }
    const history = account && !url.searchParams.has('wallet') ? wallet.collectAccountHistory(owner) : null;
    return json(res, 200, { account, history, wallet: wallet.snapshot(owner), provider: 'demo',
      ...(localResearch && { researchProfiles: Object.keys(researchModes) }) }, headers);
  }
  if (!path.startsWith('/api/')) throw new HttpError(404, 'Page unavailable.');
  if (!owner) throw new HttpError(401, 'Refresh Morphly to open your demo wallet.');
  if (req.headers['x-morphly-workspace'] && req.headers['x-morphly-workspace'] !== (account?.id || 'guest')) {
    throw new HttpError(409, 'Your session changed. Reload Morphly to continue.');
  }
  if (path === '/api/jobs' && req.method === 'POST') {
    const run = validatedRun(await parseBody(req), account);
    if (account && accounts.current(accountToken)?.id !== owner) throw new HttpError(401, 'Log in again to continue.');
    const { id, created } = wallet.reserve(owner, run, Boolean(account));
    if (created) startDemo(id, run);
    return json(res, 202, { job: localJob(owner, id), wallet: wallet.snapshot(owner) });
  }
  const match = path.match(/^\/api\/jobs\/([a-f0-9-]+)(\/cancel)?$/i);
  if (match && uuid.test(match[1])) {
    const [, id, cancellation] = match;
    const job = localJob(owner, id);
    if (req.method === 'POST' && cancellation) {
      if (wallet.finish(id, 'cancelled')) pending.get(id)?.abort();
      return json(res, 200, { job: wallet.getJob(owner, id), wallet: wallet.snapshot(owner) });
    }
    if (req.method === 'GET' && !cancellation) return json(res, 200, { job, wallet: wallet.snapshot(owner) });
  }
  throw new HttpError(404, 'Endpoint unavailable.');
}

const server = createServer((req, res) => {
  for (const [key, value] of Object.entries(securityHeaders)) res.setHeader(key, value);
  void handle(req, res).catch(error => {
    if (!(error instanceof HttpError)) console.error(error);
    if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : 'Morphly couldn’t finish the request.' });
  });
});

server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(port, '127.0.0.1', () => console.log('Morphly demo · http://127.0.0.1:' + port));
