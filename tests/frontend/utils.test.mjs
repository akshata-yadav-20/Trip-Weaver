/* TripWeaver India — frontend shared utility tests (pure functions only) */

import assert from 'node:assert';
import { describe, it } from 'node:test';
import {
  escapeHtml, icon, inr, number, amount, minutesLabel, timeLabel,
  initials, titleCase, plural, clamp, imageFallback, creditLine,
  statusBadge, statusHint, chunk, uniqueBy, safeNext, priceLevelLabel,
  categoryName, regionName, emptyValue
} from '../../frontend/assets/js/lib/utils.js';

describe('frontend utils', () => {
  it('escapeHtml escapes all dangerous characters', () => {
    assert.strictEqual(escapeHtml('<script>"x" & \'y\'</script>'), '&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;');
    assert.strictEqual(escapeHtml(null), '');
    assert.strictEqual(escapeHtml(42), '42');
  });

  it('icon renders a lucide data attribute', () => {
    assert.strictEqual(icon('map-pin'), '<i data-lucide="map-pin" aria-hidden="true"></i>');
    assert.ok(icon('map-pin', 'lg').includes('class="lg"'));
  });

  it('inr formats Indian currency', () => {
    assert.ok(inr(125000).includes('1,25,000'));
    assert.strictEqual(inr('not-a-number'), '—');
    assert.ok(inr(125000, { compact: true }).length > 0);
  });

  it('number and amount format the Indian grouping system', () => {
    assert.strictEqual(number(1234567), '12,34,567');
    assert.strictEqual(amount(1234567), '12,34,567');
    assert.strictEqual(number(undefined), '—');
    assert.strictEqual(amount('abc'), '—');
  });

  it('minutesLabel formats durations', () => {
    assert.strictEqual(minutesLabel(0), '—');
    assert.strictEqual(minutesLabel(45), '45m');
    assert.strictEqual(minutesLabel(90), '1h 30m');
    assert.strictEqual(minutesLabel(120), '2h');
    assert.strictEqual(minutesLabel(1500), '1d 1h');
  });

  it('timeLabel wraps around midnight', () => {
    assert.strictEqual(timeLabel(0), '00:00');
    assert.strictEqual(timeLabel(545), '09:05');
    assert.strictEqual(timeLabel(1440), '00:00');
    assert.strictEqual(timeLabel(-60), '23:00');
  });

  it('initials handles names and fallbacks', () => {
    assert.strictEqual(initials('Dhruv Sharma'), 'DS');
    assert.strictEqual(initials('Rishikesh'), 'R');
    assert.strictEqual(initials(''), 'TW');
  });

  it('titleCase humanises slugs', () => {
    assert.strictEqual(titleCase('hidden-gems'), 'Hidden Gems');
    assert.strictEqual(titleCase('road_trip'), 'Road Trip');
  });

  it('plural picks the right form', () => {
    assert.strictEqual(plural(1, 'day'), 'day');
    assert.strictEqual(plural(2, 'day'), 'days');
    assert.strictEqual(plural(2, 'city', 'cities'), 'cities');
  });

  it('clamp bounds values', () => {
    assert.strictEqual(clamp(5, 0, 10), 5);
    assert.strictEqual(clamp(-1, 0, 10), 0);
    assert.strictEqual(clamp(11, 0, 10), 10);
  });

  it('imageFallback falls back when empty', () => {
    assert.strictEqual(imageFallback('https://x/y.jpg'), 'https://x/y.jpg');
    assert.strictEqual(imageFallback(''), '/assets/img/placeholder.svg');
  });

  it('creditLine renders attribution and escapes input', () => {
    assert.strictEqual(creditLine(null), '');
    assert.strictEqual(creditLine({ author: 'A <B>', license: 'CC BY-SA 4.0' }), 'A &lt;B&gt; · CC BY-SA 4.0');
    assert.ok(creditLine({ credit: 'Someone' }).includes('see source'));
  });

  it('statusBadge and statusHint map known statuses', () => {
    assert.ok(statusBadge('LIVE_VERIFIED').includes('Live verified'));
    assert.ok(statusBadge('DEMO').includes('status-demo'));
    assert.ok(statusBadge('ESTIMATED', 'Approx').includes('Approx'));
    assert.ok(statusBadge('CUSTOM').includes('CUSTOM'));
    assert.strictEqual(statusBadge(null), '');
    assert.ok(statusHint('DEMO').includes('Demonstration'));
    assert.strictEqual(statusHint('UNKNOWN'), '');
  });

  it('chunk splits arrays', () => {
    assert.deepStrictEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
    assert.deepStrictEqual(chunk([], 2), []);
  });

  it('uniqueBy de-duplicates by key', () => {
    const input = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }, { id: 1, name: 'c' }];
    assert.deepStrictEqual(uniqueBy(input, (x) => x.id), [{ id: 1, name: 'a' }, { id: 2, name: 'b' }]);
  });

  it('safeNext only permits internal paths', () => {
    assert.strictEqual(safeNext('/dashboard'), '/dashboard');
    assert.strictEqual(safeNext('https://evil.example'), '/dashboard');
    assert.strictEqual(safeNext('//evil.example'), '/dashboard');
    assert.strictEqual(safeNext(null), '/dashboard');
    assert.strictEqual(safeNext('relative', '/home'), '/home');
  });

  it('priceLevelLabel maps budget tiers', () => {
    assert.strictEqual(priceLevelLabel('budget'), 'Budget');
    assert.strictEqual(priceLevelLabel('comfort'), 'Comfort');
    assert.strictEqual(priceLevelLabel('unknown'), 'Mid-range');
  });

  it('categoryName and regionName resolve display names', () => {
    const meta = { categories: [{ id: 'beach', name: 'Beaches' }] };
    assert.strictEqual(categoryName(meta, 'beach'), 'Beaches');
    assert.strictEqual(categoryName(meta, 'hill-station'), 'Hill Station');
    assert.strictEqual(regionName('north-india'), 'North India');
  });

  it('emptyValue identifies empty values', () => {
    assert.ok(emptyValue(null));
    assert.ok(emptyValue(undefined));
    assert.ok(emptyValue(''));
    assert.ok(emptyValue([]));
    assert.ok(!emptyValue(0));
    assert.ok(!emptyValue('x'));
    assert.ok(!emptyValue([1]));
  });
});
