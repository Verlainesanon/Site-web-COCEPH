import { createCrudView } from '../crud.js';
import { esc, statusBadge } from '../ui.js';

export default createCrudView({
  id: 'social-links',
  label: 'Réseaux sociaux',
  icon: 'link',
  description: 'Liens sociaux affichés dans le pied de page du site. Ajoutez ou retirez librement n\'importe quel réseau.',
  endpoint: '/social-links',
  searchFields: ['name'],
  columns: [
    { field: 'name', label: 'Réseau', render: (r) => `<strong>${esc(r.name)}</strong> <small class="field-help">(${esc(r.icon || 'globe')})</small>` },
    { field: 'url', label: 'Lien', render: (r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a>` },
    { field: 'status', label: 'Statut', render: (r) => statusBadge(r.status, 'draft') }
  ],
  fields: [
    { name: 'name', label: 'Nom du réseau', type: 'text', required: true, placeholder: 'Facebook, Instagram, WhatsApp...' },
    { name: 'url', label: 'Lien complet', type: 'text', required: true, placeholder: 'https://facebook.com/cocpeh' },
    { name: 'icon', label: 'Icône (nom Phosphor)', type: 'text', placeholder: 'facebook-logo',
      help: 'Suffixe d\'icône Phosphor (ph-XXX) : facebook-logo, instagram-logo, linkedin-logo, x-logo, youtube-logo, tiktok-logo, whatsapp-logo, telegram-logo, globe...' },
    { name: 'sort_order', label: 'Ordre d\'affichage', type: 'number' },
    { name: 'status', label: 'Statut', type: 'select', options: [{ value: 'published', label: 'Publié' }, { value: 'draft', label: 'Masqué' }] }
  ]
});
