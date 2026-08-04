// Icones locales : un sprite SVG injecte une fois, des references ensuite.
// Aucune requete reseau, aucune police d'icones.

export const NOMS_ICONES = [
  'squares-four', 'text-aa', 'newspaper', 'folders', 'envelope-simple',
  'currency-circle-dollar', 'shield-check', 'users-three', 'handshake',
  'quotes', 'file-text', 'hand-heart', 'paper-plane-tilt', 'images',
  'chart-line-up', 'clock-counter-clockwise', 'plus', 'pencil-simple',
  'trash', 'eye', 'download-simple', 'upload-simple', 'link',
  'arrow-square-out', 'arrows-clockwise', 'caret-up', 'caret-down',
  'user-plus', 'user-gear', 'warning', 'tray', 'lock', 'hand-coins',
  'hourglass', 'bell', 'qr-code', 'receipt', 'envelope-open', 'file',
  'table', 'hexagon', 'sun', 'moon', 'sidebar'
];

export function icon(nom, { classe = '', titre = '' } = {}) {
  const etiquette = titre
    ? `role="img" aria-label="${titre.replace(/"/g, '&quot;')}"`
    : 'aria-hidden="true"';
  return `<svg class="icone ${classe}" ${etiquette}><use href="#i-${nom}"/></svg>`;
}
