import { ApiError } from '../utils/http.js';
import { DESTINATION_BY_ID } from '../data/content.js';
import { getForecast, getAirQuality } from '../integrations/weather.js';
import { getSummary as getWikiSummary, search as wikiSearch } from '../integrations/wikipedia.js';
import { getNearbyPlaces } from '../integrations/overpass.js';
import { ReviewService } from '../services/review-service.js';

const asBool = (value) => value === true || value === 'true' || value === '1';

export function registerPublicRoutes(router, { content }) {
  router.get('/api/health', ({ config, services }) => ({
    status: 'ok',
    mode: config.mode,
    environment: config.appEnv,
    supabaseConfigured: config.supabase.configured,
    geminiConfigured: Boolean(config.gemini.apiKey),
    weatherProvider: 'Open-Meteo',
    database: config.mode === 'demo' ? 'in-memory demo store' : 'Supabase',
    time: new Date().toISOString(),
    version: '1.0.0'
  }), { rateLimit: 'read' });

  router.get('/api/meta', () => content.meta());

  router.get('/api/destinations', ({ query }) => content.listDestinations({
    ...query,
    featured: asBool(query.featured),
    trending: asBool(query.trending),
    weekend: asBool(query.weekend),
    offbeat: asBool(query.offbeat),
    hiddenGems: asBool(query.hiddenGems),
    budgetFriendly: asBool(query.budgetFriendly),
    nearby: asBool(query.nearby)
  }));

  router.get('/api/destinations/:id', async ({ params, user, dataStore }) => {
    const detail = content.getDestinationDetail(params.id);
    if (!detail) throw new ApiError(404, 'DESTINATION_NOT_FOUND', 'That destination was not found.');
    let reviewsSummary = null;
    try {
      const reviews = await new ReviewService({ db: dataStore, user }).listForDestination(params.id);
      reviewsSummary = reviews.summary;
    } catch {
      reviewsSummary = null;
    }
    let saved = false;
    if (user) {
      const rows = await dataStore.list('saved_destinations', { filters: { userId: user.id, destinationId: params.id } });
      saved = rows.length > 0;
    }
    return {
      ...detail,
      reviewsSummary,
      saved,
      dataStatuses: {
        content: 'CURATED',
        images: 'Wikimedia Commons (licences per image)',
        weather: 'LIVE_VERIFIED when fetched'
      }
    };
  });

  router.get('/api/destinations/:id/attractions', ({ params }) => content.getAttractions({ destinationId: params.id }));
  router.get('/api/destinations/:id/hotels', ({ params, query }) => content.getHotels({ ...query, destinationId: params.id }));
  router.get('/api/destinations/:id/restaurants', ({ params, query }) => content.getRestaurants({ ...query, destinationId: params.id }));
  router.get('/api/destinations/:id/activities', ({ params, query }) => content.getActivities({ ...query, destinationId: params.id }));

  router.get('/api/destinations/:id/weather', async ({ params, query }) => {
    const destination = DESTINATION_BY_ID[params.id];
    if (!destination) throw new ApiError(404, 'DESTINATION_NOT_FOUND', 'Destination not found.');
    return getForecast({ lat: destination.lat, lng: destination.lng, days: query.days, placeName: destination.name });
  }, { rateLimit: 'weather' });

  router.get('/api/attractions', ({ query }) => content.getAttractions(query));
  router.get('/api/categories', () => content.getCategories());
  router.get('/api/states', () => content.getStates());
  router.get('/api/cities', ({ query }) => content.getCities(query.q || ''));
  router.get('/api/places/search', ({ query }) => content.searchPlaces(query.q || ''));
  router.get('/api/festivals', ({ query }) => content.getFestivals(query));
  router.get('/api/food', ({ query }) => content.getFood(query));
  router.get('/api/safety', () => content.getSafety());
  router.get('/api/hotels', ({ query }) => content.getHotels(query));
  router.get('/api/hotels/:id', ({ params }) => {
    const hotel = content.getHotel(params.id);
    if (!hotel) throw new ApiError(404, 'HOTEL_NOT_FOUND', 'Stay not found.');
    return hotel;
  });
  router.get('/api/restaurants', ({ query }) => content.getRestaurants(query));
  router.get('/api/activities', ({ query }) => content.getActivities(query));

  router.get('/api/weather', async ({ query }) => {
    let lat = query.lat;
    let lng = query.lng;
    let placeName = query.placeName || null;
    if (query.destinationId) {
      const destination = DESTINATION_BY_ID[query.destinationId];
      if (!destination) throw new ApiError(404, 'DESTINATION_NOT_FOUND', 'Destination not found.');
      lat = destination.lat;
      lng = destination.lng;
      placeName = destination.name;
    }
    return getForecast({ lat, lng, days: query.days || 7, placeName });
  }, { rateLimit: 'weather' });

  router.get('/api/weather/air-quality', ({ query }) => getAirQuality({ lat: query.lat, lng: query.lng }), { rateLimit: 'weather' });

  router.get('/api/places/nearby', ({ query }) => getNearbyPlaces({
    lat: query.lat,
    lng: query.lng,
    radius: query.radius,
    groups: query.groups ? String(query.groups).split(',').map((g) => g.trim()).filter(Boolean) : undefined,
    limit: query.limit
  }), { rateLimit: 'places' });

  router.get('/api/wiki/summary', ({ query }) => {
    const title = query.destinationId ? DESTINATION_BY_ID[query.destinationId]?.wikiTitle : query.title;
    if (!title) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide a title or destinationId.');
    return getWikiSummary(title);
  }, { rateLimit: 'places' });

  router.get('/api/wiki/search', ({ query }) => {
    if (!query.q) throw new ApiError(400, 'VALIDATION_ERROR', 'Provide a search query.');
    return wikiSearch(query.q, { limit: query.limit || 6 });
  }, { rateLimit: 'places' });

  router.get('/api/attribution', () => ({
    images: 'Destination photography is sourced from Wikimedia Commons. Per-image author, licence and source links are included with each image object.',
    maps: 'Map data © OpenStreetMap contributors, available under the Open Database License. Leaflet is used for map rendering.',
    weather: 'Weather and air quality data by Open-Meteo.com (CC BY 4.0).',
    routing: 'Road routing geometry from OSRM or OpenRouteService; OSM data © OpenStreetMap contributors, ODbL.',
    encyclopedia: 'Destination summaries and links use Wikipedia content, CC BY-SA.',
    places: 'Nearby places from the Overpass API using OpenStreetMap data, ODbL.',
    note: 'TripWeaver route corridors, stays and prices are demonstration or estimate data, clearly labelled in the interface.'
  }));
}
