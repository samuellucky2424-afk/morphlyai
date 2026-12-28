import { setTimeout as delay } from 'node:timers/promises';
import { modes } from '../public/modes.js';
import { buildPage } from '../public/artifact.js';

const runpodModels = Object.entries(modes)
  .filter(([, mode]) => mode.model)
  .map(([id, mode]) => [id, {
    endpointId: process.env['RUNPOD_' + id.toUpperCase() + '_ENDPOINT_ID'],
    model: process.env['RUNPOD_' + id.toUpperCase() + '_MODEL'] || mode.model,
  }]);

export const providerConfig = {
  routes: Object.fromEntries(runpodModels),
  selected: process.env.MORPHLY_PROVIDER || 'demo',
};

const researchSources = [
  { label: 'Runpod Serverless endpoint operations', url: 'https://docs.runpod.io/serverless/endpoints/operation-reference' },
  { label: 'llama.cpp project and server examples', url: 'https://github.com/ggml-org/llama.cpp' },
];

export const demoChatAdvice = 'Write a sentence describing the result you want, choose one small action you can complete today, and decide what would tell you it worked. You can use Reason to weigh options or Build to sketch a page.';

function summarize(message) {
  return message.replace(/\s+/g, ' ').slice(0, 170);
}

export const demoProvider = {
  async run({ mode, prompt, attachment }, signal) {
    await delay(950, undefined, { signal });
    const subject = summarize(prompt);
    let reply;
    switch (mode) {
      case 'build':
        reply = {
          lead: 'Demo layout.',
          text: 'I composed a local page from your description.\n\nChange the brief and send it again to rebuild the preview. Open Code to view or download the project files.',
          artifact: buildPage(prompt),
        };
        break;
      case 'reason':
        reply = /host|model|api/i.test(prompt) ? {
          lead: 'Start with the workload.',
          text: 'For an early MVP with irregular traffic, an API lets you measure quality, latency, and cost per request quickly. Hosting a model gives you more control over weights and runtime. Compare both using the same prompt set, and track cold-start latency as well as cost per successful request.\n\nIf you need custom weights from day one, test a serverless endpoint with a strict per-request budget.',
        } : {
          lead: 'A way to work through this.',
          text: 'Question: “' + subject + '”\n\nWrite down the outcome you want and the constraints you can verify. Compare two workable options against the same criteria. Test the assumption that would most change your decision.',
        };
        break;
      case 'research':
        reply = {
          lead: 'Research brief.',
          text: /gguf|runpod|gpu|serverless/i.test(prompt)
            ? 'To serve a GGUF model, start by checking which runtime supports your quantization and GPU. Then measure load time, available memory, and throughput using a fixed prompt. These documentation links are included in the demo.'
            : 'Question: “' + subject + '”\n\nA useful first pass is to list primary sources, check publication dates, and record which evidence supports each claim. This local demo does not perform live searches.',
          sources: /gguf|runpod|gpu|serverless/i.test(prompt) ? researchSources : [],
        };
        break;
      default:
        reply = /credits?|wallet/i.test(prompt) ? {
          lead: 'How Morphly credits work.',
          text: 'Morphly sets aside the maximum cost when a run starts. When it finishes, the actual charge is recorded and any unused credits go straight back to your available balance. Cancelled or failed demo runs return the full reservation. Open Wallet to see each entry.',
        } : {
          lead: 'Let’s turn that into a first step.',
          text: 'You asked: “' + subject + '”\n\n' + demoChatAdvice,
        };
    }
    if (attachment) reply.text += '\n\nText attachment received: ' + attachment.name + '.';
    return { ...reply, usage: { credits: modes[mode].charge, kind: 'demo' } };
  },
};

// The live dispatcher will persist the returned job ID before it polls.
export function createRunPodProvider({ apiKey, routes, transport = fetch }) {
  if (!apiKey) throw new Error('RUNPOD_API_KEY is required.');
  async function request(mode, suffix, payload) {
    const route = routes[mode];
    if (!route || !/^[a-zA-Z0-9_-]{2,120}$/.test(route.endpointId || '')) {
      throw new Error('No valid Runpod endpoint for this mode.');
    }
    const response = await transport('https://api.runpod.ai/v2/' + route.endpointId + suffix, {
      method: payload ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: payload ? JSON.stringify(payload) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Runpod returned HTTP ' + response.status + '.');
    return response.json();
  }
  function jobPath(operation, jobId) {
    if (typeof jobId !== 'string' || !/^[a-zA-Z0-9_-]{1,150}$/.test(jobId)) {
      throw new Error('Invalid Runpod job ID.');
    }
    return '/' + operation + '/' + jobId;
  }
  return {
    async submit({ requestId, mode, prompt, attachment }) {
      const result = await request(mode, '/run', {
        input: { requestId, prompt, attachment, model: routes[mode]?.model, mode },
      });
      jobPath('status', result.id);
      return { jobId: result.id, status: result.status };
    },
    status(mode, jobId) {
      return request(mode, jobPath('status', jobId));
    },
    cancel(mode, jobId) {
      return request(mode, jobPath('cancel', jobId), {});
    },
  };
}
