# Import local du catalogue public

Ce document decrit un export assaini du catalogue public Amen Shop et Amen Cars, puis son import dans la base locale `fyp_engineering`. Il ne decrit aucune connexion a la production.

La base locale contient deja le schema Prisma. Les tables du catalogue sont vides. Ce mecanisme n'ecrit rien tant que la commande n'est pas lancee avec `--confirm`.

## Format JSON

Le fichier a cinq collections :

- `categories` : `AmenShopCategory`
- `products` : `AmenShopProduct`
- `productImages` : `ShopProductImage`
- `announcements` : `AmenShopAnnouncement`, facultative
- `vehicles` : `Vehicle`

Toute autre collection est refusee.

### Categories

Obligatoire : `slug` (unique), `icon`, `name`, `tagline`, `description`, `items`, `origins`, `moq`, `leadTime`.

Les textes sont des objets JSON. `items` et `origins` sont des tableaux.

Facultatif : `id`, `sortOrder`, `isActive`, `parentSlug`.

`parentSlug` vaut `null` pour une racine, sinon le `slug` d'une categorie presente dans le meme fichier. Les parents sont importes avant les enfants. L'identite retenue pour une reprise est le `slug`.

### Produits

Obligatoire : `id`, `categorySlug`, `name`, `description`, `spec`, `specs`, `priceTnd`.

`categorySlug` doit exister dans `categories`. `specs` est un tableau. `priceTnd` est un nombre positif ou nul.

Facultatif : `channel` (`retail` ou `wholesale`), `kind`, `moq`, `isActive`, `sortOrder`.

`opsProductId` peut etre absent ou `null`. Toute autre valeur est refusee. La valeur n'est pas ecrite.

### Images produit

Obligatoire : `id`, `productId`, `url`.

`productId` doit exister dans `products`. Il n'y a pas de cle etrangere en base : le controle est fait dans le fichier.

Facultatif : `alt`, `sortOrder`.

URL autorisee :

- un chemin local qui commence par `/`, sans `..` ni `//` ;
- une URL `https` dont l'hote est `blob.vercel-storage.com` ou se termine par `.blob.vercel-storage.com`.

Les fichiers ne sont pas telecharges. L'URL est enregistree telle quelle.

### Annonces

Facultatif comme collection. Si elle est presente, chaque ligne a `id`, `slot`, `kicker`, `title`, `line`, `cta`.

Facultatif : `tone`, `href` (chemin local, 500 caracteres au plus), `productId`, `imageUrl`, `sortOrder`, `isActive`.

`productId`, s'il est renseigne, doit viser un produit du fichier. `imageUrl` suit les memes regles que les images produit.

### Vehicules

Obligatoire : `id`, `businessUnit`, `channel`, `brand`, `model`, `year`, `price`, `condition`, `status`.

Valeurs imposees pour ce catalogue public :

- `businessUnit` : `AMEN`
- `channel` : `PUBLIC`
- `condition` : `occasion`
- `status` : `AVAILABLE` ou `SOLD`

Les autres valeurs de l'enum Prisma (`HIDDEN`, `OFF_MARKET`, `WHOLESALE`, etc.) sont refusees ici parce que le site public ne les affiche pas.

Facultatif : `version` (texte, pas une cle), `currency`, `showPrices`, `mileage`, `fuelType`, `transmission`, `color`, `description`, `descriptionIA`, `images`, `technicalInfo`, `countryOfOrigin`, `hsCode`, `weight`.

`userId` et `versionId` peuvent etre absents ou `null`. Ils ne sont pas ecrits. Aucun compte utilisateur ni aucune version catalogue n'est requis.

`images` est un tableau d'URL autorisees, stocke dans le JSON du vehicule.

## Champs exclus

Le validateur refuse la presence de : `vin`, `chassisNumber`, `registrationNumber`, `pricingInfo`, `password`, `passwordHash`, `token`, `accessToken`, `refreshToken`, `customerId`, `sessionToken`, `secret`, `apiKey`.

Le rapport indique le chemin du champ, jamais sa valeur.

Ne pas exporter clients, commandes, utilisateurs, sessions, paiements, comptabilite ni donnees Ops.

## Produire l'export

L'export est prepare par l'entreprise, hors de cet environnement, a partir d'une copie deja autorisee. Il ne faut pas connecter cet outil a la production.

Ordre conseille dans le fichier : categories parentes, categories enfants, produits, images, annonces, vehicules. Le validateur reordonne les categories avant l'ecriture.

## Commandes

Simulation, comportement par defaut, sans ouvrir MySQL :

    npm run catalog:import -- --file chemin/export.json

Ecriture locale, seulement apres validation et controle de la cible :

    npm run catalog:import -- --file chemin/export.json --confirm

`--confirm` exige `DATABASE_URL`. La cible acceptee est :

- `fyp_engineering` sur l'hote `mysql`, port `3306`, depuis le reseau Docker ;
- ou `fyp_engineering` sur `127.0.0.1`, port `3307`, depuis la machine.

Tout autre hote, y compris un domaine de l'entreprise ou un hote Vercel, est refuse. Le mot de passe n'est pas affiche.

L'ecriture cree les lignes absentes. Une ligne deja presente, reconnue par `slug` ou par `id`, est comptee comme ignoree. Aucune ligne n'est mise a jour ni supprimee. Les autres tables ne sont pas touchees.

Les insertions passent par une transaction Prisma. Si une insertion echoue, la transaction est annulee. Un tres gros fichier peut depasser le delai de transaction : il faut alors decouper l'export en fichiers valides plus petits, sans relancer un import qui modifierait des lignes deja ecrites.

## Verification apres import

Compter les lignes de `amen_shop_categories`, `amen_shop_products`, `shop_product_images`, `amen_shop_announcements` et `vehicles`. Ouvrir `http://shop.localhost:3000/` et `http://cars.localhost:3000/`. Les images Blob restent a leur URL publique : le Shop les charge dans le navigateur, la galerie Cars peut les faire redimensionner par Next au moment de l'affichage.