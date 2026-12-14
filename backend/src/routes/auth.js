import { ApiError } from '../utils/http.js';
import { cleanText, cleanMultiline, isoDate, email as validateEmail, password as validatePassword, safeUrl } from '../utils/validate.js';
import { ProfileService } from '../services/profile-service.js';

function profile(context) {
  return new ProfileService({
    db: context.dataStore,
    user: context.user,
    authService: context.services.auth,
    token: context.token
  });
}

export function registerAuthRoutes(router) {
  router.post('/api/auth/register', async (ctx) => {
    const result = await ctx.services.auth.register(ctx.body);
    return result;
  }, { rateLimit: 'auth' });

  router.post('/api/auth/login', async (ctx) => {
    const result = await ctx.services.auth.login(ctx.body);
    return result;
  }, { rateLimit: 'auth' });

  router.post('/api/auth/refresh', async (ctx) => {
    const refreshToken = cleanText(ctx.body.refreshToken, { field: 'Refresh token', required: true, max: 4000 });
    return ctx.services.auth.refresh(refreshToken);
  }, { rateLimit: 'auth' });

  router.post('/api/auth/logout', async (ctx) => {
    return ctx.services.auth.logout(ctx.user);
  }, { auth: true });

  router.get('/api/auth/me', async (ctx) => {
    const service = profile(ctx);
    const data = await service.get();
    return {
      user: data.user,
      preferences: data.preferences,
      counts: data.counts,
      mode: ctx.config.mode,
      isDemoAccount: ctx.user.email === 'demo@tripweaver.in',
      capabilities: {
        accountDeletion: ctx.user.email !== 'demo@tripweaver.in' || ctx.config.mode !== 'demo',
        dataExport: true,
        passwordChange: ctx.config.mode === 'demo' || Boolean(ctx.token)
      }
    };
  }, { auth: true });

  router.patch('/api/auth/profile', async (ctx) => {
    const service = profile(ctx);
    return service.updateProfile(ctx.body);
  }, { auth: true });

  router.post('/api/auth/change-password', async (ctx) => {
    if (!ctx.token) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
    if (ctx.config.mode === 'supabase') {
      const newPassword = validatePassword(ctx.body.newPassword);
      const result = await ctx.services.auth.changePassword(ctx.user, { newPassword }, ctx.token);
      return result;
    }
    return ctx.services.auth.changePassword(ctx.user, ctx.body, ctx.token);
  }, { auth: true, rateLimit: 'auth' });

  router.delete('/api/auth/account', async (ctx) => {
    const confirm = cleanText(ctx.body.confirm, { field: 'Confirmation', required: true, max: 20 });
    if (confirm !== 'DELETE') throw new ApiError(400, 'VALIDATION_ERROR', 'Type DELETE to confirm account deletion.');
    return ctx.services.auth.deleteAccount(ctx.user, ctx.token);
  }, { auth: true, rateLimit: 'auth' });

  router.get('/api/profile/preferences', (ctx) => profile(ctx).preferences(), { auth: true });
  router.patch('/api/profile/preferences', (ctx) => profile(ctx).updatePreferences(ctx.body), { auth: true });

  router.get('/api/profile/notifications', (ctx) => profile(ctx).listNotifications({ unreadOnly: ctx.query.unread === 'true' }), { auth: true });
  router.post('/api/profile/notifications/:id/read', (ctx) => profile(ctx).markNotification(ctx.params.id), { auth: true });
  router.post('/api/profile/notifications/read-all', (ctx) => profile(ctx).markAllNotifications(), { auth: true });

  router.get('/api/profile/saved', (ctx) => profile(ctx).saved(), { auth: true });
  router.post('/api/profile/saved/destinations', (ctx) => profile(ctx).saveDestination(ctx.body), { auth: true });
  router.delete('/api/profile/saved/destinations/:id', (ctx) => profile(ctx).removeSaved('destinations', ctx.params.id), { auth: true });
  router.post('/api/profile/saved/routes', (ctx) => profile(ctx).saveRoute(ctx.body), { auth: true });
  router.delete('/api/profile/saved/routes/:id', (ctx) => profile(ctx).removeSaved('routes', ctx.params.id), { auth: true });
  router.post('/api/profile/saved/hotels', (ctx) => profile(ctx).saveHotel(ctx.body), { auth: true });
  router.delete('/api/profile/saved/hotels/:id', (ctx) => profile(ctx).removeSaved('hotels', ctx.params.id), { auth: true });

  router.get('/api/dashboard', (ctx) => profile(ctx).dashboard(), { auth: true });
  router.get('/api/profile/export', (ctx) => profile(ctx).exportData(), { auth: true, rateLimit: 'auth' });

  router.get('/api/journal', async (ctx) => {
    const rows = await ctx.dataStore.list('travel_journal', { filters: { userId: ctx.user.id }, order: 'entryDate.desc' });
    return { items: rows };
  }, { auth: true });

  router.post('/api/journal', async (ctx) => {
    const title = cleanText(ctx.body.title, { field: 'Title', required: true, min: 3, max: 140 });
    const content = cleanMultiline(ctx.body.content, { field: 'Entry', required: true, max: 5000 });
    if (ctx.body.imageUrl && !/^https:\/\//.test(String(ctx.body.imageUrl))) throw new ApiError(400, 'VALIDATION_ERROR', 'Image URL must use https.');
    return ctx.dataStore.create('travel_journal', {
      userId: ctx.user.id,
      itineraryId: ctx.body.itineraryId ? cleanText(ctx.body.itineraryId, { field: 'Itinerary', max: 60 }) : null,
      title,
      content,
      entryDate: ctx.body.entryDate ? isoDate(ctx.body.entryDate, { field: 'Entry date' }) : new Date().toISOString().slice(0, 10),
      imageUrl: ctx.body.imageUrl || null
    });
  }, { auth: true });

  router.patch('/api/journal/:id', async (ctx) => {
    const row = await ctx.dataStore.getById('travel_journal', ctx.params.id);
    if (!row || row.userId !== ctx.user.id) throw new ApiError(404, 'ENTRY_NOT_FOUND', 'Journal entry not found.');
    const patch = {};
    if (ctx.body.title !== undefined) patch.title = cleanText(ctx.body.title, { field: 'Title', required: true, max: 140 });
    if (ctx.body.content !== undefined) patch.content = cleanMultiline(ctx.body.content, { field: 'Entry', required: true, max: 5000 });
    if (ctx.body.entryDate !== undefined) patch.entryDate = isoDate(ctx.body.entryDate, { field: 'Entry date' });
    return ctx.dataStore.update('travel_journal', ctx.params.id, patch);
  }, { auth: true });

  router.delete('/api/journal/:id', async (ctx) => {
    const row = await ctx.dataStore.getById('travel_journal', ctx.params.id);
    if (!row || row.userId !== ctx.user.id) throw new ApiError(404, 'ENTRY_NOT_FOUND', 'Journal entry not found.');
    await ctx.dataStore.remove('travel_journal', ctx.params.id);
    return { deleted: true };
  }, { auth: true });
}
