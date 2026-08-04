import { createCrudView } from '../crud.js';
import { esc, statusBadge } from '../ui.js';

export default createCrudView({
  id: 'partners',
  label: 'Partenaires',
  icon: 'ph-handshake',
  description: 'Organisations partenaires affichees sur le site.',
  endpoint: '/partners',
  searchFields: ['name'],
  columns: [
    { field: 'logo_url', label: '', sortable: false, render: (r) => (r.logo_url ? `<img class="thumb" src="${esc(r.logo_url)}" alt="" />` : ''), csv: (r) => r.logo_url },
    { field: 'name', label: 'Nom', render: (r) => `<strong>${esc(r.name)}</strong>` },
    { field: 'website_url', label: 'Site web', render: (r) => (r.website_url ? `<a href="${esc(r.website_url)}" target="_blank" rel="noopener">${esc(r.website_url)}</a>` : '') },
    { field: 'status', label: 'Statut', render: (r) => statusBadge(r.status, 'draft') }
  ],
  fields: [
    { name: 'name', label: 'Nom du partenaire', type: 'text', required: true },
    { name: 'website_url', label: 'Site web', type: 'text', placeholder: 'https://' },
    { name: 'logo_url', label: 'Logo', type: 'image' },
    { name: 'source_note', label: 'Note interne', type: 'text' },
    { name: 'sort_order', label: 'Ordre d\'affichage', type: 'number' },
    { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publie' }, { value: 'draft', label: 'Brouillon' }] }
  ]
});
