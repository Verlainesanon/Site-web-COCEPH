const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');

// GET /api/news
router.get('/', (req, res) => {
  try {
    const db = getDB();
    const { category, limit = 10, offset = 0 } = req.query;

    let query = 'SELECT id, title, title_en, slug, category, excerpt, image_url, author, published_at FROM articles WHERE 1=1';
    const params = [];

    if (category) { query += ' AND category = ?'; params.push(category); }
    query += ' ORDER BY published_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const articles = db.prepare(query).all(...params);
    const total = db.prepare('SELECT COUNT(*) as count FROM articles').get().count;
    const categories = db.prepare('SELECT DISTINCT category FROM articles').all().map(c => c.category);

    res.json({ articles, total, categories });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/news/:slug
router.get('/:slug', (req, res) => {
  try {
    const db = getDB();
    const article = db.prepare('SELECT * FROM articles WHERE slug = ?').get(req.params.slug);
    if (!article) return res.status(404).json({ error: 'Article not found' });
    res.json(article);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
