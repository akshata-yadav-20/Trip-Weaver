import { Router } from 'express';
import { config } from '../config.js';

const router = Router();

router.get('/', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    firebase: {
      web: config.firebase.webConfigured ? config.firebase.web : null
    },
    features: {
      authReady: config.firebase.authReady,
      googleSignIn: config.firebase.webConfigured
    }
  });
});

export default router;
