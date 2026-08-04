// ============================================================
// collections.js — Sections pilotees par l'administration
// Equipe, partenaires, temoignages, rapports, chiffres d'impact.
//
// Regle de conduite : aucune donnee inventee. Si l'administration n'a rien
// publie, la section disparait au lieu d'afficher un contenu de remplissage.
// ============================================================

(function () {
  const lang = () => (window.getCurrentLang ? window.getCurrentLang() : 'fr');

  function pick(row, base) {
    const code = lang();
    const suffix = code === 'fr' ? '_fr' : `_${code}`;
    return row[base + suffix] || row[base + '_fr'] || row[base] || '';
  }

  function esc(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function initials(name) {
    return String(name || '')
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || '')
      .join('')
      .toUpperCase();
  }

  async function fetchCollection(path) {
    try {
      const data = await window.apiGet(path);
      return Array.isArray(data) ? data : [];
    } catch (err) {
      console.warn(`Collection ${path} indisponible :`, err.message);
      return [];
    }
  }

  // Une section reste masquee tant qu'elle n'a pas de contenu reel.
  function reveal(section, html) {
    const host = section.querySelector('[data-collection-body]');
    host.innerHTML = html;
    section.hidden = false;
    section.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('revealed'));
  }

  const RENDERERS = {
    team: (rows) => `<div class="grid-4 team-grid">${rows
      .map((m, index) => `
        <article class="team-card card" data-reveal data-reveal-delay="${(index % 4) + 1}">
          <div class="team-photo"${m.photo_url ? ` style="background-image:url('${esc(m.photo_url)}');background-size:cover;background-position:center"` : ''}>
            ${m.photo_url ? '' : `<span>${esc(initials(m.name))}</span>`}
          </div>
          <div class="team-info">
            <h4>${esc(m.name)}</h4>
            <span class="badge badge-accent">${esc(pick(m, 'role'))}</span>
            ${pick(m, 'bio') ? `<p>${esc(pick(m, 'bio'))}</p>` : ''}
            ${m.linkedin_url ? `<a href="${esc(m.linkedin_url)}" class="team-linkedin" target="_blank" rel="noopener" aria-label="LinkedIn ${esc(m.name)}"><i class="ph ph-linkedin-logo"></i></a>` : ''}
          </div>
        </article>`)
      .join('')}</div>`,

    partners: (rows) => `<div class="partner-strip">${rows
      .map((p) => {
        const inner = p.logo_url
          ? `<img src="${esc(p.logo_url)}" alt="${esc(p.name)}" loading="lazy" />`
          : `<span>${esc(p.name)}</span>`;
        return p.website_url
          ? `<a class="partner-item" href="${esc(p.website_url)}" target="_blank" rel="noopener">${inner}</a>`
          : `<div class="partner-item">${inner}</div>`;
      })
      .join('')}</div>`,

    // Chaque temoignage porte sa source : c'est ce qui le distingue d'un slogan.
    testimonials: (rows) => `<div class="grid-3 testimonial-grid">${rows
      .map((t, index) => `
        <figure class="testimonial-card card" data-reveal data-reveal-delay="${(index % 3) + 1}">
          <blockquote>${esc(pick(t, 'quote'))}</blockquote>
          <figcaption>
            ${t.image_url ? `<img src="${esc(t.image_url)}" alt="" loading="lazy" />` : ''}
            <div>
              <strong>${esc(t.author_name)}</strong>
              ${pick(t, 'author_context') ? `<span>${esc(pick(t, 'author_context'))}</span>` : ''}
            </div>
          </figcaption>
          ${t.source_note ? `<p class="testimonial-source">Source : ${esc(t.source_note)}</p>` : ''}
        </figure>`)
      .join('')}</div>`,

    reports: (rows) => `<ul class="report-list">${rows
      .map((r) => `
        <li class="report-item">
          <span class="report-year">${esc(r.year || '')}</span>
          <span class="report-title">${esc(pick(r, 'title'))}</span>
          <span class="report-type">${esc(r.report_type || '')}</span>
          ${r.file_url
            ? `<a class="btn btn-outline btn-sm" href="${esc(r.file_url)}" target="_blank" rel="noopener" download><i class="ph ph-download-simple"></i> Telecharger</a>`
            : '<span class="report-missing">Bientot disponible</span>'}
        </li>`)
      .join('')}</ul>`,

    impact: (rows) => `<div class="grid-4 impact-grid">${rows
      .map((s, index) => `
        <div class="impact-stat card" data-reveal data-reveal-delay="${(index % 4) + 1}">
          <div class="impact-value">${Number(s.value || 0).toLocaleString('fr-FR')}${esc(s.suffix || '')}</div>
          <div class="impact-label">${esc(pick(s, 'label'))}</div>
          ${s.source_note ? `<div class="impact-source">${esc(s.source_note)}</div>` : ''}
        </div>`)
      .join('')}</div>`
  };

  async function hydrate() {
    const sections = document.querySelectorAll('[data-collection]');
    await Promise.all(Array.from(sections).map(async (section) => {
      const name = section.dataset.collection;
      const renderer = RENDERERS[name];
      if (!renderer) return;

      const rows = await fetchCollection('/' + name);
      if (!rows.length) return; // la section reste masquee
      reveal(section, renderer(rows));
    }));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hydrate);
  } else {
    hydrate();
  }

  window.addEventListener('cocpeh:langchange', hydrate);
})();
