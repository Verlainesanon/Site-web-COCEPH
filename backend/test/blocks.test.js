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

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-not-for-production';
process.env.ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'proprietaire_blocs';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'motdepasse-tres-long-blocs';
process.env.LOGIN_RATE_LIMIT_MAX = '10000';

const app = require('../server');
let server;
let base;

test.before(async () => {
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => { server.close(); });

async function call(pathname, { method = 'GET', body, token } = {}) {
  const res = await fetch(base + pathname, {
    method,
    headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test('la route publique de zone ne renvoie que les blocs publies sans apercu', async () => {
  const token = (await call('/api/admin/login', { method: 'POST', body: { username: 'proprietaire_blocs', password: 'motdepasse-tres-long-blocs' } })).data.token;
  await call('/api/admin/content', { method: 'POST', token, body: { key: 'route.zone.publie', zone: 'route.zone', content_fr: 'Publie', sort_order: 0, status: 'published' } });
  await call('/api/admin/content', { method: 'POST', token, body: { key: 'route.zone.brouillon', zone: 'route.zone', content_fr: 'Brouillon', sort_order: 1, status: 'draft' } });

  const sansApercu = await call('/api/content/zones/route.zone');
  assert.ok(sansApercu.data.some((b) => b.content_fr === 'Publie'));
  assert.ok(!sansApercu.data.some((b) => b.content_fr === 'Brouillon'));

  const avecApercu = await call('/api/content/zones/route.zone?apercu=1');
  assert.ok(avecApercu.data.some((b) => b.content_fr === 'Brouillon'));
});

test('la liste groupee des zones est reservee a un admin connecte', async () => {
  const res = await call('/api/admin/content/zones');
  assert.strictEqual(res.status, 401);
});

test('reordonner une zone via l API persiste le nouvel ordre', async () => {
  const token = (await call('/api/admin/login', { method: 'POST', body: { username: 'proprietaire_blocs', password: 'motdepasse-tres-long-blocs' } })).data.token;
  await call('/api/admin/content', { method: 'POST', token, body: { key: 'ordre.x', zone: 'ordre.zone', content_fr: 'X', sort_order: 0 } });
  await call('/api/admin/content', { method: 'POST', token, body: { key: 'ordre.y', zone: 'ordre.zone', content_fr: 'Y', sort_order: 1 } });

  const res = await call('/api/admin/content/zones/ordre.zone/order', { method: 'PUT', token, body: { orderedKeys: ['ordre.y', 'ordre.x'] } });
  assert.strictEqual(res.status, 200);

  const relu = await call('/api/content/zones/ordre.zone?apercu=1');
  assert.deepStrictEqual(relu.data.map((b) => b.key), ['ordre.y', 'ordre.x']);
});
