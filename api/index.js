// Point d'entree Vercel : l'API Express tourne en fonction Vercel.
// Les fichiers statiques de public/ sont servis directement par le CDN de Vercel ;
// vercel.json redirige /api/* et /sitemap.xml vers cette fonction.
const app = require('../backend/server');

// En local, server.js rejoue ces deux taches au demarrage (bloc require.main).
// Sur Vercel ce bloc ne s'execute jamais : on les lance une fois par instance.
// Sans Supabase, la base SQLite vit dans /tmp et repart de zero a chaque
// nouvelle instance : la migration remet les zones de contenu en place.
const { migrer } = require('../tools/migrate-content-zones');
const { nettoyer } = require('../tools/remove-seed-projects');

const pret = Promise.allSettled([
  migrer().catch((err) => console.warn('Migration des zones de contenu ignoree :', err.message)),
  nettoyer().catch((err) => console.warn('Nettoyage des projets d\'exemple ignore :', err.message))
]);

module.exports = async (req, res) => {
  await pret;
  return app(req, res);
};
