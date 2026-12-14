/* Travel journal entries */

import { api } from '../lib/api.js';
import { register, navigate } from '../lib/router.js';
import { escapeHtml, icon, formatDateShort, refreshIcons } from '../lib/utils.js';
import { pageHero, errorState, inlineLoader, emptyState, toast, confirmDialog, setButtonLoading, modal } from '../lib/ui.js';

export const journalPage = {
  title: 'Travel journal — TripWeaver',
  async render() {
    return `
      ${pageHero({
        eyebrow: 'Travel journal',
        title: 'Write the trip down while it is fresh.',
        lede: 'Private entries tied to a date and optionally an itinerary. Photos are URLs you host elsewhere — TripWeaver never stores image files.',
        actions: `<button class="btn btn-primary" id="new-entry">${icon('plus')}New entry</button><a class="btn btn-ghost" href="#/trips">${icon('luggage')}My trips</a>`
      })}
      <section class="section-tight">
        <div class="container" id="journal-host">${inlineLoader('Loading your journal…')}</div>
      </section>
    `;
  },

  async mount(ctx, root) {
    const host = root.querySelector('#journal-host');

    const render = (entries) => {
      if (!entries.length) {
        host.innerHTML = emptyState({ iconName: 'book-open', title: 'No journal entries yet', body: 'Write your first entry below.', action: { label: 'New entry', href: '#' } });
        return;
      }
      host.innerHTML = `<div class="grid-2">${entries.map((entry) => `
        <article class="card journal-entry card-hover">
          <div class="between">
            <div>
              <span class="tiny muted">${formatDateShort(entry.entryDate)}</span>
              <h3>${escapeHtml(entry.title)}</h3>
              ${entry.itineraryId ? `<p class="tiny muted">${icon('map')} Linked to itinerary ${escapeHtml(entry.itineraryId)}</p>` : ''}
            </div>
            <button type="button" class="icon-btn" data-delete-entry="${escapeHtml(entry.id)}" aria-label="Delete entry">${icon('trash-2')}</button>
          </div>
          <p class="desc small mt-1">${escapeHtml(entry.content)}</p>
          ${entry.imageUrl ? `<img src="${escapeHtml(entry.imageUrl)}" alt="Journal photo" loading="lazy" style="width:100%;border-radius:var(--radius-md);margin-top:8px">` : ''}
        </article>
      `).join('')}</div>`;
      refreshIcons(host);
    };

    try {
      const data = await api.get('/journal');
      render(Array.isArray(data) ? data : data.items || []);
    } catch (error) {
      host.innerHTML = errorState(error, { retryId: 'journal-retry' });
      host.querySelector('#journal-retry')?.addEventListener('click', () => journalPage.mount(ctx, root));
    }

    root.querySelector('#new-entry')?.addEventListener('click', openNewEntry);

    host.addEventListener('click', async (event) => {
      const remove = event.target.closest('[data-delete-entry]');
      if (!remove) return;
      const confirmed = await confirmDialog({ title: 'Delete this entry?', message: 'It cannot be restored.', confirmLabel: 'Delete entry', danger: true });
      if (!confirmed) return;
      try {
        await api.delete(`/journal/${encodeURIComponent(remove.dataset.deleteEntry)}`);
        toast('Entry deleted.', { type: 'success' });
        journalPage.mount(ctx, root);
      } catch (requestError) { toast(requestError.message, { type: 'error' }); }
    });
  }
};

function openNewEntry() {
  const instance = modal({
    title: 'New journal entry',
    size: 'md',
    body: `
      <form id="journal-form" class="form-grid">
        <div class="field"><label for="journal-title">Title</label><input class="input" id="journal-title" name="title" required minlength="3" maxlength="140" placeholder="e.g. Why the train beats the flight to the hills"></div>
        <div class="field"><label for="journal-date">Entry date</label><input class="input" id="journal-date" name="entryDate" type="date" required></div>
        <div class="field full"><label for="journal-itinerary">Linked itinerary id <span class="optional">optional</span></label><input class="input" id="journal-itinerary" name="itineraryId" maxlength="60" placeholder="Leave empty for a standalone entry"></div>
        <div class="field full"><label for="journal-content">Entry</label><textarea class="textarea" id="journal-content" name="content" required maxlength="5000" placeholder="What happened, what you ate, what you would do differently…"></textarea></div>
        <div class="field full"><label for="journal-image">Photo URL <span class="optional">optional</span> <span class="tiny muted">https only</span></label><input class="input" id="journal-image" name="imageUrl" type="url" maxlength="500" placeholder="https://example.com/photo.jpg"></div>
        <div class="form-error full" id="journal-error" role="alert"></div>
      </form>
    `,
    footer: '<button type="button" class="btn btn-ghost" data-cancel>Cancel</button><button type="button" class="btn btn-primary" id="save-entry">${icon("plus")}Save entry</button>',
    onMount: (dialog) => {
      dialog.querySelector('#journal-date')?.setAttribute('value', new Date().toISOString().slice(0, 10));
      dialog.querySelector('[data-cancel]')?.addEventListener('click', instance.close);
      dialog.querySelector('#save-entry')?.addEventListener('click', async () => {
        const form = dialog.querySelector('#journal-form');
        const error = dialog.querySelector('#journal-error');
        error.textContent = '';
        const data = Object.fromEntries(new FormData(form).entries());
        if (!data.title.trim() || !data.content.trim()) { error.textContent = 'Title and entry are required.'; return; }
        if (data.imageUrl && !/^https:\/\//.test(data.imageUrl)) { error.textContent = 'Image URL must use https.'; return; }
        const button = dialog.querySelector('#save-entry');
        setButtonLoading(button, true);
        try {
          await api.post('/journal', {
            title: data.title.trim(),
            content: data.content.trim(),
            entryDate: data.entryDate,
            itineraryId: data.itineraryId || null,
            imageUrl: data.imageUrl || null
          });
          instance.close();
          toast('Entry saved.', { type: 'success' });
          journalPage.mount({ params: {} }, document.querySelector('#app'));
        } catch (requestError) {
          error.textContent = requestError.message;
          setButtonLoading(button, false);
        }
      });
    }
  });
}

register('/journal', journalPage, { auth: true });
