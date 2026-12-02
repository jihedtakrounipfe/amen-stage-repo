# Environnement Docker d'ingenierie

Ce document decrit l'environnement local du workspace tradingcampany-devops-engineering. Il ne concerne pas le projet Vercel ni la base de l'entreprise.

La base MySQL creee ici est vide. Aucune migration, aucun db push et aucun seed ne sont lances au demarrage.

## 1. Architecture

Deux services Compose, dans le projet Docker tradingcampany-engineering :

- app : Next.js, utilisateur non root, port 3000.
- mysql : MySQL 8.0, base fyp_engineering, volume engineering_mysql_data.

L'image a trois etages : deps, build, runner. vercel.json n'est pas modifie. Le mode standalone n'est actif que si DOCKER_BUILD=1.

## 2. Variables locales et secrets

Les secrets locaux sont dans .env.docker, ignore par Git. Le modele suivi est .env.docker.example et ne contient que des espaces reserves.

docker-compose.yml charge ce fichier avec env_file. Il ne contient aucun mot de passe. Le controle de sante MySQL lit MYSQL_USER et MYSQL_PASSWORD dans le conteneur.

DATABASE_URL, AUTH_SECRET et NEXTAUTH_SECRET viennent de .env.docker. L'hote de DATABASE_URL doit rester le nom de service mysql.

Ne pas copier ce fichier depuis un environnement de production.

## 3. Gemini

lib/gemini.ts ne cree plus de client a l'import. Le build Next.js et le demarrage n'ont pas besoin de GEMINI_API_KEY. Le client n'est cree que lorsqu'une operation d'IA est demandee. Sans cle, l'operation echoue avec un message explicite et n'appelle pas Google. Une cle valide conserve le comportement existant. Les journaux ne recopient pas la cle.

## 4. Sante

GET /api/health repond {"status":"ok"} avec HTTP 200 quand le processus repond. Il ne teste pas MySQL, n'appelle aucun service externe et ne revele aucune variable.

Le controle Docker de app interroge cette route. C'est une vivacite du processus. Le controle Docker de mysql verifie que le serveur accepte une session locale. Ce sont deux controles distincts. depends_on attend seulement que MySQL accepte les connexions avant de lancer l'application.

## 5. Decisions de securite

- Aucun fichier .env n'entre dans l'image.
- Les ports sont publies seulement sur 127.0.0.1.
- L'application tourne avec l'uid 1001.
- Le volume MySQL n'est pas supprime par docker compose down.
- docker compose down -v efface uniquement ce volume local. Ne pas l'utiliser sans en avoir l'intention.
- Le cron de production n'est pas appele.

## 6. Commandes

Depuis C:\githubprojects\tradingcampany-devops-engineering :

    docker compose config --quiet
    docker compose build app
    docker compose up -d
    docker compose ps
    docker compose logs app
    docker compose stop
    docker compose down

Pour remettre a zero seulement la base locale :

    docker compose down -v

## 7. Limites

Les pages qui lisent Prisma echouent tant que les tables n'existent pas. L'initialisation du schema n'est pas faite dans cette etape.

## Verification du 1er decembre 2026

Le build Docker reussit sans GEMINI_API_KEY. Les trois tests de lib/gemini.test.ts passent. GET /api/health repond 200 et {"status":"ok"}. L'application tourne avec l'uid 1001. Les ports restent sur 127.0.0.1. Le volume engineering_mysql_data est conserve.

Le controle MySQL par SELECT 1 est actuellement en echec : le serveur refuse le compte local (access denied), aussi bien par le socket que par 127.0.0.1. mysqladmin ping peut rester positif sans prouver le mot de passe. Le volume n'a pas ete supprime et aucun schema n'a ete applique. Cette authentification doit etre revue avant l'initialisation Prisma.

## 8. Navigation locale multi-marques

Le conteneur tourne avec NODE_ENV=production. Les helpers d'URL ne choisissent un hote local que si la variable NEXT_PUBLIC correspondante est presente, sinon ils gardent le domaine public code dans la source.

Next.js fige NEXT_PUBLIC_* et les variables lues par le middleware au moment de next build. Les changer seulement au demarrage du conteneur ne modifie pas les liens deja compiles. Il faut reconstruire l'image.

Les arguments de build sont declares dans le Dockerfile et passes par docker-compose.yml. Ce ne sont pas des secrets. Ils ne sont pas dans .env.docker.

Hotes deja reconnus par le middleware, et URL locales injectees :

- 127.0.0.1 et localhost : portail groupe, http://127.0.0.1:3000
- shop.localhost : Amen Shop, http://shop.localhost:3000
- fcr.localhost : FCR, http://fcr.localhost:3000
- cars.localhost : Amen Cars, http://cars.localhost:3000
- app.localhost : ERP Ops, http://app.localhost:3000
- shop.tritonis.localhost : Tritonis Shop, http://shop.tritonis.localhost:3000
- Tritonis Motors reste un chemin sur la racine locale : http://127.0.0.1:3000/trading

Variables de build : NEXT_PUBLIC_AMEN_GROUP_URL, NEXT_PUBLIC_FCR_URL, NEXT_PUBLIC_SHOP_URL, NEXT_PUBLIC_GROS_URL, NEXT_PUBLIC_CARS_URL, NEXT_PUBLIC_TRITONIS_SHOP_URL, NEXT_PUBLIC_TRADING_URL, NEXT_PUBLIC_TRADING_PUBLIC_URL.

Variables de domaine, au build et au demarrage, parce que le middleware les fige aussi : FCR_DOMAIN, SHOP_DOMAIN, CARS_DOMAIN, OPS_DOMAIN, TRITONIS_SHOP_DOMAIN.

AMEN_DOMAIN n'est pas force a 127.0.0.1. Le middleware reconnait deja cette adresse comme racine locale. La definir activerait aussi les regles du portail public, qui renvoient /trading vers /.

Apres un changement d'argument :

    docker compose build app
    docker compose up -d --no-deps app

--no-deps evite de recreer MySQL. Ne pas utiliser docker compose down -v.

Pages a ouvrir dans un navigateur Chromium :

- http://127.0.0.1:3000/amen
- http://shop.localhost:3000/
- http://fcr.localhost:3000/
- http://cars.localhost:3000/
- http://app.localhost:3000/
- http://shop.tritonis.localhost:3000/

Le resolveur DNS de Windows ne connait pas les sous-domaines *.localhost. Chrome et Edge les resolvent eux-memes vers 127.0.0.1. PowerShell, lui, echoue sans en-tete Host. Aucun fichier hosts n'a ete modifie.

app.localhost sans session repond 307 vers /login sur le meme hote. L'authentification n'est pas desactivee.

Les liens Facebook et WhatsApp, ainsi que l'adresse mailto, restent externes. Ce ne sont pas des navigations vers les sites de l'entreprise.

## Verification du 1er decembre 2026, navigation

Le second build a reussi. Le HTML de http://127.0.0.1:3000/amen ne contient plus amenglobal.tn, tritonismotors.com ni tritonis.ca. og:url vaut http://127.0.0.1:3000. Les liens du portail pointent vers shop.localhost, fcr.localhost et cars.localhost.

Les requetes avec l'en-tete Host correspondant repondent 200, sauf app.localhost qui repond 307 vers /login. Aucun en-tete Location ne vise un domaine public. Le volume engineering_mysql_data est toujours present. .env.docker n'a pas ete modifie.