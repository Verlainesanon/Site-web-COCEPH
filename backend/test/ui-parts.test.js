const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RACINE = path.join(__dirname, '..', '..');

// Les modules de l'admin sont des modules ES ; on les charge par import dynamique.
async function chargerAdmin(fichier) {
  const chemin = path.join(RACINE, 'public', 'admin', 'js', fichier);
  return import('file://' + chemin.replace(/\\/g, '/'));
}

test('themeSuivant bascule entre clair et sombre', async () => {
  const { themeSuivant } = await chargerAdmin('theme.js');
  assert.strictEqual(themeSuivant('clair'), 'sombre');
  assert.strictEqual(themeSuivant('sombre'), 'clair');
});

test('sans choix enregistre, le theme clair est le defaut', async () => {
  const { themeInitial } = await chargerAdmin('theme.js');
  assert.strictEqual(themeInitial(null, false), 'clair');
});

test('sans choix enregistre, la preference systeme sombre est respectee', async () => {
  const { themeInitial } = await chargerAdmin('theme.js');
  assert.strictEqual(themeInitial(null, true), 'sombre');
});

test('un choix enregistre prime sur la preference systeme', async () => {
  const { themeInitial } = await chargerAdmin('theme.js');
  assert.strictEqual(themeInitial('clair', true), 'clair');
});

test('une valeur de theme invalide retombe sur clair', async () => {
  const { themeInitial } = await chargerAdmin('theme.js');
  assert.strictEqual(themeInitial('fuchsia', false), 'clair');
});

test('la densite par defaut est normale et les valeurs inconnues sont ignorees', async () => {
  const { densiteInitiale } = await chargerAdmin('theme.js');
  assert.strictEqual(densiteInitiale(null), 'normal');
  assert.strictEqual(densiteInitiale('compact'), 'compact');
  assert.strictEqual(densiteInitiale('gigantesque'), 'normal');
});
