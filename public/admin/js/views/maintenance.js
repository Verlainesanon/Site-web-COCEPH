// Mode maintenance du site public, reserve au proprietaire (super admin).
// Quand il est actif, les visiteurs voient une page d'attente ; un
// administrateur connecte continue de voir le site, avec un bandeau.
import { api, can } from '../api.js';
import { el, esc, toast, spinner, emptyState, confirmAction } from '../ui.js';
import { icon } from '../icons.js';

const MESSAGE_MAX = 500;

let root;

function render(container) {
  root = el(`
    <section class="view" data-view="maintenance">
      <header class="view-head">
        <div>
          <h2>${icon('warning')} Maintenance du site</h2>
          <p class="view-desc">Ferme temporairement le site aux visiteurs, le temps d'une mise à jour.</p>
        </div>
      </header>
      <div class="panel" data-maintenance></div>
    </section>
  `);
  container.appendChild(root);
}

function annoncer(etat) {
  window.dispatchEvent(new CustomEvent('cocpeh:maintenance', { detail: etat }));
}

function dessiner(host, etat) {
  const actif = etat.enabled;
  host.innerHTML = `
    <div class="maintenance-etat${actif ? ' maintenance-etat-actif' : ''}">
      <span class="badge ${actif ? 'badge-warn' : 'badge-ok'}">${actif ? 'Site en maintenance' : 'Site en ligne'}</span>
      <p>${actif
        ? 'Les visiteurs voient la page de maintenance. Vous, connecté à l\'administration, voyez toujours le site avec un bandeau de rappel.'
        : 'Le site est visible par tout le monde.'}</p>
    </div>
    <div class="field field-wide">
      <label for="maintenance-message">Message pour les visiteurs (facultatif)</label>
      <textarea id="maintenance-message" rows="3" maxlength="${MESSAGE_MAX}" placeholder="Ex. : Nous mettons le site à jour. Retour prévu à 18 h.">${esc(etat.message)}</textarea>
      <small class="field-help">Vide : un message par défaut s'affiche en français, anglais ou créole selon la langue du visiteur.</small>
    </div>
    <div class="maintenance-actions">
      <button class="${actif ? 'btn-primary' : 'btn-danger'}" data-basculer>
        ${actif ? 'Remettre le site en ligne' : 'Mettre le site en maintenance'}
      </button>
      ${actif ? '<button class="btn-ghost" data-message>Mettre à jour le message</button>' : ''}
    </div>
    <p class="field-help">Pensez à remettre le site en ligne rapidement : Google peut passer pendant la maintenance.</p>
  `;

  const message = () => host.querySelector('#maintenance-message').value.trim();

  const envoyer = async (enabled, succes) => {
    try {
      const nouvel = await api('/maintenance', { method: 'PUT', body: { enabled, message: message() } });
      toast(succes, 'success');
      annoncer(nouvel);
      dessiner(host, nouvel);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  host.querySelector('[data-basculer]').onclick = async () => {
    if (!actif) {
      const ok = await confirmAction('Mettre le site en maintenance ? Les visiteurs ne verront plus que la page de maintenance.');
      if (!ok) return;
      await envoyer(true, 'Site en maintenance.');
    } else {
      await envoyer(false, 'Site remis en ligne.');
    }
  };

  const boutonMessage = host.querySelector('[data-message]');
  if (boutonMessage) boutonMessage.onclick = () => envoyer(true, 'Message mis à jour.');
}

async function load() {
  if (!root) return;
  const host = root.querySelector('[data-maintenance]');
  host.innerHTML = spinner();

  if (!can('owner')) {
    host.innerHTML = emptyState('Réservé au propriétaire du site.', 'lock');
    return;
  }

  try {
    const etat = await api('/maintenance');
    annoncer(etat);
    dessiner(host, etat);
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'warning');
  }
}

export default { id: 'maintenance', label: 'Maintenance du site', icon: 'warning', render, load, reload: load };
