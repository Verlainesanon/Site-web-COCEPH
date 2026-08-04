const express = require('express');
const store = require('../db/store');

const router = express.Router();

// POST /api/contact
router.post('/', async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body || {};

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    await store.createContact({ name, email, phone, subject, message });

    res.status(201).json({
      success: true,
      message: 'Message recu. Nous vous repondrons rapidement.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/', (req, res) => {
  res.status(401).json({ error: 'Admin endpoint moved to /api/admin/contact.' });
});

module.exports = router;
