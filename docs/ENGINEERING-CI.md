# Integration continue d'ingenierie

Workflow : `.github/workflows/engineering-ci.yml`.

Il verifie la branche `fyp-devops`. Les jobs `verify`, `analyse` et `sbom` ne deploient pas. Le job `deliver` publie l'image sur GHCR seulement apres leur succes, et seulement sur un push de `fyp-devops`. Il ne contacte pas Vercel et n'utilise pas la base de production. Le seul acces de base declare dans le workflow est une URL MySQL factice, sans serveur.

## Declencheurs

- Un push vers `fyp-devops`.
- Une pull request dont la branche de destination est `fyp-devops`.

Un push vers `main` ou `master` ne lance pas ce workflow. Si le declencheur etait elargi par erreur, la premiere etape s'arrete avant les autres controles.

Une nouvelle execution sur la meme reference annule celle qui est encore en cours. Une execution annulee n'est pas un echec du code : lire la plus recente. Un push et une pull request ne s'annulent pas entre eux, car le groupe de concurrence inclut le type d'evenement.

## Permissions et cache

Le jeton global du workflow a `contents: read`. Le job `sbom` ajoute `actions: write` pour deposer l'artefact. Le job `deliver` ajoute `packages: write` pour GHCR, avec le `GITHUB_TOKEN` du depot. Aucun secret de production n'est ajoute. Le checkout ne conserve pas ce jeton dans Git.

Le cache npm conserve les archives telechargees, indexees par `package-lock.json`. `npm ci` reinstalle ensuite exactement les versions du lockfile. Le dossier `node_modules` n'est pas mis en cache.

## Lire un echec

Le resume du job indique le resultat de chaque controle. Un controle en `failure` fait echouer le workflow. Un controle en `skipped` signifie qu'une etape precedente indispensable a echoue, le plus souvent l'installation.

| Controle | Echec | Lecture |
|---|---|---|
| Branche | La reference est `main`, `master`, ou une autre branche que `fyp-devops`. | Ne pas elargir le declencheur pour deployer. |
| Sources | Le checkout a echoue. | Relancer. Ne pas ajouter de secret dans le depot pour contourner l'erreur. |
| Gitleaks | Une correspondance est presente dans les fichiers du checkout. | Le journal donne la regle, le fichier et la ligne. Il ne donne pas la valeur. Retirer le secret du fichier, puis le faire tourner ailleurs. Ne pas ajouter d'allowlist. |
| Node ou Installation | `npm ci` ne peut pas reproduire le lockfile. | Mettre a jour `package-lock.json` avec la meme version de Node, 22. Ne pas remplacer `npm ci` par `npm install`. |
| Audit | Au moins une vulnerabilite critique dans les dependances de production. | Le resume liste la severite et le paquet. Corriger ce paquet dans une vague dediee. Ne pas lancer `npm audit fix` ni `--force` depuis ce workflow. |
| ESLint | `next lint` s'arrete avec une erreur. | Les avertissements deja presents ne font pas echouer cette etape. |
| TypeScript | `tsc --noEmit` a trouve une erreur. | Corriger le type signale. Ne pas desactiver la verification. |
| Tests | Au moins un test de `lib/**/*.test.ts` a echoue. | La commande locale est `npm test`. |
| Build | `npm run build` a echoue deux fois. | `next/font` telecharge les polices Google pendant le build. Une coupure reseau donne `socket hang up` puis `Cannot read properties of null`. Le workflow relance le build une fois. S'il echoue encore, lire l'erreur de compilation. Ne pas pointer cette etape vers une base reelle. |

Les vulnerabilites elevees, moderees et faibles restent imprimees. Elles ne font pas echouer l'audit tant qu'aucune critique de production n'est ouverte. C'est le seuil choisi apres la premiere vague de corrections.

Gitleaks analyse les fichiers presents dans le checkout, pas les 277 commits. Le commit `216a4c9` reste une detection historique documentee dans `docs/GITLEAKS.md`. Il n'est pas masque. Un clone superficiel evite de transformer cette detection connue en echec permanent sans allowlist.

## Reproduire les controles

Depuis la racine du depot, avec Node.js 22.

```text
npm ci --no-audit --no-fund
npm run ci:audit
npm run lint
npm run typecheck
npm test
npm run build
```

Pour le build et Prisma, definir `DATABASE_URL` avec une URL MySQL locale factice avant `npm ci`. Ne pas utiliser l'URL de production ni celle de `fyp_engineering`.

Gitleaks 8.30.1, avec la configuration du depot :

```text
gitleaks detect --no-git --source . --config .gitleaks.toml --redact --no-banner --verbose
```

Sur une machine de developpement, ce scan voit aussi `.env.docker`, qui est ignore par Git et absent du checkout GitHub. Un echec local limite a ce fichier ne decrit pas le resultat du runner. Pour voir le perimetre du runner, scanner uniquement les fichiers suivis et les fichiers non ignores.

## Ce qui reste hors de cette etape

Les jobs `verify`, `analyse` et `sbom` ne publient pas d'image et ne deploient pas. Le job `deliver` publie l'image `ghcr.io/<proprietaire>/tradingcampany-engineering-app` seulement apres leur succes, et seulement sur un push de `fyp-devops`. Les tags sont le SHA complet du commit et `fyp-devops`. Il n'y a pas de tag `latest`. Les sites publics restent sur Vercel : ce n'est pas un deploiement continu de production. Aucun run GitHub n'a encore publie cette image.
