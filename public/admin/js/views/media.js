// Mediatheque : televersement centralise, reutilisation des images par URL.

import { api, can, toDataUrl } from '../api.js';
import { el, esc, fmtDate, toast, spinner, emptyState, confirmAction, openModal } from '../ui.js';

let root;
let items = [];
let search = '';

function fmtSize(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} Ko`;
  return `${(n / 1024 / 1024).toFixed(1)} Mo`;
}

async function load() {
  if (!root) return;
  const host = root.querySelector('[data-grid]');
  host.innerHTML = spinner();
  try {
    items = await api('/media');
    renderGrid();
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'ph-warning');
  }
}

function renderGrid() {
  const host = root.querySelector('[data-grid]');
  const q = search.trim().toLowerCase();
  const list = q
    ? items.filter((i) => `${i.title} ${i.alt_text} ${i.folder}`.toLowerCase().includes(q))
    : items;

  if (!list.length) return (host.innerHTML = emptyState('Aucun media. Televersez votre premiere image.', 'ph-images'));

  host.innerHTML = `<div class="media-grid">${list
    .map((m) => `
      <figure class="media-card" data-id="${esc(m.id)}">
        ${String(m.mime_type || '').startsWith('image/')
          ? `<img src="${esc(m.url)}" alt="${esc(m.alt_text || '')}" loading="lazy" />`
          : '<div class="media-file"><i class="ph ph-file"></i></div>'}
        <figcaption>
          <strong>${esc(m.title || 'Sans titre')}</strong>
          <span>${esc(fmtSize(m.size_bytes))} — ${fmtDate(m.created_at)}</span>
        </figcaption>
        <div class="media-actions">
          <button class="icon-btn" data-copy title="Copier l'URL"><i class="ph ph-link"></i></button>
          <button class="icon-btn" data-open title="Ouvrir"><i class="ph ph-arrow-square-out"></i></button>
          ${can('editor') ? '<button class="icon-btn danger" data-del title="Supprimer"><i class="ph ph-trash"></i></button>' : ''}
        </div>
      </figure>`)
    .join('')}</div>`;
}

function openUpload() {
  const body = el(`<div class="form-grid">
    <div class="field field-wide"><label>Fichier</label><input type="file" id="mu-file" accept="image/*,.pdf" /></div>
    <div class="field"><label>Titre</label><input type="text" id="mu-title" /></div>
    <div class="field"><label>Dossier</label><input type="text" id="mu-folder" placeholder="general" /></div>
    <div class="field field-wide"><label>Texte alternatif (accessibilite)</label><input type="text" id="mu-alt" /></div>
  </div>`);

  openModal({
    title: 'Televerser un media',
    body,
    actions: [
      { label: 'Annuler', className: 'btn-ghost', onClick: ({ close }) => close() },
      {
        label: 'Televerser',
        onClick: async ({ close }) => {
          const file = body.querySelector('#mu-file').files[0];
          if (!file) return toast('Choisissez un fichier.', 'error');
          try {
            await api('/media/upload', {
              method: 'POST',
              body: {
                dataUrl: await toDataUrl(file),
                title: body.querySelector('#mu-title').value.trim() || file.name,
                alt_text: body.querySelector('#mu-alt').value.trim(),
                folder: body.querySelector('#mu-folder').value.trim() || 'general'
              }
            });
            toast('Media televerse.', 'success');
            close();
            await load();
          } catch (err) {
            toast(err.message, 'error');
          }
        }
      }
    ]
  });
}

function render(container) {
  root = el(`
    <section class="view" data-view="media">
      <header class="view-head">
        <div>
          <h2><i class="ph ph-images"></i> Mediatheque</h2>
          <p class="view-desc">Toutes les images et documents du site, reutilisables par URL.</p>
        </div>
        <div class="view-actions">
          <input type="search" class="search-input" placeholder="Rechercher..." data-search />
          ${can('editor') ? '<button class="btn-primary" data-upload><i class="ph ph-upload-simple"></i> Televerser</button>' : ''}
        </div>
      </header>
      <div data-grid></div>
    </section>`);

  container.appendChild(root);

  const searchInput = root.querySelector('[data-search]');
  let timer;
  searchInput.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { search = searchInput.value; renderGrid(); }, 180);
  });

  const uploadBtn = root.querySelector('[data-upload]');
  if (uploadBtn) uploadBtn.onclick = openUpload;

  root.addEventListener('click', async (e) => {
    const card = e.target.closest('.media-card');
    if (!card) return;
    const item = items.find((i) => String(i.id) === card.dataset.id);
    if (!item) return;

    if (e.target.closest('[data-copy]')) {
      await navigator.clipboard.writeText(item.url);
      return toast('URL copiee.', 'success');
    }
    if (e.target.closest('[data-open]')) return window.open(item.url, '_blank', 'noopener');
    if (e.target.closest('[data-del]')) {
      const ok = await confirmAction('Supprimer ce media ? Les pages qui l\'utilisent afficheront une image manquante.');
      if (!ok) return;
      try {
        await api(`/media/${item.id}`, { method: 'DELETE' });
        toast('Media supprime.', 'success');
        await load();
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  });

  return root;
}

export default { id: 'media', label: 'Mediatheque', icon: 'ph-images', render, load, reload: load };
