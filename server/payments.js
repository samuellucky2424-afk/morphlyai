import { BachsCheckoutError, createBachs } from './bachs.js';
import { PreviewError, requestBytes, requestJson, send, uuid } from './preview-http.js';
import { quoteTopUp, topUpCreditStops } from '../public/credits.js';
import { defaultCreditPrice, ngnPerUsd } from '../public/studio-pricing.js';
import { privateKey } from './growth.js';

export function sandboxBachsEnv(env) {
  return {
    ...env,
    MORPHLY_BACHS_CHECKOUT: '0',
    BACHS_API_KEY: env.BACHS_SANDBOX_API_KEY,
    BACHS_WEBHOOK_SECRET: env.BACHS_SANDBOX_WEBHOOK_SECRET,
    BACHS_ORGANIZATION_ID: env.BACHS_SANDBOX_ORGANIZATION_ID,
  };
}

export function createPayments({ env, environment, database, transport, abuseSecret }) {
  const fixedAmountMinor = Number(env.BACHS_PACK_NGN_KOBO);
  const fixedCredits = Number(env.BACHS_PACK_CREDITS);
  const fixedPack = Number.isSafeInteger(fixedAmountMinor) && fixedAmountMinor > 0 &&
    Number.isSafeInteger(fixedCredits) && fixedCredits > 0
    ? { id: 'starter', amountMinor: fixedAmountMinor, currency: 'NGN', credits: fixedCredits } : null;
  const currency = env.BACHS_TOPUP_CURRENCY ?? 'NGN';
  const minorPerCredit = Number(env.BACHS_TOPUP_MINOR_PER_CREDIT ??
    (currency === 'NGN' ? env.BACHS_TOPUP_NGN_KOBO_PER_CREDIT : undefined));
  const topUp = ['USD', 'NGN'].includes(currency) && Number.isSafeInteger(minorPerCredit) && minorPerCredit > 0 &&
    Number.isSafeInteger(minorPerCredit * topUpCreditStops.at(-1))
    ? { currency, minorPerCredit } : null;
  const configured = env.BACHS_API_KEY?.startsWith('sk_' + environment + '_') &&
    env.BACHS_WEBHOOK_SECRET && env.BACHS_ORGANIZATION_ID && env.MORPHLY_ORIGIN;
  const config = {
    apiKey: env.BACHS_API_KEY, webhookSecret: env.BACHS_WEBHOOK_SECRET,
    organizationId: env.BACHS_ORGANIZATION_ID, environment, transport,
  };
  const bachs = configured ? createBachs({ ...config, appOrigin: env.MORPHLY_ORIGIN }) : null;
  const customBachs = configured && env.MORPHLY_CUSTOM_ORIGIN
    ? createBachs({ ...config, appOrigin: env.MORPHLY_CUSTOM_ORIGIN }) : null;
  const enabled = Boolean(env.MORPHLY_BACHS_CHECKOUT === '1' && bachs && (topUp || fixedPack));

  // The price set in the admin app replaces the one in the server settings. Pass a date for the price then.
  async function currentTopUp(at = null) {
    if (topUp?.currency !== 'NGN') return topUp;
    try {
      const [price] = await database(sql => sql`
        select minor_per_credit from morphly_workspace.credit_prices where currency = 'NGN'
          and (${at}::timestamptz is null or created_at <= ${at}) order by id desc limit 1
      `);
      return price ? { currency, minorPerCredit: Number(price.minor_per_credit) } : topUp;
    } catch (error) {
      if (error.code === '42P01') return topUp; // The credit price migration has not been run.
      throw error;
    }
  }

  return {
    enabled,
    pack: enabled && !topUp ? fixedPack : null,
    topUp: async () => enabled ? currentTopUp() : null,

    // Kobo per credit, which sets how many credits everything costs.
    async creditPrice(at) {
      const current = await currentTopUp(at);
      if (!current) return defaultCreditPrice;
      return current.currency === 'NGN' ? current.minorPerCredit : current.minorPerCredit * ngnPerUsd;
    },

    async checkout(request, owner) {
      if (!enabled) throw new PreviewError(503, 'Credit top-ups are unavailable.');
      const body = await requestJson(request, 1024);
      const packId = topUp ? 'custom' : 'starter';
      const quote = topUp ? quoteTopUp(await currentTopUp(), body?.amountMinor) : fixedPack;
      if (!uuid.test(body?.requestId || '') || body?.packId !== packId || !quote ||
          body?.amountMinor !== quote.amountMinor || body?.credits !== quote.credits) {
        throw new PreviewError(400, 'The credit price or amount has changed. Reload Morphly and try again.');
      }
      const { amountMinor, currency, credits } = quote;
      const order = await database(async sql => {
        const [existing] = await sql`
          insert into morphly_workspace.credit_orders
            (owner_id, environment, request_id, pack_id, amount_minor, currency, credits)
          values (${owner}, ${environment}, ${body.requestId}, ${packId}, ${amountMinor}, ${currency}, ${credits})
          on conflict (owner_id, environment, request_id) do nothing
          returning *
        `;
        if (existing) return existing;
        const [prior] = await sql`
          select * from morphly_workspace.credit_orders
          where owner_id = ${owner} and environment = ${environment} and request_id = ${body.requestId}
        `;
        if (prior.currency !== currency || Number(prior.amount_minor) !== amountMinor ||
            Number(prior.credits) !== credits || prior.pack_id !== packId) {
          throw new PreviewError(409, 'This request ID belongs to another credit purchase.');
        }
        return prior;
      });
      if (order.paid_at) throw new PreviewError(409, 'This credit purchase is already complete.');
      if (order.checkout_url) return send({ checkoutUrl: order.checkout_url }, 200);
      const client = customBachs && new URL(request.url).origin === env.MORPHLY_CUSTOM_ORIGIN ? customBachs : bachs;
      let checkout;
      try {
        checkout = await client.createCheckout({
          id: order.id, environment, currency: order.currency, amountMinor: Number(order.amount_minor),
        });
      } catch (error) {
        if (error instanceof BachsCheckoutError) {
          console.warn('Morphly checkout refused', { status: error.status, code: error.code });
          if (['CHECKOUT_RESTRICTION_LEAVES_NO_PAYMENT_METHOD', 'BASE_CURRENCY_NOT_ENABLED',
            'ACCOUNT_NOT_ACTIVATED', 'ACCOUNT_PAYMENT_METHODS_RESTRICTED'].includes(error.code)) {
            throw new PreviewError(503, 'Bachs is not accepting ' + currency + ' top-ups for Morphly right now.');
          }
        }
        throw new PreviewError(502, 'Bachs could not open your checkout. Try again.');
      }
      const [stored] = await database(sql => sql`
        update morphly_workspace.credit_orders
        set checkout_id = ${checkout.checkoutId}, checkout_url = ${checkout.checkoutUrl}
        where id = ${order.id} and (checkout_id is null or checkout_id = ${checkout.checkoutId})
        returning checkout_url
      `);
      if (!stored) throw new PreviewError(409, 'Could not confirm the checkout. Reopen your wallet.');
      return send({ checkoutUrl: stored.checkout_url }, 201);
    },

    async webhook(request) {
      if (!bachs) throw new PreviewError(503, 'Credit top-ups are unavailable.');
      const raw = await requestBytes(request, 65536);
      let payment;
      try { payment = bachs.readPayment(raw, request.headers.get('x-bachs-signature-v2')); }
      catch { throw new PreviewError(400, 'Webhook verification failed.'); }
      if (!payment) return send({ received: true });
      if (payment.reversal && environment !== 'live') return send({ received: true });
      const result = await database(async sql => {
        const payerKey = environment === 'live' && payment.payer && abuseSecret
          ? privateKey(await abuseSecret(sql), 'payment-source', payment.payer) : null;
        if (environment === 'live') {
          await sql`select pg_advisory_xact_lock(hashtextextended(${'bachs-charge:' + payment.chargeId}, 0))`;
          if (payerKey) await sql`select pg_advisory_xact_lock(hashtextextended(${'bachs-payer:' + payerKey}, 0))`;
        }
        if (payment.reversal) {
          await sql`select morphly_workspace.reverse_referral(${payment.chargeId}, ${payment.eventId})`;
          return { outcome: 'reversed' };
        }
        const [checkout] = await sql`
          select morphly_workspace.credit_checkout(
            ${payment.environment}, ${payment.checkoutId}, ${payment.chargeId},
            ${payment.eventId}, ${payment.amountMinor}, ${payment.currency}
          ) as outcome
        `;
        if (checkout.outcome === 'credited' && payerKey) {
          await sql`select morphly_workspace.reward_referral(${payment.chargeId}, ${payerKey})`;
        }
        return checkout;
      });
      if (result.outcome === 'missing') throw new PreviewError(503, 'Payment order is not available yet.');
      if (result.outcome === 'mismatch') throw new PreviewError(422, 'Payment does not match the stored order.');
      return send({ received: true });
    },
  };
}
