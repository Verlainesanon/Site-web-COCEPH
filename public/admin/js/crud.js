// Fabrique de vue CRUD : liste + recherche + tri + pagination + export CSV + formulaire.
// Une entite = un descripteur, pas 300 lignes de DOM copie-colle.

import { api, can } from './api.js';
import { buildForm } from './form.js';
import { el, esc, toast, confirmAction, openModal, emptyState, etatVide, squelette, etatErreur, messageReseau, downloadCsv, rail } from './ui.js';
import { icon as renderIcon } from './icons.js';

const PAGE_SIZE = 15;

/**
 * @param {object} config
 *  id, label, icon           identite de la vue
 *  endpoint                  ex: '/news' (les appels seront /news, /news/:id)
 *  idField                   cle primaire (defaut 'id')
 *  writeRole                 role minimal pour creer/modifier/supprimer (defaut 'editor')
 *  columns[]                 { field, label, render?, sortable?, csv? }
 *  fields[]                  descripteurs de formulaire (voir form.js)
 *  searchFields[]            champs consideres par la recherche plein texte
 *  transformList(data)       extrait le tableau de la reponse API
 *  beforeSave(values, mode)  derniere retouche avant POST/PUT
 *  rowActions[]              actions supplementaires { label, icon, className, onClick(row, ctx) }
 *  emptyMessage              texte quand la liste est vide
 */
export function createCrudView(config) {
  const {
    id,
    label,
    icon = 'table',
    endpoint,
    idField = 'id',
    writeRole = 'editor',
    columns,
    fields = [],
    searchFields = [],
    transformList = (data) => (Array.isArray(data) ? data : data.items || []),
    beforeSave = (v) => v,
    rowActions = [],
    emptyMessage = 'Aucun element pour le moment.',
    readOnly = false,
    description = ''
  } = config;

  let rows = [];
  let root;
  const state = { search: '', sort: null, dir: 'asc', page: 1 };

  const canWrite = () => !readOnly && can(writeRole);

  function filtered() {
    let out = rows;
    const q = state.search.trim().toLowerCase();
    if (q && searchFields.length) {
      out = out.filter((row) => searchFields.some((f) => String(row[f] ?? '').toLowerCase().includes(q)));
    }
    if (state.sort) {
      const col = columns.find((c) => c.field === state.sort);
      out = [...out].sort((a, b) => {
        const va = col && col.sortValue ? col.sortValue(a) : a[state.sort];
        const vb = col && col.sortValue ? col.sortValue(b) : b[state.sort];
        if (va === vb) return 0;
        const cmp = (va ?? '') > (vb ?? '') ? 1 : -1;
        return state.dir === 'asc' ? cmp : -cmp;
      });
    }
    return out;
  }

  function renderTable() {
    const data = filtered();
    const pages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
    state.page = Math.min(state.page, pages);
    const slice = data.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
    const host = root.querySelector('[data-table-host]');

    if (!data.length) {
      const peutAjouter = canWrite() && !state.search;
      host.innerHTML = peutAjouter
        ? etatVide(emptyMessage, 'Ajouter', () => openForm(null))
        : emptyState(state.search ? 'Aucun resultat pour cette recherche.' : emptyMessage, icon);
      return;
    }

    const head = columns
      .map((c) => {
        const active = state.sort === c.field ? ` ${renderIcon('caret-' + (state.dir === 'asc' ? 'up' : 'down'))}` : '';
        return c.sortable === false
          ? `<th>${esc(c.label)}</th>`
          : `<th class="sortable" data-sort="${esc(c.field)}">${esc(c.label)}${active}</th>`;
      })
      .join('');

    const body = slice
      .map((row) => {
        const cells = columns
          .map((c) => `<td>${c.render ? c.render(row) : esc(row[c.field])}</td>`)
          .join('');
        const extra = rowActions
          .map((a, i) => `<button class="icon-btn ${a.className || ''}" data-extra="${i}" title="${esc(a.label)}">${renderIcon(a.icon)}</button>`)
          .join('');
        const write = canWrite()
          ? `<button class="icon-btn" data-edit title="Modifier">${renderIcon('pencil-simple')}</button>
             <button class="icon-btn danger" data-del title="Supprimer">${renderIcon('trash')}</button>`
          : '';
        return `<tr data-id="${esc(row[idField])}"><td class="col-rail">${rail(row)}</td>${cells}<td class="row-actions">${extra}${write}</td></tr>`;
      })
      .join('');

    host.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th class="col-rail"><span class="sr-only">Etat</span></th>${head}<th class="col-actions">Actions</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
      <div class="pager">
        <span>${data.length} element(s)</span>
        <div>
          <button class="btn-ghost" data-page="prev" ${state.page === 1 ? 'disabled' : ''}>Precedent</button>
          <span class="pager-info">Page ${state.page} / ${pages}</span>
          <button class="btn-ghost" data-page="next" ${state.page === pages ? 'disabled' : ''}>Suivant</button>
        </div>
      </div>`;
  }

  function findRow(rawId) {
    return rows.find((r) => String(r[idField]) === String(rawId));
  }

  function openForm(record) {
    const mode = record ? 'edit' : 'create';
    const form = buildForm(fields, record || {});
    const enveloppe = el(`<div class="forme-avec-rail">${record ? rail(record) : ''}<div class="forme-corps"></div></div>`);
    enveloppe.querySelector('.forme-corps').appendChild(form.node);
    const modal = openModal({
      title: `${mode === 'edit' ? 'Modifier' : 'Ajouter'} — ${label}`,
      body: enveloppe,
      width: '860px',
      actions: [
        { label: 'Annuler', className: 'btn-ghost', onClick: ({ close }) => close() },
        {
          label: 'Enregistrer',
          onClick: async ({ close }) => {
            const values = await form.read();
            const errors = form.validate(values);
            if (errors.length) return toast(errors[0], 'error');
            try {
              const payload = beforeSave(values, mode, record);
              if (mode === 'edit' && config.upsert) await api(endpoint, { method: 'POST', body: payload });
              else if (mode === 'edit') await api(`${endpoint}/${record[idField]}`, { method: 'PUT', body: payload });
              else await api(endpoint, { method: 'POST', body: payload });
              toast(mode === 'edit' ? 'Modifications enregistrees.' : 'Element cree.', 'success');
              close();
              await load();
            } catch (err) {
              toast(err.message, 'error');
            }
          }
        }
      ]
    });
    return modal;
  }

  async function remove(row) {
    const ok = await confirmAction(`Supprimer definitivement cet element ? Cette action est irreversible.`);
    if (!ok) return;
    try {
      await api(`${endpoint}/${row[idField]}`, { method: 'DELETE' });
      toast('Element supprime.', 'success');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function load() {
    if (!root) return;
    root.querySelector('[data-table-host]').innerHTML = squelette({ lignes: 8, colonnes: columns.length + 1 });
    try {
      rows = transformList(await api(endpoint));
    } catch (err) {
      root.querySelector('[data-table-host]').innerHTML = etatErreur(messageReseau(err), true);
      const btn = root.querySelector('[data-reessayer]');
      if (btn) btn.onclick = load;
      return;
    }
    renderTable();
  }

  function render(container) {
    root = el(`
      <section class="view" data-view="${esc(id)}">
        <header class="view-head">
          <div>
            <h2>${renderIcon(icon)} ${esc(label)}</h2>
            ${description ? `<p class="view-desc">${esc(description)}</p>` : ''}
          </div>
          <div class="view-actions">
            ${searchFields.length ? '<input type="search" class="search-input" placeholder="Rechercher..." data-search />' : ''}
            <button class="btn-ghost" data-export title="Exporter en CSV">${renderIcon('download-simple')} CSV</button>
            ${canWrite() ? `<button class="btn-primary" data-add>${renderIcon('plus')} Ajouter</button>` : ''}
          </div>
        </header>
        <div data-table-host></div>
      </section>`);

    container.appendChild(root);

    const search = root.querySelector('[data-search]');
    if (search) {
      let timer;
      search.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => { state.search = search.value; state.page = 1; renderTable(); }, 180);
      });
    }

    root.querySelector('[data-export]').onclick = () => downloadCsv(`${id}.csv`, filtered(), columns);
    const addBtn = root.querySelector('[data-add]');
    if (addBtn) addBtn.onclick = () => openForm(null);

    root.addEventListener('click', (e) => {
      const th = e.target.closest('th.sortable');
      if (th) {
        const field = th.dataset.sort;
        state.dir = state.sort === field && state.dir === 'asc' ? 'desc' : 'asc';
        state.sort = field;
        return renderTable();
      }

      const pager = e.target.closest('[data-page]');
      if (pager) {
        state.page += pager.dataset.page === 'next' ? 1 : -1;
        return renderTable();
      }

      const tr = e.target.closest('tr[data-id]');
      if (!tr) return;
      const row = findRow(tr.dataset.id);
      if (!row) return;

      if (e.target.closest('[data-edit]')) return openForm(row);
      if (e.target.closest('[data-del]')) return remove(row);
      const extra = e.target.closest('[data-extra]');
      if (extra) return rowActions[Number(extra.dataset.extra)].onClick(row, { reload: load, openForm });
    });

    return root;
  }

  return { id, label, icon, render, load, reload: load, get rows() { return rows; } };
}
