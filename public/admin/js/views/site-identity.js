// Espace admin pour l'identite du site : logo et coordonnees, stockes dans
// la table settings existante (meme mecanisme que les parametres financiers).
import { api, can, toDataUrl } from '../api.js';
import { el, esc, toast, spinner, emptyState } from '../ui.js';
import { icon } from '../icons.js';

const FIELDS = [
  { key: 'ORG_NAME', label: 'Nom de l\'organisation' },
  { key: 'ORG_TAGLINE', label: 'Slogan / sous-titre' },
  { key: 'ORG_EMAIL', label: 'Email de contact' },
  { key: 'ORG_PHONE', label: 'Téléphone' },
  { key: 'ORG_ADDRESS', label: 'Adresse' }
];

let root;

function render(container) {
  root = el(`
    <section class="view" data-view="site-identity">
      <header class="view-head">
        <div>
          <h2>${icon('hexagon')} Identité du site</h2>
          <p class="view-desc">Logo et coordonnées affichés dans le menu et le pied de page de toutes les pages.</p>
        </div>
      </header>
      <div class="panel" data-identity></div>
    </section>
  `);
  container.appendChild(root);
}

async function load() {
  if (!root) return;
  const host = root.querySelector('[data-identity]');
  host.innerHTML = spinner();

  if (!can('viewer')) {
    host.innerHTML = emptyState('Accès réservé.', 'lock');
    return;
  }

  try {
    const settings = await api('/settings');
    const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
    const canWrite = can('treasurer');

    host.innerHTML = `
      <div class="form-grid">
        <div class="field field-wide">
          <label>Logo du site</label>
          <input type="file" id="id-logo" accept="image/*" ${canWrite ? '' : 'disabled'} />
          ${map.ORG_LOGO ? `<div class="field-preview"><img src="${esc(map.ORG_LOGO)}" alt="" style="max-height:80px" /></div>` : ''}
          <small class="field-help">Remplace le logo affiché sur tout le site.</small>
        </div>
        ${FIELDS.map((f) => `
          <div class="field">
            <label for="id-${f.key}">${esc(f.label)}</label>
            <input type="text" id="id-${f.key}" value="${esc(map[f.key] || '')}" ${canWrite ? '' : 'disabled'} />
          </div>
        `).join('')}
      </div>
      ${canWrite ? '<button class="btn-primary" data-save-identity style="margin-top:16px">Enregistrer</button>' : ''}
    `;

    const saveBtn = host.querySelector('[data-save-identity]');
    if (saveBtn) {
      saveBtn.onclick = async () => {
        try {
          const settingsToSave = FIELDS.map((f) => ({ key: f.key, value: host.querySelector(`#id-${f.key}`).value.trim() }));
          const file = host.querySelector('#id-logo')?.files[0];
          if (file) settingsToSave.push({ key: 'ORG_LOGO', value: await toDataUrl(file) });

          await api('/settings', { method: 'POST', body: { settings: settingsToSave } });
          toast('Identité du site enregistrée.', 'success');
          await load();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'warning');
  }
}

export default { id: 'site-identity', label: 'Identité du site', icon: 'hexagon', render, load, reload: load };
