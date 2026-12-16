import { createApp } from './app.js';
import { config } from './config.js';
import { closeDatabase, pingDatabase } from './db.js';

async function main() {
  try {
    await pingDatabase();
    console.log(`[db] connected to MySQL at ${config.db.host}:${config.db.port}/${config.db.database}`);
  } catch (error) {
    if (config.isProduction) {
      console.error('[db] MySQL is unavailable. The server will not start in production.');
      console.error(error?.message || error);
      await closeDatabase();
      process.exitCode = 1;
      return;
    }
    console.warn('[db] MySQL is unavailable. Static pages will load, but saved data and sign-in will not work.');
    console.warn(`[db] ${error?.message || error}`);
  }

  const app = createApp();
  const server = app.listen(config.port, config.host);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  console.log(`[server] TRIP WEAVER listening on ${config.appOrigin} (${config.nodeEnv})`);

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] ${signal} received, shutting down...`);
    const forceExit = setTimeout(() => process.exit(1), 10_000);
    forceExit.unref();
    server.close(async () => {
      await closeDatabase();
      clearTimeout(forceExit);
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

process.on('unhandledRejection', (reason) => {
  console.error('[process] Unhandled rejection:', reason);
  process.exit(1);
});
process.on('uncaughtException', (error) => {
  console.error('[process] Uncaught exception:', error);
  process.exit(1);
});

main().catch(async (error) => {
  console.error('[server] Fatal startup error:', error);
  await closeDatabase().catch(() => {});
  process.exitCode = 1;
});
