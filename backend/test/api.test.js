const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');

const dbFile = path.join(os.tmpdir(), `cocpeh-api-test-${Date.now()}.db`);
process.env.SQLITE_DB_PATH = dbFile;
process.env.JWT_SECRET = 'test-secret-not-for-production';
process.env.ADMIN_USERNAME = 'proprietaire';
process.env.ADMIN_PASSWORD = 'motdepasse-tres-long-1';
process.env.RATE_LIMIT_MAX = '10000';
process.env.LOGIN_RATE_LIMIT_MAX = '10000';

const app = require('../server');

let server;
let base;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  ['', '-wal', '-shm'].forEach((suffix) => {
    try { fs.unlinkSync(dbFile + suffix); } catch (err) { /* deja absent */ }
  });
});

async function call(pathname, { method = 'GET', body, token } = {}) {
  const res = await fetch(base + pathname, {
    method,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch (err) { data = text; }
  return { status: res.status, data };
}

async function loginOwner() {
  const res = await call('/api/admin/login', {
    method: 'POST',
    body: { username: 'proprietaire', password: 'motdepasse-tres-long-1' }
  });
  return res.data.token;
}

test('la connexion avec un mauvais mot de passe est refusee', async () => {
  const res = await call('/api/admin/login', { method: 'POST', body: { username: 'proprietaire', password: 'faux' } });
  assert.strictEqual(res.status, 400);
  assert.strictEqual(res.data.token, undefined);
});

test('la connexion valide renvoie un jeton et le role', async () => {
  const res = await call('/api/admin/login', { method: 'POST', body: { username: 'proprietaire', password: 'motdepasse-tres-long-1' } });
  assert.strictEqual(res.status, 200);
  assert.ok(res.data.token);
  assert.strictEqual(res.data.role, 'owner');
});

test('une route admin sans jeton renvoie 401', async () => {
  const res = await call('/api/admin/stats');
  assert.strictEqual(res.status, 401);
});

test('un jeton invalide renvoie 401 (pas 403, pour que le front redemande une connexion)', async () => {
  const res = await call('/api/admin/stats', { token: 'jeton.bidon.invalide' });
  assert.strictEqual(res.status, 401);
});

test('un lecteur ne peut pas creer de contenu', async () => {
  const token = await loginOwner();
  await call('/api/admin/users', {
    method: 'POST',
    token,
    body: { username: 'lecteur', password: 'motdepasse-tres-long-2', role: 'viewer' }
  });
  const viewer = await call('/api/admin/login', { method: 'POST', body: { username: 'lecteur', password: 'motdepasse-tres-long-2' } });

  const res = await call('/api/admin/news', { method: 'POST', token: viewer.data.token, body: { title: 'X', content: 'Y' } });
  assert.strictEqual(res.status, 403);
});

test('un lecteur ne peut pas consulter les dons', async () => {
  const viewer = await call('/api/admin/login', { method: 'POST', body: { username: 'lecteur', password: 'motdepasse-tres-long-2' } });
  const res = await call('/api/admin/donations', { token: viewer.data.token });
  assert.strictEqual(res.status, 403);
});

test('un mot de passe de moins de 12 caracteres est refuse a la creation de compte', async () => {
  const token = await loginOwner();
  const res = await call('/api/admin/users', { method: 'POST', token, body: { username: 'court', password: 'court', role: 'editor' } });
  assert.strictEqual(res.status, 400);
  assert.match(res.data.error, /12 caracteres/);
});

test('un proprietaire ne peut pas supprimer son propre compte', async () => {
  const token = await loginOwner();
  const me = await call('/api/admin/users', { token });
  const self = me.data.find((u) => u.username === 'proprietaire');
  const res = await call(`/api/admin/users/${self.id}`, { method: 'DELETE', token });
  assert.strictEqual(res.status, 400);
});

// Invariant de securite : il doit toujours rester au moins un proprietaire,
// sinon plus personne ne peut gerer les comptes. Cet invariant tient parce que
// l'auto-retrogradation et l'auto-suppression sont refusees : retrograder ou
// supprimer quelqu'un d'autre laisse forcement l'auteur de l'action en place.
test('un proprietaire ne peut pas se retrograder lui-meme', async () => {
  const token = await loginOwner();
  const users = await call('/api/admin/users', { token });
  const self = users.data.find((u) => u.username === 'proprietaire');

  const res = await call(`/api/admin/users/${self.id}/role`, { method: 'PUT', token, body: { role: 'viewer' } });
  assert.strictEqual(res.status, 400);
});

test('apres une retrogradation croisee, il reste au moins un proprietaire', async () => {
  const token = await loginOwner();
  await call('/api/admin/users', { method: 'POST', token, body: { username: 'second', password: 'motdepasse-tres-long-3', role: 'owner' } });

  const users = await call('/api/admin/users', { token });
  const first = users.data.find((u) => u.username === 'proprietaire');
  const secondToken = (await call('/api/admin/login', { method: 'POST', body: { username: 'second', password: 'motdepasse-tres-long-3' } })).data.token;

  const demote = await call(`/api/admin/users/${first.id}/role`, { method: 'PUT', token: secondToken, body: { role: 'viewer' } });
  assert.strictEqual(demote.status, 200);

  const after = await call('/api/admin/users', { token: secondToken });
  assert.ok(after.data.some((u) => u.role === 'owner'), 'au moins un proprietaire doit subsister');
});

test('un role inconnu est refuse', async () => {
  const secondToken = (await call('/api/admin/login', { method: 'POST', body: { username: 'second', password: 'motdepasse-tres-long-3' } })).data.token;
  const users = await call('/api/admin/users', { token: secondToken });
  const target = users.data.find((u) => u.username === 'lecteur');

  const res = await call(`/api/admin/users/${target.id}/role`, { method: 'PUT', token: secondToken, body: { role: 'superadmin' } });
  assert.strictEqual(res.status, 400);
});

test('les entites publiees sont visibles publiquement, les brouillons non', async () => {
  const ownerToken = (await call('/api/admin/login', { method: 'POST', body: { username: 'second', password: 'motdepasse-tres-long-3' } })).data.token;

  await call('/api/admin/testimonials', { method: 'POST', token: ownerToken, body: { author_name: 'Publie', quote_fr: 'Visible', status: 'published' } });
  await call('/api/admin/testimonials', { method: 'POST', token: ownerToken, body: { author_name: 'Brouillon', quote_fr: 'Cache', status: 'draft' } });

  const publicList = await call('/api/testimonials');
  assert.strictEqual(publicList.status, 200);
  assert.ok(publicList.data.some((t) => t.author_name === 'Publie'));
  assert.ok(!publicList.data.some((t) => t.author_name === 'Brouillon'));
});

test('une route API inconnue repond 404 en JSON', async () => {
  const res = await call('/api/route-qui-nexiste-pas');
  assert.strictEqual(res.status, 404);
  assert.ok(res.data.error);
});

test('le sitemap liste les pages publiques', async () => {
  const res = await fetch(base + '/sitemap.xml');
  const xml = await res.text();
  assert.strictEqual(res.status, 200);
  assert.match(xml, /<urlset/);
  assert.match(xml, /pages\/donate\.html/);
});

// Un test plus haut retrograde le premier proprietaire : on prend celui
// qui a encore le role owner.
async function jetonProprietaire() {
  const comptes = [['second', 'motdepasse-tres-long-3'], ['proprietaire', 'motdepasse-tres-long-1']];
  for (const [username, password] of comptes) {
    const res = await call('/api/admin/login', { method: 'POST', body: { username, password } });
    if (res.data.role === 'owner') return res.data.token;
  }
  throw new Error('aucun compte proprietaire disponible');
}

test('le site est en ligne par defaut', async () => {
  const res = await call('/api/settings/maintenance');
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.data, { enabled: false, message: '' });
});

test('le proprietaire met le site en maintenance puis le remet en ligne', async () => {
  const token = await jetonProprietaire();
  const on = await call('/api/admin/maintenance', { method: 'PUT', token, body: { enabled: true, message: '  Retour a 18 h.  ' } });
  assert.strictEqual(on.status, 200);
  assert.deepStrictEqual(on.data, { enabled: true, message: 'Retour a 18 h.' });

  const publique = await call('/api/settings/maintenance');
  assert.deepStrictEqual(publique.data, { enabled: true, message: 'Retour a 18 h.' });

  const off = await call('/api/admin/maintenance', { method: 'PUT', token, body: { enabled: false } });
  assert.strictEqual(off.data.enabled, false);
  assert.strictEqual((await call('/api/settings/maintenance')).data.enabled, false);

  const journal = await call('/api/admin/audit', { token });
  const actions = JSON.stringify(journal.data);
  assert.match(actions, /site\.maintenance\.on/);
  assert.match(actions, /site\.maintenance\.off/);
});

test('seul le proprietaire peut changer le mode maintenance', async () => {
  const token = await jetonProprietaire();
  await call('/api/admin/users', { method: 'POST', token, body: { username: 'tresorier', password: 'motdepasse-tres-long-4', role: 'treasurer' } });
  const tresorier = (await call('/api/admin/login', { method: 'POST', body: { username: 'tresorier', password: 'motdepasse-tres-long-4' } })).data.token;

  const direct = await call('/api/admin/maintenance', { method: 'PUT', token: tresorier, body: { enabled: true } });
  assert.strictEqual(direct.status, 403);

  const detour = await call('/api/admin/settings', { method: 'POST', token: tresorier, body: { settings: [{ key: 'MAINTENANCE_MODE', value: 'on' }] } });
  assert.strictEqual(detour.status, 403);
  assert.strictEqual((await call('/api/settings/maintenance')).data.enabled, false);
});

test('le mode maintenance refuse une valeur invalide ou un message trop long', async () => {
  const token = await jetonProprietaire();
  const pasBooleen = await call('/api/admin/maintenance', { method: 'PUT', token, body: { enabled: 'oui' } });
  assert.strictEqual(pasBooleen.status, 400);
  const tropLong = await call('/api/admin/maintenance', { method: 'PUT', token, body: { enabled: true, message: 'x'.repeat(501) } });
  assert.strictEqual(tropLong.status, 400);
  assert.strictEqual((await call('/api/settings/maintenance')).data.enabled, false);
});
