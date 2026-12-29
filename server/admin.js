import { PreviewError, requestJson, send } from './preview-http.js';

// Referral and feedback helpers for the public workspace gateway.
//
// The admin dashboard that used to live here (usage overview, user/activity records, Runpod billing,
// credit grants and GPU-budget controls) has moved to a separate admin application with its own
// backend. This public site exposes no admin surface, so only the referral and feedback helpers,
// which belong to the normal user flow, remain here.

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
