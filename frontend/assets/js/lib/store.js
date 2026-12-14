/* TripWeaver India — small observable app store */

import { api, tokens } from './api.js';

const listeners = new Set();
const THEME_KEY = 'tw.theme';

function readTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch { /* ignore */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const store = {
  state: {
    user: null,
    preferences: null,
    meta: null,
    counts: null,
    theme: readTheme(),
    sessionChecked: false,
    apiMode: 'demo',
    notifications: [],
    saved: { destinations: [], routes: [], hotels: [] }
  },

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  emit(event = 'change') {
    for (const listener of listeners) {
      try { listener(this.state, event); } catch (error) { console.error('[store] listener failed', error); }
    }
  },

  set(patch, event = 'change') {
    Object.assign(this.state, patch);
    this.emit(event);
  },

  setTheme(theme, { persist = true } = {}) {
    const next = theme === 'dark' ? 'dark' : 'light';
    this.state.theme = next;
    document.documentElement.dataset.theme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#06131b' : '#f5f1e8');
    if (persist) {
      try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
    }
    this.emit('theme');
  },

  toggleTheme() {
    this.setTheme(this.state.theme === 'dark' ? 'light' : 'dark');
  },

  async init() {
    this.setTheme(this.state.theme, { persist: false });
    const metaPromise = api.get('/meta', { auth: false })
      .then((meta) => {
        this.set({ meta }, 'meta');
        return meta;
      })
      .catch((error) => {
        console.warn('[store] meta unavailable', error);
        return null;
      });
    if (tokens.access) {
      try {
        const data = await api.get('/auth/me');
        this.set({
          user: data.user,
          preferences: data.preferences,
          counts: data.counts,
          apiMode: data.mode,
          sessionChecked: true
        }, 'auth');
      } catch {
        tokens.clear();
        this.set({ user: null, sessionChecked: true }, 'auth');
      }
    } else {
      this.state.sessionChecked = true;
    }
    await metaPromise;
    return this.state;
  },

  get isAuthed() {
    return Boolean(this.state.user);
  },

  get isAdmin() {
    return this.state.user?.role === 'admin';
  },

  async login(email, password) {
    const data = await api.post('/auth/login', { email, password }, { auth: false });
    tokens.set(data);
    const me = await api.get('/auth/me');
    this.set({
      user: me.user,
      preferences: me.preferences,
      counts: me.counts,
      apiMode: me.mode,
      sessionChecked: true
    }, 'auth');
    return me;
  },

  async register(payload) {
    const data = await api.post('/auth/register', payload, { auth: false });
    if (data?.token) {
      tokens.set(data);
      await this.refreshMe();
    }
    return data;
  },

  async refreshMe() {
    if (!tokens.access) return null;
    const data = await api.get('/auth/me');
    this.set({
      user: data.user,
      preferences: data.preferences,
      counts: data.counts,
      apiMode: data.mode,
      sessionChecked: true
    }, 'auth');
    return data;
  },

  async logout() {
    try { await api.post('/auth/logout', {}); } catch { /* session may already be gone */ }
    tokens.clear();
    this.set({ user: null, preferences: null, counts: null, notifications: [] }, 'auth');
  },

  setUser(user) {
    this.set({ user }, 'auth');
  },

  async loadNotifications() {
    if (!this.isAuthed) return [];
    try {
      const data = await api.get('/profile/notifications');
      this.set({ notifications: data.items || [] }, 'notifications');
      return data.items || [];
    } catch {
      return [];
    }
  },

  async loadSaved() {
    if (!this.isAuthed) {
      this.set({ saved: { destinations: [], routes: [], hotels: [] } }, 'saved');
      return this.state.saved;
    }
    try {
      const data = await api.get('/profile/saved');
      const saved = {
        destinations: data.destinations || data.savedDestinations || [],
        routes: data.routes || data.savedRoutes || [],
        hotels: data.hotels || data.savedHotels || []
      };
      this.set({ saved }, 'saved');
      return saved;
    } catch {
      return this.state.saved;
    }
  },

  isSaved(type, id) {
    const list = this.state.saved?.[type] || [];
    return list.some((item) => (item.destinationId || item.hotelId || item.routeId || item.id) === id);
  },

  markSaved(type, id, on = true) {
    const list = this.state.saved?.[type] || [];
    const key = type === 'destinations' ? 'destinationId' : type === 'hotels' ? 'hotelId' : 'routeId';
    let next;
    if (on) {
      if (list.some((item) => (item[key] || item.id) === id)) return;
      next = [...list, { id, [key]: id }];
    } else {
      next = list.filter((item) => (item[key] || item.id) !== id);
    }
    this.set({ saved: { ...this.state.saved, [type]: next } }, 'saved');
  }
};

window.addEventListener('tw:session-expired', () => {
  tokens.clear();
  store.set({ user: null, preferences: null, counts: null }, 'auth');
});

if (typeof window !== 'undefined') window.__tripweaverStore = store;
