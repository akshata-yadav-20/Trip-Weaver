import { ApiError } from '../utils/http.js';

const WEATHER_LABELS = {
  0: { label: 'Clear sky', icon: 'sun' },
  1: { label: 'Mainly clear', icon: 'sun' },
  2: { label: 'Partly cloudy', icon: 'cloud-sun' },
  3: { label: 'Overcast', icon: 'cloud' },
  45: { label: 'Fog', icon: 'fog' },
  48: { label: 'Depositing rime fog', icon: 'fog' },
  51: { label: 'Light drizzle', icon: 'drizzle' },
  53: { label: 'Moderate drizzle', icon: 'drizzle' },
  55: { label: 'Dense drizzle', icon: 'drizzle' },
  56: { label: 'Light freezing drizzle', icon: 'sleet' },
  57: { label: 'Dense freezing drizzle', icon: 'sleet' },
  61: { label: 'Light rain', icon: 'rain' },
  63: { label: 'Moderate rain', icon: 'rain' },
  65: { label: 'Heavy rain', icon: 'rain' },
  66: { label: 'Light freezing rain', icon: 'sleet' },
  67: { label: 'Heavy freezing rain', icon: 'sleet' },
  71: { label: 'Light snowfall', icon: 'snow' },
  73: { label: 'Moderate snowfall', icon: 'snow' },
  75: { label: 'Heavy snowfall', icon: 'snow' },
  77: { label: 'Snow grains', icon: 'snow' },
  80: { label: 'Light rain showers', icon: 'rain' },
  81: { label: 'Moderate rain showers', icon: 'rain' },
  82: { label: 'Violent rain showers', icon: 'storm' },
  85: { label: 'Light snow showers', icon: 'snow' },
  86: { label: 'Heavy snow showers', icon: 'snow' },
  95: { label: 'Thunderstorm', icon: 'storm' },
  96: { label: 'Thunderstorm with light hail', icon: 'storm' },
  99: { label: 'Thunderstorm with heavy hail', icon: 'storm' }
};

const cache = new Map();
const CACHE_MS = 15 * 60 * 1000;
const STALE_MS = 2 * 60 * 60 * 1000;

function fromCache(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) return null;
  return hit.value;
}

function staleCache(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  const storedAt = hit.storedAt || hit.expiresAt - CACHE_MS;
  const age = Date.now() - storedAt;
  if (age > STALE_MS) {
    cache.delete(key);
    return null;
  }
  const ageMinutes = Math.max(1, Math.round(age / 60_000));
  return {
    ...hit.value,
    cached: true,
    stale: true,
    staleAgeMinutes: ageMinutes,
    dataStatus: 'ESTIMATED',
    note: `Live weather could not be refreshed. Showing the last successful forecast, fetched about ${ageMinutes} minute${ageMinutes === 1 ? '' : 's'} ago. Treat it as planning context and check again before travel.`
  };
}

function toCache(key, value) {
  if (cache.size > 200) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].expiresAt - b[1].expiresAt)[0];
    if (oldest) cache.delete(oldest[0]);
  }
  cache.set(key, { value, storedAt: Date.now(), expiresAt: Date.now() + CACHE_MS });
  return value;
}

function roundCoord(value) {
  return Math.round(Number(value) * 1000) / 1000;
}

function describe(code) {
  return WEATHER_LABELS[code] || { label: 'Mixed conditions', icon: 'cloud' };
}

async function fetchJson(url, timeoutMs = 5_000) {
  const attempts = 2;
  let lastError = null;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let retryable = true;
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'TripWeaverIndia/1.0 (weather)' },
        signal: controller.signal
      });
      if (!response.ok) {
        // 4xx responses other than 429 will not improve on a retry.
        retryable = response.status === 429 || response.status >= 500;
        throw new ApiError(503, 'WEATHER_UNAVAILABLE', 'Live weather is temporarily unavailable. Please retry shortly.');
      }
      return await response.json();
    } catch (error) {
      lastError = error instanceof ApiError
        ? error
        : new ApiError(503, 'WEATHER_UNAVAILABLE', 'Could not reach the live weather service. Please retry shortly.');
      if (!retryable) throw lastError;
    } finally {
      clearTimeout(timer);
    }
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw lastError || new ApiError(503, 'WEATHER_UNAVAILABLE', 'Could not reach the live weather service. Please retry shortly.');
}

export async function getForecast({ lat, lng, days = 7, timezone = 'Asia/Kolkata', placeName = null }) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'A valid latitude and longitude are required for weather.');
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Coordinates are outside the valid range.');
  }
  const forecastDays = Math.min(16, Math.max(1, Number(days) || 7));
  const key = `${roundCoord(latitude)},${roundCoord(longitude)},${forecastDays},forecast`;
  const cached = fromCache(key);
  if (cached) return { ...cached, cached: true };

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max,wind_speed_10m_max',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    timezone,
    forecast_days: String(forecastDays)
  });
  const data = await fetchJson(`https://api.open-meteo.com/v1/forecast?${params.toString()}`)
    .catch((error) => {
      const stale = staleCache(key);
      if (stale) return stale;
      throw error;
    });
  if (data.stale) return data;
  const current = data.current || {};
  const daily = data.daily || {};
  const hourly = data.hourly || {};
  const currentInfo = describe(current.weather_code);
  const result = {
    placeName,
    lat: latitude,
    lng: longitude,
    timezone: data.timezone || timezone,
    units: {
      temperature: data.current_units?.temperature_2m || '°C',
      wind: data.current_units?.wind_speed_10m || 'km/h',
      precipitation: data.current_units?.precipitation || 'mm'
    },
    current: {
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      precipitation: current.precipitation,
      windSpeed: current.wind_speed_10m,
      isDay: Boolean(current.is_day),
      code: current.weather_code,
      summary: currentInfo.label,
      icon: currentInfo.icon,
      observedAt: current.time
    },
    daily: (daily.time || []).map((date, index) => ({
      date,
      code: daily.weather_code?.[index],
      summary: describe(daily.weather_code?.[index]).label,
      icon: describe(daily.weather_code?.[index]).icon,
      maxTemp: daily.temperature_2m_max?.[index],
      minTemp: daily.temperature_2m_min?.[index],
      precipitationSum: daily.precipitation_sum?.[index],
      precipitationProbability: daily.precipitation_probability_max?.[index],
      sunrise: daily.sunrise?.[index],
      sunset: daily.sunset?.[index],
      uvIndexMax: daily.uv_index_max?.[index],
      windSpeedMax: daily.wind_speed_10m_max?.[index]
    })),
    hourly: (hourly.time || []).slice(0, 48).map((time, index) => ({
      time,
      temperature: hourly.temperature_2m?.[index],
      precipitationProbability: hourly.precipitation_probability?.[index],
      code: hourly.weather_code?.[index]
    })),
    source: {
      name: 'Open-Meteo',
      url: 'https://open-meteo.com/',
      license: 'CC BY 4.0 (Open-Meteo)',
      attribution: 'Weather data by Open-Meteo.com'
    },
    dataStatus: 'LIVE_VERIFIED',
    fetchedAt: new Date().toISOString(),
    cached: false,
    note: 'Live forecast from Open-Meteo. Forecast confidence drops beyond 7 days.'
  };
  return toCache(key, result);
}

export async function getAirQuality({ lat, lng, timezone = 'Asia/Kolkata' }) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Valid coordinates are required.');
  }
  const key = `${roundCoord(latitude)},${roundCoord(longitude)},air`;
  const cached = fromCache(key);
  if (cached) return { ...cached, cached: true };
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'pm2_5,pm10,us_aqi,european_aqi',
    timezone
  });
  const data = await fetchJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${params.toString()}`)
    .catch((error) => {
      const stale = staleCache(key);
      if (stale) return stale;
      throw error;
    });
  if (data.stale) return data;
  const current = data.current || {};
  const result = {
    lat: latitude,
    lng: longitude,
    current: {
      pm25: current.pm2_5,
      pm10: current.pm10,
      usAqi: current.us_aqi,
      europeanAqi: current.european_aqi,
      observedAt: current.time
    },
    source: { name: 'Open-Meteo Air Quality', url: 'https://open-meteo.com/en/docs/air-quality-api' },
    dataStatus: 'LIVE_VERIFIED',
    fetchedAt: new Date().toISOString(),
    note: 'Air quality data is modelled by Open-Meteo from CAMS. Use it as guidance, not medical advice.'
  };
  return toCache(key, result);
}
