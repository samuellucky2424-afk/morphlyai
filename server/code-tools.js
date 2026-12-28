import { createHash } from 'node:crypto';
import { posix } from 'node:path';

export const maxCodeSteps = 12;
export const codeToolPath = 'tools/run';
const commandSeconds = 40;
const sandboxTimeoutMs = 600000;
const snapshotLifetimeMs = 7 * 86_400_000;
const modelOutputLimit = 8000;
const savedOutputLimit = 1500;
const savedInputLimit = 1000;
// The sandbox reaches the public internet but never private or link-local
// ranges, so a command cannot probe internal hosts or the cloud metadata service.
const privateSubnets = [
  '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16',
  '100.64.0.0/10', '169.254.0.0/16', 'fc00::/7', 'fe80::/10',
];
const hostPattern = /^(?:\*\.)?(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

// Output goes to a file, so a background process that keeps it open cannot stall the request.
export const commandWrapper = [
  'out=$(mktemp) || exit 125',
  'ulimit -f 1048576',
  'timeout -k 2 ' + commandSeconds + ' bash -c "$1" >"$out" 2>&1 </dev/null',
  'code=$?',
  'size=$(wc -c <"$out")',
  'if [ "$size" -gt 7600 ]; then',
  '  head -c 2500 "$out"; printf "\\n[%s bytes omitted]\\n" "$((size - 7500))"; tail -c 5000 "$out"',
  'else cat "$out"; fi',
  'rm -f "$out"',
  'exit "$code"',
].join('\n');

export class CodeToolError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function clean(value) {
  // PostgreSQL rejects NUL characters and lone surrogates in jsonb.
  return String(value ?? '')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    .replace(/\r\n/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').toWellFormed();
}

function clip(text, limit) {
  if (text.length <= limit) return text;
  const head = Math.floor(limit / 3);
  return (text.slice(0, head) + '\n[…]\n' + text.slice(-(limit - head - 5))).toWellFormed();
}

export function allowedHosts(value) {
  const hosts = [...new Set(value.split(',').map(host => host.trim().toLowerCase()).filter(Boolean))];
  if (!hosts.length || hosts.length > 50 || !hosts.every(host => hostPattern.test(host))) {
    throw new Error('MORPHLY_CODE_ALLOWED_HOSTS must list host names, each optionally starting with "*.".');
  }
  return hosts;
}

// Unset or "all" opens the whole internet; "none" blocks it; a comma-separated
// list limits egress to those hosts. Private networks are blocked in every case.
export function networkPolicy(value) {
  const setting = value?.trim().toLowerCase();
  if (!setting || setting === 'all') return { allow: ['*'], subnets: { deny: privateSubnets } };
  if (setting === 'none') return 'deny-all';
  return { allow: allowedHosts(value), subnets: { deny: privateSubnets } };
}

// Conversation IDs come from the browser. Including the owner keeps two accounts out of one sandbox.
export function sandboxName(owner, thread) {
  return 'morphly-code-' + createHash('sha256').update(owner + ':' + thread).digest('hex').slice(0, 40);
}

export function parseToolCall(body, tools) {
  const args = body?.arguments;
  if (!tools.includes(body?.name) || !args || typeof args !== 'object') {
    throw new CodeToolError(400, 'Use a supported tool.');
  }
  const text = (value, maximum) => typeof value === 'string' && value.trim() && value.length <= maximum && !value.includes('\0');
  if (body.name === 'run_command' && text(args.command, 8000)) {
    return { name: body.name, command: args.command, input: args.command };
  }
  if (body.name === 'write_file' && text(args.path, 300) && !/[\x00-\x1f]/.test(args.path) &&
      typeof args.content === 'string' && args.content.length <= 40000) {
    return { name: body.name, path: args.path, content: args.content, input: args.path };
  }
  if (body.name === 'web_search' && text(args.query, 350)) {
    return { name: body.name, query: args.query.trim(), input: args.query.trim() };
  }
  throw new CodeToolError(400, 'The tool arguments are missing or too long.');
}

export function pendingStep(call) {
  return { tool: call.name, input: clip(clean(call.input), savedInputLimit), running: true };
}

export function finishedStep(call, result) {
  const shown = call.name === 'write_file' && !result.failed ? call.content : result.output;
  return {
    tool: call.name, input: clip(clean(call.input), savedInputLimit), output: clip(clean(shown), savedOutputLimit),
    ...(Number.isInteger(result.exitCode) && { exitCode: result.exitCode }), ...(result.failed && { failed: true }),
  };
}

export function settledSteps(steps) {
  return (Array.isArray(steps) ? steps : []).slice(0, maxCodeSteps).map(({ running, ...step }) =>
    running ? { ...step, output: 'Stopped before it finished.', failed: true } : step);
}

export function createCodeTools({ env, search, loadSandbox = async () => (await import('@vercel/sandbox')).Sandbox }) {
  const policy = networkPolicy(env.MORPHLY_CODE_ALLOWED_HOSTS);
  const tools = ['run_command', 'write_file', ...(search ? ['web_search'] : [])];
  const region = /^[a-z]{3}\d$/.test(env.VERCEL_REGION || '') ? env.VERCEL_REGION : undefined;

  async function open(owner, thread, first) {
    const Sandbox = await loadSandbox();
    let created = false;
    // The sandbox gets no environment variables or credentials.
    const sandbox = await Sandbox.getOrCreate({
      name: sandboxName(owner, thread), networkPolicy: policy, timeout: sandboxTimeoutMs, resources: { vcpus: 1 },
      persistent: true, keepLastSnapshots: { count: 1, expiration: snapshotLifetimeMs },
      ...(region && { region }), signal: AbortSignal.timeout(20000),
      async onCreate() { created = true; },
    });
    // A resumed sandbox keeps its saved policy, so apply the current one before each run.
    if (first && !created) await sandbox.update({ networkPolicy: policy }, { signal: AbortSignal.timeout(10000) });
    return sandbox;
  }

  return {
    tools,
    async execute({ owner, thread, first, call }) {
      if (call.name === 'web_search') {
        const results = await search(call.query);
        return { output: results?.length
          ? results.map((item, index) => '[' + (index + 1) + '] ' + item.label + '\n' + item.url +
              (item.date ? '\n' + item.date : '') + '\n' + item.snippet).join('\n\n')
          : 'No results.' };
      }
      const sandbox = await open(owner, thread, first);
      if (call.name === 'write_file') {
        // writeFiles expects the parent directory to exist.
        const folder = posix.dirname(call.path);
        if (!['.', '/'].includes(folder)) {
          const made = await sandbox.runCommand({ cmd: 'mkdir', args: ['-p', '--', folder], timeoutMs: 10000 });
          if (made.exitCode !== 0) return { output: 'The folder for that path could not be created.', failed: true };
        }
        try {
          await sandbox.writeFiles([{ path: call.path, content: call.content }], { signal: AbortSignal.timeout(15000) });
        } catch (error) {
          const status = error?.response?.status;
          if (!(status >= 400 && status < 500) || [401, 402, 403, 429].includes(status)) throw error;
          return { output: 'The file could not be written to that path.', failed: true };
        }
        return { output: 'Wrote ' + call.content.length + ' characters to ' + call.path + '.' };
      }
      const result = await sandbox.runCommand({
        cmd: 'bash', args: ['-c', commandWrapper, 'morphly', call.command], timeoutMs: (commandSeconds + 5) * 1000,
      });
      const output = clip(clean(await result.stdout()), modelOutputLimit);
      const timedOut = [124, 137].includes(result.exitCode);
      return {
        exitCode: result.exitCode, failed: result.exitCode !== 0,
        output: output + (timedOut ? '\n[Stopped by the ' + commandSeconds + '-second limit.]' : ''),
      };
    },
    // Stopping saves the files and ends memory billing. The session timeout is the fallback.
    async release(owner, thread) {
      const Sandbox = await loadSandbox();
      const sandbox = await Sandbox.get({ name: sandboxName(owner, thread), signal: AbortSignal.timeout(3000) });
      if (sandbox.status === 'running') await sandbox.stop({ signal: AbortSignal.timeout(3000) });
    },
  };
}
