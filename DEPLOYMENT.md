# Guide de déploiement — COCPEH

## Architecture

| Élément | Où | Détail |
|---|---|---|
| Site public | Vercel | fichiers statiques de `public/`, servis par le CDN |
| API + admin | Vercel (fonction) | `api/index.js` charge l'app Express de `backend/` |
| Base de données | Supabase (Postgres) | source de vérité en production |
| Fichiers | Supabase Storage | bucket public `site-media` |
| Domaine | Dynadot | `cocpehaiti.org`, enregistrements DNS pointés vers Vercel |

**Pourquoi Supabase et pas SQLite en production :** le système de fichiers d'une fonction Vercel est éphémère. Une base SQLite (dans `/tmp`) y repart de zéro à chaque nouvelle instance. SQLite reste le mode de développement local, où c'est un confort.

## Déployer sur Vercel

Projet Vercel : `cocephaiti`. Le dossier est lié par `.vercel/project.json` (non versionné).

```powershell
vercel deploy --prod
```

- `vercel.json` envoie `/api/*` et `/sitemap.xml` vers la fonction `api/index.js` ; tout le reste est servi depuis `public/`.
- `api/index.js` rejoue la migration des zones de contenu au démarrage de chaque instance (idempotente).
- `.vercelignore` exclut `mingit/`, les archives et les bases locales de l'envoi.
- Node est fixé en 22.x dans `package.json` (binaires précompilés de `better-sqlite3`).
- Sur Windows, `vercel link` peut échouer (EPERM sur des liens symboliques) : créer le projet avec `vercel project add <nom>` puis écrire `.vercel/project.json` à la main.

Variables de production sur Vercel : `NODE_ENV`, `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `PUBLIC_SITE_URL`, `ALLOWED_ORIGINS`, `ADMIN_ALLOWED_ORIGINS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`. Sans Supabase : `SQLITE_DB_PATH=/tmp/cocpeh.db` (données non conservées).

DNS chez Dynadot pour `cocpehaiti.org` : deux enregistrements A sur `@` (`216.198.79.1`, `64.29.17.1`) et un CNAME `www` vers la cible indiquée par `vercel domains verify www.cocpehaiti.org`.

## Lancer en local

```powershell
cd backend
npm install
$env:ADMIN_USERNAME="owner"
$env:ADMIN_PASSWORD="ChangeMeLocal2026!"
npm start
```

- Site : `http://localhost:3001/`
- Administration : `http://localhost:3001/admin/`

Sans `SUPABASE_URL` ni `SUPABASE_SERVICE_ROLE_KEY`, le serveur bascule automatiquement sur SQLite (`backend/db/data.db`). `GET /api/health` indique la source active.

## Tests

```bash
cd backend
npm test      # 72 tests : authentification, dépôt de données, reçus, API, socle visuel
npm run check # vérification syntaxique
```

Les tests utilisent une base SQLite temporaire et un port libre ; ils ne touchent jamais aux données réelles.

## Configuration Supabase

1. Créer un projet Supabase.
2. Exécuter `backend/db/supabase_schema.sql` dans l'éditeur SQL.
3. Créer un bucket de stockage **public** nommé `site-media`.
4. Reporter l'URL du projet et la clé `service_role` dans les variables Render.
5. Définir `ADMIN_USERNAME` et `ADMIN_PASSWORD` **avant** le premier démarrage : le compte propriétaire est créé à ce moment-là.

## API sur Render

`render.yaml` sert de plan de service. Sinon, manuellement :

- Répertoire racine : `backend`
- Build : `npm ci`
- Démarrage : `npm start`
- Point de santé : `/api/health`

Variables obligatoires en production : `NODE_ENV`, `JWT_SECRET`, `PUBLIC_SITE_URL`, `ALLOWED_ORIGINS`, `ADMIN_ALLOWED_ORIGINS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`.

Liste complète et commentée : `backend/.env.example`.

> Sans `JWT_SECRET`, le démarrage en production échoue volontairement. C'est un garde-fou, pas un bug.

## Frontend sur Vercel

Déployer la racine du dépôt. Les fichiers statiques sont dans `public/`.

Dans `vercel.json`, faire pointer `/api/:path*` vers le domaine Render réel :

```json
{ "source": "/api/:path*", "destination": "https://api.cocpeh.org/api/:path*" }
```

## L'administration

Accès : `/admin/`. Interface en modules ES, aucune étape de build.

### Sections

| Groupe | Sections |
|---|---|
| Pilotage | Tableau de bord (indicateurs + activité récente) |
| Contenus | Blocs de page, actualités, projets, chiffres d'impact, médiathèque |
| Organisation | Équipe, partenaires, témoignages, rapports |
| Communauté | Messages reçus, bénévoles, abonnés newsletter |
| Administration | Finances, sécurité, journal d'audit |

Chaque section liste, recherche, trie, pagine et exporte en CSV. Tout contenu éditorial existe en français, anglais et créole, avec un statut publié/brouillon : un brouillon n'apparaît jamais sur le site public.

### Rôles

| Rôle | Peut |
|---|---|
| `viewer` | consulter le tableau de bord, les messages, les bénévoles |
| `treasurer` | + finances, paramètres, reçus, réconciliation |
| `editor` | + tous les contenus et la médiathèque |
| `owner` | + comptes administrateurs et journal d'audit |

Un administrateur ne peut ni supprimer ni rétrograder son propre compte : c'est ce qui garantit qu'il reste toujours au moins un propriétaire.

### Double authentification

Dans **Sécurité**, « Activer la 2FA » affiche un QR code à scanner (Google Authenticator, Authy, 1Password), puis 10 codes de secours à usage unique. Ces codes fonctionnent à la place du code à 6 chiffres en cas de perte du téléphone.

« Déconnecter toutes mes sessions » invalide immédiatement tous les jetons existants du compte, y compris ceux volés.

## Ajouter une nouvelle section à l'administration

Le coût d'une entité supplémentaire est volontairement bas :

1. Ajouter la table dans `backend/db/database.js` (et dans `supabase_schema.sql`).
2. Décrire l'entité dans `ENTITY_SPECS` (`backend/db/repository.js`) — les quatre routes REST sont générées automatiquement dans `routes/admin.js`.
3. Créer la vue avec `createCrudView` dans `public/admin/js/views/`, puis l'enregistrer dans le tableau `NAV` de `public/admin/js/app.js`.

Recherche, tri, pagination, export CSV et formulaire trilingue viennent avec la fabrique, sans code supplémentaire.

## Paiements

Les dons Stripe passent par Checkout Sessions quand `STRIPE_SECRET_KEY` est défini ; un don ne devient `paid` qu'après confirmation par le webhook. Même principe côté PayPal.

Sans clés de paiement, les dons sont enregistrés en `pending` et l'interface le dit clairement.

Pour les dons hors plateforme (virement, MonCash), le trésorier utilise le bouton de réconciliation dans **Finances** : le changement de statut et la note sont tracés dans le journal d'audit.

### Reçus

Chaque don a un reçu numéroté (`COCPEH-<année>-<id>`), consultable et imprimable depuis Finances. L'envoi par courriel n'est actif que si les variables `SMTP_*` sont renseignées ; sinon l'interface indique pourquoi l'envoi n'a pas eu lieu.

## Référencement

- `robots.txt` bloque `/admin/` et `/api/`.
- `/sitemap.xml` est généré à la volée : pages statiques + actualités et projets publiés.
- Chaque page porte ses balises Open Graph et Twitter ; l'accueil embarque les données structurées `schema.org/NGO`.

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

## Contenu par blocs

Les zones de contenu éditorial des pages publiques (`data-cms-zone` dans
le HTML) sont pilotées depuis l'admin, section **Pages (blocs)**. Chaque
zone contient une liste ordonnée de blocs (texte, image, image avec
légende, citation), réordonnables par glisser-déposer.

Un brouillon n'apparaît jamais sur le site public sauf avec `?apercu=1`
dans l'URL de la page — ce mode affiche un bandeau et sert aussi de
prévisualisation avant publication.

Pour ajouter une nouvelle zone à une page : placer
`<div data-cms-zone="nom.zone"></div>` à l'endroit voulu dans le HTML,
la zone apparaît automatiquement dans l'admin dès qu'un premier bloc y
est créé (aucune configuration serveur nécessaire).

Les éléments fonctionnels (carte interactive, formulaire de dons,
filtres de projets) ne font pas partie de ce système et restent codés
en dur.

**Important** : les 8 zones d'introduction migrées ne s'affichent qu'après avoir exécuté
`node tools/migrate-content-zones.js` une fois contre la base cible (SQLite local ou
Supabase en production). Sans cette étape, la zone est simplement vide — pas d'erreur
visible, donc facile à manquer. À exécuter juste après le premier déploiement de cette
fonctionnalité, et avant que le trafic public n'atteigne le site.

## Points de vigilance

- Le dossier `mingit/`, `mingit2/` et leurs archives (~240 Mo) sont ignorés par Git mais occupent le disque local : ils peuvent être supprimés manuellement s'ils ne servent plus.
- Les sections publiques pilotées par l'admin (équipe, partenaires, témoignages, rapports, impact) **disparaissent tant qu'aucune fiche n'est publiée**. C'est volontaire : mieux vaut une section absente qu'un contenu inventé sur le site d'une ONG.
