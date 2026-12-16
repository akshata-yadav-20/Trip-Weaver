export function el(tag, className = '', text = undefined) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function append(parent, ...children) {
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return parent;
}

let toastRegion = null;

function getToastRegion() {
  if (toastRegion && toastRegion.isConnected) return toastRegion;
  toastRegion = document.getElementById('toast-region');
  if (!toastRegion) {
    toastRegion = el('div', 'toast-region');
    toastRegion.id = 'toast-region';
    toastRegion.setAttribute('aria-live', 'polite');
    toastRegion.setAttribute('aria-atomic', 'false');
    document.body.append(toastRegion);
  }
  return toastRegion;
}

export function showToast(message, type = 'default') {
  const region = getToastRegion();
  const toast = el('div', `toast toast-${type}`);
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  append(toast, el('span', 'toast-message', message));
  const close = el('button', 'toast-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Dismiss notification');
  close.addEventListener('click', () => toast.remove());
  toast.append(close);
  region.append(toast);
  window.setTimeout(() => toast.remove(), 5000);
}

export function setAlert(element, message, type = 'error') {
  if (!element) return;
  element.hidden = false;
  element.classList.add('form-alert');
  element.classList.remove('form-alert-error', 'form-alert-success', 'form-alert-info');
  element.classList.add(`form-alert-${type}`);
  element.setAttribute('role', type === 'error' ? 'alert' : 'status');
  element.textContent = message;
}

export function clearAlert(element) {
  if (!element) return;
  element.hidden = true;
  element.textContent = '';
}

export function clearFieldErrors(form) {
  if (!form) return;
  for (const error of form.querySelectorAll('[data-error-for]')) {
    error.textContent = '';
  }
  for (const input of form.querySelectorAll('[aria-invalid="true"]')) {
    input.removeAttribute('aria-invalid');
  }
}

export function setFieldError(form, field, message) {
  if (!form) return;
  const error = form.querySelector(`[data-error-for="${field}"]`);
  if (error) {
    error.textContent = message;
    if (!error.id) error.id = `field-error-${field}`;
  }
  const input = form.elements.namedItem(field);
  const controls =
    typeof RadioNodeList !== 'undefined' && input instanceof RadioNodeList
      ? [...input]
      : input
        ? [input]
        : [];
  for (const control of controls) {
    if (typeof control.setAttribute !== 'function') continue;
    control.setAttribute('aria-invalid', 'true');
    if (error) {
      const describedBy = new Set(
        (control.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
      );
      describedBy.add(error.id);
      control.setAttribute('aria-describedby', [...describedBy].join(' '));
    }
  }
}

export function parseDateValue(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const stringValue = String(value);
  let date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(stringValue)) {
    date = new Date(`${stringValue}T00:00:00`);
  } else if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(stringValue)) {
    date = new Date(`${stringValue.replace(' ', 'T')}Z`);
  } else {
    date = new Date(stringValue);
  }
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value, options = {}) {
  const date = parseDateValue(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options
  }).format(date);
}

export function initials(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 'Y';
  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

const buttonStates = new WeakMap();

export function setButtonLoading(button, loading, label = 'Please wait…') {
  if (!button) return;
  if (loading) {
    if (!buttonStates.has(button)) {
      buttonStates.set(button, {
        nodes: [...button.childNodes].map((node) => node.cloneNode(true)),
        disabled: button.disabled
      });
    }
    button.disabled = true;
    button.classList.add('is-loading');
    button.setAttribute('aria-busy', 'true');
    const spinner = el('span', 'spinner');
    spinner.setAttribute('aria-hidden', 'true');
    button.replaceChildren(spinner, document.createTextNode(label));
  } else {
    const state = buttonStates.get(button);
    button.classList.remove('is-loading');
    button.removeAttribute('aria-busy');
    if (state) {
      button.replaceChildren(...state.nodes.map((node) => node.cloneNode(true)));
      button.disabled = state.disabled;
      buttonStates.delete(button);
    } else {
      button.disabled = false;
    }
  }
}

export async function copyText(value) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const textarea = el('textarea', 'sr-only');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  if (!copied) throw new Error('Copy failed');
}

export function tripShareUrl(publicId) {
  return `${window.location.origin}/shared/${publicId}`;
}
