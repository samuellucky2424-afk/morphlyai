const el = id => document.getElementById(id);
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 });
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dayLabel = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const money = (value, currency, digits = 2) => new Intl.NumberFormat(undefined, {
  style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: digits,
}).format(value);
const paths = {
  overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  topups: '<path d="M3 7h18v13H3zM3 11h18m-14 4h3M5 7V4h14v3"/>',
  credits: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 4 16 4 16 0V6M4 12v6c0 4 16 4 16 0v-6"/>',
  users: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m2-16a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5v2"/>',
  runpod: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3m-13-6h6v6H9z"/>',
  referrals: '<path d="m8 16-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m0 12a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-1 1m-7 7 6-6"/>',
  feedback: '<path d="M21 5H3v12h5l4 4v-4h9zM7 9h10M7 13h7"/>',
  back: '<path d="M3 12h17M10 5l-7 7 7 7"/>',
  refresh: '<path d="M20 8a8 8 0 1 0 0 8m0-13v5h-5"/>',
};
const sections = {
  overview: ['Overview', 'Track revenue, credit activity, and growth across Morphly.'],
  topups: ['Purchases', 'See who topped up and which Bachs checkouts cleared.'],
  credits: ['Credit ledger', 'Review live credits purchased, used, returned, or granted.'],
  users: ['Users', 'Review sign-ups, verification, and credit activity by user.'],
  runpod: ['RunPod costs', 'Review reported charges for the connected serverless endpoint.'],
  referrals: ['Referrals', 'See who invited each new user and whether that user purchased credits.'],
  feedback: ['Feedback', 'Read messages submitted from the workspace.'],
};
const kinds = { charge: 'Spent', release: 'Returned', purchase: 'Purchased', grant: 'Granted', admin_grant: 'Admin grant',
  referral_reward: 'Referral reward', referral_reversal: 'Referral reversal' };
const modes = { chat: 'Chat', reason: 'Deep Reasoning', build: 'Build', code: 'Code', research: 'Web Research', image: 'Saved image run' };
const categories = { bug: 'Bug report', idea: 'Feature idea', billing: 'Billing', other: 'Other' };
const trendLabels = { USD: 'Revenue (USD)', NGN: 'Revenue (NGN)', signups: 'New sign-ups', charge: 'Credits used', release: 'Credits returned' };
const runpodNotes = {
  loading: 'Loading RunPod billing…',
  ready: 'Billed charges for the configured endpoint in USD. RunPod may post usage with a delay.',
  permission: 'The current RunPod key cannot read billing. Connect a read-only billing key to display charges.',
  unconfigured: 'Connect a RunPod billing key and endpoint to display charges.',
  unavailable: 'RunPod billing is temporarily unavailable. Refresh to try again.',
};

let section = 'overview';
let page = 1;
let report = null;
let billing = { state: 'loading' };
let dataRequest;
let viewRequest;
let grant;
let savingGrant = false;

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function icon(name) {
  const element = node('i');
  element.dataset.icon = name;
  paintIcon(element);
  return element;
}

function paintIcon(element) {
  element.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + paths[element.dataset.icon] + '</svg>';
}

async function request(route, params, signal) {
  const query = new URLSearchParams({ days: el('period').value, ...params });
  const response = await fetch('/api/admin/' + route + '?' + query, { signal, cache: 'no-store' });
  if (!response.ok) throw Object.assign(new Error('Report unavailable'), { status: response.status });
  return response.json();
}

function renderGpuBudget(budget) {
  const unlimited = budget.limitCents === null;
  const toggle = el('gpu-budget-unlimited');
  toggle.checked = unlimited;
  toggle.disabled = false;
  const field = el('gpu-budget-limit');
  field.value = unlimited ? '' : (budget.limitCents / 100).toFixed(2);
  field.disabled = unlimited;
  el('gpu-budget-save').disabled = false;
  const reserved = money(budget.reservedMicros / 1e6, 'USD') + ' reserved in the rolling daily window.';
  el('gpu-budget-usage').textContent = unlimited
    ? 'No daily limit. ' + reserved
    : reserved + ' Each job reserves up to ' + money(budget.perJobMicros / 1e6, 'USD', 3) +
      '. Set $0 to pause new jobs.';
}

async function loadGpuBudget(signal) {
  try {
    const budget = await request('gpu-budget', {}, signal);
    if (!signal.aborted) renderGpuBudget(budget);
  } catch {
    if (!signal.aborted) el('gpu-budget-usage').textContent = 'Could not load the spending limit. Refresh to try again.';
  }
}

async function saveGpuBudget(event) {
  event.preventDefault();
  const field = el('gpu-budget-limit');
  const save = el('gpu-budget-save');
  const status = el('gpu-budget-status');
  const toggle = el('gpu-budget-unlimited');
  const limitCents = toggle.checked ? null : Math.round(field.valueAsNumber * 100);
  if (limitCents !== null && (!Number.isSafeInteger(limitCents) || !field.reportValidity())) return;
  toggle.disabled = true;
  field.disabled = true;
  save.disabled = true;
  status.textContent = 'Saving…';
  try {
    const response = await fetch('/api/admin/gpu-budget', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ limitCents }),
    });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
    renderGpuBudget(result);
    status.textContent = result.limitCents === null ? 'Daily GPU cap disabled.' : 'Daily GPU limit saved.';
  } catch (error) {
    if (!accessError(error)) status.textContent = error.status ? error.message : 'Could not save the spending limit.';
  } finally {
    toggle.disabled = false;
    field.disabled = toggle.checked;
    save.disabled = false;
  }
}

function gate(title, detail, status) {
  el('dashboard').hidden = true;
  el('live-status').hidden = true;
  el('gate').hidden = false;
  el('gate-title').textContent = title;
  el('gate-detail').textContent = detail;
  el('gate-detail').hidden = !detail;
  el('gate-signin').hidden = status !== 401;
  el('gate-retry').hidden = status === 401 || status === 403 || !detail;
}

function metric(label, value, detail, href, symbol, featured = false) {
  const card = node('article', undefined, featured ? 'metric featured' : 'metric');
  const link = node('a');
  link.href = '#' + href;
  link.append(node('span', label, 'metric-label'), icon(symbol));
  const amount = node('div', undefined, 'metric-value');
  for (const item of Array.isArray(value) ? value : [value]) amount.append(node('span', item));
  card.append(link, amount, node('p', detail));
  return card;
}

function renderOverview() {
  if (!report) return;
  const { totals, revenue } = report;
  const purchases = revenue.reduce((sum, row) => sum + row.purchases, 0);
  const balances = [
    ['Available across wallets', totals.available], ['Reserved for active runs', totals.reserved],
    ['Credits purchased in period', totals.purchased], ['Feedback received in period', totals.feedback],
  ];
  el('metrics').replaceChildren(
    metric('Gross revenue', revenue.length ? revenue.map(row => money(Number(row.amountMinor) / 100, row.currency)) : money(0, 'USD'),
      'Confirmed Bachs payments', 'topups', 'topups', true),
    metric('Purchases', number.format(purchases), 'Paid top-ups in this period', 'topups', 'topups'),
    metric('New sign-ups', number.format(totals.signups), number.format(totals.users) + ' total accounts', 'users', 'users'),
    metric('RunPod billed', billing.state === 'ready' ? money(billing.total, 'USD', 4) : '—',
      billing.state === 'ready' ? 'Serverless endpoint charges' : billing.state === 'loading' ? 'Fetching billed charges' : 'Billing data unavailable',
      'runpod', 'runpod'),
    metric('Total wallet credits', number.format(Number(totals.available) + Number(totals.reserved)),
      'Available plus reserved now', 'credits', 'credits'),
    metric('Credits used', number.format(totals.spent), 'Settled charges in this period', 'credits', 'credits'),
    metric('Credits returned', number.format(totals.returned), 'Released credits in this period', 'credits', 'credits'),
    metric('Referred sign-ups', number.format(totals.referrals), 'New accounts with an invite', 'referrals', 'referrals'),
  );
  el('wallet-breakdown').replaceChildren(...balances.map(([label, value]) => {
    const row = node('div');
    row.append(node('dt', label), node('dd', number.format(value)));
    return row;
  }));
}

function renderSelection() {
  const [title, description] = sections[section];
  el('breadcrumb').textContent = el('report-title').textContent = title;
  el('report-description').textContent = description;
  for (const link of el('sections').querySelectorAll('a')) {
    if (link.dataset.section === section) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  el('overview').hidden = section !== 'overview';
  el('runpod-panel').hidden = section !== 'runpod';
  el('records').hidden = section === 'runpod';
  el('all-purchases').hidden = section !== 'overview';
  el('users-filter').hidden = section !== 'users';
  if (section === 'overview') renderTrend();
  if (section === 'runpod') renderRunpod();
}

function table(container, headings, rows, empty) {
  if (!rows.length) {
    container.replaceChildren(node('p', empty, 'empty'));
    return;
  }
  const element = node('table');
  const header = element.createTHead().insertRow();
  for (const title of headings) {
    const th = node('th', title);
    th.scope = 'col';
    header.append(th);
  }
  const body = element.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) {
      const cell = row.insertCell();
      if (value instanceof Node) cell.append(value);
      else if (value && typeof value === 'object') {
        cell.className = value.className;
        cell.textContent = value.text;
      } else cell.textContent = value ?? '—';
    }
  }
  container.replaceChildren(element);
}

function renderRunpod() {
  el('runpod-note').textContent = runpodNotes[billing.state] ?? runpodNotes.unavailable;
  const target = el('runpod-body');
  if (billing.state !== 'ready') {
    target.replaceChildren();
    return;
  }
  const cost = amount => Number.isFinite(amount) ? money(amount, 'USD', 4) : '—';
  const rows = [...billing.buckets].sort((a, b) => b.day.localeCompare(a.day)).map(row => [
    row.day, cost(row.amount), cost(row.gpu), cost(row.disk), row.hours === null ? '—' : number.format(row.hours),
  ]);
  if (rows.length) rows.unshift(['Period total', cost(billing.total), '—', '—', '—']);
  table(target, ['Date (UTC)', 'Billed total', 'GPU', 'Disk', 'Billed hours'], rows, 'RunPod has posted no charges for this period.');
}

function badge(text, style = '') {
  return node('span', text, 'status ' + style);
}

const recordViews = {
  topups: {
    title: 'Purchases', detail: 'Paid and open live credit orders', columns: ['User', 'Amount', 'Credits', 'Status', 'Date'],
    row: r => [r.email || r.userId, money(Number(r.amountMinor) / 100, r.currency), number.format(r.credits),
      r.paidAt ? badge('Paid', 'good') : badge(r.hasCheckout ? 'Awaiting payment' : 'Requested'),
      date.format(new Date(r.paidAt || r.createdAt))],
  },
  credits: {
    title: 'Wallet activity', detail: 'Returned credits include unused reservations and failed runs',
    columns: ['User', 'Activity', 'Credits', 'Source', 'Date'],
    row: r => [r.email || r.userId, badge(kinds[r.kind], r.kind === 'release' ? 'release' : ''),
      number.format(r.credits), r.kind === 'admin_grant'
        ? [r.grantedBy, r.grantReason].filter(Boolean).join(' · ')
        : r.purpose === 'activation' ? 'Model start' : modes[r.mode] || '—', date.format(new Date(r.createdAt))],
  },
  users: {
    title: 'User activity', detail: 'Purchased, used, returned, and granted credits reflect the selected period.',
    columns: ['Email', 'Verification', 'Available', 'Purchased', 'Used', 'Returned', 'Granted', 'Signed up', 'Action'],
    row: r => [r.email || r.id, badge(r.confirmed ? 'Verified' : 'Pending', r.confirmed ? 'good' : ''),
      number.format(r.available), number.format(r.purchased), number.format(r.spent), number.format(r.returned),
      number.format(r.granted), date.format(new Date(r.createdAt)), creditGrantButton(r)],
  },
  referrals: {
    title: 'Attributed sign-ups', detail: 'Recorded when a new user signs up through an invite link',
    columns: ['Invited by', 'New user', 'Email', 'Top-up', 'Reward', 'Signed up'],
    row: r => [r.inviter, r.invited, badge(r.confirmed ? 'Verified' : 'Pending', r.confirmed ? 'good' : ''),
      badge(r.purchased ? 'Purchased' : 'None', r.purchased ? 'good' : ''),
      badge(r.reversedAt ? 'Reversed' : r.rewardedAt ? '300 credits' : r.purchased ? 'Ineligible' : 'Pending',
        r.rewardedAt && !r.reversedAt ? 'good' : ''), date.format(new Date(r.createdAt))],
  },
  feedback: {
    title: 'Feedback inbox', detail: 'Messages sent directly from Morphly', columns: ['User', 'Category', 'Message', 'Received'],
    row: r => [r.email, badge(categories[r.category]), { text: r.message, className: 'message' }, date.format(new Date(r.createdAt))],
  },
};

function creditGrantButton(user) {
  const button = node('button', 'Grant credits', 'button grant-button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Grant credits to ' + (user.email || user.id));
  button.addEventListener('click', () => {
    grant = { userId: user.id, requestId: crypto.randomUUID() };
    el('grant-result').hidden = true;
    el('credit-grant-form').reset();
    el('credit-grant-owner').textContent = 'Add to the live wallet for ' + (user.email || user.id) + '.';
    el('credit-grant-status').textContent = '';
    el('credit-grant').showModal();
    el('credit-grant-amount').focus();
  });
  return button;
}

async function submitCreditGrant(event) {
  event.preventDefault();
  if (!grant || savingGrant) return;
  const submit = el('credit-grant-submit');
  const cancel = el('credit-grant-cancel');
  const status = el('credit-grant-status');
  const amount = el('credit-grant-amount');
  const reason = el('credit-grant-reason');
  const values = { ...grant, credits: amount.valueAsNumber, reason: reason.value.trim() };
  savingGrant = submit.disabled = cancel.disabled = amount.disabled = reason.disabled = true;
  status.textContent = '';
  try {
    const response = await fetch('/api/admin/grant', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values), signal: AbortSignal.timeout(12000),
    });
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
    grant = null;
    el('credit-grant').close();
    void refresh(true);
    const message = el('grant-result');
    message.textContent = number.format(result.credits) + ' credits granted.';
    message.hidden = false;
  } catch (error) {
    if ([401, 403].includes(error.status)) {
      el('credit-grant').close();
      accessError(error);
    } else {
      status.textContent = error.status ? error.message : 'Could not confirm the grant. Retry with the same details.';
    }
  } finally {
    savingGrant = submit.disabled = cancel.disabled = amount.disabled = reason.disabled = false;
  }
}

async function fetchRecords() {
  viewRequest?.abort();
  if (!report || section === 'runpod') return;
  const controller = new AbortController();
  viewRequest = controller;
  const current = section;
  const tab = current === 'overview' ? 'topups' : current;
  const view = recordViews[tab];
  el('records-heading').textContent = current === 'overview' ? 'Recent purchases' : view.title;
  el('records-detail').textContent = view.detail;
  el('records-body').replaceChildren(node('p', 'Loading records…', 'empty'));
  el('pagination').hidden = true;
  try {
    const result = await request('records', { tab, page, ...(tab === 'users' ? { users: el('users-filter').value } : {}) }, controller.signal);
    if (controller.signal.aborted) return;
    const rows = current === 'overview' ? result.rows.slice(0, 6) : result.rows;
    table(el('records-body'), view.columns, rows.map(view.row), 'No records in this period.');
    el('pagination').hidden = current === 'overview' || (!result.more && result.page === 1);
    el('prev-page').disabled = result.page === 1;
    el('next-page').disabled = !result.more;
    el('page-label').textContent = 'Page ' + result.page;
  } catch (error) {
    if (controller.signal.aborted || accessError(error)) return;
    el('records-body').replaceChildren(node('p', 'Could not load records. Refresh to try again.', 'empty'));
  }
}

function renderTrend() {
  if (!report || section !== 'overview') return;
  const select = el('trend-metric');
  const before = select.value;
  const keys = [...new Set(['USD', ...report.revenue.map(row => row.currency), 'signups', 'charge', 'release'])];
  select.replaceChildren(...keys.map(key => {
    const option = node('option', trendLabels[key]);
    option.value = key;
    return option;
  }));
  select.value = keys.includes(before) ? before : keys[0];
  const { start, end } = report.period;
  el('trend-period').textContent = dayLabel.format(new Date(start)) + ' – ' + dayLabel.format(new Date(end)) + ' · UTC';
  updateChart();
}

function updateChart() {
  if (!report || section !== 'overview') return;
  const { start, days } = report.period;
  const metric = el('trend-metric').value;
  const isMoney = ['USD', 'NGN'].includes(metric);
  const format = value => isMoney ? money(value, metric) : number.format(value);
  const totals = new Map(report.trends.filter(row => row.metric === metric).map(row => [row.day, Number(row.total)]));
  const series = Array.from({ length: days }, (_, i) => {
    const time = new Date(Date.parse(start) + i * 86_400_000);
    const total = totals.get(time.toISOString().slice(0, 10)) || 0;
    return [time, isMoney ? total / 100 : total];
  });
  const hasActivity = series.some(entry => entry[1] !== 0);
  el('chart-empty').hidden = hasActivity;
  table(el('trend-table'), ['Date (UTC)', trendLabels[metric]], series.map(([time, value]) => [dayLabel.format(time), format(value)]), '');
  const canvas = el('chart');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * density;
  canvas.height = height * density;
  canvas.setAttribute('aria-label', trendLabels[metric] + (hasActivity ? '. Daily values are in the chart data table.' : '. No activity.'));
  const ctx = canvas.getContext('2d');
  ctx.scale(density, density);
  ctx.font = '11px "Segoe UI", sans-serif';
  const max = Math.max(...series.map(entry => entry[1]), isMoney ? 1 : 3);
  const top = 16, bottom = height - 26;
  const left = Math.min(95, ctx.measureText(format(max)).width + 10), right = width - 12;
  for (let step = 0; step <= 3; step++) {
    const y = bottom - step * (bottom - top) / 3;
    ctx.strokeStyle = '#e5e7dc';
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.fillStyle = '#686c5e';
    ctx.textAlign = 'right';
    if (hasActivity) ctx.fillText(format(isMoney ? max * step / 3 : Math.round(max * step / 3)), left - 7, y + 3);
  }
  const x = index => left + index * (right - left) / (days - 1);
  const labelIndices = [0, Math.floor((days - 1) / 2), days - 1];
  for (const index of labelIndices) {
    ctx.textAlign = index === 0 ? 'left' : index === days - 1 ? 'right' : 'center';
    ctx.fillText(dayLabel.format(series[index][0]), x(index), height - 7);
  }
  if (!hasActivity) return;
  const y = value => bottom - (bottom - top) * value / max;
  ctx.beginPath();
  ctx.moveTo(left, y(series[0][1]));
  series.forEach((entry, index) => ctx.lineTo(x(index), y(entry[1])));
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#567559';
  ctx.stroke();
  ctx.lineTo(right, bottom);
  ctx.lineTo(left, bottom);
  ctx.closePath();
  const fill = ctx.createLinearGradient(0, top, 0, bottom);
  fill.addColorStop(0, '#87a37955');
  fill.addColorStop(1, '#aabf9a10');
  ctx.fillStyle = fill;
  ctx.fill();
}

function accessError(error) {
  if (![401, 403].includes(error.status)) return false;
  viewRequest?.abort();
  dataRequest?.abort();
  report = null;
  billing = { state: 'loading' };
  el('metrics').replaceChildren();
  el('records-body').replaceChildren();
  el('runpod-body').replaceChildren();
  if (error.status === 401) gate('Sign in to view admin reports', 'Use your Morphly administrator account.', 401);
  else gate('Admin access required', 'This workspace account does not have access to these reports.', 403);
  return true;
}

async function refresh(preservePage) {
  dataRequest?.abort();
  viewRequest?.abort();
  const controller = new AbortController();
  dataRequest = controller;
  if (preservePage !== true) page = 1;
  billing = { state: 'loading' };
  const status = el('report-status');
  status.hidden = !report;
  status.textContent = 'Refreshing reports…';
  el('refresh').disabled = true;
  try {
    const next = await request('overview', {}, controller.signal);
    if (controller.signal.aborted) return;
    report = next;
    status.hidden = true;
    el('gate').hidden = true;
    el('dashboard').hidden = false;
    el('live-status').hidden = false;
    renderOverview();
    renderSelection();
    void fetchRecords();
    void loadGpuBudget(controller.signal);
    billing = await request('billing', {}, controller.signal);
    if (controller.signal.aborted) return;
  } catch (error) {
    if (controller.signal.aborted || accessError(error)) return;
    if (!report) gate('Could not open the dashboard', 'Check your connection and try again.', error.status);
    else {
      status.hidden = false;
      status.textContent = 'Some report data could not refresh.';
      billing = { state: 'unavailable' };
    }
  } finally {
    if (!controller.signal.aborted) {
      el('refresh').disabled = false;
      renderOverview();
      renderRunpod();
    }
  }
}

function openSection() {
  const hash = location.hash.slice(1);
  section = Object.hasOwn(sections, hash) ? hash : 'overview';
  page = 1;
  renderSelection();
  void fetchRecords();
}

document.querySelectorAll('[data-icon]').forEach(paintIcon);
document.addEventListener('click', event => {
  const href = event.target.closest('a[href^="#"]')?.getAttribute('href');
  if (!href || !Object.hasOwn(sections, href.slice(1))) return;
  event.preventDefault();
  if (location.hash !== href) history.pushState(null, '', href);
  openSection();
  window.scrollTo(0, 0);
});
window.addEventListener('hashchange', openSection);
window.addEventListener('pageshow', event => { if (event.persisted) void refresh(); });
el('period').addEventListener('change', refresh);
el('refresh').addEventListener('click', refresh);
el('gate-retry').addEventListener('click', refresh);
el('trend-metric').addEventListener('change', updateChart);
el('users-filter').addEventListener('change', () => { page = 1; void fetchRecords(); });
el('credit-grant-form').addEventListener('submit', submitCreditGrant);
el('gpu-budget-form').addEventListener('submit', saveGpuBudget);
el('gpu-budget-unlimited').addEventListener('change', event => {
  el('gpu-budget-limit').disabled = event.currentTarget.checked;
});
el('credit-grant-cancel').addEventListener('click', () => el('credit-grant').close());
el('credit-grant').addEventListener('cancel', event => { if (savingGrant) event.preventDefault(); });
el('prev-page').addEventListener('click', () => { page--; void fetchRecords(); });
el('next-page').addEventListener('click', () => { page++; void fetchRecords(); });
new ResizeObserver(updateChart).observe(el('chart-wrap'));
openSection();
void refresh();
