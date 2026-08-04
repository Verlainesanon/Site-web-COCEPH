import { api, can, session } from '../api.js';
import { el, esc, fmtDate, toast, spinner, emptyState, confirmAction, openModal } from '../ui.js';

const ROLES = [
  { value: 'viewer', label: 'Lecture seule' },
  { value: 'treasurer', label: 'Tresorier (finances)' },
  { value: 'editor', label: 'Editeur (contenus)' },
  { value: 'owner', label: 'Proprietaire (tout)' }
];

let root;

async function load() {
  if (!root) return;
  const host = root.querySelector('[data-users]');
  if (!can('owner')) {
    host.innerHTML = emptyState('Seul un proprietaire peut gerer les comptes administrateurs.', 'ph-lock');
    return;
  }
  host.innerHTML = spinner();
  try {
    const users = await api('/users');
    host.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Utilisateur</th><th>Role</th><th>2FA</th><th>Derniere connexion</th><th class="col-actions">Actions</th></tr></thead>
          <tbody>${users.map(rowHtml).join('')}</tbody>
        </table>
      </div>`;
  } catch (err) {
    host.innerHTML = emptyState(err.message, 'ph-warning');
  }
}

function rowHtml(u) {
  const role = ROLES.find((r) => r.value === u.role);
  return `<tr data-id="${esc(u.id)}">
    <td><strong>${esc(u.username)}</strong></td>
    <td><span class="badge">${esc(role ? role.label : u.role)}</span></td>
    <td>${u.mfa_enabled ? '<span class="badge badge-ok">Active</span>' : '<span class="badge badge-warn">Inactive</span>'}</td>
    <td>${fmtDate(u.last_login_at)}</td>
    <td class="row-actions">
      <button class="icon-btn" data-role title="Changer le role"><i class="ph ph-user-gear"></i></button>
      <button class="icon-btn danger" data-del title="Supprimer"><i class="ph ph-trash"></i></button>
    </td>
  </tr>`;
}

function openUserForm() {
  const body = el(`<div class="form-grid">
    <div class="field"><label>Nom d'utilisateur</label><input type="text" id="nu-name" /></div>
    <div class="field"><label>Role</label><select id="nu-role">${ROLES.map((r) => `<option value="${r.value}">${r.label}</option>`).join('')}</select></div>
    <div class="field field-wide"><label>Mot de passe (12 caracteres minimum)</label><input type="password" id="nu-pass" autocomplete="new-password" /></div>
  </div>`);

  openModal({
    title: 'Nouvel administrateur',
    body,
    actions: [
      { label: 'Annuler', className: 'btn-ghost', onClick: ({ close }) => close() },
      {
        label: 'Creer',
        onClick: async ({ close }) => {
          const username = body.querySelector('#nu-name').value.trim();
          const password = body.querySelector('#nu-pass').value;
          const role = body.querySelector('#nu-role').value;
          if (!username || password.length < 12) return toast('Nom requis et mot de passe de 12 caracteres minimum.', 'error');
          try {
            await api('/users', { method: 'POST', body: { username, password, role } });
            toast('Administrateur cree.', 'success');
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

function openRoleForm(id) {
  const body = el(`<div class="form-grid">
    <div class="field field-wide"><label>Nouveau role</label>
      <select id="ur-role">${ROLES.map((r) => `<option value="${r.value}">${r.label}</option>`).join('')}</select></div>
  </div>`);
  openModal({
    title: 'Changer le role',
    width: '440px',
    body,
    actions: [
      { label: 'Annuler', className: 'btn-ghost', onClick: ({ close }) => close() },
      {
        label: 'Appliquer',
        onClick: async ({ close }) => {
          try {
            await api(`/users/${id}/role`, { method: 'PUT', body: { role: body.querySelector('#ur-role').value } });
            toast('Role mis a jour.', 'success');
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

async function startMfaEnrollment() {
  try {
    const data = await api('/users/mfa/setup', { method: 'POST' });
    const body = el(`<div>
      <p>Scannez ce code avec Google Authenticator, Authy ou 1Password, puis saisissez le code a 6 chiffres.</p>
      <div class="mfa-qr"><img src="${esc(data.qr)}" alt="QR code 2FA" /></div>
      <p class="mfa-secret">Cle manuelle : <code>${esc(data.secret)}</code></p>
      <div class="field"><label>Code a 6 chiffres</label><input type="text" id="mfa-code" inputmode="numeric" maxlength="6" /></div>
    </div>`);

    openModal({
      title: 'Activer la double authentification',
      width: '480px',
      body,
      actions: [
        { label: 'Annuler', className: 'btn-ghost', onClick: ({ close }) => close() },
        {
          label: 'Activer',
          onClick: async ({ close }) => {
            try {
              const res = await api('/users/mfa/enable', { method: 'POST', body: { otp: body.querySelector('#mfa-code').value.trim() } });
              close();
              openModal({
                title: 'Codes de secours',
                width: '480px',
                body: `<p>Conservez ces codes en lieu sur. Chacun ne fonctionne qu'une fois.</p>
                       <ul class="backup-codes">${(res.backupCodes || []).map((c) => `<li><code>${esc(c)}</code></li>`).join('')}</ul>`,
                actions: [{ label: 'J\'ai note ces codes', onClick: ({ close: c2 }) => { c2(); load(); } }]
              });
            } catch (err) {
              toast(err.message, 'error');
            }
          }
        }
      ]
    });
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function disableMfa() {
  const ok = await confirmAction('Desactiver la double authentification sur votre compte ?');
  if (!ok) return;
  try {
    await api('/users/mfa/disable', { method: 'POST' });
    toast('2FA desactivee.', 'success');
    await load();
  } catch (err) {
    toast(err.message, 'error');
  }
}

function render(container) {
  root = el(`
    <section class="view" data-view="security">
      <header class="view-head">
        <div>
          <h2><i class="ph ph-shield-check"></i> Securite</h2>
          <p class="view-desc">Comptes administrateurs, mot de passe et double authentification.</p>
        </div>
        <div class="view-actions">
          ${can('owner') ? '<button class="btn-primary" data-add-user><i class="ph ph-user-plus"></i> Nouvel admin</button>' : ''}
        </div>
      </header>

      <div class="panel">
        <h3>Mon compte — @${esc(session.username || '')}</h3>
        <div class="form-grid">
          <div class="field"><label>Mot de passe actuel</label><input type="password" id="pwd-old" autocomplete="current-password" /></div>
          <div class="field"><label>Nouveau mot de passe (12 min.)</label><input type="password" id="pwd-new" autocomplete="new-password" /></div>
        </div>
        <div class="btn-row">
          <button class="btn-primary" data-change-pwd>Mettre a jour le mot de passe</button>
          <button class="btn-ghost" data-mfa-on><i class="ph ph-qr-code"></i> Activer la 2FA</button>
          <button class="btn-ghost" data-mfa-off>Desactiver la 2FA</button>
          <button class="btn-ghost" data-revoke>Deconnecter toutes mes sessions</button>
        </div>
      </div>

      <h3 class="section-title">Administrateurs</h3>
      <div data-users></div>
    </section>`);

  container.appendChild(root);

  const addBtn = root.querySelector('[data-add-user]');
  if (addBtn) addBtn.onclick = openUserForm;
  root.querySelector('[data-mfa-on]').onclick = startMfaEnrollment;
  root.querySelector('[data-mfa-off]').onclick = disableMfa;

  root.querySelector('[data-revoke]').onclick = async () => {
    const ok = await confirmAction('Toutes vos sessions actives seront fermees, y compris celle-ci.');
    if (!ok) return;
    try {
      await api('/users/sessions/revoke', { method: 'POST' });
      toast('Sessions revoquees.', 'success');
      setTimeout(() => location.reload(), 800);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  root.querySelector('[data-change-pwd]').onclick = async () => {
    const oldPassword = root.querySelector('#pwd-old').value;
    const newPassword = root.querySelector('#pwd-new').value;
    if (newPassword.length < 12) return toast('Le nouveau mot de passe doit faire 12 caracteres minimum.', 'error');
    try {
      await api('/users/password', { method: 'PUT', body: { oldPassword, newPassword } });
      toast('Mot de passe mis a jour.', 'success');
      root.querySelector('#pwd-old').value = '';
      root.querySelector('#pwd-new').value = '';
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  root.addEventListener('click', async (e) => {
    const tr = e.target.closest('tr[data-id]');
    if (!tr) return;
    const id = tr.dataset.id;
    if (e.target.closest('[data-role]')) return openRoleForm(id);
    if (e.target.closest('[data-del]')) {
      const ok = await confirmAction('Supprimer ce compte administrateur ?');
      if (!ok) return;
      try {
        await api(`/users/${id}`, { method: 'DELETE' });
        toast('Compte supprime.', 'success');
        await load();
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  });

  return root;
}

export default { id: 'security', label: 'Securite', icon: 'ph-shield-check', render, load, reload: load };
