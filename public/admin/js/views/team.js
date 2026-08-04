import { createCrudView } from '../crud.js';
import { esc, statusBadge } from '../ui.js';

export default createCrudView({
  id: 'team',
  label: 'Equipe',
  icon: 'ph-users-three',
  description: 'Membres affiches sur la page A propos.',
  endpoint: '/team',
  searchFields: ['name', 'role_fr'],
  columns: [
    { field: 'photo_url', label: '', sortable: false, render: (r) => (r.photo_url ? `<img class="thumb" src="${esc(r.photo_url)}" alt="" />` : ''), csv: (r) => r.photo_url },
    { field: 'name', label: 'Nom', render: (r) => `<strong>${esc(r.name)}</strong>` },
    { field: 'role_fr', label: 'Fonction' },
    { field: 'sort_order', label: 'Ordre' },
    { field: 'status', label: 'Statut', render: (r) => statusBadge(r.status, 'draft') }
  ],
  fields: [
    { name: 'name', label: 'Nom complet', type: 'text', required: true },
    { type: 'i18n', label: 'Fonction', required: true, keys: { fr: 'role_fr', en: 'role_en', ht: 'role_ht' } },
    { type: 'i18n-area', label: 'Biographie', rows: 4, keys: { fr: 'bio_fr', en: 'bio_en', ht: 'bio_ht' } },
    { name: 'photo_url', label: 'Photo', type: 'image' },
    { name: 'linkedin_url', label: 'Lien LinkedIn', type: 'text' },
    { name: 'sort_order', label: 'Ordre d\'affichage', type: 'number' },
    { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publie' }, { value: 'draft', label: 'Brouillon' }] }
  ]
});
