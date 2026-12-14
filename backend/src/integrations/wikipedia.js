import { ApiError } from '../utils/http.js';

const cache = new Map();
const CACHE_MS = 60 * 60 * 1000;

function cached(key) {
  const hit = cache.get(key);
  if (!hit || hit.expiresAt < Date.now()) {
    if (hit) cache.delete(key);
    return null;
  }
  return hit.value;
}

function store(key, value) {
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expiresAt: Date.now() + CACHE_MS });
  return value;
}

async function getJson(url, { timeoutMs = 10_000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'TripWeaverIndia/1.0 (educational travel planner; contact: hello@tripweaver.example)'
      },
      signal: controller.signal
    });
    if (!response.ok) throw new ApiError(502, 'WIKIPEDIA_UNAVAILABLE', 'Wikipedia content is temporarily unavailable.');
    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, 'WIKIPEDIA_UNAVAILABLE', 'Could not reach Wikipedia. Please retry shortly.');
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export async function getSummary(title, { language = 'en' } = {}) {
  const clean = String(title || '').trim();
  if (!clean) throw new ApiError(400, 'VALIDATION_ERROR', 'A Wikipedia title is required.');
  const key = `${language}:${clean.toLowerCase()}`;
  const hit = cached(key);
  if (hit) return { ...hit, cached: true };
  const data = await getJson(`https://${language}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(clean)}`);
  const result = {
    title: data.title,
    description: data.description || null,
    extract: data.extract || null,
    thumbnail: data.thumbnail ? { url: String(data.thumbnail.source).split('?')[0], width: data.thumbnail.width, height: data.thumbnail.height } : null,
    url: data.content_urls?.desktop?.page || null,
    dataStatus: 'LIVE_VERIFIED',
    source: { name: 'Wikipedia', url: data.content_urls?.desktop?.page || `https://${language}.wikipedia.org/wiki/${encodeURIComponent(clean)}`, license: 'CC BY-SA' },
    fetchedAt: new Date().toISOString()
  };
  return store(key, result);
}

export async function search(query, { limit = 6, language = 'en' } = {}) {
  const q = String(query || '').trim();
  if (!q) return [];
  const key = `search:${language}:${q.toLowerCase()}:${limit}`;
  const hit = cached(key);
  if (hit) return hit;
  const params = new URLSearchParams({ action: 'query', list: 'search', srsearch: q, format: 'json', srlimit: String(limit), origin: '*' });
  const data = await getJson(`https://${language}.wikipedia.org/w/api.php?${params.toString()}`);
  const results = (data.query?.search || []).map((item) => ({
    title: item.title,
    snippet: stripHtml(item.snippet),
    pageId: item.pageid,
    url: `https://${language}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`
  }));
  return store(key, results);
}
