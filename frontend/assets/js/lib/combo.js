/* TripWeaver India — accessible combobox helper for city / destination pickers */

import { escapeHtml } from './utils.js';

export function createComboMarkup({ name, id = name, placeholder = '', label = '', value = '', required = false }) {
  return `
    <div class="field">
      ${label ? `<label for="${escapeHtml(id)}">${escapeHtml(label)}</label>` : ''}
      <div class="combo" data-combo="${escapeHtml(name)}">
        <input class="input" id="${escapeHtml(id)}" type="text" placeholder="${escapeHtml(placeholder)}" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${escapeHtml(id)}-list" value="${escapeHtml(value)}" ${required ? 'required' : ''}>
        <input type="hidden" name="${escapeHtml(name)}" value="">
        <div class="combo-list" id="${escapeHtml(id)}-list" role="listbox"></div>
      </div>
    </div>
  `;
}

export function attachCombo(root, items, {
  getLabel = (item) => item.name,
  getMeta = (item) => item.stateName || item.region || '',
  onSelect = null,
  emptyText = 'No matches',
  initialId = ''
} = {}) {
  const wrapper = root.querySelector('[data-combo]');
  if (!wrapper) return null;
  const input = wrapper.querySelector('input[type="text"]');
  const hidden = wrapper.querySelector('input[type="hidden"]');
  const list = wrapper.querySelector('.combo-list');
  let activeIndex = -1;
  let current = [];

  const close = () => {
    list.classList.remove('open');
    input.setAttribute('aria-expanded', 'false');
    activeIndex = -1;
  };
  const open = () => {
    list.classList.add('open');
    input.setAttribute('aria-expanded', 'true');
  };
  const render = (query) => {
    const term = query.trim().toLowerCase();
    current = items
      .filter((item) => !term || getLabel(item).toLowerCase().includes(term) || String(getMeta(item)).toLowerCase().includes(term))
      .slice(0, 8);
    if (!current.length) {
      list.innerHTML = `<div class="combo-empty">${escapeHtml(emptyText)}</div>`;
      open();
      return;
    }
    list.innerHTML = current.map((item, index) => `
      <button type="button" class="combo-option" role="option" data-index="${index}" id="combo-${index}">
        <span>${escapeHtml(getLabel(item))}</span>
        <span class="meta">${escapeHtml(getMeta(item) || '')}</span>
      </button>
    `).join('');
    activeIndex = -1;
    open();
  };
  const choose = (item) => {
    input.value = getLabel(item);
    hidden.value = item.id || '';
    close();
    if (onSelect) onSelect(item);
  };
  if (initialId) {
    const found = items.find((item) => item.id === initialId);
    if (found) {
      hidden.value = found.id;
      if (!input.value) input.value = getLabel(found);
    }
  }
  input.addEventListener('input', () => {
    hidden.value = '';
    render(input.value);
  });
  input.addEventListener('focus', () => render(input.value));
  input.addEventListener('keydown', (event) => {
    if (!list.classList.contains('open') && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      render(input.value);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeIndex = Math.min(current.length - 1, activeIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = Math.max(0, activeIndex - 1);
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      choose(current[activeIndex]);
      return;
    } else if (event.key === 'Escape') {
      close();
    } else {
      return;
    }
    list.querySelectorAll('.combo-option').forEach((option, index) => {
      option.classList.toggle('active', index === activeIndex);
      option.setAttribute('aria-selected', String(index === activeIndex));
    });
    const active = list.querySelector('.combo-option.active');
    if (active) {
      input.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView({ block: 'nearest' });
    }
  });
  list.addEventListener('mousedown', (event) => {
    const button = event.target.closest('[data-index]');
    if (!button) return;
    event.preventDefault();
    choose(current[Number(button.dataset.index)]);
  });
  input.addEventListener('blur', () => setTimeout(close, 160));
  return { input, hidden, choose, close, setValue: (id, label = '') => { hidden.value = id; input.value = label; } };
}

export function comboValue(form, name) {
  return form.querySelector(`input[type="hidden"][name="${name}"]`)?.value || '';
}
