/* 404 page */

import { register, navigate } from '../lib/router.js';
import { icon, escapeHtml } from '../lib/utils.js';
import { pageHero } from '../lib/ui.js';

export const notFoundPage = {
  title: 'Not found — TripWeaver',
  async render(ctx) {
    const missing = escapeHtml(ctx.params.rest || ctx.path || '');
    return `
      ${pageHero({
        eyebrow: 'Page not found',
        title: `“/${missing}” does not exist yet.`,
        lede: 'TripWeaver is built on hash routes — if you typed this address, it may be a module we have not built yet. Pick a working destination below.',
        actions: `<a class="btn btn-primary" href="/">${icon('home')}Home</a><a class="btn btn-ghost" href="#/explore">${icon('compass')}Explore</a><a class="btn btn-ghost" href="#/planner">${icon('wand-sparkles')}Planner</a>`
      })}
      <section class="section-tight">
        <div class="container">
          <div class="card card-pad">
            <h3>Working entry points</h3>
            <div class="grid-3">
              <a class="btn btn-soft btn-block" href="/">Home</a>
              <a class="btn btn-soft btn-block" href="#/explore">Explore destinations</a>
              <a class="btn btn-soft btn-block" href="#/routes">Compare journeys</a>
              <a class="btn btn-soft btn-block" href="#/routes?tab=break">Break a journey</a>
              <a class="btn btn-soft btn-block" href="#/road-trip">Road trips</a>
              <a class="btn btn-soft btn-block" href="#/planner">AI planner</a>
              <a class="btn btn-soft btn-block" href="#/itinerary/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa">Demo itinerary</a>
              <a class="btn btn-soft btn-block" href="#/trips">My trips</a>
              <a class="btn btn-soft btn-block" href="#/dashboard">Dashboard</a>
            </div>
          </div>
        </div>
      </section>
    `;
  }
};

register('*', notFoundPage);
