import crypto from 'node:crypto';
import { Router } from 'express';
import { getPool, parseJsonColumn } from '../db.js';
import { AppError, notFoundError } from '../errors.js';
import { requireAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/rate-limits.js';
import {
  saveTripSchema,
  tripIdSchema,
  tripListQuerySchema,
  updateTripSchema
} from '../schemas.js';
import { parseOrThrow } from '../validation.js';

const router = Router();

router.use(requireAuth);

const SUMMARY_COLUMNS = `id, public_id, title, destination, state,
  days_count, is_public, created_at, updated_at`;

function mapTripSummary(row) {
  return {
    id: Number(row.id),
    publicId: row.public_id,
    title: row.title,
    destination: row.destination,
    state: row.state,
    daysCount: Number(row.days_count),
    isPublic: Boolean(row.is_public),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function findOwnedTrip(pool, id, userId, columns = SUMMARY_COLUMNS) {
  const [rows] = await pool.execute(
    `SELECT ${columns} FROM trips WHERE id = ? AND user_id = ? LIMIT 1`,
    [id, userId]
  );
  return rows[0] || null;
}

router.get('/', async (req, res) => {
  const { page, limit } = parseOrThrow(tripListQuerySchema, req.query);
  const offset = (page - 1) * limit;
  const pool = getPool();

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total, COALESCE(SUM(is_public), 0) AS public_total
     FROM trips WHERE user_id = ?`,
    [req.user.id]
  );
  const total = Number(countRows[0].total);
  const publicTotal = Number(countRows[0].public_total);

  const [rows] = await pool.execute(
    `SELECT ${SUMMARY_COLUMNS}
     FROM trips
     WHERE user_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT ? OFFSET ?`,
    [req.user.id, limit, offset]
  );

  res.set('Cache-Control', 'no-store');
  res.json({
    trips: rows.map(mapTripSummary),
    meta: {
      page,
      limit,
      total,
      publicTotal,
      totalPages: Math.ceil(total / limit),
      hasMore: offset + rows.length < total
    }
  });
});

router.post('/', writeLimiter, async (req, res) => {
  const input = parseOrThrow(saveTripSchema, req.body, 'This itinerary could not be saved.');
  const { request, itinerary } = input;

  if (itinerary.days.length !== request.days) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'The itinerary does not match the requested number of days.'
    );
  }

  const daysCount = itinerary.days.length;
  const title = input.title || itinerary.title;
  const pool = getPool();
  const publicId = crypto.randomBytes(16).toString('hex');

  const [result] = await pool.execute(
    `INSERT INTO trips
      (user_id, public_id, title, destination, state, days_count,
       trip_request, itinerary, is_public)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      req.user.id,
      publicId,
      title,
      itinerary.destination,
      itinerary.state,
      daysCount,
      JSON.stringify(request),
      JSON.stringify(itinerary),
      input.isPublic ? 1 : 0
    ]
  );

  const row = await findOwnedTrip(pool, result.insertId, req.user.id);
  if (!row) {
    throw new AppError(500, 'TRIP_SAVE_FAILED', 'The trip was saved but could not be loaded.');
  }

  res.status(201).json({ trip: mapTripSummary(row) });
});

router.get('/:id', async (req, res) => {
  const id = parseOrThrow(tripIdSchema, req.params.id, 'Invalid trip id.');
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT ${SUMMARY_COLUMNS}, trip_request, itinerary
     FROM trips WHERE id = ? AND user_id = ? LIMIT 1`,
    [id, req.user.id]
  );

  if (!rows.length) {
    throw notFoundError('Trip not found.');
  }

  const row = rows[0];
  const itinerary = parseJsonColumn(row.itinerary);
  if (!itinerary) {
    throw new AppError(500, 'TRIP_DATA_INVALID', 'This trip could not be read.');
  }

  res.set('Cache-Control', 'no-store');
  res.json({
    trip: {
      ...mapTripSummary(row),
      request: parseJsonColumn(row.trip_request),
      itinerary
    }
  });
});

router.patch('/:id', writeLimiter, async (req, res) => {
  const id = parseOrThrow(tripIdSchema, req.params.id, 'Invalid trip id.');
  const input = parseOrThrow(updateTripSchema, req.body, 'Nothing to update.');
  const pool = getPool();
  const fields = [];
  const values = [];

  if (input.title !== undefined) {
    fields.push('title = ?');
    values.push(input.title);
  }
  if (input.isPublic !== undefined) {
    fields.push('is_public = ?');
    values.push(input.isPublic ? 1 : 0);
  }

  values.push(id, req.user.id);
  await pool.execute(
    `UPDATE trips SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
    values
  );

  const row = await findOwnedTrip(pool, id, req.user.id);
  if (!row) {
    throw notFoundError('Trip not found.');
  }

  res.json({ trip: mapTripSummary(row) });
});

router.delete('/:id', writeLimiter, async (req, res) => {
  const id = parseOrThrow(tripIdSchema, req.params.id, 'Invalid trip id.');
  const [result] = await getPool().execute('DELETE FROM trips WHERE id = ? AND user_id = ?', [
    id,
    req.user.id
  ]);

  if (!result.affectedRows) {
    throw notFoundError('Trip not found.');
  }

  res.status(204).end();
});

export default router;
