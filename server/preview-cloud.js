import { createHash, randomBytes, randomUUID, X509Certificate } from 'node:crypto';
import postgres from 'postgres';
import { modes } from '../public/modes.js';
import { videoCredits, videoCreditsFromVidu, studioVideoModel, videoDurations, videoAspects,
  studioReserveCredits, scriptSeconds, defaultCreditPrice, liveCredits, studioMarkup, studioDirectCharge,
  studioDirectTariff, standardVideoCostKobo, viduCreditUsd, ngnPerUsd, maxLiveSeconds, minLiveSeconds, morphlyPerViduCredit } from '../public/studio-pricing.js';
import { videoSeconds, videoProblem, maxVideoBytes } from '../public/studio-video.js';
import { studioTool, studioEndpoint, studioTools, studioToolOrder, isStudioVideoTool } from '../public/studio-tools.js';
import { createVidu, viduModels, viduSettled, viduVideo, viduCredits } from './vidu.js';
import { createStudioStore } from './studio-store.js';
import { allowsEdit, answerLimitReached, buildMessages, codeCompleted, createInference, creditsAt, currentResearchStage, finalAnswer, imageFailure, generatedImage, generatedPage, requestedImage, researchCompleted, researchFailureMessage, researchSources, researchWasPartial, retiredImageEndpoint, searchBrave, streamedAnswer, tokenCharge, usageTokens, wantsPicture } from './inference.js';
import { CodeToolError, createCodeTools, finishedStep, maxCodeSteps, parseToolCall, pendingStep, settledSteps } from './code-tools.js';
import { createExperiential, defaultQuality, qualityTiers, reserveFor } from './experiential.js';
import { demoChatAdvice } from './providers.js';
import { createPayments, sandboxBachsEnv } from './payments.js';
import { imageRequestLimit, requestJson, send, validateRun, PreviewError, uuid } from './preview-http.js';
import { inviteCode, recordReferral, saveFeedback } from './admin.js';
import { authCookie, createAuthLinks, newPassword, normalizedEmail, normalizedName } from './auth-links.js';
import { applyEdit, buildSummary, editSummary, findPart } from '../public/artifact.js';
import { createSitePictures, planPictures } from './site-pictures.js';
import { claimSignupBonus, privateKey, promoEmail, requestNetwork } from './growth.js';

const initialCredits = 8000;
const idleMinutes = 15;
// Sessions last 30 days and slide forward on each visit, so active users stay signed in.
const sessionSeconds = 30 * 24 * 60 * 60;
const cookieName = '__Host-morphly-preview';
const tokenPattern = /^[a-f0-9]{64}$/;
const terminal = new Set(['complete', 'failed', 'cancelled', 'unknown']);
// Vidu's download links stop working after 24 hours.
const videoLinkLife = 86_400_000;
const toHash = value => createHash('sha256').update(value).digest('hex');
const sessionCookie = (token, seconds) => cookieName + '=' + token + '; Max-Age=' + seconds + '; Path=/; Secure; HttpOnly; SameSite=Strict';

function databaseIssue(status) {
  if (status.status === 'fulfilled') return 'schema_verification';
  const error = status.reason;
  const code = error?.code || error?.cause?.code;
  if (['28P01', '28000'].includes(code) || /password authentication failed|tenant or user not found/i.test(error?.message || '')) {
    return 'pooler_credentials';
  }
  if (['42501', '42P01', '3F000', '42883'].includes(code)) return 'database_permissions_or_schema';
  if (['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ETIMEDOUT', 'CONNECT_TIMEOUT', 'ENETUNREACH'].includes(code)) return 'pooler_connection';
  if (/CERT|TLS|SSL/.test(code || '')) return 'pooler_tls';
  if (code === 'ERR_INVALID_URL') return 'pooler_url';
  return 'database_check_failed';
}

function sessionToken(request) {
  return authCookie(request, cookieName);
}

function publicJob(row) {
  const { studioBill, ...output } = row.result ?? {};
  return {
    id: row.id, mode: row.mode, purpose: row.purpose, provider: row.provider,
    reserved: Number(row.reserved), charged: Number(row.charged),
    status: row.status === 'unknown' ? (row.provider === 'experiential' ? 'pending' : 'review')
      : terminal.has(row.status) ? row.status : 'pending',
    output: studioBill ? output : row.result,
    ...(row.mode === 'code' && row.dispatch_input?.codeSteps ? { steps: row.dispatch_input.codeSteps } : {}),
    ...(row.status === 'submitted' && row.dispatch_input?.fastChat
      ? { streaming: true, partial: row.dispatch_input.partial || '' } : {}),
    ...(row.result?.researchFailed ? { researchStage: 'failed' }
      : row.result?.researchProfile ? { researchStage: 'completed' }
        : row.dispatch_input?.researchProfile
          ? { researchStage: row.dispatch_input.researchStage || 'preparing', streaming: row.status === 'submitted' }
          : {}),
  };
}

// Images are not saved, so the history records only how many there were.
function imageCount(count) {
  return count === 1 ? '1 image' : count + ' images';
}

function attachmentLabel(run) {
  return [run.edit && 'Editing: ' + run.edit.label, run.images && imageCount(run.images.length), run.attachment?.name]
    .filter(Boolean).join(', ').slice(0, 120) || null;
}

function pageSummary(row, page) {
  const edit = row.dispatch_input?.edit;
  return edit ? editSummary(row.dispatch_input.base, edit) : buildSummary(page);
}

function failureText(row) {
  if (typeof row.result?.error === 'string') return row.result.error;
  if (row.status === 'unknown') return 'The provider has yet to confirm the outcome. The credit hold is under review.';
  if (row.status === 'cancelled') return 'Run cancelled. Your reserved credits were returned.';
  return 'The run ended early. Your reserved credits were returned.';
}

// `background` keeps a promise running after the reply; without it the promise just runs.
export function createPreviewCloud({ demoProvider, env = process.env, makePool = postgres, transport = fetch, loadSandbox,
  background = promise => { promise.catch(() => {}); }, Socket, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_DATABASE_URL } = env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_DATABASE_URL) return null;
  const authURL = new URL(SUPABASE_URL);
  if (authURL.protocol !== 'https:' || !authURL.hostname.endsWith('.supabase.co') ||
      authURL.username || authURL.password || authURL.pathname !== '/' || authURL.search || authURL.hash) {
    throw new Error('Invalid Supabase preview configuration.');
  }
  const testers = new Set([env.MORPHLY_TESTER_USER_ID, ...(env.MORPHLY_TESTER_USER_IDS || '').split(',')]
    .map(value => value?.trim().toLowerCase()).filter(value => uuid.test(value || '')));
  const live = env.MORPHLY_LIVE === '1';
  const environment = live ? 'live' : 'sandbox';
  const hosted = live && env.MORPHLY_TEXT_PROVIDER === 'experiential';
  let experiential = hosted && env.EXPLABS_API_KEY ? createExperiential({ key: env.EXPLABS_API_KEY, transport }) : null;
  const activationCost = Number(env.MORPHLY_ACTIVATION_CREDITS);
  if (live && (!Number.isSafeInteger(activationCost) || activationCost <= 0 || activationCost > 10000)) {
    throw new Error('Invalid live credit configuration.');
  }
  const paidLimit = env.MORPHLY_RUNPOD_TEST_LIMIT === 'unlimited'
    ? null
    : Math.max(1, Math.min(8, Number.parseInt(env.MORPHLY_RUNPOD_TEST_LIMIT || '', 10) || 3));
  const runpodKey = live && env.MORPHLY_TEXT_PROVIDER === 'runpod'
    ? env.RUNPOD_LIVE_API_KEY || env.RUNPOD_API_KEY : env.RUNPOD_API_KEY;
  const inference = (live || env.MORPHLY_RUNPOD_PREVIEW === '1' && testers.size > 0) &&
    runpodKey && env.RUNPOD_ENDPOINT_ID
    ? createInference({
        key: runpodKey, endpoint: env.RUNPOD_ENDPOINT_ID,
        model: env.RUNPOD_MODEL, searchKey: env.BRAVE_SEARCH_API_KEY,
        transport,
      })
    : null;
  const sitePictures = live && inference ? createSitePictures({ inference, transport }) : null;
  // Creative Studio (Vidu) video. Live-only, and needs both the Vidu key and the service-role key
  // used to store finished videos in Supabase Storage; without either, the feature stays off.
  const effectiveViduCreditUsd = Number(env.VIDU_BILLING_USD_PER_CREDIT) || viduCreditUsd;
  const effectiveUsdNgn = Number(env.VIDU_BILLING_NGN_PER_USD) || ngnPerUsd;
  const studioCostKobo = effectiveViduCreditUsd > 0 && effectiveUsdNgn > 0 && Number.isFinite(effectiveViduCreditUsd * effectiveUsdNgn)
    ? effectiveViduCreditUsd * effectiveUsdNgn * 100 : standardVideoCostKobo;
  const vidu = live && env.VIDU_API_KEY && env.SUPABASE_SERVICE_ROLE_KEY
    ? createVidu({ key: env.VIDU_API_KEY, transport, ...(Socket && { Socket }) }) : null;
  const studioStore = vidu
    ? createStudioStore({ url: SUPABASE_URL, key: env.SUPABASE_SERVICE_ROLE_KEY, transport }) : null;
  const advancedResearch = live && !hosted && Boolean(inference) && env.MORPHLY_ADVANCED_RESEARCH === '1';
  const profiles = advancedResearch ? ['web', 'deep', ...(env.MORPHLY_RESEARCH_TOR === '1' ? ['tor'] : [])] : ['web'];
  const codeTools = live && !hosted && inference && env.MORPHLY_CODE === '1'
    ? createCodeTools({ env, loadSandbox, search: inference.canSearch
        ? query => searchBrave(query, env.BRAVE_SEARCH_API_KEY, transport) : null })
    : null;
  // Code runs commands, so it stays limited to approved testers.
  const hasCodeAccess = owner => Boolean(codeTools) && testers.has(owner.toLowerCase());
  const researchHealth = env.MORPHLY_RESEARCH_HEALTH_ORIGIN ? new URL(env.MORPHLY_RESEARCH_HEALTH_ORIGIN) : null;
  if (researchHealth && (researchHealth.protocol !== 'https:' || researchHealth.username || researchHealth.password ||
      researchHealth.pathname !== '/' || researchHealth.search || researchHealth.hash)) {
    throw new Error('Invalid research health origin.');
  }
  const publicCA = env.SUPABASE_DB_CA?.trim();
  const ssl = { rejectUnauthorized: true };
  if (publicCA) {
    if (!new X509Certificate(publicCA).ca) throw new Error('The database certificate must be a root CA.');
    ssl.ca = publicCA;
  }
  const pool = makePool(SUPABASE_DATABASE_URL, {
    prepare: false, max: 2, connect_timeout: 5, idle_timeout: 15, ssl,
  });

  function database(work) {
    return pool.begin(async sql => {
      await sql`set local role service_role`;
      await sql`set local statement_timeout = '5000ms'`;
      return work(sql);
    });
  }
  async function abuseSecret(sql) {
    const [row] = await sql`select identity_key from morphly_workspace.growth_secrets where singleton`;
    return row.identity_key;
  }
  async function referralRewardsEnabled(sql) {
    const [row] = await sql`select referral_rewards_enabled from morphly_workspace.growth_secrets where singleton`;
    return row.referral_rewards_enabled;
  }
  const payments = createPayments({ env, environment, database, transport, abuseSecret });
  const sandboxPayments = live
    ? createPayments({ env: sandboxBachsEnv(env), environment: 'sandbox', database, transport })
    : payments;
  const hasModelAccess = owner => Boolean((hosted ? experiential : inference) && (live || testers.has(owner.toLowerCase())));

  async function ensureWallet(sql, owner) {
    const credits = live ? 0 : initialCredits;
    await sql`
      with new_wallet as (
        insert into morphly_workspace.wallets (owner_id, environment, available)
        values (${owner}, ${environment}, ${credits})
        on conflict (owner_id, environment) do nothing
        returning owner_id, environment, available
      )
      insert into morphly_workspace.ledger (owner_id, environment, kind, credits, available_delta)
      select owner_id, environment, 'grant', available, available from new_wallet where available > 0
    `;
  }

  async function walletSnapshot(owner) {
    return database(async sql => {
      const [balance] = await sql`
        select greatest(available - referral_debit, 0) as available, greatest(referral_debit - available, 0) as owed,
          (select coalesce(sum(reserved),0) from morphly_workspace.runs
            where owner_id = ${owner} and environment = ${environment} and status in ('reserved','dispatching','submitted','unknown')) as reserved,
          (select coalesce(sum(credits),0) from morphly_workspace.ledger
            where owner_id = ${owner} and environment = ${environment} and kind = 'charge') as spent
        from morphly_workspace.wallets where owner_id = ${owner} and environment = ${environment}
      `;
      const ledger = await sql`
        select ledger.id, case kind when 'release' then 'refund' else kind end as kind,
          credits, available_delta as delta, ledger.created_at as "createdAt", runs.mode, runs.purpose
        from morphly_workspace.ledger ledger left join morphly_workspace.runs runs on ledger.run_id = runs.id
        where ledger.owner_id = ${owner} and ledger.environment = ${environment} order by ledger.id desc limit 50
      `;
      return {
        available: Number(balance.available), owed: Number(balance.owed), reserved: Number(balance.reserved), spent: Number(balance.spent),
        ledger: ledger.map(item => ({ ...item, credits: Number(item.credits), delta: Number(item.delta) })),
      };
    });
  }

  async function readHistory(owner) {
    const history = await database(sql => sql`
      select h.thread_id, h.prompt, h.attachment_name, c.title, r.id, r.mode, r.provider, r.status,
             case when r.status in ('complete', 'failed', 'cancelled') then r.result end as result,
             r.dispatch_input->>'researchStage' as research_stage
      from morphly_workspace.run_history h join morphly_workspace.conversations c
        on c.owner_id = h.owner_id and c.id = h.thread_id
      join morphly_workspace.runs r on r.id = h.run_id
        where h.owner_id = ${owner} and r.provider <> 'vidu' and (
        h.environment = ${environment} or (${live} and h.environment = 'sandbox' and r.provider = 'runpod' and r.status = 'complete')
      )
      order by h.created_at desc, r.id desc limit 150
    `);
    const threads = {};
    let pendingRun = null;
    // Older transcripts are left out to keep the session response small.
    const withSteps = new Set(history.filter(row => row.mode === 'code').slice(0, 25).map(row => row.id));
    for (const row of history.reverse()) {
      const thread = threads[row.thread_id] ||= { id: row.thread_id, mode: row.mode, title: row.title, turns: [] };
      thread.turns.push({ role: 'user', prompt: row.prompt, attachmentName: row.attachment_name,
        text: row.prompt + (row.attachment_name ? '\n' + row.attachment_name : '') });
      if (terminal.has(row.status) && !(row.provider === 'experiential' && row.status === 'unknown')) {
        thread.turns.push({
          ...(row.status === 'complete' ? row.result : { text: failureText(row),
            researchFailed: row.result?.researchFailed === true }),
          ...(row.mode === 'code' && { steps: withSteps.has(row.id) ? row.result?.steps : undefined }),
          role: 'assistant', prompt: row.prompt, provider: row.status === 'complete' ? row.provider : null,
        });
      } else {
        pendingRun = { jobId: row.id, threadId: row.thread_id, request: { prompt: row.prompt, mode: row.mode },
          ...(row.research_stage && { researchStage: row.research_stage }) };
      }
    }
    return { threads, pendingRun };
  }

  async function accountFor(request) {
    const token = sessionToken(request);
    if (!tokenPattern.test(token || '')) return null;
    const [account] = await database(sql => sql`
      select owner_id as id, email from morphly_workspace.preview_sessions
      where token_hash = ${toHash(token)} and expires_at > now()
    `);
    return account || null;
  }

  // Re-issue the cookie so an active user's session cookie never lapses before the 30-day
  // window set at login. The session row keeps the expiry written by startSession; we do not
  // UPDATE it here because service_role is granted only select/insert/delete on this table,
  // and an UPDATE would be rejected and surface as a 500 on every signed-in /api/session load.
  async function refreshSession(request) {
    const token = sessionToken(request);
    if (!tokenPattern.test(token || '')) return null;
    const [valid] = await database(sql => sql`
      select 1 from morphly_workspace.preview_sessions
      where token_hash = ${toHash(token)} and expires_at > now()
    `);
    return valid ? sessionCookie(token, sessionSeconds) : null;
  }

  async function rateLimit(request, scope, email, maximum = 12, seconds = 300) {
    const allowed = await database(async sql => {
      const key = await abuseSecret(sql);
      const buckets = [scope === 'signup-global' ? privateKey(key, scope, 'all')
        : privateKey(key, scope + ':network', requestNetwork(request) || 'unavailable')];
      if (email) buckets.push(privateKey(key, scope + ':email', promoEmail(email)));
      const [limit] = await sql`
        with hits as (
          insert into morphly_workspace.preview_auth_limits as limits(bucket, attempts, expires_at)
          select bucket, 1, now() + (${seconds} * interval '1 second') from unnest(${buckets}::text[]) bucket order by bucket
          on conflict (bucket) do update set
            attempts = case when limits.expires_at > now() then least(limits.attempts + 1, 100) else 1 end,
            expires_at = case when limits.expires_at > now() then limits.expires_at else excluded.expires_at end
          returning attempts
        )
        select max(attempts) <= ${maximum} as allowed from hits
      `;
      return limit.allowed;
    });
    if (!allowed) throw new PreviewError(429, seconds > 300
      ? 'The signup limit was reached. Try again later.'
      : 'Too many attempts. Try again in a few minutes.');
  }

  async function startSession(request, user, referral) {
    const previous = sessionToken(request);
    const token = randomBytes(32).toString('hex');
    await database(async sql => {
      await ensureWallet(sql, user.id);
      if (live) {
        const email = normalizedEmail(user.email);
        if (Date.parse(user.created_at) > Date.now() - 7 * 86_400_000) {
          await claimSignupBonus(sql, user.id, email, requestNetwork(request), await abuseSecret(sql));
        }
        if (referral) await recordReferral(sql, referral, user.id, email);
      }
      if (tokenPattern.test(previous || '')) await sql`
        delete from morphly_workspace.preview_sessions where token_hash = ${toHash(previous)}
      `;
      await sql`
        insert into morphly_workspace.preview_sessions (token_hash, owner_id, email, expires_at)
        values (${toHash(token)}, ${user.id}, ${user.email}, now() + (${sessionSeconds} * interval '1 second'))
      `;
    });
    return sessionCookie(token, sessionSeconds);
  }

  const mainAuthOrigin = env.MORPHLY_CUSTOM_ORIGIN;
  const authLinks = createAuthLinks({ origin: mainAuthOrigin, authURL, key: SUPABASE_PUBLISHABLE_KEY,
    transport, rateLimit, startSession, expiredSessionCookie: sessionCookie('', 0),
    revokeSessions: owner => database(sql => sql`delete from morphly_workspace.preview_sessions where owner_id = ${owner}`),
  });

  async function authentication(request, route, origin) {
    if (route === 'auth/logout') {
      const previous = sessionToken(request);
      if (tokenPattern.test(previous || '')) await database(sql => sql`
        delete from morphly_workspace.preview_sessions where token_hash = ${toHash(previous)}
      `);
      return send({ account: null }, 200, { 'Set-Cookie': sessionCookie('', 0) });
    }
    const signup = route === 'auth/signup';
    const body = await requestJson(request, 4096);
    const email = normalizedEmail(body?.email);
    const name = signup ? normalizedName(body?.name) : '';
    const password = signup ? newPassword(body) : body?.password;
    if (!email || typeof password !== 'string' || !password || password.length > 128 || (signup && !name)) {
      throw new PreviewError(400, signup ? 'Enter your name and a valid email address.' : 'Enter your email and password.');
    }
    if (signup) {
      await rateLimit(request, 'signup', email, 5);
      await rateLimit(request, 'signup-daily', null, 15, 86400);
      await rateLimit(request, 'signup-global', null, 50, 3600);
    } else {
      await rateLimit(request, 'credentials', email);
    }
    const url = new URL(signup ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', authURL);
    if (signup) url.searchParams.set('redirect_to', origin);
    const response = await transport(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ email, password, ...(signup && { data: { full_name: name } }) }),
      redirect: 'error', signal: AbortSignal.timeout(6500),
    });
    if (response.status === 429) throw new PreviewError(429, 'Too many authentication attempts. Try again later.');
    if (response.status >= 500) throw new PreviewError(503, 'Sign-in is temporarily unavailable.');
    if (signup) {
      const signupResult = await response.json().catch(() => null);
      if (['email_exists', 'user_already_exists', 'user_already_registered'].includes(signupResult?.error_code)) {
        return send({ verifyEmail: true }, 202);
      }
      if (!response.ok) throw new PreviewError(400, 'Could not create the account. Check the email and password.');
      if (live && uuid.test(body.referral || '')) {
        const newUser = signupResult?.user ?? signupResult;
        if (uuid.test(newUser?.id || '') && Array.isArray(newUser.identities) && newUser.identities.length) {
          await database(sql => recordReferral(sql, body.referral, newUser.id, email)).catch(() => {
            console.error('Morphly referral attribution could not be recorded.');
          });
        }
      }
      return send({ verifyEmail: true }, 202);
    }
    if (!response.ok) throw new PreviewError(401, 'Email or password is incorrect.');
    const { user } = await response.json();
    if (!uuid.test(user?.id || '') || !normalizedEmail(user.email) || !user.email_confirmed_at) {
      throw new PreviewError(401, 'Confirm your email first.');
    }
    return send({ account: { id: user.id, email: user.email, name: normalizedName(user.user_metadata?.full_name) } },
      200, { 'Set-Cookie': await startSession(request, user) });
  }

  async function memory(request, owner) {
    if (request.method === 'POST') {
      const body = await requestJson(request, 4096);
      if (typeof body?.remove === 'string' && uuid.test(body.remove)) {
        await database(sql => sql`delete from morphly_workspace.memories where owner_id = ${owner} and id = ${body.remove}`);
      } else {
        const content = typeof body?.content === 'string' ? body.content.replaceAll('\0', '').trim() : '';
        if (!content || content.length > 500) throw new PreviewError(400, 'Use 1 to 500 characters for a memory.');
        await database(async sql => {
          await sql`select 1 from morphly_workspace.wallets where owner_id = ${owner} and environment = ${environment} for update`;
          const [count] = await sql`select count(*)::int as count from morphly_workspace.memories where owner_id = ${owner}`;
          if (count.count >= 20) throw new PreviewError(409, 'Remove a memory before adding another.');
          await sql`insert into morphly_workspace.memories(owner_id, content) values(${owner}, ${content}) on conflict do nothing`;
        });
      }
    } else if (request.method !== 'GET') {
      throw new PreviewError(405, 'Method unavailable.');
    }
    const memories = await database(sql => sql`
      select id, content from morphly_workspace.memories where owner_id = ${owner} order by created_at desc limit 20
    `);
    return send({ memories });
  }

  async function getRun(owner, id) {
    const [row] = await database(sql => sql`
      select *, case when status in ('complete', 'failed', 'cancelled') then result end as result
      from morphly_workspace.runs where owner_id = ${owner} and environment = ${environment} and id = ${id}
    `);
    if (!row) throw new PreviewError(404, 'Run unavailable.');
    return row;
  }

  function settle(id, status, credits = 0, result = null, activityAt = null) {
    return database(async sql => {
      const [settled] = await sql`
        select morphly_workspace.settle_run(${id}, ${status}, ${credits}, ${result ? sql.json(result) : null}) as applied
      `;
      if (settled.applied && activityAt) {
        await sql`update morphly_workspace.runs set activity_at = ${activityAt} where id = ${id}`;
      }
    });
  }

  async function activeUntil(sql, owner) {
    const [row] = await sql`
      select activity_at from morphly_workspace.runs
      where owner_id = ${owner} and environment = 'live' and endpoint_id = ${inference.endpoint}
        and activity_at is not null
      order by activity_at desc limit 1
    `;
    if (!row) return null;
    const expiry = new Date(row.activity_at).getTime() + idleMinutes * 60000;
    return expiry > Date.now() ? new Date(expiry).toISOString() : null;
  }

  // What Creative Studio offers, or false when it is not configured. The browser also imports the
  // tool catalog statically (public/studio-tools.js); this echoes the server's view so the page
  // reflects what the backend will actually accept.
  function studioOptions(creditPrice) {
    if (!vidu) return false;
    return {
      creditPrice, costKobo: studioCostKobo,
      model: studioVideoModel, durations: videoDurations, aspects: videoAspects,
      tools: studioToolOrder.map(id => ({ id, wired: studioTools[id].wired, resolutions: studioTools[id].resolutions })),
    };
  }

  // The quote checks affordability before dispatch. The confirmed provider bill governs the debit.
  function studioQuote(run, creditPrice) {
    const rate = { creditPrice, costKobo: studioCostKobo };
    if (isStudioVideoTool(run.mode)) return videoCredits(studioVideoModel, run.resolution, run.duration, creditPrice, studioCostKobo);
    if (run.mode === 'dramaads') return studioReserveCredits('dramaads', run.resolution, run.duration, rate);
    if (run.mode === 'mv') return studioReserveCredits('mv', run.resolution, run.audioSeconds,
      { ...rate, high: run.mvQuality === 'high', lipSync: run.lipSync });
    if (run.mode === 'shortplay') return studioReserveCredits('shortplay', run.resolution,
      scriptSeconds(run.scriptContent, run.ttsSpeed), rate);
    if (run.mode === 'trending') return studioReserveCredits('trending', run.resolution, run.videoSeconds, rate);
    if (run.mode === 'edit') return run.source === 'live' ? liveCredits(maxLiveSeconds, creditPrice, studioCostKobo)
      : studioReserveCredits('edit', run.resolution, run.videoSeconds, rate);
    return null;
  }

  // What a request on Morphly's own model costs, from the price per credit set in the admin app. The
  // browser shows these amounts but never sends one that is charged.
  const holds = creditPrice => Object.fromEntries(Object.entries(modes).filter(([, mode]) => mode.reserve)
    .map(([id, mode]) => [id, creditsAt(mode.reserve, creditPrice)]));

  // The charge for a finished request, at the price when it started and never above its hold.
  async function chargeFor(row, amount) {
    return Math.min(creditsAt(amount, await requestPrice(row.created_at)), Number(row.reserved));
  }
  // Demo requests spend test credits, which have no price.
  const requestPrice = async at => live ? payments.creditPrice(at) : defaultCreditPrice;

  // Prices for the public pricing page.
  async function prices() {
    const creditPrice = await payments.creditPrice();
    const { code, ...credits } = holds(creditPrice); // Code isn't open to everyone.
    return send({ topUp: await payments.topUp(), ...(!hosted && { credits, start: creditsAt(activationCost, creditPrice) }) },
      200, { 'Cache-Control': 'public, max-age=60, s-maxage=60' });
  }

  async function modelSnapshot(owner) {
    const available = hasModelAccess(owner);
    const creditPrice = await requestPrice();
    if (hosted) return {
      available, hosted: true, research: available, images: false, video: studioOptions(creditPrice), state: available ? 'ready' : 'unavailable',
      ...(available ? { defaultQuality, qualities: qualityTiers.map(tier => ({
        id: tier.id, label: tier.label,
        reserves: Object.fromEntries(['chat', 'reason', 'research', 'build'].map(mode => [mode, reserveFor(tier, mode)])),
      })) } : {}),
    };
    const base = {
      available, cost: creditsAt(activationCost, creditPrice), idleMinutes,
      research: available && (advancedResearch || inference.canSearch), researchProfiles: profiles, images: false,
      code: hasCodeAccess(owner), vision: available, video: studioOptions(creditPrice), holds: holds(creditPrice),
    };
    if (!available) return { ...base, state: 'unavailable' };
    return database(async sql => {
      const [activation] = await sql`
        select * from morphly_workspace.runs
        where owner_id = ${owner} and environment = 'live' and purpose = 'activation'
          and endpoint_id = ${inference.endpoint}
        order by created_at desc limit 1
      `;
      if (activation && (activation.status === 'unknown' || !terminal.has(activation.status))) {
        return { ...base, state: activation.status === 'unknown' ? 'review' : 'starting', job: publicJob(activation) };
      }
      const expiry = await activeUntil(sql, owner);
      const failure = activation?.status === 'failed' ? failureText(activation) : null;
      return { ...base, state: expiry ? 'ready' : 'asleep', activeUntil: expiry, failure: expiry ? null : failure };
    });
  }

  async function reserve(owner, run, paid) {
    // A source video's link changes each time it is signed, so leave it out.
    const requestHash = toHash(JSON.stringify({ ...run, video: undefined }));
    const activation = run.purpose === 'activation';
    const studio = Boolean(studioTool(run.mode));
    if (studio && !vidu) throw new PreviewError(503, 'Creative Studio is unavailable right now.');
    const creditPrice = studio ? await payments.creditPrice() : hosted ? undefined : await requestPrice();
    let credits = studio ? studioQuote(run, creditPrice)
      : hosted ? reserveFor(qualityTiers.find(tier => tier.id === run.quality), run.mode)
      : creditsAt(activation ? activationCost : modes[run.mode].reserve, creditPrice);
    if (studio && !credits) throw new PreviewError(400, 'Choose a supported resolution and duration.');
    if ((studio && run.maxCredits === undefined) || credits > run.maxCredits) {
      throw new PreviewError(409, 'The price has changed. Reload the page to see the new one.');
    }
    const provider = studio ? 'vidu' : hosted ? 'experiential' : paid ? 'runpod' : 'demo';
    const endpoint = studio ? vidu.endpoint : hosted ? run.model : paid ? inference.endpoint : null;
    return database(async sql => {
      await sql`select 1 from morphly_workspace.wallets where owner_id = ${owner} and environment = ${environment} for update`;
      const [prior] = await sql`
        select id, request_hash from morphly_workspace.runs
        where owner_id = ${owner} and environment = ${environment} and request_id = ${run.requestId}
      `;
      if (prior) {
        if (prior.request_hash !== requestHash) throw new PreviewError(409, 'This request ID already has another prompt.');
        return { id: prior.id, created: false };
      }
      const [counts] = await sql`
        select count(*) filter (where status in ('reserved','dispatching','submitted','unknown'))::int as open,
          count(*) filter (where provider = 'runpod')::int as gpu
        from morphly_workspace.runs where owner_id = ${owner} and environment = ${environment}
      `;
      if (activation && counts.open) {
        const [pending] = await sql`
          select id from morphly_workspace.runs where owner_id = ${owner} and environment = 'live'
            and purpose = 'activation' and endpoint_id = ${endpoint}
            and status in ('reserved','dispatching','submitted','unknown') limit 1
        `;
        if (pending) return { id: pending.id, created: false };
      }
      if (counts.open) throw new PreviewError(409, 'Finish the existing run before starting another.');
      if (hosted) {
        const [recent] = await sql`
          select count(*)::int as attempts from morphly_workspace.runs
          where owner_id = ${owner} and environment = 'live' and provider = 'experiential'
            and created_at > now() - interval '1 minute'
        `;
        if (recent.attempts >= 10) throw new PreviewError(429, 'Too many model requests. Try again in a minute.');
      } else if (live && !studio) {
        const awake = await activeUntil(sql, owner);
        if (activation && awake) return { id: null, created: false };
        if (!activation && !awake) throw new PreviewError(409, 'Start the model before sending a message.');
      } else if (paid && !studio && paidLimit !== null && counts.gpu >= paidLimit) {
        throw new PreviewError(429, 'The Runpod preview test limit has been reached.');
      }
      const [wallet] = await sql`
        select greatest(available - referral_debit, 0) as available
        from morphly_workspace.wallets where owner_id = ${owner} and environment = ${environment}
      `;
      // Use the checked balance to set a live runtime limit without debiting the wallet.
      if (run.source === 'live' && Number(wallet?.available) >= liveCredits(minLiveSeconds, creditPrice, studioCostKobo)) {
        credits = Math.min(credits, Math.floor(Number(wallet.available)));
      }
      if (!wallet || Number(wallet.available) < credits) throw new PreviewError(402, 'There are not enough credits.');
      if (!activation) {
        await sql`
          insert into morphly_workspace.conversations(owner_id, id, mode, title)
          values(${owner}, ${run.threadId}, ${run.mode}, ${run.prompt.slice(0, 130)}) on conflict do nothing
        `;
        const [thread] = await sql`select mode from morphly_workspace.conversations where owner_id = ${owner} and id = ${run.threadId}`;
        if (thread.mode !== run.mode) throw new PreviewError(409, 'This conversation uses another mode.');
      }
      const [{ id }] = await (studio ? sql`
        insert into morphly_workspace.runs (owner_id, environment, request_id, request_hash, mode, provider,
          endpoint_id, tariff_version, reserved)
        values (${owner}, ${environment}, ${run.requestId}, ${requestHash}, ${run.mode}, 'vidu', ${endpoint}, ${studioDirectTariff}, 0)
        returning id
      ` : sql`
        select morphly_workspace.reserve_run(
          ${owner}, ${environment}, ${run.requestId}, ${requestHash}, ${run.mode}, ${provider},
          ${endpoint}, ${hosted ? 'experiential-3x-usd-cent-v1' : live ? 'live-1' : 'preview-1'}, ${credits}, null
        ) as id
      `).catch(error => {
        if (error.code === 'P0002' && error.message === 'RunPod daily budget reached') {
          throw new PreviewError(429, 'Morphly reached its daily GPU budget. Try again later.');
        }
        throw error;
      });
      if (activation) await sql`update morphly_workspace.runs set purpose = 'activation' where id = ${id}`;
      else await sql`
        insert into morphly_workspace.run_history(owner_id, thread_id, run_id, environment, prompt, attachment_name)
        values(${owner}, ${run.threadId}, ${id}, ${environment}, ${run.prompt}, ${attachmentLabel(run)})
      `;
      return { id, created: true, creditPrice, credits };
    });
  }

  async function dispatch(owner, id, run) {
    if (studioTool(run.mode)) return dispatchVideo(owner, id, run);
    let researchProfile = run.mode === 'research' && advancedResearch ? run.researchProfile ?? 'web' : null;
    let prepared = { sources: [] };
    let picture = false;
    try {
      if (sitePictures && !hosted && run.purpose !== 'activation' && ['build', 'code', 'research'].includes(run.mode)) {
        const [last] = await database(sql => sql`
          select r.result->'drawing' is not null as drawn
          from morphly_workspace.run_history h join morphly_workspace.runs r on r.id = h.run_id
          where h.owner_id = ${owner} and h.thread_id = ${run.threadId} and h.environment = ${environment} and r.status = 'complete'
          order by h.created_at desc, r.id desc limit 1
        `);
        picture = wantsPicture(run, last?.drawn);
        if (picture) researchProfile = null;
      }
      if (researchProfile && researchHealth) {
        const health = await transport(new URL('/api/health', researchHealth), {
          redirect: 'error', signal: AbortSignal.timeout(3500),
        }).then(response => response.ok ? response.json() : null).catch(() => null);
        if (health?.status !== 'ready') {
          await settle(id, 'failed', 0, {
            researchFailed: true, error: 'Research could not connect. Your reserved credits were returned.',
          });
          return;
        }
      }
      if (run.purpose !== 'activation' && !researchProfile) prepared = await database(async sql => {
        const saved = await sql`
          select content from morphly_workspace.memories where owner_id = ${owner} order by created_at desc limit 6
        `;
        // Keep completed live turns and skip copies of the old Chat demo template.
        const history = await sql`
          select h.prompt, h.attachment_name, r.result->>'text' as answer,
            case when ${run.mode} = 'build' then r.result->'artifact' end as artifact, r.result->'drawing' as drawing
          from morphly_workspace.run_history h join morphly_workspace.runs r on r.id = h.run_id
          where h.owner_id = ${owner} and h.thread_id = ${run.threadId}
            and (h.environment = ${environment} or (${live} and h.environment = 'sandbox'))
            and r.status = 'complete' and r.provider in ('runpod', 'experiential')
            and strpos(r.result->>'text', ${demoChatAdvice}) = 0
          order by h.created_at desc, r.id desc limit 4
        `;
        return {
          memory: saved.map(row => row.content),
          currentPage: history.find(row => row.artifact)?.artifact,
          history: history.reverse().flatMap(row => [
            { role: 'user', content: row.prompt.slice(0, 1300) +
              (row.attachment_name ? '\n[Attached to this earlier message: ' + row.attachment_name + ']' : '') },
            { role: 'assistant', content: row.drawing ? '<image size="' + row.drawing.shape + '">' + row.drawing.text + '</image>' : row.answer.slice(0, 1300) },
          ]),
        };
      });
      if (run.edit && !findPart(prepared.currentPage, run.edit)) {
        await settle(id, 'failed', 0, { error: 'That part is no longer on the page. Click the part again. Your reserved credits were returned.' });
        return;
      }
      prepared.sources = !hosted && run.mode === 'research' && !advancedResearch && !picture ? await inference.search(run.prompt) : [];
      if (!hosted && run.mode === 'research' && !advancedResearch && !picture && !prepared.sources?.length) {
        await settle(id, 'failed', 0, { error: 'Web Research found no usable sources. Your reserved credits were returned.' });
        return;
      }
    } catch {
      await settle(id, 'failed');
      return;
    }
    const fastChat = live && !hosted && run.mode === 'chat' && run.purpose !== 'activation';
    const toolToken = run.mode === 'code' && !picture ? randomBytes(32).toString('hex') : null;
    const [claimed] = await database(sql => sql`
      update morphly_workspace.runs set status = 'dispatching',
        dispatch_input = ${sql.json({ sources: prepared.sources, sentAt: Date.now(), fastChat,
          ...(researchProfile && { researchProfile, researchStage: 'preparing' }),
          ...(run.edit && { edit: run.edit, base: prepared.currentPage }),
          ...(picture && { picture }),
          ...(toolToken && { toolHash: toHash(toolToken), codeSteps: [] }) })}
      where id = ${id} and status = 'reserved' returning id
    `);
    if (!claimed) return;
    if (hosted) {
      await dispatchExperiential(owner, id, run, prepared);
      return;
    }
    try {
      const providerJob = await (run.purpose === 'activation' ? inference.activate()
        : inference.submit({ ...run, ...prepared, ...(picture && { mode: 'chat', currentPage: null }), canDraw: Boolean(sitePictures), stream: fastChat, researchProfile,
          ...(toolToken && { code: { run: id, token: toolToken, tools: codeTools.tools, max_steps: maxCodeSteps } }) }));
      // The model may ask to edit these images. The result column holds them until then, and finishing the run replaces them.
      const canEdit = sitePictures && run.images && !researchProfile && (picture || ['chat', 'reason', 'code'].includes(run.mode));
      await database(sql => sql`
        update morphly_workspace.runs set status = 'submitted', provider_job_id = ${providerJob}, result = ${canEdit ? sql.json({ images: run.images }) : null}
        where id = ${id} and status in ('dispatching','unknown')
      `);
    } catch (error) {
      if (error.rejection) {
        const message = error.rejection === 'provider-billing'
          ? 'The GPU provider account is out of funds. Your reserved credits were returned.'
          : 'The GPU provider rejected the request. Your reserved credits were returned.';
        await refundUndelivered(owner, id, error.rejection, message);
        return;
      }
      await database(sql => sql`update morphly_workspace.runs set status = 'unknown' where id = ${id} and status = 'dispatching'`);
    }
  }

  async function refundUndelivered(owner, id, code, message) {
    await database(async sql => {
      await sql`select 1 from morphly_workspace.wallets where owner_id = ${owner} and environment = ${environment} for update`;
      const [rejected] = await sql`
        update morphly_workspace.runs set status = 'reserved'
        where id = ${id} and owner_id = ${owner} and environment = ${environment}
          and (status in ('dispatching','unknown') and provider_job_id is null
            or provider = 'experiential' and status = 'submitted')
        returning id
      `;
      if (rejected) await sql`
        select morphly_workspace.settle_run(${id}, 'failed', 0, ${sql.json({ code, error: message })})
      `;
    });
  }

  async function finishExperiential(row, candidate, credits) {
    if (!candidate || credits !== null && Number(credits) > Number(row.reserved)) {
      await refundUndelivered(row.owner_id, row.id, 'gateway-incomplete',
        'Morphly could not deliver a metered answer. Your reserved credits were returned.');
      return;
    }
    if (credits === null) return;
    await database(sql => sql`
      select morphly_workspace.settle_experiential_run(${row.id}, ${credits}::numeric,
        ${sql.json(candidate)})
    `);
  }

  async function dispatchExperiential(owner, id, run, prepared) {
    let outcome;
    try {
      outcome = await experiential.complete({
        quality: run.quality, mode: run.mode, operation: id,
        messages: buildMessages({ ...run, ...prepared }),
      });
    } catch {
      await database(sql => sql`update morphly_workspace.runs set status = 'unknown' where id = ${id} and status = 'dispatching'`);
      return;
    }
    if (outcome.rejected) {
      await refundUndelivered(owner, id, 'gateway-rejected', outcome.rejected + ' Your reserved credits were returned.');
      return;
    }
    const [submitted] = await database(sql => sql`
      update morphly_workspace.runs set status = 'submitted', provider_job_id = ${outcome.providerId},
        dispatch_input = ${sql.json({ candidate: outcome.output, credits: outcome.credits, billable: outcome.billable })}
      where id = ${id} and status in ('dispatching','unknown')
      returning *
    `);
    if (submitted) await finishExperiential(submitted, outcome.billable ? outcome.output : null, outcome.credits);
  }

  async function inspectExperiential(row, cancel) {
    const age = Date.now() - new Date(row.created_at).getTime();
    if (cancel && !terminal.has(row.status)) throw new PreviewError(409, 'This provider request is already being processed.');
    if (row.status === 'reserved' && age > 35000) await settle(row.id, 'failed');
    if (row.status === 'submitted') {
      const saved = row.dispatch_input;
      let credits = saved?.credits ?? null;
      if (credits === null && saved?.billable && saved.candidate && env.EXPLABS_API_KEY) {
        const [poll] = await database(sql => sql`
          update morphly_workspace.runs set preview_polled_at = now()
          where id = ${row.id} and status = 'submitted'
            and (preview_polled_at is null or preview_polled_at < now() - interval '3 seconds')
          returning id
        `);
        if (poll) {
          try {
            experiential ??= createExperiential({ key: env.EXPLABS_API_KEY, transport });
            credits = await experiential.generationCost(row.provider_job_id);
          } catch { /* Let delayed usage reconcile on a later poll. */ }
        }
      }
      if (credits !== null || !saved?.candidate || !saved?.billable || age > 120000) {
        await finishExperiential(row, saved?.billable && credits !== null ? saved.candidate : null, credits);
      }
    }
    if (['dispatching', 'unknown'].includes(row.status) && age > 120000) {
      await refundUndelivered(row.owner_id, row.id, 'gateway-unconfirmed',
        'The provider did not return an answer. Your reserved credits were returned.');
    }
    return send({ job: publicJob(await getRun(row.owner_id, row.id)), wallet: await walletSnapshot(row.owner_id) });
  }

  // Creative Studio video. Vidu is a separate create-then-poll provider, kept apart from the Runpod
  // text/image path (as the experiential provider is): dispatchVideo submits, inspectVideo polls.
  // Submit a Creative Studio run to Vidu. Each tool calls a different Vidu endpoint (see
  // server/studio-tools.js and server/vidu.js) but all are polled the same way by reconcileVideo.
  function submitStudio(run, id) {
    const tool = studioTool(run.mode);
    if (isStudioVideoTool(run.mode)) {
      return vidu.submit({
        endpoint: studioEndpoint(run.mode, run.source, run.images?.length ?? 0),
        model: viduModels[run.mode] ?? studioVideoModel, images: run.images, prompt: run.prompt,
        duration: run.duration, resolution: run.resolution, aspect: run.aspect,
        // A talking avatar is pointless without sound, so audio is always on for it.
        audio: run.mode === 'avatar' ? true : run.audio, seed: run.seed,
      });
    }
    if (run.mode === 'dramaads') return vidu.submitDramaAds({
      duration: run.duration, prompt: run.prompt, images: run.images, aspect: run.aspect,
      resolution: run.resolution, bgm: run.bgm, seed: run.seed,
    });
    if (run.mode === 'mv') return vidu.submitMv({
      images: run.images, audio: run.track, prompt: run.prompt, aspect: run.aspect, resolution: run.resolution,
      quality: run.mvQuality, lipSync: run.lipSync, addSubtitle: run.addSubtitle, language: run.language,
    });
    if (run.mode === 'shortplay') return vidu.submitNarrated({
      scriptName: run.scriptName, scriptContent: run.scriptContent, assets: run.assets, resolution: run.resolution,
      aspect: run.aspect, style: run.style, language: run.language, ttsSpeed: run.ttsSpeed,
      lipsync: run.lipsync, addSubtitle: run.addSubtitle,
    });
    if (run.mode === 'trending') return vidu.submitTrending({
      video: run.video, images: run.images, prompt: run.trendingPrompt, aspect: run.aspect,
      resolution: run.resolution,
    });
    if (run.mode === 'edit') return vidu.submitEdit({
      video: run.video, images: run.images, prompt: run.prompt, resolution: run.resolution, requestId: id,
    });
    throw new PreviewError(400, (tool?.name || 'This tool') + ' isn’t available yet.');
  }

  async function dispatchVideo(owner, id, run) {
    const [claimed] = await database(sql => sql`
      update morphly_workspace.runs set status = 'dispatching',
        dispatch_input = ${sql.json({ mode: run.mode, resolution: run.resolution, duration: run.duration ?? run.videoSeconds ?? null,
          creditPrice: run.creditPrice, costKobo: studioCostKobo, sentAt: Date.now(), ...(run.upload && { upload: run.upload }) })}
      where id = ${id} and status = 'reserved' returning id
    `);
    if (!claimed) return;
    let task;
    try {
      task = await submitStudio(run, id);
    } catch (error) {
      if (error.rejection) {
        const message = error.rejection === 'provider-billing'
          ? 'The video provider account is out of funds. No credits were charged.'
          : 'The video provider rejected the request. No credits were charged.';
        await refundUndelivered(owner, id, error.rejection, message);
        await discardUpload(owner, run.upload);
        return;
      }
      await database(sql => sql`update morphly_workspace.runs set status = 'unknown' where id = ${id} and status = 'dispatching'`);
      console.warn('Morphly Studio submission unconfirmed', { runId: id, mode: run.mode });
      return;
    }
    // Retry recording an accepted task, never resubmit it to Vidu.
    const recordTask = () => database(sql => sql`
      update morphly_workspace.runs set status = 'submitted', provider_job_id = ${task}
      where id = ${id} and status in ('dispatching','unknown')
    `);
    try {
      await recordTask().catch(recordTask);
    } catch (error) {
      console.error('Morphly Studio task could not be recorded', { runId: id, mode: run.mode, providerTaskId: task });
      throw error;
    }
  }

  // Source videos are private to the run that uses them. A failed removal is retried by uploadLink.
  async function discardUpload(owner, name) {
    if (!name) return;
    // A repeated request must not remove a video that a run still needs.
    const used = await database(sql => sql`
      select 1 from morphly_workspace.runs where owner_id = ${owner} and dispatch_input->>'upload' = ${name}
        and status in ('dispatching','submitted','unknown') limit 1
    `);
    if (!used.length) await studioStore.removeUploads([owner + '/' + name]).catch(() => {});
  }

  async function uploadSource(owner, request) {
    if (!vidu) throw new PreviewError(503, 'Creative Studio is unavailable right now.');
    const body = await requestJson(request, 1024);
    const extension = { 'video/mp4': 'mp4', 'video/quicktime': 'mov' }[body?.type];
    if (!extension) throw new PreviewError(400, 'Choose an MP4 or MOV video.');
    const name = randomUUID() + '.' + extension;
    const url = await studioStore.uploadLink(owner, name);
    if (!url) throw new PreviewError(429, 'Too many uploads are waiting. Try again in a few hours.');
    return send({ upload: name, url }, 201);
  }

  // Measure an uploaded video here instead of trusting the page, because its length sets the hold.
  async function measureSource(owner, run) {
    const video = await studioStore.readLink(owner + '/' + run.upload);
    if (!video) throw new PreviewError(400, 'The video didn’t upload. Try again.');
    const size = await studioStore.readSize(video);
    const seconds = size > maxVideoBytes ? null
      : await videoSeconds((start, end) => studioStore.readRange(video, start, end), size, { roundUp: false });
    const problem = size > maxVideoBytes ? 'Use a video of 200 MB or less.' : videoProblem(seconds, run.mode);
    if (problem) {
      await discardUpload(owner, run.upload);
      throw new PreviewError(400, problem);
    }
    return { video, videoSeconds: Math.ceil(seconds) };
  }

  // Live camera edits. The browser sends its camera to Vidu and plays back the edited picture; Morphly
  // creates the session, ends it when the held credits are used up, and charges for the time Vidu bills.
  async function startLive(owner, request) {
    const run = validateRun(await requestJson(request, imageRequestLimit));
    if (run.mode !== 'edit' || run.source !== 'live') throw new PreviewError(400, 'Choose a live camera edit.');
    if (!vidu || !hasModelAccess(owner)) throw new PreviewError(503, 'Creative Studio is unavailable right now.');
    const claim = await reserve(owner, run, true);
    if (!claim.created) throw new PreviewError(409, 'This session has already started.');
    const paidSeconds = Math.min(maxLiveSeconds, Math.floor(claim.credits / morphlyPerViduCredit(claim.creditPrice, studioMarkup, studioCostKobo)));
    await database(sql => sql`
      update morphly_workspace.runs set status = 'dispatching',
        dispatch_input = ${sql.json({ mode: run.mode, live: true, resolution: run.resolution, duration: paidSeconds,
          creditPrice: claim.creditPrice, costKobo: studioCostKobo, sentAt: Date.now() })}
      where id = ${claim.id} and status = 'reserved'
    `);
    let session;
    try {
      session = await vidu.createLive(run);
    } catch (error) {
      // Nothing is billed until a browser joins, so an unanswered request can be refunded too.
      const message = (error.rejection === 'provider-billing' ? 'The video provider account is out of funds.'
        : error.rejection ? 'The video provider rejected the request.' : 'The live session couldn’t start.') + ' No credits were charged.';
      await refundUndelivered(owner, claim.id, error.rejection || 'live-unavailable', message);
      throw new PreviewError(502, message);
    }
    await database(sql => sql`
      update morphly_workspace.runs set status = 'submitted', provider_job_id = ${session.id}
      where id = ${claim.id} and status = 'dispatching'
    `);
    const seconds = Math.min(paidSeconds, session.maxSeconds || paidSeconds);
    background(watchLive(owner, claim.id, seconds));
    return send({
      job: publicJob(await getRun(owner, claim.id)), wallet: await walletSnapshot(owner),
      live: { id: session.id, secret: session.secret, renderUid: session.renderUid, rtc: session.rtc, seconds },
    }, 201);
  }

  async function reportLivePlayback(owner, request) {
    const { id, width, height } = await requestJson(request, 1024) ?? {};
    if (typeof id !== 'string' || !uuid.test(id) ||
        ![width, height].every(size => Number.isInteger(size) && size > 0 && size <= 8192)) {
      throw new PreviewError(400, 'Invalid live playback report.');
    }
    const [run] = await database(sql => sql`
      update morphly_workspace.runs
      set dispatch_input = jsonb_set(dispatch_input, '{playbackReported}', 'true'::jsonb)
      where id = ${id} and owner_id = ${owner} and environment = 'live' and provider = 'vidu'
        and status = 'submitted' and dispatch_input->>'live' = 'true'
        and dispatch_input->>'playbackReported' is distinct from 'true'
      returning id
    `);
    if (run) console.info('Morphly live edit camera published and edited video played (' + width + 'x' + height + ')');
    return send({ ok: true });
  }

  // Follow a live session after the reply. The page normally ends it, but this holds the limit and
  // settles the credits even if the page is closed or altered. Setup can take a couple of minutes.
  // The minute sweep follows sessions past the function's own 800-second limit.
  async function watchLive(owner, id, seconds) {
    const deadline = Date.now() + (seconds + 120) * 1000;
    const finish = Math.min(deadline + 30000, Date.now() + 740_000);
    while (Date.now() < finish) {
      await wait(5000);
      const row = await getRun(owner, id).catch(() => null);
      if (row && terminal.has(row.status)) return;
      if (row) await reconcileLive(row, Date.now() >= deadline).catch(() => {});
    }
  }

  // Reconcile jobs even when the customer closes Studio. Live limits take priority.
  async function checkStudio() {
    if (!vidu) return;
    const [sessions, videos] = await database(async sql => {
      const sessions = await sql`
        update morphly_workspace.runs set preview_polled_at = now()
        where provider = 'vidu' and status = 'submitted' and dispatch_input->>'live' = 'true'
          and (preview_polled_at is null or preview_polled_at < now() - interval '20 seconds')
        returning *
      `;
      const videos = await sql`
        with candidates as (
          select id from morphly_workspace.runs
          where provider = 'vidu' and status in ('reserved', 'dispatching', 'unknown', 'submitted')
            and dispatch_input->>'live' is distinct from 'true'
            and (preview_polled_at is null or preview_polled_at < now() - interval '20 seconds')
          order by preview_polled_at nulls first, created_at, id
          limit 8 for update skip locked
        )
        update morphly_workspace.runs r set preview_polled_at = now()
        from candidates where r.id = candidates.id returning r.*
      `;
      return [sessions, videos];
    });
    await Promise.allSettled([...sessions, ...videos].map(row => reconcileStudioRun(row)));
  }

  // Settle a live session that has ended, or end one that is past its limit.
  async function reconcileLive(row, stop) {
    let session;
    try {
      session = await vidu.live(row.provider_job_id);
    } catch (error) {
      // A session can take a moment to be listed, so don't take "not found" as ended at first.
      if (error.status !== 404 || Date.now() - new Date(row.created_at).getTime() < 180000) return 'unreachable';
      session = { status: 'ended' };
    }
    const started = Number(session.start_time) * 1000;
    if (session.status !== 'ended') {
      if (stop || started && Date.now() >= started + row.dispatch_input.duration * 1000) await vidu.endLive(row.provider_job_id);
      return;
    }
    const seconds = viduCredits({ credits: session.billed_seconds });
    const reported = viduCredits({ credits: session.credits_cost });
    // Give Vidu time to publish credits. Its own billed seconds are also metered at one credit/sec.
    const ended = Number(session.end_time) * 1000;
    if (!reported && started && (!ended || Date.now() < ended + 60_000)) return;
    const cost = reported ?? seconds;
    if (!cost) {
      console.error('Morphly live edit ended unbilled: ' + String(session.close_reason || 'none').replace(/\W/g, '').slice(0, 40) + (started ? ' after starting' : ' before starting'));
      await settleStudio(row, 'failed', cost,
        { live: true, code: 'live-' + String(session.close_reason || 'ended').slice(0, 40),
          error: (session.close_reason === 'audit_violation' ? 'The live edit didn’t pass the content check.'
            : started ? 'The provider reported no billable live edit.' : 'The live session ended before editing started.') });
      return;
    }
    await settleStudio(row, 'complete', cost,
      { live: true, resolution: row.dispatch_input.resolution, duration: seconds, reason: session.close_reason ?? null });
  }

  async function settleStudio(row, status, providerCredits, output = {}) {
    const direct = row.tariff_version === studioDirectTariff;
    const { creditPrice, costKobo } = row.dispatch_input ?? {};
    const markup = row.tariff_version === 'vidu-live-3x-v1' ? 3 : studioMarkup;
    const metered = direct ? studioDirectCharge(providerCredits, creditPrice, costKobo)
      : videoCreditsFromVidu(providerCredits, creditPrice, markup);
    const charge = status !== 'complete' ? 0 : direct ? metered ?? 0
      : Math.min(metered ?? Number(row.reserved), Number(row.reserved));
    const studioBill = {
      providerCredits, costKobo: costKobo ?? standardVideoCostKobo, creditPrice: creditPrice ?? defaultCreditPrice,
      markup, calculatedCharge: metered, charged: charge,
    };
    if (providerCredits === null || (metered > charge && status === 'complete') || (providerCredits > 0 && status !== 'complete')) {
      console.warn('Morphly Studio billing exception', { runId: row.id, mode: row.mode, status, ...studioBill });
    }
    const result = { ...output, studioBill };
    if (status !== 'complete' && output.error) {
      result.error += direct ? ' No credits were charged.' : ' Your reserved credits were returned.';
    }
    if (!direct) return settle(row.id, status, charge, result);
    await database(sql => sql`
      select morphly_workspace.settle_studio_direct(${row.id}, ${status}, ${charge}::numeric, ${sql.json(result)})
    `);
  }

  async function reconcileVideo(row) {
    let result;
    try {
      result = await vidu.status(row.provider_job_id);
    } catch (error) {
      if (error.status === 404 && (row.tariff_version !== studioDirectTariff || Date.now() - Date.parse(row.created_at) >= 120_000)) {
        await settleStudio(row, 'failed', null, { code: 'provider-missing', error: 'The video task could not be found.' });
      }
      return 'unreachable';
    }
    if (!viduSettled(result)) return;
    const providerCredits = viduCredits(result);
    if (result.state === 'success' && row.tariff_version === studioDirectTariff && providerCredits === null) {
      const firstSeen = row.dispatch_input?.missingBillSince;
      if (!firstSeen) {
        await database(sql => sql`
          update morphly_workspace.runs
          set dispatch_input = jsonb_set(dispatch_input, '{missingBillSince}', ${sql.json(Date.now())})
          where id = ${row.id} and status = 'submitted' and dispatch_input->>'missingBillSince' is null
        `);
      }
      if (!firstSeen || Date.now() - firstSeen < 120_000) return 'waiting-for-bill';
    }
    if (result.state !== 'success') {
      await settleStudio(row, 'failed', providerCredits, { code: 'provider-failed',
        error: 'The video could not be generated' + (result.err_code ? ' (' + String(result.err_code).slice(0, 40) + ')' : '') + '.' });
      return;
    }
    const video = viduVideo(result);
    if (!video) {
      await settleStudio(row, 'failed', providerCredits, { code: 'provider-empty', error: 'The provider returned no video.' });
      return;
    }
    // Vidu's URLs expire, so copy the video (and its cover) into Supabase Storage.
    // If the copy fails, fall back to the Vidu URL so the user still receives what they paid for.
    let output;
    // settle_run clears dispatch_input, so keep what "My creations" shows.
    const details = { resolution: row.dispatch_input?.resolution ?? null, duration: row.dispatch_input?.duration ?? null };
    try {
      const stored = await studioStore.fetchAndSave(video.url, `${row.owner_id}/${row.id}.mp4`, 'video/mp4');
      const cover = video.cover
        ? await studioStore.fetchAndSave(video.cover, `${row.owner_id}/${row.id}.jpg`, 'image/jpeg', 4000).catch(() => null)
        : null;
      output = { video: stored, cover, taskId: row.provider_job_id, stored: true, ...details };
    } catch {
      if (Date.now() - new Date(row.created_at).getTime() > videoLinkLife) {
        await settleStudio(row, 'failed', providerCredits, { code: 'provider-expired',
          error: 'The video expired before it could be saved.' });
        return;
      }
      output = { video: video.url, cover: video.cover, taskId: row.provider_job_id, stored: false, expires: true, ...details };
    }
    await settleStudio(row, 'complete', providerCredits, output);
  }

  async function reconcileStudioRun(row, cancel = false) {
    const age = Date.now() - new Date(row.created_at).getTime();
    if (row.status === 'reserved' && age > 35_000) await settleStudio(row, 'failed', 0);
    if (['dispatching', 'unknown'].includes(row.status) && age > 120_000) {
      const billing = row.tariff_version === studioDirectTariff ? 'No credits were charged.' : 'Your reserved credits were returned.';
      await refundUndelivered(row.owner_id, row.id, 'gateway-unconfirmed', 'The provider request could not be confirmed. ' + billing);
    }
    if (row.status === 'submitted') {
      const session = row.dispatch_input?.live === true;
      const outcome = session
        ? await reconcileLive(row, cancel || age > (row.dispatch_input.duration + 120) * 1000)
        : await reconcileVideo(row);
      // Keep new jobs eligible until Vidu returns an authoritative result, including after a slow render.
      const waitLonger = row.tariff_version === studioDirectTariff || outcome === 'unreachable' || session;
      const timeout = waitLonger ? videoLinkLife : ['edit', 'trending'].includes(row.mode) ? 7_200_000 : 1_200_000;
      if (age > timeout && outcome !== 'waiting-for-bill') {
        const latest = await getRun(row.owner_id, row.id);
        if (!terminal.has(latest.status)) {
          await settleStudio(latest, 'failed', null, { code: 'gateway-timeout', error: 'The provider did not confirm a finished video.' });
        }
      }
    }
    const current = await getRun(row.owner_id, row.id);
    if (terminal.has(current.status)) await discardUpload(row.owner_id, row.dispatch_input?.upload);
    return current;
  }

  async function inspectVideo(row, cancel) {
    const session = row.dispatch_input?.live === true;
    if (cancel && !session && !terminal.has(row.status)) throw new PreviewError(409, 'This video is already being generated.');
    let current = row;
    if (row.status === 'submitted') {
      const [poll] = await database(sql => sql`
        update morphly_workspace.runs set preview_polled_at = now()
        where id = ${row.id} and status = 'submitted'
          and (${cancel} or preview_polled_at is null or preview_polled_at < now() - interval '3 seconds')
        returning id
      `);
      current = poll ? await reconcileStudioRun(row, cancel) : await getRun(row.owner_id, row.id);
    } else if (!terminal.has(row.status)) {
      current = await reconcileStudioRun(row);
    }
    return send({ job: publicJob(current), wallet: await walletSnapshot(row.owner_id) });
  }

  // Every Creative Studio run, including ones still generating, for "My creations".
  async function listCreations(owner) {
    const rows = await database(sql => sql`
      select r.id, r.mode, r.status, r.result, r.dispatch_input, r.created_at, h.prompt
      from morphly_workspace.runs r join morphly_workspace.run_history h on h.run_id = r.id
      where r.owner_id = ${owner} and r.environment = ${environment} and r.provider = 'vidu'
      order by r.created_at desc, r.id desc limit 60
    `);
    return send({ creations: rows.map(row => {
      const status = ['complete', 'failed', 'cancelled'].includes(row.status) ? row.status : 'pending';
      const details = status === 'pending' ? row.dispatch_input : row.result;
      return {
        id: row.id, mode: row.mode, status, prompt: row.prompt, date: row.created_at,
        resolution: details?.resolution ?? null, duration: details?.duration ?? null,
        ...(details?.live && { live: true }),
        ...(status === 'complete' && { video: row.result?.video, cover: row.result?.cover ?? null, expires: row.result?.expires === true }),
        ...(status === 'failed' && { error: row.result?.error ?? null }),
      };
    }) });
  }

  async function start(owner, run, signal) {
    const eligible = hasModelAccess(owner);
    if (live && !eligible) throw new PreviewError(503, 'The live model is temporarily unavailable.');
    if (run.mode === 'research' && run.researchProfile && !profiles.includes(run.researchProfile)) {
      throw new PreviewError(503, 'This research mode is unavailable.');
    }
    if (run.mode === 'code' && !hasCodeAccess(owner)) {
      throw new PreviewError(403, 'Code is unavailable for this account.');
    }
    const studio = studioTool(run.mode);
    if (studio) {
      // validateRun has already checked the per-tool body; this guards availability and the
      // image-based tools' image count. Solution tools (MV, Short Play, …) carry their own media.
      if (!vidu) throw new PreviewError(503, 'Creative Studio is unavailable right now.');
      if (!studio.wired) throw new PreviewError(400, studio.name + ' isn’t available yet.');
      if (isStudioVideoTool(run.mode)) {
        if (!run.images || run.images.length < 1 || run.images.length > studio.maxImages) {
          throw new PreviewError(400, studio.maxImages === 1 ? 'Attach one image.' : 'Attach 1 to ' + studio.maxImages + ' images.');
        }
        if (run.mode === 'video' && run.source !== 'reference' && run.images.length !== 1) {
          throw new PreviewError(400, 'Image to video takes exactly one image.');
        }
      }
      // Live edits go through startLive, whose function can outlast the session.
      if (run.source === 'live') throw new PreviewError(400, 'Reload the page to edit your live camera.');
    }
    if (hosted) {
      const tier = qualityTiers.find(entry => entry.id === (run.quality ?? defaultQuality));
      if (!tier) throw new PreviewError(400, 'Choose a supported response quality.');
      run = { ...run, quality: tier.id, model: tier.model };
    } else if (live && run.mode === 'research' && !advancedResearch && !inference.canSearch) {
      throw new PreviewError(503, modes[run.mode].label + ' is unavailable right now.');
    }
    const paid = eligible && (live || (['chat', 'reason', 'research'].includes(run.mode) &&
      (run.mode !== 'research' || inference.canSearch)));
    if (paid && run.attachment) throw new PreviewError(400, 'Send a text prompt without the attachment.');
    if (run.images && (!live || hosted)) throw new PreviewError(400, 'Image reading is unavailable.');
    if (run.edit && (!live || hosted)) throw new PreviewError(400, 'Editing one part is unavailable.');
    if (run.upload) run = { ...run, ...await measureSource(owner, run) };
    let claim;
    try {
      claim = await reserve(owner, run, paid);
    } catch (error) {
      await discardUpload(owner, run.upload);
      throw error;
    }
    if (claim.created && paid) await dispatch(owner, claim.id, { ...run, creditPrice: claim.creditPrice });
    if (claim.created && !paid) {
      try {
        const output = await demoProvider.run(run, signal);
        await settle(claim.id, 'complete', modes[run.mode].charge, output);
      } catch {
        await settle(claim.id, 'failed');
      }
    }
    return send({ job: publicJob(await getRun(owner, claim.id)), wallet: await walletSnapshot(owner) }, 202);
  }

  async function startModel(owner, request) {
    if (hosted) throw new PreviewError(409, 'Hosted models are ready without activation.');
    if (!hasModelAccess(owner)) throw new PreviewError(503, 'The live model is temporarily unavailable.');
    const body = await requestJson(request, 1024);
    if (!uuid.test(body?.requestId || '') || body?.cost !== creditsAt(activationCost, await payments.creditPrice())) {
      throw new PreviewError(400, 'Refresh Morphly to confirm the activation cost.');
    }
    const run = { requestId: body.requestId, mode: 'chat', purpose: 'activation' };
    const claim = await reserve(owner, run, true);
    if (claim.created) await dispatch(owner, claim.id, run);
    return send({ model: await modelSnapshot(owner), wallet: await walletSnapshot(owner) }, 202);
  }

  function activityTime(row, provider) {
    const sentAt = row.dispatch_input?.sentAt;
    const duration = Number(provider.delayTime) + Number(provider.executionTime);
    // Start the idle clock at provider completion, even if a tab resumes later.
    return live && row.endpoint_id === inference.endpoint && Number.isFinite(sentAt)
      ? new Date(Math.min(Date.now(), sentAt + (Number.isFinite(duration) && duration >= 0 ? duration : 0))).toISOString()
      : null;
  }

  // The worker calls this once per tool. Its token works only for one open run and a fixed number of steps.
  async function runTool(request) {
    const token = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('authorization') || '')?.[1];
    if (!token) throw new PreviewError(401, 'Authentication required.');
    const body = await requestJson(request);
    if (typeof body?.run !== 'string' || !uuid.test(body.run)) throw new PreviewError(400, 'Invalid run.');
    let call;
    try { call = parseToolCall(body, codeTools.tools); }
    catch (error) {
      if (error instanceof CodeToolError) throw new PreviewError(error.status, error.message);
      throw error;
    }
    const [run] = await database(sql => sql`
      update morphly_workspace.runs r set dispatch_input = jsonb_set(r.dispatch_input, '{codeSteps}',
          (r.dispatch_input->'codeSteps') || ${sql.json([pendingStep(call)])})
      from morphly_workspace.run_history h
      where r.id = ${body.run} and h.run_id = r.id and r.mode = 'code'
        and r.status in ('dispatching', 'submitted', 'unknown')
        and r.dispatch_input->>'toolHash' = ${toHash(token)}
        and r.created_at > now() - interval '20 minutes'
        and jsonb_array_length(r.dispatch_input->'codeSteps') < ${maxCodeSteps}
      returning r.owner_id, h.thread_id, r.dispatch_input->'codeSteps' as steps
    `);
    if (!run || !hasCodeAccess(run.owner_id)) throw new PreviewError(403, 'This run cannot use more tools.');
    const earlier = run.steps.slice(0, -1);
    const first = earlier.every(step => step.tool === 'web_search');
    let result;
    let unavailable = false;
    try {
      result = await codeTools.execute({ owner: run.owner_id, thread: run.thread_id, first, call });
    } catch (error) {
      unavailable = true;
      console.error('Morphly Code tool failed: ' + call.name + ' ' + (error?.response?.status || error?.name || 'Error'));
      result = { output: call.name === 'web_search' ? 'Web search is unavailable.' : 'The sandbox is unavailable.', failed: true };
    }
    await database(sql => sql`
      update morphly_workspace.runs set dispatch_input = jsonb_set(dispatch_input,
        ${['codeSteps', String(earlier.length)]}::text[], ${sql.json(finishedStep(call, result))})
      where id = ${body.run} and status in ('dispatching', 'submitted', 'unknown')
        and dispatch_input->>'toolHash' = ${toHash(token)}
    `);
    return send({ output: result.output, exit_code: result.exitCode ?? null, failed: Boolean(result.failed) }, unavailable ? 503 : 200);
  }

  async function finishCode(row, provider) {
    // Read the steps again. The worker may have added some since this poll began.
    const [current] = await database(sql => sql`
      select r.dispatch_input->'codeSteps' as steps, h.thread_id
      from morphly_workspace.runs r join morphly_workspace.run_history h on h.run_id = r.id
      where r.id = ${row.id} and r.status = 'submitted'
    `);
    if (!current) return;
    const steps = settledSteps(current.steps);
    const supported = codeCompleted(provider.output);
    const text = provider.status === 'COMPLETED' && supported ? finalAnswer(provider.output) : '';
    const drawing = sitePictures && requestedImage(text);
    if (drawing) {
      await startDrawing(row, drawing, activityTime(row, provider), steps);
    } else if (text) {
      await settle(row.id, 'complete', await chargeFor(row, modes.code.charge), { text, steps,
        ...(answerLimitReached(provider.output, 'code') && { truncated: true }) }, activityTime(row, provider));
    } else if (provider.status === 'CANCELLED') {
      await settle(row.id, 'cancelled', 0, { steps });
    } else {
      await settle(row.id, 'failed', 0, { steps, error: (provider.status === 'COMPLETED' && !supported && !steps.length
        ? 'The model could not start Code.' : 'The model did not finish this Code request.') + ' Your reserved credits were returned.' });
    }
    if (steps.some(step => step.tool !== 'web_search')) {
      await codeTools?.release(row.owner_id, current.thread_id).catch(() => { /* The session timeout stops it. */ });
    }
  }

  // Starts the photos for a finished page. Returns false when the page needs none, so it can settle at once.
  async function startPictures(row, page, activityAt) {
    if (!sitePictures) return false;
    const prior = await database(async sql => {
      const [table] = await sql`select to_regclass('morphly_workspace.site_pictures') is not null as ready`;
      if (!table.ready) return null;
      const [previous] = await sql`
        select r.result->'artifact' as artifact
        from morphly_workspace.run_history current
        join morphly_workspace.run_history h on h.owner_id = current.owner_id and h.thread_id = current.thread_id
        join morphly_workspace.runs r on r.id = h.run_id
        where current.run_id = ${row.id} and h.run_id <> ${row.id} and r.status = 'complete' and r.result->'artifact' is not null
        order by h.created_at desc limit 1
      `;
      return { page: previous?.artifact };
    });
    if (!prior) return false;
    const { kept, wanted } = planPictures(page, prior.page);
    if (Object.keys(kept).length) page.pictures = kept;
    if (!wanted.length) return false;
    // Only one poll can claim the page, so each photo is paid for once.
    const [claimed] = await database(sql => sql`
      update morphly_workspace.runs
        set dispatch_input = dispatch_input || ${sql.json({ page, activityAt, startedAt: Date.now() })}
      where id = ${row.id} and status = 'submitted' and dispatch_input->'page' is null returning id
    `);
    if (!claimed) return true;
    const jobs = await sitePictures.submit(wanted);
    await database(sql => sql`
      update morphly_workspace.runs set dispatch_input = jsonb_set(dispatch_input, '{jobs}', ${sql.json(jobs)})
      where id = ${row.id} and status = 'submitted'
    `);
    return true;
  }

  // The images to edit: the ones sent with this message, or else the last picture in the conversation.
  async function editSource(row) {
    return database(async sql => {
      const [current] = await sql`
        select h.prompt, h.thread_id, r.result->'images' as images
        from morphly_workspace.runs r join morphly_workspace.run_history h on h.run_id = r.id where r.id = ${row.id}
      `;
      if (current.images) return current;
      const [last] = await sql`
        select p.type, p.content from morphly_workspace.run_history h
        join morphly_workspace.runs r on r.id = h.run_id
        join morphly_workspace.site_pictures p on p.run_id = r.id and p.id::text = r.result->>'picture'
        where h.owner_id = ${row.owner_id} and h.thread_id = ${current.thread_id} and r.status = 'complete'
        order by h.created_at desc limit 1
      `;
      return { prompt: current.prompt, images: last && ['data:' + last.type + ';base64,' + last.content.toString('base64')] };
    });
  }

  async function startDrawing(row, drawing, activityAt, steps = []) {
    const [claimed] = await database(sql => sql`
      update morphly_workspace.runs
        set dispatch_input = dispatch_input || ${sql.json({ drawing, activityAt, startedAt: Date.now(), ...(steps.length && { drawingSteps: steps }) })}
      where id = ${row.id} and status = 'submitted' and dispatch_input->'drawing' is null returning id
    `);
    if (!claimed) return;
    let images;
    if (drawing.shape === 'same') {
      const source = await editSource(row);
      images = source.images;
      const error = !allowsEdit(source.prompt, drawing.text) ? 'Morphly cannot make this edit.'
        : !images ? 'There is no image to edit. Add the image to your message and try again.' : null;
      if (error) {
        await settle(row.id, 'failed', 0, { error: error + ' Your reserved credits were returned.' }, activityAt);
        return;
      }
    }
    const jobs = await sitePictures.submit([{ name: 'drawing', text: drawing.text, size: drawing.size, exact: true, images }]);
    await database(sql => sql`
      update morphly_workspace.runs set result = null, dispatch_input = jsonb_set(dispatch_input, '{jobs}', ${sql.json(jobs)})
      where id = ${row.id} and status = 'submitted'
    `);
  }

  async function finishDrawing(row, stop) {
    const { drawing, activityAt, drawingSteps: steps } = row.dispatch_input;
    // A picture alone costs the same as a Chat message, whichever mode it was asked in.
    const amount = steps || !['code', 'research', 'build'].includes(row.mode) ? modes[row.mode].charge : modes.chat.charge;
    const made = await sitePictures.collect(row.dispatch_input, stop);
    if (!made) return;
    const charge = await chargeFor(row, amount);
    if (!made.drawing) {
      await settle(row.id, stop ? 'cancelled' : 'failed', 0, stop ? null
        : { error: 'The image could not be made. Try describing it another way. Your reserved credits were returned.' }, activityAt);
      return;
    }
    const id = randomUUID();
    await database(async sql => {
      const [settled] = await sql`
        select morphly_workspace.settle_run(${row.id}, 'complete', ${charge},
          ${sql.json({ text: drawing.shape === 'same' ? 'Here is your edited image.' : 'Here is your image.', picture: id, drawing: { text: drawing.text, shape: drawing.shape }, ...(steps && { steps }) })}) as applied
      `;
      if (!settled.applied) return;
      if (activityAt) await sql`update morphly_workspace.runs set activity_at = ${activityAt} where id = ${row.id}`;
      await sql`
        insert into morphly_workspace.site_pictures(id, owner_id, run_id, type, content)
        values(${id}, ${row.owner_id}, ${row.id}, ${made.drawing.type}, ${made.drawing.bytes})
      `;
    });
  }

  async function finishPictures(row, stop) {
    const { page, activityAt } = row.dispatch_input;
    const made = await sitePictures.collect(row.dispatch_input, stop);
    if (!made) return;
    const rows = Object.entries(made).map(([name, picture]) => ({ id: randomUUID(), name, ...picture }));
    const pictures = { ...page.pictures, ...Object.fromEntries(rows.map(picture => [picture.name, picture.id])) };
    if (Object.keys(pictures).length) page.pictures = pictures;
    const charge = await chargeFor(row, modes.build.charge);
    await database(async sql => {
      const [settled] = await sql`
        select morphly_workspace.settle_run(${row.id}, 'complete', ${charge},
          ${sql.json({ text: pageSummary(row, page), artifact: page })}) as applied
      `;
      if (!settled.applied) return;
      if (activityAt) await sql`update morphly_workspace.runs set activity_at = ${activityAt} where id = ${row.id}`;
      for (const picture of rows) await sql`
        insert into morphly_workspace.site_pictures(id, owner_id, run_id, type, content)
        values(${picture.id}, ${row.owner_id}, ${row.id}, ${picture.type}, ${picture.bytes})
      `;
    });
  }

  async function sendPicture(owner, id) {
    const [picture] = await database(sql => sql`
      select type, content from morphly_workspace.site_pictures where id = ${id} and owner_id = ${owner}
    `);
    if (!picture) throw new PreviewError(404, 'Picture unavailable.');
    return new Response(picture.content, { headers: {
      'Content-Type': picture.type, 'Cache-Control': 'private, max-age=86400, immutable', 'X-Content-Type-Options': 'nosniff',
    } });
  }

  async function reconcile(row, cancel) {
    if (row.dispatch_input?.drawing && sitePictures) {
      await finishDrawing(row, cancel);
      return;
    }
    if (row.dispatch_input?.page && sitePictures) {
      await finishPictures(row, cancel);
      return;
    }
    const profile = row.dispatch_input?.researchProfile;
    const researchFailure = provider => profile
      ? { researchFailed: true, error: researchFailureMessage(provider, profile) } : null;
    let provider;
    try {
      provider = await (cancel ? inference.cancel(row.provider_job_id, row.endpoint_id)
        : inference.status(row.provider_job_id, row.endpoint_id));
    } catch (error) {
      // Runpod deletes expired jobs. Allow time for dispatch and the full job lifetime.
      const missing = error.status === 404 || row.mode === 'image' && [401, 403].includes(error.status);
      if (missing && Date.now() - new Date(row.created_at).getTime() >= 16 * 60_000) {
        await settle(row.id, 'failed', 0, researchFailure());
      }
      return;
    }
    if (row.mode === 'code' && !row.dispatch_input?.picture && ['COMPLETED', 'FAILED', 'CANCELLED', 'TIMED_OUT'].includes(provider.status)) {
      await finishCode(row, provider);
      return;
    }
    if (provider.status === 'COMPLETED') {
      const text = finalAnswer(provider.output);
      if (profile && (!text || !researchCompleted(provider.output))) {
        await settle(row.id, 'failed', 0, researchFailure(provider));
        return;
      }
      const drawing = sitePictures && text && row.purpose !== 'activation' && !row.dispatch_input?.edit && requestedImage(text);
      if (drawing && !cancel) {
        await startDrawing(row, drawing, activityTime(row, provider));
        return;
      }
      const sources = profile ? researchSources(provider.output, profile)
        : (row.dispatch_input?.sources || []).map(({ label, url }) => ({ label, url }));
      let output = text ? { text, sources } : null;
      if (output && profile) {
        output.researchProfile = profile;
        if (researchWasPartial(provider.output)) output.researchPartial = true;
      }
      if (row.purpose === 'activation') {
        output = text ? { activated: true } : null;
      } else if (live && row.mode === 'build' && !row.dispatch_input?.picture) {
        const { base, edit } = row.dispatch_input ?? {};
        const artifact = edit ? applyEdit(base, edit, text) : generatedPage(text);
        if (artifact && !cancel && await startPictures(row, artifact, activityTime(row, provider))) return;
        output = artifact ? { text: pageSummary(row, artifact), artifact } : null;
        if (!artifact && edit && text) {
          await settle(row.id, 'failed', 0, { error: 'The page did not change. Describe what this part should say or show. Your reserved credits were returned.' });
          return;
        }
      } else if (live && row.mode === 'image') {
        const imageUrl = generatedImage(provider.output);
        output = imageUrl ? { text: 'Your image is ready.', imageUrl } : null;
      } else if (output && answerLimitReached(provider.output, row.mode, row.dispatch_input?.fastChat)) {
        output.truncated = true;
      }
      if (!output) {
        const error = imageFailure(provider.output);
        await settle(row.id, 'failed', 0, error && { error });
        return;
      }
      const activityAt = activityTime(row, provider);
      const credits = row.purpose === 'activation' ? Number(row.reserved)
        : row.dispatch_input?.picture ? await chargeFor(row, modes.chat.charge)
        : row.mode === 'image' ? await chargeFor(row, 48)
        : tokenCharge(usageTokens(provider.output), modes[row.mode].charge, Number(row.reserved), await requestPrice(row.created_at));
      await settle(row.id, 'complete', credits, output, activityAt);
    } else if (provider.status === 'IN_PROGRESS' && row.dispatch_input?.researchProfile && !cancel) {
      const stage = currentResearchStage(await inference.stream(row.provider_job_id, row.endpoint_id).catch(() => null));
      if (stage && stage !== row.dispatch_input.researchStage) await database(sql => sql`
        update morphly_workspace.runs set dispatch_input = jsonb_set(dispatch_input, '{researchStage}', to_jsonb(${stage}::text))
        where id = ${row.id} and status = 'submitted'
      `);
    } else if (provider.status === 'IN_PROGRESS' && row.dispatch_input?.fastChat && !cancel) {
      const partial = streamedAnswer(await inference.stream(row.provider_job_id, row.endpoint_id).catch(() => null));
      if (partial) await database(sql => sql`
        update morphly_workspace.runs
          set dispatch_input = jsonb_set(dispatch_input, '{partial}', to_jsonb(${partial}::text))
        where id = ${row.id} and status = 'submitted'
          and char_length(coalesce(dispatch_input->>'partial', '')) < ${partial.length}
      `);
    } else if (provider.status === 'CANCELLED' && row.dispatch_input?.fastChat) {
      // A requested stop preserves and charges only a response whose text was already delivered.
      const charge = await chargeFor(row, modes.chat.charge);
      await database(async sql => {
        await sql`select 1 from morphly_workspace.wallets
          where owner_id = ${row.owner_id} and environment = ${row.environment} for update`;
        const [current] = await sql`select dispatch_input from morphly_workspace.runs
          where id = ${row.id} and status = 'submitted' for update`;
        if (!current) return;
        const partial = current.dispatch_input?.partial;
        await sql`select morphly_workspace.settle_run(${row.id}, ${partial ? 'complete' : 'cancelled'},
          ${partial ? charge : 0}, ${partial ? sql.json({ text: partial, stopped: true }) : null})`;
      });
    } else if (['FAILED', 'CANCELLED', 'TIMED_OUT'].includes(provider.status)) {
      const stopped = provider.status === 'CANCELLED';
      await settle(row.id, stopped ? 'cancelled' : 'failed', 0, stopped ? null : researchFailure(provider));
    }
  }

  async function inspect(owner, id, cancel) {
    const row = await getRun(owner, id);
    if (row.provider === 'experiential') return inspectExperiential(row, cancel);
    if (row.provider === 'vidu') return inspectVideo(row, cancel);
    const age = Date.now() - new Date(row.created_at).getTime();
    if (row.status === 'reserved' && (cancel || age > 35000)) await settle(id, cancel ? 'cancelled' : 'failed');
    if (row.status === 'dispatching' && age > 35000) {
      await database(sql => sql`update morphly_workspace.runs set status = 'unknown' where id = ${id} and status = 'dispatching'`);
    }
    if (inference && row.status === 'submitted' &&
      (row.endpoint_id === inference.endpoint || row.mode === 'image' && row.endpoint_id === retiredImageEndpoint)) {
      const [poll] = await database(sql => sql`
        update morphly_workspace.runs set preview_polled_at = now()
        where id = ${id} and status = 'submitted'
          and (${cancel} or preview_polled_at is null or preview_polled_at < now() -
            (${row.dispatch_input?.fastChat ? 750 : 2000} * interval '1 millisecond'))
        returning id
      `);
      if (poll) await reconcile(row, cancel);
    }
    return send({
      job: publicJob(await getRun(owner, id)), wallet: await walletSnapshot(owner),
      ...(live ? { model: await modelSnapshot(owner) } : {}),
    });
  }

  return {
    checkStudio,
    ...(codeTools && { tool: runTool }),
    webhook: (request, sandbox) => (sandbox ? sandboxPayments : payments).webhook(request),
    async readiness() {
      const [databaseStatus, authStatus] = await Promise.allSettled([
        database(async sql => {
          const [roles] = await sql`
            select (select count(*) from pg_tables where schemaname = 'morphly_workspace' and rowsecurity
              and tablename in ('wallets','runs','credit_orders','ledger','preview_sessions','preview_auth_limits',
                'conversations','run_history','memories')) = 9
              and not has_table_privilege('anon', 'morphly_workspace.memories', 'SELECT')
              and not has_table_privilege('authenticated', 'morphly_workspace.memories', 'SELECT')
              and has_table_privilege(current_user, 'morphly_workspace.memories', 'INSERT')
              and has_table_privilege(current_user, 'morphly_workspace.preview_sessions', 'INSERT')
              and has_table_privilege(current_user, 'morphly_workspace.run_history', 'INSERT')
              and (not ${live} or to_regclass('morphly_workspace.morphly_live_activity') is not null)
              and to_regclass('morphly_workspace.growth_secrets') is not null
              and to_regclass('morphly_workspace.runpod_budget') is not null
              and (not ${hosted} or to_regclass('morphly_workspace.morphly_experiential_rate') is not null) as ready
          `;
          return roles?.ready;
        }),
        transport(new URL('/auth/v1/settings', authURL), {
          headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
          redirect: 'error', signal: AbortSignal.timeout(5000),
        }).then(response => response.ok),
      ]);
      return {
        database: databaseStatus.status === 'fulfilled' && databaseStatus.value ? 'ready' : 'unavailable',
        auth: authStatus.status === 'fulfilled' && authStatus.value ? 'ready' : 'unavailable',
        ...(live ? {
          live: true, modelConfigured: Boolean(hosted ? experiential : inference),
          researchConfigured: Boolean(hosted ? experiential : advancedResearch || inference?.canSearch),
          imageConfigured: false, checkoutEnabled: payments.enabled,
          ...(hosted ? { textProvider: 'experiential' } : inference ? { textProvider: 'runpod' } : {}),
        } : {}),
        ...(databaseStatus.status === 'fulfilled' && databaseStatus.value ? {} : { databaseIssue: databaseIssue(databaseStatus) }),
      };
    },

    async handle(request, route, url) {
      if (['auth/google', 'auth/google/callback', 'auth/forgot', 'auth/recover/callback', 'auth/reset'].includes(route)) {
        return authLinks(request, route, url);
      }
      if (['auth/login', 'auth/signup', 'auth/logout'].includes(route) && request.method === 'POST') {
        return authentication(request, route, url.origin);
      }
      if (live && route === 'prices' && request.method === 'GET') return prices();
      const account = await accountFor(request);
      if (!account && route === 'session' && request.method === 'GET' && live) {
        return send({ account: null, authAvailable: true, live, authLinks: url.origin === mainAuthOrigin });
      }
      if (!account) return null;
      if (request.headers.has('x-morphly-workspace') && request.headers.get('x-morphly-workspace') !== account.id) {
        throw new PreviewError(409, 'Your session changed. Reload Morphly.');
      }
      // The admin dashboard is a separate application with its own backend; this public site exposes
      // no admin surface. Any /api/admin/* path falls through to the 404 at the end of the router.
      if (live && route === 'referrals/code' && request.method === 'GET') {
        return send(await database(async sql => ({
          code: await inviteCode(sql, account.id),
          rewardsEnabled: await referralRewardsEnabled(sql),
        })));
      }
      if (live && route === 'feedback' && request.method === 'POST') return saveFeedback(request, account.id, database);
      if (route === 'session' && request.method === 'GET') {
        if (live) await database(sql => ensureWallet(sql, account.id));
        const refreshed = await refreshSession(request);
        return send({
          account, authAvailable: true, live, authLinks: url.origin === mainAuthOrigin,
          provider: hasModelAccess(account.id) ? (hosted ? 'experiential' : 'runpod') : live ? null : 'demo',
          modelName: hasModelAccess(account.id) && !hosted ? inference.model : null, memoryAvailable: true,
          history: !url.searchParams.has('wallet') ? await readHistory(account.id) : null,
          wallet: await walletSnapshot(account.id),
          ...(live ? {
            model: await modelSnapshot(account.id),
            pack: hasModelAccess(account.id) ? payments.pack : null,
            topUp: hasModelAccess(account.id) ? await payments.topUp() : null,
          } : {}),
        }, 200, refreshed ? { 'Set-Cookie': refreshed } : {});
      }
      if (live && route === 'model/start' && request.method === 'POST') return startModel(account.id, request);
      if (route === 'credits/checkout' && request.method === 'POST') {
        if (live && !hasModelAccess(account.id)) throw new PreviewError(503, 'The live model is temporarily unavailable.');
        await database(sql => ensureWallet(sql, account.id));
        return payments.checkout(request, account.id);
      }
      const picture = /^pictures\/([a-f0-9-]+)$/i.exec(route);
      if (live && picture && uuid.test(picture[1]) && request.method === 'GET') return sendPicture(account.id, picture[1]);
      if (route === 'memory') return memory(request, account.id);
      if (route === 'jobs' && request.method === 'POST') return start(account.id, validateRun(await requestJson(request, imageRequestLimit)), request.signal);
      if (route === 'studio/creations' && request.method === 'GET') return listCreations(account.id);
      if (live && route === 'studio/upload' && request.method === 'POST') return uploadSource(account.id, request);
      if (live && route === 'studio/live-playback' && request.method === 'POST') return reportLivePlayback(account.id, request);
      if (live && route === 'live' && request.method === 'POST') return startLive(account.id, request);
      const match = /^jobs\/([a-f0-9-]+)(\/cancel)?$/i.exec(route);
      if (match && uuid.test(match[1]) && request.method === (match[2] ? 'POST' : 'GET')) {
        const report = match[2] && live ? (await requestJson(request, 8192).catch(() => null))?.report : null;
        const reply = await inspect(account.id, match[1], Boolean(match[2]));
        // Written by the page, so keep it to one short plain line.
        if (typeof report === 'string') console.error('Morphly live edit had no picture: ' + report.replace(/[^\w :;.,-]/g, '').slice(0, 1500));
        return reply;
      }
      throw new PreviewError(404, 'Endpoint unavailable.');
    },
  };
}
