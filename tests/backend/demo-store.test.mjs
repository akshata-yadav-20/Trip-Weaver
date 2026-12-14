/* TripWeaver India — demo store tests */

import assert from 'node:assert';
import { describe, it } from 'node:test';
import { createDemoStore } from '../../backend/src/store/demo-store.js';

describe('DemoStore', () => {
  it('seeds demo accounts and default data', async () => {
    const store = await createDemoStore();
    const users = store.list('users');
    assert.ok(users.find((u) => u.email === 'demo@tripweaver.in'));
    assert.ok(users.find((u) => u.email === 'admin@tripweaver.in' && u.role === 'admin'));
    assert.ok(store.list('itineraries').length >= 1);
    assert.ok(store.list('packing_lists').length >= 1);
    assert.ok(store.list('group_votes').length >= 1);
  });

  it('list/find/get/insert/update/remove cycle', async () => {
    const store = await createDemoStore();
    const before = store.list('notifications').length;
    const row = store.insert('notifications', {
      id: 'test-notif-1', userId: '11111111-1111-4111-8111-111111111111',
      type: 'test', title: 'T', message: 'M', createdAt: new Date().toISOString()
    });
    assert.strictEqual(row.title, 'T');
    assert.ok(store.get('notifications', 'test-notif-1') !== null);
    assert.strictEqual(store.list('notifications').length, before + 1);

    const updated = store.update('notifications', 'test-notif-1', { title: 'T2' });
    assert.strictEqual(updated.title, 'T2');
    assert.strictEqual(store.get('notifications', 'test-notif-1').title, 'T2');

    assert.strictEqual(store.remove('notifications', 'test-notif-1'), true);
    assert.strictEqual(store.list('notifications').length, before);
  });

  it('removeWhere removes matching rows', async () => {
    const store = await createDemoStore();
    store.insert('group_votes', {
      id: 'v1', groupId: 'g', userId: 'u1', optionType: 'destination', optionId: 'x', optionLabel: 'X', createdAt: new Date().toISOString()
    });
    store.insert('group_votes', {
      id: 'v2', groupId: 'g', userId: 'u1', optionType: 'transport', optionId: 'y', optionLabel: 'Y', createdAt: new Date().toISOString()
    });
    const removed = store.removeWhere('group_votes', (row) => row.userId === 'u1' && row.optionType === 'destination');
    assert.strictEqual(removed, 1);
    assert.ok(store.get('group_votes', 'v2') !== null);
  });

  it('itinerary days and activities seed shape', async () => {
    const store = await createDemoStore();
    const trip = store.get('itineraries', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    assert.ok(trip !== null);
    assert.strictEqual(trip.title, 'Long weekend in Rishikesh');
    assert.ok(Array.isArray(trip.days) && trip.days.length === 3);
    const day1 = trip.days[0];
    assert.ok(Array.isArray(day1.activities) && day1.activities.length >= 1);
    assert.ok(day1.activities.some((a) => a.title.includes('train')));
  });

  it('exportSnapshot returns all tables', async () => {
    const store = await createDemoStore();
    const snap = store.exportSnapshot();
    assert.strictEqual(snap.version, 1);
    assert.ok(Array.isArray(snap.tables.users));
    assert.ok(Array.isArray(snap.tables.itineraries));
  });
});
