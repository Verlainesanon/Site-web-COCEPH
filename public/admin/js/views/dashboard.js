import { api } from '../api.js';
import { el, esc, fmtDate, fmtMoney, spinner, emptyState } from '../ui.js';
import { icon } from '../icons.js';

const CARDS = [
  { key: 'news', label: 'Actualites publiees', icon: 'newspaper' },
  { key: 'projects', label: 'Projets', icon: 'folders' },
  { key: 'contacts', label: 'Messages recus', icon: 'envelope-simple' },
  { key: 'unread_contacts', label: 'Messages non lus', icon: 'bell', tone: 'warn' },
  { key: 'volunteers', label: 'Benevoles inscrits', icon: 'hand-heart' },
  { key: 'subscribers', label: 'Abonnes newsletter', icon: 'paper-plane-tilt' },
  { key: 'donations_total', label: 'Dons collectes', icon: 'hand-coins', money: true },
  { key: 'donations_pending', label: 'Dons en attente', icon: 'hourglass', tone: 'warn' }
];

let root;

async function load() {
  if (!root) return;
  const host = root.querySelector('[data-cards]');
  host.innerHTML = spinner();
  try {
    const stats = await api('/stats');
    host.innerHTML = CARDS
      .filter((c) => stats[c.key] !== undefined)
      .map((c) => `
        <div class="stat-card ${c.tone ? 'tone-' + c.tone : ''}">
          <div class="stat-label">${icon(c.icon)} ${esc(c.label)}</div>
          <div class="stat-value">${esc(c.money ? fmtMoney(stats[c.key], 'HTG') : stats[c.key])}</div>
        </div>`)
      .join('');

    renderActivity(stats.recent_activity || []);
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'warning');
  }
}

function renderActivity(items) {
  const host = root.querySelector('[data-activity]');
  if (!items.length) return (host.innerHTML = emptyState('Aucune activite recente.', 'clock-counter-clockwise'));
  host.innerHTML = `<ul class="activity">${items
    .map((a) => `<li>
      <span class="activity-action">${esc(a.action)}</span>
      <span class="activity-meta">${esc(a.actor || 'systeme')} — ${fmtDate(a.created_at)}</span>
    </li>`)
    .join('')}</ul>`;
}

function render(container) {
  root = el(`
    <section class="view" data-view="dashboard">
      <header class="view-head">
        <div>
          <h2>${icon('squares-four')} Vue d'ensemble</h2>
          <p class="view-desc">Etat du site en un coup d'oeil.</p>
        </div>
        <div class="view-actions">
          <button class="btn-ghost" data-refresh>${icon('arrows-clockwise')} Actualiser</button>
        </div>
      </header>
      <div class="card-grid" data-cards></div>
      <h3 class="section-title">Activite recente</h3>
      <div data-activity></div>
    </section>`);

  container.appendChild(root);
  root.querySelector('[data-refresh]').onclick = load;
  return root;
}

export default { id: 'dashboard', label: 'Tableau de bord', icon: 'squares-four', render, load, reload: load };
