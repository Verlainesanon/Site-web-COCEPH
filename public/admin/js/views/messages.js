import { createCrudView } from '../crud.js';
import { api } from '../api.js';
import { esc, fmtDate, openModal, toast } from '../ui.js';

const view = createCrudView({
  id: 'messages',
  label: 'Messages recus',
  icon: 'ph-envelope-simple',
  description: 'Formulaire de contact du site public.',
  endpoint: '/contact',
  readOnly: true,
  writeRole: 'editor',
  transformList: (data) => data.contacts || [],
  searchFields: ['name', 'email', 'subject', 'message'],
  columns: [
    { field: 'read', label: '', sortable: true, render: (r) => (r.read ? '' : '<span class="dot-new" title="Non lu"></span>'), csv: (r) => (r.read ? 'lu' : 'non lu') },
    { field: 'date', label: 'Date', render: (r) => fmtDate(r.date || r.created_at) },
    { field: 'name', label: 'Nom', render: (r) => `<strong>${esc(r.name)}</strong>` },
    { field: 'email', label: 'Email' },
    { field: 'subject', label: 'Sujet' }
  ],
  rowActions: [
    {
      label: 'Ouvrir',
      icon: 'ph-envelope-open',
      onClick: async (row, ctx) => {
        openModal({
          title: row.name,
          width: '640px',
          body: `
            <p class="preview-meta">${esc(row.email)} — ${fmtDate(row.date || row.created_at)}</p>
            ${row.subject ? `<p><strong>${esc(row.subject)}</strong></p>` : ''}
            <div class="preview-body">${esc(row.message || '').replace(/\n/g, '<br>')}</div>`,
          actions: [
            {
              label: 'Repondre par email',
              onClick: () => {
                const body = encodeURIComponent(`\n\n--- Votre message ---\n${row.message || ''}`);
                window.location.href = `mailto:${row.email}?subject=${encodeURIComponent('Reponse COCPEH')}&body=${body}`;
              }
            },
            { label: 'Fermer', className: 'btn-ghost', onClick: ({ close }) => close() }
          ]
        });

        if (!row.read) {
          try {
            await api(`/contact/${row.id}/read`, { method: 'POST' });
            await ctx.reload();
          } catch (err) {
            toast(err.message, 'error');
          }
        }
      }
    }
  ],
  emptyMessage: 'Aucun message recu.'
});

export default view;
