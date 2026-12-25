import { PreviewError, requestJson, send, uuid } from './preview-http.js';

const pageSize = 25;
const dayMs = 86_400_000;
const billingUrl = 'https://api.runpod.io/v2/billing/serverless';

export async function isAdmin(sql, owner) {
  const [row] = await sql`select 1 from morphly_workspace.admin_accounts where owner_id = ${owner}`;
  return Boolean(row);
}

export async function grantWalletCredits(request, actor, database, ensureWallet) {
  return database(async sql => {
    if (!await isAdmin(sql, actor)) throw new PreviewError(403, 'This account cannot grant credits.');
    const body = await requestJson(request, 4096);
    const { userId, requestId, credits } = body ?? {};
    const reason = typeof body?.reason === 'string' ? body.reason.replaceAll('\0', '').trim() : '';
    if (typeof userId !== 'string' || !uuid.test(userId) || typeof requestId !== 'string' || !uuid.test(requestId) ||
        !Number.isInteger(credits) || credits < 1 || credits > 250000 || reason.length < 3 || reason.length > 300) {
      throw new PreviewError(400, 'Enter 1 to 250,000 whole credits and a reason of 3 to 300 characters.');
    }
    const [account] = await sql`select id from morphly_workspace.admin_people where id = ${userId}`;
    if (!account) throw new PreviewError(404, 'This Morphly account no longer exists.');
    const [created] = await sql`
      insert into morphly_workspace.admin_credit_grants(actor_id, owner_id, request_id, credits, reason)
      values (${actor}, ${account.id}, ${requestId}, ${credits}, ${reason})
      on conflict (actor_id, request_id) do nothing returning id
    `;
    if (!created) {
      const [previous] = await sql`
        select id, owner_id, credits, reason from morphly_workspace.admin_credit_grants
        where actor_id = ${actor} and request_id = ${requestId}
      `;
      if (!previous || previous.owner_id !== account.id || previous.credits !== credits || previous.reason !== reason) {
        throw new PreviewError(409, 'This request ID was already used for a different grant.');
      }
      return send({ id: previous.id, credits }, 200);
    }
    await ensureWallet(sql, account.id);
    const [wallet] = await sql`
      update morphly_workspace.wallets set available = available + ${credits}
      where owner_id = ${account.id} and environment = 'live' and available <= 9007199254740991 - ${credits}::numeric
      returning available
    `;
    if (!wallet) throw new PreviewError(409, 'This grant would exceed the wallet balance limit.');
    await sql`
      insert into morphly_workspace.ledger(owner_id, environment, kind, credits, available_delta, admin_grant_id)
      values (${account.id}, 'live', 'admin_grant', ${credits}, ${credits}, ${created.id})
    `;
    return send({ id: created.id, credits }, 201);
  });
}

export async function inviteCode(sql, owner) {
  await sql`insert into morphly_workspace.invite_codes(owner_id) values (${owner}) on conflict do nothing`;
  const [row] = await sql`select code from morphly_workspace.invite_codes where owner_id = ${owner}`;
  return row.code;
}

export async function recordReferral(sql, code, newUser, email) {
  await sql`
    insert into morphly_workspace.referrals(invited_id, inviter_id)
    select p.id, i.owner_id
    from morphly_workspace.invite_codes i
    join morphly_workspace.admin_people p on p.id = ${newUser} and lower(p.email) = ${email}
    join morphly_workspace.admin_people inviter on inviter.id = i.owner_id
    where i.code = ${code} and inviter.email_confirmed_at is not null and inviter.created_at < p.created_at
      and p.created_at >= now() - interval '5 minutes'
      and morphly_workspace.promo_identity(inviter.email) <> morphly_workspace.promo_identity(p.email)
      and not exists (
        select 1 from morphly_workspace.credit_orders o where o.owner_id = p.id and o.environment = 'live')
    on conflict do nothing
  `;
}

export async function saveFeedback(request, owner, database) {
  const body = await requestJson(request, 12288);
  const category = body?.category;
  const message = typeof body?.message === 'string' ? body.message.replaceAll('\0', '').trim() : '';
  if (!['bug', 'idea', 'billing', 'other'].includes(category) || message.length < 5 || message.length > 2000) {
    throw new PreviewError(400, 'Choose a category and write between 5 and 2,000 characters.');
  }
  await database(async sql => {
    await sql`select pg_advisory_xact_lock(hashtextextended('morphly-feedback:' || ${owner}::text, 0))`;
    const [recent] = await sql`
      select count(*)::int as count from morphly_workspace.feedback
      where owner_id = ${owner} and created_at >= now() - interval '1 day'
    `;
    if (recent.count >= 5) throw new PreviewError(429, 'You can send up to five feedback messages per day.');
    await sql`insert into morphly_workspace.feedback(owner_id, category, message) values (${owner}, ${category}, ${message})`;
  });
  return send({ received: true }, 201);
}

function reportingPeriod(params) {
  const days = Number(params.get('days') || 30);
  if (![7, 30, 90].includes(days)) throw new PreviewError(400, 'Choose 7, 30, or 90 days.');
  const end = new Date();
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()) - (days - 1) * dayMs);
  return { days, start: start.toISOString(), end: end.toISOString() };
}

async function overview(sql, start) {
  const [totals] = await sql`
    select
      (select count(*) from morphly_workspace.admin_people) as users,
      (select count(*) from morphly_workspace.admin_people where created_at >= ${start}) as signups,
      (select count(*) from morphly_workspace.admin_people where created_at >= ${start} and email_confirmed_at is not null) as confirmed,
      (select coalesce(sum(greatest(available - referral_debit, 0)), 0)
        from morphly_workspace.wallets where environment = 'live') as available,
      (select coalesce(sum(reserved), 0) from morphly_workspace.runs
        where environment = 'live' and status in ('reserved', 'dispatching', 'submitted', 'unknown')) as reserved,
      (select coalesce(sum(credits), 0) from morphly_workspace.ledger
        where environment = 'live' and kind = 'charge' and created_at >= ${start}) as spent,
      (select coalesce(sum(credits), 0) from morphly_workspace.ledger
        where environment = 'live' and kind = 'release' and created_at >= ${start}) as returned,
      (select coalesce(sum(credits), 0) from morphly_workspace.ledger
        where environment = 'live' and kind = 'purchase' and created_at >= ${start}) as purchased,
      (select count(*) from morphly_workspace.referrals where created_at >= ${start}) as referrals,
      (select count(*) from morphly_workspace.feedback where created_at >= ${start}) as feedback
  `;
  const revenue = await sql`
    select currency, count(*)::int as purchases, sum(amount_minor)::text as "amountMinor"
    from morphly_workspace.credit_orders
    where environment = 'live' and paid_at >= ${start}
    group by currency order by currency
  `;
  const trends = await sql`
    select (created_at at time zone 'UTC')::date::text as day, 'signups' as metric, count(*)::text as total
      from morphly_workspace.admin_people where created_at >= ${start} group by 1
    union all
    select (created_at at time zone 'UTC')::date::text, kind, sum(credits)::text
      from morphly_workspace.ledger where environment = 'live' and created_at >= ${start}
        and kind in ('charge', 'release') group by 1, 2
    union all
    select (paid_at at time zone 'UTC')::date::text, currency, sum(amount_minor)::text
      from morphly_workspace.credit_orders where environment = 'live' and paid_at >= ${start} group by 1, 2
    order by 1, 2
  `;
  return { totals, revenue, trends };
}

async function records(sql, tab, start, page, allUsers) {
  const limit = pageSize + 1;
  const offset = (page - 1) * pageSize;
  if (tab === 'topups') return sql`
    select o.id, o.owner_id as "userId", p.email, o.amount_minor as "amountMinor", o.currency,
      o.credits, o.created_at as "createdAt", o.paid_at as "paidAt", o.checkout_id is not null as "hasCheckout"
    from morphly_workspace.credit_orders o left join morphly_workspace.admin_people p on p.id = o.owner_id
    where o.environment = 'live' and (o.created_at >= ${start} or o.paid_at >= ${start})
    order by coalesce(o.paid_at, o.created_at) desc, o.id desc limit ${limit} offset ${offset}
  `;
  if (tab === 'credits') return sql`
    select l.id::text, l.owner_id as "userId", p.email, l.kind, l.credits, l.created_at as "createdAt", r.mode, r.purpose,
      g.reason as "grantReason", actor.email as "grantedBy"
    from morphly_workspace.ledger l left join morphly_workspace.admin_people p on p.id = l.owner_id
    left join morphly_workspace.runs r on r.id = l.run_id
    left join morphly_workspace.admin_credit_grants g on g.id = l.admin_grant_id
    left join morphly_workspace.admin_people actor on actor.id = g.actor_id
    where l.environment = 'live' and l.kind in (
      'purchase', 'charge', 'release', 'grant', 'admin_grant', 'referral_reward', 'referral_reversal')
      and l.created_at >= ${start}
    order by l.created_at desc, l.id desc limit ${limit} offset ${offset}
  `;
  if (tab === 'users') return sql`
    with selected as (
      select id, email, created_at, email_confirmed_at
      from morphly_workspace.admin_people
      where ${allUsers} or created_at >= ${start}
      order by created_at desc, id desc limit ${limit} offset ${offset}
    )
    select p.id, p.email, p.created_at as "createdAt", p.email_confirmed_at is not null as confirmed,
      greatest(w.available - w.referral_debit, 0) as available, coalesce(l.spent, 0) as spent,
      coalesce(l.returned, 0) as returned, coalesce(l.purchased, 0) as purchased, coalesce(l.granted, 0) as granted
    from selected p
    left join morphly_workspace.wallets w on w.owner_id = p.id and w.environment = 'live'
    left join lateral (
      select sum(credits) filter (where kind = 'charge') as spent,
        sum(credits) filter (where kind = 'release') as returned,
        sum(credits) filter (where kind = 'purchase') as purchased,
        sum(case kind when 'referral_reversal' then -credits else credits end)
          filter (where kind in ('admin_grant','grant','referral_reward','referral_reversal')) as granted
      from morphly_workspace.ledger
      where owner_id = p.id and environment = 'live' and created_at >= ${start}
        and kind in ('charge', 'release', 'purchase', 'admin_grant','grant','referral_reward','referral_reversal')
    ) l on true
    order by p.created_at desc, p.id desc
  `;
  if (tab === 'referrals') return sql`
    select r.invited_id as id, inviter.email as inviter, invited.email as invited,
      invited.email_confirmed_at is not null as confirmed, r.created_at as "createdAt",
      reward.credited_at as "rewardedAt", reward.reversed_at as "reversedAt",
      exists (select 1 from morphly_workspace.credit_orders o
        where o.owner_id = r.invited_id and o.environment = 'live' and o.paid_at is not null) as purchased
    from morphly_workspace.referrals r
    join morphly_workspace.admin_people inviter on inviter.id = r.inviter_id
    join morphly_workspace.admin_people invited on invited.id = r.invited_id
    left join morphly_workspace.referral_rewards reward on reward.invited_id = r.invited_id
    where r.created_at >= ${start} order by r.created_at desc, r.invited_id desc limit ${limit} offset ${offset}
  `;
  if (tab === 'feedback') return sql`
    select f.id, p.email, f.category, f.message, f.created_at as "createdAt"
    from morphly_workspace.feedback f join morphly_workspace.admin_people p on p.id = f.owner_id
    where f.created_at >= ${start} order by f.created_at desc, f.id desc limit ${limit} offset ${offset}
  `;
  throw new PreviewError(400, 'Choose a reporting section.');
}

async function runpodBilling({ env, transport, period }) {
  const key = env.RUNPOD_BILLING_API_KEY || env.RUNPOD_LIVE_API_KEY;
  const endpoint = env.RUNPOD_ENDPOINT_ID;
  if (!key || !/^[\w-]{2,80}$/.test(endpoint || '')) return { state: 'unconfigured' };
  const url = new URL(billingUrl);
  url.search = new URLSearchParams({
    serverlessId: endpoint, bucketSize: 'day', startTime: period.start, endTime: period.end,
  });
  try {
    const response = await transport(url.href, {
      headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
      redirect: 'error', signal: AbortSignal.timeout(5500),
    });
    if ([401, 403].includes(response.status)) return { state: 'permission' };
    if (!response.ok) return { state: 'unavailable' };
    const { records } = await response.json();
    const start = Date.parse(period.start);
    const end = Date.parse(period.end);
    if (!Array.isArray(records) || records.length > period.days || records.some(row => row?.serverlessId !== endpoint ||
      !Number.isFinite(row.totalAmount) || !Number.isFinite(Date.parse(row.startTime)) ||
      Date.parse(row.startTime) < start || Date.parse(row.startTime) > end)) return { state: 'unavailable' };
    const buckets = records.map(row => ({
      day: new Date(row.startTime).toISOString().slice(0, 10), amount: row.totalAmount,
      gpu: Number.isFinite(row.gpuAmount) ? row.gpuAmount : null,
      disk: Number.isFinite(row.diskAmount) ? row.diskAmount : null,
      hours: Number.isFinite(row.timeBilledMs) ? row.timeBilledMs / 3_600_000 : null,
    }));
    if (new Set(buckets.map(row => row.day)).size !== buckets.length) return { state: 'unavailable' };
    return {
      state: 'ready', endpoint, source: 'RunPod',
      total: buckets.reduce((sum, row) => sum + row.amount, 0), buckets,
    };
  } catch {
    return { state: 'unavailable' };
  }
}

export async function adminReport({ route, params, owner, database, env, transport }) {
  if (!uuid.test(owner || '') || !await database(sql => isAdmin(sql, owner))) {
    throw new PreviewError(403, 'This workspace account does not have admin access.');
  }
  const period = reportingPeriod(params);
  if (route === 'admin/overview') {
    return send({ period, ...await database(sql => overview(sql, period.start)) });
  }
  if (route === 'admin/billing') return send(await runpodBilling({ env, transport, period }));
  if (route === 'admin/records') {
    const page = Number(params.get('page') || 1);
    if (!Number.isInteger(page) || page < 1 || page > 100) throw new PreviewError(400, 'Choose a valid page.');
    const tab = params.get('tab');
    const rows = await database(sql => records(sql, tab, period.start, page, params.get('users') === 'all'));
    return send({ page, more: rows.length > pageSize && page < 100, rows: rows.slice(0, pageSize) });
  }
  throw new PreviewError(404, 'Report unavailable.');
}
