import {
  CITIES, CATEGORIES, STATES, DESTINATIONS, DESTINATION_SUMMARIES, DESTINATION_BY_ID,
  HOTELS, RESTAURANTS, ACTIVITIES, ATTRACTIONS, FESTIVALS, FESTIVAL_CATEGORIES,
  EMERGENCY_RESOURCES, SAFETY_GUIDANCE, BOOKING_PARTNERS, TRANSPORT_PROVIDERS,
  RAIL_CORRIDORS, PACKING_TEMPLATES, TRIP_PURPOSES
} from '../data/content.js';
import { haversineKm } from '../algorithms/geo.js';
import { citySuggestions } from '../algorithms/route-engine.js';

const BUDGET_ORDER = { budget: 0, mid: 1, comfort: 2 };
const CATEGORY_IMAGE_DESTINATIONS = {
  mountains: 'munnar',
  beaches: 'goa',
  historical: 'agra',
  religious: 'amritsar',
  adventure: 'manali',
  wildlife: 'jimcorbett',
  waterfalls: 'shillong',
  cultural: 'jaipur'
};
const SORTERS = {
  featured: (a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name),
  name: (a, b) => a.name.localeCompare(b.name),
  budget: (a, b) => a.dailyBudget.budget - b.dailyBudget.budget,
  days: (a, b) => a.recommendedDays[0] - b.recommendedDays[0]
};

const searchable = (destination) =>
  `${destination.name} ${destination.stateName} ${destination.tagline} ${destination.overview} ${destination.categories.join(' ')}`.toLowerCase();

export class ContentService {
  constructor() {
    this.destinations = DESTINATION_SUMMARIES;
    this.detail = DESTINATION_BY_ID;
    this.hotels = HOTELS;
    this.restaurants = RESTAURANTS;
    this.activities = ACTIVITIES;
    this.attractions = ATTRACTIONS;
  }

  listDestinations(query = {}) {
    const q = String(query.q || '').trim().toLowerCase();
    const stateId = query.stateId || query.state || '';
    const category = query.category || '';
    const budget = query.budget || '';
    const region = query.region || '';
    const sort = query.sort || 'featured';
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(query.limit) || 12));
    let rows = [...this.destinations];

    if (q) rows = rows.filter((d) => searchable(d).includes(q));
    if (stateId) rows = rows.filter((d) => d.stateId === stateId);
    if (category) rows = rows.filter((d) => d.categories.includes(category));
    if (region) rows = rows.filter((d) => d.region === region);
    if (query.featured === true || query.featured === 'true') rows = rows.filter((d) => d.featured);
    if (query.trending === true || query.trending === 'true') rows = rows.filter((d) => d.trending);
    if (query.weekend === true || query.weekend === 'true') rows = rows.filter((d) => d.weekend);
    if (query.offbeat === true || query.offbeat === 'true') rows = rows.filter((d) => d.offbeat);
    if (query.hiddenGems === true || query.hiddenGems === 'true') rows = rows.filter((d) => d.categories.includes('hidden-gems'));
    if (query.budgetFriendly === true || query.budgetFriendly === 'true') rows = rows.filter((d) => d.budgetFriendly);
    if (query.maxDailyBudget) rows = rows.filter((d) => d.dailyBudget.mid <= Number(query.maxDailyBudget));
    if (budget) {
      const max = budget === 'budget' ? 2500 : budget === 'mid' ? 6000 : Infinity;
      rows = rows.filter((d) => d.dailyBudget.mid <= max);
    }
    if (query.q && !rows.length) {
      const fuzzy = this.destinations.filter((d) => d.attractions?.some((a) => a.name.toLowerCase().includes(q)));
      rows = fuzzy;
    }
    if (query.lat && query.lng) {
      const point = { lat: Number(query.lat), lng: Number(query.lng) };
      rows = rows.map((d) => ({ ...d, distanceKm: Math.round(haversineKm(point, d)) }));
      if (query.nearby === 'true') rows.sort((a, b) => a.distanceKm - b.distanceKm);
    }
    if (query.season) {
      const month = Number(query.season);
      rows = rows.filter((d) => d.bestMonths?.includes(month));
      if (query.seasonalOnly === true || query.seasonalOnly === 'true') {
        // already filtered
      }
    }
    rows.sort(SORTERS[sort] || SORTERS.featured);
    if (query.nearby === 'true' && query.lat) rows.sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0));
    const total = rows.length;
    const items = rows.slice((page - 1) * limit, page * limit);
    return { items, page, limit, total, pages: Math.ceil(total / limit) || 1, facets: this.facets(rows) };
  }

  facets(rows) {
    const countBy = (getter) => {
      const map = new Map();
      for (const row of rows) {
        const values = getter(row);
        for (const value of Array.isArray(values) ? values : [values]) {
          if (!value) continue;
          map.set(value, (map.get(value) || 0) + 1);
        }
      }
      return [...map.entries()].map(([id, count]) => ({ id, count }));
    };
    return {
      categories: countBy((d) => d.categories),
      states: countBy((d) => d.stateId),
      budget: countBy((d) => (d.dailyBudget.mid <= 2500 ? 'budget' : d.dailyBudget.mid <= 6000 ? 'mid' : 'comfort'))
    };
  }

  getDestination(id) {
    return this.detail[id] || null;
  }

  getDestinationDetail(id) {
    const destination = this.getDestination(id);
    if (!destination) return null;
    return {
      ...destination,
      attractions: {
        popular: destination.attractions.filter((a) => !a.hidden),
        hidden: destination.attractions.filter((a) => a.hidden)
      },
      placesToEat: this.restaurants.filter((r) => r.destinationId === id),
      stays: this.hotels.filter((h) => h.destinationId === id),
      experiences: this.activities.filter((a) => a.destinationId === id),
      imageCredits: destination.images,
      dataStatus: 'CURATED',
      contentNote: 'Destination content is editorially curated. Entry fees, timings and openings change; verify with official sources.'
    };
  }

  getAttractions(query = {}) {
    let rows = this.attractions;
    if (query.destinationId) rows = rows.filter((a) => a.destinationId === query.destinationId);
    if (query.category) rows = rows.filter((a) => a.category === query.category);
    if (query.hidden === 'true' || query.hidden === true) rows = rows.filter((a) => a.hidden);
    if (query.q) {
      const q = String(query.q).toLowerCase();
      rows = rows.filter((a) => `${a.name} ${a.description} ${a.destinationName}`.toLowerCase().includes(q));
    }
    return rows;
  }

  getHotels(query = {}) {
    let rows = [...this.hotels];
    if (query.destinationId) rows = rows.filter((h) => h.destinationId === query.destinationId);
    if (query.type) rows = rows.filter((h) => h.type.toLowerCase().includes(String(query.type).toLowerCase()));
    if (query.q) {
      const q = String(query.q).toLowerCase();
      rows = rows.filter((h) => `${h.name} ${h.destinationName} ${h.type}`.toLowerCase().includes(q));
    }
    if (query.minPrice) rows = rows.filter((h) => h.priceFrom >= Number(query.minPrice));
    if (query.maxPrice) rows = rows.filter((h) => h.priceFrom <= Number(query.maxPrice));
    if (query.amenities) {
      const list = String(query.amenities).split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
      rows = rows.filter((h) => list.every((amenity) => h.amenities.some((a) => a.toLowerCase().includes(amenity))));
    }
    if (query.destinationName) {
      const q = String(query.destinationName).toLowerCase();
      rows = rows.filter((h) => h.destinationName.toLowerCase().includes(q));
    }
    if (query.sort === 'price-asc') rows.sort((a, b) => a.priceFrom - b.priceFrom);
    else if (query.sort === 'price-desc') rows.sort((a, b) => b.priceFrom - a.priceFrom);
    else if (query.sort === 'destination') rows.sort((a, b) => a.destinationName.localeCompare(b.destinationName));
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(query.limit) || 12));
    const total = rows.length;
    return { items: rows.slice((page - 1) * limit, page * limit), total, page, limit, pages: Math.ceil(total / limit) || 1 };
  }

  getHotel(id) {
    const hotel = this.hotels.find((h) => h.id === id);
    if (!hotel) return null;
    const destination = this.getDestination(hotel.destinationId);
    return {
      ...hotel,
      destination,
      nearbyAttractions: destination?.attractions.slice(0, 4) || [],
      note: 'Demonstration stay style — not a live property, price or availability listing. Search live stays on a booking partner.'
    };
  }

  getRestaurants(query = {}) {
    let rows = [...this.restaurants];
    if (query.destinationId) rows = rows.filter((r) => r.destinationId === query.destinationId);
    if (query.veg === 'true' || query.veg === true) rows = rows.filter((r) => r.type === 'veg' || r.type === 'both');
    if (query.q) {
      const q = String(query.q).toLowerCase();
      rows = rows.filter((r) => `${r.name} ${r.specialty} ${r.cuisine} ${r.destinationName}`.toLowerCase().includes(q));
    }
    return rows;
  }

  getActivities(query = {}) {
    let rows = [...this.activities];
    if (query.destinationId) rows = rows.filter((a) => a.destinationId === query.destinationId);
    if (query.category) rows = rows.filter((a) => a.category === query.category);
    if (query.q) {
      const q = String(query.q).toLowerCase();
      rows = rows.filter((a) => `${a.name} ${a.description} ${a.destinationName}`.toLowerCase().includes(q));
    }
    return rows;
  }

  getCategories() {
    return CATEGORIES.map((category) => {
      const preferred = DESTINATION_BY_ID[CATEGORY_IMAGE_DESTINATIONS[category.id]];
      const destination = preferred?.categories?.includes(category.id)
        ? preferred
        : this.destinations.find((d) => d.categories.includes(category.id));
      return {
        ...category,
        count: this.destinations.filter((d) => d.categories.includes(category.id)).length,
        image: destination?.heroImage || null,
        imageCredit: destination?.heroImageCredit || null
      };
    });
  }

  getStates() {
    return STATES.map((state) => ({
      ...state,
      destinationCount: this.destinations.filter((d) => d.stateId === state.id).length,
      image: this.destinations.find((d) => d.stateId === state.id)?.heroImage || null
    })).filter((s) => s.destinationCount > 0);
  }

  getCities(query = '') {
    const suggestions = citySuggestions(query, 12);
    return suggestions;
  }

  getFestivals(query = {}) {
    let rows = [...FESTIVALS];
    if (query.month) rows = rows.filter((f) => f.month === Number(query.month));
    if (query.category) rows = rows.filter((f) => f.category === query.category);
    if (query.verified === 'true') rows = rows.filter((f) => f.verified);
    if (query.state) {
      const state = STATES.find((s) => s.id === query.state);
      if (state) rows = rows.filter((f) => f.scope.toLowerCase().includes(state.name.toLowerCase()) || f.scope === 'National');
    }
    rows.sort((a, b) => a.month - b.month || a.name.localeCompare(b.name));
    return {
      items: rows,
      categories: FESTIVAL_CATEGORIES,
      note: 'Only fixed official dates are marked verified. Lunar and seasonal festivals are shown as windows; confirm dates with the official organiser.'
    };
  }

  getFood(query = {}) {
    const destinationId = query.destinationId;
    const destinations = destinationId ? [this.detail[destinationId]].filter(Boolean) : this.destinations;
    const items = destinations.flatMap((d) => this.detail[d.id].foods.map((food) => ({
      ...food,
      destinationId: d.id,
      destinationName: d.name,
      image: this.detail[d.id].images[0]?.url,
      restaurants: this.restaurants.filter((r) => r.destinationId === d.id && r.specialty === food.name).map((r) => r.name)
    })));
    let filtered = items;
    if (query.type) filtered = filtered.filter((f) => f.type === query.type || f.type === 'both');
    if (query.q) {
      const q = String(query.q).toLowerCase();
      filtered = filtered.filter((f) => `${f.name} ${f.description} ${f.destinationName}`.toLowerCase().includes(q));
    }
    return filtered;
  }

  getSafety() {
    return {
      emergency: EMERGENCY_RESOURCES,
      guidance: SAFETY_GUIDANCE,
      note: 'Emergency numbers are national public services; local police and hospital availability is not guaranteed. Updates are manually curated.',
      updatedAt: '2026-12-01'
    };
  }

  meta() {
    return {
      categories: this.getCategories(),
      purposes: TRIP_PURPOSES,
      partners: BOOKING_PARTNERS.filter((p) => p.enabled).map((p) => ({
        id: p.id, name: p.name, category: p.category, prefill: p.prefill, note: p.note, supportedParams: p.supportedParams
      })),
      transportProviders: TRANSPORT_PROVIDERS,
      packingTemplates: PACKING_TEMPLATES,
      railCorridorCount: RAIL_CORRIDORS.length,
      dataStatuses: ['LIVE_VERIFIED', 'SCHEDULED', 'ESTIMATED', 'DEMO'],
      dataStatusNotes: {
        LIVE_VERIFIED: 'Fetched live from an official provider during this session (for example weather).',
        SCHEDULED: 'Published schedule data; may change. Not necessarily live availability.',
        ESTIMATED: 'Calculated or derived from assumptions and editable inputs.',
        DEMO: 'Illustrative demonstration data, not a live market feed.'
      }
    };
  }

  searchPlaces(query) {
    const q = String(query || '').trim().toLowerCase();
    const places = this.destinations
      .filter((d) => !q || `${d.name} ${d.stateName} ${d.tagline}`.toLowerCase().includes(q))
      .slice(0, 6)
      .map((d) => {
        const city = CITIES.find((item) => item.id === d.cityId);
        return {
          type: 'destination',
          id: d.id,
          label: d.name,
          sublabel: `${d.stateName} · Destination`,
          destinationId: d.id,
          lat: city?.lat ?? null,
          lng: city?.lng ?? null
        };
      });
    const cities = citySuggestions(query, 6);
    return [...places, ...cities].slice(0, 10);
  }
}
