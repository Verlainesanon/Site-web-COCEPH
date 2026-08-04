// Primitives d'interface partagees par toutes les vues.

import { icon } from './icons.js';

export function el(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}

export function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fmtDate(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString('fr-FR');
}

export function fmtMoney(amount, currency = 'HTG') {
  const n = Number(amount || 0);
  return `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

export function truncate(text, len = 60) {
  const s = String(text || '');
  return s.length > len ? s.slice(0, len) + '...' : s;
}

const STATUS_LABELS = {
  published: { label: 'Publie', tone: 'ok' },
  draft: { label: 'Brouillon', tone: 'warn' },
  scheduled: { label: 'Planifie', tone: 'info' },
  archived: { label: 'Archive', tone: 'muted' },
  active: { label: 'En cours', tone: 'ok' },
  completed: { label: 'Termine', tone: 'info' },
  paid: { label: 'Paye', tone: 'ok' },
  pending: { label: 'En attente', tone: 'warn' },
  failed: { label: 'Echoue', tone: 'danger' },
  refunded: { label: 'Rembourse', tone: 'muted' }
};

export function statusBadge(status, fallback = 'published') {
  const key = status || fallback;
  const meta = STATUS_LABELS[key] || { label: key, tone: 'muted' };
  return `<span class="badge badge-${meta.tone}">${esc(meta.label)}</span>`;
}

let toastHost;
export function toast(message, type = 'info') {
  if (!toastHost) {
    toastHost = el('<div class="toast-host"></div>');
    document.body.appendChild(toastHost);
  }
  const node = el(`<div class="toast toast-${type}">${esc(message)}</div>`);
  toastHost.appendChild(node);
  setTimeout(() => node.classList.add('out'), 3200);
  setTimeout(() => node.remove(), 3600);
}

export function confirmAction(message) {
  return new Promise((resolve) => {
    const overlay = el(`
      <div class="modal-overlay">
        <div class="modal modal-sm">
          <h3>Confirmation</h3>
          <p class="modal-body">${esc(message)}</p>
          <div class="modal-actions">
            <button class="btn-ghost" data-act="no">Annuler</button>
            <button class="btn-danger" data-act="yes">Confirmer</button>
          </div>
        </div>
      </div>`);
    overlay.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (!act && e.target !== overlay) return;
      overlay.remove();
      resolve(act ? act.dataset.act === 'yes' : false);
    });
    document.body.appendChild(overlay);
  });
}

export function openModal({ title, body, actions = [], width = '640px' }) {
  const overlay = el(`
    <div class="modal-overlay">
      <div class="modal" style="max-width:${width}">
        <div class="modal-head">
          <h3>${esc(title)}</h3>
          <button class="modal-close" aria-label="Fermer">&times;</button>
        </div>
        <div class="modal-body"></div>
        <div class="modal-actions"></div>
      </div>
    </div>`);

  const bodyHost = overlay.querySelector('.modal-body');
  if (typeof body === 'string') bodyHost.innerHTML = body;
  else if (body) bodyHost.appendChild(body);

  const actionHost = overlay.querySelector('.modal-actions');
  const close = () => overlay.remove();

  actions.forEach((action) => {
    const btn = el(`<button class="${action.className || 'btn-primary'}">${esc(action.label)}</button>`);
    btn.onclick = () => action.onClick({ close });
    actionHost.appendChild(btn);
  });

  overlay.querySelector('.modal-close').onclick = close;
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.body.appendChild(overlay);
  return { overlay, close, body: bodyHost };
}

export function emptyState(message, nomIcone = 'tray') {
  return `<div class="empty-state">${icon(nomIcone)}<p>${esc(message)}</p></div>`;
}

export function spinner() {
  return '<div class="loading"><span class="spinner"></span> Chargement...</div>';
}

// Export CSV cote client (les listes admin sont deja en memoire).
export function downloadCsv(filename, rows, columns) {
  const header = columns.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(',');
  const lines = rows.map((row) => columns
    .map((c) => {
      const raw = typeof c.csv === 'function' ? c.csv(row) : row[c.field];
      return `"${String(raw ?? '').replace(/"/g, '""')}"`;
    })
    .join(','));
  const blob = new Blob(['﻿' + [header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
