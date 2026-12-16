import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { generateLimiter } from '../middleware/rate-limits.js';
import { generateRequestSchema } from '../schemas.js';
import { generateItinerary } from '../services/itinerary-ai.js';
import { parseOrThrow } from '../validation.js';

const router = Router();

router.post('/generate', requireAuth, generateLimiter, async (req, res) => {
  const request = parseOrThrow(
    generateRequestSchema,
    req.body,
    'Please complete your trip details.'
  );

  const itinerary = await generateItinerary(request);
  res.set('Cache-Control', 'no-store');
  res.json({ itinerary });
});

export default router;
