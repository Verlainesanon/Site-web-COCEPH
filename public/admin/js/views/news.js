import { createCrudView } from '../crud.js';
import { esc, fmtDate, statusBadge, openModal } from '../ui.js';

export default createCrudView({
  id: 'news',
  label: 'Actualites',
  icon: 'ph-newspaper',
  description: 'Articles publies sur la page Actualites, en trois langues.',
  endpoint: '/news',
  searchFields: ['title', 'title_en', 'title_ht', 'category'],
  columns: [
    { field: 'date', label: 'Date', render: (r) => fmtDate(r.date || r.created_at) },
    { field: 'title', label: 'Titre (FR)', render: (r) => `<strong>${esc(r.title)}</strong>` },
    { field: 'category', label: 'Categorie', render: (r) => (r.category ? `<span class="badge">${esc(r.category)}</span>` : '') },
    { field: 'status', label: 'Statut', render: (r) => statusBadge(r.status) }
  ],
  fields: [
    { type: 'i18n', label: 'Titre', required: true, keys: { fr: 'title', en: 'title_en', ht: 'title_ht' } },
    { type: 'i18n-area', label: 'Chapeau', rows: 2, keys: { fr: 'excerpt', en: 'excerpt_en', ht: 'excerpt_ht' } },
    { type: 'i18n-area', label: 'Contenu', rows: 8, required: true, keys: { fr: 'content', en: 'content_en', ht: 'content_ht' } },
    { name: 'category', label: 'Categorie', type: 'text', placeholder: 'ex: Education' },
    { name: 'date', label: 'Date de publication', type: 'date' },
    { name: 'status', label: 'Statut', type: 'select', options: [
      { value: 'published', label: 'Publie' },
      { value: 'draft', label: 'Brouillon' },
      { value: 'scheduled', label: 'Planifie' }
    ] },
    { name: 'image', label: 'Image principale', type: 'image' },
    { name: 'seo_title', label: 'Titre SEO', type: 'text', help: 'Laisser vide pour reprendre le titre FR.' },
    { name: 'seo_description', label: 'Description SEO', type: 'textarea', rows: 2, wide: true }
  ],
  rowActions: [
    {
      label: 'Previsualiser',
      icon: 'ph-eye',
      onClick: (row) => openModal({
        title: row.title,
        width: '760px',
        body: `
          ${row.image_url || row.image ? `<img class="preview-img" src="${esc(row.image_url || row.image)}" alt="" />` : ''}
          <p class="preview-meta">${esc(row.category || '')} — ${fmtDate(row.date || row.created_at)}</p>
          <div class="preview-body">${esc(row.content || '').replace(/\n/g, '<br>')}</div>`,
        actions: [{ label: 'Fermer', className: 'btn-ghost', onClick: ({ close }) => close() }]
      })
    }
  ]
});
