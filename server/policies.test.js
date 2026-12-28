import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const policies = ['privacy', 'terms', 'acceptable-use', 'refunds'];

test('every policy is served and linked from sign-up, checkout and the other policies', async () => {
  const [config, local, workspace, site] = await Promise.all(['vercel.json', 'server/index.js', 'public/workspace.html', 'site/build.mjs'].map(read));
  const { rewrites, redirects } = JSON.parse(config);
  for (const policy of policies) {
    const html = await read('public/' + policy + '.html');
    for (const other of policies) assert.ok(html.includes('href="/' + other + '"'), policy + ' links to ' + other);
    assert.ok(rewrites.some(rule => rule.source === '/' + policy && rule.destination === '/' + policy + '.html'));
    assert.ok(redirects.at(-1).source.includes('|' + policy + '|'));
    assert.ok(local.includes("['/" + policy + "', '" + policy + ".html'"));
    assert.ok(workspace.includes('href="/' + policy + '"'));
    assert.ok(site.includes('href="/' + policy + '"'));
  }
});
