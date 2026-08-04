import { createCrudView } from '../crud.js';
import { esc, truncate, statusBadge } from '../ui.js';

export default createCrudView({
  id: 'testimonials',
  label: 'Temoignages',
  icon: 'ph-quotes',
  description: 'Paroles de beneficiaires et de partenaires.',
  endpoint: '/testimonials',
  searchFields: ['author_name', 'quote_fr'],
  columns: [
    { field: 'author_name', label: 'Auteur', render: (r) => `<strong>${esc(r.author_name)}</strong>` },
    { field: 'author_context_fr', label: 'Contexte' },
    { field: 'quote_fr', label: 'Citation (FR)', render: (r) => esc(truncate(r.quote_fr, 70)) },
    { field: 'status', label: 'Statut', render: (r) => statusBadge(r.status, 'draft') }
  ],
  fields: [
    { name: 'author_name', label: 'Nom de l\'auteur', type: 'text', required: true },
    { type: 'i18n', label: 'Contexte', keys: { fr: 'author_context_fr', en: 'author_context_en', ht: 'author_context_ht' } },
    { type: 'i18n-area', label: 'Citation', rows: 4, required: true, keys: { fr: 'quote_fr', en: 'quote_en', ht: 'quote_ht' } },
    { name: 'image_url', label: 'Photo', type: 'image' },
    { name: 'source_note', label: 'Note de source', type: 'text', help: 'Origine du temoignage (interne, verifie le...).' },
    { name: 'sort_order', label: 'Ordre d\'affichage', type: 'number' },
    { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publie' }, { value: 'draft', label: 'Brouillon' }] }
  ]
});
