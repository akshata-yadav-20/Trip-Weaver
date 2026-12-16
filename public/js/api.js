export class ApiError extends Error {
  constructor(message, status, code = 'REQUEST_FAILED', fields = undefined, requestId = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.requestId = requestId;
  }
}

export async function apiFetch(path, options = {}) {
  const { method = 'GET', body, headers = {}, ...rest } = options;
  const finalHeaders = new Headers({ Accept: 'application/json', ...headers });
  let finalBody = body;

  if (
    body !== undefined &&
    body !== null &&
    typeof body !== 'string' &&
    !(body instanceof FormData) &&
    !(body instanceof Blob)
  ) {
    finalHeaders.set('Content-Type', 'application/json');
    finalBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      ...rest,
      headers: finalHeaders,
      body: finalBody
    });
  } catch {
    throw new ApiError(
      'Could not reach the server. Check your connection and try again.',
      0,
      'NETWORK_ERROR'
    );
  }

  if (response.status === 204 || response.status === 304) return null;

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const text = await response.text().catch(() => '');
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      if (response.ok) {
        throw new ApiError(
          'The server sent an unreadable response. Please try again.',
          response.status,
          'INVALID_RESPONSE'
        );
      }
    }
  } else {
    const text = await response.text().catch(() => '');
    payload = text ? { error: { message: text } } : null;
  }

  if (!response.ok) {
    const error = payload?.error;
    throw new ApiError(
      error?.message || `Request failed with status ${response.status}.`,
      response.status,
      error?.code || 'REQUEST_FAILED',
      error?.fields,
      error?.requestId
    );
  }

  return payload;
}

let cachedUserPromise = null;

export async function getCurrentUser({ force = false } = {}) {
  if (force) cachedUserPromise = null;
  if (!cachedUserPromise) {
    cachedUserPromise = apiFetch('/api/auth/me')
      .then((payload) => payload?.user || null)
      .catch((error) => {
        if (error.status === 401) return null;
        cachedUserPromise = null;
        throw error;
      });
  }
  return cachedUserPromise;
}

export function clearSessionCache() {
  cachedUserPromise = null;
}

export function safeNextPath(value, fallback = '/generator') {
  if (!value || typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export function nextFromLocation(fallback = '/generator') {
  return safeNextPath(new URLSearchParams(window.location.search).get('next'), fallback);
}

export async function requireSession(fallbackNext = '/generator') {
  const user = await getCurrentUser();
  if (!user) {
    const next = `${window.location.pathname}${window.location.search}` || fallbackNext;
    window.location.replace(`/login?next=${encodeURIComponent(next)}`);
    return null;
  }
  return user;
}
