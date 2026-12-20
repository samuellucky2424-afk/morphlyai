export const topUpCreditStops = [500, 2500, 10000, 50000, 250000];
export const topUpExample = { currency: 'NGN', minorPerCredit: 1400 };

export function parseTopUpAmount(value) {
  const amount = typeof value === 'string' ? value.trim() : '';
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(amount)) return null;
  const [whole, fraction = ''] = amount.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function quoteTopUp(policy, amountMinor) {
  if (!policy || !Number.isSafeInteger(policy.minorPerCredit) || policy.minorPerCredit <= 0 ||
      !Number.isSafeInteger(amountMinor)) return null;
  const credits = amountMinor / policy.minorPerCredit;
  if (!Number.isSafeInteger(credits) || credits < topUpCreditStops[0] || credits > topUpCreditStops.at(-1)) return null;
  return { amountMinor, currency: policy.currency, credits };
}
