import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { allowedHosts, commandWrapper, createCodeTools, finishedStep, networkPolicy, parseToolCall, sandboxName, settledSteps } from './code-tools.js';
import { buildMessages, codeCompleted, createInference } from './inference.js';
import { createPreviewCloud } from './preview-cloud.js';
import { createPreviewHandler } from './preview-http.js';

const origin = 'https://morphly-code.example.test';

function fixture(command = async () => ({ exitCode: 0, stdout: async () => 'ok' })) {
  const calls = { created: [], updated: [], written: [], commands: [], stopped: 0 };
  const boxes = new Map();
  const Sandbox = {
    async getOrCreate(options) {
      if (!boxes.has(options.name)) {
        calls.created.push(options);
        boxes.set(options.name, {
          status: 'running',
          async update(change) { calls.updated.push(change); },
          async writeFiles(files) { calls.written.push(...files); },
          async runCommand(options) { calls.commands.push(options); return command(options); },
          async stop() { calls.stopped++; },
        });
        await options.onCreate();
      }
      return boxes.get(options.name);
    },
    async get({ name }) { return boxes.get(name); },
  };
  return { calls, tools: createCodeTools({ env: { SECRET: 'private' }, search: null, loadSandbox: async () => Sandbox }) };
}

test('sandboxes are separate per account, use an allowlist, and receive no environment', async () => {
  const { calls, tools } = fixture();
  const thread = randomUUID();
  const call = parseToolCall({ name: 'run_command', arguments: { command: 'node --version' } }, tools.tools);
  await tools.execute({ owner: 'a', thread, first: true, call });
  await tools.execute({ owner: 'a', thread, first: true, call });
  await tools.execute({ owner: 'b', thread, first: true, call });
  assert.equal(calls.created.length, 2);
  assert.notEqual(calls.created[0].name, calls.created[1].name);
  assert.equal(calls.created[0].name, sandboxName('a', thread));
  assert.ok(calls.created[0].networkPolicy.allow.includes('*'));
  assert.ok(calls.created[0].networkPolicy.subnets.deny.includes('10.0.0.0/8'));
  assert.equal(calls.created[0].env, undefined);
  assert.equal(calls.updated.length, 1, 'a reused sandbox gets the current network policy');
  assert.equal(calls.commands[0].args.at(-1), 'node --version');
  await tools.release('a', thread);
  assert.equal(calls.stopped, 1);
});

test('file writes create the parent folder and report a path that cannot be used', async () => {
  const write = path => ({ name: 'write_file', arguments: { path, content: 'print(1)' } });
  const { calls, tools } = fixture();
  const execute = path => tools.execute({ owner: 'a', thread: 't', first: true, call: parseToolCall(write(path), tools.tools) });
  await execute('main.py');
  assert.equal(calls.commands.length, 0);
  await execute('-src/lib/main.py');
  assert.deepEqual([calls.commands[0].cmd, calls.commands[0].args], ['mkdir', ['-p', '--', '-src/lib']]);
  assert.deepEqual(calls.written.map(file => file.path), ['main.py', '-src/lib/main.py']);
  const denied = fixture(async () => ({ exitCode: 1 }));
  const result = await denied.tools.execute({ owner: 'a', thread: 't', first: true,
    call: parseToolCall(write('/root/x/main.py'), tools.tools) });
  assert.equal(result.failed, true);
  assert.equal(denied.calls.written.length, 0);
});

test('the egress policy opens the internet by default and can be narrowed', () => {
  assert.deepEqual(networkPolicy('').allow, ['*']);
  assert.deepEqual(networkPolicy(undefined).allow, ['*']);
  assert.ok(networkPolicy('').subnets.deny.includes('169.254.0.0/16'));
  assert.equal(networkPolicy('none'), 'deny-all');
  const limited = networkPolicy(' API.example.com, *.example.com ');
  assert.deepEqual(limited.allow, ['api.example.com', '*.example.com']);
  assert.ok(limited.subnets.deny.includes('10.0.0.0/8'));
  for (const value of ['*', 'https://example.com', '10.0.0.1', 'localhost']) {
    assert.throws(() => allowedHosts(value), /host names/);
  }
});

test('tool calls reject unknown tools and unbounded arguments', () => {
  const tools = ['run_command', 'write_file'];
  for (const body of [
    null, { name: 'web_search', arguments: { query: 'test' } }, { name: 'run_command' },
    { name: 'run_command', arguments: { command: ['id'] } }, { name: 'run_command', arguments: { command: 'x'.repeat(8001) } },
    { name: 'write_file', arguments: { path: 'a\nb', content: '' } }, { name: 'write_file', arguments: { path: 'a' } },
  ]) assert.throws(() => parseToolCall(body, tools), { status: 400 });
  assert.equal(parseToolCall({ name: 'write_file', arguments: { path: 'empty.txt', content: '' } }, tools).content, '');
});

test('the command wrapper keeps exit codes, bounds output, and ignores background processes', () => {
  const run = command => spawnSync('bash', ['-c', commandWrapper, 'morphly', command], { encoding: 'utf8', timeout: 5000 });
  const failed = run('echo "it\'s $HOME" >&2; exit 7');
  assert.equal(failed.status, 7);
  assert.match(failed.stdout, /it's \//);
  const long = run('seq 1 100000');
  assert.ok(long.stdout.length < 7700);
  assert.match(long.stdout, /^1\n[\s\S]*bytes omitted[\s\S]*100000\n$/);
  const started = Date.now();
  assert.equal(run('sleep 3 & echo started').stdout, 'started\n');
  assert.ok(Date.now() - started < 2500);
});

test('saved steps are bounded and safe for jsonb', () => {
  const call = { name: 'run_command', input: 'printf \0' };
  const step = finishedStep(call, { exitCode: 1, failed: true, output: 'a\0\x1b[31mred\x1b[0m ' + '😀'.repeat(3000) });
  assert.ok(step.output.length <= 1510);
  assert.ok(step.output.isWellFormed());
  assert.doesNotMatch(JSON.stringify(step), /\\u0000|\\u001b/);
  assert.equal(step.exitCode, 1);
  assert.deepEqual(settledSteps([{ tool: 'run_command', input: 'x', running: true }]),
    [{ tool: 'run_command', input: 'x', output: 'Stopped before it finished.', failed: true }]);
});

test('Code jobs carry only their run token, and replies from an older worker are not accepted', async () => {
  let sent;
  const inference = createInference({ key: 'test-only', endpoint: 'endpoint-test', async transport(url, options) {
    sent = JSON.parse(options.body);
    return Response.json({ id: 'test-job' });
  } });
  const code = { run: randomUUID(), token: 'a'.repeat(64), tools: ['run_command'], max_steps: 12 };
  await inference.submit({ mode: 'code', prompt: 'Print a list', code });
  assert.deepEqual(sent.input.code, code);
  assert.equal(sent.input.deep_reasoning, false);
  assert.match(sent.input.messages[0].content, /private Linux sandbox/);
  assert.doesNotMatch(buildMessages({ mode: 'chat', prompt: 'Hello' })[0].content, /sandbox/);
  assert.equal(codeCompleted([{ code_step: 1 }, { answer: 'Done', code_steps: 1 }]), true);
  assert.equal(codeCompleted({ answer: 'I ran it.' }), false);
});

test('Code is refused for guests and for accounts that are not testers', async () => {
  const account = { id: randomUUID(), email: 'member@example.test' };
  const env = {
    MORPHLY_ORIGIN: origin, MORPHLY_LIVE: '1', MORPHLY_TEXT_PROVIDER: 'runpod', MORPHLY_ACTIVATION_CREDITS: '24',
    MORPHLY_CODE: '1', MORPHLY_TESTER_USER_ID: randomUUID(),
    SUPABASE_URL: 'https://morphly-test.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'fixture-supabase-key',
    SUPABASE_DATABASE_URL: 'postgres://fixture.example.test/db', RUNPOD_ENDPOINT_ID: 'fixture-endpoint',
    RUNPOD_LIVE_API_KEY: 'fixture-runpod-key',
  };
  const unexpected = () => assert.fail('A refused request must not reach a provider');
  const cloud = createPreviewCloud({ env, transport: unexpected, loadSandbox: unexpected, makePool: () => ({
    async begin(work) {
      return work(Object.assign(async parts => parts.join(' ').includes('select owner_id as id, email') ? [account] : [],
        { json: value => value }));
    },
  }) });
  const body = JSON.stringify({ requestId: randomUUID(), threadId: randomUUID(), mode: 'code', prompt: 'Run id' });
  const headers = { Origin: origin, 'Content-Type': 'application/json' };
  const live = createPreviewHandler({ env, cloud });
  const member = await live(new Request(origin + '/api/jobs', {
    method: 'POST', body, headers: { ...headers, cookie: '__Host-morphly-preview=' + 'a'.repeat(64) },
  }));
  assert.equal(member.status, 403);
  const guest = createPreviewHandler({ env: { MORPHLY_ORIGIN: origin }, demoProvider: { run: unexpected } });
  assert.equal((await guest(new Request(origin + '/api/jobs', { method: 'POST', body, headers }))).status, 403);

  const tool = authorization => live(new Request(origin + '/api/tools/run', {
    method: 'POST', headers: { authorization, 'content-type': 'application/json' },
    body: JSON.stringify({ run: randomUUID(), name: 'run_command', arguments: { command: 'id' } }),
  }));
  assert.equal((await tool('Bearer invalid')).status, 401);
  assert.equal((await tool('Bearer ' + 'b'.repeat(64))).status, 403, 'no open run matches this token');
  const disabled = createPreviewCloud({ env: { ...env, MORPHLY_CODE: '0' }, transport: unexpected, makePool: () => ({}) });
  assert.equal(disabled.tool, undefined);
});
