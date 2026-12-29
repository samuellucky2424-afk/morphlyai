// Fills the public pricing page with the current prices, which are set in the admin app.
import { topUpCreditStops } from './credits.js';
import { modes } from './modes.js';

try {
  const response = await fetch('/api/prices');
  if (response.ok) {
    const { topUp, credits, start } = await response.json();
    if (topUp) {
      const amount = document.createElement('strong');
      amount.textContent = new Intl.NumberFormat('en', { style: 'currency', currency: topUp.currency, currencyDisplay: 'narrowSymbol' })
        .format(topUp.minorPerCredit * topUpCreditStops[0] / 100);
      const price = document.getElementById('starting-price');
      price.append(amount, ' for ' + topUpCreditStops[0] + ' credits');
      price.hidden = false;
    }
    if (credits) document.getElementById('request-prices').textContent = ' ' +
      Object.entries(credits).map(([mode, most]) => modes[mode].label + ' costs up to ' + most + ' credits').join(', ') +
      ' per request. Starting the model costs ' + start + ' credits.';
  }
} catch { /* The page explains how pricing works without the numbers. */ }
