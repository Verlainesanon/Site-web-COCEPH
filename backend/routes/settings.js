const express = require('express');
const store = require('../db/store');
const { lireMaintenance } = require('../lib/maintenance');

const router = express.Router();

// GET /api/settings/maintenance : lu par chaque page publique au chargement.
router.get('/maintenance', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(lireMaintenance(await store.getSettings()));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/settings
router.get('/', async (req, res) => {
  try {
    res.json(await store.getSettings());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
