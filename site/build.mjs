import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { features } from './pages.mjs';

const origin = 'https://ai.morphly.fun';
const homePath = '/welcome';
const workspace = '/';
const output = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../public/', import.meta.url));
const env = process.env;

function escape(value) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function verification(name, value) {
  return /^[a-z0-9_-]{8,120}$/i.test(value ?? '') ? '<meta name="' + name + '" content="' + value + '">' : '';
}

const clarityId = /^[a-z0-9]{5,24}$/i.test(env.MORPHLY_CLARITY_PROJECT_ID ?? '') ? env.MORPHLY_CLARITY_PROJECT_ID : null;
const reviewsUrl = /^https:\/\/(?:www\.)?trustpilot\.com\/review\/[a-z0-9.-]+\/?$/i.test(env.MORPHLY_TRUSTPILOT_URL ?? '')
  ? env.MORPHLY_TRUSTPILOT_URL
  : null;
// Prices come from the admin app, so /pricing.js fills them in when the page opens.
const textPricing = `<li><h3>See the cost of a reply</h3><p>Morphly shows the most a request can cost before you send it, and charges for what it uses.<span id="request-prices"></span></p></li>`;

function workspaceLink(mode) {
  return mode ? workspace + '?mode=' + mode : workspace;
}

function frame({ path, title, description, body }) {
  const canonical = origin + path;
  const pageTitle = escape(title + ' | Morphly');
  const summary = escape(description);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${pageTitle}</title>
  <meta name="description" content="${summary}">
  <link rel="canonical" href="${canonical}">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="icon" href="/morphly-icon-32.png" sizes="32x32" type="image/png">
  <link rel="icon" href="/morphly-icon-192.png" sizes="192x192" type="image/png">
  <link rel="apple-touch-icon" href="/morphly-icon-180.png">
  <meta property="og:site_name" content="Morphly">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${pageTitle}">
  <meta property="og:description" content="${summary}">
  <meta property="og:url" content="${canonical}">
  ${path === homePath ? verification('google-site-verification', env.MORPHLY_GOOGLE_SITE_VERIFICATION) : ''}
  ${path === homePath ? verification('msvalidate.01', env.MORPHLY_BING_SITE_VERIFICATION) : ''}
  <link rel="preload" href="/instrument-serif.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/marketing.css">
  ${clarityId ? `<meta name="morphly-clarity-project" content="${clarityId}">
  <script src="/marketing.js" defer></script>` : ''}
  ${path === '/pricing' ? '<script src="/pricing.js" type="module"></script>' : ''}
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="masthead wrap">
    <a class="wordmark" href="${homePath}"><img class="wordmark-logo" src="/morphly-logo.png" alt="Morphly" width="135" height="30"></a>
    <nav aria-label="Main navigation">
      <a href="${homePath}#features">Features</a>
      <a href="/pricing"${path === '/pricing' ? ' aria-current="page"' : ''}>Pricing</a>
      <a class="button button-small" href="${workspace}">Open workspace <span aria-hidden="true">↗︎</span></a>
    </nav>
  </header>
  <main id="main" class="wrap">${body}</main>
  <footer class="footer wrap">
    <a class="wordmark" href="${homePath}"><img class="wordmark-logo" src="/morphly-logo.png" alt="Morphly" width="135" height="30"></a>
    <nav aria-label="Footer navigation">
      <a href="${homePath}#features">Features</a>
      <a href="/pricing">Pricing</a>
      <a href="${homePath}#install">Install on mobile</a>
      <a href="/terms">Terms</a>
      <a href="/privacy">Privacy</a>
      <a href="/acceptable-use">Acceptable use</a>
      <a href="/refunds">Refunds</a>
      ${reviewsUrl ? `<a href="${reviewsUrl}" rel="noopener noreferrer">Read or leave a review</a>` : ''}
      ${clarityId ? '<button type="button" id="analytics-settings">Analytics preferences</button>' : ''}
    </nav>
  </footer>
  ${clarityId ? `<dialog id="analytics-dialog" aria-labelledby="analytics-title">
    <h2 id="analytics-title">Analytics preferences</h2>
    <p>Optional Microsoft Clarity analytics help us understand how people use these public pages.</p>
    <form method="dialog"><button value="off">Decline</button><button class="button" value="on">Allow analytics</button></form>
  </dialog>` : ''}
</body>
</html>
`;
}

function featureLinks(items) {
  return `<ul class="feature-list">${items.map(item => `<li>
    <a href="/features/${item.slug}">
      <h3>${escape(item.name)}</h3>
      <p>${escape(item.description)}</p>
      <span aria-hidden="true">↗︎</span>
    </a>
  </li>`).join('')}</ul>`;
}

const home = frame({
  path: homePath,
  title: 'AI Chat, Web Research, and Website Builder',
  description: 'Use Morphly for AI chat, web research with source links, and website previews. Eligible accounts receive 100 free signup credits.',
  body: `<section class="hero">
    <div class="hero-copy">
      <h1>Ask better questions. <em>Make things.</em></h1>
      <p>Use Morphly AI Chat to write, research with source links, and build a website you can preview. Eligible new accounts receive 100 free credits.</p>
      <div class="actions"><a class="button" href="${workspace}">Open workspace <span aria-hidden="true">↗︎</span></a>
      <a class="quiet-link" href="#features">Explore features <span aria-hidden="true">↓</span></a></div>
    </div>
    <figure class="workspace-example">
      <figcaption>Example workspace</figcaption>
      <div class="example-title"><span class="mark" aria-hidden="true">✦</span><strong>Website Builder</strong></div>
      <p class="example-prompt">Build a one-page site for a coastal café called Northwind.</p>
      <div class="example-result">
        <div class="example-bar">Preview</div>
        <div class="cafe">
          <p>COASTAL CAFÉ</p>
          <strong>Northwind</strong>
          <p>A slow breakfast by the water.</p>
          <div class="cafe-line"><span>Citrus oats</span><span>9</span></div>
          <div class="cafe-line"><span>Soft egg on toast</span><span>7</span></div>
        </div>
      </div>
    </figure>
  </section>
  <section id="features" class="section">
    <h2>Choose what you want to do.</h2>
    ${featureLinks(features)}
  </section>
  <section class="section" id="install">
    <h2>Install Morphly on your phone</h2>
    <p>Open the <a href="${workspace}">Morphly workspace</a> on your phone. On iPhone, use Safari’s Share menu and choose Add to Home Screen. On Android, use Chrome’s menu and choose Install app or Add to Home screen.</p>
  </section>
  <section class="credit-band">
    <div><h2>Pay as you go.</h2><p>Top up your wallet when you need more credits.</p></div>
    <a class="quiet-link" href="/pricing">See credit pricing <span aria-hidden="true">↗︎</span></a>
  </section>`,
});

function featurePage(feature) {
  const { name, title, slug, mode, heading, description, intro, prompt, uses } = feature;
  return frame({
    path: '/features/' + slug,
    title, description,
    body: `<section class="feature-hero">
      <div><a class="crumb" href="${homePath}#features">← All features</a>
      <h1>${escape(heading)}</h1><p>${escape(intro)}</p>
      <a class="button" href="${workspaceLink(mode)}">Open ${escape(name)} <span aria-hidden="true">↗︎</span></a></div>
      <aside class="prompt-example"><h2>Try this prompt</h2><blockquote>${escape(prompt)}</blockquote></aside>
    </section>
    <section class="section"><h2>How to use ${escape(name)}</h2>
      <ol class="use-list">${uses.map(([label, detail]) => `<li><h3>${escape(label)}</h3><p>${escape(detail)}</p></li>`).join('')}</ol>
    </section>
    <section class="section related"><h2>Explore more</h2>${featureLinks(features.filter(item => item.slug !== slug))}</section>`,
  });
}

const pricing = frame({
  path: '/pricing',
  title: 'Pay-as-you-go AI Credits',
  description: 'See how Morphly credits work, how to top up your wallet, and where to review usage.',
  body: `<section class="feature-hero"><div><h1>Credits when you need them.</h1>
    <p>Morphly uses a pay-as-you-go wallet. Eligible new accounts receive 100 free credits and can top up when needed.</p>
    <a class="button" href="${workspace}">Open workspace <span aria-hidden="true">↗︎</span></a></div>
    <aside class="prompt-example"><h2>Top up your way</h2>
    <p class="starting-price" id="starting-price" hidden></p>
    <p>Choose an amount in your wallet to see how many credits it buys. Bachs shows the total and any processing fee before payment.</p></aside>
  </section>
  <section class="section"><h2>How credits work</h2>
    <ol class="use-list">
      <li><h3>Choose a top-up</h3><p>Sign in, open Wallet, and choose how many credits to add. Checkout is available for eligible accounts.</p></li>
      ${textPricing}
      <li><h3>Check your wallet</h3><p>See what’s available, what’s reserved for active requests, and your recent usage.</p></li>
    </ol></section>`,
});

const pages = [
  { path: homePath, file: 'marketing-home.html', html: home },
  ...features.map(feature => ({
    path: '/features/' + feature.slug,
    file: 'marketing-' + feature.slug + '.html',
    html: featurePage(feature),
  })),
  { path: '/pricing', file: 'marketing-pricing.html', html: pricing },
];
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  pages.map(page => '  <url><loc>' + origin + page.path + '</loc></url>').join('\n') + '\n</urlset>\n';
const robots = [
  'User-agent: *', 'Disallow: /',
  'Allow: /$',
  ...pages.map(({ path }) => 'Allow: ' + path + '$'),
  'Allow: /privacy$', 'Allow: /terms$', 'Allow: /acceptable-use$', 'Allow: /refunds$',
  'Allow: /sitemap.xml$', 'Allow: /marketing.css$', 'Allow: /marketing.js$', 'Allow: /instrument-serif.woff2$',
  'Allow: /manifest.webmanifest$', 'Allow: /morphly-icon-180.png$', 'Allow: /morphly-icon-192.png$', 'Allow: /morphly-icon-512.png$',
  'Allow: /morphly-icon-32.png$', 'Allow: /morphly-logo.png$',
  'Sitemap: ' + origin + '/sitemap.xml',
].join('\n') + '\n';

const [vercelConfig, studioTemplate] = await Promise.all([
  readFile(new URL('../vercel.json', import.meta.url), 'utf8'),
  readFile(new URL('../public/studio.html', import.meta.url), 'utf8'),
]);
const studioPolicy = JSON.parse(vercelConfig).headers
  .find(rule => rule.source === '/:path(studio|studio\\.html)')
  ?.headers.find(header => header.key === 'Content-Security-Policy')?.value;
if (!studioPolicy) throw new Error('Creative Studio is missing its Content-Security-Policy.');
// Vercel can omit CSP from a 304. Change the HTML validator whenever the Studio policy changes.
const studioPolicyHash = createHash('sha256').update(studioPolicy).digest('hex');
const studioPolicyMarker = /(<meta name="morphly-studio-policy" content=")[^"]*(")/;
if (!studioPolicyMarker.test(studioTemplate)) throw new Error('Creative Studio is missing its policy marker.');
const studioHtml = studioTemplate.replace(studioPolicyMarker, (_, before, after) => before + studioPolicyHash + after);

await mkdir(output, { recursive: true });
await Promise.all([
  ...pages.map(page => writeFile(resolve(output, page.file), page.html)),
  writeFile(resolve(output, 'studio.html'), studioHtml),
  writeFile(resolve(output, 'robots.txt'), robots),
  writeFile(resolve(output, 'sitemap.xml'), sitemap),
  copyFile(new URL('../node_modules/markdown-it/dist/browser/markdown-it.esm.min.mjs', import.meta.url),
    resolve(output, 'vendor-markdown-it.js')),
  copyFile(new URL('../node_modules/markdown-it/LICENSE', import.meta.url), resolve(output, 'vendor-markdown-it-license.txt')),
]);
console.log('Built ' + pages.length + ' public Morphly pages, robots.txt, and sitemap.xml.');
