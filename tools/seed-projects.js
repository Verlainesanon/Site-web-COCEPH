// Seme 10 projets d'exemple (un par departement d'Haiti) pour que la carte
// affiche des marqueurs des le premier demarrage. Ne s'execute QUE si la
// table projects est vide : ne touche jamais des projets deja crees/edites
// par un admin. Les lat/lng ne sont pas fournis ici : createProject les
// calcule automatiquement depuis le departement (voir store.js, coordsForDepartment).
const store = require('../backend/db/store');
const { initDB } = require('../backend/db/database');

const PROJETS = [
  { department: 'Ouest', city: 'Port-au-Prince', theme: 'Éducation', status: 'active',
    title: 'Programme scolaire — Ouest', description: 'Exemple de projet a completer depuis l\'admin : appui a la scolarisation dans le departement de l\'Ouest.' },
  { department: 'Nord', city: 'Cap-Haïtien', theme: 'Santé', status: 'active',
    title: 'Appui sanitaire — Nord', description: 'Exemple de projet a completer depuis l\'admin : soutien aux structures de sante dans le Nord.' },
  { department: 'Nord-Est', city: 'Fort-Liberté', theme: 'Agriculture', status: 'active',
    title: 'Appui agricole — Nord-Est', description: 'Exemple de projet a completer depuis l\'admin : soutien aux producteurs du Nord-Est.' },
  { department: 'Nord-Ouest', city: 'Port-de-Paix', theme: 'Eau & Santé', status: 'active',
    title: 'Accès à l\'eau potable — Nord-Ouest', description: 'Exemple de projet a completer depuis l\'admin : acces a l\'eau potable dans le Nord-Ouest.' },
  { department: 'Artibonite', city: 'Gonaïves', theme: 'Agriculture', status: 'active',
    title: 'Développement agricole — Artibonite', description: 'Exemple de projet a completer depuis l\'admin : appui agricole dans l\'Artibonite.' },
  { department: 'Centre', city: 'Hinche', theme: 'Éducation', status: 'active',
    title: 'Programme scolaire — Centre', description: 'Exemple de projet a completer depuis l\'admin : appui a la scolarisation dans le Centre.' },
  { department: 'Sud', city: 'Les Cayes', theme: 'Logement', status: 'completed',
    title: 'Reconstruction — Sud', description: 'Exemple de projet a completer depuis l\'admin : appui au logement dans le Sud.' },
  { department: 'Sud-Est', city: 'Jacmel', theme: 'Jeunesse', status: 'active',
    title: 'Programme jeunesse — Sud-Est', description: 'Exemple de projet a completer depuis l\'admin : activites jeunesse dans le Sud-Est.' },
  { department: 'Nippes', city: 'Miragoâne', theme: 'Économie', status: 'active',
    title: 'Appui économique — Nippes', description: 'Exemple de projet a completer depuis l\'admin : soutien economique local dans les Nippes.' },
  { department: 'Grand-Anse', city: 'Jérémie', theme: 'Eau & Santé', status: 'active',
    title: 'Accès à l\'eau potable — Grand-Anse', description: 'Exemple de projet a completer depuis l\'admin : acces a l\'eau potable dans la Grand-Anse.' }
];

async function semer() {
  const acteur = { id: null, username: 'seed', role: 'owner' };
  const existants = await store.listProjects({ admin: true });
  if (existants.total > 0) return 0;

  for (const projet of PROJETS) {
    await store.createProject(projet, acteur);
  }
  return PROJETS.length;
}

module.exports = { semer, PROJETS };

if (require.main === module) {
  initDB();
  semer()
    .then((n) => console.log(n > 0 ? `${n} projet(s) semes.` : 'Table projects deja peuplee, rien fait.'))
    .catch((err) => { console.error(err); process.exit(1); });
}
