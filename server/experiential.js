import { buildSummary } from '../public/artifact.js';
import { answerLimitReached, finalAnswer, generatedPage } from './inference.js';

const origin = 'https://api.experientiallabs.ai';
const subunits = 10_000_000n; // A test credit represents USD 0.01, or ten million nano-dollars.
const maxInputBytes = 28_000;
const requestId = /^[a-zA-Z0-9_-]{2,150}$/;
const rejectionStatuses = new Set([400, 401, 402, 403, 404, 422, 429]);
const outputCaps = { chat: 768, reason: 2048, research: 1024, build: 1600 };
export const defaultQuality = 'balanced';
export const qualityTiers = [
  { id: 'quick', label: 'Quick', model: 'glm-5.3-flash-uncensored', input: 0.20, output: 0.70, scale: 0.75, effort: 'none' },
  { id: 'balanced', label: 'Balanced', model: 'deepseek-v4.1-flash-uncensored', input: 0.225, output: 0.90, scale: 1, effort: 'low' },
  { id: 'high', label: 'High', model: 'deepseek-v4.1-flash-uncensored-fast', input: 0.45, output: 1.80, scale: 1.5, effort: 'low' },
  { id: 'max', label: 'Max', model: 'glm-5.3-uncensored', input: 1.40, output: 4.40, scale: 2, effort: 'high' },
];

export function reserveFor(tier, mode) {
  if (!tier || !Object.hasOwn(outputCaps, mode)) return null;
  // Byte cap plus tokenizer framing headroom; uncached list rates and room for one web search.
  const providerUSD = ((maxInputBytes + 4096) * tier.input + Math.ceil(outputCaps[mode] * tier.scale) * tier.output) / 1_000_000
    + (mode === 'research' ? 0.02 : 0);
  return Math.max(1, Math.ceil(providerUSD * 3 * 100));
}

export function meteredCredits(cost) {
  if (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0 || cost > 1000) return null;
  const amount = 3n * BigInt(Math.round(cost * 1_000_000_000));
  const whole = amount / subunits;
  const fraction = String(amount % subunits).padStart(7, '0').replace(/0+$/, '');
  return String(whole) + (fraction ? '.' + fraction : '');
}

function citations(message) {
  if (!Array.isArray(message?.annotations)) return [];
  return message.annotations.slice(0, 10).flatMap(annotation => {
    const citation = annotation?.type === 'url_citation' ? (annotation.url_citation || annotation) : null;
    if (typeof citation?.url !== 'string' || citation.url.length > 1600) return [];
    try {
      const url = new URL(citation.url);
      if (url.protocol !== 'https:' || url.username || url.password) return [];
      return [{ url: url.href, label: typeof citation.title === 'string' ? citation.title.slice(0, 180) : url.hostname }];
    } catch { return []; }
  });
}

export function createExperiential({ key, transport = fetch }) {
  if (!/^xpl_[a-zA-Z0-9_-]{16,}$/.test(key || '')) throw new Error('Invalid Experiential API configuration.');
  async function request(path, body) {
    return transport(origin + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + key,
        ...(body ? { 'Content-Type': 'application/json', 'X-Explabs-Storage': 'none', 'X-Explabs-Cache': 'false' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error', signal: AbortSignal.timeout(body ? 42000 : 5500),
    });
  }

  return {
    async complete({ quality, mode, operation, messages }) {
      const tier = qualityTiers.find(entry => entry.id === quality);
      if (!tier || !Object.hasOwn(outputCaps, mode) ||
          Buffer.byteLength(JSON.stringify(messages)) > maxInputBytes) {
        return { rejected: 'The model or size of the request is unavailable.' };
      }
      const response = await request('/v1/chat/completions', {
        model: tier.model, messages, max_tokens: Math.ceil(outputCaps[mode] * tier.scale), stream: false,
        user: 'morphly-' + operation,
        reasoning_effort: mode === 'reason' ? (quality === 'quick' ? 'low' : 'high') : tier.effort,
        provider: { only: ['experiential_cloud'], allow_fallbacks: false },
        gateway: {
          retry: { max_attempts_per_route: 1, max_total_attempts: 1, backoff: { type: 'none' } },
          routing: { allow_fallbacks: false },
        },
        ...(mode === 'research' ? { web_search_options: {} } : {}),
      });
      if (!response.ok) {
        if (!rejectionStatuses.has(response.status)) throw new Error('The gateway has not confirmed the request.');
        const reason = await response.json().catch(() => null);
        return { rejected: response.status === 402 || reason?.error?.code === 'insufficient_quota'
          ? 'Experiential Labs has a billing or usage restriction.' : 'Experiential Labs rejected this request.' };
      }
      const result = await response.json();
      const providerId = response.headers.get('x-request-id') || result.id;
      if (typeof providerId !== 'string' || !requestId.test(providerId)) throw new Error('Missing provider request ID.');
      const text = finalAnswer(result);
      const sources = mode === 'research' ? citations(result.choices?.[0]?.message) : [];
      let output = text ? { text, sources } : null;
      if (mode === 'build' && text) {
        const artifact = generatedPage(text);
        output = artifact ? { text: buildSummary(artifact), artifact } : null;
      } else if (output && answerLimitReached(result, mode)) {
        output.truncated = true;
      }
      if (mode === 'research' && !sources.length) output = null;
      return {
        providerId, output,
        credits: result.usage?.is_byok ? null : meteredCredits(result.usage?.cost),
        billable: result.usage?.is_byok !== true,
      };
    },
    async generationCost(providerId) {
      if (!requestId.test(providerId || '')) return null;
      const res = await request('/api/v1/generation?id=' + encodeURIComponent(providerId));
      if (!res.ok) return null;
      const data = (await res.json()).data;
      return data?.is_byok ? null : meteredCredits(data?.total_cost);
    },
  };
}
