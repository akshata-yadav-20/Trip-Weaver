/* TripWeaver India — site chrome (header, footer, account menu, global search) */

import { api, queryString } from '../lib/api.js';
import { store } from '../lib/store.js';
import { navigate, activeSection, parseLocation } from '../lib/router.js';
import { debounce, escapeHtml, icon, initials, refreshIcons } from '../lib/utils.js';
import { modal, toast } from '../lib/ui.js';

const NAV_LINKS = [
  { label: 'Explore', path: '/explore' }
];

const NAV_DROPDOWNS = [
  {
    id: 'plan',
    label: 'Plan',
    links: [
      { label: 'Compare journeys', path: '/routes' },
      { label: 'Road trips', path: '/road-trip' },
      { label: 'AI planner', path: '/planner' },
      { label: 'Travel assistant', path: '/assistant' }
    ]
  },
  {
    id: 'prepare',
    label: 'Prepare',
    links: [
      { label: 'Weather', path: '/weather' },
      { label: 'Stays', path: '/hotels' },
      { label: 'Food trails', path: '/food' },
      { label: 'Festivals', path: '/festivals' },
      { label: 'Packing', path: '/packing' },
      { label: 'Safety', path: '/safety' }
    ]
  }
];

const AUTH_NAV = [
  { label: 'My Trips', path: '/trips' },
  { label: 'Dashboard', path: '/dashboard' }
];

const DRAWER_GROUPS = NAV_DROPDOWNS.map((group) => ({
  title: group.label,
  links: group.links.map((link) => [link.label, link.path])
}));

function closeNavDropdowns(except) {
  document.querySelectorAll('[data-nav-dropdown].open').forEach((dropdown) => {
    if (dropdown === except) return;
    dropdown.classList.remove('open');
    dropdown.querySelector('[data-nav-toggle]')?.setAttribute('aria-expanded', 'false');
  });
}

let navOutsideCloseBound = false;

function bindNavOutsideClose() {
  if (navOutsideCloseBound) return;
  navOutsideCloseBound = true;
  document.addEventListener('click', (event) => {
    closeNavDropdowns(event.target.closest('[data-nav-dropdown]'));
  });
  window.addEventListener('hashchange', () => closeNavDropdowns());
}

function navLinkMarkup(item, active) {
  return `<a class="nav-link ${active ? 'active' : ''}" href="#${item.path}" ${active ? 'aria-current="page"' : ''}>${escapeHtml(item.label)}</a>`;
}

function navDropdownMarkup(group, isActive) {
  const groupActive = group.links.some((link) => isActive(link.path));
  return `
    <div class="nav-dropdown" data-nav-dropdown>
      <button type="button" class="nav-link nav-dropdown-toggle ${groupActive ? 'active' : ''}" data-nav-toggle aria-expanded="false" aria-haspopup="true" aria-controls="nav-menu-${group.id}">
        ${escapeHtml(group.label)}${icon('chevron-down')}
      </button>
      <div class="nav-dropdown-menu" id="nav-menu-${group.id}" role="menu" aria-label="${escapeHtml(group.label)}">
        ${group.links.map((link) => {
          const active = isActive(link.path);
          return `<a href="#${link.path}" role="menuitem" class="${active ? 'active' : ''}" ${active ? 'aria-current="page"' : ''}>${escapeHtml(link.label)}</a>`;
        }).join('')}
      </div>
    </div>
  `;
}

export function renderHeader() {
  const host = document.getElementById('site-header');
  if (!host) return;
  const user = store.state.user;
  const { path: currentPath } = parseLocation();
  const isActive = (path) => {
    if (path === '/dashboard') return currentPath.startsWith('/dashboard');
    if (path === '/trips') return currentPath === '/trips' || currentPath.startsWith('/trips/') || currentPath.startsWith('/itinerary/');
    return activeSection(currentPath) === activeSection(path);
  };
  const unread = store.state.notifications.filter((item) => !item.read && !item.readAt).length;
  host.innerHTML = `
    <header class="site-header">
      <div class="container header-inner">
        <a class="brand" href="#/" aria-label="TripWeaver India home">
          <img class="brand-icon" src="/assets/img/tripweaver-icon.png" alt="" width="1536" height="1024" aria-hidden="true" decoding="async">
          <span>
            <span class="brand-name">Trip<span>Weaver</span></span>
            <span class="brand-sub">India, woven your way</span>
          </span>
        </a>
        <nav class="primary-nav" aria-label="Primary navigation">
          ${NAV_LINKS.map((item) => navLinkMarkup(item, isActive(item.path))).join('')}
          ${NAV_DROPDOWNS.map((group) => navDropdownMarkup(group, isActive)).join('')}
          ${user ? AUTH_NAV.map((item) => navLinkMarkup(item, isActive(item.path))).join('') : ''}
        </nav>
        <div class="header-actions">
          <button type="button" class="icon-btn" id="header-search" aria-label="Search destinations, cities and places" title="Search">${icon('search')}</button>
          <button type="button" class="icon-btn" id="theme-toggle" aria-label="Switch to ${store.state.theme === 'dark' ? 'light' : 'dark'} mode" title="Toggle theme">${icon(store.state.theme === 'dark' ? 'sun' : 'moon')}</button>
          ${user
            ? `<button type="button" class="icon-btn notif-btn" id="notif-toggle" aria-label="Notifications${unread ? `, ${unread} unread` : ''}" title="Notifications">${icon('bell')}${unread ? `<span class="notif-dot" aria-hidden="true"></span>` : ''}</button>
               <div class="account-menu">
                 <button type="button" class="avatar-btn" id="account-toggle" aria-haspopup="true" aria-expanded="false">
                   <span class="avatar">${user.avatarUrl ? `<img src="${escapeHtml(user.avatarUrl)}" alt="">` : initials(user.fullName || user.email)}</span>
                   <span class="hide-mobile">${escapeHtml((user.fullName || user.email || '').split(' ')[0])}</span>
                   ${icon('chevron-down')}
                 </button>
                 <div class="account-dropdown" id="account-dropdown" role="menu">
                   <div class="menu-label">${escapeHtml(user.email)}</div>
                   <a href="#/dashboard" role="menuitem">${icon('layout-dashboard')}Dashboard</a>
                   <a href="#/trips" role="menuitem">${icon('luggage')}My trips</a>
                   <a href="#/profile" role="menuitem">${icon('user-round')}Profile & settings</a>
                   <a href="#/bookings" role="menuitem">${icon('external-link')}Bookings & watchlist</a>
                   <button type="button" id="account-notifications" role="menuitem">${icon('bell')}Notifications${unread ? ` (${unread})` : ''}</button>
                   ${user.role === 'admin' ? `<a href="#/admin" role="menuitem">${icon('shield')}Admin status</a>` : ''}
                   <button type="button" class="danger" id="logout-btn" role="menuitem">${icon('log-out')}Sign out</button>
                 </div>
               </div>`
            : `<a class="btn btn-sm btn-primary hide-mobile" href="#/login">Sign in</a>
               <button type="button" class="icon-btn menu-toggle" id="menu-toggle" aria-label="Open menu" aria-expanded="false">${icon('menu')}</button>`}
          ${user ? `<button type="button" class="icon-btn menu-toggle" id="menu-toggle" aria-label="Open menu" aria-expanded="false">${icon('menu')}</button>` : ''}
        </div>
      </div>
    </header>
    <div class="mobile-drawer" id="mobile-drawer" aria-hidden="true">
      <nav class="mobile-nav" aria-label="Mobile navigation">
        <a href="#/explore" ${isActive('/explore') ? 'aria-current="page"' : ''}>Explore${icon('arrow-up-right')}</a>
        ${DRAWER_GROUPS.map((group) => `
          <div class="drawer-group">
            <p class="drawer-title">${escapeHtml(group.title)}</p>
            ${group.links.map(([label, path]) => `<a href="#${path}">${escapeHtml(label)}${icon('arrow-up-right')}</a>`).join('')}
          </div>
        `).join('')}
        ${user ? `<div class="drawer-group">
          <p class="drawer-title">Your trips</p>
          ${AUTH_NAV.map((item) => `<a href="#${item.path}">${escapeHtml(item.label)}${icon('arrow-up-right')}</a>`).join('')}
        </div>` : ''}
        ${user ? `<button type="button" class="btn btn-ghost" id="drawer-logout">${icon('log-out')}Sign out</button>` : `<a class="btn btn-primary" href="#/login">Sign in / create account</a>`}
      </nav>
    </div>
  `;
  refreshIcons(host);
  bindHeader();
  if (unread) store.loadNotifications().catch(() => {});
}

function bindHeader() {
  const host = document.getElementById('site-header');
  const toggle = host.querySelector('#theme-toggle');
  toggle?.addEventListener('click', () => {
    store.toggleTheme();
    renderHeader();
  });

  host.querySelector('#header-search')?.addEventListener('click', openSearchModal);

  const navDropdowns = Array.from(host.querySelectorAll('[data-nav-dropdown]'));
  navDropdowns.forEach((dropdown) => {
    const navToggle = dropdown.querySelector('[data-nav-toggle]');
    const menu = dropdown.querySelector('.nav-dropdown-menu');
    const items = Array.from(menu?.querySelectorAll('a') || []);

    const close = (focusToggle = false) => {
      dropdown.classList.remove('open');
      navToggle?.setAttribute('aria-expanded', 'false');
      if (focusToggle) navToggle?.focus();
    };

    const open = (focusFirst = false) => {
      closeNavDropdowns(dropdown);
      host.querySelector('#account-dropdown')?.classList.remove('open');
      host.querySelector('#account-toggle')?.setAttribute('aria-expanded', 'false');
      dropdown.classList.add('open');
      navToggle?.setAttribute('aria-expanded', 'true');
      if (focusFirst) items[0]?.focus();
    };

    navToggle?.addEventListener('click', (event) => {
      event.stopPropagation();
      if (dropdown.classList.contains('open')) close();
      else open();
    });

    navToggle?.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        open(true);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        open();
        items[items.length - 1]?.focus();
      } else if (event.key === 'Escape') {
        close();
      }
    });

    menu?.addEventListener('keydown', (event) => {
      const index = items.indexOf(document.activeElement);
      if (event.key === 'Escape') {
        event.preventDefault();
        close(true);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        items[Math.min(index + 1, items.length - 1)]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (index <= 0) navToggle?.focus();
        else items[index - 1]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        items[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        items[items.length - 1]?.focus();
      } else if (event.key === 'Tab') {
        close();
      }
    });

    dropdown.addEventListener('focusout', (event) => {
      if (!dropdown.contains(event.relatedTarget)) close();
    });

    items.forEach((item) => item.addEventListener('click', () => close()));
  });
  bindNavOutsideClose();

  const menuToggle = host.querySelector('#menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  menuToggle?.addEventListener('click', () => {
    const open = drawer?.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(Boolean(open)));
    drawer?.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('no-scroll', Boolean(open));
  });
  drawer?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
    drawer.classList.remove('open');
    document.body.classList.remove('no-scroll');
    menuToggle?.setAttribute('aria-expanded', 'false');
  }));

  const accountToggle = host.querySelector('#account-toggle');
  const dropdown = host.querySelector('#account-dropdown');
  accountToggle?.addEventListener('click', (event) => {
    event.stopPropagation();
    closeNavDropdowns();
    const open = dropdown?.classList.toggle('open');
    accountToggle.setAttribute('aria-expanded', String(Boolean(open)));
  });
  document.addEventListener('click', (event) => {
    if (!dropdown?.classList.contains('open')) return;
    if (!event.target.closest('.account-menu')) {
      dropdown.classList.remove('open');
      accountToggle?.setAttribute('aria-expanded', 'false');
    }
  });

  host.querySelector('#logout-btn')?.addEventListener('click', async () => {
    await store.logout();
    toast('You have been signed out.', { type: 'info' });
    navigate('/');
    renderHeader();
  });
  host.querySelector('#drawer-logout')?.addEventListener('click', async () => {
    await store.logout();
    drawer?.classList.remove('open');
    document.body.classList.remove('no-scroll');
    toast('You have been signed out.', { type: 'info' });
    navigate('/');
    renderHeader();
  });

  host.querySelector('#notif-toggle')?.addEventListener('click', openNotifications);
  host.querySelector('#account-notifications')?.addEventListener('click', () => {
    dropdown?.classList.remove('open');
    accountToggle?.setAttribute('aria-expanded', 'false');
    openNotifications();
  });
}

async function openNotifications() {
  const instance = modal({
    title: 'Notifications',
    size: 'sm',
    body: `<div id="notif-list">${loadingRow('Loading notifications…')}</div>`,
    footer: '<button type="button" class="btn btn-ghost" data-close>Close</button><button type="button" class="btn btn-soft" id="mark-all" hidden>Mark all read</button>',
    onMount: (dialog) => {
      dialog.querySelector('[data-close]').addEventListener('click', instance.close);
    }
  });
  try {
    const data = await api.get('/profile/notifications');
    store.set({ notifications: data.items || [] }, 'notifications');
    const list = instance.root.querySelector('#notif-list');
    const items = data.items || [];
    const markAll = instance.root.querySelector('#mark-all');
    if (!items.length) {
      list.innerHTML = `<p class="muted small center" style="padding:20px 0">No notifications yet. Trip reminders and group activity will appear here.</p>`;
      return;
    }
    if (items.some((item) => !item.read && !item.readAt)) markAll.hidden = false;
    list.innerHTML = `
      <div class="notification-list">
        ${items.map((item) => `
          <button type="button" class="notification-row ${item.read || item.readAt ? '' : 'unread'}" data-notif="${escapeHtml(item.id)}">
            <span class="icon-disc sm">${icon(item.type === 'weather' ? 'cloud-sun' : item.type === 'group' ? 'users' : item.type === 'trip' ? 'luggage' : 'bell')}</span>
            <span>
              <strong>${escapeHtml(item.title)}</strong>
              <span class="small muted">${escapeHtml(item.message)}</span>
              <span class="tiny muted">${escapeHtml(item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '')}</span>
            </span>
          </button>
        `).join('')}
      </div>
    `;
    refreshIcons(list);
    list.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-notif]');
      if (!button) return;
      try {
        await api.post(`/profile/notifications/${button.dataset.notif}/read`, {});
        button.classList.remove('unread');
        const current = store.state.notifications.map((item) => (item.id === button.dataset.notif ? { ...item, read: true, readAt: item.readAt || new Date().toISOString() } : item));
        store.set({ notifications: current }, 'notifications');
        renderHeader();
      } catch (error) {
        toast(error.message, { type: 'error' });
      }
    });
    markAll?.addEventListener('click', async () => {
      try {
        await api.post('/profile/notifications/read-all', {});
        store.set({ notifications: (store.state.notifications || []).map((item) => ({ ...item, read: true, readAt: item.readAt || new Date().toISOString() })) }, 'notifications');
        instance.close();
        renderHeader();
        toast('All notifications marked read.', { type: 'success' });
      } catch (error) {
        toast(error.message, { type: 'error' });
      }
    });
  } catch (error) {
    const list = instance.root.querySelector('#notif-list');
    if (list) list.innerHTML = `<p class="text-danger small">${escapeHtml(error.message)}</p>`;
  }
}

function loadingRow(label) {
  return `<div class="loading-inline" style="padding:18px 0"><span class="spinner"></span>${escapeHtml(label)}</div>`;
}

export function openSearchModal() {
  const instance = modal({
    title: 'Search India',
    size: 'md',
    className: 'search-modal',
    body: `
      <div class="field">
        <label class="sr-only" for="global-search-input">Search destinations, cities, festivals or food</label>
        <div class="input-icon-wrap">${icon('search')}<input class="input" id="global-search-input" type="search" placeholder="Try Rishikesh, Hampi, Jaipur or Meghalaya" autocomplete="off"></div>
      </div>
      <div id="global-search-results" class="search-results"><p class="muted small">Search across destinations, cities, festivals and local food.</p></div>
    `,
    onMount: (dialog) => {
      const input = dialog.querySelector('#global-search-input');
      const results = dialog.querySelector('#global-search-results');
      const run = debounce(async (value) => {
        if (value.length < 2) {
          results.innerHTML = `<p class="muted small">Type at least two letters.</p>`;
          return;
        }
        results.innerHTML = loadingRow('Searching…');
        try {
          const [places, festivals] = await Promise.all([
            api.get(`/places/search${queryString({ q: value })}`, { auth: false }),
            api.get(`/festivals${queryString({ q: value, limit: 3 })}`, { auth: false }).catch(() => null)
          ]);
          const rows = [];
          for (const place of (places.items || places.matches || []).slice(0, 8)) {
            rows.push({
              href: place.type === 'city' ? `/routes?origin=${encodeURIComponent(place.id)}` : `/destination/${encodeURIComponent(place.id || place.destinationId)}`,
              title: place.name,
              meta: place.type === 'city' ? 'City · plan a journey' : `${place.stateName || 'India'} · destination guide`,
              badge: place.dataStatus || 'CURATED'
            });
          }
          for (const festival of (festivals?.items || []).slice(0, 3)) {
            rows.push({ href: '/festivals', title: festival.name, meta: `Festival · ${festival.window || 'periodic'}`, badge: 'SCHEDULED' });
          }
          if (!rows.length) {
            results.innerHTML = `<p class="muted small">No matches for “${escapeHtml(value)}”. Try a state or a destination name.</p>`;
            return;
          }
          results.innerHTML = rows.map((row) => `
            <a class="search-result" href="#${row.href}" data-search-link>
              <span>
                <strong>${escapeHtml(row.title)}</strong>
                <span class="small muted">${escapeHtml(row.meta)}</span>
              </span>
              <span class="tag outline">${escapeHtml(row.badge === 'CURATED' ? 'Curated' : row.badge)}</span>
            </a>
          `).join('');
          results.querySelectorAll('[data-search-link]').forEach((link) => link.addEventListener('click', () => instance.close()));
        } catch (error) {
          results.innerHTML = `<p class="small text-danger">${escapeHtml(error.message)}</p>`;
        }
      }, 260);
      input?.addEventListener('input', (event) => run(event.target.value.trim()));
      input?.focus();
    }
  });
  return instance;
}

export function renderFooter() {
  const host = document.getElementById('site-footer');
  if (!host) return;
  host.innerHTML = `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-top">
          <div class="footer-brand">
            <a class="brand" href="#/">
              <img class="brand-icon" src="/assets/img/tripweaver-icon.png" alt="" width="1536" height="1024" aria-hidden="true" loading="lazy" decoding="async">
              <span><span class="brand-name">Trip<span>Weaver</span></span><span class="brand-sub">India, woven your way</span></span>
            </a>
            <p>Thoughtful trip planning for India. Compare journeys and build flexible itineraries.</p>
          </div>
          <div class="footer-col">
            <h4>TripWeaver</h4>
            <a href="#/about">About us</a>
            <a href="#/profile">Your account</a>
          </div>
          <div class="footer-col">
            <h4>Data &amp; credits</h4>
            <a href="#/about">Data policy</a>
            <a href="#/about">Data attribution</a>
            <a href="#/about">Photography credits</a>
          </div>
        </div>
        <p class="footer-note">TripWeaver is a planning tool, not a booking agency. Prices and schedules may be estimates, so confirm them on the booking site before travelling.</p>
        <div class="footer-bottom">
          <span>© 2026 TripWeaver India · Made for real journeys across India</span>
        </div>
      </div>
    </footer>
  `;
  refreshIcons(host);
}
