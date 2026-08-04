# Socle visuel COCPEH — plan d'implémentation

> **Pour les agents :** SOUS-SKILL REQUIS — utiliser `superpowers:subagent-driven-development` ou `superpowers:executing-plans` pour dérouler ce plan tâche par tâche. Les étapes utilisent la syntaxe à cases (`- [ ]`).

**But :** doter le site et l'administration COCPEH d'un socle visuel unique — un fichier de tokens, une police auto-hébergée légère, des icônes locales, un thème clair/sombre — et habiller l'administration avec ce socle, sans ajouter aucune fonction.

**Architecture :** un fichier `public/css/tokens.css` porte deux couches (primitives et rôles sémantiques) ; les deux feuilles existantes l'importent et cessent de définir leurs propres couleurs. Les tests vivent dans `backend/test/` avec le lanceur `node:test` déjà en place, et vérifient des faits mesurables sur les fichiers (poids, absence de dépendance externe, contraste calculé) plus des fonctions pures d'interface.

**Pile technique :** CSS avec propriétés personnalisées, JavaScript ES modules sans build, `node:test` pour les tests, `fontTools` (Python, déjà installé) pour préparer la police.

## Contraintes globales

- La connexion des utilisateurs est irrégulière : le poids et le nombre de requêtes priment sur la richesse visuelle.
- Aucune valeur hexadécimale littérale hors de `tokens.css` dans les feuilles de style et les vues de l'administration.
- Aucune police ni feuille de style servie par un tiers.
- Poids de police ≤ 40 Ko.
- Contraste AA minimum sur tous les couples texte/fond, dans les deux thèmes.
- Aucun statut ne repose sur la couleur seule.
- Les 42 tests backend existants restent verts (`cd backend && npm test`).
- Navigateurs cibles : deux dernières versions de Chrome, Firefox, Edge, Safari, plus Chrome et Safari mobiles.
- Aucune fonction nouvelle : pas de palette de commandes active, pas d'éditeur riche, pas de graphiques. Uniquement le socle et l'habillage.
- Langue du code et des commentaires : français, sans accents dans les commentaires de code (convention déjà en place dans le dépôt).

---

## Structure des fichiers

| Fichier | Responsabilité |
|---|---|
| `public/css/tokens.css` | **créer** — primitives, rôles sémantiques, thèmes clair/sombre, échelles d'espacement/rayon/ombre/typographie, `@font-face` |
| `public/fonts/bricolage-var.woff2` | **créer** — police de titres sous-ensemblée (binaire, versionné) |
| `tools/build-font.sh` | **créer** — chaîne reproductible de préparation de la police |
| `public/admin/icons.svg` | **créer** — sprite SVG des icônes utilisées |
| `public/admin/js/icons.js` | **créer** — fonction `icon(nom)` produisant le balisage `<svg><use>` |
| `public/admin/js/theme.js` | **créer** — thème et densité : lecture, bascule, persistance |
| `public/js/lazy.js` | **créer** — chargement à la demande de Leaflet et Chart.js |
| `public/admin/css/admin.css` | **modifier** — importe les tokens, perd ses couleurs propres, gagne les états et le rail |
| `public/css/design-system.css` | **modifier** — importe les tokens, perd son `@import` Google Fonts et ses variables dupliquées |
| `public/admin/index.html` | **modifier** — retire Phosphor, injecte le sprite, amorce le thème avant peinture |
| `public/admin/js/ui.js` | **modifier** — squelettes, états d'erreur, bandeau hors ligne, rail de provenance |
| `public/admin/js/crud.js` | **modifier** — colonne de rail, squelettes au chargement |
| `public/admin/js/app.js` | **modifier** — barre latérale rétractable, contrôles de thème et densité |
| `public/admin/js/views/*.js` | **modifier** — remplacement des `<i class="ph ...">` par `icon(...)` |
| `backend/test/design.test.js` | **créer** — garde-fous mesurables du socle |
| `backend/test/ui-parts.test.js` | **créer** — fonctions pures d'interface (rail, squelettes, thème) |

Deux fichiers nouveaux plutôt qu'un seul fichier de tests : `design.test.js` inspecte des fichiers sur disque, `ui-parts.test.js` teste du code. Séparer les deux évite un fichier qui fait deux métiers.

---

## Tâche 1 : fichier de tokens et contraste vérifié

**Fichiers :**
- Créer : `public/css/tokens.css`
- Créer : `backend/test/design.test.js`

**Interfaces :**
- Produit : les noms de rôles utilisés par toutes les tâches suivantes — `--surface`, `--surface-raised`, `--surface-sunken`, `--text`, `--text-muted`, `--text-inverse`, `--border`, `--border-strong`, `--action`, `--action-hover`, `--action-fg`, `--data`, `--danger`, `--warn`, `--ok`, `--focus`, plus les échelles `--space-1..8`, `--radius-sm|md|lg|full`, `--shadow-sm|md|lg`, `--text-xs..--text-3xl`, `--font-display`, `--font-body`.
- Produit : `themeAttribute` — l'attribut `data-theme` sur `<html>`, valeurs `clair` ou `sombre`.

- [ ] **Étape 1 : écrire le test de contraste qui échoue**

Créer `backend/test/design.test.js` :

```js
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
```

- [ ] **Étape 2 : lancer le test et vérifier qu'il échoue**

```bash
cd backend && node --test "test/design.test.js"
```

Attendu : ÉCHEC sur `public/css/tokens.css doit exister`.

- [ ] **Étape 3 : écrire `public/css/tokens.css`**

```css
/* ============================================================
   COCPEH — tokens partages par le site public et l'administration
   Couche 1 : primitives (palette brute, jamais utilisee directement)
   Couche 2 : roles semantiques, remappes par theme
   ============================================================ */

:root {
  /* --- Primitives : vert foret --- */
  --vert-950: #061510;
  --vert-900: #0d2b21;
  --vert-800: #123f31;
  --vert-700: #1b4d3e;
  --vert-600: #1a5f4a;
  --vert-500: #2a7955;
  --vert-400: #48a077;
  --vert-300: #7cc4a0;
  --vert-200: #b4e0c9;
  --vert-100: #dcefe5;
  --vert-050: #f2f8f5;

  /* --- Primitives : bleu Haiti --- */
  --bleu-800: #002a5c;
  --bleu-700: #003673;
  --bleu-500: #004d99;
  --bleu-400: #1a6cbe;
  --bleu-300: #6ba6dd;
  --bleu-100: #d3e3f5;

  /* --- Primitives : rouge Haiti --- */
  --rouge-700: #9e222d;
  --rouge-500: #c62230;
  --rouge-400: #e63946;
  --rouge-300: #f4909a;
  --rouge-100: #fbdadd;

  /* --- Primitives : ambre (avertissement) --- */
  --ambre-600: #9a6700;
  --ambre-400: #d99400;
  --ambre-300: #f0b429;
  --ambre-100: #fdeecb;

  /* --- Primitives : neutres teintes vert --- */
  --neutre-950: #0b1310;
  --neutre-900: #19221f;
  --neutre-700: #3c4a44;
  --neutre-600: #55645d;
  --neutre-500: #6f7f77;
  --neutre-400: #9aaaa2;
  --neutre-300: #c2cec8;
  --neutre-200: #dde5e1;
  --neutre-100: #eef3f0;
  --neutre-050: #f8faf9;
  --blanc: #ffffff;

  /* --- Echelles non chromatiques --- */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 72px;

  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 18px;
  --radius-full: 999px;

  --shadow-sm: 0 1px 2px rgba(6, 21, 16, 0.08);
  --shadow-md: 0 6px 18px rgba(6, 21, 16, 0.12);
  --shadow-lg: 0 18px 44px rgba(6, 21, 16, 0.22);

  /* --- Typographie --- */
  --font-display: 'Bricolage Grotesque', 'Segoe UI', system-ui, sans-serif;
  --font-body: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;

  --text-xs: 0.75rem;
  --text-sm: 0.875rem;
  --text-base: 1rem;
  --text-lg: 1.125rem;
  --text-xl: 1.5rem;
  --text-2xl: 2rem;
  --text-3xl: 2.75rem;

  --leading-tight: 1.1;
  --leading-normal: 1.55;
  --tracking-eyebrow: 0.12em;

  /* --- Densite : surchargee par data-density --- */
  --densite-cellule-y: var(--space-3);
  --densite-cellule-x: var(--space-4);
}

/* --- Roles : theme clair (defaut de l'administration) --- */
[data-theme="clair"] {
  --surface: var(--neutre-050);
  --surface-raised: var(--blanc);
  --surface-sunken: var(--neutre-100);
  --text: var(--neutre-900);
  --text-muted: var(--neutre-600);
  --text-inverse: var(--blanc);
  --border: var(--neutre-200);
  --border-strong: var(--neutre-300);
  --action: var(--vert-700);
  --action-hover: var(--vert-800);
  --action-fg: var(--blanc);
  --data: var(--bleu-500);
  --danger: var(--rouge-500);
  --warn: var(--ambre-600);
  --ok: var(--vert-700);
  --focus: var(--bleu-400);
}

/* --- Roles : theme sombre --- */
[data-theme="sombre"] {
  --surface: var(--vert-950);
  --surface-raised: var(--vert-900);
  --surface-sunken: var(--neutre-950);
  --text: var(--neutre-050);
  --text-muted: var(--neutre-400);
  --text-inverse: var(--vert-950);
  --border: var(--vert-800);
  --border-strong: var(--vert-700);
  --action: var(--vert-300);
  --action-hover: var(--vert-200);
  --action-fg: var(--vert-950);
  --data: var(--bleu-300);
  --danger: var(--rouge-300);
  --warn: var(--ambre-300);
  --ok: var(--vert-300);
  --focus: var(--bleu-300);
}

/* --- Densites --- */
[data-density="confortable"] { --densite-cellule-y: var(--space-4); --densite-cellule-x: var(--space-5); }
[data-density="normal"]      { --densite-cellule-y: var(--space-3); --densite-cellule-x: var(--space-4); }
[data-density="compact"]     { --densite-cellule-y: var(--space-2); --densite-cellule-x: var(--space-3); }
```

- [ ] **Étape 4 : lancer le test et vérifier qu'il passe**

```bash
cd backend && node --test "test/design.test.js"
```

Attendu : les trois tests passent. Si un couple échoue, ajuster la primitive concernée — ne jamais assouplir le seuil.

- [ ] **Étape 5 : commit**

```bash
git add public/css/tokens.css backend/test/design.test.js
git commit -m "feat(design): socle de tokens avec contraste AA verifie"
```

---

## Tâche 2 : police auto-hébergée et suppression de Google Fonts

**Fichiers :**
- Créer : `tools/build-font.sh`
- Créer : `public/fonts/bricolage-var.woff2`
- Modifier : `public/css/tokens.css` (ajout du `@font-face`)
- Modifier : `public/css/design-system.css:6` (suppression de l'`@import` Google Fonts)
- Modifier : `backend/test/design.test.js`

**Interfaces :**
- Consomme : `--font-display`, `--font-body` (tâche 1).
- Produit : la famille CSS `'Bricolage Grotesque'`, axe `wght` de 200 à 800.

- [ ] **Étape 1 : écrire les tests qui échouent**

Ajouter à la fin de `backend/test/design.test.js` :

```js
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
```

- [ ] **Étape 2 : lancer les tests et vérifier qu'ils échouent**

```bash
cd backend && node --test "test/design.test.js"
```

Attendu : ÉCHEC sur l'existence de la police et sur `design-system.css` qui contient encore l'import Google.

- [ ] **Étape 3 : écrire la chaîne de préparation et produire la police**

Créer `tools/build-font.sh` :

```bash
#!/usr/bin/env bash
# Prepare la police de titres : sous-ensemble francais/creole, axe optique fige,
# graisse laissee variable. Resultat mesure : 33 Ko.
# Prerequis : python -m pip install fonttools brotli
set -euo pipefail

TMP="$(mktemp -d)"
SORTIE="public/fonts/bricolage-var.woff2"
CSS="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,200..800&display=swap"
AGENT="Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120 Safari/537.36"

# 1. Recuperer le sous-ensemble latin
URL="$(curl -s -H "User-Agent: $AGENT" "$CSS" | grep -o 'https://[^)]*\.woff2' | tail -1)"
curl -s -o "$TMP/brut.woff2" "$URL"

# 2. Reduire au jeu de caracteres francais / creole haitien
python -m fontTools.subset "$TMP/brut.woff2" \
  --unicodes="U+0020-007E,U+00A0-00FF,U+0152-0153,U+0160-0161,U+0178,U+017D-017E,U+0192,U+02C6,U+02DC,U+2013-2014,U+2018-201A,U+201C-201E,U+2020-2022,U+2026,U+2030,U+2039-203A,U+2044,U+20AC,U+2122" \
  --layout-features="kern,liga,calt,ccmp,mark,mkmk" \
  --flavor=woff2 --output-file="$TMP/reduit.woff2"

# 3. Figer l'axe optique, garder la graisse variable
python -m fontTools.varLib.instancer "$TMP/reduit.woff2" opsz=32 --output="$TMP/fige.ttf"
python -m fontTools.subset "$TMP/fige.ttf" --unicodes="*" \
  --layout-features="kern,liga,calt,ccmp,mark,mkmk" \
  --flavor=woff2 --output-file="$SORTIE"

echo "Ecrit $SORTIE : $(du -k "$SORTIE" | cut -f1) Ko"
rm -rf "$TMP"
```

Puis :

```bash
mkdir -p public/fonts
bash tools/build-font.sh
```

- [ ] **Étape 4 : déclarer la police et couper Google Fonts**

Ajouter en tête de `public/css/tokens.css`, avant `:root` :

```css
@font-face {
  font-family: 'Bricolage Grotesque';
  src: url('/fonts/bricolage-var.woff2') format('woff2-variations');
  font-weight: 200 800;
  font-style: normal;
  font-display: swap;
}
```

Dans `public/css/design-system.css`, supprimer la ligne 6 (`@import url('https://fonts.googleapis.com/css2?family=Montserrat...')`) et la remplacer par :

```css
@import url('/css/tokens.css');
```

Puis, toujours dans `design-system.css`, remplacer les deux déclarations `--font-title: 'Montserrat', sans-serif;` et `--font-body: 'Open Sans', sans-serif;` par :

```css
  --font-title: var(--font-display);
```

(`--font-body` est déjà fourni par `tokens.css` ; supprimer la déclaration locale.)

- [ ] **Étape 5 : lancer les tests et vérifier qu'ils passent**

```bash
cd backend && node --test "test/design.test.js"
```

Attendu : PASS sur les six tests. Si le poids dépasse 40 Ko, relancer `tools/build-font.sh` — la valeur mesurée de référence est 33 Ko.

- [ ] **Étape 6 : commit**

```bash
git add tools/build-font.sh public/fonts/bricolage-var.woff2 public/css/tokens.css public/css/design-system.css backend/test/design.test.js
git commit -m "feat(design): police de titres auto-hebergee, 190 Ko de polices tierces supprimes"
```

---

## Tâche 3 : icônes locales et retrait de Phosphor dans l'administration

**Fichiers :**
- Créer : `public/admin/icons.svg`
- Créer : `public/admin/js/icons.js`
- Modifier : `public/admin/index.html`
- Modifier : `public/admin/js/views/*.js`, `public/admin/js/crud.js`, `public/admin/js/ui.js`
- Modifier : `backend/test/design.test.js`

**Interfaces :**
- Produit : `icon(nom, options)` depuis `public/admin/js/icons.js` — retourne une chaîne `<svg class="icone ..."><use href="#i-nom"/></svg>`. `options.classe` ajoute une classe, `options.titre` ajoute un `<title>` accessible.
- Produit : `NOMS_ICONES`, tableau des identifiants disponibles, exporté pour les tests.

- [ ] **Étape 1 : relever les icônes réellement utilisées**

```bash
cd public/admin && grep -rhoE 'ph ph-[a-z-]+' . | sort -u
```

Reporter la liste obtenue dans l'étape 3. Chaque `ph-x` devient l'identifiant `i-x` dans le sprite.

- [ ] **Étape 2 : écrire le test qui échoue**

Ajouter à `backend/test/design.test.js` :

```js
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
```

- [ ] **Étape 3 : lancer les tests et vérifier qu'ils échouent**

```bash
cd backend && node --test "test/design.test.js"
```

Attendu : ÉCHEC — `icons.svg` absent, CDN encore présent, balises `ph` encore là.

- [ ] **Étape 4 : créer le sprite et le module d'icônes**

`public/admin/icons.svg` — un `<symbol>` par icône, tracé en `stroke="currentColor"`, `viewBox="0 0 24 24"`, `fill="none"`, `stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"`. Structure :

```svg
<svg xmlns="http://www.w3.org/2000/svg" style="display:none">
  <symbol id="i-squares-four" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/>
    <rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>
  </symbol>
  <symbol id="i-trash" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>
  </symbol>
  <!-- un symbol par icone relevee a l'etape 1 -->
</svg>
```

`public/admin/js/icons.js` :

```js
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
  'sun', 'moon', 'sidebar', 'rows'
];

export function icon(nom, { classe = '', titre = '' } = {}) {
  const etiquette = titre
    ? `role="img" aria-label="${titre.replace(/"/g, '&quot;')}"`
    : 'aria-hidden="true"';
  return `<svg class="icone ${classe}" ${etiquette}><use href="#i-${nom}"/></svg>`;
}
```

- [ ] **Étape 5 : injecter le sprite et retirer Phosphor**

Dans `public/admin/index.html` :
- supprimer `<script src="https://unpkg.com/@phosphor-icons/web@2.1.1/src/index.js" defer></script>` ;
- ajouter juste après `<body>` : `<div id="sprite-icones" hidden></div>` ;
- dans `public/admin/js/app.js`, avant `renderNav()`, charger le sprite une fois :

```js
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
```

et appeler `await chargerSprite();` au début de `showApp()`.

- [ ] **Étape 6 : remplacer tous les appels d'icônes**

Dans chaque fichier de `public/admin/js/`, remplacer les motifs `<i class="ph ph-NOM"></i>` par `${icon('NOM')}`, et ajouter `import { icon } from '../icons.js';` (ou `'./icons.js'` selon le niveau) en tête des fichiers concernés. Les descripteurs de vue passent de `icon: 'ph-newspaper'` à `icon: 'newspaper'` ; adapter `app.js` et `crud.js` qui interpolent cette valeur.

Ajouter dans `public/admin/css/admin.css` :

```css
.icone { width: 1.15em; height: 1.15em; vertical-align: -0.15em; flex: none; }
```

- [ ] **Étape 7 : lancer les tests et vérifier qu'ils passent**

```bash
cd backend && node --test "test/design.test.js"
```

Attendu : PASS. Puis vérifier à l'œil que l'admin affiche bien ses icônes :

```bash
cd backend && SQLITE_DB_PATH="$TMPDIR/verif.db" ADMIN_USERNAME=demo ADMIN_PASSWORD=demopassword123 PORT=3999 node server.js
```

et ouvrir `http://localhost:3999/admin/`.

- [ ] **Étape 8 : commit**

```bash
git add public/admin backend/test/design.test.js
git commit -m "feat(admin): icones SVG locales, plus aucune dependance CDN"
```

---

## Tâche 4 : thème clair/sombre et densité

**Fichiers :**
- Créer : `public/admin/js/theme.js`
- Créer : `backend/test/ui-parts.test.js`
- Modifier : `public/admin/index.html`, `public/admin/js/app.js`, `public/admin/css/admin.css`

**Interfaces :**
- Produit : `themeSuivant(actuel)` → `'clair' | 'sombre'`, `themeInitial(stocke, preferSombre)` → thème à appliquer, `appliquerTheme(theme)`, `densiteInitiale(stocke)`, `appliquerDensite(densite)`.
- Clés de stockage local : `cocpeh_admin_theme`, `cocpeh_admin_densite`.

- [ ] **Étape 1 : écrire les tests qui échouent**

Créer `backend/test/ui-parts.test.js` :

```js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RACINE = path.join(__dirname, '..', '..');

// Les modules de l'admin sont des modules ES ; on les charge par import dynamique.
async function chargerAdmin(fichier) {
  const chemin = path.join(RACINE, 'public', 'admin', 'js', fichier);
  return import('file://' + chemin.replace(/\\/g, '/'));
}

test('themeSuivant bascule entre clair et sombre', async () => {
  const { themeSuivant } = await chargerAdmin('theme.js');
  assert.strictEqual(themeSuivant('clair'), 'sombre');
  assert.strictEqual(themeSuivant('sombre'), 'clair');
});

test('sans choix enregistre, le theme clair est le defaut', async () => {
  const { themeInitial } = await chargerAdmin('theme.js');
  assert.strictEqual(themeInitial(null, false), 'clair');
});

test('sans choix enregistre, la preference systeme sombre est respectee', async () => {
  const { themeInitial } = await chargerAdmin('theme.js');
  assert.strictEqual(themeInitial(null, true), 'sombre');
});

test('un choix enregistre prime sur la preference systeme', async () => {
  const { themeInitial } = await chargerAdmin('theme.js');
  assert.strictEqual(themeInitial('clair', true), 'clair');
});

test('une valeur de theme invalide retombe sur clair', async () => {
  const { themeInitial } = await chargerAdmin('theme.js');
  assert.strictEqual(themeInitial('fuchsia', false), 'clair');
});

test('la densite par defaut est normale et les valeurs inconnues sont ignorees', async () => {
  const { densiteInitiale } = await chargerAdmin('theme.js');
  assert.strictEqual(densiteInitiale(null), 'normal');
  assert.strictEqual(densiteInitiale('compact'), 'compact');
  assert.strictEqual(densiteInitiale('gigantesque'), 'normal');
});
```

- [ ] **Étape 2 : lancer les tests et vérifier qu'ils échouent**

```bash
cd backend && node --test "test/ui-parts.test.js"
```

Attendu : ÉCHEC — `theme.js` introuvable.

- [ ] **Étape 3 : écrire `public/admin/js/theme.js`**

```js
// Theme et densite de l'administration. Fonctions pures separees des effets
// de bord, pour rester testables sans navigateur.

const CLE_THEME = 'cocpeh_admin_theme';
const CLE_DENSITE = 'cocpeh_admin_densite';

const THEMES = ['clair', 'sombre'];
const DENSITES = ['confortable', 'normal', 'compact'];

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

export function initialiserApparence() {
  const sombre = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  appliquerTheme(themeInitial(localStorage.getItem(CLE_THEME), sombre));
  appliquerDensite(densiteInitiale(localStorage.getItem(CLE_DENSITE)));
}
```

- [ ] **Étape 4 : lancer les tests et vérifier qu'ils passent**

```bash
cd backend && node --test "test/ui-parts.test.js"
```

Attendu : les six tests passent.

- [ ] **Étape 5 : amorcer le thème avant peinture et brancher les contrôles**

Dans `public/admin/index.html`, dans le `<head>`, avant la feuille de style — ce script synchrone évite le flash de thème clair au chargement en thème sombre :

```html
<script>
  (function () {
    var t = localStorage.getItem('cocpeh_admin_theme');
    if (t !== 'clair' && t !== 'sombre') {
      t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair';
    }
    document.documentElement.dataset.theme = t;
    var d = localStorage.getItem('cocpeh_admin_densite');
    document.documentElement.dataset.density = ['confortable', 'normal', 'compact'].indexOf(d) === -1 ? 'normal' : d;
  })();
</script>
```

Ajouter dans l'en-tête de l'admin, à gauche du bouton de déconnexion :

```html
<button class="btn-ghost" id="bascule-theme" title="Changer de theme"></button>
<select class="select-densite" id="choix-densite" title="Densite d affichage">
  <option value="confortable">Confortable</option>
  <option value="normal">Normal</option>
  <option value="compact">Compact</option>
</select>
```

Dans `app.js`, importer `theme.js` et brancher :

```js
import { themeSuivant, appliquerTheme, appliquerDensite } from './theme.js';
import { icon } from './icons.js';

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
}
```

et appeler `brancherApparence();` dans `showApp()`.

- [ ] **Étape 6 : remplacer les couleurs de `admin.css` par les rôles**

Dans `public/admin/css/admin.css` : supprimer entièrement le bloc `:root` initial, ajouter `@import url('/css/tokens.css');` en première ligne, puis remplacer chaque usage :

| Ancien | Nouveau |
|---|---|
| `var(--bg-color)` | `var(--surface)` |
| `var(--surface)` | `var(--surface-raised)` |
| `var(--surface-light)` | `var(--surface-sunken)` |
| `var(--primary)` | `var(--action)` |
| `var(--accent)` | `var(--warn)` |
| `var(--text-dim)` | `var(--text-muted)` |
| `var(--danger)` | `var(--danger)` (inchangé) |
| `var(--radius)` | `var(--radius-md)` |

Remplacer aussi les valeurs littérales restantes (`#fff`, `rgba(...)`, `#ef4444`) par les rôles correspondants. Appliquer la densité aux cellules :

```css
th, td { padding: var(--densite-cellule-y) var(--densite-cellule-x); }
```

- [ ] **Étape 7 : vérifier l'absence de littéraux et lancer toute la suite**

Ajouter à `backend/test/design.test.js` :

```js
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
```

```bash
cd backend && npm test
```

Attendu : les 42 tests d'origine plus les nouveaux, tous verts.

- [ ] **Étape 8 : commit**

```bash
git add public/admin backend/test
git commit -m "feat(admin): themes clair et sombre, trois densites, couleurs issues des tokens"
```

---

## Tâche 5 : états d'interface

**Fichiers :**
- Modifier : `public/admin/js/ui.js`, `public/admin/js/crud.js`, `public/admin/css/admin.css`
- Modifier : `backend/test/ui-parts.test.js`

**Interfaces :**
- Produit : `squelette({ lignes, colonnes })` → chaîne HTML de tableau fantôme ; `etatVide(message, action)` ; `etatErreur(message, surReessai)` ; `bandeauHorsLigne()`.
- `etatErreur` reçoit un message déjà lisible par un humain et affiche un bouton « Réessayer » quand `surReessai` est fourni.

- [ ] **Étape 1 : écrire les tests qui échouent**

Ajouter à `backend/test/ui-parts.test.js` :

```js
test('le squelette produit autant de lignes que demande', async () => {
  const { squelette } = await chargerAdmin('ui.js');
  const html = squelette({ lignes: 5, colonnes: 3 });
  assert.strictEqual((html.match(/class="squelette-ligne"/g) || []).length, 5);
  assert.strictEqual((html.match(/class="squelette-cellule"/g) || []).length, 15);
});

test('l etat vide affiche le message et l action proposee', async () => {
  const { etatVide } = await chargerAdmin('ui.js');
  const html = etatVide('Aucun benevole inscrit.', 'Ajouter un benevole');
  assert.ok(html.includes('Aucun benevole inscrit.'));
  assert.ok(html.includes('Ajouter un benevole'));
});

test("l etat d erreur ne montre jamais un message technique brut", async () => {
  const { etatErreur } = await chargerAdmin('ui.js');
  const html = etatErreur('Impossible de charger les actualites.', true);
  assert.ok(html.includes('Impossible de charger les actualites.'));
  assert.ok(/Reessayer/.test(html), 'un bouton de reprise doit etre propose');
});

test("le message d erreur reseau explique quoi faire", async () => {
  const { messageReseau } = await chargerAdmin('ui.js');
  const texte = messageReseau(new TypeError('Failed to fetch'));
  assert.ok(/connexion/i.test(texte), 'le message doit parler de connexion');
  assert.ok(!/Failed to fetch/.test(texte), 'le message technique ne doit pas fuiter');
});
```

- [ ] **Étape 2 : lancer les tests et vérifier qu'ils échouent**

```bash
cd backend && node --test "test/ui-parts.test.js"
```

Attendu : ÉCHEC — `squelette` n'est pas exporté.

- [ ] **Étape 3 : implémenter dans `public/admin/js/ui.js`**

```js
export function squelette({ lignes = 6, colonnes = 4 } = {}) {
  const cellules = Array.from({ length: colonnes }, () => '<span class="squelette-cellule"></span>').join('');
  const rangs = Array.from({ length: lignes }, () => `<div class="squelette-ligne">${cellules}</div>`).join('');
  return `<div class="squelette" aria-busy="true" aria-live="polite">${rangs}</div>`;
}

export function etatVide(message, libelleAction = '', surAction = null) {
  const bouton = libelleAction ? `<button class="btn-primary" data-action-vide>${esc(libelleAction)}</button>` : '';
  if (surAction) queueMicrotask(() => {
    const btn = document.querySelector('[data-action-vide]');
    if (btn) btn.onclick = surAction;
  });
  return `<div class="etat etat-vide"><p>${esc(message)}</p>${bouton}</div>`;
}

export function etatErreur(message, reessayable = false) {
  const bouton = reessayable ? '<button class="btn-ghost" data-reessayer>Reessayer</button>' : '';
  return `<div class="etat etat-erreur" role="alert"><p>${esc(message)}</p>${bouton}</div>`;
}

// Traduit une erreur technique en phrase utile. Les pannes reseau sont le cas
// le plus frequent ici : la connexion des utilisateurs est irreguliere.
export function messageReseau(erreur) {
  const brut = String(erreur && erreur.message ? erreur.message : erreur);
  if (/failed to fetch|networkerror|load failed/i.test(brut)) {
    return "Connexion perdue. Verifiez votre reseau, vos donnees en cours de saisie sont conservees.";
  }
  if (/401|403|refuse/i.test(brut)) return "Votre session a expire. Reconnectez-vous.";
  return brut;
}

export function bandeauHorsLigne() {
  return `<div class="bandeau-hors-ligne" role="status">
    Connexion perdue. Les modifications ne seront pas envoyees tant que le reseau n est pas revenu.
  </div>`;
}

export function surveillerConnexion(hote) {
  const afficher = () => {
    hote.innerHTML = navigator.onLine ? '' : bandeauHorsLigne();
  };
  window.addEventListener('online', afficher);
  window.addEventListener('offline', afficher);
  afficher();
}
```

- [ ] **Étape 4 : lancer les tests et vérifier qu'ils passent**

```bash
cd backend && node --test "test/ui-parts.test.js"
```

- [ ] **Étape 5 : brancher dans `crud.js` et styler**

Dans `crud.js`, remplacer `host.innerHTML = spinner();` par `host.innerHTML = squelette({ lignes: 8, colonnes: columns.length + 1 });`, et le bloc `catch` de `load()` par :

```js
    } catch (err) {
      root.querySelector('[data-table-host]').innerHTML = etatErreur(messageReseau(err), true);
      const btn = root.querySelector('[data-reessayer]');
      if (btn) btn.onclick = load;
      return;
    }
```

Dans `admin.css` :

```css
.squelette { display: flex; flex-direction: column; gap: var(--space-2); }
.squelette-ligne { display: flex; gap: var(--space-3); padding: var(--densite-cellule-y) var(--densite-cellule-x); border-bottom: 1px solid var(--border); }
.squelette-cellule { flex: 1; height: 0.9em; border-radius: var(--radius-sm); background: var(--surface-sunken); animation: pulsation 1.4s ease-in-out infinite; }
@keyframes pulsation { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { .squelette-cellule { animation: none; } }

.etat { text-align: center; padding: var(--space-7) var(--space-4); border: 1px dashed var(--border); border-radius: var(--radius-md); color: var(--text-muted); }
.etat-erreur { border-color: var(--danger); color: var(--text); }
.etat button { margin-top: var(--space-4); }

.bandeau-hors-ligne { background: var(--warn); color: var(--text-inverse); padding: var(--space-2) var(--space-4); text-align: center; font-size: var(--text-sm); }
```

Ajouter `<div id="bandeau-reseau"></div>` juste sous l'en-tête dans `index.html`, et appeler `surveillerConnexion(document.getElementById('bandeau-reseau'));` dans `showApp()`.

- [ ] **Étape 6 : commit**

```bash
git add public/admin backend/test/ui-parts.test.js
git commit -m "feat(admin): squelettes, etats vides et d erreur, bandeau hors ligne"
```

---

## Tâche 6 : rail de provenance

**Fichiers :**
- Modifier : `public/admin/js/ui.js`, `public/admin/js/crud.js`, `public/admin/css/admin.css`
- Modifier : `backend/test/ui-parts.test.js`

**Interfaces :**
- Produit : `rail(fiche)` → chaîne HTML. `fiche` accepte `{ status | publication_status, source_note, updated_at | created_at, author | actor }`.
- Le rail porte la classe `rail--publie`, `rail--brouillon` ou `rail--planifie`, et un attribut `title` récapitulant source et dernière modification.

- [ ] **Étape 1 : écrire les tests qui échouent**

Ajouter à `backend/test/ui-parts.test.js` :

```js
test('le rail distingue publie, brouillon et planifie', async () => {
  const { rail } = await chargerAdmin('ui.js');
  assert.match(rail({ status: 'published' }), /rail--publie/);
  assert.match(rail({ status: 'draft' }), /rail--brouillon/);
  assert.match(rail({ status: 'scheduled' }), /rail--planifie/);
});

test('le rail lit aussi le statut de publication des projets', async () => {
  const { rail } = await chargerAdmin('ui.js');
  assert.match(rail({ publication_status: 'draft' }), /rail--brouillon/);
});

test('sans statut, le rail considere la fiche publiee', async () => {
  const { rail } = await chargerAdmin('ui.js');
  assert.match(rail({}), /rail--publie/);
});

test('le rail expose la source dans son infobulle', async () => {
  const { rail } = await chargerAdmin('ui.js');
  const html = rail({ status: 'published', source_note: 'Entretien terrain, mars 2026' });
  assert.ok(html.includes('Entretien terrain, mars 2026'));
});

test("le rail signale l absence de source plutot que de la taire", async () => {
  const { rail } = await chargerAdmin('ui.js');
  assert.match(rail({ status: 'published' }), /source non renseignee/i);
});

test("le rail neutralise le contenu fourni par l utilisateur", async () => {
  const { rail } = await chargerAdmin('ui.js');
  const html = rail({ source_note: '"><script>alert(1)</script>' });
  assert.ok(!html.includes('<script>'));
});
```

- [ ] **Étape 2 : lancer les tests et vérifier qu'ils échouent**

```bash
cd backend && node --test "test/ui-parts.test.js"
```

- [ ] **Étape 3 : implémenter `rail` dans `ui.js`**

```js
// Rail de provenance : l'element signature du socle. Il porte l'etat de
// publication, la source de l'information et sa derniere modification.
export function rail(fiche = {}) {
  const statut = fiche.status || fiche.publication_status || 'published';
  const classe = { published: 'publie', draft: 'brouillon', scheduled: 'planifie' }[statut] || 'publie';

  const source = fiche.source_note ? `Source : ${fiche.source_note}` : 'Source non renseignee';
  const date = fiche.updated_at || fiche.created_at;
  const auteur = fiche.author || fiche.actor || fiche.uploaded_by;
  const modif = date ? `Modifie le ${fmtDate(date)}${auteur ? ' par ' + auteur : ''}` : '';

  const infobulle = esc([source, modif].filter(Boolean).join(' — '));
  return `<span class="rail rail--${classe}" title="${infobulle}" aria-label="${infobulle}"></span>`;
}
```

- [ ] **Étape 4 : lancer les tests et vérifier qu'ils passent**

```bash
cd backend && node --test "test/ui-parts.test.js"
```

- [ ] **Étape 5 : afficher le rail dans les tableaux et les formulaires**

Dans `crud.js`, importer `rail` et l'ajouter en tête de chaque ligne. Dans `renderTable()`, remplacer la construction de `body` par :

```js
    const body = slice
      .map((row) => {
        const cells = columns.map((c) => `<td>${c.render ? c.render(row) : esc(row[c.field])}</td>`).join('');
        const extra = rowActions
          .map((a, i) => `<button class="icon-btn ${a.className || ''}" data-extra="${i}" title="${esc(a.label)}">${icon(a.icon)}</button>`)
          .join('');
        const write = canWrite()
          ? `<button class="icon-btn" data-edit title="Modifier">${icon('pencil-simple')}</button>
             <button class="icon-btn danger" data-del title="Supprimer">${icon('trash')}</button>`
          : '';
        return `<tr data-id="${esc(row[idField])}"><td class="col-rail">${rail(row)}</td>${cells}<td class="row-actions">${extra}${write}</td></tr>`;
      })
      .join('');
```

et ajouter `<th class="col-rail"><span class="sr-only">Etat</span></th>` en tête de la ligne d'en-tête.

Dans `openForm()`, envelopper le formulaire : `<div class="forme-avec-rail">${record ? rail(record) : ''}<div class="forme-corps"></div></div>`, le formulaire étant inséré dans `.forme-corps`.

Dans `admin.css` :

```css
.col-rail { width: 10px; padding-left: var(--space-3); padding-right: 0; }
.rail { display: block; width: 3px; min-height: 1.8em; border-radius: var(--radius-full); }
.rail--publie { background: var(--ok); }
.rail--brouillon { background: repeating-linear-gradient(180deg, var(--warn) 0 4px, transparent 4px 8px); }
.rail--planifie { background: repeating-linear-gradient(180deg, var(--data) 0 2px, transparent 2px 6px); }

.forme-avec-rail { display: grid; grid-template-columns: 3px 1fr; gap: var(--space-4); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
```

Le motif tireté et le motif pointillé distinguent les statuts sans dépendre de la teinte.

- [ ] **Étape 6 : commit**

```bash
git add public/admin backend/test/ui-parts.test.js
git commit -m "feat(admin): rail de provenance sur les tableaux et les formulaires"
```

---

## Tâche 7 : barre latérale rétractable

**Fichiers :**
- Modifier : `public/admin/js/theme.js`, `public/admin/js/app.js`, `public/admin/css/admin.css`, `public/admin/index.html`
- Modifier : `backend/test/ui-parts.test.js`

**Interfaces :**
- Produit : `barreInitiale(stocke)` → `'ouverte' | 'repliee'` ; `appliquerBarre(etat)`. Clé de stockage `cocpeh_admin_barre`.

- [ ] **Étape 1 : écrire le test qui échoue**

```js
test('la barre laterale est ouverte par defaut et memorise son etat', async () => {
  const { barreInitiale } = await chargerAdmin('theme.js');
  assert.strictEqual(barreInitiale(null), 'ouverte');
  assert.strictEqual(barreInitiale('repliee'), 'repliee');
  assert.strictEqual(barreInitiale('n importe quoi'), 'ouverte');
});
```

- [ ] **Étape 2 : lancer le test et vérifier qu'il échoue**

```bash
cd backend && node --test "test/ui-parts.test.js"
```

- [ ] **Étape 3 : implémenter dans `theme.js`**

```js
const CLE_BARRE = 'cocpeh_admin_barre';
const ETATS_BARRE = ['ouverte', 'repliee'];

export function barreInitiale(stocke) {
  return ETATS_BARRE.includes(stocke) ? stocke : 'ouverte';
}

export function appliquerBarre(etat) {
  document.documentElement.dataset.sidebar = etat;
  localStorage.setItem(CLE_BARRE, etat);
}
```

- [ ] **Étape 4 : lancer le test et vérifier qu'il passe**

```bash
cd backend && node --test "test/ui-parts.test.js"
```

- [ ] **Étape 5 : brancher le bouton et styler**

Dans `index.html`, ajouter dans l'en-tête : `<button class="btn-ghost" id="bascule-barre" title="Replier la navigation"></button>`.

Dans `app.js`, à l'intérieur de `brancherApparence()` :

```js
  const barre = document.getElementById('bascule-barre');
  barre.innerHTML = icon('sidebar', { titre: 'Replier la navigation' });
  barre.onclick = () => appliquerBarre(
    document.documentElement.dataset.sidebar === 'repliee' ? 'ouverte' : 'repliee'
  );
```

Ajouter `appliquerBarre(barreInitiale(localStorage.getItem('cocpeh_admin_barre')));` dans `initialiserApparence()`.

Dans `admin.css` :

```css
[data-sidebar="repliee"] .layout { grid-template-columns: 64px 1fr; }
[data-sidebar="repliee"] .nav-link span,
[data-sidebar="repliee"] .nav-group-title { display: none; }
[data-sidebar="repliee"] .nav-link { justify-content: center; }
```

Réserver la place de la future palette de commandes, sans la rendre active :

```html
<button class="palette-indice" id="palette-commandes" disabled title="Palette de commandes — disponible prochainement">
  Rechercher… <kbd>Ctrl</kbd><kbd>K</kbd>
</button>
```

```css
.palette-indice { background: var(--surface-sunken); border: 1px solid var(--border); color: var(--text-muted); padding: var(--space-2) var(--space-4); border-radius: var(--radius-full); font-size: var(--text-sm); cursor: not-allowed; }
.palette-indice kbd { background: var(--surface-raised); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 0 4px; margin-left: 2px; font-size: var(--text-xs); }
```

- [ ] **Étape 6 : commit**

```bash
git add public/admin backend/test/ui-parts.test.js
git commit -m "feat(admin): barre laterale repliable et place reservee a la palette"
```

---

## Tâche 8 : chargement différé de Leaflet et Chart.js

**Fichiers :**
- Créer : `public/js/lazy.js`
- Modifier : `public/index.html`, `public/pages/projects.html`, `public/pages/impact.html`
- Modifier : `backend/test/design.test.js`

**Interfaces :**
- Produit : `chargerScript(url)` → `Promise` résolue quand le script est prêt, mémoïsée par URL ; `auPremierRegard(element, rappel)` → déclenche `rappel` la première fois que `element` entre dans la fenêtre.

- [ ] **Étape 1 : écrire le test qui échoue**

Ajouter à `backend/test/design.test.js` :

```js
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
```

- [ ] **Étape 2 : lancer le test et vérifier qu'il échoue**

```bash
cd backend && node --test "test/design.test.js"
```

Attendu : ÉCHEC listant les trois pages.

- [ ] **Étape 3 : écrire `public/js/lazy.js`**

```js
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
    chargerStyle('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
    await chargerScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
    rappel();
  });
}

export function chargerGraphiques(element, rappel) {
  auPremierRegard(element, async () => {
    await chargerScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.2/dist/chart.umd.min.js');
    rappel();
  });
}
```

- [ ] **Étape 4 : brancher les trois pages**

Dans `public/index.html` et `public/pages/projects.html` : supprimer les balises `<link>` Leaflet CSS et `<script>` Leaflet JS, puis, dans le script d'initialisation de la carte, remplacer l'appel direct par :

```html
<script type="module">
  import { chargerCarte } from '/js/lazy.js';
  chargerCarte(document.getElementById('map'), () => initialiserCarte());
</script>
```

`initialiserCarte()` étant la fonction existante qui construit la carte — l'extraire du code actuel sans en changer le contenu.

Dans `public/pages/impact.html` : supprimer la balise `<script>` Chart.js, puis :

```html
<script type="module">
  import { chargerGraphiques } from '/js/lazy.js';
  chargerGraphiques(document.querySelector('.charts-grid'), () => construireGraphiques());
</script>
```

- [ ] **Étape 5 : lancer le test et vérifier qu'il passe, puis contrôler à l'écran**

```bash
cd backend && npm test
```

Puis démarrer le serveur et vérifier dans l'onglet Réseau du navigateur que `leaflet.js` n'apparaît qu'après défilement jusqu'à la carte.

- [ ] **Étape 6 : commit**

```bash
git add public/js/lazy.js public/index.html public/pages backend/test/design.test.js
git commit -m "perf: Leaflet et Chart.js charges seulement quand ils deviennent visibles"
```

---

## Tâche 9 : passe finale et documentation

**Fichiers :**
- Modifier : `DEPLOYMENT.md`
- Modifier : `public/admin/index.html` (métadonnées de thème)

- [ ] **Étape 1 : lancer la suite complète**

```bash
cd backend && npm test && npm run check
```

Attendu : tous les tests verts, y compris les 42 d'origine.

- [ ] **Étape 2 : vérifier les deux thèmes à l'écran**

Démarrer le serveur, ouvrir `/admin/`, basculer clair/sombre et parcourir : tableau de bord, une vue CRUD, un formulaire d'édition, la médiathèque, la sécurité. Vérifier les trois densités et la barre repliée. Contrôler que le focus clavier reste visible partout (parcours à la touche Tab).

- [ ] **Étape 3 : mesurer le gain**

```bash
cd backend && node -e "
const fs=require('fs');
const p=require('path');
const police=fs.statSync('../public/fonts/bricolage-var.woff2').size/1024;
console.log('Police auto-hebergee :', police.toFixed(1), 'Ko (avant : 188 Ko de polices tierces)');
"
```

Reporter le chiffre obtenu à l'étape 4.

- [ ] **Étape 4 : documenter dans `DEPLOYMENT.md`**

Ajouter une section avant « Points de vigilance » :

```markdown
## Socle visuel

Les couleurs, espacements, rayons et échelles typographiques vivent dans
`public/css/tokens.css`, importé par le site public et par l'administration.
Deux couches : des primitives (la palette brute) et des rôles sémantiques
(`--surface`, `--text`, `--action`…). Les thèmes clair et sombre sont deux
remappages des mêmes rôles, pas deux feuilles de style.

**Ne jamais écrire une couleur en dur dans un composant** : un test
(`backend/test/design.test.js`) échoue si une valeur hexadécimale apparaît
hors de `tokens.css`.

La police de titres est auto-hébergée dans `public/fonts/`. Pour la
régénérer après une mise à jour : `bash tools/build-font.sh` (nécessite
`python -m pip install fonttools brotli`). Le budget est de 40 Ko ; un test
échoue au-delà.

Les icônes viennent du sprite `public/admin/icons.svg` via `icon('nom')`.
Ajouter une icône : un `<symbol id="i-nom">` dans le sprite, puis le nom
dans `NOMS_ICONES`.
```

- [ ] **Étape 5 : commit**

```bash
git add DEPLOYMENT.md public/admin/index.html
git commit -m "docs: socle visuel, budget de police et regles d icones"
```

---

## Auto-relecture du plan

**Couverture de la spec :**

| Exigence de la spec | Tâche |
|---|---|
| Fichier de tokens, deux couches | 1 |
| Échelles espacement / rayon / ombre | 1 |
| Thèmes clair et sombre, contraste AA | 1, 4 |
| Statuts non dépendants de la couleur seule | 6 (motifs tireté et pointillé) |
| Thème clair par défaut, bascule mémorisée | 4 |
| Police auto-hébergée ≤ 40 Ko | 2 |
| Corps en pile système | 2 |
| Icônes en sprite local | 3 |
| Chargement différé de Chart.js et Leaflet | 8 |
| Repli si la police n'arrive pas | 2 (`font-display: swap`) |
| Rail de provenance | 6 |
| Trois densités | 4 |
| Barre latérale rétractable | 7 |
| Place réservée à `Ctrl+K` | 7 |
| Squelettes, vide, erreur, hors ligne | 5 |
| 42 tests backend toujours verts | 4 (étape 7), 9 |

Aucune exigence sans tâche.

**Cohérence des noms :** `icon()` et `NOMS_ICONES` (tâche 3) sont réutilisés tels quels en 4, 6 et 7. `appliquerTheme`, `appliquerDensite`, `appliquerBarre`, `themeInitial`, `densiteInitiale`, `barreInitiale` sont définis en 4 et 7 et appelés sous ces noms exacts. `squelette`, `etatErreur`, `messageReseau` (tâche 5) sont consommés en 5 et 6. `rail()` (tâche 6) est appelé dans `crud.js` avec la même signature.

**Ordre des tâches :** les tokens en premier parce que tout en dérive ; la police avant les icônes parce qu'elle porte le plus gros gain de poids ; le rail après les états d'interface parce qu'il réutilise `esc` et `fmtDate` du même module ; le chargement différé en avant-dernier parce qu'il touche le site public, dont la refonte appartient au projet C.
