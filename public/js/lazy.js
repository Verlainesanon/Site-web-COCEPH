// Chargement a la demande des bibliotheques lourdes.
// Leaflet pese 158 Ko et Chart.js 201 Ko : sur une connexion faible, les
// telecharger avant que l'element soit visible bloque l'affichage du texte.

const enCours = new Map();

function chargerScript(url) {
  if (enCours.has(url)) return enCours.get(url);
  const promesse = new Promise((resoudre, rejeter) => {
    const balise = document.createElement('script');
    balise.src = url;
    balise.async = true;
    balise.onload = () => resoudre();
    balise.onerror = () => rejeter(new Error('Chargement impossible : ' + url));
    document.head.appendChild(balise);
  });
  enCours.set(url, promesse);
  return promesse;
}

function chargerStyle(url) {
  if (document.querySelector(`link[href="${url}"]`)) return;
  const lien = document.createElement('link');
  lien.rel = 'stylesheet';
  lien.href = url;
  document.head.appendChild(lien);
}

function auPremierRegard(element, rappel) {
  if (!element) return;
  if (!('IntersectionObserver' in window)) return rappel();
  const observateur = new IntersectionObserver((entrees) => {
    if (entrees.some((e) => e.isIntersecting)) {
      observateur.disconnect();
      rappel();
    }
  }, { rootMargin: '200px' });
  observateur.observe(element);
}

export function chargerCarte(element, rappel) {
  auPremierRegard(element, async () => {
    try {
      chargerStyle('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
      await chargerScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
      rappel();
    } catch (err) {
      console.warn('Chargement de la carte impossible :', err.message);
    }
  });
}

export function chargerGraphiques(element, rappel) {
  auPremierRegard(element, async () => {
    try {
      await chargerScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.2/dist/chart.umd.min.js');
      rappel();
    } catch (err) {
      console.warn('Chargement des graphiques impossible :', err.message);
    }
  });
}
