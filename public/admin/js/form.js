// Constructeur de formulaire pilote par descripteurs de champs.
// Types: text, textarea, number, select, checkbox, date, image, images, i18n, i18n-area.

import { el, esc } from './ui.js';
import { toDataUrl } from './api.js';

const LANGS = [
  { code: 'fr', label: 'Francais' },
  { code: 'en', label: 'Anglais' },
  { code: 'ht', label: 'Creole' }
];

function inputId(name) {
  return 'f-' + String(name).replace(/[^a-z0-9]/gi, '-');
}

function renderField(field, value) {
  const id = inputId(field.name || (field.keys && field.keys.fr));
  const req = field.required ? '<span class="req">*</span>' : '';
  const help = field.help ? `<small class="field-help">${esc(field.help)}</small>` : '';
  const label = `<label for="${id}">${esc(field.label)} ${req}</label>`;

  switch (field.type) {
    case 'textarea':
      return `<div class="field ${field.wide ? 'field-wide' : ''}">${label}
        <textarea id="${id}" rows="${field.rows || 4}" placeholder="${esc(field.placeholder || '')}">${esc(value ?? '')}</textarea>${help}</div>`;

    case 'select': {
      const opts = (field.options || [])
        .map((o) => {
          const val = typeof o === 'string' ? o : o.value;
          const lbl = typeof o === 'string' ? o : o.label;
          return `<option value="${esc(val)}" ${String(value) === String(val) ? 'selected' : ''}>${esc(lbl)}</option>`;
        })
        .join('');
      return `<div class="field">${label}<select id="${id}">${opts}</select>${help}</div>`;
    }

    case 'checkbox':
      return `<div class="field field-check">
        <label><input type="checkbox" id="${id}" ${value ? 'checked' : ''} /> ${esc(field.label)}</label>${help}</div>`;

    case 'image':
      return `<div class="field">${label}
        <input type="file" id="${id}" accept="image/*" />
        ${value ? `<div class="field-preview"><img src="${esc(value)}" alt="" /></div>` : ''}${help}</div>`;

    case 'file':
      return `<div class="field">${label}
        <input type="file" id="${id}" accept="${esc(field.accept || '.pdf,application/pdf')}" />
        ${value ? `<a class="field-help" href="${esc(value)}" target="_blank" rel="noopener">Fichier actuel</a>` : ''}${help}</div>`;

    case 'images':
      return `<div class="field field-wide">${label}
        <input type="file" id="${id}" accept="image/*" multiple />${help}</div>`;

    case 'i18n':
    case 'i18n-area': {
      const area = field.type === 'i18n-area';
      const cells = LANGS.map((lang) => {
        const key = field.keys[lang.code];
        const v = value && typeof value === 'object' ? value[lang.code] : '';
        const fid = inputId(key);
        const head = `<label for="${fid}">${esc(field.label)} (${lang.label})</label>`;
        const control = area
          ? `<textarea id="${fid}" rows="${field.rows || 4}">${esc(v ?? '')}</textarea>`
          : `<input type="text" id="${fid}" value="${esc(v ?? '')}" />`;
        return `<div class="field">${head}${control}</div>`;
      }).join('');
      return `<div class="field-group field-wide"><div class="lang-grid">${cells}</div>${help}</div>`;
    }

    case 'datalist': {
      const listId = id + '-list';
      const opts = (field.options || []).map((o) => `<option value="${esc(o)}"></option>`).join('');
      return `<div class="field ${field.wide ? 'field-wide' : ''}">${label}
        <input type="text" id="${id}" list="${listId}" value="${esc(value ?? '')}" placeholder="${esc(field.placeholder || '')}" autocomplete="off" />
        <datalist id="${listId}">${opts}</datalist>${help}</div>`;
    }

    case 'number':
      return `<div class="field">${label}
        <input type="number" id="${id}" step="${field.step || 'any'}" value="${esc(value ?? '')}" placeholder="${esc(field.placeholder || '')}" />${help}</div>`;

    case 'password':
      return `<div class="field">${label}
        <input type="password" id="${id}" placeholder="${esc(field.placeholder || '')}" autocomplete="new-password" />${help}</div>`;

    case 'date':
      return `<div class="field">${label}<input type="date" id="${id}" value="${esc((value || '').toString().slice(0, 10))}" />${help}</div>`;

    default:
      return `<div class="field ${field.wide ? 'field-wide' : ''}">${label}
        <input type="text" id="${id}" value="${esc(value ?? '')}" placeholder="${esc(field.placeholder || '')}" />${help}</div>`;
  }
}

/**
 * Construit un formulaire et retourne { node, read(), validate() }.
 * `record` pre-remplit les champs (mode edition).
 */
export function buildForm(fields, record = {}) {
  const node = el('<div class="form-grid"></div>');
  node.innerHTML = fields
    .map((field) => {
      if (field.type === 'i18n' || field.type === 'i18n-area') {
        const value = {};
        LANGS.forEach((l) => { value[l.code] = record[field.keys[l.code]]; });
        return renderField(field, value);
      }
      return renderField(field, record[field.name]);
    })
    .join('');

  function get(name) {
    return node.querySelector('#' + inputId(name));
  }

  async function read() {
    const out = {};
    for (const field of fields) {
      if (field.type === 'i18n' || field.type === 'i18n-area') {
        for (const lang of LANGS) {
          const key = field.keys[lang.code];
          out[key] = get(key).value.trim();
        }
        continue;
      }
      const input = get(field.name);
      if (!input) continue;

      if (field.type === 'checkbox') out[field.name] = input.checked;
      else if (field.type === 'number') out[field.name] = input.value === '' ? null : Number(input.value);
      else if (field.type === 'image' || field.type === 'file') {
        const file = input.files[0];
        if (file) out[field.name] = await toDataUrl(file);
        else if (record[field.name]) out[field.name] = record[field.name];
      } else if (field.type === 'images') {
        const files = Array.from(input.files || []);
        if (files.length) out[field.name] = await Promise.all(files.map(toDataUrl));
      } else {
        out[field.name] = input.value.trim();
      }
    }
    return out;
  }

  function validate(values) {
    const errors = [];
    fields.forEach((field) => {
      if (!field.required) return;
      if (field.type === 'i18n' || field.type === 'i18n-area') {
        if (!values[field.keys.fr]) errors.push(`${field.label} (Francais) est obligatoire.`);
        return;
      }
      const v = values[field.name];
      if (v === '' || v === null || v === undefined) errors.push(`${field.label} est obligatoire.`);
      if (field.minLength && String(v || '').length < field.minLength) {
        errors.push(`${field.label} : ${field.minLength} caracteres minimum.`);
      }
    });
    return errors;
  }

  return { node, read, validate, get };
}
