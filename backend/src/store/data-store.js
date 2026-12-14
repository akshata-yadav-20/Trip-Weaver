import { ApiError } from '../utils/http.js';

const toSnake = (value) => String(value).replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
const toCamel = (value) => String(value).replace(/_([a-z0-9])/g, (_, char) => char.toUpperCase());

function rowToCamel(row) {
  if (!row || typeof row !== 'object') return row;
  if (Array.isArray(row)) return row.map(rowToCamel);
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [toCamel(key), value]));
}

function rowToSnake(row) {
  if (!row || typeof row !== 'object') return row;
  if (Array.isArray(row)) return row.map(rowToSnake);
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [toSnake(key), value]));
}

function encodeFilter(key, value) {
  if (value === null || value === undefined) return `${toSnake(key)}=is.null`;
  if (Array.isArray(value)) return `${toSnake(key)}=in.(${value.map(encodeURIComponent).join(',')})`;
  if (typeof value === 'object' && value.op) {
    return `${toSnake(key)}=${value.op}.${encodeURIComponent(value.value)}`;
  }
  return `${toSnake(key)}=eq.${encodeURIComponent(String(value))}`;
}

/**
 * Small data-access abstraction. In demo mode it wraps DemoStore; in Supabase
 * mode it talks to PostgREST with the signed-in user's JWT so RLS applies.
 */
export class DataStore {
  constructor({ demoStore = null, supabase = null, user = null, service = false } = {}) {
    this.demoStore = demoStore;
    this.supabase = supabase;
    this.user = user;
    this.service = service;
    this.isSupabase = Boolean(supabase?.configured) && !demoStore;
  }

  forUser(user) {
    if (this.isSupabase) return new DataStore({ supabase: this.supabase, user, service: false });
    return new DataStore({ demoStore: this.demoStore, user });
  }

  publicStore() {
    if (this.isSupabase) return new DataStore({ supabase: this.supabase, service: true });
    return new DataStore({ demoStore: this.demoStore });
  }

  requireUser() {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
    return this.user;
  }

  async list(table, { filters = {}, order = null, limit = null, select = '*' } = {}) {
    if (!this.isSupabase) {
      let rows = this.demoStore.list(table);
      for (const [key, value] of Object.entries(filters)) {
        if (value === undefined) continue;
        rows = rows.filter((row) => {
          if (Array.isArray(value)) return value.includes(row[key]);
          if (typeof value === 'object' && value?.op === 'in') return value.value.includes(row[key]);
          if (typeof value === 'object' && value?.op === 'neq') return row[key] !== value.value;
          return row[key] === value;
        });
      }
      if (order) {
        const [field, direction = 'asc'] = String(order).split('.');
        rows.sort((a, b) => {
          const av = a[field];
          const bv = b[field];
          if (av === bv) return 0;
          return (av > bv ? 1 : -1) * (direction === 'desc' ? -1 : 1);
        });
      }
      if (limit) rows = rows.slice(0, Number(limit));
      return rows.map((row) => ({ ...row }));
    }
    const query = new URLSearchParams();
    query.set('select', select);
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) query.append('', encodeFilter(key, value));
    }
    if (order) {
      const [field, direction = 'asc'] = String(order).split('.');
      query.set('order', `${toSnake(field)}.${direction}`);
    }
    if (limit) query.set('limit', String(limit));
    // URLSearchParams with empty keys produces `&=...`; rebuild cleanly.
    const clean = new URLSearchParams();
    for (const [key, value] of query.entries()) {
      if (key === 'select' || key === 'order' || key === 'limit') clean.set(key, value);
    }
    for (const [key, value] of Object.entries(filters)) {
      if (value === undefined) continue;
      clean.append(toSnake(key), value === null ? 'is.null' : Array.isArray(value) ? `in.(${value.map(encodeURIComponent).join(',')})` : typeof value === 'object' && value?.op ? `${value.op}.${encodeURIComponent(String(value.value))}` : `eq.${encodeURIComponent(String(value))}`);
    }
    if (order) {
      const [field, direction = 'asc'] = String(order).split('.');
      clean.set('order', `${toSnake(field)}.${direction}`);
    }
    if (limit) clean.set('limit', String(limit));
    const rows = await this.supabase.rest(table, { query: clean, token: this.service ? undefined : this.user?.accessToken, service: this.service });
    return Array.isArray(rows) ? rows.map(rowToCamel) : rows ? [rowToCamel(rows)] : [];
  }

  async getById(table, id, { select = '*' } = {}) {
    if (!this.isSupabase) {
      const row = this.demoStore.get(table, id);
      return row ? { ...row } : null;
    }
    const rows = await this.supabase.rest(table, {
      query: { select, id: `eq.${id}`, limit: '1' },
      token: this.service ? undefined : this.user?.accessToken,
      service: this.service
    });
    return Array.isArray(rows) && rows.length ? rowToCamel(rows[0]) : null;
  }

  async create(table, row, { select = '*' } = {}) {
    if (!this.isSupabase) {
      return this.demoStore.insert(table, row);
    }
    const result = await this.supabase.rest(table, {
      method: 'POST',
      query: { select },
      headers: { Prefer: 'return=representation' },
      body: rowToSnake(row),
      token: this.service ? undefined : this.user?.accessToken,
      service: this.service
    });
    return Array.isArray(result) ? rowToCamel(result[0]) : rowToCamel(result);
  }

  async update(table, id, patch, { select = '*' } = {}) {
    if (!this.isSupabase) {
      return this.demoStore.update(table, id, patch);
    }
    const result = await this.supabase.rest(table, {
      method: 'PATCH',
      query: { id: `eq.${id}`, select },
      headers: { Prefer: 'return=representation' },
      body: rowToSnake(patch),
      token: this.service ? undefined : this.user?.accessToken,
      service: this.service
    });
    return Array.isArray(result) && result.length ? rowToCamel(result[0]) : null;
  }

  async remove(table, id) {
    if (!this.isSupabase) return this.demoStore.remove(table, id);
    await this.supabase.rest(table, {
      method: 'DELETE',
      query: { id: `eq.${id}` },
      headers: { Prefer: 'return=minimal' },
      token: this.service ? undefined : this.user?.accessToken,
      service: this.service
    });
    return true;
  }

  async removeWhere(table, filters) {
    if (!this.isSupabase) {
      return this.demoStore.removeWhere(table, (row) =>
        Object.entries(filters).every(([key, value]) => (Array.isArray(value) ? value.includes(row[key]) : row[key] === value))
      );
    }
    const query = {};
    for (const [key, value] of Object.entries(filters)) {
      query[toSnake(key)] = Array.isArray(value) ? `in.(${value.map(encodeURIComponent).join(',')})` : `eq.${encodeURIComponent(String(value))}`;
    }
    await this.supabase.rest(table, {
      method: 'DELETE',
      query,
      headers: { Prefer: 'return=minimal' },
      token: this.service ? undefined : this.user?.accessToken,
      service: this.service
    });
    return true;
  }

  async raw(table, options) {
    if (!this.isSupabase) throw new Error('raw() is only available in Supabase mode');
    return this.supabase.rest(table, { ...options, token: this.service ? undefined : this.user?.accessToken, service: this.service });
  }

  async rpc(name, args) {
    if (!this.isSupabase) throw new Error('rpc() is only available in Supabase mode');
    return this.supabase.rpc(name, args, { token: this.user?.accessToken });
  }
}

export { toSnake, toCamel, rowToCamel };
