const express = require('express');
const store = require('../db/store');

const router = express.Router();

// POST /api/newsletter
router.post('/', async (req, res) => {
  try {
    const { email, name, lang = 'fr' } = req.body || {};
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }

    const result = await store.createSubscriber({ email, name, lang });
    if (result.duplicate) {
      return res.status(409).json({ error: 'Cet email est deja inscrit a notre newsletter.' });
    }

    res.status(201).json({
      success: true,
      message: 'Vous etes maintenant inscrit(e) a la newsletter COCPEH.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
