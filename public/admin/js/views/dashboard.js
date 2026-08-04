import { api } from '../api.js';
import { el, esc, fmtDate, fmtMoney, spinner, emptyState } from '../ui.js';

const CARDS = [
  { key: 'news', label: 'Actualites publiees', icon: 'ph-newspaper' },
  { key: 'projects', label: 'Projets', icon: 'ph-folders' },
  { key: 'contacts', label: 'Messages recus', icon: 'ph-envelope-simple' },
  { key: 'unread_contacts', label: 'Messages non lus', icon: 'ph-bell', tone: 'warn' },
  { key: 'volunteers', label: 'Benevoles inscrits', icon: 'ph-hand-heart' },
  { key: 'subscribers', label: 'Abonnes newsletter', icon: 'ph-paper-plane-tilt' },
  { key: 'donations_total', label: 'Dons collectes', icon: 'ph-hand-coins', money: true },
  { key: 'donations_pending', label: 'Dons en attente', icon: 'ph-hourglass', tone: 'warn' }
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
          <div class="stat-label"><i class="ph ${c.icon}"></i> ${esc(c.label)}</div>
          <div class="stat-value">${esc(c.money ? fmtMoney(stats[c.key], 'HTG') : stats[c.key])}</div>
        </div>`)
      .join('');

    renderActivity(stats.recent_activity || []);
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'ph-warning');
  }
}

function renderActivity(items) {
  const host = root.querySelector('[data-activity]');
  if (!items.length) return (host.innerHTML = emptyState('Aucune activite recente.', 'ph-clock-counter-clockwise'));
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
          <h2><i class="ph ph-squares-four"></i> Vue d'ensemble</h2>
          <p class="view-desc">Etat du site en un coup d'oeil.</p>
        </div>
        <div class="view-actions">
          <button class="btn-ghost" data-refresh><i class="ph ph-arrows-clockwise"></i> Actualiser</button>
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

export default { id: 'dashboard', label: 'Tableau de bord', icon: 'ph-squares-four', render, load, reload: load };
