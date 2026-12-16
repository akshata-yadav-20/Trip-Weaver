import { Router } from 'express';
import { getPool } from '../db.js';

const router = Router();

router.get('/', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    await getPool().query('SELECT 1');
    res.json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch {
    res.status(503).json({
      status: 'degraded',
      database: 'unavailable',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;
