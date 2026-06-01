const express = require('express');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { getDB } = require('../db/database');

const router = express.Router();
router.use(helmet.contentSecurityPolicy({
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'"],
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", "data:"],
    connectSrc: ["'self'"]
  }
}));

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required');
}

// Middleware for auth
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Accès refusé' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Token invalide ou expiré' });
    req.user = user;
    next();
  });
}

// Login Endpoint
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const db = getDB();

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(400).json({ error: 'Identifiants incorrects' });
  }

  const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, username: user.username });
});

// Get Stats 
router.get('/stats', authenticateToken, (req, res) => {
  const db = getDB();
  const contacts = db.prepare('SELECT COUNT(*) as count FROM contacts').get().count;
  const news = db.prepare('SELECT COUNT(*) as count FROM news').get().count;
  const unreadContacts = db.prepare('SELECT COUNT(*) as count FROM contacts WHERE read = 0').get().count;
  res.json({ contacts, news, unreadContacts });
});

// ====== NEWS (MULTILINGUAL + B64) ======
router.get('/news', (req, res) => {
  const db = getDB();
  res.json(db.prepare('SELECT * FROM news ORDER BY date DESC').all());
});

router.post('/news', authenticateToken, (req, res) => {
  const { title, title_en, title_ht, content, content_en, content_ht, image } = req.body;
  const date = new Date().toISOString();
  const author = req.user.username;
  const db = getDB();
  const info = db.prepare('INSERT INTO news (title, title_en, title_ht, content, content_en, content_ht, date, image, author) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(title, title_en||"", title_ht||"", content, content_en||"", content_ht||"", date, image || '', author);
  res.json({ success: true, id: info.lastInsertRowid });
});

router.delete('/news/:id', authenticateToken, (req, res) => {
  getDB().prepare('DELETE FROM news WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ====== SITE CONTENT ======
router.get('/content', authenticateToken, (req, res) => {
  res.json(getDB().prepare('SELECT * FROM site_content').all());
});

router.post('/content', authenticateToken, (req, res) => {
  const { key, page, content_fr, content_en, content_ht, image_data } = req.body;
  const db = getDB();
  const exist = db.prepare('SELECT * FROM site_content WHERE key = ?').get(key);
  if (exist) {
      db.prepare('UPDATE site_content SET content_fr=?, content_en=?, content_ht=?, image_data=? WHERE key=?')
        .run(content_fr, content_en, content_ht, image_data||"", key);
  } else {
      db.prepare('INSERT INTO site_content (key, page, content_fr, content_en, content_ht, image_data) VALUES (?, ?, ?, ?, ?, ?)')
        .run(key, page||"global", content_fr, content_en, content_ht, image_data||"");
  }
  res.json({ success: true });
});

router.delete('/content/:key', authenticateToken, (req, res) => {
  getDB().prepare('DELETE FROM site_content WHERE key = ?').run(req.params.key);
  res.json({ success: true });
});

// ====== SETTINGS (EXCHANGE RATES) ======
router.get('/settings', authenticateToken, (req, res) => {
  res.json(getDB().prepare('SELECT key, value FROM settings').all());
});

router.post('/settings', authenticateToken, (req, res) => {
  const { settings } = req.body; // array of {key, value}
  const db = getDB();
  const stmt = db.prepare('UPDATE settings SET value = ? WHERE key = ?');
  const insertStmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
  
  settings.forEach(s => {
      const exist = db.prepare('SELECT * FROM settings WHERE key = ?').get(s.key);
      if (exist) stmt.run(String(s.value), s.key);
      else insertStmt.run(s.key, String(s.value));
  });
  res.json({ success: true });
});

// ====== USERS MANAGEMENT ======
router.get('/users', authenticateToken, (req, res) => res.json(getDB().prepare('SELECT id, username, role FROM users').all()));

router.post('/users', authenticateToken, (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Champs manquants' });
  try {
    const info = getDB().prepare('INSERT INTO users (username, password, role) VALUES (?, ?, ?)').run(username, bcrypt.hashSync(password, 10), 'admin');
    res.json({ success: true, id: info.lastInsertRowid });
  } catch (err) { res.status(500).json({ error: 'Erreur: utilisateur déjà existant' }); }
});

router.put('/users/password', authenticateToken, (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (newPassword.length < 8) return res.status(400).json({ error: 'Trop court' });
  const db = getDB();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user || !bcrypt.compareSync(oldPassword, user.password)) return res.status(400).json({ error: 'Mot de passe actuel incorrect' });
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(bcrypt.hashSync(newPassword, 10), req.user.id);
  res.json({ success: true });
});

router.delete('/users/:id', authenticateToken, (req, res) => {
  if (req.user.id == req.params.id) return res.status(400).json({ error: 'Impossible de se supprimer soi-même' });
  getDB().prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ====== PROJECTS MANAGEMENT ======
router.get('/projects', authenticateToken, (req, res) => {
  const db = getDB();
  const projects = db.prepare('SELECT * FROM projects ORDER BY id DESC').all();
  projects.forEach(p => {
      p.images = db.prepare('SELECT image_data FROM project_images WHERE project_id = ?').all(p.id).map(x=>x.image_data);
  });
  res.json(projects);
});

router.post('/projects', authenticateToken, (req, res) => {
  const { title, title_en, title_ht, description, description_en, description_ht, department, city, lat, lng, status, date, images } = req.body;
  const db = getDB();
  const info = db.prepare(`INSERT INTO projects (title, title_en, title_ht, description, description_en, description_ht, department, city, lat, lng, status, date) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(title, title_en||'', title_ht||'', description, description_en||'', description_ht||'', department||'', city||'', lat||0, lng||0, status||'active', date || new Date().toISOString());
  
  const projectId = info.lastInsertRowid;
  if (images && Array.isArray(images)) {
      const insertImg = db.prepare('INSERT INTO project_images (project_id, image_data) VALUES (?, ?)');
      images.forEach(img => insertImg.run(projectId, img));
  }
  res.json({ success: true, id: projectId });
});

router.delete('/projects/:id', authenticateToken, (req, res) => {
  const db = getDB();
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  db.prepare('DELETE FROM project_images WHERE project_id = ?').run(req.params.id);
  res.json({ success: true });
});

// Mark Contact as read
router.post('/contact/:id/read', authenticateToken, (req, res) => {
  getDB().prepare('UPDATE contacts SET read = 1 WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
