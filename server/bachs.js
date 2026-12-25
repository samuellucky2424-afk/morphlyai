import { createHmac, timingSafeEqual } from 'node:crypto';

const environments = {
  sandbox: { api: 'https://sandbox-api.bachs.io', checkout: ['https://checkout.bachs.io', 'https://sandbox-checkout.bachs.io'], keyPrefix: 'sk_sandbox_' },
  live: { api: 'https://api.bachs.io', checkout: ['https://checkout.bachs.io'], keyPrefix: 'sk_live_' },
};
const methodsByCurrency = { USD: ['USD_CARD'], NGN: ['NGN_CARD', 'NGN_BANK_TRANSFER'] };
const idPattern = /^[a-zA-Z0-9_-]{1,140}$/;
const orderIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export class BachsCheckoutError extends Error {
  constructor(status, code) {
    super('Bachs returned HTTP ' + status + '.');
    this.status = status;
    this.code = /^[A-Z][A-Z_0-9]{1,70}$/.test(code ?? '') ? code : null;
  }
}

function validId(value) {
  return typeof value === 'string' && idPattern.test(value);
}

function payerFingerprint(payment) {
  const details = payment.payment_method_details;
  const fingerprint = details?.card?.fingerprint;
  if (details?.type === 'card' && typeof fingerprint === 'string' && /^[!-~]{1,140}$/.test(fingerprint)) return 'card:' + fingerprint;
  if (details?.type !== 'bank_transfer') return null;
  const { sender_bank_code: bank, sender_account_number: account } = details.bank_transfer ?? {};
  if (typeof bank !== 'string' || !/^\d{3,8}$/.test(bank) ||
      typeof account !== 'string' || !/^\d{8,24}$/.test(account)) return null;
  return 'bank:' + bank + ':' + account;
}

function decimalAmount(minor) {
  if (!Number.isSafeInteger(minor) || minor <= 0) throw new TypeError('Invalid credit order amount.');
  return Math.floor(minor / 100) + '.' + String(minor % 100).padStart(2, '0');
}

function minorAmount(value) {
  if (typeof value !== 'string' || !/^\d{1,14}(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const amount = Number(whole + fraction.padEnd(2, '0'));
  return Number.isSafeInteger(amount) ? amount : null;
}

function verifiedBody(rawBody, header, secret, now) {
  if (!Buffer.isBuffer(rawBody) || rawBody.length > 65536 || typeof header !== 'string' || header.length > 1024) return false;
  const parts = header.split(',').map(part => part.trim());
  const timestamps = parts.filter(value => value.startsWith('t=')).map(value => value.slice(2));
  const [timestamp] = timestamps;
  if (timestamps.length !== 1 || !/^\d{1,11}$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', secret).update(timestamp + '.').update(rawBody).digest();
  return parts.some(part => /^v1=[a-f0-9]{64}$/i.test(part) && timingSafeEqual(expected, Buffer.from(part.slice(3), 'hex')));
}

export function createBachsSandbox({ apiKey, webhookSecret, organizationId, appOrigin, transport = fetch }) {
  return createBachs({ apiKey, webhookSecret, organizationId, appOrigin, transport, environment: 'sandbox' });
}

export function createBachs({ apiKey, webhookSecret, organizationId, appOrigin, transport = fetch, environment }) {
  const config = Object.hasOwn(environments, environment) ? environments[environment] : null;
  if (!config || typeof apiKey !== 'string' || !apiKey.startsWith(config.keyPrefix) || !webhookSecret || !validId(organizationId)) {
    throw new TypeError('Bachs API key, webhook signing secret and organization ID are required.');
  }
  const app = new URL(appOrigin);
  if (app.protocol !== 'https:' || app.origin !== appOrigin) throw new TypeError('Provide the HTTPS Morphly origin.');

  return {
    // Order terms come from the stored, authenticated Morphly credit order.
    async createCheckout(order) {
      if (order.environment !== environment || !Object.hasOwn(methodsByCurrency, order.currency) || !orderIdPattern.test(order.id)) {
        throw new TypeError('Provide a supported credit order in the configured environment.');
      }
      const url = new URL('/', app);
      url.searchParams.set('credits', 'pending');
      const cancel = new URL('/', app);
      cancel.searchParams.set('credits', 'cancelled');
      const response = await transport(config.api + '/v1/checkout-sessions', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
          'Idempotency-Key': 'morphly-' + order.id,
        },
        body: JSON.stringify({
          pricing: { currency: order.currency, amount: decimalAmount(order.amountMinor) },
          billing_currency: order.currency,
          payment_method_types: methodsByCurrency[order.currency],
          reference: order.id,
          success_url: url.href,
          cancel_url: cancel.href,
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        throw new BachsCheckoutError(response.status, failure?.error_code);
      }
      const result = await response.json();
      const checkout = new URL(result.checkout_url);
      if (!validId(result.checkout_id) || !result.checkout_id.startsWith('chk_') ||
          !config.checkout.includes(checkout.origin) || checkout.username || checkout.password || !checkout.pathname.startsWith('/c/')) {
        throw new Error('Invalid Bachs checkout response.');
      }
      return { checkoutId: result.checkout_id, checkoutUrl: checkout.href };
    },

    readPayment(rawBody, signatureHeader, now = Date.now()) {
      if (!verifiedBody(rawBody, signatureHeader, webhookSecret, now)) throw new Error('Invalid Bachs webhook signature.');
      const event = JSON.parse(rawBody.toString('utf8'));
      if (event?.organization_id !== organizationId) throw new Error('Bachs webhook organization mismatch.');
      if (['refund.succeeded', 'dispute.lost'].includes(event.type) ||
          event.type === 'dispute.created' && event.data?.inquiry === false && event.data.status !== 'won' ||
          event.type === 'dispute.updated' && event.data?.inquiry === false && ['needs_response', 'under_review', 'lost'].includes(event.data.status)) {
        if (!validId(event.id) || !validId(event.data?.charge_id)) return null;
        return { environment, eventId: event.id, chargeId: event.data.charge_id, reversal: true };
      }
      if (event.type !== 'collection.succeeded') return null;
      const payment = event.data;
      if (!validId(event.id) || !validId(payment?.checkout_id) || !validId(payment.charge_id) ||
          payment.status !== 'SUCCEEDED' || typeof payment.currency !== 'string') return null;
      const amount = minorAmount(payment.amount);
      if (amount === null || amount <= 0) return null;
      const customerFee = payment.fee_bearer === 'customer';
      const fee = customerFee ? minorAmount(payment.processing_fee) : 0;
      if (fee === null || fee >= amount || (customerFee && payment.processing_fee_currency !== payment.currency)) {
        throw new Error('Invalid Bachs processing fee.');
      }
      const payer = payerFingerprint(payment);
      return {
        environment, eventId: event.id, checkoutId: payment.checkout_id,
        chargeId: payment.charge_id, currency: payment.currency, amountMinor: amount - fee,
        ...(payer && { payer }),
      };
    },
  };
}
