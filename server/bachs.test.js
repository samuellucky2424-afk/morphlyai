import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createBachsSandbox } from './bachs.js';

const config = {
  apiKey: 'sk_sandbox_test_only',
  webhookSecret: 'synthetic-signing-secret',
  organizationId: 'acct_morphly_test',
  appOrigin: 'https://morphly.example.test',
};

test('creates fixed-price sandbox credit checkouts with a stable idempotency key', async () => {
  const requests = [];
  const bachs = createBachsSandbox({
    ...config,
    transport: async (url, options) => {
      requests.push({ url, ...options });
      return Response.json({ checkout_id: 'chk_test', checkout_url: 'https://sandbox-checkout.bachs.io/c/test' });
    },
  });
  const order = { id: randomUUID(), environment: 'sandbox', currency: 'NGN', amountMinor: 150005 };
  const result = await bachs.createCheckout(order);
  await bachs.createCheckout(order);
  assert.equal(result.checkoutId, 'chk_test');
  assert.equal(requests[0].url, 'https://sandbox-api.bachs.io/v1/checkout-sessions');
  assert.equal(requests[0].headers['Idempotency-Key'], requests[1].headers['Idempotency-Key']);
  const payload = JSON.parse(requests[0].body);
  assert.deepEqual(payload.pricing, { currency: 'NGN', amount: '1500.05' });
  assert.equal(payload.reference, order.id);
  assert.equal(requests[0].redirect, 'error');
  await assert.rejects(bachs.createCheckout({ ...order, environment: 'live' }));
  await assert.rejects(bachs.createCheckout({ ...order, amountMinor: 0 }));
});

test('accepts only verified matching successful collections with a charge and checkout ID', () => {
  const bachs = createBachsSandbox(config);
  const now = Date.now();
  const timestamp = Math.floor(now / 1000);
  const event = {
    id: 'evt_test', type: 'collection.succeeded', organization_id: config.organizationId,
    data: { charge_id: 'ch_test', checkout_id: 'chk_test', status: 'SUCCEEDED', currency: 'NGN', amount: '1500.05' },
  };
  function sign(value, seconds = timestamp) {
    const body = Buffer.from(JSON.stringify(value));
    const signature = createHmac('sha256', config.webhookSecret).update(seconds + '.').update(body).digest('hex');
    return [body, 't=' + seconds + ',v1=' + '0'.repeat(64) + ',v1=' + signature, now];
  }
  const valid = sign(event);
  assert.deepEqual(bachs.readPayment(...valid), {
    environment: 'sandbox', eventId: 'evt_test', checkoutId: 'chk_test', chargeId: 'ch_test',
    currency: 'NGN', amountMinor: 150005,
  });
  assert.throws(() => bachs.readPayment(...sign(event, timestamp - 400)), /signature/);
  assert.throws(() => bachs.readPayment(Buffer.concat([valid[0], Buffer.from(' ')]), valid[1], now), /signature/);
  assert.throws(() => bachs.readPayment(...sign({ ...event, organization_id: 'acct_other' })), /organization/);
  assert.equal(bachs.readPayment(...sign({ ...event, type: 'checkout.completed' })), null);
  assert.equal(bachs.readPayment(...sign({ ...event, data: { ...event.data, charge_id: null } })), null);
  const card = { ...event.data, currency: 'USD', amount: '5.65', fee_bearer: 'customer',
    processing_fee: '0.65', processing_fee_currency: 'USD' };
  assert.equal(bachs.readPayment(...sign({ ...event, data: card })).amountMinor, 500);
  assert.equal(bachs.readPayment(...sign({ ...event, data: { ...card, fee_bearer: 'merchant' } })).amountMinor, 565);
  const paidByCard = { ...card, payment_method_details: { type: 'card', card: { fingerprint: 'test/instrument==' } } };
  assert.equal(bachs.readPayment(...sign({ ...event, data: paidByCard })).payer, 'card:test/instrument==');
  const paidByBank = { ...event.data, payment_method_details: { type: 'bank_transfer', bank_transfer: {
    sender_bank_code: '999', sender_account_number: '0000000001',
  } } };
  assert.equal(bachs.readPayment(...sign({ ...event, data: paidByBank })).payer, 'bank:999:0000000001');
  assert.equal(bachs.readPayment(...sign({ ...event, type: 'refund.succeeded' })).reversal, true);
  assert.equal(bachs.readPayment(...sign({ ...event, type: 'dispute.created', data: { charge_id: 'ch_test', inquiry: true } })), null);
  assert.throws(() => bachs.readPayment(...sign({ ...event, data: { ...card, processing_fee_currency: 'NGN' } })), /processing fee/);
  assert.throws(() => bachs.readPayment(...sign({ ...event, data: { ...card, processing_fee: '5.65' } })), /processing fee/);
});
