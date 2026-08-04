const express = require('express');
const store = require('../db/store');

const router = express.Router();

// GET /api/news
router.get('/', async (req, res) => {
  try {
    const data = await store.listNews({
      category: req.query.category,
      limit: req.query.limit,
      offset: req.query.offset
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/news/:slug
router.get('/:slug', async (req, res) => {
  try {
    const article = await store.getNewsBySlug(req.params.slug);
    if (!article) return res.status(404).json({ error: 'Article not found' });
    res.json(article);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
