import { createHash, randomBytes } from 'node:crypto';
import { PreviewError, requestJson, send, uuid } from './preview-http.js';

const names = {
  google: '__Host-morphly-google',
  recover: '__Host-morphly-recover',
  reset: '__Host-morphly-reset-code',
};
const verifierPattern = /^[A-Za-z0-9_-]{43}$/;
const bearerPattern = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const resetExpired = 'This password reset link has expired or was already used. Request a new one.';

export function authCookie(request, name) {
  return request.headers.get('cookie')?.split(/;\s*/).find(item => item.startsWith(name + '='))?.slice(name.length + 1);
}

function flowCookie(flow, value, lifetime) {
  return names[flow] + '=' + value + '; Max-Age=' + lifetime + '; Path=/; Secure; HttpOnly; SameSite=Lax';
}

function challenge(verifier) {
  return {
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 's256',
  };
}

function redirect(path, cookies) {
  const headers = new Headers({ Location: path, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

export function normalizedEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

export function normalizedName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  return name.length > 0 && name.length <= 80 && !/[\p{Cc}\p{Cs}]/u.test(name) ? name : '';
}

export function newPassword(body) {
  const password = body?.password;
  if (typeof password !== 'string' || [...password].length < 12 ||
      Buffer.byteLength(password) > 72 || password.includes('\0')) {
    throw new PreviewError(400, 'Use at least 12 characters. Shorten the password if it uses many symbols or emoji.');
  }
  if (password !== body.passwordConfirmation) throw new PreviewError(400, 'Passwords must match.');
  return password;
}

export function createAuthLinks({ origin, authURL, key, transport, rateLimit, startSession, revokeSessions, expiredSessionCookie }) {
  function call(path, method, body, accessToken) {
    return transport(new URL('/auth/v1/' + path, authURL), {
      method, headers: { apikey: key, ...(body && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: 'Bearer ' + accessToken }) },
      body: body && JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(6500),
    });
  }

  async function exchange(code, verifier) {
    const res = await call('token?grant_type=pkce', 'POST', { auth_code: code, code_verifier: verifier });
    if (!res.ok) return null;
    const result = await res.json();
    return uuid.test(result.user?.id || '') && result.user.email_confirmed_at &&
      normalizedEmail(result.user.email) ? result : null;
  }

  return async function authLinks(request, route, url) {
    if (!origin || url.origin !== origin) throw new PreviewError(404, 'Open the main Morphly site to use this option.');
    if (route === 'auth/google' && request.method === 'POST') {
      const body = await requestJson(request, 256);
      const referral = typeof body?.referral === 'string' && uuid.test(body.referral) ? body.referral : '';
      await rateLimit(request, 'google');
      const settings = await call('settings', 'GET');
      if (!settings.ok || (await settings.json()).external?.google !== true) {
        throw new PreviewError(503, 'Google sign-in is awaiting setup.');
      }
      const verifier = randomBytes(32).toString('base64url');
      const destination = new URL('/auth/v1/authorize', authURL);
      destination.search = new URLSearchParams({
        provider: 'google', redirect_to: origin + '/api/auth/google/callback', ...challenge(verifier),
      });
      return send({ destination: destination.href }, 200, {
        'Set-Cookie': flowCookie('google', referral ? verifier + '.' + referral : verifier, 600),
      });
    }
    if (route === 'auth/google/callback' && request.method === 'GET') {
      const clear = flowCookie('google', '', 0);
      const [verifier, referral] = (authCookie(request, names.google) || '').split('.');
      const code = url.searchParams.get('code');
      if (!verifierPattern.test(verifier || '') || !uuid.test(code || '')) return redirect('/?auth=google-failed', [clear]);
      const result = await exchange(code, verifier).catch(() => null);
      const identities = result?.user.identities;
      if (!Array.isArray(identities) || !identities.some(identity => identity?.provider === 'google')) {
        return redirect('/?auth=google-failed', [clear]);
      }
      const session = await startSession(request, result.user, uuid.test(referral || '') ? referral : undefined);
      return redirect('/', [clear, session]);
    }
    if (route === 'auth/forgot' && request.method === 'POST') {
      const email = normalizedEmail((await requestJson(request, 2048))?.email);
      if (!email) throw new PreviewError(400, 'Enter a valid email address.');
      await rateLimit(request, 'forgot', email, 5);
      const saved = authCookie(request, names.recover);
      const verifier = verifierPattern.test(saved || '') ? saved : randomBytes(32).toString('base64url');
      const params = new URLSearchParams({ redirect_to: origin + '/api/auth/recover/callback' });
      // Return the same result for known and unknown addresses.
      const response = await call('recover?' + params, 'POST', { email, ...challenge(verifier) }).catch(() => null);
      await response?.body?.cancel().catch(() => {});
      const accepted = send({ requested: true }, 202);
      accepted.headers.append('Set-Cookie', flowCookie('recover', verifier, 1800));
      accepted.headers.append('Set-Cookie', flowCookie('reset', '', 0));
      return accepted;
    }
    if (route === 'auth/recover/callback' && request.method === 'GET') {
      const code = url.searchParams.get('code');
      if (!uuid.test(code || '') || !verifierPattern.test(authCookie(request, names.recover) || '')) {
        return redirect('/?auth=reset-expired', []);
      }
      return redirect('/?auth=reset', [flowCookie('reset', code, 300)]);
    }
    if (route === 'auth/reset' && request.method === 'POST') {
      const password = newPassword(await requestJson(request, 2048));
      const code = authCookie(request, names.reset);
      const verifier = authCookie(request, names.recover);
      if (!uuid.test(code || '') || !verifierPattern.test(verifier || '')) throw new PreviewError(401, resetExpired);
      const result = await exchange(code, verifier).catch(() => null);
      if (!result || typeof result.access_token !== 'string' || !bearerPattern.test(result.access_token)) {
        throw new PreviewError(401, resetExpired);
      }
      const updated = await call('user', 'PUT', { password }, result.access_token);
      if (!updated.ok) throw new PreviewError(400, 'The password could not be changed. Request a new link and choose a different password.');
      await revokeSessions(result.user.id);
      await call('logout?scope=global', 'POST', null, result.access_token).catch(() => {});
      const response = send({ changed: true });
      response.headers.append('Set-Cookie', flowCookie('recover', '', 0));
      response.headers.append('Set-Cookie', flowCookie('reset', '', 0));
      response.headers.append('Set-Cookie', expiredSessionCookie);
      return response;
    }
    throw new PreviewError(404, 'Account option unavailable.');
  };
}
