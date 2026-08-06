import { createCrudView } from '../crud.js';
import { esc, statusBadge, fmtMoney } from '../ui.js';

const DEPARTMENTS = ['Ouest', 'Nord', 'Nord-Est', 'Nord-Ouest', 'Artibonite', 'Centre', 'Sud', 'Sud-Est', 'Nippes', 'Grand-Anse'];

export default createCrudView({
  id: 'projects',
  label: 'Projets',
  icon: 'folders',
  description: 'Projets geolocalises affiches sur la carte du site.',
  endpoint: '/projects',
  searchFields: ['title', 'city', 'department'],
  columns: [
    { field: 'title', label: 'Titre', render: (r) => `<strong>${esc(r.title)}</strong>` },
    { field: 'department', label: 'Lieu', render: (r) => esc([r.department, r.city].filter(Boolean).join(' — ')) },
    { field: 'budget', label: 'Budget', render: (r) => (r.budget ? fmtMoney(r.budget, r.currency || 'HTG') : '') },
    { field: 'status', label: 'Statut', render: (r) => statusBadge(r.status, 'active') }
  ],
  fields: [
    { type: 'i18n', label: 'Titre', required: true, keys: { fr: 'title', en: 'title_en', ht: 'title_ht' } },
    { type: 'i18n-area', label: 'Description', rows: 5, required: true, keys: { fr: 'description', en: 'description_en', ht: 'description_ht' } },
    { name: 'department', label: 'Departement (zone)', type: 'select', options: DEPARTMENTS, help: 'Le point se place automatiquement sur le chef-lieu du departement. Renseignez latitude/longitude seulement pour un emplacement plus precis.' },
    { name: 'city', label: 'Ville ou localite', type: 'text' },
    { name: 'lat', label: 'Latitude (optionnel)', type: 'number', placeholder: '18.54' },
    { name: 'lng', label: 'Longitude (optionnel)', type: 'number', placeholder: '-72.33' },
    { name: 'budget', label: 'Budget', type: 'number' },
    { name: 'currency', label: 'Devise', type: 'select', options: ['HTG', 'USD', 'EUR'] },
    { name: 'beneficiaries', label: 'Beneficiaires', type: 'number' },
    { name: 'status', label: 'Statut', type: 'select', options: [
      { value: 'active', label: 'En cours' },
      { value: 'completed', label: 'Termine' },
      { value: 'draft', label: 'Brouillon' }
    ] },
    { name: 'images', label: 'Galerie photos', type: 'images', help: 'Plusieurs fichiers possibles. Les images existantes sont conservees.' }
  ]
});
