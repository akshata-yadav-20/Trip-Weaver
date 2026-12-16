import { Router } from 'express';
import { getPool, parseJsonColumn } from '../db.js';
import { AppError, notFoundError } from '../errors.js';
import { publicIdSchema } from '../schemas.js';

const router = Router();

router.get('/:publicId', async (req, res) => {
  const parsedId = publicIdSchema.safeParse(req.params.publicId);
  if (!parsedId.success) {
    throw notFoundError('This shared itinerary could not be found.');
  }

  const [rows] = await getPool().execute(
    `SELECT public_id, title, destination, state,
            days_count, itinerary, created_at
     FROM trips
     WHERE public_id = ? AND is_public = 1
     LIMIT 1`,
    [parsedId.data]
  );

  if (!rows.length) {
    throw notFoundError('This shared itinerary could not be found.');
  }

  const row = rows[0];
  const itinerary = parseJsonColumn(row.itinerary);
  if (!itinerary) {
    throw new AppError(500, 'TRIP_DATA_INVALID', 'This shared itinerary could not be read.');
  }

  res.set('Cache-Control', 'no-store');
  res.json({
    trip: {
      publicId: row.public_id,
      title: row.title,
      destination: row.destination,
      state: row.state,
      daysCount: Number(row.days_count),
      createdAt: row.created_at,
      itinerary
    }
  });
});

export default router;
