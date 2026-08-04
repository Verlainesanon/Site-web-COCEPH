const crypto = require('crypto');
const express = require('express');
const store = require('../db/store');

const router = express.Router();

const STRIPE_API = 'https://api.stripe.com/v1';
const PAYPAL_API = process.env.PAYPAL_ENV === 'live'
  ? 'https://api-m.paypal.com'
  : 'https://api-m.sandbox.paypal.com';

function getPublicBaseUrl(req) {
  return process.env.PUBLIC_SITE_URL || `${req.protocol}://${req.get('host')}`;
}

function toMinorUnits(amount, currency) {
  const zeroDecimal = new Set(['HTG', 'JPY', 'KRW']);
  return Math.round(Number(amount) * (zeroDecimal.has(String(currency).toUpperCase()) ? 1 : 100));
}

async function createStripeCheckout(req, donation) {
  if (!process.env.STRIPE_SECRET_KEY) return null;

  const baseUrl = getPublicBaseUrl(req);
  const params = new URLSearchParams();
  params.set('mode', donation.frequency === 'monthly' ? 'subscription' : 'payment');
  params.set('success_url', `${baseUrl}/pages/donate.html?payment=success&donation=${donation.id}`);
  params.set('cancel_url', `${baseUrl}/pages/donate.html?payment=cancelled&donation=${donation.id}`);
  params.set('client_reference_id', String(donation.id));
  params.set('metadata[donation_id]', String(donation.id));
  params.set('line_items[0][quantity]', '1');
  params.set('line_items[0][price_data][currency]', String(donation.currency).toLowerCase());
  params.set('line_items[0][price_data][product_data][name]', donation.frequency === 'monthly' ? 'Don mensuel COCPEH' : 'Don COCPEH');
  params.set('line_items[0][price_data][unit_amount]', String(toMinorUnits(donation.amount, donation.currency)));
  if (donation.frequency === 'monthly') {
    params.set('line_items[0][price_data][recurring][interval]', 'month');
  }
  if (donation.donor_email) params.set('customer_email', donation.donor_email);

  const response = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: params
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error && data.error.message ? data.error.message : 'Stripe checkout failed.');

  await store.updateDonation(donation.id, {
    provider: 'stripe',
    provider_session_id: data.id,
    checkout_url: data.url
  });
  return data.url;
}

async function getPayPalToken() {
  if (!process.env.PAYPAL_CLIENT_ID || !process.env.PAYPAL_SECRET) return null;
  const credentials = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_SECRET}`).toString('base64');
  const response = await fetch(`${PAYPAL_API}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || 'PayPal auth failed.');
  return data.access_token;
}

async function createPayPalOrder(req, donation) {
  const token = await getPayPalToken();
  if (!token) return null;

  const baseUrl = getPublicBaseUrl(req);
  const response = await fetch(`${PAYPAL_API}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': `cocpeh-${donation.id}`
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [{
        reference_id: String(donation.id),
        custom_id: String(donation.id),
        amount: {
          currency_code: donation.currency,
          value: Number(donation.amount).toFixed(2)
        },
        description: donation.frequency === 'monthly' ? 'Don mensuel COCPEH' : 'Don COCPEH'
      }],
      application_context: {
        brand_name: 'COCPEH',
        user_action: 'PAY_NOW',
        return_url: `${baseUrl}/pages/donate.html?payment=success&donation=${donation.id}`,
        cancel_url: `${baseUrl}/pages/donate.html?payment=cancelled&donation=${donation.id}`
      }
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'PayPal order failed.');
  const approveUrl = (data.links || []).find((link) => link.rel === 'approve');
  await store.updateDonation(donation.id, {
    provider: 'paypal',
    provider_session_id: data.id,
    checkout_url: approveUrl && approveUrl.href
  });
  return approveUrl && approveUrl.href;
}

// POST /api/donations - Create donation record and real checkout when configured
router.post('/', async (req, res) => {
  try {
    const {
      donor_name,
      donor_email,
      amount,
      currency = 'USD',
      payment_method = 'stripe',
      frequency = 'once'
    } = req.body || {};

    if (!amount || Number.isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ error: 'A valid donation amount is required.' });
    }

    const donation = await store.createDonation({
      donor_name,
      donor_email,
      amount,
      currency,
      payment_method,
      frequency
    });

    let checkoutUrl = null;
    if (payment_method === 'paypal') {
      checkoutUrl = await createPayPalOrder(req, donation);
    } else {
      checkoutUrl = await createStripeCheckout(req, donation);
    }

    if (!checkoutUrl) {
      checkoutUrl = `${getPublicBaseUrl(req)}/pages/donate.html?payment=pending&donation=${donation.id}`;
      await store.updateDonation(donation.id, { checkout_url: checkoutUrl });
    }

    res.status(201).json({
      success: true,
      donation_id: donation.id,
      checkout_url: checkoutUrl,
      session_url: checkoutUrl,
      provider_configured: checkoutUrl.includes('stripe.com') || checkoutUrl.includes('paypal.com'),
      message: `Merci pour votre don de ${amount} ${currency}.`
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/donations/stats
router.get('/stats', async (req, res) => {
  try {
    res.json(await store.donationStats());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function verifyStripeSignature(rawBody, header) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return false;
  const parts = String(header || '').split(',').reduce((acc, item) => {
    const [key, value] = item.split('=');
    acc[key] = value;
    return acc;
  }, {});
  if (!parts.t || !parts.v1) return false;
  const payload = `${parts.t}.${rawBody.toString('utf8')}`;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
}

router.post('/webhooks/stripe', async (req, res) => {
  try {
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
    if (!verifyStripeSignature(rawBody, req.headers['stripe-signature'])) {
      return res.status(400).json({ error: 'Invalid Stripe signature.' });
    }
    const event = req.body && req.body.type ? req.body : JSON.parse(rawBody.toString('utf8'));
    const session = event.data && event.data.object;
    const donationId = session && session.metadata && session.metadata.donation_id;

    await store.addDonationEvent({
      donation_id: donationId,
      provider: 'stripe',
      event_type: event.type,
      event_id: event.id,
      payload: event
    });

    if (donationId && ['checkout.session.completed', 'invoice.payment_succeeded'].includes(event.type)) {
      await store.updateDonation(donationId, {
        status: 'paid',
        provider_payment_id: session.payment_intent || session.subscription || '',
        receipt_url: session.receipt_url || ''
      });
    }
    res.json({ received: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/webhooks/paypal', async (req, res) => {
  try {
    const event = req.body || {};
    const resource = event.resource || {};
    const donationId = resource.custom_id
      || resource.invoice_id
      || (resource.purchase_units && resource.purchase_units[0] && resource.purchase_units[0].custom_id);

    await store.addDonationEvent({
      donation_id: donationId,
      provider: 'paypal',
      event_type: event.event_type,
      event_id: event.id,
      payload: event
    });

    if (donationId && ['CHECKOUT.ORDER.APPROVED', 'PAYMENT.CAPTURE.COMPLETED'].includes(event.event_type)) {
      await store.updateDonation(donationId, {
        status: 'paid',
        provider_payment_id: resource.id || ''
      });
    }
    res.json({ received: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
