const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');
const { rateLimit } = require('express-rate-limit');

const newsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.ip || req.headers['x-forwarded-for'] || 'unknown',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de requêtes, veuillez patienter.' }
});

function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>'"&]/g, '');
}

// GET /api/news
router.get('/', (req, res) => {
  try {
    const db = getDB();
    const { category, limit = 10, offset = 0 } = req.query;

    const safeLimit = Math.min(Math.max(parseInt(limit) || 10, 1), 50);
    const safeOffset = Math.max(parseInt(offset) || 0, 0);

    let query = 'SELECT id, title, title_en, slug, category, excerpt, image_url, author, published_at FROM articles WHERE 1=1';
    const params = [];

    if (category) { query += ' AND category = ?'; params.push(sanitize(category)); }
    query += ' ORDER BY published_at DESC LIMIT ? OFFSET ?';
    params.push(safeLimit, safeOffset);

    const articles = db.prepare(query).all(...params);
    const total = db.prepare('SELECT COUNT(*) as count FROM articles').get().count;
    const categories = db.prepare('SELECT DISTINCT category FROM articles').all().map(c => c.category);

    res.json({ articles, total, categories });
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

// GET /api/news/:slug
router.get('/:slug', newsLimiter, (req, res) => {
  try {
    const db = getDB();
    const article = db.prepare('SELECT * FROM articles WHERE slug = ?').get(sanitize(req.params.slug));
    if (!article) return res.status(404).json({ error: 'Article non trouvé.' });
    res.json(article);
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

module.exports = router;
