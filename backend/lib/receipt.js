// Generation du recu de don (HTML autonome, imprimable en PDF depuis le navigateur).

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtAmount(amount, currency) {
  return `${Number(amount || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} ${currency || 'HTG'}`;
}

function receiptNumber(donation) {
  const year = new Date(donation.created_at || Date.now()).getFullYear();
  return `COCPEH-${year}-${String(donation.id).padStart(5, '0')}`;
}

function renderReceipt(donation, settings = {}) {
  const orgName = settings.SITE_NAME || 'COCPEH';
  const email = settings.CONTACT_EMAIL || 'cocpehorg@gmail.com';
  const number = receiptNumber(donation);
  const date = new Date(donation.created_at || Date.now()).toLocaleDateString('fr-FR');

  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"><title>Recu ${esc(number)}</title>
<style>
  body { font-family: Georgia, 'Times New Roman', serif; color: #1a2332; max-width: 720px; margin: 2.5rem auto; padding: 0 1.5rem; line-height: 1.6; }
  header { border-bottom: 3px solid #2ec4b6; padding-bottom: 1rem; margin-bottom: 2rem; }
  h1 { font-size: 1.5rem; margin: 0 0 0.25rem; }
  .muted { color: #64748b; font-size: 0.9rem; }
  table { width: 100%; border-collapse: collapse; margin: 1.5rem 0; }
  th, td { text-align: left; padding: 0.7rem 0; border-bottom: 1px solid #e2e8f0; }
  th { color: #64748b; font-weight: normal; width: 45%; }
  .total { font-size: 1.3rem; font-weight: bold; color: #2ec4b6; }
  footer { margin-top: 2.5rem; border-top: 1px solid #e2e8f0; padding-top: 1rem; font-size: 0.85rem; color: #64748b; }
  @media print { body { margin: 0; } }
</style></head>
<body>
  <header>
    <h1>${esc(orgName)} — Recu de don</h1>
    <p class="muted">Recu n° ${esc(number)} — emis le ${esc(date)}</p>
  </header>

  <p>Nous accusons reception avec gratitude du don suivant :</p>

  <table>
    <tr><th>Donateur</th><td>${esc(donation.donor_name || 'Anonyme')}</td></tr>
    <tr><th>Courriel</th><td>${esc(donation.donor_email || '-')}</td></tr>
    <tr><th>Date du don</th><td>${esc(date)}</td></tr>
    <tr><th>Type</th><td>${donation.frequency === 'monthly' ? 'Don mensuel' : 'Don ponctuel'}</td></tr>
    <tr><th>Moyen de paiement</th><td>${esc(donation.provider || donation.payment_method || '-')}</td></tr>
    <tr><th>Montant</th><td class="total">${esc(fmtAmount(donation.amount, donation.currency))}</td></tr>
  </table>

  <p>Ce don soutient directement les projets de ${esc(orgName)} en Haiti. Merci de votre confiance.</p>

  <footer>
    <p>${esc(orgName)} — ${esc(email)}${settings.CONTACT_PHONE ? ' — ' + esc(settings.CONTACT_PHONE) : ''}</p>
    <p>Document genere automatiquement, valable sans signature.</p>
  </footer>
</body></html>`;
}

// Envoi SMTP optionnel : actif seulement si les variables sont definies.
async function sendReceiptEmail(donation, html, settings = {}) {
  if (!process.env.SMTP_HOST || !donation.donor_email) {
    return { sent: false, reason: process.env.SMTP_HOST ? 'Le donateur n a pas fourni de courriel.' : 'SMTP non configure.' };
  }

  let nodemailer;
  try {
    nodemailer = require('nodemailer');
  } catch (err) {
    return { sent: false, reason: 'Module nodemailer non installe.' };
  }

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined
  });

  await transport.sendMail({
    from: process.env.SMTP_FROM || settings.CONTACT_EMAIL || 'no-reply@cocpeh.org',
    to: donation.donor_email,
    subject: `Votre recu de don ${receiptNumber(donation)}`,
    html
  });

  return { sent: true };
}

module.exports = { renderReceipt, receiptNumber, sendReceiptEmail };
