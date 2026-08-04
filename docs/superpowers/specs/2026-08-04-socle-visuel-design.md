# Socle visuel COCPEH — conception

**Date** : 4 août 2026
**Périmètre** : projet A sur trois. Socle de tokens partagé + habillage de l'administration.
**Hors périmètre** : projet B (fonctions de l'admin), projet C (refonte du site public).

## Contrainte directrice

La connexion internet des utilisateurs est irrégulière. Cette contrainte n'est pas une note de bas de page : elle décide du design. La vitesse d'affichage prime sur la richesse visuelle, et le comportement en cas de coupure fait partie de l'interface, pas de la gestion d'erreur.

Choix retenu pour les coupures : **filet de sécurité**. La saisie en cours est conservée localement ; au retour du réseau, l'interface signale le brouillon non envoyé et l'utilisateur déclenche le renvoi. Pas de synchronisation automatique : une synchronisation qui échoue en silence sur une liaison instable fait plus de dégâts qu'un bouton à recliquer. (Implémentation au projet B ; le projet A prévoit la place de la bannière et de l'indicateur d'état.)

## Direction visuelle

Retenue : **« La preuve »**. La singularité du projet est que chaque chiffre, témoignage et projet porte sa source. On en fait un dispositif structurel visible plutôt qu'une mention en petits caractères.

Écartées :
- « Le terrain » (photos plein cadre, couleurs saturées) — la plus lourde à charger, donc en conflit direct avec la contrainte, et le registre le plus courant chez les ONG.
- « L'institution » (sobre, dense, registre bailleur) — crédible mais froide ; elle efface la dimension humaine du projet.

## 1. Système de tokens

Fichier unique `public/css/tokens.css`, importé par `public/css/design-system.css` et `public/admin/css/admin.css`.

**Deux couches.** Les primitives portent la palette brute et ne sont jamais référencées par un composant. Les tokens sémantiques portent des rôles (`--surface`, `--surface-raised`, `--text`, `--text-muted`, `--border`, `--action`, `--action-fg`, `--data`, `--danger`, `--warn`, `--ok`, `--focus`). Les composants ne connaissent que les rôles.

Conséquence : le thème clair et le thème sombre sont deux remappages des mêmes rôles, pas deux feuilles de style.

**Échelles non chromatiques.** Les espacements, rayons de bordure et ombres rejoignent `tokens.css`. Ils existent aujourd'hui en double, avec des valeurs divergentes entre le site public (`--space-xs` à `--space-3xl`, `--radius-sm` à `--radius-lg`) et l'administration (`--radius`, `--radius-sm`, valeurs en dur). Une seule échelle pour les deux surfaces.

**Palette.** Celle du drapeau haïtien, déjà en place sur le site public, resserrée dans ses rôles :

| Famille | Rôle |
|---|---|
| Vert forêt (`#1B4D3E` et dérivés) | couleur principale, actions |
| Bleu Haïti (`#004D99` et dérivés) | données, liens, information |
| Rouge Haïti (`#E63946` et dérivés) | don, alerte, destruction |
| Neutres teintés vert | surfaces, textes, bordures |

Le turquoise `#2EC4B6` de l'administration disparaît : il n'appartient pas à l'identité COCPEH. Les surfaces sombres de l'admin passent du bleu-ardoise au vert très sombre, ce qui rattache visuellement l'admin au site public.

**Rôles par thème :**

| Rôle | Thème clair | Thème sombre |
|---|---|---|
| Fond de page | ivoire légèrement verdi | vert quasi noir |
| Surface de carte | blanc | vert forêt très sombre |
| Texte principal | charbon | ivoire |
| Action | vert forêt | vert clair |
| Données, liens | bleu Haïti | bleu clair |
| Alerte, don | rouge Haïti | rouge clair |

**Accessibilité.** Contraste AA minimum sur tous les couples texte/fond. Aucun statut ne repose sur la couleur seule : un brouillon a un contour tireté, un contenu publié un contour plein. Le focus clavier est visible partout, sur les deux thèmes.

**Défaut de l'administration : thème clair**, bascule mémorisée dans le stockage local. Le thème sombre reste disponible.

## 2. Typographie et budget de chargement

**Mesures de l'existant** (relevées le 4 août 2026) :

| Ressource | Poids | Origine |
|---|---|---|
| Polices Google (Montserrat 7 graisses + Open Sans 5) | 188 Ko, 4 fichiers latin | domaine externe |
| Chart.js (page Impact) | 201 Ko | CDN |
| Leaflet (accueil, projets) | 158 Ko | CDN |
| Phosphor (icônes) | 7 Ko de CSS, polices à la demande | CDN |

**Cible :**

- **Titres** : *Bricolage Grotesque* variable, auto-hébergée. Chaîne de préparation vérifiée le 4 août 2026 : sous-ensemble latin brut 75 Ko → réduction au jeu français/créole 65 Ko → axe optique figé à 32, graisse laissée variable de 200 à 800 → **33 Ko**. Une seule fabrique tous les styles de titres.
- **Corps et interface** : pile système, zéro octet téléchargé (`-apple-system, "Segoe UI", Roboto, sans-serif`). Le texte est lisible immédiatement, y compris hors ligne.
- **Icônes** : sprite SVG intégré, limité aux icônes réellement utilisées.
- **Chart.js et Leaflet** : chargés à la demande, seulement sur les pages concernées et seulement quand l'élément entre dans la fenêtre.

Bilan attendu : de ~190 Ko bloquants à ~33 Ko, texte lisible sans attendre.

**Si la police n'arrive pas.** Chargement en `font-display: swap` avec repli sur la pile système : sur une connexion coupée, la page reste entièrement lisible dans la police du système, les titres changeant d'apparence si le fichier finit par arriver. La mise en page est calibrée pour que ce basculement ne décale pas le contenu de façon perceptible.

**Navigateurs cibles.** Deux dernières versions de Chrome, Firefox, Edge et Safari, plus Chrome et Safari mobiles. Cela autorise les polices variables, les propriétés personnalisées et `prefers-color-scheme`. Aucune fonctionnalité récemment arrivée (`:has()`, requêtes de conteneur) n'est utilisée comme support d'une fonction essentielle : elles ne servent qu'à des améliorations facultatives.

**Arbitrage assumé** : pas de police de corps sur mesure. La personnalité vient du traitement — fort contraste de graisse, interlignage serré sur les titres, surtitres en capitales très espacées, corps de texte neutre et aéré.

**Échelle typographique** : une seule progression, définie en tokens, partagée par les deux surfaces.

## 3. Élément signature — le rail de provenance

Un trait vertical de 3 px le long du bord gauche de chaque bloc de contenu, porteur de trois informations lisibles sans clic :

- **État** — plein (publié), tireté (brouillon), pointillé (planifié)
- **Source** — le champ `source_note` déjà présent sur chaque entité
- **Dernière modification** — auteur et date

Déclinaisons :
- **Administration** : colonne de tête dans les tableaux, bande le long des formulaires d'édition.
- **Site public** (projet C) : note discrète sous les données chiffrées et les témoignages.

C'est le seul élément signature. Cartes, tableaux et boutons restent délibérément sobres.

## 4. Coquille de l'administration

- **Trois densités** (confortable, normal, compact), mémorisées. Un tableau de 200 abonnés ne se lit pas comme une fiche d'équipe.
- **Barre latérale rétractable** en colonne d'icônes, état mémorisé.
- **Place réservée à la palette de commandes** (`Ctrl+K`), inactive au projet A, implémentée au projet B.
- **Grille de contenu** stable entre les vues : même gouttière, même largeur maximale, mêmes marges verticales.

## 5. États d'interface

Sur une connexion instable, ce sont les écrans les plus fréquents. Ils sont conçus, pas subis.

- **Chargement** : squelettes reprenant la forme du contenu attendu (lignes de tableau, cartes), pas un mot « Chargement ».
- **Vide** : une phrase qui dit quoi faire, et le bouton pour le faire.
- **Erreur** : ce qui a échoué et l'action de reprise. Jamais « Erreur API ».
- **Connexion perdue** : bandeau non bloquant, persistant tant que le réseau est absent, qui disparaît seul au retour.

## Périmètre du projet A

**Inclus** : `tokens.css`, thèmes clair et sombre, typographie et auto-hébergement de la police, sprite SVG, chargement différé de Chart.js et Leaflet, rail de provenance dans l'admin, coquille (densités, barre rétractable), états d'interface, application à toutes les vues existantes de l'admin.

**Exclus** : palette de commandes fonctionnelle, raccourcis clavier, édition en ligne, brouillon automatique, éditeur de texte riche, planification, corbeille, notifications, graphiques du tableau de bord, refonte du site public. Le site public reçoit `tokens.css` et le chargement différé, mais sa refonte visuelle reste au projet C.

## Critères de réussite

1. Aucune valeur hexadécimale littérale hors de `tokens.css` dans les feuilles de style et les vues de l'administration — vérifiable par recherche de motif.
2. Les thèmes clair et sombre passent tous deux le contraste AA.
3. Aucune police servie par un tiers ; poids de police ≤ 40 Ko.
4. Chart.js et Leaflet absents du chargement initial des pages qui ne les affichent pas immédiatement.
5. Les 42 tests du backend restent verts.
6. Chaque vue de l'admin possède ses quatre états : chargement, vide, erreur, contenu.
7. Le rail de provenance est présent dans les tableaux et les formulaires de l'admin.
