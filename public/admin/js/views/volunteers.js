import { createCrudView } from '../crud.js';
import { esc, fmtDate, truncate, openModal } from '../ui.js';

export default createCrudView({
  id: 'volunteers',
  label: 'Benevoles',
  icon: 'ph-hand-heart',
  description: 'Candidatures recues via le formulaire S\'impliquer.',
  endpoint: '/volunteers',
  searchFields: ['name', 'email', 'skills', 'availability'],
  columns: [
    { field: 'created_at', label: 'Date', render: (r) => fmtDate(r.created_at) },
    { field: 'name', label: 'Nom', render: (r) => `<strong>${esc(r.name)}</strong>` },
    { field: 'email', label: 'Email' },
    { field: 'type', label: 'Type', render: (r) => `<span class="badge">${esc(r.type || 'benevole')}</span>` },
    { field: 'skills', label: 'Competences', render: (r) => esc(truncate(r.skills, 40)) },
    { field: 'status', label: 'Suivi', render: (r) => `<span class="badge">${esc(r.status || 'new')}</span>` }
  ],
  fields: [
    { name: 'name', label: 'Nom', type: 'text', required: true },
    { name: 'email', label: 'Email', type: 'text', required: true },
    { name: 'phone', label: 'Telephone', type: 'text' },
    { name: 'type', label: 'Type', type: 'select', options: [
      { value: 'volunteer', label: 'Benevole' },
      { value: 'intern', label: 'Stagiaire' },
      { value: 'partner', label: 'Partenaire' }
    ] },
    { name: 'skills', label: 'Competences', type: 'textarea', rows: 3, wide: true },
    { name: 'availability', label: 'Disponibilites', type: 'text' },
    { name: 'message', label: 'Message', type: 'textarea', rows: 4, wide: true },
    { name: 'status', label: 'Suivi', type: 'select', options: [
      { value: 'new', label: 'Nouveau' },
      { value: 'contacted', label: 'Contacte' },
      { value: 'accepted', label: 'Accepte' },
      { value: 'declined', label: 'Refuse' }
    ] }
  ],
  rowActions: [
    {
      label: 'Voir la candidature',
      icon: 'ph-eye',
      onClick: (row) => openModal({
        title: row.name,
        body: `<p class="preview-meta">${esc(row.email)} — ${esc(row.phone || 'sans telephone')} — ${fmtDate(row.created_at)}</p>
               <p><strong>Competences :</strong> ${esc(row.skills || '-')}</p>
               <p><strong>Disponibilites :</strong> ${esc(row.availability || '-')}</p>
               <div class="preview-body">${esc(row.message || '').replace(/\n/g, '<br>')}</div>`,
        actions: [
          { label: 'Repondre par email', onClick: () => { window.location.href = `mailto:${row.email}?subject=${encodeURIComponent('Votre candidature COCPEH')}`; } },
          { label: 'Fermer', className: 'btn-ghost', onClick: ({ close }) => close() }
        ]
      })
    }
  ],
  emptyMessage: 'Aucune candidature recue.'
});
