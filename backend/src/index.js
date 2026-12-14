import { createApp } from './app.js';

let appPromise = null;

function getApp(env) {
  if (!appPromise) appPromise = createApp({ env });
  return appPromise;
}

export default {
  async fetch(request, env, ctx) {
    const app = await getApp(env);
    return app.fetch(request, env, ctx);
  }
};

export { createApp };
