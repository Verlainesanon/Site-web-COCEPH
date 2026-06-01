const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');
const { rateLimit } = require('express-rate-limit');

const projectLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.ip || req.headers['x-forwarded-for'] || 'unknown',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de requêtes, veuillez patienter.' }
});

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const VALID_REGIONS = ['Ouest', 'Nord', 'Nord-Est', 'Artibonite', 'Centre', 'Sud-Est', 'Nippes', 'Grand\'Anse', 'Sud'];
const VALID_THEMES = ['education', 'sante', 'agriculture', 'infrastructure', 'environnement', 'genre', 'urgence'];
const VALID_STATUSES = ['en_cours', 'termine', 'planifie'];
const VALID_CATEGORIES = ['actualites', 'evenements', 'rapports', 'temoignages'];

function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>'"&]/g, '');
}

// GET /api/projects - List all projects with filtering
router.get('/', (req, res) => {
  try {
    const db = getDB();
    const { region, theme, year, status, limit = 20, offset = 0 } = req.query;

    const safeLimit = Math.min(Math.max(parseInt(limit) || 20, 1), 50);
    const safeOffset = Math.max(parseInt(offset) || 0, 0);

    let query = 'SELECT * FROM projects WHERE 1=1';
    const params = [];

    if (region) { query += ' AND region = ?'; params.push(sanitize(region)); }
    if (theme) { query += ' AND theme = ?'; params.push(sanitize(theme)); }
    if (year) { query += ' AND year = ?'; params.push(parseInt(year)); }
    if (status) { query += ' AND status = ?'; params.push(sanitize(status)); }

    query += ' ORDER BY year DESC, id DESC LIMIT ? OFFSET ?';
    params.push(safeLimit, safeOffset);

    const projects = db.prepare(query).all(...params);
    projects.forEach(p => {
        p.images = db.prepare('SELECT image_data FROM project_images WHERE project_id = ?').all(p.id).map(x => x.image_data);
    });
    
    const total = db.prepare('SELECT COUNT(*) as count FROM projects').get().count;
    const regions = db.prepare('SELECT DISTINCT department FROM projects WHERE department IS NOT NULL').all().map(r => r.department);
    const themes = db.prepare('SELECT DISTINCT theme FROM projects').all().map(t => t.theme);

    res.json({ projects, total, regions, themes });
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

// GET /api/projects/:id - Single project
router.get('/:id', (req, res) => {
  try {
    const db = getDB();
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'ID invalide.' });
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

// POST /api/projects - Create project (admin)
router.post('/', projectLimiter, (req, res) => {
  try {
    const db = getDB();
    const { title, title_en, region, theme, year, status, description, target_amount, current_amount } = req.body;

    if (!title || !region || !theme || !year) {
      return res.status(400).json({ error: 'Champs obligatoires manquants.' });
    }
    const parsedYear = parseInt(year);
    if (isNaN(parsedYear) || parsedYear < 2000 || parsedYear > 2030) {
      return res.status(400).json({ error: 'Année invalide.' });
    }
    if (theme && !VALID_THEMES.includes(theme)) {
      return res.status(400).json({ error: 'Thème invalide.' });
    }
    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Statut invalide.' });
    }

    const result = db.prepare(`
      INSERT INTO projects (title, title_en, region, theme, year, status, description, target_amount, current_amount)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      sanitize(title),
      sanitize(title_en || ''),
      sanitize(region),
      sanitize(theme),
      parsedYear,
      sanitize(status || 'planifie'),
      sanitize(description || ''),
      parseFloat(target_amount) || 0,
      parseFloat(current_amount) || 0
    );

    res.status(201).json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

// POST /api/projects/:id/images - Add image (admin)
router.post('/:id/images', projectLimiter, (req, res) => {
  try {
    const db = getDB();
    const { image_data } = req.body;
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'ID invalide.' });

    if (!image_data) return res.status(400).json({ error: 'Image requise.' });

    const sizeBytes = Buffer.byteLength(image_data, 'base64');
    if (sizeBytes > MAX_IMAGE_SIZE) {
      return res.status(400).json({ error: `Image trop grande (max ${MAX_IMAGE_SIZE / 1024} KB).` });
    }

    db.prepare('INSERT INTO project_images (project_id, image_data) VALUES (?, ?)').run(id, image_data);
    res.status(201).json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

// PUT /api/projects/:id - Update project (admin)
router.put('/:id', projectLimiter, (req, res) => {
  try {
    const db = getDB();
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'ID invalide.' });

    const { title, title_en, region, theme, year, status, description, target_amount, current_amount } = req.body;

    if (theme && !VALID_THEMES.includes(theme)) {
      return res.status(400).json({ error: 'Thème invalide.' });
    }
    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Statut invalide.' });
    }
    const parsedYear = parseInt(year);
    if (parsedYear && (isNaN(parsedYear) || parsedYear < 2000 || parsedYear > 2030)) {
      return res.status(400).json({ error: 'Année invalide.' });
    }

    db.prepare(`
      UPDATE projects SET title=?, title_en=?, region=?, theme=?, year=COALESCE(?, year), status=COALESCE(?, status),
      description=COALESCE(?, description), target_amount=COALESCE(?, target_amount), current_amount=COALESCE(?, current_amount)
      WHERE id=?
    `).run(
      title ? sanitize(title) : null,
      title_en !== undefined ? sanitize(title_en) : null,
      region ? sanitize(region) : null,
      theme ? sanitize(theme) : null,
      parsedYear || null,
      status ? sanitize(status) : null,
      description !== undefined ? sanitize(description) : null,
      target_amount !== undefined ? parseFloat(target_amount) : null,
      current_amount !== undefined ? parseFloat(current_amount) : null,
      id
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

// DELETE /api/projects/:id - Delete project (admin)
router.delete('/:id', projectLimiter, (req, res) => {
  try {
    const db = getDB();
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'ID invalide.' });

    db.prepare('DELETE FROM project_images WHERE project_id = ?').run(id);
    const result = db.prepare('DELETE FROM projects WHERE id = ?').run(id);

    if (result.changes === 0) return res.status(404).json({ error: 'Projet non trouvé.' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

module.exports = router;
