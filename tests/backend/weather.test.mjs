/* TripWeaver India — weather integration resilience tests */

import assert from 'node:assert';
import { afterEach, describe, it } from 'node:test';
import { getForecast } from '../../backend/src/integrations/weather.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function forecastPayload() {
  return {
    timezone: 'Asia/Kolkata',
    current: { time: '2026-12-14T00:00', temperature_2m: 18, apparent_temperature: 17, relative_humidity_2m: 60, precipitation: 0, wind_speed_10m: 8, is_day: 1, weather_code: 0 },
    daily: {
      time: ['2026-12-14'],
      weather_code: [0],
      temperature_2m_max: [24],
      temperature_2m_min: [12],
      precipitation_sum: [0],
      precipitation_probability_max: [10],
      sunrise: ['2026-12-14T06:30'],
      sunset: ['2026-12-14T17:30'],
      uv_index_max: [5],
      wind_speed_10m_max: [12]
    }
  };
}

describe('weather integration', () => {
  it('retries a transient network failure once, then succeeds', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      if (calls === 1) throw new TypeError('fetch failed');
      return { ok: true, status: 200, json: async () => forecastPayload() };
    };

    const result = await getForecast({ lat: 81.001, lng: 91.001, days: 2 });
    assert.strictEqual(calls, 2);
    assert.strictEqual(result.dataStatus, 'LIVE_VERIFIED');
    assert.strictEqual(result.current.temperature, 18);
    assert.strictEqual(result.daily[0].maxTemp, 24);
  });

  it('surfaces a clear 503 after both attempts fail', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      throw new TypeError('fetch failed');
    };

    await assert.rejects(
      () => getForecast({ lat: 81.002, lng: 91.002, days: 2 }),
      (error) => error.status === 503 && error.code === 'WEATHER_UNAVAILABLE'
    );
    assert.strictEqual(calls, 2);
  });

  it('does not retry a non-retryable 4xx response', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return { ok: false, status: 400, json: async () => ({}) };
    };

    await assert.rejects(
      () => getForecast({ lat: 81.003, lng: 91.003, days: 2 }),
      (error) => error.code === 'WEATHER_UNAVAILABLE'
    );
    assert.strictEqual(calls, 1);
  });
});
