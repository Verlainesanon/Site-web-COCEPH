// Journal d'audit : qui a fait quoi, quand. Lecture seule, reserve au proprietaire.

import { api } from '../api.js';
import { el, esc, toast, spinner, emptyState, downloadCsv } from '../ui.js';

const COLUMNS = [
  { field: 'created_at', label: 'Horodatage' },
  { field: 'actor_username', label: 'Auteur' },
  { field: 'action', label: 'Action' },
  { field: 'entity_type', label: 'Entite' },
  { field: 'entity_id', label: 'Identifiant' }
];

let root;
let logs = [];
let filter = '';

async function load() {
  if (!root) return;
  const host = root.querySelector('[data-logs]');
  host.innerHTML = spinner();
  try {
    logs = await api('/audit?limit=300');
    renderLogs();
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'ph-lock');
  }
}

function renderLogs() {
  const host = root.querySelector('[data-logs]');
  const q = filter.trim().toLowerCase();
  const list = q ? logs.filter((l) => `${l.action} ${l.actor_username} ${l.entity_type}`.toLowerCase().includes(q)) : logs;
  if (!list.length) return (host.innerHTML = emptyState('Aucune entree dans le journal.', 'ph-clock-counter-clockwise'));

  host.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr>${COLUMNS.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead>
        <tbody>${list
          .map((l) => `<tr>
            <td>${esc(new Date(l.created_at).toLocaleString('fr-FR'))}</td>
            <td><strong>${esc(l.actor_username || 'systeme')}</strong></td>
            <td><code>${esc(l.action)}</code></td>
            <td>${esc(l.entity_type || '')}</td>
            <td>${esc(l.entity_id || '')}</td>
          </tr>`)
          .join('')}</tbody>
      </table>
    </div>
    <p class="view-desc" style="margin-top:0.75rem">${list.length} entree(s) affichee(s).</p>`;
}

function render(container) {
  root = el(`
    <section class="view" data-view="audit">
      <header class="view-head">
        <div>
          <h2><i class="ph ph-clock-counter-clockwise"></i> Journal d'audit</h2>
          <p class="view-desc">Trace de toutes les actions d'administration.</p>
        </div>
        <div class="view-actions">
          <input type="search" class="search-input" placeholder="Filtrer..." data-search />
          <button class="btn-ghost" data-export><i class="ph ph-download-simple"></i> CSV</button>
          <button class="btn-ghost" data-refresh><i class="ph ph-arrows-clockwise"></i></button>
        </div>
      </header>
      <div data-logs></div>
    </section>`);

  container.appendChild(root);

  const searchInput = root.querySelector('[data-search]');
  let timer;
  searchInput.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { filter = searchInput.value; renderLogs(); }, 180);
  });

  root.querySelector('[data-refresh]').onclick = load;
  root.querySelector('[data-export]').onclick = () => {
    if (!logs.length) return toast('Rien a exporter.', 'error');
    downloadCsv('journal-audit.csv', logs, COLUMNS);
  };

  return root;
}

export default { id: 'audit', label: 'Journal d\'audit', icon: 'ph-clock-counter-clockwise', render, load, reload: load };
