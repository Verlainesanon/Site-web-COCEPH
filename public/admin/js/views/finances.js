import { api, can } from '../api.js';
import { el, esc, fmtDate, fmtMoney, statusBadge, toast, spinner, emptyState, downloadCsv, openModal } from '../ui.js';

const SETTING_KEYS = [
  { key: 'RATE_USD', label: 'Taux USD -> HTG' },
  { key: 'RATE_EUR', label: 'Taux EUR -> HTG' },
  { key: 'DONATION_MIN', label: 'Don minimum (HTG)' },
  { key: 'MONCASH_NUMBER', label: 'Numero MonCash' },
  { key: 'BANK_ACCOUNT', label: 'Compte bancaire (virement)' }
];

const DONATION_COLUMNS = [
  { field: 'created_at', label: 'Date', csv: (r) => r.created_at },
  { field: 'donor_name', label: 'Donateur' },
  { field: 'donor_email', label: 'Email' },
  { field: 'amount', label: 'Montant' },
  { field: 'currency', label: 'Devise' },
  { field: 'frequency', label: 'Frequence' },
  { field: 'provider', label: 'Moyen' },
  { field: 'status', label: 'Statut' }
];

let root;
let donations = [];

async function load() {
  if (!root) return;
  const host = root.querySelector('[data-donations]');
  host.innerHTML = spinner();

  try {
    const settings = await api('/settings');
    const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
    SETTING_KEYS.forEach(({ key }) => {
      const input = root.querySelector(`#set-${key}`);
      if (input) input.value = map[key] ?? '';
    });
  } catch (err) {
    toast(err.message, 'error');
  }

  if (!can('treasurer')) {
    host.innerHTML = emptyState('Acces reserve au tresorier et au proprietaire.', 'ph-lock');
    return;
  }

  try {
    const data = await api('/donations');
    donations = data.donations || [];
    renderStats(data.stats || {});
    renderDonations(host);
    await loadReport(root.querySelector('#report-year').value);
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'ph-warning');
  }
}

function renderStats(stats) {
  const host = root.querySelector('[data-don-stats]');
  const cards = [
    { label: 'Total collecte (HTG)', value: fmtMoney(stats.total_htg || stats.total || 0, 'HTG') },
    { label: 'Dons payes', value: stats.paid_count ?? stats.count ?? 0 },
    { label: 'Dons en attente', value: stats.pending_count ?? 0 },
    { label: 'Dons mensuels actifs', value: stats.monthly_count ?? 0 }
  ];
  host.innerHTML = cards
    .map((c) => `<div class="stat-card"><div class="stat-label">${esc(c.label)}</div><div class="stat-value">${esc(c.value)}</div></div>`)
    .join('');
}

function renderDonations(host) {
  if (!donations.length) return (host.innerHTML = emptyState('Aucun don enregistre.', 'ph-hand-coins'));
  const rows = donations
    .map((d) => `<tr data-id="${esc(d.id)}">
      <td>${fmtDate(d.created_at)}</td>
      <td><strong>${esc(d.donor_name || 'Anonyme')}</strong><br><small>${esc(d.donor_email || '')}</small></td>
      <td>${fmtMoney(d.amount, d.currency)}</td>
      <td>${esc(d.frequency === 'monthly' ? 'Mensuel' : 'Ponctuel')}</td>
      <td>${esc(d.provider || '-')}</td>
      <td>${statusBadge(d.status, 'pending')}</td>
      <td class="row-actions">
        <button class="icon-btn" data-receipt title="Voir le recu"><i class="ph ph-receipt"></i></button>
        <button class="icon-btn" data-send title="Envoyer le recu par email"><i class="ph ph-paper-plane-tilt"></i></button>
        <button class="icon-btn" data-status title="Changer le statut"><i class="ph ph-arrows-clockwise"></i></button>
      </td>
    </tr>`)
    .join('');

  host.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Date</th><th>Donateur</th><th>Montant</th><th>Type</th><th>Moyen</th><th>Statut</th><th class="col-actions">Actions</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

async function loadReport(year) {
  const host = root.querySelector('[data-report]');
  host.innerHTML = spinner();
  try {
    const report = await api(`/donations/report?year=${year}`);
    const max = Math.max(...report.months.map((m) => m.total_htg), 1);
    const names = ['Jan', 'Fev', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aout', 'Sep', 'Oct', 'Nov', 'Dec'];
    host.innerHTML = `
      <div class="report-bars">
        ${report.months.map((m, i) => `
          <div class="report-bar" title="${esc(fmtMoney(m.total_htg, 'HTG'))} — ${m.paid_count} don(s)">
            <div class="bar" style="height:${Math.round((m.total_htg / max) * 100)}%"></div>
            <span>${names[i]}</span>
          </div>`).join('')}
      </div>
      <p class="view-desc">Total ${report.year} : <strong>${esc(fmtMoney(report.total_htg, 'HTG'))}</strong> sur ${report.total_paid} don(s) payes.</p>`;
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'ph-warning');
  }
}

function openStatusModal(id) {
  const body = el(`<div class="form-grid">
    <div class="field"><label>Nouveau statut</label>
      <select id="ds-status">
        <option value="paid">Paye (recu confirme)</option>
        <option value="pending">En attente</option>
        <option value="failed">Echoue</option>
        <option value="refunded">Rembourse</option>
      </select></div>
    <div class="field field-wide"><label>Note de reconciliation</label>
      <input type="text" id="ds-note" placeholder="ex: virement recu le 12/03, ref. 4471" /></div>
  </div>`);

  openModal({
    title: 'Reconciliation du don',
    width: '520px',
    body,
    actions: [
      { label: 'Annuler', className: 'btn-ghost', onClick: ({ close }) => close() },
      {
        label: 'Appliquer',
        onClick: async ({ close }) => {
          try {
            await api(`/donations/${id}/status`, {
              method: 'PUT',
              body: { status: body.querySelector('#ds-status').value, note: body.querySelector('#ds-note').value.trim() }
            });
            toast('Statut mis a jour.', 'success');
            close();
            await load();
          } catch (err) {
            toast(err.message, 'error');
          }
        }
      }
    ]
  });
}

function render(container) {
  const canWrite = can('treasurer');
  root = el(`
    <section class="view" data-view="finances">
      <header class="view-head">
        <div>
          <h2><i class="ph ph-currency-circle-dollar"></i> Finances</h2>
          <p class="view-desc">Taux de change, moyens de paiement et suivi des dons.</p>
        </div>
        <div class="view-actions">
          <button class="btn-ghost" data-export><i class="ph ph-download-simple"></i> CSV</button>
        </div>
      </header>

      <div class="card-grid" data-don-stats></div>

      <div class="panel">
        <h3>Parametres financiers</h3>
        <div class="form-grid">
          ${SETTING_KEYS.map((s) => `
            <div class="field">
              <label for="set-${s.key}">${esc(s.label)}</label>
              <input type="text" id="set-${s.key}" ${canWrite ? '' : 'disabled'} />
            </div>`).join('')}
        </div>
        ${canWrite ? '<button class="btn-primary" data-save-settings>Enregistrer les parametres</button>' : ''}
      </div>

      <h3 class="section-title">Rapport annuel des dons</h3>
      <div class="report-head">
        <label for="report-year">Annee</label>
        <input type="number" id="report-year" value="${new Date().getFullYear()}" step="1" />
      </div>
      <div data-report></div>

      <h3 class="section-title">Historique des dons</h3>
      <div data-donations></div>
    </section>`);

  container.appendChild(root);

  const yearInput = root.querySelector('#report-year');
  yearInput.addEventListener('change', () => loadReport(yearInput.value));

  root.addEventListener('click', async (e) => {
    const tr = e.target.closest('tr[data-id]');
    if (!tr) return;
    const id = tr.dataset.id;

    if (e.target.closest('[data-receipt]')) {
      // Le recu est protege par le jeton : on le recupere puis on l'ouvre en local.
      try {
        const res = await api(`/donations/${id}/receipt`, { raw: true });
        const url = URL.createObjectURL(new Blob([await res.text()], { type: 'text/html' }));
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      } catch (err) {
        toast(err.message, 'error');
      }
      return;
    }
    if (e.target.closest('[data-status]')) return openStatusModal(id);
    if (e.target.closest('[data-send]')) {
      try {
        await api(`/donations/${id}/receipt/send`, { method: 'POST' });
        toast('Recu envoye au donateur.', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  });

  const saveBtn = root.querySelector('[data-save-settings]');
  if (saveBtn) {
    saveBtn.onclick = async () => {
      const settings = SETTING_KEYS.map(({ key }) => ({ key, value: root.querySelector(`#set-${key}`).value.trim() }));
      try {
        await api('/settings', { method: 'POST', body: { settings } });
        toast('Parametres enregistres.', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  }

  root.querySelector('[data-export]').onclick = () => downloadCsv('dons.csv', donations, DONATION_COLUMNS);
  return root;
}

export default { id: 'finances', label: 'Finances', icon: 'ph-currency-circle-dollar', render, load, reload: load };
