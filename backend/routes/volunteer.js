const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');

// POST /api/volunteer
router.post('/', (req, res) => {
  try {
    const db = getDB();
    const { name, email, phone, skills, availability, message, type = 'volunteer' } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required.' });
    }

    db.prepare(`
      INSERT INTO volunteers (name, email, phone, skills, availability, message, type)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(name, email, phone || '', skills || '', availability || '', message || '', type);

    const messages = {
      'volunteer': 'Votre candidature de bénévolat a été reçue ! Nous vous contacterons sous 5 jours.',
      'partner': 'Votre demande de partenariat a été enregistrée. Notre équipe vous répondra rapidement.',
      'member': 'Votre demande d\'adhésion est en cours de traitement. Bienvenue dans la famille COCPEH !'
    };

    res.status(201).json({
      success: true,
      message: messages[type] || messages['volunteer']
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
