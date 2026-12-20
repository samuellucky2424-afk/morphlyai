import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { artifactHtml, buildPage } from '../public/artifact.js';
import { createAccounts } from './accounts.js';
import { createRunPodProvider } from './providers.js';
import { validateRun } from './preview-http.js';
import { openWalletStore } from './wallet.js';

function setup(context) {
  const store = openWalletStore(':memory:');
  context.after(() => store.close());
  const session = store.createSession();
  assert.equal(store.authenticate(session.token), session.id);
  return { store, owner: session.id };
}

function request() {
  return { mode: 'build', requestId: randomUUID(), prompt: 'Build a coastal cafe called Northwind' };
}

test('sign-up and login preserve one account wallet and revoke or expire sessions', async context => {
  const { store, owner: guest } = setup(context);
  const accounts = createAccounts(store.accountDb);
  const email = 'morphly-demo@example.test';
  const password = 'A disposable test password 16';
  const first = await accounts.signup({ email: email.toUpperCase(), password });
  assert.equal(first.account.email, email);
  assert.notEqual(first.account.id, guest);
  assert.deepEqual(accounts.current(first.token), first.account);
  await assert.rejects(accounts.signup({ email, password }), { status: 409 });
  await assert.rejects(accounts.login({ email, password: 'bad password' }), { status: 401 });
  const row = store.accountDb.db.prepare('SELECT salt, password_hash FROM accounts WHERE id = ?').get(first.account.id);
  assert.match(row.salt, /^[a-f0-9]{32}$/);
  assert.match(row.password_hash, /^[a-f0-9]{128}$/);
  const second = await accounts.login({ email, password }, first.token);
  assert.equal(accounts.current(first.token), null);
  assert.equal(store.snapshot(second.account.id).ledger.length, 1);
  accounts.revoke(second.token);
  assert.equal(accounts.current(second.token), null);
  const third = await accounts.login({ email, password });
  store.accountDb.db.exec('UPDATE account_sessions SET expires_at = 0');
  assert.equal(accounts.current(third.token), null);
});

test('restores account runs only for the account that submitted them', async context => {
  const { store, owner: guest } = setup(context);
  const accounts = createAccounts(store.accountDb);
  const { account } = await accounts.signup({ email: 'history@example.test', password: 'history test password' });
  const run = { ...request(), threadId: randomUUID() };
  const { id } = store.reserve(account.id, run, true);
  assert.equal(store.collectAccountHistory(account.id).pendingRun.jobId, id);
  assert.throws(() => store.getJob(guest, id), { status: 404 });
  assert.deepEqual(store.collectAccountHistory(guest).threads, {});
  store.finish(id, 'complete', { text: 'Demo reply', usage: { credits: 40 } });
  const history = store.collectAccountHistory(account.id);
  assert.equal(history.pendingRun, null);
  assert.deepEqual(history.threads[run.threadId].turns.map(turn => turn.text), [run.prompt, 'Demo reply']);
  assert.equal(store.snapshot(account.id).available, 7960);
  assert.equal(store.snapshot(guest).available, 8000);
});

test('reserves once, captures the actual charge, and returns the unused hold once', context => {
  const { store, owner } = setup(context);
  const run = request();
  const { id } = store.reserve(owner, run);
  assert.equal(store.snapshot(owner).available, 7948);
  assert.equal(store.snapshot(owner).reserved, 52);
  assert.deepEqual(store.reserve(owner, run), { id, created: false });
  assert.throws(() => store.reserve(owner, { ...run, prompt: 'Changed' }), { status: 409 });
  assert.equal(store.finish(id, 'complete', { usage: { credits: 40 } }), true);
  assert.equal(store.finish(id, 'cancelled'), false);
  const wallet = store.snapshot(owner);
  assert.equal(wallet.available, 7960);
  assert.equal(wallet.reserved, 0);
  assert.equal(wallet.spent, 40);
  assert.deepEqual(wallet.ledger.map(row => [row.kind, row.credits, row.delta]), [
    ['refund', 12, 12], ['charge', 40, 0], ['reserve', 52, -52], ['grant', 8000, 8000],
  ]);
});

test('isolates wallets and returns cancelled and interrupted reservations', context => {
  const { store, owner } = setup(context);
  const stranger = store.createSession().id;
  const run = request();
  const first = store.reserve(owner, run).id;
  const second = store.reserve(owner, request()).id;
  assert.throws(() => store.getJob(stranger, first), { status: 404 });
  const otherJob = store.reserve(stranger, run).id;
  assert.notEqual(otherJob, first);
  assert.equal(store.finish(first, 'cancelled'), true);
  store.recoverDemoJobs();
  assert.equal(store.getJob(owner, second).status, 'failed');
  assert.equal(store.snapshot(owner).available, 8000);
  assert.equal(store.snapshot(stranger).available, 8000);
  assert.equal(store.snapshot(owner).spent, 0);
});

test('rejects over-reservation without changing the wallet and rejects overcharging', context => {
  const { store, owner } = setup(context);
  for (let index = 0; index < 200; index++) {
    const { id } = store.reserve(owner, request());
    assert.throws(() => store.finish(id, 'complete', { usage: { credits: 53 } }));
    store.finish(id, 'complete', { usage: { credits: 40 } });
    if (store.snapshot(owner).available < 52) break;
  }
  const before = store.snapshot(owner);
  assert.throws(() => store.reserve(owner, request()), { status: 402 });
  assert.deepEqual(store.snapshot(owner), before);
});

test('rejects new image jobs at request validation', () => {
  assert.throws(() => validateRun({ ...request(), threadId: randomUUID(), mode: 'image' }), { status: 400 });
});

test('escapes preview content and uses a restricted embed policy', () => {
  const html = artifactHtml(buildPage('Build a studio called <script>danger</script>'), true);
  assert.match(html, /&lt;script&gt;danger&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /default-src 'none'/);
});

test('configures Runpod requests on the server and checks provider job IDs', async () => {
  const requests = [];
  const provider = createRunPodProvider({
    apiKey: 'test-only',
    routes: { build: { endpointId: 'worker-build', model: 'custom-model' } },
    transport: async (url, options) => {
      requests.push({ url, ...options });
      return Response.json({ id: 'job-1', status: 'IN_QUEUE' });
    },
  });
  const run = request();
  assert.deepEqual(await provider.submit(run), { jobId: 'job-1', status: 'IN_QUEUE' });
  await provider.status('build', 'job-1');
  await provider.cancel('build', 'job-1');
  assert.deepEqual(requests.map(call => [call.method, call.url]), [
    ['POST', 'https://api.runpod.ai/v2/worker-build/run'],
    ['GET', 'https://api.runpod.ai/v2/worker-build/status/job-1'],
    ['POST', 'https://api.runpod.ai/v2/worker-build/cancel/job-1'],
  ]);
  assert.equal(requests[0].headers.Authorization, 'Bearer test-only');
  assert.equal(JSON.parse(requests[0].body).input.model, 'custom-model');
  assert.throws(() => provider.status('build', '../other'), /Invalid Runpod job ID/);
});
