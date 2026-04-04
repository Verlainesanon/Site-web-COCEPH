const express = require('express');
const router = express.Router();
const { getDB } = require('../db/database');

// POST /api/donations - Create donation record
router.post('/', (req, res) => {
  try {
    const db = getDB();
    const { donor_name, donor_email, amount, currency = 'USD', payment_method = 'stripe', frequency = 'once' } = req.body;

    if (!amount || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: 'A valid donation amount is required.' });
    }

    const result = db.prepare(`
      INSERT INTO donations (donor_name, donor_email, amount, currency, payment_method, frequency, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `).run(donor_name || 'Anonyme', donor_email || '', parseFloat(amount), currency, payment_method, frequency);

    // Simulate Stripe payment session URL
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
    res.status(500).json({ error: err.message });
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
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
