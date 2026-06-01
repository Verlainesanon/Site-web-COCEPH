const express = require('express');
const helmet = require('helmet');
const router = express.Router();
router.use(helmet.contentSecurityPolicy({
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'"],
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", "data:"],
    connectSrc: ["'self'"]
  }
}));

const { getDB } = require('../db/database');

// POST /api/newsletter
router.post('/', (req, res) => {
  try {
    const db = getDB();
    const { email, name, lang = 'fr' } = req.body;

    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const existing = db.prepare('SELECT id FROM subscribers WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'Cet email est déjà inscrit à notre newsletter.' });
    }

    db.prepare('INSERT INTO subscribers (email, name, lang) VALUES (?, ?, ?)').run(email, name || '', lang);

    res.status(201).json({
      success: true,
      message: 'Vous êtes maintenant inscrit(e) à la newsletter COCPEH !'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
