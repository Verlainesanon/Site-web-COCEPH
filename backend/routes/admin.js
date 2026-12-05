const express = require('express');
const QRCode = require('qrcode');
const store = require('../db/store');
const { renderReceipt, sendReceiptEmail } = require('../lib/receipt');
const {
  authenticateToken,
  requireRole,
  signAdminToken,
  verifyPassword,
  hashPassword,
  verifyTotp,
  sanitizeUser,
  generateTotpSecret,
  totpUri,
  generateBackupCodes,
  hashBackupCode
} = require('../lib/auth');
const { CLE_ETAT, CLE_MESSAGE, CLES_RESERVEES, MESSAGE_MAX, lireMaintenance } = require('../lib/maintenance');

const router = express.Router();

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// ---------------------------------------------------------------- Connexion

async function consumeMatchingBackupCode(userId, code) {
  const hash = hashBackupCode(code);
  const codes = await store.listBackupCodes(userId);
  const match = codes.find((c) => !c.used_at && c.code_hash === hash);
  if (!match) return false;
  await store.consumeBackupCode(match.id);
  return true;
}

router.post('/login', asyncHandler(async (req, res) => {
  const { username, password, otp } = req.body || {};
  const user = await store.getAdminUserByUsername(username);
  if (!user || !verifyPassword(password, user.password)) {
    return res.status(400).json({ error: 'Identifiants incorrects' });
  }

  if (user.mfa_enabled) {
    if (!otp) return res.status(401).json({ error: 'MFA_REQUIRED', message: 'Code 2FA requis.' });
    const totpOk = verifyTotp(user.mfa_secret, otp);
    const backupOk = totpOk ? false : await consumeMatchingBackupCode(user.id, otp);
    if (!totpOk && !backupOk) {
      return res.status(401).json({ error: 'MFA_REQUIRED', message: 'Code 2FA invalide.' });
    }
    if (backupOk) await store.audit(user, 'admin.login.backup_code', 'admin_profiles', user.id);
  }

  await store.touchAdminLogin(user.id);
  await store.audit(user, 'admin.login', 'admin_profiles', user.id);
  return res.json({ token: signAdminToken(user), ...sanitizeUser(user) });
}));

router.use(authenticateToken);

// ------------------------------------------------------------ Tableau de bord

router.get('/stats', asyncHandler(async (req, res) => {
  res.json(await store.dashboardStats());
}));

router.get('/audit', requireRole(['owner']), asyncHandler(async (req, res) => {
  res.json(await store.listAuditLogs({ limit: Number(req.query.limit) || 200 }));
}));

// ----------------------------------------------------------------- Contenus

router.get('/content', requireRole(['viewer']), asyncHandler(async (req, res) => {
  res.json(await store.listContent(true));
}));

router.post('/content', requireRole(['editor']), asyncHandler(async (req, res) => {
  await store.upsertContent(req.body || {}, req.user);
  res.json({ success: true });
}));

router.delete('/content/:key', requireRole(['editor']), asyncHandler(async (req, res) => {
  await store.deleteContent(req.params.key, req.user);
  res.json({ success: true });
}));

router.get('/content/zones', requireRole(['viewer']), asyncHandler(async (req, res) => {
  res.json(await store.listZonesGrouped());
}));

router.put('/content/zones/:zone/order', requireRole(['editor']), asyncHandler(async (req, res) => {
  const { orderedKeys } = req.body || {};
  if (!Array.isArray(orderedKeys) || !orderedKeys.length) {
    return res.status(400).json({ error: 'orderedKeys doit etre un tableau non vide.' });
  }
  await store.reorderContentZone(req.params.zone, orderedKeys, req.user);
  res.json({ success: true });
}));

// ---------------------------------------------------------------- Actualites

router.get('/news', requireRole(['viewer']), asyncHandler(async (req, res) => {
  const data = await store.listNews({ admin: true, limit: req.query.limit || 100, offset: req.query.offset || 0 });
  res.json(data.articles);
}));

router.post('/news', requireRole(['editor']), asyncHandler(async (req, res) => {
  const article = await store.createNews(req.body || {}, req.user);
  res.status(201).json({ success: true, id: article.id, article });
}));

router.put('/news/:id', requireRole(['editor']), asyncHandler(async (req, res) => {
  await store.updateNews(req.params.id, req.body || {}, req.user);
  res.json({ success: true });
}));

router.delete('/news/:id', requireRole(['editor']), asyncHandler(async (req, res) => {
  await store.deleteNews(req.params.id, req.user);
  res.json({ success: true });
}));

// ------------------------------------------------------------------- Projets

router.get('/projects', requireRole(['viewer']), asyncHandler(async (req, res) => {
  const data = await store.listProjects({ admin: true, limit: req.query.limit || 100, offset: req.query.offset || 0 });
  res.json(data.projects);
}));

router.post('/projects', requireRole(['editor']), asyncHandler(async (req, res) => {
  const project = await store.createProject(req.body || {}, req.user);
  res.status(201).json({ success: true, id: project.id, project });
}));

router.put('/projects/:id', requireRole(['editor']), asyncHandler(async (req, res) => {
  const project = await store.updateProject(req.params.id, req.body || {}, req.user);
  res.json({ success: true, project });
}));

router.delete('/projects/:id', requireRole(['editor']), asyncHandler(async (req, res) => {
  await store.deleteProject(req.params.id, req.user);
  res.json({ success: true });
}));

// ------------------------------------------------------------------ Messages

router.get('/contact', requireRole(['viewer']), asyncHandler(async (req, res) => {
  const contacts = await store.listContacts();
  res.json({ contacts, total: contacts.length });
}));

router.post('/contact/:id/read', requireRole(['viewer']), asyncHandler(async (req, res) => {
  await store.markContactRead(req.params.id, req.user);
  res.json({ success: true });
}));

// ------------------------------------------------------------------ Finances

router.get('/settings', requireRole(['viewer']), asyncHandler(async (req, res) => {
  const settings = await store.getSettings();
  res.json(Object.entries(settings).map(([key, value]) => ({ key, value })));
}));

router.post('/settings', requireRole(['treasurer']), asyncHandler(async (req, res) => {
  // Le mode maintenance est reserve au proprietaire : il passe par sa propre route.
  if ((req.body.settings || []).some((s) => CLES_RESERVEES.includes(s && s.key))) {
    return res.status(403).json({ error: 'Le mode maintenance se regle depuis /api/admin/maintenance.' });
  }
  // Un logo televerse arrive en data: URL (comme les autres champs image du
  // formulaire) : on l'heberge avant de stocker juste son URL en base.
  const settings = await Promise.all((req.body.settings || []).map(async (s) => (
    typeof s.value === 'string' && s.value.startsWith('data:')
      ? { ...s, value: await store.uploadDataUrl(s.value, 'site') }
      : s
  )));
  await store.upsertSettings(settings, req.user);
  res.json({ success: true });
}));

// ------------------------------------------------------------------ Maintenance

router.get('/maintenance', requireRole(['owner']), asyncHandler(async (req, res) => {
  res.json(lireMaintenance(await store.getSettings()));
}));

router.put('/maintenance', requireRole(['owner']), asyncHandler(async (req, res) => {
  const { enabled, message = '' } = req.body || {};
  if (typeof enabled !== 'boolean') {
    return res.status(400).json({ error: 'Le champ enabled doit valoir true ou false.' });
  }
  if (typeof message !== 'string' || message.trim().length > MESSAGE_MAX) {
    return res.status(400).json({ error: `Le message fait ${MESSAGE_MAX} caracteres au maximum.` });
  }
  const texte = message.trim();
  await store.upsertSettings([
    { key: CLE_ETAT, value: enabled ? 'on' : 'off' },
    { key: CLE_MESSAGE, value: texte }
  ], req.user);
  await store.audit(req.user, enabled ? 'site.maintenance.on' : 'site.maintenance.off', 'settings', CLE_ETAT, { message: texte });
  res.json(lireMaintenance(await store.getSettings()));
}));

router.get('/donations', requireRole(['treasurer']), asyncHandler(async (req, res) => {
  res.json({ donations: await store.listDonations(), stats: await store.donationStats() });
}));

router.get('/donations/report', requireRole(['treasurer']), asyncHandler(async (req, res) => {
  res.json(await store.donationsMonthlyReport({ year: req.query.year }));
}));

// Reconciliation manuelle : le tresorier confirme un don recu hors plateforme
// (virement, MonCash) ou corrige un statut bloque.
router.put('/donations/:id/status', requireRole(['treasurer']), asyncHandler(async (req, res) => {
  const allowed = ['pending', 'paid', 'failed', 'refunded'];
  const { status, note } = req.body || {};
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Statut invalide.' });

  await store.updateDonation(req.params.id, { status });
  await store.addDonationEvent({
    donation_id: req.params.id,
    provider: 'manual',
    event_type: `admin.${status}`,
    payload: { actor: req.user.username, note: note || '' }
  });
  await store.audit(req.user, 'donation.status_update', 'donations', req.params.id, { status, note });
  res.json({ success: true });
}));

router.get('/donations/:id/receipt', requireRole(['treasurer']), asyncHandler(async (req, res) => {
  const donation = await store.getDonation(req.params.id);
  if (!donation) return res.status(404).json({ error: 'Don introuvable.' });
  const html = renderReceipt(donation, await store.getSettings());
  res.type('html').send(html);
}));

router.post('/donations/:id/receipt/send', requireRole(['treasurer']), asyncHandler(async (req, res) => {
  const donation = await store.getDonation(req.params.id);
  if (!donation) return res.status(404).json({ error: 'Don introuvable.' });

  const settings = await store.getSettings();
  const result = await sendReceiptEmail(donation, renderReceipt(donation, settings), settings);
  if (!result.sent) return res.status(400).json({ error: result.reason });

  await store.updateDonation(req.params.id, { receipt_url: `/api/admin/donations/${donation.id}/receipt` });
  await store.audit(req.user, 'donation.receipt_sent', 'donations', donation.id);
  res.json({ success: true });
}));

// ------------------------------------------ Entites generiques (CRUD complet)
// Chaque entree ci-dessous genere GET / POST / PUT / DELETE sans code specifique.

const ENTITY_ROUTES = {
  team: { repo: 'team', role: 'editor' },
  testimonials: { repo: 'testimonials', role: 'editor' },
  partners: { repo: 'partners', role: 'editor' },
  impact: { repo: 'impact', role: 'editor' },
  reports: { repo: 'reports', role: 'editor' },
  volunteers: { repo: 'volunteers', role: 'viewer', writeRole: 'editor' },
  subscribers: { repo: 'subscribers', role: 'viewer', writeRole: 'editor' },
  media: { repo: 'media', role: 'viewer', writeRole: 'editor' },
  'social-links': { repo: 'social_links', role: 'viewer', writeRole: 'editor' }
};

Object.entries(ENTITY_ROUTES).forEach(([path, config]) => {
  const repo = store.repositories[config.repo];
  const readRole = config.role;
  const writeRole = config.writeRole || config.role;

  router.get(`/${path}`, requireRole([readRole]), asyncHandler(async (req, res) => {
    res.json(await repo.list({ admin: true }));
  }));

  router.post(`/${path}`, requireRole([writeRole]), asyncHandler(async (req, res) => {
    const created = await repo.create(req.body || {}, req.user);
    res.status(201).json({ success: true, id: created.id, item: created });
  }));

  router.put(`/${path}/:id`, requireRole([writeRole]), asyncHandler(async (req, res) => {
    const updated = await repo.update(req.params.id, req.body || {}, req.user);
    res.json({ success: true, item: updated });
  }));

  router.delete(`/${path}/:id`, requireRole([writeRole]), asyncHandler(async (req, res) => {
    await repo.remove(req.params.id, req.user);
    res.json({ success: true });
  }));
});

// Televersement direct dans la mediatheque (data URL -> stockage + fiche).
router.post('/media/upload', requireRole(['editor']), asyncHandler(async (req, res) => {
  const { dataUrl, title, alt_text: altText, folder } = req.body || {};
  if (!dataUrl) return res.status(400).json({ error: 'Fichier manquant.' });

  const url = await store.uploadDataUrl(dataUrl, folder || 'media');
  const mime = (String(dataUrl).match(/^data:([^;]+);/) || [])[1] || '';
  const sizeBytes = Math.round((String(dataUrl).length - String(dataUrl).indexOf(',') - 1) * 0.75);

  const created = await store.repositories.media.create({
    title: title || 'Sans titre',
    url,
    mime_type: mime,
    size_bytes: sizeBytes,
    alt_text: altText || '',
    folder: folder || 'general',
    uploaded_by: req.user.username
  }, req.user);

  res.status(201).json({ success: true, item: created });
}));

// ------------------------------------------------------- Comptes et securite

router.get('/users', requireRole(['owner']), asyncHandler(async (req, res) => {
  res.json(await store.listAdminUsers());
}));

router.post('/users', requireRole(['owner']), asyncHandler(async (req, res) => {
  const { username, password, role = 'editor' } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Champs manquants' });
  if (password.length < 12) return res.status(400).json({ error: 'Mot de passe trop court (12 caracteres minimum).' });
  const created = await store.createAdminUser({ username, password, role }, req.user);
  res.status(201).json({ success: true, id: created.id });
}));

router.put('/users/password', requireRole(['viewer']), asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 12) return res.status(400).json({ error: 'Mot de passe trop court (12 caracteres minimum).' });
  const user = await store.getAdminUserById(req.user.id);
  if (!user || !verifyPassword(oldPassword, user.password)) return res.status(400).json({ error: 'Mot de passe actuel incorrect' });
  await store.updateAdminPassword(req.user.id, hashPassword(newPassword));
  await store.audit(req.user, 'admin_user.password_update', 'admin_profiles', req.user.id);
  res.json({ success: true });
}));

router.put('/users/:id/role', requireRole(['owner']), asyncHandler(async (req, res) => {
  const { role } = req.body || {};
  const allowed = ['viewer', 'treasurer', 'editor', 'owner'];
  if (!allowed.includes(role)) return res.status(400).json({ error: 'Role invalide.' });
  if (String(req.user.id) === String(req.params.id)) {
    return res.status(400).json({ error: 'Impossible de modifier son propre role.' });
  }
  await store.updateAdminUser(req.params.id, { role }, req.user);
  res.json({ success: true });
}));

router.delete('/users/:id', requireRole(['owner']), asyncHandler(async (req, res) => {
  if (String(req.user.id) === String(req.params.id)) {
    return res.status(400).json({ error: 'Impossible de se supprimer soi-meme' });
  }
  await store.deleteAdminUser(req.params.id, req.user);
  res.json({ success: true });
}));

router.post('/users/sessions/revoke', requireRole(['viewer']), asyncHandler(async (req, res) => {
  await store.bumpTokenVersion(req.user.id);
  await store.audit(req.user, 'admin_user.sessions_revoked', 'admin_profiles', req.user.id);
  res.json({ success: true });
}));

// --- Double authentification (enrolement en deux temps) ---

const pendingMfa = new Map();

router.post('/users/mfa/setup', requireRole(['viewer']), asyncHandler(async (req, res) => {
  const secret = generateTotpSecret();
  const uri = totpUri(secret, req.user.username);
  pendingMfa.set(String(req.user.id), { secret, expiresAt: Date.now() + 10 * 60 * 1000 });
  res.json({ secret, uri, qr: await QRCode.toDataURL(uri, { width: 260, margin: 1 }) });
}));

router.post('/users/mfa/enable', requireRole(['viewer']), asyncHandler(async (req, res) => {
  const pending = pendingMfa.get(String(req.user.id));
  if (!pending || pending.expiresAt < Date.now()) {
    return res.status(400).json({ error: "Session d'enrolement expiree, recommencez." });
  }
  if (!verifyTotp(pending.secret, (req.body || {}).otp)) {
    return res.status(400).json({ error: 'Code invalide.' });
  }

  const backupCodes = generateBackupCodes();
  await store.updateAdminUser(req.user.id, { mfa_secret: pending.secret, mfa_enabled: true }, req.user);
  await store.saveBackupCodes(req.user.id, backupCodes.map(hashBackupCode));
  pendingMfa.delete(String(req.user.id));
  await store.audit(req.user, 'admin_user.mfa_enabled', 'admin_profiles', req.user.id);
  res.json({ success: true, backupCodes });
}));

router.post('/users/mfa/disable', requireRole(['viewer']), asyncHandler(async (req, res) => {
  await store.updateAdminUser(req.user.id, { mfa_secret: null, mfa_enabled: false }, req.user);
  await store.saveBackupCodes(req.user.id, []);
  await store.audit(req.user, 'admin_user.mfa_disabled', 'admin_profiles', req.user.id);
  res.json({ success: true });
}));

router.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Erreur serveur admin.' });
});

module.exports = router;
