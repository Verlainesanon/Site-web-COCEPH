const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { getDB } = require('../db/database');

const contentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.ip || req.headers['x-forwarded-for'] || 'unknown',
  message: { error: 'Trop de requêtes, ralentissez' }
});
function sanitizeText(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>]/g, '');
}

function sanitizeContent(content) {
  if (!content) return { fr: '', en: '', ht: '', image: '' };
  return {
    fr: sanitizeText(content.content_fr || ''),
    en: sanitizeText(content.content_en || ''),
    ht: sanitizeText(content.content_ht || ''),
    image: content.image_data || ''
  };
}

router.get('/', contentLimiter, (req, res) => {
  try {
    const db = getDB();
    const rows = db.prepare('SELECT key, content_fr, content_en, content_ht, image_data FROM site_content').all();
    const result = {};
    rows.forEach(row => {
      result[row.key] = sanitizeContent(row);
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
