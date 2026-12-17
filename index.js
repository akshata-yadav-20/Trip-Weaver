// Vercel entry point: the whole Express app runs as a single function.
// Static files in public/ are served by Vercel's CDN (express.static is ignored there).
import express from 'express';
import { createApp } from './server/app.js';

const app = createApp();

// Keep express in this module so Vercel's framework detection sees it.
app.locals.express = express;

export default app;
