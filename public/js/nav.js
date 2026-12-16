import { apiFetch, clearSessionCache, getCurrentUser } from './api.js';
import { append, el, initials, showToast } from './ui.js';

function renderLoggedOut(container) {
  container.replaceChildren();
  const login = el('a', 'btn btn-ghost btn-sm', 'Log in');
  login.href = '/login';
  const register = el('a', 'btn btn-primary btn-sm', 'Get started');
  register.href = '/register';
  append(container, login, register);
}

function renderLoggedIn(container, user) {
  container.replaceChildren();
  const profile = el('a', 'nav-profile');
  profile.href = '/trips';
  profile.setAttribute('aria-label', `Signed in as ${user.displayName}. Open My Trips.`);
  const avatar = el('span', 'nav-avatar', initials(user.displayName));
  avatar.setAttribute('aria-hidden', 'true');
  const name = el('span', 'nav-profile-name', `Hi, ${String(user.displayName || 'traveller').split(/\s+/)[0]}`);
  append(profile, avatar, name);

  const logout = el('button', 'nav-logout', 'Log out');
  logout.type = 'button';
  logout.addEventListener('click', async () => {
    logout.disabled = true;
    try {
      await apiFetch('/api/auth/session', { method: 'DELETE' });
      clearSessionCache();
      window.location.assign('/');
    } catch (error) {
      logout.disabled = false;
      showToast(error.message || 'Could not log out. Please try again.', 'error');
    }
  });

  append(container, profile, logout);
}

const PROTECTED_NAV_LINKS = [
  { href: '/find-stays', label: 'Find Stays' },
  { href: '/plan-route', label: 'Plan Your Route' }
];

function syncProtectedNavLinks(user) {
  const nav = document.querySelector('[data-nav]');
  const authContainer = nav?.querySelector('[data-nav-auth]');

  for (const item of PROTECTED_NAV_LINKS) {
    let link = nav?.querySelector(`[data-nav-href="${item.href}"]`);
    if (!user) {
      link?.remove();
      continue;
    }

    if (!link) {
      link = el('a', 'nav-link', item.label);
      link.href = item.href;
      link.dataset.navHref = item.href;
      authContainer?.before(link);
    }

    const path = window.location.pathname;
    if (path === item.href || path.startsWith(`${item.href}/`)) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function initMobileNavigation() {
  const toggle = document.querySelector('[data-nav-toggle]');
  const nav = document.querySelector('[data-nav]');
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    const label = toggle.querySelector('.sr-only');
    if (label) label.textContent = open ? 'Close navigation' : 'Open navigation';
  };

  toggle.addEventListener('click', () => {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 860) setOpen(false);
  });
}

function markCurrentLink() {
  const path = window.location.pathname;
  for (const link of document.querySelectorAll('[data-nav-match]')) {
    const match = link.getAttribute('data-nav-match');
    const current =
      match === '/'
        ? path === '/' || path === '/index.html'
        : path === match || path.startsWith(`${match}/`);
    if (current) link.setAttribute('aria-current', 'page');
  }
}

export function initShell() {
  initMobileNavigation();
  markCurrentLink();

  for (const year of document.querySelectorAll('[data-year]')) {
    year.textContent = String(new Date().getFullYear());
  }

  const header = document.querySelector('.site-header');
  if (header) {
    const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
  }

  const authContainer = document.querySelector('[data-nav-auth]');
  if (authContainer) {
    getCurrentUser()
      .then((user) => {
        if (user) renderLoggedIn(authContainer, user);
        else renderLoggedOut(authContainer);
        syncProtectedNavLinks(user);
      })
      .catch(() => {
        renderLoggedOut(authContainer);
        syncProtectedNavLinks(null);
      });
  }
}
