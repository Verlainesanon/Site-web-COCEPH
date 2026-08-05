# CMS par blocs — conception

**Date** : 5 août 2026
**Périmètre** : zones de contenu éditorial des 8 pages publiques (texte, images, citations). Exclus explicitement : carte interactive, formulaire de dons, filtres de projets, tout élément fonctionnel — ceux-ci restent codés en dur.

## Constat de départ

`site_content` existe déjà : clé unique, contenu FR/EN/HT, image optionnelle, statut publié/brouillon, injecté dans le HTML via `data-i18n` (texte) et `data-cms-img` (image), chargé par `loadCMSContent()` dans `main.js`. C'est un système à **clé fixe** : une clé correspond à un emplacement figé dans le HTML, on ne peut ni en ajouter, ni en retirer, ni les réordonner sans toucher au code.

Décision : étendre ce système plutôt qu'en construire un séparé. Moins de code neuf, réutilise la vue admin « Contenus » déjà connue, cohérent avec la demande de simplicité de l'utilisateur.

## Architecture

**Schéma** : `site_content` gagne deux colonnes — `zone` (ex: `accueil.hero`, `about.mission`) et `sort_order` (entier). La colonne `key` reste la clé primaire d'édition individuelle, mais devient secondaire au regroupement par zone : plusieurs lignes peuvent partager une `zone`, ordonnées par `sort_order`.

**Types de blocs** (colonne `block_type`, nouvelle) : tous partagent la même table `site_content`, pas de sous-tables. Champs utilisés par type (les colonnes existantes `content_fr/en/ht`, `image_url`, `image_data` sont réutilisées selon le type) :

| Type | Champs utilisés | Signification |
|---|---|---|
| `texte` | `content_fr/en/ht`, `niveau` | titre ou paragraphe (`niveau` : nouvelle colonne, valeurs `titre` ou `paragraphe`) |
| `image` | `image_url`, `image_data` | image seule |
| `image_legende` | `image_url`, `image_data`, `content_fr/en/ht` | image + légende trilingue |
| `citation` | `content_fr/en/ht`, `source_note` | citation (contenu) + attribution (`source_note`, déjà existant) |

**Rendu côté public** : chaque page porte des zones marquées `<div data-cms-zone="nom.zone"></div>`. Un script (`public/js/blocks.js`, sur le modèle de `collections.js` déjà existant) récupère `/api/content/zones/:zone`, trie par `sort_order`, rend chaque bloc selon son `block_type`, et injecte le tout dans le conteneur. Une zone sans bloc publié reste vide — pas de placeholder, pas d'erreur visible.

**Aperçu** : `?apercu=1` dans l'URL fait que le script de rendu inclut aussi les blocs `draft` de la zone, avec un badge visuel discret indiquant le mode aperçu. Sans ce paramètre, seuls les blocs `published` s'affichent. Pas de vue de prévisualisation séparée à maintenir.

## Interface admin

Nouvelle sous-section dans la vue **Contenus** existante : liste des zones connues par page. Cliquer une zone ouvre son éditeur :

- Liste verticale des blocs de la zone, dans l'ordre, avec poignée de glisser-déposer
- Chaque ligne : aperçu réduit (texte tronqué ou miniature), type, statut (rail de provenance déjà existant), boutons modifier/supprimer
- « Ajouter un bloc » → choix du type → formulaire trilingue (réutilise `buildForm` existant, un descripteur de champs par type)
- Glisser-déposer sauvegarde immédiatement le nouvel ordre (`PUT /api/admin/content/zones/:zone/order` avec la liste des identifiants dans le nouvel ordre)
- Bouton « Voir sur le site » ouvre la page publique réelle avec `?apercu=1`

## Gestion des erreurs

- Zone vide → invisible sur le site public, aucun espace réservé
- Suppression → confirmation (comportement standard déjà en place ailleurs dans l'admin), les blocs suivants se décalent automatiquement
- Image de bloc manquante ou supprimée → le bloc entier ne s'affiche pas, plutôt que de casser la mise en page avec une image cassée
- Contenu utilisateur (texte, légende, citation) toujours échappé au rendu — même discipline que le reste du site

## Migration des pages existantes

Les 8 pages HTML gardent leur structure actuelle. Seules les zones de contenu éditorial identifiées reçoivent un `data-cms-zone`, et leur contenu HTML statique actuel devient les premiers blocs migrés en base — un script de migration ponctuel, pas une réécriture des pages. Le rendu visuel avant/après doit être identique.

## Tests

- Rendu de chaque type de bloc isolément : texte échappé (test XSS), image absente gérée sans casser la mise en page, citation avec/sans attribution
- Réordonnancement : l'ordre persiste côté backend et se relit dans le bon ordre
- Zone vide : ne produit aucun HTML injecté
- Mode aperçu : un bloc `draft` apparaît avec `?apercu=1`, disparaît sans
- Une page migrée testée visuellement pour confirmer l'absence de régression

## Critères de réussite

1. Une zone de contenu peut recevoir un bloc supplémentaire depuis l'admin sans toucher au code.
2. L'ordre des blocs d'une zone se modifie par glisser-déposer et persiste.
3. Un brouillon n'apparaît jamais sur le site public sans `?apercu=1`.
4. Les éléments fonctionnels (carte, formulaire de dons, filtres) sont inchangés.
5. Les 8 pages migrées sont visuellement identiques à avant migration.
6. Aucune régression sur les 72 tests backend existants.
