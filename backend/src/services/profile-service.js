import { ApiError } from '../utils/http.js';
import { cleanText, stringArray, oneOf, decimalNumber, isoDate } from '../utils/validate.js';
import { DESTINATION_BY_ID, DESTINATION_SUMMARIES, HOTELS, CATEGORIES } from '../data/content.js';

const BUDGET_LEVELS = ['budget', 'mid', 'comfort'];
const PACES = ['slow', 'balanced', 'fast'];
const TRANSPORTS = ['train', 'flight', 'bus', 'cab', 'self-drive', 'any'];
const DIETARY = ['none', 'vegetarian', 'vegan', 'jain', 'halal', 'gluten-free'];

export class ProfileService {
  constructor({ db, user, authService, token }) {
    this.db = db;
    this.user = user;
    this.authService = authService;
    this.token = token;
    this.profileTable = 'users';
  }

  requireUser() {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
  }

  async get() {
    this.requireUser();
    const [prefs, notifications, savedDestinations, savedRoutes, savedHotels, trips] = await Promise.all([
      this.preferences(),
      this.db.list('notifications', { filters: { userId: this.user.id }, order: 'createdAt.desc', limit: 10 }),
      this.db.list('saved_destinations', { filters: { userId: this.user.id } }),
      this.db.list('saved_routes', { filters: { userId: this.user.id } }),
      this.db.list('saved_hotels', { filters: { userId: this.user.id } }),
      this.db.list('itineraries', { filters: { userId: this.user.id } })
    ]);
    return {
      user: { ...this.user, passwordHash: undefined },
      preferences: prefs,
      counts: {
        trips: trips.length,
        savedDestinations: savedDestinations.length,
        savedRoutes: savedRoutes.length,
        savedHotels: savedHotels.length,
        unreadNotifications: notifications.filter((row) => !row.readAt).length
      },
      notifications
    };
  }

  async updateProfile(input) {
    this.requireUser();
    const fullName = cleanText(input.fullName, { field: 'Full name', required: true, min: 2, max: 80 });
    const avatarUrl = input.avatarUrl ? cleanText(input.avatarUrl, { field: 'Avatar URL', max: 500 }) : null;
    if (avatarUrl && !/^https:\/\//.test(avatarUrl)) throw new ApiError(400, 'VALIDATION_ERROR', 'Avatar URL must use https.');
    const patch = { fullName, avatarUrl };
    await this.db.update(this.profileTable, this.user.id, patch);
    return { ...this.user, ...patch };
  }

  async preferences() {
    this.requireUser();
    const rows = await this.db.list('user_preferences', { filters: { userId: this.user.id }, limit: 1 });
    if (rows[0]) return rows[0];
    return {
      userId: this.user.id,
      preferredTransport: 'train',
      preferredAccommodation: 'homestay',
      budgetLevel: 'mid',
      travelPace: 'balanced',
      interests: [],
      dietary: 'none',
      currency: 'INR',
      defaults: true
    };
  }

  async updatePreferences(input) {
    this.requireUser();
    const current = await this.preferences();
    const interests = input.interests === undefined ? current.interests : stringArray(input.interests, { field: 'Interests', maxItems: 10, maxLength: 30 });
    const allowed = new Set(CATEGORIES.map((category) => category.id));
    const cleanInterests = interests.filter((interest) => allowed.has(interest));
    const patch = {
      preferredTransport: oneOf(input.preferredTransport ?? current.preferredTransport, TRANSPORTS, { field: 'Preferred transport' }),
      preferredAccommodation: cleanText(input.preferredAccommodation ?? current.preferredAccommodation, { field: 'Preferred stay', max: 40 }),
      budgetLevel: oneOf(input.budgetLevel ?? current.budgetLevel, BUDGET_LEVELS, { field: 'Budget level' }),
      travelPace: oneOf(input.travelPace ?? current.travelPace, PACES, { field: 'Travel pace' }),
      interests: cleanInterests,
      dietary: oneOf(input.dietary ?? current.dietary, DIETARY, { field: 'Dietary preference' }),
      currency: 'INR'
    };
    let row;
    if (current.defaults) {
      row = await this.db.create('user_preferences', { ...patch, userId: this.user.id });
    } else {
      row = await this.db.update('user_preferences', current.id, patch);
    }
    return row;
  }

  async listNotifications({ unreadOnly = false } = {}) {
    this.requireUser();
    let rows = await this.db.list('notifications', { filters: { userId: this.user.id }, order: 'createdAt.desc' });
    if (unreadOnly) rows = rows.filter((row) => !row.readAt);
    return { items: rows, unread: rows.filter((row) => !row.readAt).length };
  }

  async markNotification(id) {
    this.requireUser();
    const row = await this.db.getById('notifications', id);
    if (!row || row.userId !== this.user.id) throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
    return this.db.update('notifications', id, { readAt: new Date().toISOString() });
  }

  async markAllNotifications() {
    this.requireUser();
    const rows = await this.db.list('notifications', { filters: { userId: this.user.id } });
    for (const row of rows.filter((item) => !item.readAt)) {
      await this.db.update('notifications', row.id, { readAt: new Date().toISOString() });
    }
    return { updated: rows.filter((row) => !row.readAt).length };
  }

  async saved() {
    this.requireUser();
    const [destinations, routes, hotels] = await Promise.all([
      this.db.list('saved_destinations', { filters: { userId: this.user.id }, order: 'createdAt.desc' }),
      this.db.list('saved_routes', { filters: { userId: this.user.id }, order: 'createdAt.desc' }),
      this.db.list('saved_hotels', { filters: { userId: this.user.id }, order: 'createdAt.desc' })
    ]);
    return {
      destinations: destinations.map((row) => ({ ...row, destination: DESTINATION_SUMMARIES.find((d) => d.id === row.destinationId) || null })).filter((row) => row.destination),
      routes: routes,
      hotels: hotels.map((row) => ({ ...row, hotel: HOTELS.find((hotel) => hotel.id === row.hotelId) || null }))
    };
  }

  async saveDestination(input) {
    this.requireUser();
    const destinationId = cleanText(input.destinationId, { field: 'Destination', required: true, max: 60 });
    if (!DESTINATION_BY_ID[destinationId]) throw new ApiError(404, 'DESTINATION_NOT_FOUND', 'Destination not found.');
    const existing = await this.db.list('saved_destinations', { filters: { userId: this.user.id, destinationId } });
    if (existing.length) return existing[0];
    return this.db.create('saved_destinations', {
      userId: this.user.id,
      destinationId,
      note: cleanText(input.note, { field: 'Note', max: 300 })
    });
  }

  async removeSaved(table, id) {
    this.requireUser();
    const allowed = { destinations: 'saved_destinations', routes: 'saved_routes', hotels: 'saved_hotels' };
    const tableName = allowed[table];
    if (!tableName) throw new ApiError(400, 'VALIDATION_ERROR', 'Unknown saved collection.');
    let row = await this.db.getById(tableName, id);
    if (!row) {
      /* The UI may send the destination/hotel slug instead of the saved-row id. */
      const column = table === 'destinations' ? 'destinationId' : table === 'hotels' ? 'hotelId' : null;
      if (column) {
        const rows = await this.db.list(tableName, { filters: { userId: this.user.id, [column]: id }, limit: 1 });
        row = rows[0] || null;
      }
    }
    if (!row || row.userId !== this.user.id) throw new ApiError(404, 'NOT_FOUND', 'Saved item not found.');
    await this.db.remove(tableName, row.id);
    return { deleted: true };
  }

  async saveRoute(input) {
    this.requireUser();
    const origin = cleanText(input.origin, { field: 'Origin', required: true, max: 60 });
    const destination = cleanText(input.destination, { field: 'Destination', required: true, max: 60 });
    if (origin === destination) throw new ApiError(400, 'VALIDATION_ERROR', 'Origin and destination must differ.');
    return this.db.create('saved_routes', {
      userId: this.user.id,
      origin,
      destination,
      travelDate: input.travelDate ? isoDate(input.travelDate, { field: 'Travel date' }) : null,
      priority: cleanText(input.priority || 'balanced', { field: 'Priority', max: 20 }),
      mode: cleanText(input.mode || '', { field: 'Mode', max: 30 }),
      fare: decimalNumber(input.fare ?? null, { field: 'Fare', min: 0, max: 1000000, required: false, fallback: null }),
      durationMin: decimalNumber(input.durationMin ?? null, { field: 'Duration', min: 0, max: 100000, required: false, fallback: null }),
      note: cleanText(input.note, { field: 'Note', max: 300 })
    });
  }

  async saveHotel(input) {
    this.requireUser();
    const hotelId = cleanText(input.hotelId, { field: 'Hotel', required: true, max: 80 });
    const hotel = HOTELS.find((row) => row.id === hotelId);
    if (!hotel) throw new ApiError(404, 'HOTEL_NOT_FOUND', 'Stay not found.');
    const existing = await this.db.list('saved_hotels', { filters: { userId: this.user.id, hotelId } });
    if (existing.length) return existing[0];
    return this.db.create('saved_hotels', { userId: this.user.id, hotelId, note: cleanText(input.note, { field: 'Note', max: 300 }) });
  }

  async dashboard() {
    this.requireUser();
    const [trips, expenses, saved, groups, notifications, packing] = await Promise.all([
      this.db.list('itineraries', { filters: { userId: this.user.id }, order: 'startDate.asc' }),
      this.db.list('trip_expenses', { filters: { userId: this.user.id } }),
      this.saved(),
      this.db.list('group_members', { filters: { userId: this.user.id } }),
      this.db.list('notifications', { filters: { userId: this.user.id } }),
      this.db.list('packing_lists', { filters: { userId: this.user.id } })
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = trips.filter((trip) => trip.endDate >= today && trip.status !== 'cancelled');
    const next = upcoming[0] || null;
    const totalEstimated = expenses.filter((expense) => expense.kind === 'estimated').reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const totalActual = expenses.filter((expense) => expense.kind === 'actual').reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const months = [];
    for (let i = 5; i >= 0; i -= 1) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const key = date.toISOString().slice(0, 7);
      months.push({
        month: key,
        actual: expenses.filter((expense) => String(expense.expenseDate || expense.createdAt).slice(0, 7) === key && expense.kind === 'actual').reduce((sum, expense) => sum + Number(expense.amount || 0), 0)
      });
    }
    const daysToNext = next ? Math.max(0, Math.round((new Date(`${next.startDate}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / 86400000)) : null;
    return {
      user: this.user,
      stats: {
        totalTrips: trips.length,
        upcomingTrips: upcoming.length,
        completedTrips: trips.filter((trip) => trip.status === 'completed').length,
        plannedDays: trips.reduce((sum, trip) => sum + (Number(trip.dayCount) || trip.days?.length || 0), 0),
        estimatedSpend: Math.round(totalEstimated),
        actualSpend: Math.round(totalActual),
        savedDestinations: saved.destinations.length,
        groups: groups.length,
        unreadNotifications: notifications.filter((row) => !row.readAt).length,
        packingLists: packing.length,
        daysToNextTrip: daysToNext
      },
      nextTrip: next ? {
        ...next,
        daysToGo: daysToNext,
        plan: next.days || next.plan || []
      } : null,
      trips: trips.slice(0, 6).map((trip) => ({
        id: trip.id,
        title: trip.title,
        destinationName: trip.destinationName,
        startDate: trip.startDate,
        endDate: trip.endDate,
        status: trip.status,
        coverImage: trip.coverImage,
        budget: trip.budget,
        dayCount: Number(trip.dayCount) || (trip.days || trip.plan || []).length
      })),
      spendingChart: months,
      recentNotifications: notifications.filter((row) => !row.readAt).slice(0, 4),
      savedPreview: saved.destinations.slice(0, 3),
      dataNote: 'Dashboard totals come from your saved plans and manual expense entries, not live pricing.'
    };
  }

  async exportData() {
    this.requireUser();
    const tables = ['itineraries', 'trip_expenses', 'saved_routes', 'saved_destinations', 'saved_hotels', 'packing_lists', 'notifications', 'reviews', 'travel_journal', 'price_alerts'];
    const data = { exportedAt: new Date().toISOString(), user: { id: this.user.id, email: this.user.email, fullName: this.user.fullName }, preferences: await this.preferences(), tables: {} };
    for (const table of tables) {
      data.tables[table] = await this.db.list(table, { filters: { userId: this.user.id } });
    }
    data.tables.packing_items = [];
    for (const list of data.tables.packing_lists) {
      data.tables.packing_items.push(...await this.db.list('packing_items', { filters: { listId: list.id } }));
    }
    return data;
  }
}

export { BUDGET_LEVELS, PACES, TRANSPORTS, DIETARY };
