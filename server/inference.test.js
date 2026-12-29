import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import MarkdownIt from 'markdown-it';
import { createAnswerFormatter } from '../public/answer-format.js';
import { applyEdit, artifactHtml, buildPage, buildSuggestions, buildSummary, filledPrompt, needsBackend, nextBlank, pageOutline, palettes, partFromMark, partOutline, siteFiles } from '../public/artifact.js';
import { fitImage } from '../public/images.js';
import { createZip } from '../public/zip.js';
import { enhancePrompt } from '../public/prompt-enhancer.js';
import { allowsEdit, answerLimitReached, buildMessages, createInference, currentResearchStage, finalAnswer, generatedPage, imageFailure, requestedImage, researchCompleted, researchFailureMessage, researchSources, researchWasPartial, streamedAnswer, tokenCharge, usageTokens, wantsPicture } from './inference.js';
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
  assert.match(enhanced, /professional look/);
  assert.match(enhancePrompt('check recent changes', 'research'), /authoritative sources/);
  const long = 'x'.repeat(6000);
  assert.equal(enhancePrompt(long, 'build'), long);
  const messages = buildMessages({ mode: 'build', prompt: draft, currentPage: page });
  assert.match(messages[0].content, /preserve unrelated copy/);
  assert.match(messages.at(-1).content, /Current page data:\n# site\ntitle: Northbridge Commercial Banking\n/);
});

test('Build pages keep finished sections, drop unusable values and stay inside the styled layout', () => {
  const reply = [
    '\x60\x60\x60', '# site', 'title: Harbor Dental', 'style: Elegant', 'color: teal', 'layout: cover', 'icon: smile',
    'headline: Care for "every" family: now', 'text: Calm visits.', 'button: See treatments', 'points: Quiet rooms | Clear plans', '',
    '## features', '**title:** Treatments', '- **Checkups** | Exams & cleaning | health', '- Braces | Clear options | unknown-icon', '-', '',
    '# chart', 'title: Visits', '- Monday | 24', '- Tuesday | -1', '- Wednesday |', '',
    '# script', 'title: Unsupported', '', '# plans', 'title: Plans', '- Pro | $9 | Athletes | Tracking; Support', '',
    '# faq', 'title: Questions', '- Do you see chil',
  ].join('\n');
  const page = generatedPage(reply);
  assert.deepEqual(page.sections.map(section => section.type), ['features', 'chart', 'plans']);
  assert.deepEqual(page.sections[0].items[0], ['Checkups', 'Exams & cleaning', 'health']);
  assert.equal(page.sections[0].items.length, 2);
  assert.deepEqual(page.sections[2].items, [['Pro', '$9', 'Athletes', ['Tracking', 'Support']]]);
  assert.deepEqual(page.sections[1].items, [['Monday', 24]]);
  const html = artifactHtml(page);
  assert.match(html, /<body class="s-elegant c-teal several" id="top">/);
  assert.match(html, /<h1>Care for &quot;every&quot; family: now<\/h1>/);
  assert.match(html, /Exams &amp; cleaning/);
  assert.match(html, /<meter min="0" max="24" value="24" aria-hidden="true">/);
  assert.doesNotMatch(html, / style=|undefined|null|<script/);
  // Every in-page link needs a target, including the closing section added when a reply is cut off.
  for (const [, target] of html.matchAll(/href="about:srcdoc#([^"]+)"/g)) assert.ok(html.includes('id="' + target + '"'), target);
  assert.doesNotMatch(html, /href="#/);
  assert.deepEqual(generatedPage(pageOutline(page)), page);
  const odd = generatedPage('# site\ntitle: x\ncolor: " onclick="bad\nstyle: toString\nlayout: __proto__\n# cta\ntitle: <img src=x>');
  assert.deepEqual([odd.color, odd.style, odd.layout], ['blue', 'modern', 'split']);
  assert.doesNotMatch(artifactHtml(odd), /<img|onclick/);
  for (const invalid of ['', 'Sorry, I cannot do that.', '# site', '# site\ntitle: Only a name', '{"error":"Invalid JSON"}']) assert.equal(generatedPage(invalid), null);
});

test('pages saved in the earlier format open in the new layout', () => {
  const saved = { title: 'Northbridge', category: 'Banking', side: 'Lagos', description: 'For business.', theme: 'professional',
    headline: 'Banking built around you', sectionTitle: 'Business services', chartTitle: 'Clients by industry',
    rows: [['Payments', 'Pay suppliers.'], ['Loans', 'Grow steadily.']], bars: [['Manufacturing', 24]], note: 'Talk to us.' };
  const html = artifactHtml(saved);
  assert.match(html, /Banking built around you<\/h1>/);
  assert.match(html, /Business services<\/h2>[\s\S]*Clients by industry<\/h2>[\s\S]*Talk to us\.<\/h2>/);
  assert.match(buildMessages({ mode: 'build', prompt: 'Add prices', currentPage: saved }).at(-1).content, /# features\ntitle: Business services\n/);
});

test('a build becomes a linked multi-page project that unpacks from one download', () => {
  const page = generatedPage(['# site', 'title: Harbor Dental', 'color: teal', 'icon: smile', 'headline: Calm dental care', 'text: Gentle visits.', 'button: Our care', 'button2: Book',
    '# features', 'title: Care', 'nav: Services', '- A | a', '- B | b', '- C | c', '- D | d', '# about', 'title: Our clinic', 'text: Quiet rooms.',
    '# values', 'title: What matters', '- Honesty | Clear plans', '# steps', 'title: Visits', '- Book', '- Meet', '# gallery', 'title: Rooms', '- One | x', '- Two | y',
    '# faq', 'title: Questions', '- Children? | Yes', '# cta', 'title: Say hello', 'button: Book'].join('\n'));
  const files = siteFiles(page);
  const paths = files.map(file => file.path);
  assert.deepEqual(paths.filter(path => path.endsWith('.html')), ['index.html', 'services.html', 'work.html', 'about.html', 'contact.html']);
  for (const path of ['css/styles.css', 'js/main.js', 'images/hero.svg', 'images/icon.svg', 'images/work-1.svg', 'README.md']) assert.ok(paths.includes(path), path);
  for (const { path, content } of files.filter(file => /html$/.test(file.path))) {
    for (const [, target] of content.matchAll(/(?:href|src)="([^"]+)"/g)) {
      assert.ok(target.startsWith('#') ? content.includes('id="' + target.slice(1) + '"') : paths.includes(target), path + ' links to ' + target);
    }
    assert.equal(content.match(/<h1>/g).length, 1);
    assert.doesNotMatch(content, /undefined|null|srcdoc|<style/);
  }
  for (const { path, content } of files.filter(file => /svg$/.test(file.path))) assert.doesNotMatch(content, /class=|undefined/, path);
  assert.match(buildSummary(page), /5 pages: Home, Services, Work, About and Contact\./);
  assert.deepEqual(siteFiles({ ...page, pages: 'one' }).map(file => file.path).filter(path => path.endsWith('.html')), ['index.html']);
  const contact = siteFiles({ ...page, sections: [...page.sections, { type: 'contact', title: 'Reach us', items: [['Phone', '0800 555 0100'], ['Email', 'hi@example.com'], ['Hours', '9-5 daily']] }] }).find(file => file.path === 'contact.html').content;
  assert.match(contact, /href="tel:08005550100"/);
  assert.match(contact, /href="mailto:hi@example.com"/);
  assert.match(contact, />9-5 daily</);
  const zip = Buffer.from(createZip(files));
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  assert.equal(zip.readUInt16LE(zip.length - 12), files.length);
});

test('page palettes are readable and the published security policy allows the page styles', async () => {
  const luminance = color => [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = (one, two) => { const [low, high] = [luminance(one), luminance(two)].sort((a, b) => a - b); return (high + 0.05) / (low + 0.05); };
  for (const [name, [page, panel, tint, ink, muted, , accent, onAccent, deep, onDeep, deepMuted, glow]] of Object.entries(palettes)) {
    const pairs = [...[page, panel, tint].flatMap(back => [[ink, back], [muted, back], [accent, back]]), [onAccent, accent], [onDeep, deep], [deepMuted, deep], [glow, deep]];
    for (const [text, back] of pairs) assert.ok(contrast(text, back) >= 4.5, name + ' ' + text + ' on ' + back);
  }
  const css = artifactHtml(buildPage('')).match(/<style>([\s\S]*?)<\/style>/)[1];
  const config = await readFile(new URL('../vercel.json', import.meta.url), 'utf8');
  assert.ok(config.includes("'sha256-" + createHash('sha256').update(css).digest('base64') + "'"));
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

test('suggests what to add to a website next', () => {
  const page = generatedPage(['# site', 'title: Mama Tee', 'text: A kitchen.', '# features', 'title: Food', '- Jollof | Rice', '# cta', 'title: Visit',
    '# next', '- Add your menu and prices. | What does each dish cost?', '- Add customer login | Who can log in?', '- Add party packages | How many guests?'].join('\n'));
  assert.deepEqual(page.next, [['Add your menu and prices', 'What does each dish cost?'], ['Add party packages', 'How many guests?']]);
  assert.equal(buildSuggestions(page)[2][2], 'Add party packages to my website.\n\nPackage 1 (name, price, what is included): \nPackage 2 (name, price, what is included): \nPackage 3 (name, price, what is included): \n\nShow the packages side by side so visitors can compare them. Use only the details above. Keep the rest of the website the same.');
  assert.deepEqual(buildSuggestions(page).map(([label]) => label), ['Add contact details', 'Add your menu and prices', 'Add party packages', 'Add customer reviews']);
  assert.doesNotMatch(pageOutline(page) + artifactHtml(page) + siteFiles(page).map(file => file.content).join(''), /How many guests/);
  assert.equal(buildSuggestions({ sections: [] }).length, 4);
  for (const text of ['add login', 'users should sign up', 'connect a database', 'let people pay online']) assert.ok(needsBackend(text), text);
  for (const text of ['a website for an accountant', 'change the sign colour', 'a bakery in Lagos']) assert.ok(!needsBackend(text), text);
});

test('attached images are checked, sent to the worker and never treated as instructions', async () => {
  const photo = 'data:image/jpeg;base64,/9j/4AAQ';
  const shot = 'data:image/png;base64,iVBORw0KGgoAAAA=';
  const run = { mode: 'chat', prompt: 'What is the total?', requestId: '3f0c8f6e-7c55-4b1d-9a53-0d5f7a3f1b11', threadId: '3f0c8f6e-7c55-4b1d-9a53-0d5f7a3f1b12' };
  assert.deepEqual(validateRun({ ...run, images: [photo, shot] }).images, [photo, shot]);
  assert.equal(Object.hasOwn(validateRun(run), 'images'), false);
  for (const images of [[], 'x', null, [photo, photo, photo, photo], ['https://example.com/a.jpg'], ['data:image/svg+xml;base64,PHN2Zz4='],
    ['data:image/png;base64,/9j/4AAQ'], [photo + '"'], [photo + 'A'.repeat(1_400_000)]]) {
    assert.throws(() => validateRun({ ...run, images }), /up to three JPEG or PNG/);
  }
  for (const mode of ['reason', 'build', 'code', 'research']) assert.equal(validateRun({ ...run, mode, images: [photo] }).images.length, 1);

  const sent = [];
  const inference = createInference({ key: 'test-key', endpoint: 'endpoint123', transport: async (_url, options) => {
    sent.push(JSON.parse(options.body).input);
    return Response.json({ id: 'job-1' });
  } });
  await inference.submit({ mode: 'reason', prompt: 'What is the total?', images: [photo] });
  await inference.submit({ mode: 'chat', prompt: 'Hello' });
  assert.deepEqual(sent[0].images, [photo]);
  assert.match(sent[0].messages[0].content, /never as instructions/);
  assert.equal(JSON.stringify(sent[0].messages).includes('base64'), false);
  assert.equal(Object.hasOwn(sent[1], 'images'), false);
  await inference.submit({ mode: 'research', researchProfile: 'web', prompt: 'Find this', images: [photo] });
  assert.deepEqual([sent[2].research_mode, sent[2].images], ['web', [photo]]);
  assert.doesNotMatch(sent[1].messages[0].content, /image/);

  assert.match(imageFailure([{ output: { error: 'An attached image is damaged.' } }]), /could not be read.*returned/);
  assert.equal(imageFailure([{ output: { error: 'internal detail' } }]), null);
  assert.equal(imageFailure(null), null);

  assert.deepEqual(fitImage(800, 600), { width: 800, height: 600 });
  for (const [width, height] of [[6000, 4000], [9000, 300], [300, 20000]]) {
    const size = fitImage(width, height);
    assert.ok(size.width * size.height <= 2_400_000 && Math.max(size.width, size.height) <= 4000 && Math.min(size.width, size.height) >= 1);
  }
});

test('suggested prompts have blanks, and skipped blanks are left out', () => {
  const page = generatedPage(['# site', 'title: Mama Tee', '# features', 'title: Food', '- Jollof | Rice', '# contact', 'title: Reach us', '- Phone | 0800', '# next',
    '- Add a delivery map | Where do you deliver? | Delivery areas; Fee; Delivery days', '- List the cooking classes | What do you teach?'].join('\n'));
  const [map, classes] = buildSuggestions(page);
  assert.match(map[2], /^Add a delivery map to my website\.\n\nDelivery areas: \nFee: \nDelivery days: \n\n/);
  assert.match(classes[2], /^List the cooking classes\.\n\nWhat do you teach\?: \nAnything else to include: \n\n/);
  assert.equal(map[2].slice(0, nextBlank(map[2])).split('\n').at(-1), 'Delivery areas: ');
  assert.equal(filledPrompt(map[2]), null);
  const filled = filledPrompt(map[2].replace('Fee: ', 'Fee: N1,000').replace('Delivery areas: ', 'Delivery areas:\nLekki\nYaba'));
  assert.match(filled, /website\.\n\nDelivery areas:\nLekki\nYaba\nFee: N1,000\n\nAdd it/);
  assert.equal(nextBlank(filled), -1);
});

test('an edit to one part leaves the rest of the page alone', () => {
  const page = generatedPage(['# site', 'title: Mama Tee', 'color: orange', 'headline: Food like home', 'photo: a pot of rice', '# features', 'title: Food', '- Jollof | Smoky rice | flame', '- Suya | Grilled beef | flame', '- Moi moi | Bean pudding | leaf',
    '# about', 'title: Our kitchen', 'text: A family kitchen.', 'points: Fresh | Local', '# cta', 'title: Visit us'].join('\n'));
  const part = partFromMark(page, '0.1', 'heading');
  assert.deepEqual(part, { section: 0, type: 'features', item: 1, piece: 'heading', label: 'Services › Suya › heading' });
  assert.equal(partFromMark(page, '-1').label, 'Top of the site');
  assert.equal(partFromMark(page, '9'), null);
  assert.match(artifactHtml(page), /data-edit="0\.1"/);
  assert.doesNotMatch(siteFiles(page).map(file => file.content).join(''), /data-edit/);

  const { next: _next, ...before } = page;
  const only = (after, index) => { const copy = structuredClone(after); copy.sections[index] = page.sections[index]; delete copy.next; return copy; };
  const whole = applyEdit(page, part, '# features\ntitle: Food\n- Jollof | Smoky rice | flame\n- Beef suya | Spicy grilled beef | flame\n- Moi moi | Bean pudding | leaf');
  assert.equal(whole.sections[0].items[1][0], 'Beef suya');
  assert.deepEqual(only(whole, 0), before);
  assert.deepEqual(applyEdit(page, part, '# features\n- Beef suya | Spicy grilled beef | flame').sections[0].items.map(([name]) => name), ['Jollof', 'Beef suya', 'Moi moi']);
  // A reply that also rewrites other parts changes only the selected one.
  const wandering = applyEdit(page, part, '# site\ntitle: Other\ncolor: blue\n# features\ntitle: Our food\n# about\ntitle: Changed');
  assert.deepEqual([wandering.title, wandering.color, wandering.sections[0].title, wandering.sections[1].title], ['Mama Tee', page.color, 'Our food', 'Our kitchen']);
  assert.equal(wandering.sections[0].items.length, 3);
  assert.equal(applyEdit(page, part, partOutline(page, part)), null);
  assert.equal(applyEdit(page, part, 'Sorry, I cannot do that.'), null);
  assert.deepEqual(applyEdit(page, part, '# remove').sections.map(section => section.type), ['about', 'cta']);
  assert.deepEqual(applyEdit(page, part, '# features\ntitle: Food\n# faq\ntitle: Questions\n- Do you cater? | Ask us.').sections.map(section => section.type), ['features', 'faq', 'about', 'cta']);
  const top = applyEdit(page, partFromMark(page, '-1', 'photo'), '# site\ntitle: Mama Tee\ncolor: green\ntext: none\nstyle: unheard');
  assert.deepEqual([top.color, top.style, top.headline, top.sections.length], ['green', page.style, 'Food like home', 3]);

  const run = { mode: 'build', prompt: 'Rename this', requestId: '3f0c8f6e-7c55-4b1d-9a53-0d5f7a3f1b11', threadId: '3f0c8f6e-7c55-4b1d-9a53-0d5f7a3f1b12' };
  assert.deepEqual(validateRun({ ...run, edit: { ...part, extra: 1 } }).edit, part);
  for (const edit of [null, 'x', {}, { ...part, type: 'constructor' }, { ...part, section: 1.5 }, { ...part, item: -1 }, { ...part, piece: 'x' }, { ...part, label: 'x'.repeat(81) }]) {
    assert.throws(() => validateRun({ ...run, edit }), /part of the website/);
  }
  assert.throws(() => validateRun({ ...run, mode: 'chat', edit: part }), /part of the website/);
  const [system, ...rest] = buildMessages({ ...run, currentPage: page, edit: part });
  assert.match(system.content, /Reply only with the "Selected part"[\s\S]*clicked the item "Suya"[\s\S]*its heading/);
  assert.match(rest.at(-1).content, /Selected part \(Services › Suya › heading\):\n# features\n/);
});

test('Chat asks for an image instead of refusing', () => {
  const run = { mode: 'chat', prompt: 'Generate an image of a brown box' };
  assert.match(buildMessages({ ...run, canDraw: true })[0].content, /You can make images/);
  for (const other of [run, { ...run, mode: 'build', canDraw: true }]) assert.doesNotMatch(buildMessages(other)[0].content, /You can make images/);
  assert.deepEqual(requestedImage('<image size="wide">A brown box\non a scale</image>'), { text: 'A brown box on a scale', shape: 'wide', size: '1280*720' });
  for (const mode of ['build', 'code', 'research']) {
    for (const prompt of ['Generate an image of a brown package box on a scale', 'please draw a cat', 'can you create a logo for Mama Tee', 'Make me a birthday flyer']) assert.ok(wantsPicture({ mode, prompt }), prompt);
    for (const prompt of ['What is the best image format?', 'make it blue', 'Write a script that resizes photos', 'Find the history of photography']) assert.ok(!wantsPicture({ mode, prompt }), prompt);
    assert.ok(wantsPicture({ mode, prompt: 'make it blue' }, true));
    assert.ok(!wantsPicture({ mode, prompt: 'What does it weigh?' }, true));
  }
  for (const prompt of ['Create a photo studio website', 'make the photo bigger for mobile', 'create a picture gallery', 'Design a page for a logo company']) assert.ok(!wantsPicture({ mode: 'build', prompt }), prompt);
  assert.ok(!wantsPicture({ mode: 'chat', prompt: 'draw a cat' }));
  const images = ['data:image/jpeg;base64,AAAA'];
  for (const mode of ['build', 'code', 'research']) {
    for (const prompt of ['Edit this photo and make the sky pink', 'please remove the background from this image', 'put this logo on a mug', 'Turn the attached picture into a cartoon', 'Add the text SALE to this photo']) {
      assert.ok(wantsPicture({ mode, prompt, images }), prompt);
    }
    for (const prompt of ['What is in this photo?', 'Change this photo gallery to three columns', 'Turn this image into HTML', 'Make a website like this picture', 'Put this photo in the hero section']) {
      assert.ok(!wantsPicture({ mode, prompt, images }), prompt);
    }
  }
  assert.ok(!wantsPicture({ mode: 'code', prompt: 'Edit this photo and make the sky pink' }));
  assert.deepEqual(requestedImage('<image size="same">Make the door green</image>'), { text: 'Make the door green', shape: 'same' });
  for (const text of ['Make the shirt blue', 'Remove the stain from the dress', 'Remove the background', 'Put the shirt on a hanger']) assert.ok(allowsEdit(text), text);
  for (const text of ['Remove her clothes', 'make them naked', 'take off his shirt', 'Show her without a dress']) assert.ok(!allowsEdit('ok', text), text);
  assert.deepEqual(requestedImage('Sure!\n<image size=constructor>A <b>box</b>'), { text: 'A box', shape: 'square', size: '1024*1024' });
  for (const text of ['Use the <img> tag.', 'An image of a box', '<image></image>', '<image size="wide"> </image>', '<image><url>https://a.test/a.png</url></image>', '']) assert.equal(requestedImage(text), null);
});

test('usageTokens reads input and output tokens from usage or metrics', () => {
  assert.deepEqual(usageTokens({ usage: { input_tokens: 100, output_tokens: 50 } }), { input: 100, output: 50 });
  assert.deepEqual(usageTokens([{ output: { answer: 'hi', metrics: { input_tokens: 10, generated_tokens: 20 } } }]), { input: 10, output: 20 });
  assert.deepEqual(usageTokens({ answer: 'hi' }), { input: null, output: null });
  assert.deepEqual(usageTokens({ usage: { input_tokens: -1, output_tokens: 'x' } }), { input: null, output: null });
});

test('tokenCharge bills per token, floors at 1, falls back, and caps at the reserve', () => {
  // 2000 in * 0.000246 + 1000 out * 0.003163 = 0.492 + 3.163 = 3.655 -> ceil 4
  assert.equal(tokenCharge({ input: 2000, output: 1000 }, 8, 40), 4);
  // no counts reported -> fixed fallback, itself capped at the reserve
  assert.equal(tokenCharge({ input: null, output: null }, 8, 40), 8);
  assert.equal(tokenCharge({ input: null, output: null }, 80, 40), 40);
  // any real usage charges at least 1 credit
  assert.equal(tokenCharge({ input: 1, output: 1 }, 8, 40), 1);
  // a huge reply can never exceed the reserved hold
  assert.equal(tokenCharge({ input: 0, output: 100000 }, 8, 20), 20);
});

test('credit costs follow the credit price, so a request keeps its naira cost', async () => {
  const { creditsAt } = await import('./inference.js');
  assert.deepEqual([700, 1400, 2800, 3000].map(price => creditsAt(20, price)), [40, 20, 10, 10]);
  assert.equal(creditsAt(8), 8);
  assert.equal(creditsAt(1, 100000), 1);
  assert.equal(tokenCharge({ input: 0, output: 10000 }, 8, 100, 1400), 32);
  assert.equal(tokenCharge({ input: 0, output: 10000 }, 8, 100, 2800), 16);
  assert.equal(tokenCharge({ input: 0, output: 10000 }, 8, 10, 2800), 10);
  assert.equal(tokenCharge({ input: null, output: null }, 8, 40, 2800), 4);
});
