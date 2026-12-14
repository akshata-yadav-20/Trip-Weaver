import { ApiError } from '../utils/http.js';

/**
 * Minimal Supabase REST/Auth client. No SDK dependency, so it runs unchanged on
 * Cloudflare Workers. The service-role key is only ever used server-side.
 */
export class SupabaseIntegration {
  constructor({ url, anonKey, serviceKey }) {
    this.url = String(url || '').replace(/\/$/, '');
    this.anonKey = anonKey;
    this.serviceKey = serviceKey;
  }

  get configured() {
    return Boolean(this.url && this.anonKey);
  }

  async request(path, { method = 'GET', query, body, token, service = false, headers = {}, timeoutMs = 12_000 } = {}) {
    if (!this.configured) throw new ApiError(503, 'SUPABASE_NOT_CONFIGURED', 'Supabase is not configured.');
    const url = new URL(`${this.url}${path}`);
    if (query) {
      const params = query instanceof URLSearchParams ? query : new URLSearchParams(query);
      params.forEach((value, key) => url.searchParams.set(key, value));
    }
    const key = service ? this.serviceKey : this.anonKey;
    if (!key) throw new ApiError(503, 'SUPABASE_SERVICE_KEY_MISSING', 'This operation requires a Supabase service-role key.');
    const authToken = token || (service ? key : this.anonKey);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetch(url.toString(), {
        method,
        headers: {
          apikey: key,
          Authorization: `Bearer ${authToken}`,
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...headers
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
    } catch (error) {
      throw new ApiError(502, 'UPSTREAM_UNAVAILABLE', 'The data provider is unavailable right now. Please retry.', { cause: String(error?.name || error) });
    } finally {
      clearTimeout(timer);
    }
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      const message = data?.msg || data?.message || data?.error_description || data?.hint || `Upstream returned HTTP ${response.status}`;
      const status = response.status === 401 ? 401 : response.status === 403 ? 403 : response.status === 404 ? 404 : response.status === 409 ? 409 : 502;
      throw new ApiError(status, 'UPSTREAM_ERROR', String(message).slice(0, 240));
    }
    return data;
  }

  rest(table, options = {}) {
    return this.request(`/rest/v1/${table}`, options);
  }

  rpc(name, args = {}, options = {}) {
    return this.request(`/rest/v1/rpc/${name}`, { ...options, method: 'POST', body: args });
  }

  async signUp({ email, password, fullName }) {
    return this.request('/auth/v1/signup', {
      method: 'POST',
      body: { email, password, data: { full_name: fullName } }
    });
  }

  async signIn({ email, password }) {
    return this.request('/auth/v1/token', {
      method: 'POST',
      query: { grant_type: 'password' },
      body: { email, password }
    });
  }

  async refresh(refreshToken) {
    return this.request('/auth/v1/token', {
      method: 'POST',
      query: { grant_type: 'refresh_token' },
      body: { refresh_token: refreshToken }
    });
  }

  async authUser(token) {
    return this.request('/auth/v1/user', { token });
  }

  async signOut(token) {
    return this.request('/auth/v1/logout', { method: 'POST', token });
  }

  async updateUser(token, patch) {
    return this.request('/auth/v1/user', { method: 'PUT', token, body: patch });
  }

  async deleteAuthUser(userId) {
    return this.request(`/auth/v1/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE', service: true });
  }
}
