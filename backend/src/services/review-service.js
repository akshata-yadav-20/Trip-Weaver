import { ApiError } from '../utils/http.js';
import { cleanText, cleanMultiline, intNumber, isoDate, oneOf } from '../utils/validate.js';
import { DESTINATION_BY_ID } from '../data/content.js';

const TRIP_TYPES = ['solo', 'couple', 'family', 'friends', 'business', 'other'];
const SORTS = ['recent', 'rating-desc', 'rating-asc'];

export class ReviewService {
  constructor({ db, user, baseDataStore = null }) {
    this.db = db;
    this.user = user;
    this.profileTable = 'users';
    this.adminDb = db.isSupabase && baseDataStore ? baseDataStore.publicStore() : db;
  }

  async authorName(userId) {
    try {
      const rows = await this.adminDb.list(this.profileTable, { filters: { id: userId }, limit: 1 });
      return rows[0]?.fullName || 'Traveller';
    } catch {
      return 'Traveller';
    }
  }

  async listForDestination(destinationId, query = {}) {
    if (!DESTINATION_BY_ID[destinationId]) throw new ApiError(404, 'DESTINATION_NOT_FOUND', 'Destination not found.');
    let rows = await this.db.list('reviews', { filters: { destinationId, status: 'published' } });
    if (query.rating) rows = rows.filter((row) => Number(row.rating) === Number(query.rating));
    if (query.tripType) rows = rows.filter((row) => row.tripType === query.tripType);
    const sort = query.sort || 'recent';
    if (sorts[sort]) rows.sort(sorts[sort]);
    const withAuthors = await Promise.all(rows.map(async (row) => ({
      ...row,
      authorName: row.authorName || await this.authorName(row.userId),
      isMine: row.userId === this.user?.id,
      overall: Number(row.rating)
    })));
    const count = withAuthors.length;
    const average = count ? Math.round((withAuthors.reduce((sum, row) => sum + Number(row.rating), 0) / count) * 10) / 10 : null;
    const distribution = [5, 4, 3, 2, 1].map((rating) => ({ rating, count: withAuthors.filter((row) => Number(row.rating) === rating).length }));
    return {
      items: withAuthors,
      summary: { count, average, distribution },
      note: count ? 'Reviews are written by TripWeaver users. They are opinions, not verified purchases.' : 'No traveller reviews yet. Be the first to add one.'
    };
  }

  async mine() {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to see your reviews.');
    const rows = await this.db.list('reviews', { filters: { userId: this.user.id }, order: 'createdAt.desc' });
    return rows.map((row) => ({ ...row, destinationName: DESTINATION_BY_ID[row.destinationId]?.name || row.destinationName }));
  }

  normalize(input) {
    const destinationId = input.destinationId;
    const destination = DESTINATION_BY_ID[destinationId];
    if (!destination) throw new ApiError(400, 'VALIDATION_ERROR', 'Choose a destination for the review.');
    return {
      destinationId,
      destinationName: destination.name,
      rating: intNumber(input.rating, { field: 'Rating', min: 1, max: 5 }),
      title: cleanText(input.title, { field: 'Review title', required: true, min: 3, max: 120 }),
      body: cleanMultiline(input.body, { field: 'Review', required: true, max: 3000 }),
      tripType: oneOf(input.tripType || 'other', TRIP_TYPES, { field: 'Trip type', fallback: 'other' }),
      visitDate: input.visitDate ? isoDate(input.visitDate, { field: 'Visit date' }) : null,
      status: 'published'
    };
  }

  async create(input) {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to write a review.');
    const data = this.normalize(input);
    const existing = await this.db.list('reviews', { filters: { destinationId: data.destinationId, userId: this.user.id } });
    if (existing.length) throw new ApiError(409, 'REVIEW_EXISTS', 'You already reviewed this destination. Edit your existing review instead.');
    const row = await this.db.create('reviews', { ...data, userId: this.user.id, authorName: this.user.fullName || 'Traveller', helpfulCount: 0 });
    return { review: row, summary: (await this.listForDestination(data.destinationId)).summary };
  }

  async update(id, input) {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to edit a review.');
    const existing = await this.db.getById('reviews', id);
    if (!existing) throw new ApiError(404, 'REVIEW_NOT_FOUND', 'Review not found.');
    if (existing.userId !== this.user.id && this.user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'You cannot edit this review.');
    const data = this.normalize({ ...existing, ...input, destinationId: existing.destinationId });
    const row = await this.db.update('reviews', id, data);
    return { review: row, summary: (await this.listForDestination(existing.destinationId)).summary };
  }

  async remove(id) {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to delete a review.');
    const existing = await this.db.getById('reviews', id);
    if (!existing) throw new ApiError(404, 'REVIEW_NOT_FOUND', 'Review not found.');
    if (existing.userId !== this.user.id && this.user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'You cannot delete this review.');
    await this.db.removeWhere('review_helpful', { reviewId: id });
    await this.db.remove('reviews', id);
    return { deleted: true };
  }

  async toggleHelpful(id) {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to mark a review helpful.');
    const review = await this.db.getById('reviews', id);
    if (!review) throw new ApiError(404, 'REVIEW_NOT_FOUND', 'Review not found.');
    const existing = await this.db.list('review_helpful', { filters: { reviewId: id, userId: this.user.id } });
    let helpful;
    if (existing.length) {
      await this.db.remove('review_helpful', existing[0].id);
      helpful = false;
    } else {
      await this.db.create('review_helpful', { reviewId: id, userId: this.user.id });
      helpful = true;
    }
    const count = (await this.db.list('review_helpful', { filters: { reviewId: id } })).length;
    await this.adminDb.update('reviews', id, { helpfulCount: count });
    return { helpful, helpfulCount: count };
  }
}

const sorts = {
  recent: (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)),
  'rating-desc': (a, b) => Number(b.rating) - Number(a.rating) || String(b.createdAt).localeCompare(String(a.createdAt)),
  'rating-asc': (a, b) => Number(a.rating) - Number(b.rating) || String(b.createdAt).localeCompare(String(a.createdAt))
};

export { TRIP_TYPES as REVIEW_TRIP_TYPES };
