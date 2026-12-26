import assert from 'node:assert/strict';
import { test } from 'node:test';
import MarkdownIt from 'markdown-it';
import { createAnswerFormatter } from '../public/answer-format.js';
import { artifactHtml, buildPage } from '../public/artifact.js';
import { enhancePrompt } from '../public/prompt-enhancer.js';
import { answerLimitReached, buildMessages, createInference, currentResearchStage, finalAnswer, generatedPage, researchCompleted, researchFailureMessage, researchSources, researchWasPartial, streamedAnswer } from './inference.js';
import { localResearchClient } from './local-research.js';
import { validateRun } from './preview-http.js';

test('the approved worker returns final content only', () => {
  assert.equal(finalAnswer({ choices: [{ message: { reasoning_content: 'private', content: 'Answer' } }] }), 'Answer');
  assert.equal(finalAnswer({ answer: '<think>private</think>Answer' }), 'Answer');
  assert.equal(finalAnswer({ answer: '<think>unfinished private draft' }), '');
  assert.equal(finalAnswer({ choices: [{ message: { reasoning_content: 'no answer' } }] }), '');
  assert.equal(finalAnswer([{ partial: 'Answer' }, { answer: 'Answer complete' }]), 'Answer complete');
});

test('advanced research uses one existing worker job and accepts only supported profiles', async () => {
  const request = { threadId: '550e8400-e29b-41d4-a716-446655440000',
    requestId: 'c56a4180-65aa-42ec-a945-5fd21dec0538', mode: 'research', researchProfile: 'deep', prompt: 'Compare two public documents' };
  assert.throws(() => validateRun({ ...request, mode: 'chat' }), /research mode/);
  assert.throws(() => validateRun({ ...request, researchProfile: 'private' }), /research mode/);
  const payloads = [];
  const inference = createInference({ key: 'test-only', endpoint: 'endpoint-test', async transport(url, options) {
    payloads.push(JSON.parse(options.body));
    return Response.json({ id: 'test-job' });
  } });
  await inference.submit({ ...validateRun(request), memory: ['private earlier conversation'] });
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].input.research_mode, 'deep');
  assert.equal(payloads[0].input.messages.length, 2);
  assert.equal(payloads[0].input.messages.at(-1).content, request.prompt);
  assert.equal(payloads[0].input.deep_reasoning, false);
});

test('research progress and citation metadata survive worker chunk transport', () => {
  const sources = [
    { label: 'Valid', url: 'https://www.torproject.org/', provider: 'ddgs', published_at: '2026-01-02', evidence: 'page_text' },
    { label: 'Unsafe', url: 'javascript:alert(1)' },
    { label: 'Wrong surface', url: 'http://' + 'a'.repeat(56) + '.onion/' },
  ];
  const chunks = [
    { output: { research_stage: 'generating' } }, { output: { research_stage: 'searching' } },
    { output: { research_stage: 'completed', answer: 'See the project [1].', research_sources: sources, research_partial: true } },
  ];
  assert.equal(currentResearchStage({ stream: chunks.slice(0, 2) }), 'generating');
  assert.equal(currentResearchStage(chunks), 'completed');
  assert.equal(finalAnswer(chunks), 'See the project [1].');
  assert.equal(researchWasPartial(chunks), true);
  assert.equal(researchCompleted(chunks), true);
  assert.equal(researchCompleted({ answer: 'An older worker returned ordinary chat.' }), false);
  assert.equal(researchCompleted({ answer: 'Unverified result', research_stage: 'completed' }), false);
  assert.deepEqual(researchSources(chunks, 'web'), [{ citation: 1, label: 'Valid', url: 'https://www.torproject.org/',
    provider: 'ddgs', publishedAt: '2026-01-02', retrievedAt: '', evidence: 'page_text' }]);
});

test('research refunds explain empty results without exposing provider diagnostics', () => {
  assert.equal(researchFailureMessage({ error: 'Research found no usable sources.' }, 'tor'),
    'The reviewed Tor index found no matching sources. Your reserved credits were returned.');
  assert.equal(researchFailureMessage({ output: [{ output: { error: 'Research found no usable sources.' } }] }, 'web'),
    'No usable sources were found. Your reserved credits were returned.');
  assert.equal(researchFailureMessage({ error: 'private internal provider details' }, 'deep'),
    'Research did not complete. Your reserved credits were returned.');
});

test('the local preview reads progress, identifies excerpts, and confines its service key to loopback', async () => {
  const env = { MORPHLY_LOCAL_RESEARCH_ORIGIN: 'http://127.0.0.1:8310', MORPHLY_LOCAL_RESEARCH_TOKEN: 'fixture' };
  const stages = [];
  const preview = localResearchClient(env, async (url, options) => {
    assert.equal(url.href, 'http://127.0.0.1:8310/api/research');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer fixture');
    return new Response([
      { stage: 'searching' }, { stage: 'completed', sources: [{ title: 'Fixture',
        url: 'https://www.torproject.org/', text: 'Source excerpt', provider: 'ddgs', evidence: 'search_excerpt' }] },
    ].map(JSON.stringify).join('\n') + '\n');
  });
  assert.throws(() => localResearchClient({ ...env, MORPHLY_LOCAL_RESEARCH_ORIGIN: 'https://search.example.org' }), /loopback/);
  const result = await preview({ researchProfile: 'web', prompt: 'Search a public topic' }, undefined, stage => stages.push(stage));
  assert.deepEqual(stages, ['searching', 'completed']);
  assert.match(result.text, /Local retrieval preview/);
  assert.equal(result.sources[0].evidence, 'search_excerpt');
  assert.deepEqual(result.usage, { credits: 18, kind: 'demo' });
});

test('length-limited replies are detected without labelling natural endings as cut off', () => {
  const partial = { output: { partial: 'The first' } };
  const capped = { output: { answer: 'The first part', finish_reason: 'length' } };
  assert.equal(answerLimitReached([partial, capped], 'chat', true), true);
  assert.equal(answerLimitReached({ choices: [{ finish_reason: 'length' }] }, 'research'), true);
  assert.equal(answerLimitReached({ finish_reason: 'stop', metrics: { output_tokens: 192 } }, 'chat', true), false);
  assert.equal(answerLimitReached({ metrics: { output_tokens: 192 } }, 'chat', true), true);
  assert.equal(answerLimitReached({ metrics: { generated_tokens: 640 } }, 'reason'), true);
  assert.equal(answerLimitReached({ metrics: { output_tokens: 191 } }, 'chat', true), false);
});

test('Fast Chat requests a non-thinking stream and accepts cumulative answer text only', async () => {
  const requests = [];
  const inference = createInference({ key: 'test-only', endpoint: 'endpoint-test',
    async transport(url, options) {
      requests.push({ url, options });
      return Response.json(options.body ? { id: 'test-job' } : { stream: [
        { output: { partial: 'A' } }, { output: { partial: 'An answer' } },
        { output: { partial: '<think>private' } }, { output: { reasoning_content: 'private' } },
      ] });
    },
  });
  await inference.submit({ mode: 'chat', prompt: 'Hello', stream: true });
  const { input } = JSON.parse(requests[0].options.body);
  assert.equal(input.fast_chat, true);
  assert.equal(input.deep_reasoning, false);
  assert.equal(streamedAnswer(await inference.stream('test-job')), 'An answer');
});

test('Build enhancements keep the user’s revision and carry the current page to the model', () => {
  const page = { ...buildPage('a website'), title: 'Northbridge Commercial Banking' };
  const draft = 'morre professional';
  const enhanced = enhancePrompt(draft, 'build', page.title);
  assert.ok(enhanced.includes(draft));
  assert.ok(enhanced.includes(page.title));
  assert.match(enhanced, /professional theme/);
  assert.match(enhancePrompt('check recent changes', 'research'), /authoritative sources/);
  const long = 'x'.repeat(6000);
  assert.equal(enhancePrompt(long, 'build'), long);
  const messages = buildMessages({ mode: 'build', prompt: draft, currentPage: page });
  assert.match(messages[0].content, /preserve unrelated copy/);
  assert.match(messages.at(-1).content, /Current page data: .*Northbridge Commercial Banking/);
  const revised = generatedPage(JSON.stringify({ ...page, theme: 'professional',
    headline: 'Banking built around your business', sectionTitle: 'Business services',
    chartTitle: 'Clients by industry', bars: [['Manufacturing', 24]],
  }));
  const html = artifactHtml(revised, true);
  assert.ok(html.includes('<body class="professional">'));
  assert.match(html, /<h1 id="page-title">Banking built around your business<\/h1>/);
  assert.match(html, /Business services<\/h2>[\s\S]*Clients by industry<\/h2>/);
  assert.match(html, /<meter min="0" max="24" value="24" aria-hidden="true">/);
  assert.equal(html.match(/<style>[\s\S]+?<\/style>/)[0], artifactHtml(page, true).match(/<style>[\s\S]+?<\/style>/)[0]);
  assert.equal(generatedPage(JSON.stringify({ ...page, theme: '" onclick="bad' })).theme, undefined);
});

test('assistant answers format Markdown with links and table alignment compatible with workspace security', () => {
  const formatAnswer = createAnswerFormatter(MarkdownIt);
  const html = formatAnswer([
    '# Summary', '**First** step', '- One\n- Two', '\x60\x60\x60js\nconst count = 2;\n\x60\x60\x60',
    '| Item | Count |\n| --- | ---: |\n| Sample | 2 |',
    '[Source](https://example.com) [Unsafe](javascript:alert(1)) ![Image](https://example.com/image.png)',
    '<script>example()</script>',
  ].join('\n\n'));
  assert.match(html, /<h2>Summary<\/h2>/);
  assert.match(html, /<strong>First<\/strong>/);
  assert.match(html, /<ul>\s*<li>One<\/li>/);
  assert.match(html, /<pre><code class="language-js">const count = 2;/);
  assert.match(html, /<td class="align-right">2<\/td>/);
  assert.match(html, /href="https:\/\/example.com" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(html, /href="javascript|<img\b|<script\b| style=/);
});

test('uses a fixed search endpoint and bounds the Runpod message and reasoning request', async () => {
  const requests = [];
  const inference = createInference({
    key: 'test-only', endpoint: 'endpoint-test', searchKey: 'test-only',
    async transport(url, options) {
      requests.push({ url: new URL(url), options });
      if (url.startsWith('https://api.search.brave.com/')) {
        return Response.json({ web: { results: [
          { title: 'Source', url: 'https://sources.example.test/', description: 'Current facts.', page_age: '2026-12-01T00:00:00Z' },
          { title: 'Rejected', url: 'http://sources.example.test/', description: 'Plain HTTP.' },
        ] } });
      }
      return Response.json({ id: 'test-job' });
    },
  });
  const sources = await inference.search('Research what is current');
  assert.equal(sources.length, 1);
  assert.equal(sources[0].date, '2026-12-01');
  assert.equal(requests[0].url.pathname, '/res/v1/web/search');
  assert.equal(requests[0].url.searchParams.get('safesearch'), 'off');
  assert.equal(await inference.submit({
    mode: 'reason', prompt: 'x'.repeat(6000), sources, memory: Array(6).fill('m'.repeat(500)),
    history: Array.from({ length: 8 }, (_, index) => ({ role: index % 2 ? 'assistant' : 'user', content: 'h'.repeat(1300) })),
  }), 'test-job');
  const request = requests[1];
  assert.equal(request.url.href, 'https://api.runpod.ai/v2/endpoint-test/run');
  const { input, policy } = JSON.parse(request.options.body);
  assert.equal(input.deep_reasoning, true);
  assert.ok(input.messages.reduce((sum, message) => sum + message.content.length, 0) <= 10500);
  assert.ok(input.messages.at(-1).content.includes('Current facts.'));
  assert.ok(input.messages.at(-1).content.includes('2026-12-01'));
  assert.equal(policy.executionTimeout, 690000);
  assert.equal(policy.ttl, 840000);
  assert.equal(request.options.redirect, 'error');
});
