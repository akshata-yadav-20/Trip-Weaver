import { ApiError } from '../utils/http.js';
import { ReviewService } from '../services/review-service.js';
import { BookingService, AlertService } from '../services/booking-service.js';
import { getForecast } from '../integrations/weather.js';
import { DESTINATION_BY_ID, SAFETY_GUIDANCE, EMERGENCY_RESOURCES } from '../data/content.js';

const reviewService = (ctx) => new ReviewService({ db: ctx.dataStore, user: ctx.user, baseDataStore: ctx.baseDataStore });

export function registerCommunityRoutes(router) {
  router.get('/api/destinations/:id/reviews', ({ params, query, dataStore, user }) => new ReviewService({ db: dataStore, user }).listForDestination(params.id, query));
  router.get('/api/reviews/mine', (ctx) => reviewService(ctx).mine(), { auth: true });
  router.post('/api/reviews', (ctx) => reviewService(ctx).create(ctx.body), { auth: true });
  router.patch('/api/reviews/:id', (ctx) => reviewService(ctx).update(ctx.params.id, ctx.body), { auth: true });
  router.delete('/api/reviews/:id', (ctx) => reviewService(ctx).remove(ctx.params.id), { auth: true });
  router.post('/api/reviews/:id/helpful', (ctx) => reviewService(ctx).toggleHelpful(ctx.params.id), { auth: true });

  router.get('/api/booking/partners', () => ({ partners: new BookingService({ db: null, user: null }).partners() }));
  router.post('/api/booking/redirect', (ctx) => new BookingService({ db: ctx.dataStore, user: ctx.user }).redirect(ctx.body, { userAgent: ctx.userAgent }), { rateLimit: 'redirect' });
  router.get('/api/bookings', (ctx) => new BookingService({ db: ctx.dataStore, user: ctx.user }).history(), { auth: true });
  router.post('/api/bookings', (ctx) => new BookingService({ db: ctx.dataStore, user: ctx.user }).recordBooking(ctx.body), { auth: true });
  router.delete('/api/bookings/:id', (ctx) => new BookingService({ db: ctx.dataStore, user: ctx.user }).removeBooking(ctx.params.id), { auth: true });

  router.get('/api/price-alerts', (ctx) => new AlertService({ db: ctx.dataStore, user: ctx.user }).listPriceAlerts(), { auth: true });
  router.post('/api/price-alerts', (ctx) => new AlertService({ db: ctx.dataStore, user: ctx.user }).createPriceAlert(ctx.body), { auth: true });
  router.delete('/api/price-alerts/:id', (ctx) => new AlertService({ db: ctx.dataStore, user: ctx.user }).removePriceAlert(ctx.params.id), { auth: true });

  router.get('/api/safety/alerts', async ({ query }) => {
    const base = SAFETY_GUIDANCE.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      severity: item.severity || 'info',
      category: 'curated-guidance',
      dataStatus: 'CURATED',
      source: 'TripWeaver safety guidance (editorial)'
    }));
    const destination = query.destinationId ? DESTINATION_BY_ID[query.destinationId] : null;
    if (!destination) {
      return {
        items: base,
        weatherAlerts: [],
        note: 'General guidance only. These are not official government advisories. For live conditions, check IMD, NDMA and local administration updates.'
      };
    }
    let weatherAlerts = [];
    let weatherFetched = false;
    try {
      const forecast = await getForecast({ lat: destination.lat, lng: destination.lng, days: 3, placeName: destination.name });
      weatherFetched = true;
      for (const day of forecast.daily.slice(0, 3)) {
        if (Number(day.precipitationSum) >= 50 || Number(day.precipitationProbability) >= 80) {
          weatherAlerts.push({
            id: `rain-${day.date}`,
            title: 'Heavy rain possible',
            body: `${destination.name}: ${day.summary.toLowerCase()} with up to ${Math.round(Number(day.precipitationSum) || 0)} mm forecast on ${day.date}. Hill roads and waterfalls can become unsafe.`,
            severity: 'caution',
            category: 'weather',
            dataStatus: 'LIVE_VERIFIED',
            source: 'Open-Meteo forecast',
            date: day.date
          });
        }
        if (Number(day.maxTemp) >= 40) {
          weatherAlerts.push({
            id: `heat-${day.date}`,
            title: 'Extreme heat forecast',
            body: `${destination.name}: up to ${Math.round(Number(day.maxTemp))}°C expected on ${day.date}. Plan outdoor sightseeing early, carry water and avoid long exposure in the afternoon.`,
            severity: 'caution',
            category: 'weather',
            dataStatus: 'LIVE_VERIFIED',
            source: 'Open-Meteo forecast',
            date: day.date
          });
        }
        if (Number(day.uvIndexMax) >= 10) {
          weatherAlerts.push({
            id: `uv-${day.date}`,
            title: 'Very high UV',
            body: `UV index up to ${Math.round(Number(day.uvIndexMax))} on ${day.date}. Use sunscreen, a hat and sunglasses, and seek shade midday.`,
            severity: 'info',
            category: 'weather',
            dataStatus: 'LIVE_VERIFIED',
            source: 'Open-Meteo forecast',
            date: day.date
          });
        }
      }
    } catch {
      weatherFetched = false;
    }
    return {
      destination: { id: destination.id, name: destination.name },
      items: base,
      weatherAlerts,
      weatherFetched,
      note: weatherFetched
        ? 'Weather-derived advisories are computed from the latest forecast, not official warnings. Always check IMD/NDMA and local administration updates before travel.'
        : 'Live forecast could not be fetched. The guidance shown is general and not an official advisory.'
    };
  }, { rateLimit: 'weather' });

  router.get('/api/safety/emergency', () => {
    return {
      resources: EMERGENCY_RESOURCES,
      note: 'National public helplines. Local numbers and availability can differ. Dial 112 in an emergency.'
    };
  });
}
