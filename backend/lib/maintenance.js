// Mode maintenance du site public, stocke dans la table settings.
// Seul le proprietaire le modifie, via /api/admin/maintenance : ces cles sont
// refusees par la route generique POST /api/admin/settings.

const CLE_ETAT = 'MAINTENANCE_MODE';
const CLE_MESSAGE = 'MAINTENANCE_MESSAGE';
const CLES_RESERVEES = [CLE_ETAT, CLE_MESSAGE];
const MESSAGE_MAX = 500;

function lireMaintenance(settings = {}) {
  return {
    enabled: settings[CLE_ETAT] === 'on',
    message: settings[CLE_MESSAGE] || ''
  };
}

module.exports = { CLE_ETAT, CLE_MESSAGE, CLES_RESERVEES, MESSAGE_MAX, lireMaintenance };
