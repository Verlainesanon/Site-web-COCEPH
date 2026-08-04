import { createCrudView } from '../crud.js';
import { esc, statusBadge } from '../ui.js';

export default createCrudView({
  id: 'impact',
  label: 'Chiffres d\'impact',
  icon: 'ph-chart-line-up',
  description: 'Indicateurs affiches sur la page Impact et la page d\'accueil.',
  endpoint: '/impact',
  searchFields: ['key', 'label_fr'],
  columns: [
    { field: 'key', label: 'Cle', render: (r) => `<code>${esc(r.key)}</code>` },
    { field: 'label_fr', label: 'Libelle (FR)', render: (r) => `<strong>${esc(r.label_fr)}</strong>` },
    { field: 'value', label: 'Valeur', render: (r) => `${esc(Number(r.value || 0).toLocaleString('fr-FR'))}${esc(r.suffix || '')}` },
    { field: 'source_note', label: 'Source' },
    { field: 'status', label: 'Statut', render: (r) => statusBadge(r.status, 'draft') }
  ],
  fields: [
    { name: 'key', label: 'Cle unique', type: 'text', required: true, placeholder: 'ex: beneficiaires' },
    { type: 'i18n', label: 'Libelle', required: true, keys: { fr: 'label_fr', en: 'label_en', ht: 'label_ht' } },
    { name: 'value', label: 'Valeur', type: 'number', required: true },
    { name: 'suffix', label: 'Suffixe', type: 'text', placeholder: 'ex: + ou %' },
    { name: 'source_note', label: 'Source du chiffre', type: 'text', help: 'Obligatoire en interne : d\'ou vient ce chiffre ?' },
    { name: 'sort_order', label: 'Ordre d\'affichage', type: 'number' },
    { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publie' }, { value: 'draft', label: 'Brouillon' }] }
  ]
});
