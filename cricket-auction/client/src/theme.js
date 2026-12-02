// Light / dark theme, remembered per browser.
const KEY = 'cricketAuctionTheme';

export function getTheme() {
  try { return localStorage.getItem(KEY) || 'dark'; } catch { return 'dark'; }
}
export function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
}
export function setTheme(t) {
  try { localStorage.setItem(KEY, t); } catch { /* ignore */ }
  applyTheme(t);
}
export function initTheme() {
  applyTheme(getTheme());
}
