const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RACINE = path.join(__dirname, '..', '..');

const PAGES_ET_ZONES = [
  ['index.html', 'accueil.intro'],
  ['pages/about.html', 'about.intro'],
  ['pages/impact.html', 'impact.intro'],
  ['pages/projects.html', 'projects.intro'],
  ['pages/donate.html', 'donate.intro'],
  ['pages/get-involved.html', 'involved.intro'],
  ['pages/news.html', 'news.intro'],
  ['pages/contact.html', 'contact.intro']
];

for (const [fichier, zone] of PAGES_ET_ZONES) {
  test(`${fichier} porte la zone ${zone}`, () => {
    const html = fs.readFileSync(path.join(RACINE, 'public', fichier), 'utf8');
    assert.match(html, new RegExp(`data-cms-zone="${zone}"`));
  });
}

test('toutes les pages publiques chargent blocks.js', () => {
  for (const [fichier] of PAGES_ET_ZONES) {
    const html = fs.readFileSync(path.join(RACINE, 'public', fichier), 'utf8');
    assert.match(html, /\/js\/blocks\.js/, `${fichier} doit charger blocks.js`);
  }
});
