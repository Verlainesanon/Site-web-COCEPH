// Theme et densite de l'administration. Fonctions pures separees des effets
// de bord, pour rester testables sans navigateur.

const CLE_THEME = 'cocpeh_admin_theme';
const CLE_DENSITE = 'cocpeh_admin_densite';
const CLE_BARRE = 'cocpeh_admin_barre';

const THEMES = ['clair', 'sombre'];
const DENSITES = ['confortable', 'normal', 'compact'];
const ETATS_BARRE = ['ouverte', 'repliee'];

export function themeSuivant(actuel) {
  return actuel === 'sombre' ? 'clair' : 'sombre';
}

export function themeInitial(stocke, preferSombre) {
  if (THEMES.includes(stocke)) return stocke;
  return preferSombre ? 'sombre' : 'clair';
}

export function densiteInitiale(stocke) {
  return DENSITES.includes(stocke) ? stocke : 'normal';
}

export function appliquerTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(CLE_THEME, theme);
}

export function appliquerDensite(densite) {
  document.documentElement.dataset.density = densite;
  localStorage.setItem(CLE_DENSITE, densite);
}

export function barreInitiale(stocke) {
  return ETATS_BARRE.includes(stocke) ? stocke : 'ouverte';
}

export function appliquerBarre(etat) {
  document.documentElement.dataset.sidebar = etat;
  localStorage.setItem(CLE_BARRE, etat);
}

export function initialiserApparence() {
  const sombre = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  appliquerTheme(themeInitial(localStorage.getItem(CLE_THEME), sombre));
  appliquerDensite(densiteInitiale(localStorage.getItem(CLE_DENSITE)));
  appliquerBarre(barreInitiale(localStorage.getItem(CLE_BARRE)));
}
