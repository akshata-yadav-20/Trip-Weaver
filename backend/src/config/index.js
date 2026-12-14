const DEFAULT_ORIGINS = [
  'http://localhost:8787',
  'http://127.0.0.1:8787',
  'http://localhost:5173',
  'http://localhost:3000'
];

export function loadConfig(env = {}) {
  const supabaseUrl = String(env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const supabaseAnonKey = String(env.SUPABASE_ANON_KEY || '').trim();
  const supabaseServiceKey = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const mode = supabaseUrl && supabaseAnonKey ? 'supabase' : 'demo';
  const configuredOrigins = String(env.CORS_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return {
    mode,
    appEnv: env.APP_ENV || 'development',
    appOrigin: env.APP_ORIGIN || 'http://localhost:8787',
    allowedOrigins: [...new Set([...DEFAULT_ORIGINS, env.APP_ORIGIN, ...configuredOrigins].filter(Boolean))],
    supabase: {
      url: supabaseUrl,
      anonKey: supabaseAnonKey,
      serviceKey: supabaseServiceKey,
      configured: Boolean(supabaseUrl && supabaseAnonKey)
    },
    gemini: {
      apiKey: String(env.GEMINI_API_KEY || '').trim(),
      model: env.GEMINI_MODEL || 'gemini-2.5-flash'
    },
    sessionSecret: String(env.SESSION_SECRET || '').trim(),
    contactEmail: env.CONTACT_EMAIL || 'hello@tripweaver.example',
    isProduction: env.APP_ENV === 'production' || env.ENVIRONMENT === 'production'
  };
}

export function isOriginAllowed(origin, config) {
  if (!origin) return true; // non-browser or same-origin
  if (config.allowedOrigins.includes(origin)) return true;
  try {
    const url = new URL(origin);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true;
    if (config.isProduction && /^https:\/\/([a-z0-9-]+\.)*pages\.dev$/i.test(origin)) return true;
    if (config.isProduction && config.appOrigin && origin === config.appOrigin) return true;
  } catch {
    return false;
  }
  return false;
}
