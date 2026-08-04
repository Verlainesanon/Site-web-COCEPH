const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');

const dbFile = path.join(os.tmpdir(), `cocpeh-repo-test-${Date.now()}.db`);
process.env.SQLITE_DB_PATH = dbFile;

const { initDB } = require('../db/database');
const store = require('../db/store');

initDB();

test.after(() => {
  ['', '-wal', '-shm'].forEach((suffix) => {
    try { fs.unlinkSync(dbFile + suffix); } catch (err) { /* fichier deja absent */ }
  });
});

const actor = { id: 1, username: 'testeur', role: 'owner' };

test('une fiche creee est relue avec ses champs', async () => {
  const created = await store.repositories.team.create({ name: 'Ana', role_fr: 'Logisticienne', status: 'published' }, actor);
  const row = await store.repositories.team.get(created.id);
  assert.strictEqual(row.name, 'Ana');
  assert.strictEqual(row.role_fr, 'Logisticienne');
});

test('les champs inconnus du descripteur sont ignores a la creation', async () => {
  const created = await store.repositories.team.create({ name: 'Bob', role_fr: 'Chauffeur', motDePasse: 'injection' }, actor);
  const row = await store.repositories.team.get(created.id);
  assert.strictEqual(row.motDePasse, undefined);
});

test('une modification partielle ne vide pas les autres champs', async () => {
  const created = await store.repositories.team.create({ name: 'Clara', role_fr: 'Comptable', bio_fr: 'Dix ans en ONG.' }, actor);
  await store.repositories.team.update(created.id, { role_fr: 'Directrice financiere' }, actor);
  const row = await store.repositories.team.get(created.id);
  assert.strictEqual(row.role_fr, 'Directrice financiere');
  assert.strictEqual(row.bio_fr, 'Dix ans en ONG.');
  assert.strictEqual(row.name, 'Clara');
});

test('une modification sans champ exploitable est refusee', async () => {
  const created = await store.repositories.team.create({ name: 'Dan', role_fr: 'Agronome' }, actor);
  await assert.rejects(
    () => store.repositories.team.update(created.id, { champInexistant: 'x' }, actor),
    /Aucun champ modifiable/
  );
});

test('une fiche supprimee disparait', async () => {
  const created = await store.repositories.team.create({ name: 'Eve', role_fr: 'Formatrice' }, actor);
  await store.repositories.team.remove(created.id, actor);
  assert.strictEqual(await store.repositories.team.get(created.id), null);
});

test('la liste publique ne renvoie que les fiches publiees', async () => {
  await store.repositories.partners.create({ name: 'Visible', status: 'published' }, actor);
  await store.repositories.partners.create({ name: 'Cachee', status: 'draft' }, actor);

  const publicList = await store.repositories.partners.list({ admin: false });
  const adminList = await store.repositories.partners.list({ admin: true });

  assert.ok(publicList.every((p) => p.status === 'published'));
  assert.ok(publicList.some((p) => p.name === 'Visible'));
  assert.ok(!publicList.some((p) => p.name === 'Cachee'));
  assert.ok(adminList.some((p) => p.name === 'Cachee'));
});

test('chaque ecriture laisse une trace dans le journal d audit', async () => {
  const created = await store.repositories.testimonials.create({ author_name: 'Temoin', quote_fr: 'Merci.' }, actor);
  const logs = await store.listAuditLogs({ limit: 20 });
  const entry = logs.find((l) => l.action === 'testimonial.create' && String(l.entity_id) === String(created.id));
  assert.ok(entry, 'la creation doit apparaitre dans le journal');
  assert.strictEqual(entry.actor_username, 'testeur');
});

test('une actualite peut etre modifiee sans etre recreee', async () => {
  const article = await store.createNews({ title: 'Titre initial', content: 'Contenu' }, actor);
  await store.updateNews(article.id, { title: 'Titre corrige' }, actor);
  const list = await store.listNews({ admin: true, limit: 50 });
  const found = list.articles.find((a) => String(a.id) === String(article.id));
  assert.strictEqual(found.title, 'Titre corrige');
  assert.strictEqual(found.content, 'Contenu');
});

test('un projet passe en brouillon sort de la liste publique', async () => {
  const project = await store.createProject({ title: 'Puits', description: 'Forage', department: 'Nord' }, actor);
  await store.updateProject(project.id, { publication_status: 'draft' }, actor);
  const publicList = await store.listProjects({ admin: false, limit: 50 });
  assert.ok(!publicList.projects.some((p) => String(p.id) === String(project.id)));
});

test('le rapport mensuel convertit les devises avec les taux enregistres', async () => {
  await store.upsertSettings([{ key: 'RATE_USD', value: '100' }], actor);
  const donation = await store.createDonation({ amount: 25, currency: 'USD', donor_name: 'Donateur' });
  await store.updateDonation(donation.id, { status: 'paid' });

  const report = await store.donationsMonthlyReport({ year: new Date().getFullYear() });
  const month = report.months[new Date().getMonth()];
  assert.ok(month.total_htg >= 2500, `attendu au moins 2500 HTG, obtenu ${month.total_htg}`);
  assert.strictEqual(report.months.length, 12);
});

test('un don en attente ne compte pas dans le total collecte', async () => {
  const before = await store.donationsMonthlyReport({ year: new Date().getFullYear() });
  await store.createDonation({ amount: 999, currency: 'HTG', donor_name: 'En attente' });
  const after = await store.donationsMonthlyReport({ year: new Date().getFullYear() });
  assert.strictEqual(after.total_htg, before.total_htg);
});
