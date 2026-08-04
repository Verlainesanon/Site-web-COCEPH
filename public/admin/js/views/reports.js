import { createCrudView } from '../crud.js';
import { esc, statusBadge } from '../ui.js';

export default createCrudView({
  id: 'reports',
  label: 'Rapports',
  icon: 'ph-file-text',
  description: 'Rapports annuels et financiers telechargeables depuis le site.',
  endpoint: '/reports',
  searchFields: ['title_fr', 'report_type'],
  columns: [
    { field: 'year', label: 'Annee' },
    { field: 'title_fr', label: 'Titre (FR)', render: (r) => `<strong>${esc(r.title_fr)}</strong>` },
    { field: 'report_type', label: 'Type', render: (r) => (r.report_type ? `<span class="badge">${esc(r.report_type)}</span>` : '') },
    { field: 'file_url', label: 'Fichier', sortable: false, render: (r) => (r.file_url ? `<a href="${esc(r.file_url)}" target="_blank" rel="noopener">Ouvrir</a>` : '<em>manquant</em>') },
    { field: 'status', label: 'Statut', render: (r) => statusBadge(r.status, 'draft') }
  ],
  fields: [
    { type: 'i18n', label: 'Titre', required: true, keys: { fr: 'title_fr', en: 'title_en', ht: 'title_ht' } },
    { name: 'report_type', label: 'Type', type: 'select', options: [
      { value: 'annuel', label: 'Rapport annuel' },
      { value: 'financier', label: 'Rapport financier' },
      { value: 'projet', label: 'Rapport de projet' },
      { value: 'autre', label: 'Autre' }
    ] },
    { name: 'year', label: 'Annee', type: 'number', required: true },
    { name: 'file_url', label: 'Fichier PDF', type: 'file', help: 'Televerse dans le stockage du site.' },
    { name: 'source_note', label: 'Note interne', type: 'text' },
    { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publie' }, { value: 'draft', label: 'Brouillon' }] }
  ]
});
