import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createAuthLinks, newPassword } from './auth-links.js';
import { createPreviewHandler } from './preview-http.js';

const origin = 'https://morphly.example.test';
const authURL = new URL('https://provider.example.test');
const user = {
  id: 'c527ea9b-564e-4bec-93c9-a62ed2a55962',
  email: 'user@example.test',
  email_confirmed_at: '2026-12-20',
  identities: [{ provider: 'google' }],
};
const newCredentials = { password: 'a sample new password', passwordConfirmation: 'a sample new password' };
const cookiePair = header => header.split(';')[0];

function fixture(transport) {
  const calls = [];
  const links = createAuthLinks({
    authURL, origin, key: 'test-key', transport,
    rateLimit: async (_req, scope, email) => calls.push({ scope, email }),
    startSession: async (_req, account, referral) => {
      calls.push({ loggedIn: account.id, ...(referral && { referral }) });
      return 'session=test; Path=/; Secure; HttpOnly; SameSite=Strict';
    },
    revokeSessions: async owner => calls.push({ revoked: owner }),
    expiredSessionCookie: 'session=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict',
  });
  const handle = createPreviewHandler({ cloud: { handle: links },
    env: { MORPHLY_CUSTOM_ORIGIN: origin } });
  return {
    calls,
    post: (path, payload, headers = {}) => handle(new Request(origin + '/api/auth/' + path, {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
    })),
    navigate: (path, cookie) => handle(new Request(origin + '/api/auth/' + path, {
      headers: { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate', ...(cookie && { Cookie: cookie }) },
    })),
  };
}

test('Google sign-in binds the verified callback to the browser and keeps provider tokens private', async () => {
  const code = randomUUID();
  let expectedVerifier;
  const { calls, post, navigate } = fixture(async (url, options) => {
    if (url.pathname.endsWith('/settings')) return Response.json({ external: { google: true } });
    assert.equal(url.search, '?grant_type=pkce');
    assert.deepEqual(JSON.parse(options.body), { auth_code: code, code_verifier: expectedVerifier });
    return Response.json({ user, access_token: 'test.access.token' });
  });
  assert.equal((await post('google', {}, { Origin: 'https://foreign.example.test' })).status, 403);
  assert.equal((await navigate('google/callback?code=' + code)).headers.get('location'), '/?auth=google-failed');
  const begin = await post('google', {});
  const verifierCookie = begin.headers.getSetCookie()[0];
  assert.match(verifierCookie, /Secure; HttpOnly; SameSite=Lax/);
  expectedVerifier = cookiePair(verifierCookie).split('=')[1];
  const destination = new URL((await begin.json()).destination);
  assert.equal(destination.origin, authURL.origin);
  assert.equal(destination.searchParams.get('redirect_to'), origin + '/api/auth/google/callback');
  assert.equal(destination.searchParams.get('code_challenge'), createHash('sha256').update(expectedVerifier).digest('base64url'));
  const completed = await navigate('google/callback?code=' + code, cookiePair(verifierCookie));
  assert.equal(completed.status, 303);
  assert.equal(completed.headers.get('location'), '/');
  assert.doesNotMatch(completed.headers.get('set-cookie'), /test\.access\.token/);
  assert.deepEqual(calls, [{ scope: 'google', email: undefined }, { loggedIn: user.id }]);
});

test('Google signup carries the invite through the same PKCE flow', async () => {
  const referral = randomUUID();
  const { calls, post, navigate } = fixture(async url =>
    Response.json(url.pathname.endsWith('/settings') ? { external: { google: true } } : { user }));
  const begin = await post('google', { referral });
  const verifier = cookiePair(begin.headers.getSetCookie()[0]);
  const completed = await navigate('google/callback?code=' + randomUUID(), verifier);
  assert.equal(completed.headers.get('location'), '/');
  assert.deepEqual(calls.at(-1), { loggedIn: user.id, referral });
});

test('password recovery uses a one-time provider code and revokes workspace sessions after the password change', async () => {
  const requests = [];
  const code = randomUUID();
  const { calls, post, navigate } = fixture(async (url, options) => {
    requests.push(url.pathname);
    if (url.pathname.endsWith('/recover')) {
      const body = JSON.parse(options.body);
      assert.equal(body.email, user.email);
      assert.equal(url.searchParams.get('redirect_to'), origin + '/api/auth/recover/callback');
      return Response.json({});
    }
    if (url.pathname.endsWith('/token')) {
      assert.equal(JSON.parse(options.body).auth_code, code);
      return Response.json({ user, access_token: 'test.access.token' });
    }
    if (url.pathname.endsWith('/user')) {
      assert.equal(options.headers.Authorization, 'Bearer test.access.token');
      assert.deepEqual(JSON.parse(options.body), { password: newCredentials.password });
    }
    return new Response(null, { status: 204 });
  });
  const begin = await post('forgot', { email: user.email });
  assert.equal(begin.status, 202);
  assert.deepEqual(await begin.json(), { requested: true });
  const verifier = cookiePair(begin.headers.getSetCookie()[0]);
  const callback = await navigate('recover/callback?code=' + code, verifier);
  assert.equal(callback.headers.get('location'), '/?auth=reset');
  assert.match(callback.headers.getSetCookie()[0], /HttpOnly/);
  const cookie = [verifier, cookiePair(callback.headers.getSetCookie()[0])].join('; ');
  assert.equal((await post('reset', newCredentials)).status, 401);
  assert.equal((await post('reset', { ...newCredentials, passwordConfirmation: 'mismatch' }, { Cookie: cookie })).status, 400);
  assert.deepEqual(requests, ['/auth/v1/recover']);
  const completed = await post('reset', newCredentials, { Cookie: cookie });
  assert.deepEqual(await completed.json(), { changed: true });
  assert.equal(completed.headers.getSetCookie().length, 3);
  assert.deepEqual(calls, [{ scope: 'forgot', email: user.email }, { revoked: user.id }]);
  assert.deepEqual(requests, ['/auth/v1/recover', '/auth/v1/token', '/auth/v1/user', '/auth/v1/logout']);
  assert.throws(() => newPassword({ password: '🦋'.repeat(19), passwordConfirmation: '🦋'.repeat(19) }), /Shorten/);
});
