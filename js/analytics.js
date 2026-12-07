// Google Analytics 4, page views only. Loaded solely on the live host so local and preview builds send nothing.
// What it does: counts visits, which in-app page was opened, country and device. Google Signals and ad
// personalisation are off, so nothing is used for advertising. Honours the browser's "Do Not Track" setting.
// If you change what this collects, change js/views/privacy.js in the same commit.
export const GA_ID = 'G-6FP6WF0FJ2';            // GA4 measurement id, e.g. 'G-XXXXXXXXXX'. Empty = analytics off.
const LIVE_HOST = 'pu.sirigannada.in';

let enabled = false;

export function initAnalytics() {
  if (!GA_ID || location.hostname !== LIVE_HOST) return false;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
  enabled = true;
  return true;
}

// One page view per in-app route. Only the route name is sent (e.g. /chapter, /tests), not chapter slugs,
// question numbers or search text, so the report says which features are used without recording what was studied.
export function trackPage(name) {
  if (!enabled) return;
  window.gtag('event', 'page_view', { page_title: name, page_location: `https://${LIVE_HOST}/${name}`, page_path: `/${name}` });
}

// Two milestones, so we can tell whether new students actually get to practise: 'first_answer' (once per phone)
// and 'set_complete' with kind = daily | chapter | test. No score, no chapter, no question is sent.
const EVENTS = { first_answer: [], set_complete: ['kind'] };
export function trackEvent(name, params = {}) {
  if (!enabled || !EVENTS[name]) return;
  const clean = {}; for (const k of EVENTS[name]) if (params[k] != null) clean[k] = String(params[k]).slice(0, 20);
  window.gtag('event', name, clean);
}
