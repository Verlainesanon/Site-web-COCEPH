import { createCrudView } from '../crud.js';
import { esc, truncate, statusBadge } from '../ui.js';

export default createCrudView({
  id: 'content',
  label: 'Contenus des pages',
  icon: 'ph-text-aa',
  description: 'Blocs de texte et images du site public, en trois langues.',
  endpoint: '/content',
  idField: 'key',
  upsert: true,
  searchFields: ['key', 'page', 'content_fr'],
  columns: [
    { field: 'page', label: 'Page', render: (r) => `<span class="badge">${esc(r.page || '-')}</span>` },
    { field: 'key', label: 'Cle', render: (r) => `<strong>${esc(r.key)}</strong>` },
    { field: 'content_fr', label: 'Apercu (FR)', render: (r) => esc(truncate(r.content_fr, 70)) || (r.image_url || r.image_data ? '<em>[image]</em>' : '') },
    { field: 'status', label: 'Statut', render: (r) => statusBadge(r.status) }
  ],
  fields: [
    { name: 'key', label: 'Cle unique', type: 'text', required: true, placeholder: 'ex: about.history' },
    { name: 'page', label: 'Page associee', type: 'text', placeholder: 'ex: A propos' },
    { type: 'i18n-area', label: 'Contenu', rows: 5, required: true, keys: { fr: 'content_fr', en: 'content_en', ht: 'content_ht' } },
    { name: 'image_data', label: 'Image (optionnelle)', type: 'image' },
    { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publie' }, { value: 'draft', label: 'Brouillon' }] }
  ]
});
