const express = require('express');
const store = require('../db/store');

const router = express.Router();

// POST /api/volunteer
router.post('/', async (req, res) => {
  try {
    const { name, email, phone, skills, availability, message, type = 'volunteer' } = req.body || {};

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    await store.createVolunteer({ name, email, phone, skills, availability, message, type });

    const messages = {
      volunteer: 'Votre candidature de benevolat a ete recue. Nous vous contacterons sous 5 jours.',
      partner: 'Votre demande de partenariat a ete enregistree. Notre equipe vous repondra rapidement.',
      member: 'Votre demande d adhesion est en cours de traitement. Bienvenue dans la famille COCPEH.'
    };

    res.status(201).json({
      success: true,
      message: messages[type] || messages.volunteer
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
