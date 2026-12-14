/* TripWeaver India — shared utilities */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const esc = escapeHtml;

export function qs(selector, root = document) {
  return root.querySelector(selector);
}

export function qsa(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

export function icon(name, className = '') {
  return `<i data-lucide="${escapeHtml(name)}"${className ? ` class="${escapeHtml(className)}"` : ''} aria-hidden="true"></i>`;
}

export function refreshIcons(root = document) {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons({ root });
  }
}

export function inr(value, { compact = false, maximumFractionDigits = 0 } = {}) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      notation: compact ? 'compact' : 'standard',
      maximumFractionDigits
    }).format(amount);
  } catch {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
}

export function number(value) {
  const n = Number(value);
  return Number.isFinite(n) ? new Intl.NumberFormat('en-IN').format(n) : '—';
}

export function amount(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString('en-IN') : '—';
}

export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const day = window.dayjs ? window.dayjs(value) : null;
  if (day && day.isValid()) return day.toDate();
  const fallback = new Date(value);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function formatDate(value, fmt = 'ddd, D MMM YYYY') {
  if (!value) return '—';
  if (window.dayjs) {
    const day = window.dayjs(value);
    if (day.isValid()) return day.format(fmt);
  }
  const date = parseDate(value);
  if (!date) return '—';
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateShort(value) {
  return formatDate(value, 'D MMM');
}

export function formatDateRange(start, end) {
  if (!start) return 'Dates flexible';
  if (!end) return formatDate(start, 'D MMM YYYY');
  const a = window.dayjs ? window.dayjs(start) : null;
  const b = window.dayjs ? window.dayjs(end) : null;
  if (a?.isValid() && b?.isValid()) {
    if (a.isSame(b, 'day')) return a.format('D MMM YYYY');
    if (a.isSame(b, 'month')) return `${a.format('D')}–${b.format('D MMM YYYY')}`;
    if (a.isSame(b, 'year')) return `${a.format('D MMM')} – ${b.format('D MMM YYYY')}`;
    return `${a.format('D MMM YYYY')} – ${b.format('D MMM YYYY')}`;
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(iso, days) {
  const date = parseDate(iso) || new Date();
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString().slice(0, 10);
}

export function nightsBetween(start, end) {
  if (!start || !end) return 0;
  const a = parseDate(start);
  const b = parseDate(end);
  if (!a || !b) return 0;
  return Math.max(0, Math.round((b - a) / 86400000));
}

export function daysBetweenInclusive(start, end) {
  return nightsBetween(start, end) + (start && end ? 1 : 0);
}

export function minutesLabel(totalMinutes) {
  const minutes = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (!minutes) return '—';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days) return `${days}d ${hours ? `${hours}h` : ''}`.trim();
  if (hours) return `${hours}h ${mins ? `${mins}m` : ''}`.trim();
  return `${mins}m`;
}

export function timeLabel(minutesFromMidnight) {
  const minutes = ((Math.round(Number(minutesFromMidnight) || 0) % 1440) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function initials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase() || 'TW';
}

export function titleCase(value = '') {
  return String(value).replace(/[-_]/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

export function plural(count, singular, pluralForm = `${singular}s`) {
  return Number(count) === 1 ? singular : pluralForm;
}

export function debounce(fn, wait = 240) {
  let timer = null;
  const wrapped = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number(value)));
}

export function imageFallback(url, fallback = '/assets/img/placeholder.svg') {
  return url || fallback;
}

export function creditLine(credit) {
  if (!credit) return '';
  const author = credit.author || credit.credit || 'Wikimedia Commons contributor';
  const licence = credit.license || credit.licence || 'see source';
  return `${escapeHtml(author)} · ${escapeHtml(licence)}`;
}

const STATUS_META = {
  LIVE_VERIFIED: { label: 'Live verified', tone: 'live', hint: 'Fetched moments ago from a live public API.' },
  LIVE: { label: 'Live', tone: 'live', hint: 'Live external data.' },
  SCHEDULED: { label: 'Scheduled', tone: 'scheduled', hint: 'A published schedule or dated event, not live availability.' },
  ESTIMATED: { label: 'Estimated', tone: 'estimated', hint: 'Calculated from assumptions and editable inputs.' },
  DEMO: { label: 'Demo', tone: 'demo', hint: 'Demonstration content generated for this prototype.' },
  CURATED: { label: 'Curated', tone: 'curated', hint: 'Editorial content maintained by hand.' },
  EXTERNAL: { label: 'External partner', tone: 'external', hint: 'You will finish this step on a partner site.' },
  RULE_BASED: { label: 'Rule-based draft', tone: 'estimated', hint: 'Generated by the offline planner, not by an AI model.' },
  GEMINI: { label: 'AI draft', tone: 'scheduled', hint: 'Generated by Gemini and validated by the backend.' },
  NOT_LIVE: { label: 'Not live', tone: 'curated', hint: 'No live availability is represented.' },
  MONITORING_UNAVAILABLE: { label: 'Monitoring not active', tone: 'estimated', hint: 'Watchlist only; no price feed is connected.' },
  PERIODIC: { label: 'Periodic', tone: 'scheduled', hint: 'Occurs periodically; confirm official dates.' },
  ANNUAL: { label: 'Annual', tone: 'scheduled', hint: 'Annual festival; lunar dates vary by year.' },
  TENTATIVE: { label: 'Tentative', tone: 'estimated', hint: 'Dates are provisional.' },
  CONFIRMED: { label: 'Confirmed', tone: 'live', hint: 'Confirmed by the organiser.' }
};

export function statusBadge(status, label = null) {
  if (!status) return '';
  const meta = STATUS_META[status] || { label: titleCase(status), tone: 'curated', hint: '' };
  return `<span class="status status-${meta.tone}" title="${escapeHtml(meta.hint)}">${escapeHtml(label || meta.label)}</span>`;
}

export function statusHint(status) {
  return STATUS_META[status]?.hint || '';
}

export function dataNote(text, { type = 'info', iconName = 'shield-check' } = {}) {
  const tone = type === 'warn' ? ' warn' : type === 'danger' ? ' danger' : '';
  return `<div class="data-note${tone}">${icon(iconName)}<span>${text}</span></div>`;
}

export function stars(rating) {
  const value = Number(rating) || 0;
  if (!value) return '<span class="muted small">No ratings yet</span>';
  return `<span class="row" style="gap:2px" aria-label="${value} out of 5">${Array.from({ length: 5 }, (_, i) => `<span style="color:${i < Math.round(value) ? 'var(--gold)' : 'var(--line-strong)'};font-size:0.85rem">★</span>`).join('')}<span class="small muted" style="margin-left:6px">${value.toFixed(1)}</span></span>`;
}

export function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function safeNext(value, fallback = '/dashboard') {
  if (!value) return fallback;
  const next = String(value);
  if (!next.startsWith('/') || next.startsWith('//')) return fallback;
  return next;
}

export function priceLevelLabel(level) {
  return { budget: 'Budget', mid: 'Mid-range', comfort: 'Comfort' }[level] || 'Mid-range';
}

export function categoryName(meta, id) {
  return meta?.categories?.find((category) => category.id === id)?.name || titleCase(id);
}

export function regionName(id) {
  return titleCase(id);
}

export function serializeForm(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string') data[key] = value.trim();
  }
  return data;
}

export function emptyValue(value) {
  return value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);
}
