// Point d'entree de l'admin : authentification, navigation, chargement paresseux des vues.

import { API, session, login, logout, can } from './api.js';
import { el, esc, toast, surveillerConnexion } from './ui.js';
import { icon } from './icons.js';
import { themeSuivant, appliquerTheme, appliquerDensite, appliquerBarre } from './theme.js';

import dashboard from './views/dashboard.js';
import content from './views/content.js';
import contentZones from './views/content-zones.js';
import news from './views/news.js';
import projects from './views/projects.js';
import messages from './views/messages.js';
import finances from './views/finances.js';
import security from './views/security.js';
import team from './views/team.js';
import testimonials from './views/testimonials.js';
import partners from './views/partners.js';
import impact from './views/impact.js';
import reports from './views/reports.js';
import volunteers from './views/volunteers.js';
import subscribers from './views/subscribers.js';
import media from './views/media.js';
import audit from './views/audit.js';
import socialLinks from './views/social-links.js';
import siteIdentity from './views/site-identity.js';
import maintenance from './views/maintenance.js';

// Groupes de navigation : ajouter une vue = une ligne ici.
const NAV = [
  {
    group: 'Pilotage',
    items: [{ view: dashboard, minRole: 'viewer' }]
  },
  {
    group: 'Contenus',
    items: [
      { view: content, minRole: 'viewer' },
      { view: contentZones, minRole: 'viewer' },
      { view: news, minRole: 'viewer' },
      { view: projects, minRole: 'viewer' },
      { view: impact, minRole: 'viewer' },
      { view: media, minRole: 'viewer' }
    ]
  },
  {
    group: 'Organisation',
    items: [
      { view: team, minRole: 'viewer' },
      { view: partners, minRole: 'viewer' },
      { view: testimonials, minRole: 'viewer' },
      { view: reports, minRole: 'viewer' }
    ]
  },
  {
    group: 'Communaute',
    items: [
      { view: messages, minRole: 'viewer' },
      { view: volunteers, minRole: 'viewer' },
      { view: subscribers, minRole: 'viewer' }
    ]
  },
  {
    group: 'Administration',
    items: [
      { view: siteIdentity, minRole: 'viewer' },
      { view: socialLinks, minRole: 'viewer' },
      { view: finances, minRole: 'viewer' },
      { view: security, minRole: 'viewer' },
      { view: audit, minRole: 'owner' },
      { view: maintenance, minRole: 'owner' }
    ]
  }
];

const views = new Map();
NAV.forEach((g) => g.items.forEach((i) => views.set(i.view.id, i.view)));

const mounted = new Set();
let current = null;

function renderNav() {
  const nav = document.getElementById('nav');
  nav.innerHTML = NAV
    .map((group) => {
      const items = group.items
        .filter((i) => can(i.minRole))
        .map((i) => `<button class="nav-link" data-target="${esc(i.view.id)}">
            ${icon(i.view.icon)}<span>${esc(i.view.label)}</span></button>`)
        .join('');
      return items ? `<div class="nav-group"><span class="nav-group-title">${esc(group.group)}</span>${items}</div>` : '';
    })
    .join('');

  nav.addEventListener('click', (e) => {
    const link = e.target.closest('[data-target]');
    if (link) navigate(link.dataset.target);
  });
}

async function navigate(id) {
  const view = views.get(id);
  if (!view) return;
  current = id;
  location.hash = '#' + id;

  document.querySelectorAll('#nav .nav-link').forEach((l) => l.classList.toggle('active', l.dataset.target === id));

  const host = document.getElementById('view-host');
  if (!mounted.has(id)) {
    view.render(host);
    mounted.add(id);
  }
  host.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.dataset.view === id));

  try {
    await view.load();
  } catch (err) {
    toast(err.message, 'error');
  }
}

// Le sprite est injecte une seule fois, avant tout rendu de vue.
async function chargerSprite() {
  const hote = document.getElementById('sprite-icones');
  if (!hote || hote.childElementCount) return;
  try {
    hote.innerHTML = await (await fetch('/admin/icons.svg')).text();
  } catch (err) {
    console.warn('Sprite d icones indisponible :', err.message);
  }
}

// Bouton de theme et selecteur de densite de l'en-tete.
function brancherApparence() {
  const bouton = document.getElementById('bascule-theme');
  const rendre = () => {
    const actuel = document.documentElement.dataset.theme;
    bouton.innerHTML = icon(actuel === 'sombre' ? 'sun' : 'moon', { titre: 'Changer de theme' });
  };
  bouton.onclick = () => { appliquerTheme(themeSuivant(document.documentElement.dataset.theme)); rendre(); };
  rendre();

  const densite = document.getElementById('choix-densite');
  densite.value = document.documentElement.dataset.density;
  densite.onchange = () => appliquerDensite(densite.value);

  const barre = document.getElementById('bascule-barre');
  barre.innerHTML = icon('sidebar', { titre: 'Replier la navigation' });
  barre.onclick = () => appliquerBarre(
    document.documentElement.dataset.sidebar === 'repliee' ? 'ouverte' : 'repliee'
  );
}

// Rappel permanent dans l'en-tete tant que le site est en maintenance,
// pour ne pas oublier de le remettre en ligne.
async function suivreMaintenance() {
  const indicateur = document.getElementById('indicateur-maintenance');
  if (!indicateur) return;
  const afficher = (etat) => { indicateur.hidden = !(etat && etat.enabled); };
  window.addEventListener('cocpeh:maintenance', (e) => afficher(e.detail));
  if (can('owner')) indicateur.onclick = () => navigate('maintenance');
  else indicateur.disabled = true;
  try {
    const racinePublique = API.slice(0, API.length - '/admin'.length);
    const reponse = await fetch(racinePublique + '/settings/maintenance', { cache: 'no-store' });
    if (reponse.ok) afficher(await reponse.json());
  } catch (err) {
    // API injoignable : le bandeau reseau le signale deja.
  }
}

async function showApp() {
  await chargerSprite();
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('main-app').style.display = 'flex';
  document.getElementById('user-display').textContent = '@' + (session.username || '');
  document.getElementById('role-display').textContent = session.role;

  brancherApparence();
  surveillerConnexion(document.getElementById('bandeau-reseau'));
  renderNav();
  suivreMaintenance();
  const initial = location.hash.slice(1);
  navigate(views.has(initial) ? initial : 'dashboard');
}

function setupLogin() {
  const form = document.getElementById('login-form');
  const err = document.getElementById('login-err');
  const otpField = document.getElementById('otp-field');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.style.display = 'none';
    try {
      await login({
        username: document.getElementById('username').value.trim(),
        password: document.getElementById('password').value,
        otp: document.getElementById('otp').value.trim() || undefined
      });
      showApp();
    } catch (error) {
      if (error.code === 'MFA_REQUIRED') {
        otpField.style.display = 'block';
        document.getElementById('otp').focus();
        err.textContent = 'Saisissez votre code a 6 chiffres.';
      } else {
        err.textContent = error.message;
      }
      err.style.display = 'block';
    }
  });
}

document.getElementById('logout-btn').onclick = logout;
window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (id && id !== current && views.has(id)) navigate(id);
});

// Le sprite doit etre disponible des l'affichage de l'ecran de connexion, avant showApp().
chargerSprite();
setupLogin();
if (session.token) showApp();
