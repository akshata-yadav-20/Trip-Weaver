import { ApiError } from '../utils/http.js';
import { cleanText, safeUrl, decimalNumber, isoDate, oneOf, intNumber } from '../utils/validate.js';
import { BOOKING_PARTNERS, DESTINATION_BY_ID, HOTELS } from '../data/content.js';

const ENTITY_TYPES = ['hotel', 'train', 'flight', 'bus', 'activity', 'package'];

function partnerOrThrow(partnerId) {
  const partner = BOOKING_PARTNERS.find((item) => item.id === partnerId && item.enabled);
  if (!partner) throw new ApiError(404, 'PARTNER_NOT_FOUND', 'That booking partner is not available.');
  return partner;
}

function safeParam(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
}

export class BookingService {
  constructor({ db, user }) {
    this.db = db;
    this.user = user;
  }

  partners() {
    return BOOKING_PARTNERS.filter((partner) => partner.enabled).map((partner) => ({
      id: partner.id,
      name: partner.name,
      category: partner.category,
      prefill: partner.prefill,
      supportedParams: partner.supportedParams,
      baseUrl: partner.baseUrl,
      note: partner.note,
      isExternal: true
    }));
  }

  buildUrl(partnerId, params = {}) {
    const partner = partnerOrThrow(partnerId);
    let url = partner.urlTemplate || partner.baseUrl;
    for (const [key, value] of Object.entries(params)) {
      if (!partner.supportedParams.includes(key)) continue;
      url = url.replaceAll(`{${key}}`, encodeURIComponent(safeParam(value)));
    }
    url = url.replace(/\{([a-zA-Z]+)\}/g, '');
    try {
      const parsed = new URL(url);
      if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error('bad protocol');
      if (partner.id === 'google-maps' && !/^https:\/\/(www\.)?google\.com$/i.test(parsed.hostname)) throw new Error('bad host');
      return parsed.toString();
    } catch {
      return partner.baseUrl;
    }
  }

  async redirect(input, requestMeta = {}) {
    const partner = partnerOrThrow(input.partnerId);
    const params = {};
    for (const key of partner.supportedParams) {
      if (input[key] !== undefined) params[key] = input[key];
    }
    if (input.destination && !partner.supportedParams.includes('destination')) params.destination = input.destination;
    if (input.checkin) params.checkin = isoDate(input.checkin, { field: 'Check-in', required: false });
    if (input.checkout) params.checkout = isoDate(input.checkout, { field: 'Check-out', required: false });
    if (params.checkin && params.checkout && params.checkout <= params.checkin) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Check-out must be after check-in.');
    }
    const url = this.buildUrl(partner.id, params);
    const log = await this.db.create('booking_redirects', {
      userId: this.user?.id || null,
      partnerId: partner.id,
      partnerName: partner.name,
      category: partner.category,
      entityType: input.entityType ? cleanText(input.entityType, { field: 'Entity type', max: 30 }) : partner.category,
      entityId: input.entityId ? cleanText(input.entityId, { field: 'Entity id', max: 100 }) : null,
      targetUrl: url,
      params,
      userAgent: requestMeta.userAgent ? String(requestMeta.userAgent).slice(0, 180) : null
    });
    return {
      url,
      partner: { id: partner.id, name: partner.name, category: partner.category },
      redirectId: log.id,
      isExternal: true,
      dataStatus: 'EXTERNAL',
      note: partner.note,
      disclaimer: 'You are leaving TripWeaver. The partner controls prices, availability and the booking contract. Confirm all details on their site.'
    };
  }

  async history() {
    if (!this.user) return [];
    const redirects = await this.db.list('booking_redirects', { filters: { userId: this.user.id }, order: 'createdAt.desc', limit: 30 });
    const bookings = await this.db.list('bookings', { filters: { userId: this.user.id }, order: 'createdAt.desc', limit: 30 });
    return {
      redirects: redirects.map((row) => ({ ...row, kind: 'redirect' })),
      confirmations: bookings.map((row) => ({ ...row, kind: 'external_confirmation' })),
      note: 'TripWeaver does not confirm or fulfil bookings. Confirmations here are entries you recorded manually for an external booking.'
    };
  }

  async recordBooking(input) {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to record an external booking.');
    const partner = partnerOrThrow(input.partnerId);
    const title = cleanText(input.title, { field: 'Booking title', required: true, min: 3, max: 140 });
    const amount = decimalNumber(input.amount ?? null, { field: 'Amount', min: 0, max: 10_000_000, required: false, fallback: null });
    const externalRef = cleanText(input.externalRef, { field: 'External reference', max: 80 });
    return this.db.create('bookings', {
      userId: this.user.id,
      partnerId: partner.id,
      partnerName: partner.name,
      title,
      entityType: oneOf(input.entityType || 'package', ENTITY_TYPES, { field: 'Entity type', fallback: 'package' }),
      amount,
      currency: 'INR',
      travelDate: input.travelDate ? isoDate(input.travelDate, { field: 'Travel date' }) : null,
      externalRef: externalRef || null,
      status: 'EXTERNAL_CONFIRMED',
      verifiedByTripWeaver: false,
      note: 'Manually recorded by the traveller after booking externally. Not verified by TripWeaver.'
    });
  }

  async removeBooking(id) {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to manage bookings.');
    const row = await this.db.getById('bookings', id);
    if (!row || row.userId !== this.user.id) throw new ApiError(404, 'BOOKING_NOT_FOUND', 'Booking record not found.');
    await this.db.remove('bookings', id);
    return { deleted: true };
  }
}

export class AlertService {
  constructor({ db, user }) {
    this.db = db;
    this.user = user;
  }

  requireUser() {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to manage alerts.');
  }

  async listPriceAlerts() {
    this.requireUser();
    const rows = await this.db.list('price_alerts', { filters: { userId: this.user.id }, order: 'createdAt.desc' });
    return {
      items: rows.map((row) => ({
        ...row,
        status: 'MONITORING_UNAVAILABLE',
        statusLabel: 'Monitoring not active',
        note: 'No licensed live price feed is configured. This is a watchlist entry only.'
      })),
      capabilities: {
        monitoringActive: false,
        reason: 'TripWeaver does not have a licensed live price or inventory provider. Watchlist entries do not send price-drop alerts.',
        alternatives: ['Check a booking partner', 'Set a reminder outside TripWeaver', 'Re-run route estimates periodically']
      }
    };
  }

  async createPriceAlert(input) {
    this.requireUser();
    const entityType = oneOf(input.entityType, ['hotel', 'flight', 'train', 'bus', 'activity'], { field: 'Entity type' });
    const entityId = input.entityId ? cleanText(input.entityId, { field: 'Entity id', max: 100 }) : null;
    if (entityType === 'hotel' && entityId && !HOTELS.some((hotel) => hotel.id === entityId)) throw new ApiError(404, 'HOTEL_NOT_FOUND', 'Stay not found.');
    const targetPrice = decimalNumber(input.targetPrice, { field: 'Target price', min: 1, max: 10_000_000 });
    const existing = await this.db.list('price_alerts', { filters: { userId: this.user.id, entityType, entityId } });
    if (existing.length) return existing[0];
    return this.db.create('price_alerts', {
      userId: this.user.id,
      entityType,
      entityId,
      label: cleanText(input.label || `${entityType} watch`, { field: 'Label', max: 120 }),
      targetPrice,
      currency: 'INR',
      status: 'MONITORING_UNAVAILABLE',
      note: 'Watchlist only. No live monitoring feed is connected.'
    });
  }

  async removePriceAlert(id) {
    this.requireUser();
    const row = await this.db.getById('price_alerts', id);
    if (!row || row.userId !== this.user.id) throw new ApiError(404, 'ALERT_NOT_FOUND', 'Price watch not found.');
    await this.db.remove('price_alerts', id);
    return { deleted: true };
  }
}

export { ENTITY_TYPES };
