const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');

// POST /api/contact
router.post('/', (req, res) => {
  try {
    const db = getDB();
    const { name, email, subject, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    db.prepare('INSERT INTO contacts (name, email, subject, message) VALUES (?, ?, ?, ?)')
      .run(name, email, subject || 'Contact', message);

    res.status(201).json({
      success: true,
      message: 'Message reçu ! Nous vous répondrons dans les 48 heures.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/contact (admin)
router.get('/', (req, res) => {
  try {
    const db = getDB();
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY created_at DESC').all();
    res.json({ contacts, total: contacts.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
