import { createCrudView } from '../crud.js';
import { esc, statusBadge, fmtMoney } from '../ui.js';

const DEPARTMENTS = ['Ouest', 'Nord', 'Nord-Est', 'Nord-Ouest', 'Artibonite', 'Centre', 'Sud', 'Sud-Est', 'Nippes', 'Grand-Anse'];

// Liste reelle des 10 departements + 140 communes d'Haiti (geoBoundaries),
// chacun avec un point de placement. Permet de taper une zone et de la
// retrouver dans la liste, avec placement automatique sur la carte.
let ZONES = [];
try {
  ZONES = await (await fetch('/data/haiti-zones.json')).json();
} catch (err) {
  console.warn('Liste des zones d\'Haiti indisponible :', err.message);
}
const COMMUNES = ZONES.filter((z) => z.type === 'commune').map((z) => z.name).sort((a, b) => a.localeCompare(b));
const ZONE_LOOKUP = new Map(ZONES.map((z) => [z.name.trim().toLowerCase(), z]));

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
    { name: 'city', label: 'Commune (tapez pour rechercher)', type: 'datalist', options: COMMUNES, wide: true, help: 'Choisissez une commune dans la liste : le departement et la position sur la carte se remplissent automatiquement.' },
    { name: 'department', label: 'Departement', type: 'select', options: DEPARTMENTS, help: 'Rempli automatiquement depuis la commune. Modifiable si besoin.' },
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
  ],
  // Commune reconnue dans la liste geographique : deduit le departement et,
  // sauf saisie manuelle, la position exacte a placer sur la carte.
  beforeSave: (values) => {
    const zone = values.city ? ZONE_LOOKUP.get(values.city.trim().toLowerCase()) : null;
    if (zone) {
      if (!values.department) values.department = zone.department;
      if (values.lat === null || values.lat === undefined) values.lat = zone.lat;
      if (values.lng === null || values.lng === undefined) values.lng = zone.lng;
    }
    return values;
  }
});
