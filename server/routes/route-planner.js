import { Router } from 'express';
import { badRequest } from '../errors.js';
import { requireAuth } from '../middleware/auth.js';
import { placeSearchLimiter, routePlanLimiter } from '../middleware/rate-limits.js';
import { driveQuerySchema, placeQuerySchema, planQuerySchema } from '../schemas.js';
import { driveRoute } from '../services/osrm.js';
import { searchPlaces } from '../services/photon.js';
import { planJourney } from '../services/route-engine.js';
import { parseOrThrow } from '../validation.js';

const router = Router();

router.use(requireAuth);

function todayInIndia() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

router.get('/places', placeSearchLimiter, async (req, res) => {
  const { q, limit } = parseOrThrow(
    placeQuerySchema,
    req.query,
    'Enter at least two characters to search for a place.'
  );
  const places = await searchPlaces(q, limit);
  res.set('Cache-Control', 'no-store');
  res.json({ places });
});

router.get('/plan', routePlanLimiter, async (req, res) => {
  const query = parseOrThrow(
    planQuerySchema,
    req.query,
    'Please choose both places, a travel date and the number of travellers.'
  );

  if (query.date < todayInIndia()) {
    throw badRequest('The travel date cannot be in the past.');
  }
  if (
    query.fromLat.toFixed(3) === query.toLat.toFixed(3) &&
    query.fromLon.toFixed(3) === query.toLon.toFixed(3)
  ) {
    throw badRequest('Choose two different places.');
  }

  const plan = await planJourney({
    from: { label: query.fromLabel, lat: query.fromLat, lon: query.fromLon },
    to: { label: query.toLabel, lat: query.toLat, lon: query.toLon },
    date: query.date,
    travellers: query.travellers
  });

  res.set('Cache-Control', 'no-store');
  res.json({ plan });
});

router.get('/drive', routePlanLimiter, async (req, res) => {
  const query = parseOrThrow(
    driveQuerySchema,
    req.query,
    'Choose two valid points to draw the road route.'
  );
  const route = await driveRoute(
    { lat: query.fromLat, lon: query.fromLon },
    { lat: query.toLat, lon: query.toLon }
  );
  res.set('Cache-Control', 'private, max-age=300');
  res.json({ route });
});

export default router;
