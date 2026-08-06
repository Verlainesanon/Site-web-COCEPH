// Nettoyage ponctuel : supprime les 10 projets d'exemple places par
// l'ancien seed automatique (tools/seed-projects.js, retire du demarrage
// serveur). Identifie par titre exact -- ne touche a aucun projet cree ou
// renomme par un admin. Idempotent : plus rien a supprimer des la premiere
// execution reussie.
const store = require('../backend/db/store');
const { initDB } = require('../backend/db/database');

const TITRES_SEED = [
  'Programme scolaire — Ouest',
  'Appui sanitaire — Nord',
  'Appui agricole — Nord-Est',
  "Accès à l'eau potable — Nord-Ouest",
  'Développement agricole — Artibonite',
  'Programme scolaire — Centre',
  'Reconstruction — Sud',
  'Programme jeunesse — Sud-Est',
  'Appui économique — Nippes',
  "Accès à l'eau potable — Grand-Anse"
];

async function nettoyer() {
  const acteur = { id: null, username: 'cleanup', role: 'owner' };
  const { projects } = await store.listProjects({ admin: true, limit: 1000 });
  const aSupprimer = projects.filter((p) => TITRES_SEED.includes(p.title));
  for (const p of aSupprimer) {
    await store.deleteProject(p.id, acteur);
  }
  return aSupprimer.length;
}

module.exports = { nettoyer };

if (require.main === module) {
  initDB();
  nettoyer()
    .then((n) => console.log(n > 0 ? `${n} projet(s) d'exemple supprime(s).` : 'Rien a nettoyer.'))
    .catch((err) => { console.error(err); process.exit(1); });
}
