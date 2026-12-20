import assert from 'node:assert/strict';
import { test } from 'node:test';
import MarkdownIt from 'markdown-it';
import { createAnswerFormatter } from '../public/answer-format.js';
import { artifactHtml, buildPage } from '../public/artifact.js';
import { enhancePrompt } from '../public/prompt-enhancer.js';
import { answerLimitReached, buildMessages, createInference, finalAnswer, generatedPage, streamedAnswer } from './inference.js';

test('the approved worker returns final content only', () => {
  assert.equal(finalAnswer({ choices: [{ message: { reasoning_content: 'private', content: 'Answer' } }] }), 'Answer');
  assert.equal(finalAnswer({ answer: '<think>private</think>Answer' }), 'Answer');
  assert.equal(finalAnswer({ answer: '<think>unfinished private draft' }), '');
  assert.equal(finalAnswer({ choices: [{ message: { reasoning_content: 'no answer' } }] }), '');
  assert.equal(finalAnswer([{ partial: 'Answer' }, { answer: 'Answer complete' }]), 'Answer complete');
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
