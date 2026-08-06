// Convertit le texte d'introduction actuellement en dur dans les pages
// publiques en blocs site_content, un par zone. Idempotent : rejouable
// sans dupliquer (upsertContent fait un ON CONFLICT sur la cle).
const store = require('../backend/db/store');
const { initDB } = require('../backend/db/database');

// Note : les valeurs content_fr ci-dessous sont le texte affiche aux
// visiteurs, recopie mot pour mot depuis le HTML source (accents inclus) --
// la convention "sans accents" du projet concerne les commentaires de code,
// pas le contenu editorial rendu sur le site.
const BLOCS = [
  // Seule cette zone avait deja des traductions EN/HT reelles (TRANSLATIONS['hero.subtitle']
  // dans main.js) avant la migration ; les 7 autres zones etaient deja francais uniquement.
  { key: 'accueil.intro.p1', zone: 'accueil.intro', block_type: 'texte', niveau: 'paragraphe', sort_order: 0,
    content_fr: 'COCPEH unit les communautés, les ressources et la solidarité internationale pour créer un changement durable et transformateur en Haïti.',
    content_en: 'COCPEH unites communities, resources, and international solidarity to create lasting, transformative change in Haiti.',
    content_ht: 'COCPEH ini kominote yo, resous yo ak solidarite entènasyonal pou kreye yon chanjman dirab nan Ayiti.' },
  { key: 'about.intro.p1', zone: 'about.intro', block_type: 'texte', niveau: 'paragraphe', sort_order: 0,
    content_fr: 'Contribuer au développement durable d\'Haïti en mobilisant des ressources locales et internationales pour améliorer les conditions de vie des communautés les plus vulnérables, avec un accent particulier sur l\'éducation, la santé, l\'eau potable et le développement économique.' },
  { key: 'impact.intro.p1', zone: 'impact.intro', block_type: 'texte', niveau: 'paragraphe', sort_order: 0,
    content_fr: 'Données vérifiées, résultats mesurés. La preuve par les faits.' },
  { key: 'projects.intro.p1', zone: 'projects.intro', block_type: 'texte', niveau: 'paragraphe', sort_order: 0,
    content_fr: 'Carte interactive de toutes nos interventions en Haïti. Filtrez par région, thématique ou statut.' },
  { key: 'donate.intro.p1', zone: 'donate.intro', block_type: 'texte', niveau: 'paragraphe', sort_order: 0,
    content_fr: 'Chaque euro est tracé et transformé en impact concret en Haïti.' },
  { key: 'involved.intro.p1', zone: 'involved.intro', block_type: 'texte', niveau: 'paragraphe', sort_order: 0,
    content_fr: 'Bénévole, partenaire ou membre — chaque forme d\'engagement est précieuse pour COCPEH.' },
  { key: 'news.intro.p1', zone: 'news.intro', block_type: 'texte', niveau: 'paragraphe', sort_order: 0,
    content_fr: 'Les dernieres nouvelles publiees depuis le CMS COCPEH.' },
  { key: 'contact.intro.p1', zone: 'contact.intro', block_type: 'texte', niveau: 'paragraphe', sort_order: 0,
    content_fr: 'Notre équipe répond dans les 48h ouvrables. Nous sommes à votre écoute.' }
];

async function migrer() {
  const acteur = { id: null, username: 'migration', role: 'owner' };
  for (const bloc of BLOCS) {
    await store.upsertContent(bloc, acteur);
  }
  return BLOCS.length;
}

module.exports = { migrer, BLOCS };

// Lance directement (node tools/migrate-content-zones.js) : initialise la
// base et affiche la progression. Importe depuis server.js au demarrage :
// seule la fonction migrer() est utilisee, la base est deja prete.
if (require.main === module) {
  initDB();
  migrer()
    .then((n) => console.log(`${n} bloc(s) migre(s).`))
    .catch((err) => { console.error(err); process.exit(1); });
}
