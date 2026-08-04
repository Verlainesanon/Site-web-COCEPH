import { createCrudView } from '../crud.js';
import { esc, fmtDate } from '../ui.js';

export default createCrudView({
  id: 'subscribers',
  label: 'Newsletter',
  icon: 'ph-paper-plane-tilt',
  description: 'Abonnes a la lettre d\'information. Exportez la liste pour votre outil d\'envoi.',
  endpoint: '/subscribers',
  searchFields: ['email', 'name'],
  columns: [
    { field: 'created_at', label: 'Inscrit le', render: (r) => fmtDate(r.created_at) },
    { field: 'email', label: 'Email', render: (r) => `<strong>${esc(r.email)}</strong>` },
    { field: 'name', label: 'Nom' },
    { field: 'lang', label: 'Langue', render: (r) => `<span class="badge">${esc((r.lang || 'fr').toUpperCase())}</span>` },
    { field: 'status', label: 'Statut', render: (r) => `<span class="badge">${esc(r.status || 'subscribed')}</span>` }
  ],
  fields: [
    { name: 'email', label: 'Email', type: 'text', required: true },
    { name: 'name', label: 'Nom', type: 'text' },
    { name: 'lang', label: 'Langue', type: 'select', options: [
      { value: 'fr', label: 'Francais' },
      { value: 'en', label: 'Anglais' },
      { value: 'ht', label: 'Creole' }
    ] },
    { name: 'status', label: 'Statut', type: 'select', options: [
      { value: 'subscribed', label: 'Abonne' },
      { value: 'unsubscribed', label: 'Desabonne' }
    ] }
  ],
  emptyMessage: 'Aucun abonne pour le moment.'
});
