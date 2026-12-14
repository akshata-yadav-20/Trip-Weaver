/* TripWeaver India — API client
 * Set window.TRIPWEAVER_API_BASE in assets/js/config.js when the API is hosted
 * on a different origin. Defaults to the relative /api path.
 */

export const API_BASE = (window.TRIPWEAVER_API_BASE || '/api').replace(/\/+$/, '');

const TOKEN_KEY = 'tw.accessToken';
const REFRESH_KEY = 'tw.refreshToken';

export class ApiError extends Error {
  constructor(message, { code = 'REQUEST_FAILED', status = 0, details = null, requestId = null, retryAfter = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.requestId = requestId;
    this.retryAfter = retryAfter;
  }
}

export const tokens = {
  get access() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  },
  get refresh() {
    try { return localStorage.getItem(REFRESH_KEY) || ''; } catch { return ''; }
  },
  set({ token, refreshToken }) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
    } catch { /* storage can be disabled */ }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_KEY);
    } catch { /* ignore */ }
  }
};

let refreshPromise = null;

async function refreshSession() {
  if (!tokens.refresh) return false;
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: tokens.refresh })
        });
        if (!response.ok) return false;
        const payload = await response.json();
        if (!payload?.data?.token) return false;
        tokens.set(payload.data);
        window.dispatchEvent(new CustomEvent('tw:token-refreshed', { detail: payload.data }));
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

const STATIC_CACHE_PATHS = new Set([
  '/meta', '/states', '/categories', '/cities', '/attribution',
  '/routes/cities', '/routes/priorities', '/booking/partners',
  '/packing/templates', '/safety/emergency'
]);
const STATIC_CACHE_TTL_MS = 5 * 60_000;
const staticCache = new Map();
const staticInflight = new Map();

function getStatic(path, options) {
  const cached = staticCache.get(path);
  if (cached && cached.expires > Date.now()) return Promise.resolve(cached.data);
  const pending = staticInflight.get(path);
  if (pending) return pending;
  const promise = request(path, options)
    .then((data) => {
      staticCache.set(path, { data, expires: Date.now() + STATIC_CACHE_TTL_MS });
      return data;
    })
    .finally(() => staticInflight.delete(path));
  staticInflight.set(path, promise);
  return promise;
}

async function request(path, { method = 'GET', body, headers = {}, auth = true, retry = true, timeout = 12000, raw = false, rateRetries = 1 } = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const finalHeaders = { Accept: 'application/json', ...headers };
  if (body !== undefined && !(body instanceof FormData)) finalHeaders['Content-Type'] = 'application/json';
  if (auth && tokens.access) finalHeaders.Authorization = `Bearer ${tokens.access}`;

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: finalHeaders,
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });
  } catch (error) {
    clearTimeout(timer);
    if (error?.name === 'AbortError') {
      throw new ApiError('The request took too long. Check your connection and try again.', { code: 'TIMEOUT' });
    }
    throw new ApiError('Could not reach the TripWeaver API. Check your connection, then try again.', { code: 'NETWORK_ERROR' });
  } finally {
    clearTimeout(timer);
  }

  if (raw) {
    if (!response.ok) {
      let payload = null;
      try { payload = await response.json(); } catch { payload = null; }
      throw new ApiError(payload?.error?.message || 'The request failed.', {
        code: payload?.error?.code || 'REQUEST_FAILED',
        status: response.status,
        details: payload?.error?.details || null,
        requestId: payload?.meta?.requestId || response.headers.get('x-request-id'),
        retryAfter: Number(response.headers.get('retry-after')) || null
      });
    }
    return response;
  }

  let payload = null;
  const text = await response.text();
  try { payload = text ? JSON.parse(text) : null; } catch { payload = null; }

  const retryAfter = Number(response.headers.get('retry-after')) || null;

  /* A token-bucket 429 usually clears within a second or two. Retry one GET
   * automatically instead of throwing the user back to an error card. Do not
   * auto-retry writes, and never wait for a long window. */
  if (response.status === 429 && method === 'GET' && rateRetries > 0 && retryAfter !== null && retryAfter <= 2) {
    await new Promise((resolve) => setTimeout(resolve, Math.max(250, retryAfter * 1000)));
    return request(path, { method, body, headers, auth, retry, timeout, raw, rateRetries: rateRetries - 1 });
  }

  if (response.status === 401 && retry && auth && tokens.refresh && payload?.error?.code !== 'INVALID_CREDENTIALS') {
    const refreshed = await refreshSession();
    if (refreshed) return request(path, { method, body, headers, auth, retry: false, timeout, rateRetries });
    tokens.clear();
    window.dispatchEvent(new CustomEvent('tw:session-expired'));
  }

  if (!response.ok) {
    throw new ApiError(payload?.error?.message || `Request failed with status ${response.status}.`, {
      code: payload?.error?.code || 'REQUEST_FAILED',
      status: response.status,
      details: payload?.error?.details || null,
      requestId: payload?.meta?.requestId || response.headers.get('x-request-id'),
      retryAfter
    });
  }

  return payload?.data ?? null;
}

export const api = {
  get: (path, options = {}) => {
    if (options.auth === false && options.cache !== false && STATIC_CACHE_PATHS.has(path)) {
      return getStatic(path, options);
    }
    return request(path, options);
  },
  post: (path, body, options = {}) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options = {}) => request(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options = {}) => request(path, { ...options, method: 'PUT', body }),
  delete: (path, options = {}) => request(path, { ...options, method: 'DELETE' }),
  raw: (path, options = {}) => request(path, { ...options, raw: true }),
  request
};

export function queryString(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) value.forEach((item) => search.append(key, item));
    else search.set(key, value);
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export async function downloadFile(path, filename) {
  const response = await api.raw(path);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
