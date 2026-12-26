// Local demo preview. Live Qwen synthesis runs in the RunPod research tool.
import { modes, researchStages } from '../public/modes.js';
import { researchSources } from './inference.js';

export function localResearchClient(env = process.env, transport = fetch) {
  if (!env.MORPHLY_LOCAL_RESEARCH_ORIGIN || !env.MORPHLY_LOCAL_RESEARCH_TOKEN) return null;
  const origin = new URL(env.MORPHLY_LOCAL_RESEARCH_ORIGIN);
  if (origin.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(origin.hostname) ||
      origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('The local research service must use a loopback HTTP address.');
  }
  return async (run, signal, onProgress) => {
    const profile = run.researchProfile || 'web';
    const query = run.prompt.slice(0, 350);
    const queries = profile === 'deep' ? [query, query.slice(0, 325) + ' official documentation'] : [query];
    const response = await transport(new URL('/api/research', origin), {
      method: 'POST', redirect: 'error', signal,
      headers: { Authorization: 'Bearer ' + env.MORPHLY_LOCAL_RESEARCH_TOKEN,
        Accept: 'application/x-ndjson', 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: profile, queries, limit: profile === 'deep' ? 7 : 5 }),
    });
    if (!response.ok || !response.body) throw new Error('Research could not connect.');
    let event;
    let remaining = 95_000;
    let buffered = '';
    const decoder = new TextDecoder();
    for await (const chunk of response.body) {
      remaining -= chunk.byteLength;
      if (remaining < 0) throw new Error('Research exceeded the response limit.');
      buffered += decoder.decode(chunk, { stream: true });
      const lines = buffered.split('\n');
      buffered = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        event = JSON.parse(line);
        if (Object.hasOwn(researchStages, event.stage)) onProgress(event.stage);
      }
    }
    if (event?.stage !== 'completed' || !Array.isArray(event.sources) || !event.sources.length) {
      throw new Error('Research did not find usable sources.');
    }
    const candidates = event.sources.slice(0, 8).map(source => ({ ...source, label: source.title }));
    const sources = researchSources({ research_sources: candidates }, profile);
    if (!sources.length) throw new Error('Research did not return valid references.');
    const excerpts = sources.map((source, index) => {
      const match = candidates.find(item => item.url === source.url);
      const excerpt = String(match?.text || '').replace(/\[\d+\]/g, '').replace(/[\\[\]_*<>`]/g, '\\$&').slice(0, 320);
      return `[${source.citation ?? index + 1}] ${excerpt || 'See the indexed source.'}`;
    });
    return { text: '**Local retrieval preview.** These are source excerpts. Qwen synthesis runs in the configured RunPod worker.\n\n' +
      excerpts.join('\n\n'), sources, researchProfile: profile, researchPartial: event.partial === true,
      usage: { credits: modes.research.charge, kind: 'demo' } };
  };
}
