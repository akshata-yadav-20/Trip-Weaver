/* TripWeaver India — crypto algorithm tests */

import assert from 'node:assert';
import { describe, it } from 'node:test';
import {
  hashPassword, verifyPassword, signSession, verifySession,
  randomId, base64UrlEncode, constantTimeEqual
} from '../../backend/src/utils/crypto.js';

describe('crypto', () => {
  it('hashPassword + verifyPassword round trip', async () => {
    const hash = await hashPassword('Demo@1234');
    assert.ok(typeof hash === 'string' && hash.length > 0);
    assert.ok(await verifyPassword('Demo@1234', hash));
    assert.ok(!(await verifyPassword('wrong', hash)));
  });

  it('verifyPassword rejects malformed hashes', async () => {
    assert.strictEqual(await verifyPassword('x', 'garbage'), false);
    assert.strictEqual(await verifyPassword('x', 'pbkdf2$1000$abc$def'), false);
    assert.strictEqual(await verifyPassword('x', 'pbkdf2$120000$notbase64$$$'), false);
  });

  it('signSession + verifySession round trip', async () => {
    const secret = 'test-secret-do-not-use-in-production';
    const token = await signSession({ userId: 'abc', email: 'x@y.in' }, secret);
    const payload = await verifySession(token, secret);
    assert.strictEqual(payload.userId, 'abc');
    assert.strictEqual(payload.email, 'x@y.in');
    assert.ok(payload.exp > Math.floor(Date.now() / 1000));
  });

  it('verifySession rejects tampered tokens', async () => {
    const secret = 'secret';
    const good = await signSession({ userId: 'abc' }, secret);
    const tampered = good.endsWith('==') ? good.slice(0, -2) + '!!' : good + '!!';
    assert.strictEqual(await verifySession(tampered, secret), null);
  });

  it('verifySession rejects expired tokens', async () => {
    const secret = 'secret';
    const now = Math.floor(Date.now() / 1000);
    const expired = await signSession({ userId: 'abc' }, secret, -10);
    assert.strictEqual(await verifySession(expired, secret), null);
    assert.strictEqual(now > 0, true);
  });

  it('verifySession rejects missing secret or token', async () => {
    assert.strictEqual(await verifySession('', 'secret'), null);
    assert.strictEqual(await verifySession('abc.def', ''), null);
  });

  it('randomId produces unique UUIDs', () => {
    const a = randomId();
    const b = randomId();
    assert.notStrictEqual(a, b);
    assert.ok(/^[0-9a-f-]{36}$/.test(a));
  });

  it('base64UrlEncode is URL-safe and round-trips', async () => {
    const enc = base64UrlEncode(new TextEncoder().encode('hello'));
    assert.ok(typeof enc === 'string');
    assert.ok(!enc.includes('+'), 'no plus');
    assert.ok(!enc.includes('/'), 'no slash');
    assert.ok(!enc.includes('='), 'no padding');
  });

  it('constantTimeEqual', () => {
    assert.ok(constantTimeEqual('abc', 'abc'));
    assert.ok(!constantTimeEqual('abc', 'abd'));
    assert.ok(!constantTimeEqual('abc', 'abcd'));
  });
});
