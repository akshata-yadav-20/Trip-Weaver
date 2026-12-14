/* TripWeaver India — validation algorithm tests */

import assert from 'node:assert';
import { describe, it } from 'node:test';
import {
  cleanText, email, password, isoDate, intNumber, decimalNumber,
  oneOf, stringArray, safeUrl
} from '../../backend/src/utils/validate.js';

describe('validate', () => {
  it('cleanText trims and enforces bounds', () => {
    assert.strictEqual(cleanText('  hello  ', { field: 'Name' }), 'hello');
    assert.strictEqual(cleanText(null, { field: 'Name', required: false }), '');
    assert.strictEqual(cleanText(undefined, { field: 'Name', required: false }), '');
    assert.throws(() => cleanText('', { field: 'Name', required: true }), { code: 'VALIDATION_ERROR' });
    assert.throws(() => cleanText('ab', { field: 'Name', min: 3 }), { code: 'VALIDATION_ERROR' });
    assert.throws(() => cleanText('waytoolong', { field: 'Name', max: 5 }), { code: 'VALIDATION_ERROR' });
  });

  it('email validates and rejects bad addresses', () => {
    assert.strictEqual(email('demo@tripweaver.in'), 'demo@tripweaver.in');
    assert.throws(() => email('not-an-email'), { code: 'VALIDATION_ERROR' });
  });

  it('password enforces length', () => {
    assert.strictEqual(password('Demo@1234'), 'Demo@1234');
    assert.throws(() => password('short'), { code: 'WEAK_PASSWORD' });
    assert.throws(() => password('abcdefgh'), { code: 'WEAK_PASSWORD' });
  });

  it('isoDate accepts YYYY-MM-DD', () => {
    assert.strictEqual(isoDate('2026-12-13', { field: 'Date' }), '2026-12-13');
    assert.throws(() => isoDate('13-12-2026', { field: 'Date' }), { code: 'VALIDATION_ERROR' });
  });

  it('intNumber clamps and fallbacks', () => {
    assert.strictEqual(intNumber(5, { field: 'N', min: 1, max: 10 }), 5);
    assert.strictEqual(intNumber(null, { field: 'N', required: false, fallback: 3 }), 3);
    assert.throws(() => intNumber(99, { field: 'N', max: 10 }), { code: 'VALIDATION_ERROR' });
  });

  it('decimalNumber handles money', () => {
    assert.strictEqual(decimalNumber('1250.50', { field: 'Amount' }), 1250.5);
    assert.strictEqual(decimalNumber(null, { field: 'Amount', required: false, fallback: null }), null);
    assert.throws(() => decimalNumber(-5, { field: 'Amount', min: 0 }), { code: 'VALIDATION_ERROR' });
  });

  it('oneOf restricts to allowed values', () => {
    assert.strictEqual(oneOf('train', ['train', 'bus'], { field: 'Transport' }), 'train');
    assert.throws(() => oneOf('boat', ['train', 'bus'], { field: 'Transport' }), { code: 'VALIDATION_ERROR' });
  });

  it('stringArray filters and caps items', () => {
    assert.deepStrictEqual(stringArray(['a', 'b', 'a'], { field: 'Tags' }), ['a', 'b', 'a']);
    assert.throws(() => stringArray(['x', 'y', 'z'], { field: 'Tags', maxItems: 2 }), { code: 'VALIDATION_ERROR' });
    assert.throws(() => stringArray(['waytoolongitemname'], { field: 'Tags', maxLength: 5 }), { code: 'VALIDATION_ERROR' });
  });

  it('safeUrl requires http/https', () => {
    assert.ok(safeUrl('https://example.com').startsWith('https://'));
    assert.ok(safeUrl('http://example.com').startsWith('http://'));
    assert.throws(() => safeUrl('ftp://example.com'), { code: 'VALIDATION_ERROR' });
    assert.throws(() => safeUrl('not a url'), { code: 'VALIDATION_ERROR' });
  });
});
