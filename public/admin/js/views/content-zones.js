// Editeur de zones : blocs de contenu editorial reordonnables par glisser-depose.

import { api, can } from '../api.js';
import { buildForm } from '../form.js';
import { el, esc, toast, confirmAction, openModal, rail, emptyState, squelette } from '../ui.js';
import { icon } from '../icons.js';

const TYPES_BLOC = [
  { value: 'texte', label: 'Texte' },
  { value: 'image', label: 'Image' },
  { value: 'image_legende', label: 'Image avec legende' },
  { value: 'citation', label: 'Citation' }
];

function champsPour(type) {
  const base = [
    { name: 'key', label: 'Cle unique', type: 'text', required: true, placeholder: 'ex: accueil.hero.titre1' },
    { name: 'block_type', label: 'Type de bloc', type: 'select', options: TYPES_BLOC, required: true },
    { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publie' }, { value: 'draft', label: 'Brouillon' }] }
  ];
  if (type === 'texte') {
    return [
      ...base,
      { name: 'niveau', label: 'Niveau', type: 'select', options: [{ value: 'titre', label: 'Titre' }, { value: 'paragraphe', label: 'Paragraphe' }] },
      { type: 'i18n-area', label: 'Contenu', rows: 4, required: true, keys: { fr: 'content_fr', en: 'content_en', ht: 'content_ht' } }
    ];
  }
  if (type === 'image') {
    return [...base, { name: 'image_data', label: 'Image', type: 'image', required: true }];
  }
  if (type === 'image_legende') {
    return [
      ...base,
      { name: 'image_data', label: 'Image', type: 'image', required: true },
      { type: 'i18n', label: 'Legende', keys: { fr: 'content_fr', en: 'content_en', ht: 'content_ht' } }
    ];
  }
  return [
    ...base,
    { type: 'i18n-area', label: 'Citation', rows: 3, required: true, keys: { fr: 'content_fr', en: 'content_en', ht: 'content_ht' } },
    { name: 'source_note', label: 'Attribution', type: 'text', placeholder: 'ex: Jean Dupont, beneficiaire' }
  ];
}

let root;
let groupes = {};

async function load() {
  if (!root) return;
  const host = root.querySelector('[data-zones-host]');
  host.innerHTML = squelette({ lignes: 4, colonnes: 3 });
  try {
    groupes = await api('/content/zones');
    renderZones(host);
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'warning');
  }
}

function renderZones(host) {
  const noms = Object.keys(groupes).sort();
  if (!noms.length) return (host.innerHTML = emptyState('Aucune zone de contenu pour le moment.', 'text-aa'));

  host.innerHTML = noms.map((zone) => `
    <div class="panel zone-panel" data-zone="${esc(zone)}">
      <h3>${esc(zone)}</h3>
      <ul class="zone-blocs" data-zone-list>
        ${groupes[zone].map((b) => blocLigne(b)).join('')}
      </ul>
      ${can('editor') ? `<button class="btn-ghost" data-add-bloc="${esc(zone)}">${icon('plus')} Ajouter un bloc</button>` : ''}
    </div>`).join('');

  host.querySelectorAll('[data-zone-list]').forEach((liste) => {
    if (can('editor')) rendreGlisserDepose(liste);
  });
}

function blocLigne(bloc) {
  const apercu = bloc.block_type === 'image' || bloc.block_type === 'image_legende'
    ? (bloc.image_url ? '<em>[image]</em>' : '<em>[image manquante]</em>')
    : esc((bloc.content_fr || '').slice(0, 60));
  return `<li class="zone-bloc" draggable="true" data-key="${esc(bloc.key)}">
    ${rail(bloc)}
    <span class="zone-bloc-type">${esc(bloc.block_type)}</span>
    <span class="zone-bloc-apercu">${apercu}</span>
    <span class="zone-bloc-actions">
      <button class="icon-btn" data-edit-bloc title="Modifier">${icon('pencil-simple')}</button>
      <button class="icon-btn danger" data-del-bloc title="Supprimer">${icon('trash')}</button>
    </span>
  </li>`;
}

function rendreGlisserDepose(liste) {
  let dragged = null;
  liste.addEventListener('dragstart', (e) => {
    dragged = e.target.closest('[data-key]');
    e.dataTransfer.effectAllowed = 'move';
  });
  liste.addEventListener('dragover', (e) => {
    e.preventDefault();
    const cible = e.target.closest('[data-key]');
    if (!cible || cible === dragged) return;
    const rect = cible.getBoundingClientRect();
    const apres = e.clientY > rect.top + rect.height / 2;
    liste.insertBefore(dragged, apres ? cible.nextSibling : cible);
  });
  liste.addEventListener('drop', async (e) => {
    e.preventDefault();
    const zone = liste.closest('[data-zone]').dataset.zone;
    const orderedKeys = Array.from(liste.querySelectorAll('[data-key]')).map((li) => li.dataset.key);
    try {
      await api(`/content/zones/${encodeURIComponent(zone)}/order`, { method: 'PUT', body: { orderedKeys } });
      toast('Ordre enregistre.', 'success');
    } catch (err) {
      toast(err.message, 'error');
      await load();
    }
  });
}

// `record` designe un bloc existant (mode edition) ; `prefill` sert uniquement
// a repeupler le formulaire d'ajout apres un changement de type de bloc, sans
// jamais etre confondu avec une edition (titre, sort_order, etc.).
function ouvrirFormulaire(zone, record, prefill) {
  const enModification = !!record;
  const type = record ? record.block_type : (prefill && prefill.block_type) || 'texte';

  // Le formulaire attend l'image sous la cle image_data, mais l'API ne renvoie
  // jamais que image_url : sans ce report, l'aperçu ne s'affiche pas et le
  // champ requis refuse l'enregistrement tant qu'un fichier n'est pas reuploade.
  const donneesForm = record
    ? (record.image_url ? { ...record, image_data: record.image_url } : record)
    : (prefill || { block_type: type, zone });

  let form = buildForm(champsPour(type), donneesForm);

  const modal = openModal({
    title: enModification ? 'Modifier le bloc' : 'Ajouter un bloc',
    body: form.node,
    width: '760px',
    actions: [
      { label: 'Annuler', className: 'btn-ghost', onClick: ({ close }) => close() },
      {
        label: 'Enregistrer',
        onClick: async ({ close }) => {
          const valeurs = await form.read();
          const erreurs = form.validate(valeurs);
          if (erreurs.length) return toast(erreurs[0], 'error');
          try {
            const positionMax = (groupes[zone] || []).reduce((max, b) => Math.max(max, b.sort_order), -1);
            await api('/content', {
              method: 'POST',
              body: { ...valeurs, zone, sort_order: record ? record.sort_order : positionMax + 1 }
            });
            toast(enModification ? 'Bloc modifie.' : 'Bloc ajoute.', 'success');
            close();
            await load();
          } catch (err) {
            toast(err.message, 'error');
          }
        }
      }
    ]
  });

  const selectType = form.node.querySelector('#f-block_type');
  if (selectType && !enModification) {
    selectType.onchange = () => {
      // On conserve au minimum la cle et le statut deja saisis : changer de
      // type de bloc ne doit pas effacer ce que l'utilisateur a tape.
      const key = form.get('key');
      const status = form.get('status');
      const nouveauPrefill = {
        block_type: selectType.value,
        zone,
        key: key ? key.value.trim() : '',
        status: status ? status.value : undefined
      };
      modal.close();
      ouvrirFormulaire(zone, null, nouveauPrefill);
    };
  }
}

function render(container) {
  root = el(`
    <section class="view" data-view="content-zones">
      <header class="view-head">
        <div>
          <h2>${icon('file-text')} Pages (blocs)</h2>
          <p class="view-desc">Zones de contenu editorial des pages publiques. Glissez pour reordonner.</p>
        </div>
      </header>
      <div data-zones-host></div>
    </section>`);

  container.appendChild(root);

  root.addEventListener('click', async (e) => {
    const addBtn = e.target.closest('[data-add-bloc]');
    if (addBtn) return ouvrirFormulaire(addBtn.dataset.addBloc, null);

    const editBtn = e.target.closest('[data-edit-bloc]');
    if (editBtn) {
      const li = editBtn.closest('[data-key]');
      const zone = li.closest('[data-zone]').dataset.zone;
      const bloc = groupes[zone].find((b) => b.key === li.dataset.key);
      return ouvrirFormulaire(zone, bloc);
    }

    const delBtn = e.target.closest('[data-del-bloc]');
    if (delBtn) {
      const li = delBtn.closest('[data-key]');
      const ok = await confirmAction('Supprimer ce bloc definitivement ?');
      if (!ok) return;
      try {
        await api(`/content/${encodeURIComponent(li.dataset.key)}`, { method: 'DELETE' });
        toast('Bloc supprime.', 'success');
        await load();
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  });

  return root;
}

export default { id: 'content-zones', label: 'Pages (blocs)', icon: 'file-text', render, load, reload: load };
