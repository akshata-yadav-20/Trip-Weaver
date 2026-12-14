import { ApiError } from './http.js';

export function assert(condition, code, message, status = 400, details = null) {
  if (!condition) throw new ApiError(status, code, message, details);
}

export function cleanText(value, { field = 'value', min = 0, max = 500, required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new ApiError(400, 'VALIDATION_ERROR', `${field} is required.`);
    return '';
  }
  if (typeof value !== 'string') throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be text.`);
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (required && text.length < Math.max(1, min)) throw new ApiError(400, 'VALIDATION_ERROR', `${field} is required.`);
  if (text.length && text.length < min) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be at least ${min} characters.`);
  if (text.length > max) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be at most ${max} characters.`);
  return text;
}

export function cleanMultiline(value, { field = 'text', max = 5000, required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new ApiError(400, 'VALIDATION_ERROR', `${field} is required.`);
    return '';
  }
  if (typeof value !== 'string') throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be text.`);
  const text = value.replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  if (required && !text) throw new ApiError(400, 'VALIDATION_ERROR', `${field} is required.`);
  if (text.length > max) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be at most ${max} characters.`);
  return text;
}

export function email(value) {
  const text = cleanText(value, { field: 'email', required: true, max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Enter a valid email address.');
  }
  return text;
}

export function password(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    throw new ApiError(400, 'WEAK_PASSWORD', 'Password must be between 8 and 128 characters.');
  }
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    throw new ApiError(400, 'WEAK_PASSWORD', 'Password must include at least one letter and one number.');
  }
  return value;
}

export function isoDate(value, { field = 'date', required = true } = {}) {
  if (!value && !required) return null;
  const text = cleanText(String(value ?? ''), { field, required, max: 10 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must use YYYY-MM-DD.`);
  const date = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
    throw new ApiError(400, 'VALIDATION_ERROR', `${field} is not a valid calendar date.`);
  }
  return text;
}

export function intNumber(value, { field = 'value', min = -Infinity, max = Infinity, required = true, fallback } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ApiError(400, 'VALIDATION_ERROR', `${field} is required.`);
    return fallback;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num)) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be a whole number.`);
  if (num < min || num > max) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be between ${min} and ${max}.`);
  return num;
}

export function decimalNumber(value, { field = 'value', min = -Infinity, max = Infinity, required = true, fallback } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ApiError(400, 'VALIDATION_ERROR', `${field} is required.`);
    return fallback;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be a number between ${min} and ${max}.`);
  return num;
}

export function oneOf(value, allowed, { field = 'value', fallback } = {}) {
  if ((value === undefined || value === null || value === '') && fallback !== undefined) return fallback;
  if (!allowed.includes(value)) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be one of: ${allowed.join(', ')}.`);
  return value;
}

export function stringArray(value, { field = 'items', maxItems = 20, maxLength = 80, fallback = [] } = {}) {
  if (value === undefined || value === null) return fallback;
  if (!Array.isArray(value)) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be an array.`);
  if (value.length > maxItems) throw new ApiError(400, 'VALIDATION_ERROR', `${field} has too many entries.`);
  return value.map((item, index) => cleanText(String(item), { field: `${field}[${index}]`, max: maxLength }));
}

export function idList(value, { field = 'ids', maxItems = 10, allowed = null } = {}) {
  const list = stringArray(value, { field, maxItems, maxLength: 80 });
  if (allowed && list.some((id) => !allowed.has(id))) {
    throw new ApiError(400, 'VALIDATION_ERROR', `${field} contains an unknown id.`);
  }
  return [...new Set(list)];
}

export function safeUrl(value, { field = 'url' } = {}) {
  const text = cleanText(value, { field, required: true, max: 500 });
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new ApiError(400, 'VALIDATION_ERROR', `${field} must be a valid URL.`);
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new ApiError(400, 'VALIDATION_ERROR', `${field} must use http or https.`);
  return url.toString();
}
