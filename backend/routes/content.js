const express = require('express');
const router = express.Router();
const store = require('../db/store');

// GET /api/content
router.get('/', async (req, res) => {
  try {
    const contents = await store.listContent(false);
    const result = {};
    contents.forEach(c => {
      result[c.key] = {
        fr: c.content_fr || '',
        en: c.content_en || '',
        ht: c.content_ht || '',
        image: c.image_url || c.image_data || ''
      };
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
