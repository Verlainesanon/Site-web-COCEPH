const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');

// GET /api/settings
router.get('/', (req, res) => {
  try {
    const db = getDB();
    const settings = db.prepare('SELECT key, value FROM settings').all();
    const result = {};
    settings.forEach(s => result[s.key] = s.value);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
