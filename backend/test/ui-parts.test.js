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

test('la barre laterale est ouverte par defaut et memorise son etat', async () => {
  const { barreInitiale } = await chargerAdmin('theme.js');
  assert.strictEqual(barreInitiale(null), 'ouverte');
  assert.strictEqual(barreInitiale('repliee'), 'repliee');
  assert.strictEqual(barreInitiale('n importe quoi'), 'ouverte');
});

test('le squelette produit autant de lignes que demande', async () => {
  const { squelette } = await chargerAdmin('ui.js');
  const html = squelette({ lignes: 5, colonnes: 3 });
  assert.strictEqual((html.match(/class="squelette-ligne"/g) || []).length, 5);
  assert.strictEqual((html.match(/class="squelette-cellule"/g) || []).length, 15);
});

test('l etat vide affiche le message et l action proposee', async () => {
  const { etatVide } = await chargerAdmin('ui.js');
  const html = etatVide('Aucun benevole inscrit.', 'Ajouter un benevole');
  assert.ok(html.includes('Aucun benevole inscrit.'));
  assert.ok(html.includes('Ajouter un benevole'));
});

test("l etat d erreur ne montre jamais un message technique brut", async () => {
  const { etatErreur } = await chargerAdmin('ui.js');
  const html = etatErreur('Impossible de charger les actualites.', true);
  assert.ok(html.includes('Impossible de charger les actualites.'));
  assert.ok(/Reessayer/.test(html), 'un bouton de reprise doit etre propose');
});

test("le message d erreur reseau explique quoi faire", async () => {
  const { messageReseau } = await chargerAdmin('ui.js');
  const texte = messageReseau(new TypeError('Failed to fetch'));
  assert.ok(/connexion/i.test(texte), 'le message doit parler de connexion');
  assert.ok(!/Failed to fetch/.test(texte), 'le message technique ne doit pas fuiter');
});

test("une erreur technique brute non reconnue ne fuite jamais telle quelle", async () => {
  const { messageReseau } = await chargerAdmin('ui.js');
  const texte = messageReseau(new SyntaxError('Unexpected token < in JSON at position 0'));
  assert.ok(!/Unexpected token/.test(texte), 'le message technique brut ne doit pas fuiter');
});

test("un message d erreur redige par l api reste affiche tel quel", async () => {
  const { messageReseau } = await chargerAdmin('ui.js');
  const texte = messageReseau(new Error('Le titre est obligatoire.'));
  assert.strictEqual(texte, 'Le titre est obligatoire.');
});

test('le rail distingue publie, brouillon et planifie', async () => {
  const { rail } = await chargerAdmin('ui.js');
  assert.match(rail({ status: 'published' }), /rail--publie/);
  assert.match(rail({ status: 'draft' }), /rail--brouillon/);
  assert.match(rail({ status: 'scheduled' }), /rail--planifie/);
});

test('le rail lit aussi le statut de publication des projets', async () => {
  const { rail } = await chargerAdmin('ui.js');
  assert.match(rail({ publication_status: 'draft' }), /rail--brouillon/);
});

test('sans statut, le rail considere la fiche publiee', async () => {
  const { rail } = await chargerAdmin('ui.js');
  assert.match(rail({}), /rail--publie/);
});

test('le rail expose la source dans son infobulle', async () => {
  const { rail } = await chargerAdmin('ui.js');
  const html = rail({ status: 'published', source_note: 'Entretien terrain, mars 2026' });
  assert.ok(html.includes('Entretien terrain, mars 2026'));
});

test("le rail signale l absence de source plutot que de la taire", async () => {
  const { rail } = await chargerAdmin('ui.js');
  assert.match(rail({ status: 'published' }), /source non renseignee/i);
});

test("le rail neutralise le contenu fourni par l utilisateur", async () => {
  const { rail } = await chargerAdmin('ui.js');
  const html = rail({ source_note: '"><script>alert(1)</script>' });
  assert.ok(!html.includes('<script>'));
});
