// Outil ponctuel : ajoute les attributs data-org-* et data-social-links sur
// le logo/nom/slogan/coordonnees/reseaux sociaux du navbar et du footer de
// toutes les pages publiques, pour que main.js puisse les hydrater depuis
// /api/settings et /api/social. Idempotent (grep avant d'ajouter).
const fs = require('fs');
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, '../public');
const FILES = [
  'index.html',
  'pages/about.html', 'pages/contact.html', 'pages/donate.html',
  'pages/get-involved.html', 'pages/impact.html', 'pages/news.html', 'pages/projects.html'
];

let totalChanges = 0;

FILES.forEach((rel) => {
  const file = path.join(PUBLIC_DIR, rel);
  let html = fs.readFileSync(file, 'utf8');
  const before = html;

  // Logo (nav + footer, toutes occurrences)
  html = html.replaceAll('alt="Logo COCPEH" />', 'alt="Logo COCPEH" data-org-logo />');
  html = html.replaceAll('alt="Logo COCPEH" />\n', 'alt="Logo COCPEH" data-org-logo />\n'); // variante deja indentee geree par la ligne au-dessus, no-op si deja fait

  // Nom / slogan (nav + footer)
  html = html.replaceAll('<div class="navbar-name">COCPEH</div>', '<div class="navbar-name" data-org-name>COCPEH</div>');
  html = html.replaceAll('<div class="navbar-tagline">ONG Internationale</div>', '<div class="navbar-tagline" data-org-tagline>ONG Internationale</div>');

  // Reseaux sociaux du footer : remplace le bloc statique par un point
  // d'ancrage vide que main.js remplit depuis /api/social.
  html = html.replace(/<div class="footer-social"[^>]*>[\s\S]*?<\/div>/, '<div class="footer-social" data-social-links></div>');

  // Pages sans bloc footer-social existant : on l'insere juste apres le
  // paragraphe de description de l'organisation, dans footer-brand.
  if (!html.includes('data-social-links')) {
    html = html.replace(
      /(Enregistrée au MAST sous le numéro STC-38795\.<\/p>)/,
      '$1<div class="footer-social" data-social-links></div>'
    );
  }

  // Coordonnees du footer (adresse / email / telephone), variantes reelles observees.
  html = html.replace(
    '#50, Avenue Magloire Ambroise, Port-au-Prince, Haïti',
    '<span data-org-address>#50, Avenue Magloire Ambroise, Port-au-Prince, Haïti</span>'
  );
  html = html.replace(
    '#50, Avenue Magloire Ambroise, Port-au-Prince</li>',
    '<span data-org-address>#50, Avenue Magloire Ambroise, Port-au-Prince</span></li>'
  );
  html = html.replace('cocpehorg@gmail.com', '<span data-org-email>cocpehorg@gmail.com</span>');
  html = html.replace(
    '+509 3753-4350 / 4887-2863',
    '<span data-org-phone>+509 3753-4350 / 4887-2863</span>'
  );

  if (html !== before) {
    fs.writeFileSync(file, html);
    totalChanges += 1;
    console.log(`Mis a jour : ${rel}`);
  } else {
    console.log(`Aucun changement : ${rel}`);
  }
});

console.log(`${totalChanges} fichier(s) modifie(s).`);
