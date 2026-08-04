const test = require('node:test');
const assert = require('node:assert');

const { renderReceipt, receiptNumber } = require('../lib/receipt');

const donation = {
  id: 42,
  donor_name: 'Rose Pierre',
  donor_email: 'rose@example.ht',
  amount: 250,
  currency: 'USD',
  frequency: 'once',
  provider: 'stripe',
  created_at: '2026-03-15T10:00:00.000Z'
};

test('le numero de recu combine l annee et l identifiant sur cinq chiffres', () => {
  assert.strictEqual(receiptNumber(donation), 'COCPEH-2026-00042');
});

test('le recu affiche le donateur, le montant et la devise', () => {
  const html = renderReceipt(donation, { SITE_NAME: 'COCPEH', CONTACT_EMAIL: 'info@cocpeh.org' });
  assert.match(html, /Rose Pierre/);
  assert.match(html, /250,00 USD/);
  assert.match(html, /COCPEH-2026-00042/);
});

test('un don mensuel est identifie comme tel sur le recu', () => {
  const html = renderReceipt({ ...donation, frequency: 'monthly' }, {});
  assert.match(html, /Don mensuel/);
});

test('un donateur anonyme reste lisible sur le recu', () => {
  const html = renderReceipt({ ...donation, donor_name: '', donor_email: '' }, {});
  assert.match(html, /Anonyme/);
});

test('le recu neutralise le HTML fourni par le donateur', () => {
  const html = renderReceipt({ ...donation, donor_name: '<script>alert(1)</script>' }, {});
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.match(html, /&lt;script&gt;/);
});
