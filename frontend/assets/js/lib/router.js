/* TripWeaver India — minimal hash router
 * Hash routing keeps deep links working on static hosting without rewrite rules.
 */

const routes = [];
let started = false;
let onChange = null;

function splitPath(path) {
  return path.split('/').filter(Boolean);
}

function parseQuery(search) {
  const query = {};
  const params = new URLSearchParams(search);
  for (const [key, value] of params.entries()) {
    if (key in query) {
      if (Array.isArray(query[key])) query[key].push(value);
      else query[key] = [query[key], value];
    } else {
      query[key] = value;
    }
  }
  return query;
}

export function register(path, module, options = {}) {
  routes.push({
    path,
    segments: splitPath(path),
    module,
    options
  });
  return module;
}

export function resolve(pathname) {
  const clean = pathname || '/';
  const segments = splitPath(clean);
  for (const route of routes) {
    if (route.segments.length !== segments.length) continue;
    const params = {};
    let matched = true;
    for (let i = 0; i < route.segments.length; i += 1) {
      const part = route.segments[i];
      if (part.startsWith(':')) params[part.slice(1)] = decodeURIComponent(segments[i]);
      else if (part !== segments[i]) { matched = false; break; }
    }
    if (matched) return { route, params };
  }
  return null;
}

export function parseLocation() {
  let raw = window.location.hash.replace(/^#/, '');
  if (!raw.startsWith('/')) raw = raw ? `/${raw}` : '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = pathPart || '/';
  return { path, query: parseQuery(queryPart), full: raw };
}

export function navigate(to, { replace = false } = {}) {
  const target = to.startsWith('/') ? to : `/${to}`;
  const hash = `#${target}`;
  if (replace) {
    const url = `${window.location.pathname}${window.location.search}${hash}`;
    window.history.replaceState(null, '', url);
  } else if (window.location.hash === hash) {
    if (onChange) onChange();
  } else {
    window.location.hash = hash;
  }
}

export function replaceQuery(query = {}, { merge = true } = {}) {
  const { path, query: existing } = parseLocation();
  const next = merge ? { ...existing, ...query } : query;
  for (const key of Object.keys(next)) {
    if (next[key] === undefined || next[key] === null || next[key] === '') delete next[key];
  }
  const search = new URLSearchParams(next).toString();
  navigate(`${path}${search ? `?${search}` : ''}`, { replace: true });
}

export function start(handler) {
  onChange = handler;
  if (started) return;
  started = true;
  window.addEventListener('hashchange', () => handler());
}

export function pathFor(name, params = {}) {
  const route = routes.find((item) => item.path === name);
  if (!route) return '/';
  let path = route.path;
  for (const [key, value] of Object.entries(params)) {
    path = path.replace(`:${key}`, encodeURIComponent(value));
  }
  return path;
}

export function activeSection(path) {
  if (!path || path === '/') return 'home';
  if (path.startsWith('/destination')) return 'explore';
  if (path.startsWith('/itinerary') || path.startsWith('/trips') || path.startsWith('/dashboard')) return 'trips';
  let first = path.split('/').filter(Boolean)[0] || 'home';
  if (first === 'group') first = 'groups';
  if (first === 'share') first = 'home';
  return first;
}

export function allRoutes() {
  return routes.slice();
}
