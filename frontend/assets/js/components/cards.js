/* TripWeaver India — reusable content cards */

import { escapeHtml, icon, imageFallback, inr, formatDateRange, statusBadge, nightsBetween, initials } from '../lib/utils.js';

export function destinationCard(destination, { saved = false, compact = false } = {}) {
  const days = Array.isArray(destination.recommendedDays) ? destination.recommendedDays : [2, 3];
  const budget = destination.dailyBudget?.mid || destination.dailyBudget?.budget || null;
  return `
    <article class="card destination-card card-hover ${compact ? 'compact' : ''}">
      <div class="destination-media">
        <img src="${escapeHtml(imageFallback(destination.heroImage))}" alt="View of ${escapeHtml(destination.name)}" loading="lazy" width="640" height="480">
        <div class="destination-overlay">
          <div>
            <div class="destination-state">${escapeHtml(destination.stateName || destination.region || 'India')}</div>
            <h3 class="destination-name">${escapeHtml(destination.name)}</h3>
          </div>
          <button type="button" class="save-btn ${saved ? 'saved' : ''}" data-save-destination="${escapeHtml(destination.id)}" aria-label="${saved ? 'Remove from' : 'Save'} ${escapeHtml(destination.name)}" aria-pressed="${saved}">${icon('heart')}</button>
        </div>
      </div>
      <div class="destination-body">
        <div class="status-row">
          ${statusBadge('CURATED')}
          ${destination.offbeat ? '<span class="tag orange">Offbeat</span>' : ''}
          ${destination.weekend ? '<span class="tag">Weekend</span>' : ''}
        </div>
        <p class="tagline">${escapeHtml(destination.tagline || '')}</p>
        <div class="destination-facts">
          <div class="fact">
            <span class="fact-label">Ideal stay</span>
            <span class="fact-value">${days[0]}–${days[days.length - 1]} days</span>
          </div>
          <div class="fact">
            <span class="fact-label">From / day</span>
            <span class="fact-value">${budget ? inr(budget) : '—'} <span class="muted tiny">est.</span></span>
          </div>
          <div class="fact">
            <span class="fact-label">Best time</span>
            <span class="fact-value">${escapeHtml(destination.bestTime || 'Year-round')}</span>
          </div>
        </div>
        <a class="btn-link" href="#/destination/${encodeURIComponent(destination.id)}">Open the guide ${icon('arrow-right')}</a>
      </div>
    </article>
  `;
}

export function hotelCard(hotel, { saved = false, showDestination = true } = {}) {
  const image = hotel.images?.[0] || hotel.image || null;
  const credit = hotel.imageCredits?.[0];
  return `
    <article class="card hotel-card card-hover">
      <div class="hotel-media">
        <img src="${escapeHtml(imageFallback(image))}" alt="${escapeHtml(hotel.name)}" loading="lazy" width="640" height="400">
        <span class="status status-demo" title="Demonstration stay style, not a live property listing.">Demo stay style</span>
      </div>
      <div class="hotel-body">
        <div class="between">
          <span class="tag teal">${escapeHtml(hotel.type || 'Stay')}</span>
          ${showDestination ? `<span class="tiny muted">${escapeHtml(hotel.destinationName || '')}</span>` : ''}
        </div>
        <h3>${escapeHtml(hotel.name)}</h3>
        <p class="small muted">${escapeHtml(hotel.description || '')}</p>
        ${hotel.addressArea ? `<p class="tiny muted">${icon('map-pin')} ${escapeHtml(hotel.addressArea)}</p>` : ''}
        <div class="amenity-row">${(hotel.amenities || []).slice(0, 4).map((amenity) => `<span class="amenity">${escapeHtml(amenity)}</span>`).join('')}</div>
        <div class="hotel-price">
          <span><strong class="amount">${inr(hotel.priceFrom)}</strong> <span class="unit">/ night, indicative</span></span>
          <div class="row" style="gap:4px">
            <button type="button" class="icon-btn" data-save-hotel="${escapeHtml(hotel.id)}" aria-label="${saved ? 'Remove saved stay' : 'Save stay'}" aria-pressed="${saved}" title="Save stay">${icon('heart')}</button>
            <button type="button" class="btn btn-sm btn-primary" data-book-hotel="${escapeHtml(hotel.id)}" data-hotel-name="${escapeHtml(hotel.name)}" data-destination="${escapeHtml(hotel.destinationName || '')}">Check partner</button>
          </div>
        </div>
        ${credit ? `<p class="tiny muted">Photo: ${escapeHtml(credit.credit || credit.author || 'Wikimedia Commons')} · ${escapeHtml(credit.license || '')}</p>` : ''}
      </div>
    </article>
  `;
}

export function festivalCard(festival) {
  const month = festival.month ? new Date(2026, Number(festival.month) - 1, 1).toLocaleString('en-IN', { month: 'long' }) : 'Periodic';
  return `
    <article class="card festival-card">
      <div class="festival-date">${icon('calendar-days')}${escapeHtml(festival.window || month)}</div>
      <div class="between" style="align-items:flex-start">
        <h3>${escapeHtml(festival.name)}</h3>
        ${statusBadge(festival.dateStatus || 'SCHEDULED', festival.dateStatus === 'PERIODIC' ? 'Periodic' : festival.dateStatus === 'TENTATIVE' ? 'Tentative' : 'Scheduled')}
      </div>
      <p>${escapeHtml(festival.description || '')}</p>
      <div class="row small muted"><span>${icon('map-pin')} ${escapeHtml(festival.scope || festival.stateName || 'India')}</span></div>
      ${festival.source ? `<a class="btn-link small" href="${escapeHtml(festival.source)}" target="_blank" rel="noopener">Official source ${icon('external-link')}</a>` : ''}
      <p class="tiny muted">Festival dates can change. Confirm on the official site before booking travel.</p>
    </article>
  `;
}

export function tripCard(trip, { compact = false } = {}) {
  const days = trip.days?.length || Math.max(1, nightsBetween(trip.startDate, trip.endDate) + 1);
  return `
    <article class="card trip-card card-hover">
      <div class="cover">
        <img src="${escapeHtml(imageFallback(trip.coverImage))}" alt="${escapeHtml(trip.title)}" loading="lazy" width="600" height="300">
        ${statusBadge(trip.dataSource === 'GEMINI' ? 'GEMINI' : 'DEMO', trip.dataSource === 'GEMINI' ? 'AI draft' : 'Planning draft')}
      </div>
      <div class="body">
        <div class="between" style="align-items:flex-start">
          <h3><a href="#/itinerary/${encodeURIComponent(trip.id)}">${escapeHtml(trip.title)}</a></h3>
          <span class="tag">${escapeHtml(trip.status || 'planning')}</span>
        </div>
        <div class="trip-meta">
          <span>${icon('calendar')} ${formatDateRange(trip.startDate, trip.endDate)}</span>
          <span>${icon('moon')} ${days} days</span>
          <span>${icon('users')} ${trip.travellers || 1}</span>
        </div>
        <div class="between">
          <span class="small muted">${icon('wallet')} ${trip.budget ? `${inr(trip.budget)} budget` : 'No budget set'}</span>
          ${trip.isPublic ? '<span class="tag teal">Shared</span>' : ''}
        </div>
        <div class="trip-actions">
          <a class="btn btn-sm btn-soft" href="#/itinerary/${encodeURIComponent(trip.id)}">${icon('map')}Open</a>
          <a class="btn btn-sm btn-ghost" href="#/itinerary/${encodeURIComponent(trip.id)}?tab=budget">${icon('chart-pie')}Budget</a>
          ${compact ? '' : `<button type="button" class="btn btn-sm btn-ghost" data-duplicate-trip="${escapeHtml(trip.id)}" title="Duplicate">${icon('copy')}</button>`}
        </div>
      </div>
    </article>
  `;
}

export function groupCard(group, { memberNames = [] } = {}) {
  return `
    <a class="card group-card card-hover" href="#/groups/${encodeURIComponent(group.id)}">
      ${group.coverImage ? `<div class="cover"><img src="${escapeHtml(group.coverImage)}" alt="${escapeHtml(group.name)}" loading="lazy"></div>` : ''}
      <div class="between" style="align-items:flex-start">
        <div>
          <h3 style="font-size:1.1rem">${escapeHtml(group.name)}</h3>
          <p class="small muted">${formatDateRange(group.startDate, group.endDate)}</p>
        </div>
        <span class="tag">${group.role || 'member'}</span>
      </div>
      <div class="between">
        <div class="member-stack" aria-label="${group.memberCount || group.members?.length || 1} members">
          ${(group.members || []).slice(0, 4).map((member) => `<span class="avatar" title="${escapeHtml(member.fullName || member.name || 'Traveller')}">${initials(member.fullName || member.name || 'T')}</span>`).join('')}
          ${(group.members?.length || 0) > 4 ? `<span class="avatar">+${group.members.length - 4}</span>` : ''}
        </div>
        <span class="small muted">${icon('message-circle')} ${group.voteCount ?? group.votes?.length ?? 0} votes</span>
      </div>
    </a>
  `;
}

export function experienceCard(activity) {
  const image = activity.image || null;
  return `
    <article class="card experience-card card-hover">
      <div class="experience-media">
        <img src="${escapeHtml(imageFallback(image))}" alt="${escapeHtml(activity.name)}" loading="lazy" width="480" height="300">
        ${statusBadge('CURATED', 'Curated')}
      </div>
      <div class="experience-body">
        <span class="tag teal">${escapeHtml(activity.category || 'Experience')}</span>
        <h3>${escapeHtml(activity.name)}</h3>
        <p class="desc">${escapeHtml(activity.description || '')}</p>
        <div class="row small muted">
          ${activity.destinationName ? `<span>${icon('map-pin')} ${escapeHtml(activity.destinationName)}</span>` : ''}
          ${activity.durationMin ? `<span>${icon('clock')} ${Math.round(activity.durationMin / 60)}h</span>` : ''}
        </div>
        <div class="experience-foot">
          <span class="small"><strong>${activity.priceFrom ? inr(activity.priceFrom) : 'Check locally'}</strong> <span class="muted tiny">est.</span></span>
          <span class="tag outline">Verify locally</span>
        </div>
      </div>
    </article>
  `;
}

export function foodCard(dish) {
  return `
    <article class="card food-card card-hover">
      <div class="food-top">
        <div>
          <span class="tag ${dish.type === 'non-veg' ? 'orange' : 'teal'}">${escapeHtml(dish.type === 'non-veg' ? 'Non-veg' : dish.type === 'vegan' ? 'Vegan' : 'Vegetarian')}</span>
          <h3 style="margin-top:8px">${escapeHtml(dish.name)}</h3>
        </div>
        <span class="icon-disc orange sm">${icon('utensils')}</span>
      </div>
      <div class="body">
        <p class="small muted">${escapeHtml(dish.description || '')}</p>
        <span class="where">${icon('map-pin')} ${escapeHtml(dish.where || dish.destinationName || 'Ask locally')}</span>
        <div class="between">
          <a class="btn-link small" href="#/destination/${encodeURIComponent(dish.destinationId)}">${escapeHtml(dish.destinationName || 'Explore')} guide ${icon('arrow-right')}</a>
          <span class="tiny muted">Curated tip</span>
        </div>
      </div>
    </article>
  `;
}
