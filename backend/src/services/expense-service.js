import { ApiError } from '../utils/http.js';
import { cleanText, decimalNumber, isoDate, oneOf } from '../utils/validate.js';

const CATEGORIES = ['transport', 'accommodation', 'food', 'activities', 'shopping', 'health', 'misc'];
const KINDS = ['estimated', 'actual'];

function mapExpense(row) {
  return {
    ...row,
    amount: Number(row.amount) || 0,
    date: row.expenseDate || row.date
  };
}

export class ExpenseService {
  constructor({ db, user }) {
    this.db = db;
    this.user = user;
  }

  requireUser() {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to see trip expenses.');
  }

  async ownedTrip(tripId) {
    this.requireUser();
    const trip = await this.db.getById('itineraries', tripId);
    if (!trip) throw new ApiError(404, 'ITINERARY_NOT_FOUND', 'That trip was not found.');
    if (trip.userId !== this.user.id && this.user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this trip.');
    return trip;
  }

  normalize(input, { partial = false } = {}) {
    const category = oneOf(input.category, CATEGORIES, { field: 'Category' });
    const amount = decimalNumber(input.amount, { field: 'Amount', min: 0.01, max: 10_000_000 });
    return {
      category,
      description: cleanText(input.description, { field: 'Description', required: true, min: 2, max: 160 }),
      amount,
      currency: 'INR',
      expenseDate: isoDate(input.expenseDate || input.date || new Date().toISOString().slice(0, 10), { field: 'Expense date' }),
      kind: oneOf(input.kind || 'actual', KINDS, { field: 'Expense type', fallback: 'actual' }),
      paidBy: input.paidBy || this.user.id,
      splitWith: Array.isArray(input.splitWith) ? input.splitWith.slice(0, 20) : []
    };
  }

  async list(tripId) {
    await this.ownedTrip(tripId);
    const rows = await this.db.list('trip_expenses', { filters: { itineraryId: tripId }, order: 'expenseDate.desc' });
    return rows.map(mapExpense);
  }

  async create(tripId, input) {
    await this.ownedTrip(tripId);
    const row = this.db.isSupabase
      ? await this.db.create('trip_expenses', { ...this.normalize(input), userId: this.user.id, itineraryId: tripId })
      : await this.db.create('trip_expenses', { ...this.normalize(input), userId: this.user.id, itineraryId: tripId });
    return mapExpense(row);
  }

  async update(expenseId, input) {
    this.requireUser();
    const existing = await this.db.getById('trip_expenses', expenseId);
    if (!existing) throw new ApiError(404, 'EXPENSE_NOT_FOUND', 'That expense was not found.');
    if (existing.userId !== this.user.id && this.user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'You cannot edit this expense.');
    const patch = {};
    if (input.category !== undefined) patch.category = oneOf(input.category, CATEGORIES, { field: 'Category' });
    if (input.description !== undefined) patch.description = cleanText(input.description, { field: 'Description', required: true, max: 160 });
    if (input.amount !== undefined) patch.amount = decimalNumber(input.amount, { field: 'Amount', min: 0.01, max: 10_000_000 });
    if (input.expenseDate !== undefined || input.date !== undefined) patch.expenseDate = isoDate(input.expenseDate || input.date, { field: 'Expense date' });
    if (input.kind !== undefined) patch.kind = oneOf(input.kind, KINDS, { field: 'Expense type' });
    const row = await this.db.update('trip_expenses', expenseId, patch);
    return mapExpense(row);
  }

  async remove(expenseId) {
    this.requireUser();
    const existing = await this.db.getById('trip_expenses', expenseId);
    if (!existing) throw new ApiError(404, 'EXPENSE_NOT_FOUND', 'That expense was not found.');
    if (existing.userId !== this.user.id && this.user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'You cannot delete this expense.');
    await this.db.remove('trip_expenses', expenseId);
    return { deleted: true };
  }

  async summary(tripId) {
    const trip = await this.ownedTrip(tripId);
    const expenses = (await this.db.list('trip_expenses', { filters: { itineraryId: tripId } })).map(mapExpense);
    const estimated = expenses.filter((e) => e.kind === 'estimated').reduce((sum, e) => sum + e.amount, 0);
    const actual = expenses.filter((e) => e.kind === 'actual').reduce((sum, e) => sum + e.amount, 0);
    const byCategory = CATEGORIES.map((category) => {
      const rows = expenses.filter((e) => e.category === category);
      return {
        category,
        estimated: rows.filter((e) => e.kind === 'estimated').reduce((sum, e) => sum + e.amount, 0),
        actual: rows.filter((e) => e.kind === 'actual').reduce((sum, e) => sum + e.amount, 0),
        count: rows.length
      };
    }).filter((row) => row.estimated || row.actual);
    const budget = Number(trip.budget) || 0;
    const spent = actual || estimated;
    const days = trip.startDate && trip.endDate
      ? Math.max(1, Math.round((new Date(`${trip.endDate}T00:00:00Z`) - new Date(`${trip.startDate}T00:00:00Z`)) / 86400000) + 1)
      : 1;
    const travellers = Number(trip.travellers) || 1;
    return {
      tripId,
      tripTitle: trip.title,
      currency: 'INR',
      budget,
      estimated,
      actual,
      committed: estimated + actual,
      remaining: budget ? budget - (estimated + actual) : null,
      utilisation: budget ? Math.round(((estimated + actual) / budget) * 100) : null,
      byCategory,
      perTraveller: Math.round((estimated + actual) / travellers),
      perDay: Math.round((estimated + actual) / days),
      chart: {
        labels: byCategory.map((row) => row.category),
        estimated: byCategory.map((row) => row.estimated),
        actual: byCategory.map((row) => row.actual)
      },
      note: 'Estimated and actual entries are kept separate. No live prices are fetched.',
      expenses
    };
  }
}

export { CATEGORIES as EXPENSE_CATEGORIES };
