// Rendu generique des blocs de contenu editorial (zones data-cms-zone).
// Quatre types : texte, image, image_legende, citation. Un type inconnu
// ou des donnees incompletes ne cassent jamais la page : le bloc est
// simplement absent du rendu.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function texteBloc(bloc, langue) {
  const valeur = bloc['content_' + langue] || bloc.content_fr || '';
  if (!valeur) return '';
  const balise = bloc.niveau === 'titre' ? 'h2' : 'p';
  return `<${balise} class="bloc-texte">${esc(valeur)}</${balise}>`;
}

function imageBloc(bloc) {
  if (!bloc.image_url) return '';
  return `<img class="bloc-image" src="${esc(bloc.image_url)}" alt="" loading="lazy" />`;
}

function imageLegendeBloc(bloc, langue) {
  if (!bloc.image_url) return '';
  const legende = bloc['content_' + langue] || bloc.content_fr || '';
  return `<figure class="bloc-image-legende">
    <img src="${esc(bloc.image_url)}" alt="${esc(legende)}" loading="lazy" />
    ${legende ? `<figcaption>${esc(legende)}</figcaption>` : ''}
  </figure>`;
}

function citationBloc(bloc, langue) {
  const valeur = bloc['content_' + langue] || bloc.content_fr || '';
  if (!valeur) return '';
  return `<blockquote class="bloc-citation">
    <p>${esc(valeur)}</p>
    ${bloc.source_note ? `<cite>${esc(bloc.source_note)}</cite>` : ''}
  </blockquote>`;
}

const RENDUS = {
  texte: texteBloc,
  image: imageBloc,
  image_legende: imageLegendeBloc,
  citation: citationBloc
};

export function rendreBloc(bloc, langue) {
  const rendu = RENDUS[bloc.block_type];
  return rendu ? rendu(bloc, langue) : '';
}

// Cache en memoire des blocs deja recuperes (cle = URL) : un changement de
// langue ne fait que re-rendre le HTML avec les memes donnees au lieu de
// refaire un aller-retour reseau, ce qui evite le flash de contenu vide.
const cacheZones = new Map();

export async function hydraterZones() {
  const zones = document.querySelectorAll('[data-cms-zone]');
  if (!zones.length) return;

  const apercu = new URLSearchParams(location.search).get('apercu') === '1';
  const langue = window.getCurrentLang ? window.getCurrentLang() : 'fr';

  await Promise.all(Array.from(zones).map(async (conteneur) => {
    const zone = conteneur.dataset.cmsZone;
    const url = `/api/content/zones/${encodeURIComponent(zone)}${apercu ? '?apercu=1' : ''}`;
    try {
      let blocs = cacheZones.get(url);
      if (!blocs) {
        blocs = await (await fetch(url)).json();
        cacheZones.set(url, blocs);
      }
      conteneur.innerHTML = blocs.map((b) => rendreBloc(b, langue)).join('');
    } catch (err) {
      console.warn(`Zone ${zone} indisponible :`, err.message);
    }
  }));

  if (apercu && !document.getElementById('bandeau-apercu')) {
    const bandeau = document.createElement('div');
    bandeau.id = 'bandeau-apercu';
    bandeau.setAttribute('role', 'status');
    bandeau.style.cssText = 'position:fixed;bottom:0;left:0;right:0;background:#ffb703;color:#1a1a1a;text-align:center;padding:8px;font-size:0.85rem;z-index:2000;';
    bandeau.textContent = 'Mode apercu : les brouillons sont visibles. Retirez ?apercu=1 de l\'URL pour voir la page publiee.';
    document.body.appendChild(bandeau);
  }
}

if (typeof document !== 'undefined' && document.readyState !== 'loading') {
  hydraterZones();
} else if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', hydraterZones);
}

// Les zones se redessinent dans la nouvelle langue au changement (meme
// evenement que collections.js), sinon elles restent figees dans la langue
// active au premier chargement.
if (typeof window !== 'undefined') {
  window.addEventListener('cocpeh:langchange', hydraterZones);
}
