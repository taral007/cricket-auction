import { SERVER_URL } from './socket.js';

export const API_BASE = SERVER_URL + '/api';

function getToken() {
  return localStorage.getItem('cricketAuctionToken') || '';
}

// Thin fetch wrapper: attaches the login token, parses JSON, throws on error.
export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && getToken()) headers.Authorization = 'Bearer ' + getToken();

  const res = await fetch(API_BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'));
  return data;
}

// Multipart POST (registration form photos, admin QR upload). Attaches the
// login token when there is one; harmless for the public registration form.
export async function apiForm(path, formData) {
  const headers = {};
  if (getToken()) headers.Authorization = 'Bearer ' + getToken();
  const res = await fetch(API_BASE + path, { method: 'POST', headers, body: formData });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'));
  return data;
}

// Public (no-auth) GET.
export async function apiPublic(path) {
  const res = await fetch(API_BASE + path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'));
  return data;
}

// Public (no-auth) POST.
export async function apiPublicPost(path, body) {
  const res = await fetch(API_BASE + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'));
  return data;
}

// Authenticated file download (CSV / PDF) → triggers a browser download.
export async function apiDownload(path, filename) {
  const headers = {};
  if (getToken()) headers.Authorization = 'Bearer ' + getToken();
  const res = await fetch(API_BASE + path, { headers });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error || 'Download failed (' + res.status + ')');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
