const id = document.querySelector('meta[name="morphly-clarity-project"]')?.content;
const settings = document.querySelector('#analytics-settings');
const dialog = document.querySelector('#analytics-dialog');
const storageKey = 'morphly-analytics';
let loaded = false;

function readConsent() {
  try { return localStorage.getItem(storageKey); } catch { return null; }
}

function loadAnalytics() {
  if (loaded || !/^[a-z0-9]{5,24}$/i.test(id ?? '') || navigator.globalPrivacyControl === true) return;
  loaded = true;
  window.clarity = window.clarity || function (...args) {
    (window.clarity.q ||= []).push(args);
  };
  window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.clarity.ms/tag/' + id;
  document.head.append(script);
}

function openPreferences() {
  dialog.returnValue = '';
  dialog.showModal();
}

if (settings && dialog && navigator.globalPrivacyControl !== true) {
  settings.addEventListener('click', openPreferences);
  dialog.addEventListener('close', () => {
    if (!['on', 'off'].includes(dialog.returnValue)) return;
    try { localStorage.setItem(storageKey, dialog.returnValue); } catch { /* Consent lasts for this page when storage is unavailable. */ }
    if (dialog.returnValue === 'on') loadAnalytics();
    else if (loaded) {
      window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
      location.reload();
    }
  });
  const consent = readConsent();
  if (consent === 'on') loadAnalytics();
  if (consent === null) openPreferences();
} else if (settings) {
  settings.hidden = true;
}
