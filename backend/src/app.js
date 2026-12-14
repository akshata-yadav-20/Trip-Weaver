import { loadConfig, isOriginAllowed } from './config/index.js';
import { createDemoStore } from './store/demo-store.js';
import { DataStore } from './store/data-store.js';
import { SupabaseIntegration } from './integrations/supabase.js';
import { AuthService } from './services/auth-service.js';
import { ContentService } from './services/content-service.js';
import { AiService } from './services/ai-service.js';
import { GeminiClient } from './integrations/gemini.js';
import { Router, handleRequest } from './http/router.js';
import { registerPublicRoutes } from './routes/public.js';
import { registerTransportRoutes } from './routes/transport.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerTripRoutes } from './routes/trips.js';
import { registerGroupRoutes } from './routes/groups.js';
import { registerCommunityRoutes } from './routes/community.js';
import { registerAiRoutes } from './routes/ai.js';

export async function createApp({ env = {}, demoStore = null, demoSnapshot = null } = {}) {
  const config = loadConfig(env);
  const supabase = config.mode === 'supabase'
    ? new SupabaseIntegration({ url: config.supabase.url, anonKey: config.supabase.anonKey, serviceKey: config.supabase.serviceKey })
    : null;
  const store = config.mode === 'demo'
    ? demoStore || await createDemoStore({ snapshot: demoSnapshot, onChange: env.__onDemoStoreChange || null })
    : null;
  const baseDataStore = config.mode === 'supabase'
    ? new DataStore({ supabase })
    : new DataStore({ demoStore: store });
  const content = new ContentService();
  const auth = new AuthService({ config, store, supabase });
  const gemini = new GeminiClient({ apiKey: config.gemini.apiKey, model: config.gemini.model });
  const ai = new AiService({ gemini, contentService: content });

  const router = new Router();
  router.get('/', () => ({
    name: 'TripWeaver India API',
    version: '1.0.0',
    documentation: '/api/meta',
    health: '/api/health',
    note: 'REST JSON API. GET /api/health for status.'
  }));
  router.get('/api', () => ({
    name: 'TripWeaver India API',
    endpoints: {
      health: '/api/health',
      meta: '/api/meta',
      destinations: '/api/destinations',
      routes: '/api/routes/priorities',
      weather: '/api/weather',
      auth: '/api/auth/login',
      itineraries: '/api/itineraries',
      groups: '/api/groups',
      aiPlan: '/api/ai/plan'
    },
    disclaimer: 'Route, stay and price content is demonstration or estimate data unless explicitly labelled LIVE_VERIFIED.'
  }));

  registerPublicRoutes(router, { content });
  registerTransportRoutes(router);
  registerAuthRoutes(router);
  registerTripRoutes(router);
  registerGroupRoutes(router);
  registerCommunityRoutes(router);
  registerAiRoutes(router);

  router.get('/api/admin/status', ({ config: currentConfig, services }) => ({
    mode: currentConfig.mode,
    supabaseConfigured: currentConfig.supabase.configured,
    serviceRoleConfigured: Boolean(currentConfig.supabase.serviceKey),
    geminiConfigured: Boolean(currentConfig.gemini.apiKey),
    demoStoreTables: currentConfig.mode === 'demo'
      ? Object.fromEntries(Object.entries(services.store.tables).map(([table, rows]) => [table, rows.length]))
      : undefined,
    note: 'Operational status only. No secrets are exposed.'
  }), { auth: 'admin' });

  const services = { store, baseDataStore, content, auth, gemini, ai, orsKey: env.ORS_API_KEY || '' };

  return {
    config,
    store,
    services,
    async fetch(request) {
      return handleRequest(request, env, { router, config, services, isOriginAllowed });
    }
  };
}
