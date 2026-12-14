import { ApiError } from '../utils/http.js';
import { email as validateEmail, password as validatePassword, cleanText } from '../utils/validate.js';
import { hashPassword, verifyPassword, signSession, verifySession, randomId, base64UrlEncode } from '../utils/crypto.js';
import { DEMO_USER_ID } from '../store/demo-store.js';

const FALLBACK_SECRET = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)));
const verifyCache = new Map();

function mapUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName || user.full_name || user.user_metadata?.full_name || 'Traveller',
    avatarUrl: user.avatarUrl || user.avatar_url || user.user_metadata?.avatar_url || null,
    role: user.role || user.app_metadata?.role || 'user',
    createdAt: user.createdAt || user.created_at || null
  };
}

export class AuthService {
  constructor({ config, store, supabase }) {
    this.config = config;
    this.store = store;
    this.supabase = supabase;
    this.mode = config.mode;
    const secret = config.sessionSecret || FALLBACK_SECRET;
    this.secret = secret;
    if (!config.sessionSecret && config.mode === 'demo') {
      console.warn('[TripWeaver] SESSION_SECRET is not set. Using an ephemeral demo secret; sessions will not survive a restart.');
    }
  }

  async issueDemoSession(user) {
    const token = await signSession(
      { sub: user.id, email: user.email, role: user.role || 'user', name: user.fullName },
      this.secret,
      60 * 60 * 24 * 7
    );
    return { token, refreshToken: token, expiresIn: 60 * 60 * 24 * 7 };
  }

  async register(input) {
    const email = validateEmail(input.email);
    const password = validatePassword(input.password);
    const fullName = cleanText(input.fullName || input.full_name, { field: 'Full name', required: true, min: 2, max: 80 });
    if (this.mode === 'supabase') {
      const result = await this.supabase.signUp({ email, password, fullName });
      const user = result.user || result;
      if (!user?.id) throw new ApiError(502, 'SIGNUP_FAILED', 'Could not create the account right now.');
      const session = result.access_token
        ? { token: result.access_token, refreshToken: result.refresh_token, expiresIn: result.expires_in || 3600 }
        : null;
      // Ensure a preference row exists. Ignore errors (trigger may already have run).
      if (session) {
        await this.supabase.rest('user_preferences', {
          method: 'POST', token: session.token,
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: { user_id: user.id, preferred_transport: 'train', preferred_accommodation: 'homestay', budget_level: 'mid', travel_pace: 'balanced', interests: [], dietary: 'none', currency: 'INR' }
        }).catch(() => null);
      }
      return {
        user: mapUser({ ...user, full_name: fullName }),
        ...(session || {}),
        requiresEmailConfirmation: !session,
        message: session ? undefined : 'Check your email to confirm the account, then sign in.'
      };
    }

    const existing = this.store.find('users', (row) => row.email.toLowerCase() === email);
    if (existing) throw new ApiError(409, 'EMAIL_IN_USE', 'An account with this email already exists.');
    const passwordHash = await hashPassword(password);
    const user = this.store.insert('users', {
      id: randomId(),
      email,
      fullName,
      avatarUrl: null,
      role: 'user',
      passwordHash
    });
    this.store.insert('user_preferences', {
      userId: user.id,
      preferredTransport: 'train',
      preferredAccommodation: 'homestay',
      budgetLevel: 'mid',
      travelPace: 'balanced',
      interests: [],
      dietary: 'none',
      currency: 'INR'
    });
    this.store.insert('notifications', {
      userId: user.id,
      type: 'welcome',
      title: 'Welcome to TripWeaver India',
      message: 'Start with Explore India, or tell the AI planner what kind of trip you want.',
      link: '#/explore',
      readAt: null
    });
    const session = await this.issueDemoSession(user);
    return { user: mapUser(user), ...session };
  }

  async login(input) {
    const email = validateEmail(input.email);
    const rawPassword = String(input.password || '');
    if (!rawPassword) throw new ApiError(400, 'VALIDATION_ERROR', 'Password is required.');

    if (this.mode === 'supabase') {
      let result;
      try {
        result = await this.supabase.signIn({ email, password: rawPassword });
      } catch (error) {
        if (error.status === 400 || error.status === 401) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
        throw error;
      }
      if (!result.access_token || !result.user) throw new ApiError(502, 'LOGIN_FAILED', 'Could not sign in right now.');
      return {
        user: mapUser(result.user),
        token: result.access_token,
        refreshToken: result.refresh_token,
        expiresIn: result.expires_in || 3600
      };
    }

    const user = this.store.find('users', (row) => row.email.toLowerCase() === email);
    if (!user || !user.passwordHash) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    const ok = await verifyPassword(rawPassword, user.passwordHash);
    if (!ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    const session = await this.issueDemoSession(user);
    return { user: mapUser(user), ...session };
  }

  async resolveToken(token) {
    if (!token) return null;
    if (this.mode === 'supabase') {
      const cached = verifyCache.get(token);
      if (cached && cached.expiresAt > Date.now()) return cached.user;
      let user;
      try {
        const raw = await this.supabase.authUser(token);
        user = mapUser(raw);
        if (user) {
          user.accessToken = token;
          verifyCache.set(token, { user, expiresAt: Date.now() + 45_000 });
        }
      } catch {
        return null;
      }
      return user;
    }
    const payload = await verifySession(token, this.secret);
    if (!payload?.sub) return null;
    const user = this.store.get('users', payload.sub);
    if (!user) return null;
    return { ...mapUser(user), accessToken: token };
  }

  async refresh(refreshToken) {
    if (this.mode === 'supabase') {
      const result = await this.supabase.refresh(refreshToken).catch(() => null);
      if (!result?.access_token) throw new ApiError(401, 'SESSION_EXPIRED', 'Session expired. Please sign in again.');
      return {
        token: result.access_token,
        refreshToken: result.refresh_token,
        expiresIn: result.expires_in || 3600,
        user: mapUser(result.user)
      };
    }
    const payload = await verifySession(refreshToken, this.secret);
    if (!payload?.sub) throw new ApiError(401, 'SESSION_EXPIRED', 'Session expired. Please sign in again.');
    const user = this.store.get('users', payload.sub);
    if (!user) throw new ApiError(401, 'SESSION_EXPIRED', 'Session expired. Please sign in again.');
    const session = await this.issueDemoSession(user);
    return { ...session, user: mapUser(user) };
  }

  async logout(user) {
    if (this.mode === 'supabase' && user?.accessToken) {
      await this.supabase.signOut(user.accessToken).catch(() => null);
    }
    return { ok: true };
  }

  async changePassword(user, input, token) {
    const currentPassword = String(input.currentPassword || '');
    const nextPassword = validatePassword(input.newPassword);
    if (this.mode === 'supabase') {
      await this.supabase.updateUser(token, { password: nextPassword });
      return { ok: true };
    }
    const record = this.store.get('users', user.id);
    if (!record) throw new ApiError(404, 'USER_NOT_FOUND', 'Account not found.');
    if (record.passwordHash) {
      const ok = await verifyPassword(currentPassword, record.passwordHash);
      if (!ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect.');
    }
    const passwordHash = await hashPassword(nextPassword);
    this.store.update('users', user.id, { passwordHash });
    return { ok: true };
  }

  async deleteAccount(user, token) {
    if (user.id === DEMO_USER_ID && this.mode === 'demo') {
      // The shared demo account cannot be deleted; otherwise the demo would break.
      throw new ApiError(403, 'DEMO_ACCOUNT_PROTECTED', 'The shared demo account cannot be deleted. Create your own account to test deletion.');
    }
    if (this.mode === 'supabase') {
      await this.supabase.deleteAuthUser(user.id);
      return { ok: true };
    }
    const ownedGroups = this.store.findAll('travel_groups', (row) => row.ownerId === user.id);
    for (const group of ownedGroups) {
      this.store.removeWhere('group_members', (row) => row.groupId === group.id);
      this.store.removeWhere('group_votes', (row) => row.groupId === group.id);
      this.store.removeWhere('group_expenses', (row) => row.groupId === group.id);
      this.store.remove('travel_groups', group.id);
    }
    this.store.removeWhere('group_members', (row) => row.userId === user.id);
    this.store.removeWhere('group_votes', (row) => row.userId === user.id);
    const itineraries = this.store.findAll('itineraries', (row) => row.userId === user.id);
    const tripIds = new Set(itineraries.map((trip) => trip.id));
    this.store.removeWhere('trip_expenses', (row) => row.userId === user.id || tripIds.has(row.itineraryId));
    this.store.removeWhere('trip_travellers', (row) => tripIds.has(row.itineraryId));
    this.store.removeWhere('itineraries', (row) => row.userId === user.id);
    for (const table of ['saved_routes', 'saved_destinations', 'saved_hotels', 'bookings', 'packing_lists', 'notifications', 'reviews', 'travel_journal', 'price_alerts', 'user_preferences']) {
      this.store.removeWhere(table, (row) => row.userId === user.id);
    }
    this.store.removeWhere('packing_items', (row) => !this.store.find('packing_lists', (list) => list.id === row.listId));
    this.store.remove('users', user.id);
    return { ok: true };
  }
}

export { mapUser };
