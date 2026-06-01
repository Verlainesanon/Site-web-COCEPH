const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');
const { rateLimit } = require('express-rate-limit');

const donationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.ip || req.headers['x-forwarded-for'] || 'unknown',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de requêtes, veuillez patienter.' }
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>'"&]/g, '');
}

// POST /api/donations - Create donation record
router.post('/', donationLimiter, (req, res) => {
  try {
    const db = getDB();
    const {
      donor_name,
      donor_email,
      amount,
      currency = 'USD',
      payment_method = 'stripe',
      frequency = 'once',
      consent_given = false
    } = req.body;

    if (!amount || isNaN(amount) || amount <= 0 || amount > 100000) {
      return res.status(400).json({ error: 'Un montant de don valide est requis (max 100 000).' });
    }
    if (donor_email && !EMAIL_REGEX.test(donor_email.trim())) {
      return res.status(400).json({ error: 'Une adresse email valide est requise.' });
    }

    const result = db.prepare(`
      INSERT INTO donations (donor_name, donor_email, amount, currency, payment_method, frequency, status, consent_given, consent_timestamp)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)
    `).run(
      sanitize(donor_name || 'Anonyme'),
      donor_email ? donor_email.trim().toLowerCase() : '',
      parseFloat(amount),
      sanitize(currency),
      sanitize(payment_method),
      sanitize(frequency),
      consent_given ? 1 : 0,
      consent_given ? new Date().toISOString() : null
    );

    const sessionUrl = `https://checkout.stripe.com/pay/cs_test_cocpeh_${result.lastInsertRowid}`;

    res.status(201).json({
      success: true,
      donation_id: result.lastInsertRowid,
      session_url: sessionUrl,
      message: `Merci pour votre don de ${amount} ${currency} !`,
      checkout_url: payment_method === 'paypal'
        ? `https://www.paypal.com/donate?hosted_button_id=COCPEH_DEMO&amount=${amount}`
        : sessionUrl
    });
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

// GET /api/donations/stats
router.get('/stats', (req, res) => {
  try {
    const db = getDB();
    const stats = db.prepare(`
      SELECT
        SUM(amount) as total_raised,
        COUNT(*) as total_donations,
        AVG(amount) as avg_donation
      FROM donations WHERE status != 'failed'
    `).get();
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: 'Une erreur interne est survenue.' });
  }
});

module.exports = router;
