import { ApiError } from '../utils/http.js';
import { ItineraryService } from '../services/itinerary-service.js';
import { ExpenseService } from '../services/expense-service.js';
import { PackingService } from '../services/packing-service.js';

function itineraryService(ctx) {
  return new ItineraryService({ db: ctx.dataStore, baseDataStore: ctx.baseDataStore, user: ctx.user });
}

export function registerTripRoutes(router) {
  router.get('/api/itineraries', (ctx) => itineraryService(ctx).list(), { auth: true });

  router.post('/api/itineraries', (ctx) => {
    if (ctx.body.plan && !ctx.body.days) ctx.body.days = ctx.body.plan;
    return itineraryService(ctx).create(ctx.body);
  }, { auth: true });

  router.get('/api/itineraries/:id', (ctx) => itineraryService(ctx).get(ctx.params.id), { auth: true });
  router.patch('/api/itineraries/:id', (ctx) => {
    if (ctx.body.plan && !ctx.body.days) ctx.body.days = ctx.body.plan;
    return itineraryService(ctx).update(ctx.params.id, ctx.body);
  }, { auth: true });
  router.put('/api/itineraries/:id', (ctx) => itineraryService(ctx).update(ctx.params.id, ctx.body), { auth: true });
  router.delete('/api/itineraries/:id', (ctx) => itineraryService(ctx).remove(ctx.params.id), { auth: true });
  router.post('/api/itineraries/:id/duplicate', (ctx) => itineraryService(ctx).duplicate(ctx.params.id), { auth: true });
  router.post('/api/itineraries/:id/share', (ctx) => itineraryService(ctx).share(ctx.params.id, { enabled: ctx.body.enabled !== false }), { auth: true });
  router.delete('/api/itineraries/:id/share', (ctx) => itineraryService(ctx).share(ctx.params.id, { enabled: false }), { auth: true });

  router.get('/api/itineraries/:id/calendar.ics', async (ctx) => {
    const service = itineraryService(ctx);
    const trip = await service.get(ctx.params.id);
    const ics = service.buildIcs(trip);
    return new Response(ics, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${trip.title.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}.ics"`
      }
    });
  }, { auth: true });

  router.get('/api/share/:token', (ctx) => {
    const service = new ItineraryService({ db: ctx.dataStore, baseDataStore: ctx.baseDataStore, user: null });
    return service.getPublic(ctx.params.token);
  });

  router.get('/api/share/:token/calendar.ics', async (ctx) => {
    const service = new ItineraryService({ db: ctx.dataStore, baseDataStore: ctx.baseDataStore, user: null });
    const shared = await service.getPublic(ctx.params.token);
    const ics = service.buildIcs(shared.itinerary);
    return new Response(ics, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="tripweaver-shared-trip.ics"'
      }
    });
  });

  router.get('/api/trips/:id/expenses', (ctx) => new ExpenseService({ db: ctx.dataStore, user: ctx.user }).list(ctx.params.id), { auth: true });
  router.post('/api/trips/:id/expenses', (ctx) => new ExpenseService({ db: ctx.dataStore, user: ctx.user }).create(ctx.params.id, ctx.body), { auth: true });
  router.get('/api/trips/:id/budget', (ctx) => new ExpenseService({ db: ctx.dataStore, user: ctx.user }).summary(ctx.params.id), { auth: true });
  router.patch('/api/expenses/:id', (ctx) => new ExpenseService({ db: ctx.dataStore, user: ctx.user }).update(ctx.params.id, ctx.body), { auth: true });
  router.delete('/api/expenses/:id', (ctx) => new ExpenseService({ db: ctx.dataStore, user: ctx.user }).remove(ctx.params.id), { auth: true });

  router.get('/api/packing/templates', () => new PackingService({ db: null, user: null }).templates());
  router.get('/api/packing/lists', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).list(), { auth: true });
  router.post('/api/packing/lists', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).create(ctx.body), { auth: true });
  router.post('/api/packing/generate', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).generate(ctx.body), { auth: true });
  router.get('/api/packing/lists/:id', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).get(ctx.params.id), { auth: true });
  router.patch('/api/packing/lists/:id', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).update(ctx.params.id, ctx.body), { auth: true });
  router.delete('/api/packing/lists/:id', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).remove(ctx.params.id), { auth: true });
  router.post('/api/packing/lists/:id/items', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).addItem(ctx.params.id, ctx.body), { auth: true });
  router.post('/api/packing/lists/:id/reset', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).reset(ctx.params.id), { auth: true });
  router.patch('/api/packing/items/:id', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).updateItem(ctx.params.id, ctx.body), { auth: true });
  router.delete('/api/packing/items/:id', (ctx) => new PackingService({ db: ctx.dataStore, user: ctx.user }).removeItem(ctx.params.id), { auth: true });
}
