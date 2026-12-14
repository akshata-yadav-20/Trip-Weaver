/* TripWeaver India — UI primitives: toasts, modals, states */

import { escapeHtml, icon, refreshIcons, statusBadge } from './utils.js';

/* ---------------- Toasts ---------------- */

export function toast(message, { type = 'info', title = '', duration = 4200, action = null } = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return () => {};
  const icons = { success: 'check-circle-2', error: 'alert-circle', warning: 'alert-triangle', info: 'info' };
  const node = document.createElement('div');
  node.className = `toast ${type}`;
  node.setAttribute('role', type === 'error' ? 'alert' : 'status');
  node.innerHTML = `
    <span class="toast-icon">${icon(icons[type] || 'info')}</span>
    <span class="toast-body">
      ${title ? `<strong>${escapeHtml(title)}</strong>` : ''}
      <span>${escapeHtml(message)}</span>
      ${action ? `<button type="button" class="btn-link toast-action">${escapeHtml(action.label)}</button>` : ''}
    </span>
    <button type="button" class="toast-close" aria-label="Dismiss notification">${icon('x')}</button>
  `;
  root.appendChild(node);
  refreshIcons(node);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    node.classList.add('out');
    setTimeout(() => node.remove(), 240);
  };
  node.querySelector('.toast-close')?.addEventListener('click', close);
  if (action?.onClick) {
    node.querySelector('.toast-action')?.addEventListener('click', () => {
      close();
      action.onClick();
    });
  }
  if (duration > 0) setTimeout(close, duration);
  return close;
}

/* ---------------- Modal ---------------- */

let openModals = 0;

export function modal({
  title = '',
  body = '',
  footer = '',
  size = 'md',
  dismissible = true,
  onMount = null,
  onClose = null,
  className = ''
} = {}) {
  const host = document.getElementById('modal-root');
  if (!host) return { close: () => {}, root: null };
  const titleId = `modal-title-${Math.random().toString(36).slice(2, 9)}`;
  const overlay = document.createElement('div');
  overlay.className = 'modal-backdrop';
  overlay.innerHTML = `
    <div class="modal ${size === 'lg' ? 'lg' : size === 'sm' ? 'sm' : ''} ${className}" role="dialog" aria-modal="true" ${title ? `aria-labelledby="${titleId}"` : ''} tabindex="-1">
      <div class="modal-head">
        <h2 id="${titleId}">${escapeHtml(title)}</h2>
        ${dismissible ? `<button type="button" class="icon-btn modal-close" aria-label="Close dialog">${icon('x')}</button>` : ''}
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
    </div>
  `;
  host.appendChild(overlay);
  refreshIcons(overlay);
  openModals += 1;
  document.body.classList.add('no-scroll');
  const dialog = overlay.querySelector('.modal');
  const previouslyFocused = document.activeElement;

  const close = () => {
    overlay.classList.add('closing');
    setTimeout(() => {
      overlay.remove();
      openModals = Math.max(0, openModals - 1);
      if (!openModals) document.body.classList.remove('no-scroll');
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') previouslyFocused.focus({ preventScroll: true });
      if (onClose) onClose();
    }, 160);
  };

  const onKeydown = (event) => {
    if (event.key === 'Escape' && dismissible) {
      event.stopPropagation();
      close();
    }
    if (event.key === 'Tab') {
      const focusables = dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };
  overlay.addEventListener('keydown', onKeydown);
  overlay.addEventListener('mousedown', (event) => {
    if (event.target === overlay && dismissible) close();
  });
  overlay.querySelector('.modal-close')?.addEventListener('click', close);
  dialog.focus({ preventScroll: true });
  const firstField = dialog.querySelector('input, select, textarea, button.btn:not(.modal-close)');
  setTimeout(() => {
    if (firstField) firstField.focus({ preventScroll: true });
    else dialog.focus();
  }, 40);
  /* Defer so callbacks can safely reference the instance returned below. */
  if (onMount) queueMicrotask(() => onMount(dialog, close));

  return { close, root: dialog, overlay };
}

export function confirmDialog({
  title = 'Are you sure?',
  message = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false
} = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const instance = modal({
      title,
      size: 'sm',
      body: `<p class="muted" style="font-size:0.9rem">${escapeHtml(message)}</p>`,
      footer: `
        <button type="button" class="btn btn-ghost" data-cancel>${escapeHtml(cancelLabel)}</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm>${escapeHtml(confirmLabel)}</button>
      `,
      onClose: () => { if (!settled) resolve(false); },
      onMount: (dialog) => {
        dialog.querySelector('[data-cancel]').addEventListener('click', () => { settled = true; instance.close(); resolve(false); });
        dialog.querySelector('[data-confirm]').addEventListener('click', () => { settled = true; instance.close(); resolve(true); });
      }
    });
  });
}

export function promptDialog({ title, label, placeholder = '', value = '', confirmLabel = 'Save', multiline = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const field = multiline
      ? `<textarea class="textarea" name="value" placeholder="${escapeHtml(placeholder)}">${escapeHtml(value)}</textarea>`
      : `<input class="input" name="value" value="${escapeHtml(value)}" placeholder="${escapeHtml(placeholder)}">`;
    const instance = modal({
      title,
      size: 'sm',
      body: `<form data-prompt-form class="field"><label>${escapeHtml(label)}</label>${field}</form>`,
      footer: `
        <button type="button" class="btn btn-ghost" data-cancel>Cancel</button>
        <button type="button" class="btn btn-primary" data-confirm>${escapeHtml(confirmLabel)}</button>
      `,
      onClose: () => { if (!settled) resolve(null); },
      onMount: (dialog) => {
        const form = dialog.querySelector('[data-prompt-form]');
        const input = form.querySelector('[name="value"]');
        const submit = () => {
          const next = input.value.trim();
          if (!next) { input.focus(); input.setAttribute('aria-invalid', 'true'); return; }
          settled = true;
          instance.close();
          resolve(next);
        };
        dialog.querySelector('[data-confirm]').addEventListener('click', submit);
        dialog.querySelector('[data-cancel]').addEventListener('click', () => { settled = true; instance.close(); resolve(null); });
        form.addEventListener('submit', (event) => { event.preventDefault(); submit(); });
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' && !multiline) submit();
        });
      }
    });
  });
}

/* ---------------- Empty / error / skeleton ---------------- */

export function emptyState({ iconName = 'compass', title = 'Nothing here yet', body = '', action = null } = {}) {
  return `
    <div class="empty-state">
      <div class="icon-disc">${icon(iconName)}</div>
      <h3>${escapeHtml(title)}</h3>
      ${body ? `<p>${escapeHtml(body)}</p>` : ''}
      ${action ? `<a class="btn btn-primary" href="${escapeHtml(action.href || '#/')}" ${action.id ? `id="${escapeHtml(action.id)}"` : ''}>${action.iconName ? icon(action.iconName) : ''}${escapeHtml(action.label)}</a>` : ''}
    </div>
  `;
}

export function errorState(error, { retryLabel = 'Try again', retryId = 'retry-btn', compact = false } = {}) {
  const message = error?.message || 'Something went wrong while loading this page.';
  const code = error?.code ? `<span class="tiny muted">Reference: ${escapeHtml(error.code)}</span>` : '';
  if (compact) {
    return `<div class="data-note danger">${icon('alert-circle')}<span>${escapeHtml(message)} <button type="button" class="btn-link" id="${escapeHtml(retryId)}">${escapeHtml(retryLabel)}</button></span></div>`;
  }
  return `
    <div class="empty-state error-state">
      <div class="icon-disc">${icon('cloud-off')}</div>
      <h3>We couldn't load that</h3>
      <p>${escapeHtml(message)}</p>
      ${code}
      <button type="button" class="btn btn-primary" id="${escapeHtml(retryId)}">${icon('rotate-cw')}${escapeHtml(retryLabel)}</button>
    </div>
  `;
}

export function skeletonCards(count = 6, { media = true } = {}) {
  return `<div class="grid-auto">${Array.from({ length: count }, () => `<div class="skeleton skeleton-card" aria-hidden="true"></div>`).join('')}</div>`;
}

export function skeletonRows(count = 4) {
  return `<div class="stack">${Array.from({ length: count }, () => `
    <div class="card" style="padding:18px">
      <div class="skeleton skeleton-line lg"></div>
      <div class="skeleton skeleton-line"></div>
      <div class="skeleton skeleton-line short"></div>
    </div>
  `).join('')}</div>`;
}

export function inlineLoader(label = 'Loading…') {
  return `<div class="loading-inline" role="status"><span class="spinner" aria-hidden="true"></span><span>${escapeHtml(label)}</span></div>`;
}

export function setButtonLoading(button, loading) {
  if (!button) return;
  if (loading) {
    button.dataset.loading = 'true';
    button.disabled = true;
  } else {
    delete button.dataset.loading;
    button.disabled = false;
  }
}

/* ---------------- Page helpers ---------------- */

export function pageHero({ eyebrow, title, lede = '', actions = '', breadcrumb = '' }) {
  return `
    <section class="page-hero">
      <div class="container">
        ${breadcrumb ? `<nav class="breadcrumb" aria-label="Breadcrumb">${breadcrumb}</nav>` : ''}
        <div class="content-enter">
          ${eyebrow ? `<span class="eyebrow">${escapeHtml(eyebrow)}</span>` : ''}
          <h1>${title}</h1>
          ${lede ? `<p class="lede">${lede}</p>` : ''}
          ${actions ? `<div class="page-hero-actions">${actions}</div>` : ''}
        </div>
      </div>
    </section>
  `;
}

export function statusLegend({ compact = false } = {}) {
  const items = [
    { status: 'LIVE_VERIFIED', text: 'Fetched live from a public API moments ago.' },
    { status: 'SCHEDULED', text: 'Published dates or timetable; availability is not live.' },
    { status: 'ESTIMATED', text: 'Calculated from editable assumptions — expect variation.' },
    { status: 'DEMO', text: 'Deliberate demonstration content for this prototype.' }
  ];
  return `
    <div class="status-legend ${compact ? 'compact' : ''}">
      ${items.map((item) => `
        <div class="legend-item">
          ${statusBadge(item.status)}
          <p>${escapeHtml(item.text)}</p>
        </div>
      `).join('')}
    </div>
  `;
}

export function apiErrorMessage(error) {
  if (!error) return 'Something went wrong.';
  return error.message || 'Something went wrong. Please try again.';
}
