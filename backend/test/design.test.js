const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RACINE = path.join(__dirname, '..', '..');
const TOKENS = path.join(RACINE, 'public', 'css', 'tokens.css');

// --- Calcul de contraste WCAG ---

function versRvb(hex) {
  const h = hex.replace('#', '').trim();
  const plein = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(plein.slice(i, i + 2), 16));
}

function luminance(hex) {
  const canal = versRvb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * canal[0] + 0.7152 * canal[1] + 0.0722 * canal[2];
}

function contraste(a, b) {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}

// --- Lecture des tokens ---

function lireBloc(css, selecteur) {
  const debut = css.indexOf(selecteur);
  assert.ok(debut !== -1, `bloc ${selecteur} absent de tokens.css`);
  const bloc = css.slice(debut, css.indexOf('}', debut));
  const valeurs = {};
  for (const [, nom, valeur] of bloc.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    valeurs[nom] = valeur.trim();
  }
  return valeurs;
}

function resoudre(valeurs, primitives, nom) {
  const brut = valeurs[nom];
  assert.ok(brut, `role ${nom} non defini`);
  const ref = brut.match(/var\((--[a-z0-9-]+)\)/);
  return ref ? primitives[ref[1]] : brut;
}

const COUPLES = [
  ['--text', '--surface'],
  ['--text', '--surface-raised'],
  ['--text-muted', '--surface'],
  ['--action-fg', '--action'],
  ['--data', '--surface'],
  ['--danger', '--surface']
];

test('tokens.css existe', () => {
  assert.ok(fs.existsSync(TOKENS), 'public/css/tokens.css doit exister');
});

for (const theme of ['clair', 'sombre']) {
  test(`theme ${theme} : tous les couples texte/fond passent le contraste AA`, () => {
    const css = fs.readFileSync(TOKENS, 'utf8');
    const primitives = lireBloc(css, ':root');
    const roles = theme === 'clair'
      ? lireBloc(css, '[data-theme="clair"]')
      : lireBloc(css, '[data-theme="sombre"]');

    for (const [avant, arriere] of COUPLES) {
      const ratio = contraste(resoudre(roles, primitives, avant), resoudre(roles, primitives, arriere));
      assert.ok(ratio >= 4.5, `${avant} sur ${arriere} en theme ${theme} : ${ratio.toFixed(2)}, attendu >= 4.5`);
    }
  });
}

const POLICE = path.join(RACINE, 'public', 'fonts', 'bricolage-var.woff2');

test('la police de titres est auto-hebergee', () => {
  assert.ok(fs.existsSync(POLICE), 'public/fonts/bricolage-var.woff2 doit exister');
});

test('la police pese 40 Ko au maximum', () => {
  const ko = fs.statSync(POLICE).size / 1024;
  assert.ok(ko <= 40, `police de ${ko.toFixed(1)} Ko, budget 40 Ko`);
});

test('aucune police tierce n est chargee par le site', () => {
  const fichiers = [];
  (function parcourir(dossier) {
    for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, entree.name);
      if (entree.isDirectory()) parcourir(chemin);
      else if (/\.(html|css)$/.test(entree.name)) fichiers.push(chemin);
    }
  })(path.join(RACINE, 'public'));

  const fautifs = fichiers.filter((f) => /fonts\.(googleapis|gstatic)\.com/.test(fs.readFileSync(f, 'utf8')));
  assert.deepStrictEqual(fautifs.map((f) => path.relative(RACINE, f)), []);
});

// --- Icones locales de l'administration ---

const ADMIN = path.join(RACINE, 'public', 'admin');

test('l administration ne charge aucune ressource tierce', () => {
  const html = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
  assert.ok(!/unpkg\.com|cdn\.jsdelivr\.net/.test(html), 'index.html de l admin ne doit charger aucun CDN');
});

test('chaque icone utilisee existe dans le sprite', () => {
  const sprite = fs.readFileSync(path.join(ADMIN, 'icons.svg'), 'utf8');
  const definis = new Set([...sprite.matchAll(/id="(i-[a-z-]+)"/g)].map((m) => m[1]));

  const utilises = new Set();
  (function parcourir(dossier) {
    for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, entree.name);
      if (entree.isDirectory()) parcourir(chemin);
      else if (entree.name.endsWith('.js')) {
        const code = fs.readFileSync(chemin, 'utf8');
        for (const [, nom] of code.matchAll(/icon\(\s*'([a-z-]+)'/g)) utilises.add('i-' + nom);
      }
    }
  })(path.join(ADMIN, 'js'));

  const manquants = [...utilises].filter((i) => !definis.has(i));
  assert.deepStrictEqual(manquants, [], `icones absentes du sprite : ${manquants.join(', ')}`);
});

test('plus aucune balise Phosphor dans les vues de l administration', () => {
  const fautifs = [];
  (function parcourir(dossier) {
    for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, entree.name);
      if (entree.isDirectory()) parcourir(chemin);
      else if (/\.(js|html)$/.test(entree.name) && /class="ph /.test(fs.readFileSync(chemin, 'utf8'))) {
        fautifs.push(path.relative(RACINE, chemin));
      }
    }
  })(ADMIN);
  assert.deepStrictEqual(fautifs, []);
});

// --- Themes et densite ---

// --- Chargement differe de Leaflet et Chart.js ---

test('aucune page ne charge Leaflet ou Chart.js des le depart', () => {
  const pages = ['index.html', 'pages/projects.html', 'pages/impact.html']
    .map((p) => path.join(RACINE, 'public', p));

  const fautifs = pages.filter((p) => {
    const html = fs.readFileSync(p, 'utf8');
    return /<script[^>]+(leaflet|chart)[^>]*\.js/i.test(html);
  });
  assert.deepStrictEqual(
    fautifs.map((f) => path.relative(RACINE, f)),
    [],
    'ces bibliotheques doivent etre chargees a la demande depuis lazy.js'
  );
});

test('aucune couleur litterale hors de tokens.css dans l administration', () => {
  const fautifs = [];
  const cibles = [path.join(ADMIN, 'css', 'admin.css'), path.join(ADMIN, 'index.html')];
  (function parcourir(dossier) {
    for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, entree.name);
      if (entree.isDirectory()) parcourir(chemin);
      else if (entree.name.endsWith('.js')) cibles.push(chemin);
    }
  })(path.join(ADMIN, 'js'));

  for (const fichier of cibles) {
    const contenu = fs.readFileSync(fichier, 'utf8');
    // On ignore les couleurs a l'interieur du sprite SVG (stroke="currentColor" uniquement).
    const trouves = [...contenu.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0]);
    if (trouves.length) fautifs.push(`${path.relative(RACINE, fichier)} : ${trouves.join(', ')}`);
  }
  assert.deepStrictEqual(fautifs, []);
});
