import { ApiError } from '../utils/http.js';
import { cleanText, cleanMultiline, isoDate, intNumber, decimalNumber, oneOf } from '../utils/validate.js';
import { generateToken, randomId } from '../utils/crypto.js';
import { DESTINATION_BY_ID } from '../data/content.js';

const STATUSES = ['planning', 'booked', 'completed', 'cancelled'];
const SLOTS = ['morning', 'afternoon', 'evening', 'night'];

const daysBetween = (start, end) => {
  const a = new Date(`${start}T00:00:00Z`).getTime();
  const b = new Date(`${end}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000) + 1;
};

const addDays = (iso, offset) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
};

function normalizeActivity(input, index, dayDate) {
  const timeSlot = SLOTS.includes(input.timeSlot) ? input.timeSlot : 'morning';
  const startTime = /^\d{2}:\d{2}$/.test(String(input.startTime || '')) ? input.startTime : ['08:30', '13:00', '17:30', '20:30'][index % 4];
  return {
    id: input.id && /^[0-9a-f-]{20,}$/i.test(input.id) ? input.id : randomId(),
    timeSlot,
    startTime,
    title: cleanText(input.title, { field: 'Activity title', required: true, min: 2, max: 140 }),
    description: cleanMultiline(input.description, { field: 'Activity description', max: 800 }),
    category: cleanText(input.category || 'sightseeing', { field: 'Activity category', max: 40 }),
    durationMin: intNumber(input.durationMin ?? 90, { field: 'Activity duration', min: 10, max: 720 }),
    estCost: decimalNumber(input.estCost ?? 0, { field: 'Activity cost', min: 0, max: 500000 }),
    lat: input.lat === null || input.lat === undefined ? null : decimalNumber(input.lat, { field: 'Latitude', min: -90, max: 90 }),
    lng: input.lng === null || input.lng === undefined ? null : decimalNumber(input.lng, { field: 'Longitude', min: -180, max: 180 }),
    isLocked: Boolean(input.isLocked),
    sortOrder: index,
    source: cleanText(input.source || 'USER', { field: 'Activity source', max: 40 }),
    date: dayDate
  };
}

function normalizeDay(input, index, startDate, endDate) {
  const dayNumber = index + 1;
  const date = input.date ? isoDate(input.date, { field: `Day ${dayNumber} date` }) : addDays(startDate, index);
  if (date < startDate || date > endDate) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Day ${dayNumber} date must fall inside the trip dates.`);
  }
  const activities = Array.isArray(input.activities)
    ? input.activities.slice(0, 14).map((activity, activityIndex) => normalizeActivity(activity, activityIndex, date))
    : [];
  return {
    id: input.id || randomId(),
    dayNumber,
    date,
    title: cleanText(input.title || `Day ${dayNumber}`, { field: `Day ${dayNumber} title`, max: 140 }),
    notes: cleanMultiline(input.notes, { field: `Day ${dayNumber} notes`, max: 1200 }),
    estimatedCost: activities.reduce((sum, activity) => sum + (activity.estCost || 0), 0),
    activities
  };
}

function publicItinerary(row) {
  if (!row) return null;
  const rawDays = Array.isArray(row.days) ? row.days : Array.isArray(row.plan) ? row.plan : [];
  const { plan, passwordHash, ...safe } = row;
  return {
    ...safe,
    days: rawDays,
    shareUrl: row.shareToken ? `#/shared/${row.shareToken}` : null,
    activityCount: rawDays.reduce((sum, day) => sum + (day.activities?.length || 0), 0)
  };
}

export class ItineraryService {
  constructor({ db, baseDataStore, user }) {
    this.db = db;
    this.baseDataStore = baseDataStore;
    this.user = user;
  }

  async ensureOwned(id) {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
    const row = await this.db.getById('itineraries', id);
    if (!row) throw new ApiError(404, 'ITINERARY_NOT_FOUND', 'That itinerary was not found.');
    if (row.userId !== this.user.id && this.user.role !== 'admin') {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this itinerary.');
    }
    return row;
  }

  validateBase(input, existing = {}) {
    const destinationId = input.destinationId ?? existing.destinationId;
    const destination = destinationId ? DESTINATION_BY_ID[destinationId] : null;
    if (destinationId && !destination) throw new ApiError(400, 'VALIDATION_ERROR', 'Choose a known destination.');
    const startDate = isoDate(input.startDate ?? existing.startDate, { field: 'Start date' });
    const endDate = isoDate(input.endDate ?? existing.endDate, { field: 'End date' });
    if (endDate < startDate) throw new ApiError(400, 'VALIDATION_ERROR', 'End date must be on or after the start date.');
    const length = daysBetween(startDate, endDate);
    if (length > 30) throw new ApiError(400, 'VALIDATION_ERROR', 'Trips are limited to 30 days in this planner.');
    const travellers = intNumber(input.travellers ?? existing.travellers ?? 1, { field: 'Travellers', min: 1, max: 20 });
    const budget = decimalNumber(input.budget ?? existing.budget ?? 0, { field: 'Budget', min: 0, max: 50_000_000, required: false, fallback: 0 });
    const status = oneOf(input.status ?? existing.status ?? 'planning', STATUSES, { field: 'Status', fallback: 'planning' });
    const title = cleanText(input.title ?? existing.title, { field: 'Trip title', required: true, min: 3, max: 120 });
    const originCityId = input.originCity ?? existing.originCity ?? null;
    return {
      title,
      destinationId: destinationId || null,
      destinationName: destination?.name || existing.destinationName || null,
      originCity: originCityId,
      startDate,
      endDate,
      travellers,
      budget,
      currency: 'INR',
      status,
      coverImage: destination?.heroImage || existing.coverImage || null,
      dataSource: cleanText(input.dataSource ?? existing.dataSource ?? 'USER', { field: 'Data source', max: 40 }),
      notes: cleanMultiline(input.notes ?? existing.notes, { field: 'Notes', max: 3000 }),
      isPublic: Boolean(input.isPublic ?? existing.isPublic ?? false),
      length
    };
  }

  async list() {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
    const filters = this.user.role === 'admin' && this.user.adminView ? {} : { userId: this.user.id };
    const rows = await this.db.list('itineraries', { filters, order: 'startDate.asc' });
    return rows.map(publicItinerary);
  }

  async get(id) {
    const row = await this.ensureOwned(id);
    return publicItinerary(row);
  }

  async create(input) {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
    const base = this.validateBase(input);
    const days = Array.isArray(input.days)
      ? input.days.slice(0, base.length).map((day, index) => normalizeDay(day, index, base.startDate, base.endDate))
      : [];
    const { length, ...fields } = base;
    const payload = {
      ...fields,
      userId: this.user.id,
      dayCount: days.length || length,
      [this.db.isSupabase ? 'plan' : 'days']: days
    };
    const row = await this.db.create('itineraries', payload);
    return publicItinerary(row);
  }

  async update(id, input) {
    const existing = await this.ensureOwned(id);
    const base = this.validateBase({ ...input, title: input.title ?? existing.title }, existing);
    const days = Array.isArray(input.days)
      ? input.days.slice(0, base.length).map((day, index) => normalizeDay(day, index, base.startDate, base.endDate))
      : undefined;
    const { length, ...fields } = base;
    const patch = {
      ...fields,
      dayCount: days ? days.length : existing.dayCount || existing.days?.length || length,
      ...(days ? { [this.db.isSupabase ? 'plan' : 'days']: days } : {}),
      ...(input.status ? { completedAt: input.status === 'completed' ? new Date().toISOString() : null } : {})
    };
    const row = await this.db.update('itineraries', id, patch);
    return publicItinerary(row);
  }

  async remove(id) {
    await this.ensureOwned(id);
    await this.db.removeWhere('trip_expenses', { itineraryId: id });
    await this.db.remove('itineraries', id);
    return { deleted: true };
  }

  async duplicate(id) {
    const existing = await this.ensureOwned(id);
    const copy = publicItinerary(existing);
    const base = this.validateBase({ ...copy, title: `${copy.title} (copy)`.slice(0, 120), status: 'planning', startDate: copy.startDate, endDate: copy.endDate });
    const { length, ...fields } = base;
    const row = await this.db.create('itineraries', {
      ...fields,
      userId: this.user.id,
      dayCount: length,
      shareToken: null,
      isPublic: false,
      [this.db.isSupabase ? 'plan' : 'days']: copy.days.map((day) => ({
        ...day,
        id: randomId(),
        activities: (day.activities || []).map((activity) => ({ ...activity, id: randomId() }))
      }))
    });
    return publicItinerary(row);
  }

  async share(id, { enabled = true } = {}) {
    const existing = await this.ensureOwned(id);
    if (!enabled) {
      await this.db.update('itineraries', id, { isPublic: false });
      return { shared: false, shareToken: existing.shareToken || null };
    }
    const token = existing.shareToken || generateToken(18);
    await this.db.update('itineraries', id, { shareToken: token, isPublic: true });
    return { shared: true, shareToken: token, shareUrl: `#/shared/${token}` };
  }

  async getPublic(token) {
    if (!token || String(token).length < 12) throw new ApiError(404, 'NOT_FOUND', 'Shared itinerary not found.');
    let row;
    if (this.db?.isSupabase) {
      const rows = await this.baseDataStore.publicStore().list('itineraries', { filters: { shareToken: token, isPublic: true }, limit: 1 });
      row = rows[0] || null;
    } else {
      const rows = await this.db.list('itineraries', { filters: { shareToken: token, isPublic: true }, limit: 1 });
      row = rows[0] || null;
    }
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'This shared itinerary is no longer available.');
    const itinerary = publicItinerary(row);
    return {
      itinerary,
      ownerName: 'A TripWeaver traveller',
      note: 'Shared read-only itinerary. Costs and timings are planning estimates, not bookings.'
    };
  }

  async calendar(id) {
    const trip = await this.get(id);
    return this.buildIcs(trip);
  }

  buildIcs(trip) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const escape = (text) => String(text || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
    const local = (date, minutes) => {
      const normalized = ((minutes % 1440) + 1440) % 1440;
      const dayOffset = Math.floor(minutes / 1440);
      const [y, m, d] = date.split('-').map(Number);
      const shifted = new Date(Date.UTC(y, m - 1, d + dayOffset)).toISOString().slice(0, 10);
      return `${shifted.replace(/-/g, '')}T${String(Math.floor(normalized / 60)).padStart(2, '0')}${String(normalized % 60).padStart(2, '0')}00`;
    };
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TripWeaver India//Trip Planner//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'
    ];
    for (const day of trip.days || []) {
      for (const activity of day.activities || []) {
        if (!activity.startTime) continue;
        const [hours, minutes] = String(activity.startTime).split(':').map(Number);
        const startMin = hours * 60 + minutes;
        const start = local(day.date, startMin);
        const end = local(day.date, startMin + (Number(activity.durationMin) || 90));
        lines.push(
          'BEGIN:VEVENT',
          `UID:${activity.id || randomId()}@tripweaver`,
          `DTSTAMP:${stamp}`,
          `DTSTART;TZID=Asia/Kolkata:${start}`,
          `DTEND;TZID=Asia/Kolkata:${end}`,
          `SUMMARY:${escape(activity.title)}`,
          `DESCRIPTION:${escape(`${activity.description || ''}\nEstimated cost: ₹${activity.estCost || 0}. Planning estimate, not a booking.`)}`,
          `LOCATION:${escape(activity.location || trip.destinationName || '')}`,
          'END:VEVENT'
        );
      }
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
}

export { publicItinerary, normalizeDay, daysBetween };
