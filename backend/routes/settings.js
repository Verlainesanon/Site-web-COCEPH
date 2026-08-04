const express = require('express');
const store = require('../db/store');

const router = express.Router();

// GET /api/settings
router.get('/', async (req, res) => {
  try {
    res.json(await store.getSettings());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
