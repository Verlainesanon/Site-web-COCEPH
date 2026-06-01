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
const { body, validationResult } = require('express-validator');
const sanitizeHtml = require('sanitize-html');

// POST /api/contact
router.post('/', [
  body('name')
    .trim()
    .notEmpty().withMessage('Le nom est requis.')
    .isLength({ max: 100 }).withMessage('Le nom ne doit pas dépasser 100 caractères.')
    .escape(),
  body('email')
    .trim()
    .notEmpty().withMessage('L\'email est requis.')
    .isEmail().withMessage('Adresse email invalide.')
    .normalizeEmail(),
  body('subject')
    .optional()
    .trim()
    .isLength({ max: 200 }).withMessage('Le sujet ne doit pas dépasser 200 caractères.')
    .escape(),
  body('message')
    .trim()
    .notEmpty().withMessage('Le message est requis.')
    .isLength({ max: 5000 }).withMessage('Le message ne doit pas dépasser 5000 caractères.')
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const db = getDB();
    const { name, email, subject, message } = req.body;

    const sanitizedMessage = sanitizeHtml(message, {
      allowedTags: [],
      allowedAttributes: {}
    });

    const date = new Date().toISOString();
    const fullMessage = subject ? `[${subject}] ${sanitizedMessage}` : sanitizedMessage;

    db.prepare('INSERT INTO contacts (name, email, message, date) VALUES (?, ?, ?, ?)')
      .run(name, email, fullMessage, date);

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
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY date DESC').all();
    res.json({ contacts, total: contacts.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
