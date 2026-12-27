import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { PreviewError, requestJson, send } from './preview-http.js';

export function privateKey(secret, purpose, value) {
  return createHmac('sha256', secret).update(purpose + ':' + value).digest('hex');
}

export function promoEmail(email) {
  const [name, domain] = email.split('@');
  if (!['gmail.com', 'googlemail.com'].includes(domain)) return email;
  return name.split('+')[0].replaceAll('.', '') + '@gmail.com';
}

export function requestNetwork(request) {
  const address = request.headers.get('x-vercel-forwarded-for')?.trim();
  const version = isIP(address ?? '');
  if (version === 4) return address;
  if (version !== 6 || address.includes('%')) return null;
  const canonical = new URL('http://[' + address + ']').hostname.slice(1, -1);
  const mapped = /^::ffff:([a-f0-9]{1,4}):([a-f0-9]{1,4})$/.exec(canonical);
  if (mapped) {
    const high = parseInt(mapped[1], 16);
    const low = parseInt(mapped[2], 16);
    return [high >> 8, high & 255, low >> 8, low & 255].join('.');
  }
  const [leading, trailing] = canonical.split('::');
  const groups = leading ? leading.split(':') : [];
  if (trailing !== undefined) {
    const end = trailing ? trailing.split(':') : [];
    groups.push(...Array(8 - groups.length - end.length).fill('0'), ...end);
  }
  return groups.slice(0, 4).join(':') + '::/64';
}

export async function claimSignupBonus(sql, owner, email, network, secret) {
  if (!network) return;
  const networkKey = privateKey(secret, 'signup-network', network);
  const emailKey = privateKey(secret, 'signup-identity', promoEmail(email));
  // Wallet locking serializes sign-in and admin grants. This also serializes claims across accounts on a network.
  await sql`select 1 from morphly_workspace.wallets where owner_id = ${owner} and environment = 'live' for update`;
  await sql`select pg_advisory_xact_lock(hashtextextended('morphly-signup-bonuses', 0))`;
  const [claim] = await sql`
    insert into morphly_workspace.signup_bonus_claims (owner_id, email_key, network_key)
    select p.id, ${emailKey}, ${networkKey} from morphly_workspace.admin_people p
    where p.id = ${owner} and p.email_confirmed_at is not null and p.created_at > now() - interval '7 days'
      and (select count(*) from morphly_workspace.signup_bonus_claims
        where network_key = ${networkKey} and created_at > now() - interval '24 hours') < 3
      and (select count(*) from morphly_workspace.signup_bonus_claims where created_at > now() - interval '24 hours') < 100
      and not exists (
        select 1 from morphly_workspace.admin_people other
        join morphly_workspace.ledger l on l.owner_id = other.id and l.environment = 'live' and l.kind = 'grant'
        where morphly_workspace.promo_identity(other.email) = morphly_workspace.promo_identity(p.email)
      )
    on conflict do nothing returning owner_id
  `;
  if (!claim) return;
  await sql`update morphly_workspace.wallets set available = available + 100 where owner_id = ${owner} and environment = 'live'`;
  await sql`
    insert into morphly_workspace.ledger (owner_id, environment, kind, credits, available_delta)
    values (${owner}, 'live', 'grant', 100, 100)
  `;
}

export async function manageRunpodBudget(request, owner, database) {
  let limit;
  if (request.method === 'POST') {
    ({ limitCents: limit } = await requestJson(request, 512) ?? {});
    if (limit !== null && (!Number.isSafeInteger(limit) || limit < 0 || limit > 100000)) {
      throw new PreviewError(400, 'Enter a daily limit from $0 to $1,000 or choose no daily limit.');
    }
  }
  return database(async sql => {
    if (limit !== undefined) await sql`
      update morphly_workspace.runpod_budget
      set limit_cents = ${limit}, changed_at = now(), changed_by = ${owner} where singleton
    `;
    const [settings] = await sql`
      select limit_cents as "limitCents", changed_at as "changedAt", per_job_micros as "perJobMicros",
        morphly_workspace.runpod_reserved_micros() as "reservedMicros"
      from morphly_workspace.runpod_budget where singleton
    `;
    return send({ ...settings, reservedMicros: Number(settings.reservedMicros) });
  });
}
