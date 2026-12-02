# Synchronisation locale Tritonis

Ce document decrit l'export public et l'import local de Tritonis Shop et Tritonis Motors. Les fichiers JSON restent dans `data/`, ignores par Git.

## Schemas

Les modeles compares sont identiques entre le depot de production inspecte et le schema d'ingenierie :

- TritonisShopCategory, TritonisShopProduct, TritonisShopProductImage, TritonisShopAnnouncement
- Vehicle, Article, Testimonial

Les enumerations BusinessUnit, VehicleChannel, VehicleStatus, ArticleCategory et ArticleStatus coincident. Aucune migration n'a ete faite.

## Export boutique

Fichier : `data/tritonis-shop-export.json`

Collections : `categories`, `products`, `productImages`, `announcements`.

Filtres : lignes `isActive`. Les parents inactifs d'une categorie active seraient inclus pour respecter la cle etrangere. Aucun parent inactif n'a ete necessaire.

Champs publics : identifiants, slugs, textes localises, prix, devise, origine, specifications, stock, URL d'image, ordre. Les clients, paniers, commandes et mots de passe sont exclus.

Images : URL HTTPS sans parametre, hote Blob public ou chemin local. Aucune image n'est telechargee.

Resultat de cet export : 18 categories, 16 produits, 18 images, 4 annonces. Les identifiants produits sont ceux deja publies en production (`ts-...`). Ce sont les fiches publiques actuelles, pas un nouveau jeu invente localement.

## Export Motors

Fichier : `data/tritonis-motors-export.json`

Vehicules : `businessUnit = TRADING`, `channel = PUBLIC`.

- neuf : AVAILABLE, SOLD_OUT, INCOMING
- occasion : AVAILABLE, SOLD

Exclus : VIN, chassis, immatriculation, pricingInfo, userId, versionId, descriptionIA. `versionId` est force a null. Les photos objet sont reduites a des URL publiques, image principale d'abord.

Articles : `status = PUBLISHED` et `businessUnit = TRADING`. Brouillons exclus. Le compteur de vues n'est pas exporte.

Temoignages : `isActive` et `businessUnit = TRADING`.

Resultat : 16 vehicules neufs disponibles, 0 occasion, 5 articles, 3 temoignages. Aucun enregistrement public n'a ete ecarte. Les 16 vehicules ont un prix en base mais `showPrices` est faux : le site affiche donc « Prix sur devis ».

## Import

Commandes, depuis l'espace d'ingenierie :

```
npm run tritonis:shop:import -- --file data/tritonis-shop-export.json
npm run tritonis:motors:import -- --file data/tritonis-motors-export.json
```

Sans `--confirm`, la commande valide le fichier et n'ouvre pas MySQL.

Avec `--confirm`, `DATABASE_URL` doit viser `fyp_engineering` sur `mysql:3306` ou `127.0.0.1:3307`, utilisateur `fyp_engineering`. Depuis l'hote Windows, le port publie `127.0.0.1:3307` rejoint le meme conteneur. Le fichier `.env.docker` n'est pas modifie.

L'import cree les lignes absentes et ignore celles qui existent deja. Il ne met pas a jour et ne supprime pas. Un identifiant deja pris par une autre activite interrompt la transaction. Les tables Amen ne sont pas ecrites.

Ordre boutique : categories parents puis enfants, produits, images, annonces.
Ordre Motors : vehicules, articles, temoignages.

Validation de cet export : 0 erreur. Premier import : toutes les lignes creees. Second import : toutes ignorees.

## Repeter plus tard

1. Refaire un export lecture seule avec les memes filtres.
2. Lancer la simulation.
3. Lancer `--confirm`.

Les fiches deja presentes restent inchangees. Une fiche disparue de la production n'est pas retiree localement : la suppression automatique est volontairement absente. Pour retirer une fiche, il faut une decision separee. Pour prendre en compte une modification de production, il faut une strategie d'ecrasement separee ; elle n'est pas active.

Ne pas lancer `seed-tritonis-shop`, `seed-tritonis-shop-blob-images` ni `seed-minipc-gallery`.

## Verification

Les pages locales `shop.tritonis.localhost`, la categorie electronique, une fiche produit, `/trading`, la liste neuf, une fiche vehicule et les actualites affichent le contenu importe. Les photos passent par les URL Blob publiques. Amen Shop reste sur son catalogue deja importe. Le volume MySQL n'a pas ete recree.