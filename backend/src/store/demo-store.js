import { hashPassword, randomId } from '../utils/crypto.js';
import { DESTINATION_BY_ID } from '../data/content.js';

const DAY = 24 * 60 * 60 * 1000;
const dayOffset = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);

const TABLES = [
  'users', 'user_preferences', 'itineraries', 'trip_expenses', 'trip_travellers', 'saved_routes',
  'saved_destinations', 'saved_hotels', 'bookings', 'booking_redirects', 'travel_groups',
  'group_members', 'group_votes', 'group_expenses', 'packing_lists', 'packing_items',
  'notifications', 'reviews', 'travel_journal', 'price_alerts'
];

const DEMO_USER_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRIEND_USER_ID = '33333333-3333-4333-8333-333333333333';
const DEMO_TRIP_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const DEMO_GROUP_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function activityFromAttraction(destination, attractionName, index, slot, startTime, durationMin, cost) {
  const attraction = destination.attractions.find((item) => item.name === attractionName) || destination.attractions[index % destination.attractions.length];
  return {
    id: randomId(),
    timeSlot: slot,
    startTime,
    title: attraction.name,
    description: attraction.description,
    category: attraction.category,
    durationMin,
    estCost: cost,
    lat: attraction.lat,
    lng: attraction.lng,
    isLocked: false,
    sortOrder: index,
    source: 'CURATED_DEMO'
  };
}

function seedItinerary() {
  const d = DESTINATION_BY_ID.rishikesh;
  const start = dayOffset(18);
  const end = dayOffset(20);
  return {
    id: DEMO_TRIP_ID,
    userId: DEMO_USER_ID,
    title: 'Long weekend in Rishikesh',
    destinationId: d.id,
    destinationName: d.name,
    originCity: 'delhi',
    startDate: start,
    endDate: end,
    travellers: 2,
    budget: 26000,
    currency: 'INR',
    status: 'planning',
    coverImage: d.heroImage,
    dataSource: 'RULE_BASED',
    notes: 'Demonstration itinerary seeded for the demo account. Rafting slot is weather-dependent.',
    shareToken: null,
    isPublic: false,
    days: [
      {
        id: randomId(),
        dayNumber: 1,
        date: start,
        title: 'Arrive, slow down, aarti at dusk',
        notes: 'Take the early train to Haridwar and a shared auto to Rishikesh.',
        estimatedCost: 3800,
        activities: [
          { id: randomId(), timeSlot: 'morning', startTime: '08:00', title: 'Delhi to Haridwar by train', description: 'Illustrative morning train; verify live trains on IRCTC.', category: 'transport', durationMin: 300, estCost: 1800, lat: 28.6139, lng: 77.209, isLocked: false, sortOrder: 0 },
          { id: randomId(), timeSlot: 'afternoon', startTime: '14:00', title: 'Walk Tapovan and Laxman Jhula', description: 'Settle in, cross the suspension bridge and find a riverside café.', category: 'culture', durationMin: 120, estCost: 500, lat: d.attractions[0].lat, lng: d.attractions[0].lng, isLocked: false, sortOrder: 1 },
          activityFromAttraction(d, 'Parmarth Niketan', 1, 'evening', '18:00', 90, 0)
        ]
      },
      {
        id: randomId(),
        dayNumber: 2,
        date: dayOffset(19),
        title: 'Sunrise ridge and a waterfall walk',
        notes: 'Carry a light jacket for the early drive; the temple is exposed.',
        estimatedCost: 4600,
        activities: [
          activityFromAttraction(d, 'Kunjapuri Temple sunrise', 3, 'morning', '05:30', 180, 1200),
          { id: randomId(), timeSlot: 'afternoon', startTime: '12:30', title: 'Riverside lunch in Tapovan', description: 'A slow vegetarian lunch. Menu prices are indicative.', category: 'food', durationMin: 75, estCost: 800, lat: d.lat, lng: d.lng, isLocked: false, sortOrder: 1 },
          activityFromAttraction(d, 'Neer Garh Waterfall', 2, 'evening', '15:30', 150, 300)
        ]
      },
      {
        id: randomId(),
        dayNumber: 3,
        date: end,
        title: 'Raft, dry off, head home',
        notes: 'Rafting operators close during high monsoon water. Keep a buffer.',
        estimatedCost: 5200,
        activities: [
          { id: randomId(), timeSlot: 'morning', startTime: '07:00', title: 'Grade III rafting run (weather permitting)', description: 'A licensed operator with safety kayak. Confirm inclusions and cancellation policy locally.', category: 'adventure', durationMin: 180, estCost: 2400, lat: 30.126, lng: 78.34, isLocked: false, sortOrder: 0 },
          { id: randomId(), timeSlot: 'afternoon', startTime: '13:30', title: 'Return to Delhi', description: 'Afternoon transfer to Haridwar station. Verify live schedules before booking.', category: 'transport', durationMin: 300, estCost: 1800, lat: 28.6139, lng: 77.209, isLocked: false, sortOrder: 1 }
        ]
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

async function defaultTables() {
  const demoHash = await hashPassword('Demo@1234');
  const adminHash = await hashPassword('Admin@1234');
  const trip = seedItinerary();
  const d = DESTINATION_BY_ID.rishikesh;
  const jaipur = DESTINATION_BY_ID.jaipur;
  const now = new Date().toISOString();
  const groupStart = dayOffset(35);
  const groupEnd = dayOffset(38);
  return {
    users: [
      { id: DEMO_USER_ID, email: 'demo@tripweaver.in', fullName: 'Demo Traveller', avatarUrl: null, role: 'user', passwordHash: demoHash, createdAt: now, updatedAt: now },
      { id: ADMIN_USER_ID, email: 'admin@tripweaver.in', fullName: 'TripWeaver Admin', avatarUrl: null, role: 'admin', passwordHash: adminHash, createdAt: now, updatedAt: now },
      { id: FRIEND_USER_ID, email: 'ananya@example.com', fullName: 'Ananya Rao', avatarUrl: null, role: 'user', passwordHash: null, createdAt: now, updatedAt: now }
    ],
    user_preferences: [
      { id: randomId(), userId: DEMO_USER_ID, preferredTransport: 'train', preferredAccommodation: 'homestay', budgetLevel: 'mid', travelPace: 'balanced', interests: ['mountains', 'food', 'cultural'], dietary: 'vegetarian', currency: 'INR', createdAt: now, updatedAt: now },
      { id: randomId(), userId: ADMIN_USER_ID, preferredTransport: 'flight', preferredAccommodation: 'hotel', budgetLevel: 'comfort', travelPace: 'slow', interests: ['historical'], dietary: 'none', currency: 'INR', createdAt: now, updatedAt: now },
      { id: randomId(), userId: FRIEND_USER_ID, preferredTransport: 'bus', preferredAccommodation: 'hostel', budgetLevel: 'budget', travelPace: 'fast', interests: ['beaches', 'adventure'], dietary: 'none', currency: 'INR', createdAt: now, updatedAt: now }
    ],
    itineraries: [trip],
    trip_expenses: [
      { id: randomId(), userId: DEMO_USER_ID, itineraryId: DEMO_TRIP_ID, category: 'train', description: 'Delhi–Haridwar return (estimated)', amount: 3600, currency: 'INR', expenseDate: trip.startDate, kind: 'estimated', paidBy: DEMO_USER_ID, splitWith: [], createdAt: now, updatedAt: now },
      { id: randomId(), userId: DEMO_USER_ID, itineraryId: DEMO_TRIP_ID, category: 'accommodation', description: 'Riverside guesthouse, 2 nights', amount: 7000, currency: 'INR', expenseDate: trip.startDate, kind: 'estimated', paidBy: DEMO_USER_ID, splitWith: [FRIEND_USER_ID], createdAt: now, updatedAt: now },
      { id: randomId(), userId: DEMO_USER_ID, itineraryId: DEMO_TRIP_ID, category: 'activities', description: 'Rafting booking advance', amount: 1200, currency: 'INR', expenseDate: dayOffset(2), kind: 'actual', paidBy: DEMO_USER_ID, splitWith: [], createdAt: now, updatedAt: now }
    ],
    trip_travellers: [
      { id: randomId(), itineraryId: DEMO_TRIP_ID, name: 'Demo Traveller', age: null, type: 'adult', createdAt: now, updatedAt: now },
      { id: randomId(), itineraryId: DEMO_TRIP_ID, name: 'Ananya Rao', age: null, type: 'adult', createdAt: now, updatedAt: now }
    ],
    saved_routes: [],
    saved_destinations: [
      { id: randomId(), userId: DEMO_USER_ID, destinationId: 'jaipur', note: 'For the next long weekend.', createdAt: now, updatedAt: now },
      { id: randomId(), userId: DEMO_USER_ID, destinationId: 'varanasi', note: 'Winter plan.', createdAt: now, updatedAt: now }
    ],
    saved_hotels: [
      { id: randomId(), userId: DEMO_USER_ID, hotelId: 'hotel-goa-1', note: 'Beach base', createdAt: now, updatedAt: now }
    ],
    bookings: [],
    booking_redirects: [],
    travel_groups: [
      { id: DEMO_GROUP_ID, name: 'Rajasthan February Escape', ownerId: DEMO_USER_ID, destinationId: 'jaipur', startDate: groupStart, endDate: groupEnd, inviteCode: 'WANDER7', coverImage: jaipur.heroImage, description: 'A four-day vote-driven trip: Jaipur base, one fort day, one food day.', createdAt: now, updatedAt: now }
    ],
    group_members: [
      { id: randomId(), groupId: DEMO_GROUP_ID, userId: DEMO_USER_ID, role: 'owner', status: 'active', joinedAt: now },
      { id: randomId(), groupId: DEMO_GROUP_ID, userId: FRIEND_USER_ID, role: 'member', status: 'active', joinedAt: now }
    ],
    group_votes: [
      { id: randomId(), groupId: DEMO_GROUP_ID, userId: DEMO_USER_ID, optionType: 'destination', optionId: 'jaipur', optionLabel: 'Jaipur', createdAt: now },
      { id: randomId(), groupId: DEMO_GROUP_ID, userId: FRIEND_USER_ID, optionType: 'destination', optionId: 'udaipur', optionLabel: 'Udaipur', createdAt: now },
      { id: randomId(), groupId: DEMO_GROUP_ID, userId: DEMO_USER_ID, optionType: 'transport', optionId: 'train', optionLabel: 'Train', createdAt: now }
    ],
    group_expenses: [
      { id: randomId(), groupId: DEMO_GROUP_ID, userId: DEMO_USER_ID, description: 'Group deposit for heritage stay', amount: 6000, currency: 'INR', splitWith: [DEMO_USER_ID, FRIEND_USER_ID], createdAt: now },
      { id: randomId(), groupId: DEMO_GROUP_ID, userId: FRIEND_USER_ID, description: 'Train tickets', amount: 3200, currency: 'INR', splitWith: [DEMO_USER_ID, FRIEND_USER_ID], createdAt: now }
    ],
    packing_lists: [
      { id: randomId(), userId: DEMO_USER_ID, itineraryId: DEMO_TRIP_ID, name: 'Rishikesh weekend kit', createdAt: now, updatedAt: now }
    ],
    packing_items: [],
    notifications: [
      { id: randomId(), userId: DEMO_USER_ID, type: 'welcome', title: 'Welcome to TripWeaver India', message: 'Your demo account is ready. Explore routes, build an itinerary, and use the group planner.', link: '#/explore', readAt: null, createdAt: now },
      { id: randomId(), userId: DEMO_USER_ID, type: 'trip', title: 'Rishikesh trip coming up', message: 'Your demonstration trip starts in 18 days. Review your packing list and budget.', link: '#/itineraries', readAt: null, createdAt: now }
    ],
    reviews: [],
    travel_journal: [
      { id: randomId(), userId: DEMO_USER_ID, itineraryId: null, title: 'Why the train beats the flight to the hills', entryDate: dayOffset(-30), content: 'The slow climb through the Doon valley is part of the trip. Next time I would book a berth in 3A and carry breakfast.', imageUrl: null, createdAt: now, updatedAt: now }
    ],
    price_alerts: [
      { id: randomId(), userId: DEMO_USER_ID, entityType: 'hotel', entityId: 'hotel-goa-1', targetPrice: 4000, currency: 'INR', status: 'MONITORING_UNAVAILABLE', note: 'Watchlist only: no licensed live hotel price feed is configured.', createdAt: now, updatedAt: now }
    ]
  };
}

export class DemoStore {
  constructor({ tables = {}, onChange = null } = {}) {
    this.tables = Object.fromEntries(TABLES.map((name) => [name, Array.isArray(tables[name]) ? tables[name].map((row) => ({ ...row })) : []]));
    this.onChange = onChange;
  }

  touch() {
    if (typeof this.onChange === 'function') this.onChange(this);
  }

  list(table) {
    this.ensure(table);
    return this.tables[table].map((row) => ({ ...row }));
  }

  find(table, predicate) {
    this.ensure(table);
    const row = this.tables[table].find(predicate);
    return row ? { ...row } : null;
  }

  findAll(table, predicate) {
    this.ensure(table);
    return this.tables[table].filter(predicate).map((row) => ({ ...row }));
  }

  get(table, id) {
    return this.find(table, (row) => row.id === id);
  }

  insert(table, record) {
    this.ensure(table);
    const now = new Date().toISOString();
    const row = { id: record.id || randomId(), ...record, createdAt: record.createdAt || now, updatedAt: now };
    this.tables[table].push(row);
    this.touch();
    return { ...row };
  }

  update(table, id, patch) {
    this.ensure(table);
    const index = this.tables[table].findIndex((row) => row.id === id);
    if (index === -1) return null;
    const updated = { ...this.tables[table][index], ...patch, id, updatedAt: new Date().toISOString() };
    this.tables[table][index] = updated;
    this.touch();
    return { ...updated };
  }

  remove(table, id) {
    this.ensure(table);
    const before = this.tables[table].length;
    this.tables[table] = this.tables[table].filter((row) => row.id !== id);
    if (this.tables[table].length !== before) {
      this.touch();
      return true;
    }
    return false;
  }

  removeWhere(table, predicate) {
    this.ensure(table);
    const before = this.tables[table].length;
    this.tables[table] = this.tables[table].filter((row) => !predicate(row));
    if (this.tables[table].length !== before) this.touch();
    return before - this.tables[table].length;
  }

  ensure(table) {
    if (!this.tables[table]) this.tables[table] = [];
  }

  exportSnapshot() {
    return { version: 1, exportedAt: new Date().toISOString(), tables: this.tables };
  }
}

export async function createDemoStore({ snapshot = null, onChange = null } = {}) {
  const tables = await defaultTables();
  if (snapshot?.tables) {
    for (const [name, rows] of Object.entries(snapshot.tables)) {
      if (TABLES.includes(name) && Array.isArray(rows) && rows.length) tables[name] = rows;
    }
  }
  const store = new DemoStore({ tables, onChange });
  // Seed a packing list only when starting fresh.
  if (!snapshot?.tables) {
    const list = store.find('packing_lists', (row) => row.userId === store.tables.users[0].id);
    if (list) {
      const template = ['Photo ID', 'Reusable bottle', 'Light rain jacket', 'Trekking shoes', 'Power bank', 'ORS sachets', 'Sunscreen', 'Quick-dry towel'];
      template.forEach((label, index) => {
        store.tables.packing_items.push({
          id: randomId(), listId: list.id, label, category: index < 3 ? 'essentials' : 'clothing',
          quantity: 1, isPacked: index < 2, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
        });
      });
    }
  }
  return store;
}

export { DEMO_USER_ID, ADMIN_USER_ID, FRIEND_USER_ID, DEMO_TRIP_ID, DEMO_GROUP_ID };
