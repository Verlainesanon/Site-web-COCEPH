const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');

const dbFile = path.join(os.tmpdir(), `cocpeh-blocks-test-${Date.now()}.db`);
process.env.SQLITE_DB_PATH = dbFile;

const { initDB } = require('../db/database');
const store = require('../db/store');

initDB();

test.after(() => {
  ['', '-wal', '-shm'].forEach((suffix) => {
    try { fs.unlinkSync(dbFile + suffix); } catch (err) { /* deja absent */ }
  });
});

const actor = { id: 1, username: 'testeur', role: 'owner' };

test('un bloc cree dans une zone est relu avec son ordre', async () => {
  await store.upsertContent({ key: 'accueil.hero.titre', zone: 'accueil.hero', block_type: 'texte', niveau: 'titre', content_fr: 'Bienvenue', sort_order: 0 }, actor);
  const blocs = await store.listContentByZone('accueil.hero', { admin: true });
  assert.strictEqual(blocs.length, 1);
  assert.strictEqual(blocs[0].block_type, 'texte');
  assert.strictEqual(blocs[0].niveau, 'titre');
});

test('listContentByZone trie par sort_order croissant', async () => {
  await store.upsertContent({ key: 'about.mission.p1', zone: 'about.mission', content_fr: 'Premier', sort_order: 1 }, actor);
  await store.upsertContent({ key: 'about.mission.p0', zone: 'about.mission', content_fr: 'Zero', sort_order: 0 }, actor);
  const blocs = await store.listContentByZone('about.mission', { admin: true });
  assert.deepStrictEqual(blocs.map((b) => b.content_fr), ['Zero', 'Premier']);
});

test('listContentByZone sans admin ne renvoie que les blocs publies', async () => {
  await store.upsertContent({ key: 'about.mission.brouillon', zone: 'about.mission', content_fr: 'Cache', sort_order: 2, status: 'draft' }, actor);
  const publics = await store.listContentByZone('about.mission', { admin: false });
  assert.ok(!publics.some((b) => b.content_fr === 'Cache'));
  const tous = await store.listContentByZone('about.mission', { admin: true });
  assert.ok(tous.some((b) => b.content_fr === 'Cache'));
});

test('une zone sans bloc renvoie un tableau vide, pas une erreur', async () => {
  const blocs = await store.listContentByZone('zone.inexistante', { admin: false });
  assert.deepStrictEqual(blocs, []);
});

test('reorderContentZone applique le nouvel ordre', async () => {
  await store.upsertContent({ key: 'reorder.a', zone: 'reorder.zone', content_fr: 'A', sort_order: 0 }, actor);
  await store.upsertContent({ key: 'reorder.b', zone: 'reorder.zone', content_fr: 'B', sort_order: 1 }, actor);
  await store.reorderContentZone('reorder.zone', ['reorder.b', 'reorder.a'], actor);
  const blocs = await store.listContentByZone('reorder.zone', { admin: true });
  assert.deepStrictEqual(blocs.map((b) => b.key), ['reorder.b', 'reorder.a']);
});

test('listZonesGrouped regroupe les blocs par zone', async () => {
  const groupes = await store.listZonesGrouped();
  assert.ok(Array.isArray(groupes['accueil.hero']));
  assert.ok(Array.isArray(groupes['about.mission']));
});
