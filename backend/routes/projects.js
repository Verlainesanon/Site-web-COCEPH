const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');

// GET /api/projects - List all projects with filtering
router.get('/', (req, res) => {
  try {
    const db = getDB();
    const { region, theme, year, status, limit = 20, offset = 0 } = req.query;

    let query = 'SELECT * FROM projects WHERE 1=1';
    const params = [];

    if (region) { query += ' AND region = ?'; params.push(region); }
    if (theme) { query += ' AND theme = ?'; params.push(theme); }
    if (year) { query += ' AND year = ?'; params.push(parseInt(year)); }
    if (status) { query += ' AND status = ?'; params.push(status); }

    query += ' ORDER BY year DESC, id DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const projects = db.prepare(query).all(...params);
    const total = db.prepare('SELECT COUNT(*) as count FROM projects').get().count;
    const regions = db.prepare('SELECT DISTINCT region FROM projects').all().map(r => r.region);
    const themes = db.prepare('SELECT DISTINCT theme FROM projects').all().map(t => t.theme);

    res.json({ projects, total, regions, themes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/projects/:id - Single project
router.get('/:id', (req, res) => {
  try {
    const db = getDB();
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
