import { ApiError } from '../utils/http.js';
import { cleanText, intNumber } from '../utils/validate.js';
import { PACKING_TEMPLATES } from '../data/reference.js';
import { DESTINATION_BY_ID } from '../data/content.js';

const SEASONS = ['summer', 'monsoon', 'winter', 'spring'];
const TRIP_TYPES = ['leisure', 'trek', 'beach', 'pilgrimage', 'wildlife', 'business'];

function forDestination(destination, { season, tripType }) {
  const categories = destination?.categories || [];
  const groups = [PACKING_TEMPLATES.essential];
  if (categories.includes('mountains') || tripType === 'trek') groups.push(PACKING_TEMPLATES.mountains, PACKING_TEMPLATES.trekking);
  if (categories.includes('beaches') || tripType === 'beach') groups.push(PACKING_TEMPLATES.beaches);
  if (categories.some((c) => ['historical', 'cultural', 'religious'].includes(c)) || tripType === 'pilgrimage') groups.push(PACKING_TEMPLATES.heritage);
  if (categories.includes('religious')) groups.push(PACKING_TEMPLATES.religious);
  if (categories.includes('wildlife') || tripType === 'wildlife') groups.push(PACKING_TEMPLATES.wildlife);
  if (season === 'monsoon') groups.push(PACKING_TEMPLATES.monsoon);
  if (season === 'winter' || categories.includes('mountains')) groups.push(PACKING_TEMPLATES.cold);
  const seen = new Set();
  return groups.flat().filter((label) => {
    const key = label.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const categoryFor = (label) => {
  const text = label.toLowerCase();
  if (/shoe|jacket|fleece|thermals|beanie|swimwear|clothing|sock|towel/.test(text)) return 'clothing';
  if (/medicine|sunscreen|lip balm|ors|first aid|sanitiser|repellent/.test(text)) return 'health';
  if (/charger|power bank|camera|adapter/.test(text)) return 'electronics';
  if (/id|insurance|document|ticket|copy|visa/.test(text)) return 'documents';
  return 'essentials';
};

export class PackingService {
  constructor({ db, user }) {
    this.db = db;
    this.user = user;
  }

  requireUser() {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to use packing lists.');
  }

  async owned(listId) {
    this.requireUser();
    const list = await this.db.getById('packing_lists', listId);
    if (!list) throw new ApiError(404, 'LIST_NOT_FOUND', 'Packing list not found.');
    if (list.userId !== this.user.id && this.user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this list.');
    return list;
  }

  async decorate(list) {
    const items = await this.db.list('packing_items', { filters: { listId: list.id }, order: 'sortOrder.asc' });
    const packed = items.filter((item) => item.isPacked).length;
    return {
      ...list,
      items: items.map((item) => ({ ...item, quantity: Number(item.quantity) || 1 })),
      progress: items.length ? Math.round((packed / items.length) * 100) : 0,
      packedCount: packed,
      itemCount: items.length
    };
  }

  async list() {
    this.requireUser();
    const rows = await this.db.list('packing_lists', { filters: { userId: this.user.id }, order: 'createdAt.desc' });
    return Promise.all(rows.map((list) => this.decorate(list)));
  }

  async get(id) {
    const list = await this.owned(id);
    return this.decorate(list);
  }

  async generate(input) {
    this.requireUser();
    const destination = input.destinationId ? DESTINATION_BY_ID[input.destinationId] : null;
    if (input.destinationId && !destination) throw new ApiError(400, 'VALIDATION_ERROR', 'Unknown destination.');
    const season = SEASONS.includes(input.season) ? input.season : guessSeason(input.startDate);
    const tripType = TRIP_TYPES.includes(input.tripType) ? input.tripType : 'leisure';
    const days = intNumber(input.days ?? 3, { field: 'Days', min: 1, max: 30 });
    const labels = forDestination(destination, { season, tripType });
    const quantities = new Map();
    labels.forEach((label, index) => {
      const key = label.toLowerCase();
      const quantity = /sock|underwear|t-shirt|shirt/.test(key) ? Math.min(10, Math.max(2, Math.ceil(days / 2) + 1)) : 1;
      if (!quantities.has(key)) quantities.set(key, { label, quantity, sortOrder: index });
    });
    const list = await this.create({
      name: cleanText(input.name || `${destination?.name || 'Trip'} ${days}-day packing`, { field: 'List name', required: true, max: 120 }),
      destinationId: destination?.id || null,
      itineraryId: input.itineraryId || null,
      days,
      season,
      tripType,
      labels: [...quantities.values()]
    });
    return list;
  }

  async create(input) {
    this.requireUser();
    const name = cleanText(input.name, { field: 'List name', required: true, min: 2, max: 120 });
    const list = await this.db.create('packing_lists', {
      userId: this.user.id,
      itineraryId: input.itineraryId || null,
      destinationId: input.destinationId || null,
      name,
      days: intNumber(input.days ?? null, { field: 'Days', min: 1, max: 60, required: false, fallback: null }),
      season: SEASONS.includes(input.season) ? input.season : null,
      tripType: TRIP_TYPES.includes(input.tripType) ? input.tripType : null
    });
    const labels = Array.isArray(input.labels)
      ? input.labels.slice(0, 80)
      : forDestination(input.destinationId ? DESTINATION_BY_ID[input.destinationId] : null, { season: list.season, tripType: list.tripType }).map((label) => ({ label, quantity: 1 }));
    for (const [index, entry] of labels.entries()) {
      const label = typeof entry === 'string' ? entry : entry.label;
      await this.db.create('packing_items', {
        listId: list.id,
        label: cleanText(label, { field: 'Item', required: true, max: 80 }),
        category: categoryFor(label),
        quantity: typeof entry === 'object' ? Number(entry.quantity) || 1 : 1,
        isPacked: false,
        sortOrder: index
      });
    }
    return this.decorate(list);
  }

  async update(id, input) {
    await this.owned(id);
    const patch = {};
    if (input.name !== undefined) patch.name = cleanText(input.name, { field: 'List name', required: true, max: 120 });
    if (input.itineraryId !== undefined) patch.itineraryId = input.itineraryId || null;
    const list = await this.db.update('packing_lists', id, patch);
    return this.decorate(list);
  }

  async remove(id) {
    await this.owned(id);
    await this.db.removeWhere('packing_items', { listId: id });
    await this.db.remove('packing_lists', id);
    return { deleted: true };
  }

  async addItem(listId, input) {
    await this.owned(listId);
    const label = cleanText(input.label, { field: 'Item', required: true, min: 1, max: 80 });
    const existing = await this.db.list('packing_items', { filters: { listId } });
    const item = await this.db.create('packing_items', {
      listId,
      label,
      category: cleanText(input.category || categoryFor(label), { field: 'Category', max: 30 }),
      quantity: intNumber(input.quantity ?? 1, { field: 'Quantity', min: 1, max: 99 }),
      isPacked: false,
      sortOrder: existing.length
    });
    return { item, list: await this.get(listId) };
  }

  async updateItem(itemId, input) {
    this.requireUser();
    const item = await this.db.getById('packing_items', itemId);
    if (!item) throw new ApiError(404, 'ITEM_NOT_FOUND', 'Packing item not found.');
    await this.owned(item.listId);
    const patch = {};
    if (input.label !== undefined) patch.label = cleanText(input.label, { field: 'Item', required: true, max: 80 });
    if (input.quantity !== undefined) patch.quantity = intNumber(input.quantity, { field: 'Quantity', min: 1, max: 99 });
    if (input.isPacked !== undefined) patch.isPacked = Boolean(input.isPacked);
    if (input.category !== undefined) patch.category = cleanText(input.category, { field: 'Category', max: 30 });
    const updated = await this.db.update('packing_items', itemId, patch);
    return { item: updated, list: await this.get(item.listId) };
  }

  async removeItem(itemId) {
    this.requireUser();
    const item = await this.db.getById('packing_items', itemId);
    if (!item) throw new ApiError(404, 'ITEM_NOT_FOUND', 'Packing item not found.');
    await this.owned(item.listId);
    await this.db.remove('packing_items', itemId);
    return { list: await this.get(item.listId) };
  }

  async reset(listId) {
    await this.owned(listId);
    const items = await this.db.list('packing_items', { filters: { listId } });
    for (const item of items) await this.db.update('packing_items', item.id, { isPacked: false });
    return this.get(listId);
  }

  templates() {
    return { templates: PACKING_TEMPLATES, seasons: SEASONS, tripTypes: TRIP_TYPES };
  }
}

function guessSeason(startDate) {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return 'winter';
  const month = Number(startDate.slice(5, 7));
  if ([3, 4, 5].includes(month)) return 'summer';
  if ([6, 7, 8, 9].includes(month)) return 'monsoon';
  if ([10, 11, 12, 1, 2].includes(month)) return 'winter';
  return 'spring';
}

export { guessSeason, SEASONS, TRIP_TYPES };
