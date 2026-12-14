import { ApiError, failure, readJsonBody, securityHeaders, success } from '../utils/http.js';
import { effectiveLimit, rateLimiter } from './rate-limit.js';

export class Router {
  constructor() {
    this.routes = [];
  }

  add(method, pattern, handler, options = {}) {
    const parts = pattern.split('/').filter(Boolean);
    this.routes.push({ method, pattern, parts, handler, options });
    return this;
  }

  get(pattern, handler, options) { return this.add('GET', pattern, handler, options); }
  post(pattern, handler, options) { return this.add('POST', pattern, handler, options); }
  patch(pattern, handler, options) { return this.add('PATCH', pattern, handler, options); }
  put(pattern, handler, options) { return this.add('PUT', pattern, handler, options); }
  delete(pattern, handler, options) { return this.add('DELETE', pattern, handler, options); }

  match(method, pathname) {
    const segments = pathname.split('/').filter(Boolean);
    for (const route of this.routes) {
      if (route.method !== method) continue;
      if (route.parts.length !== segments.length) continue;
      const params = {};
      let ok = true;
      for (let i = 0; i < route.parts.length; i += 1) {
        const part = route.parts[i];
        if (part.startsWith(':')) params[part.slice(1)] = decodeURIComponent(segments[i]);
        else if (part !== segments[i]) { ok = false; break; }
      }
      if (ok) return { route, params };
    }
    return null;
  }
}

function clientIp(request) {
  return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local';
}

function corsHeaders(origin, config) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'false';
  } else {
    headers['Access-Control-Allow-Origin'] = config.appOrigin || '*';
  }
  return headers;
}

export async function handleRequest(request, env, { router, config, services, isOriginAllowed }) {
  const url = new URL(request.url);
  const requestId = crypto.randomUUID();
  const origin = request.headers.get('origin');
  const started = Date.now();
  const extraHeaders = {
    ...securityHeaders(),
    'X-Request-Id': requestId
  };

  if (origin) {
    if (!isOriginAllowed(origin, config)) {
      return failure(new ApiError(403, 'ORIGIN_NOT_ALLOWED', 'This origin is not allowed.'), requestId, { ...extraHeaders, Vary: 'Origin' });
    }
    Object.assign(extraHeaders, corsHeaders(origin, config));
  } else {
    Object.assign(extraHeaders, corsHeaders(null, config));
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: extraHeaders });
  }

  try {
    const match = router.match(request.method, url.pathname);
    if (!match) throw new ApiError(404, 'NOT_FOUND', 'That API endpoint does not exist.');

    const options = match.route.options || {};
    const limitName = options.rateLimit || (request.method === 'GET' ? 'read' : 'write');
    const limit = effectiveLimit(limitName, config.isProduction);
    const ip = clientIp(request);
    const rate = rateLimiter.check(`${ip}:${limitName}`, limit);
    if (!rate.allowed) {
      const error = new ApiError(429, 'RATE_LIMITED', `Too many requests. Try again in ${rate.retryAfter}s.`);
      const headers = { ...extraHeaders, 'Retry-After': String(rate.retryAfter) };
      return failure(error, requestId, headers);
    }
    extraHeaders['X-RateLimit-Limit'] = String(limit.max);
    extraHeaders['X-RateLimit-Remaining'] = String(rate.remaining);

    let body = {};
    if (['POST', 'PATCH', 'PUT'].includes(request.method)) {
      const contentType = request.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        body = await readJsonBody(request, { maxBytes: 256 * 1024 });
      } else if (options.allowText) {
        body = { text: await request.text() };
      } else if (contentType) {
        throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send JSON with Content-Type: application/json.');
      }
    }

    let user = null;
    const authHeader = request.headers.get('authorization') || '';
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) user = await services.auth.resolveToken(token);
    }

    if (options.auth === true && !user) {
      throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
    }
    if (options.auth === 'admin' && user?.role !== 'admin') {
      throw new ApiError(403, 'ADMIN_ONLY', 'Administrator access is required.');
    }

    const query = Object.fromEntries(url.searchParams.entries());
    const context = {
      request,
      url,
      env,
      config,
      requestId,
      user,
      token: authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : null,
      body,
      query,
      params: match.params,
      ip,
      userAgent: request.headers.get('user-agent') || '',
      services,
      dataStore: services.baseDataStore.forUser(user),
      baseDataStore: services.baseDataStore
    };
    const result = await match.route.handler(context);
    let response;
    if (result instanceof Response) {
      response = result;
    } else if (result && typeof result === 'object' && 'body' in result && 'status' in result && !('success' in result)) {
      response = new Response(result.body, { status: result.status, headers: result.headers || {} });
    } else {
      response = success(result, { meta: { requestId, durationMs: Date.now() - started } });
    }
    for (const [key, value] of Object.entries(extraHeaders)) {
      if (!response.headers.has(key)) response.headers.set(key, value);
    }
    if (!response.headers.has('Cache-Control')) {
      response.headers.set('Cache-Control', options.cache || 'no-store');
    }
    return response;
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    if (status >= 500) {
      console.error(`[${requestId}] ${request.method} ${url.pathname} failed:`, error?.stack || error);
    }
    const headers = { ...extraHeaders };
    if (error.retryAfter) headers['Retry-After'] = String(error.retryAfter);
    return failure(error, requestId, headers);
  }
}

export { RATE_LIMITS } from './rate-limit.js';
