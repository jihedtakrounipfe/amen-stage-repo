# Gitleaks

Scan des secrets du depot d'ingenierie, branche `fyp-devops`.
Gitleaks 8.30.1. La configuration du projet est `.gitleaks.toml`.

Ce document ne contient aucune valeur de secret. Ne pas en ajouter.

## Resultats du premier scan

Scan des fichiers, hors `node_modules`, `.git` et fichiers generes : 2 detections.

| Fichier | Lignes | Regle | Classification |
|---|---|---|---|
| `.env.docker` | 6 et 7, variables `AUTH_SECRET` et `NEXTAUTH_SECRET` | `generic-api-key` | Vrai secret local |

`.env.docker` est ignore par Git (`.gitignore`, regle `.env.docker`).
Ces valeurs restent sur la machine. Elles ne sont dans aucun commit de `fyp-devops`.
Il ne faut ni les committer, ni les copier dans un rapport, ni les supprimer automatiquement.

Scan de l'historique de `fyp-devops` : 277 commits, 1 detection.

| Commit | Date | Fichier | Regle | Classification |
|---|---|---|---|---|
| `216a4c9`, Initial commit | 2025-12-25 | `.env.example`, ligne 11 | `gcp-api-key` | Secret potentiellement expose |

La valeur a le format d'une cle API Google. Le fichier actuel ne contient plus ce motif.
Le motif a aussi ete modifie dans `7c576e6`. La valeur reste dans l'historique de `216a4c9`.
Elle doit etre traitee comme exposee. L'historique n'a pas ete reecrit.

## Configuration

`.gitleaks.toml` active les regles par defaut de Gitleaks.

Chemins exclus, uniquement pour les dependances et les fichiers generes :

- `node_modules`
- `.git` (repertoire d'objets, scan de fichiers seulement)
- `.next`
- `coverage`
- `dist`
- `build`
- `out`

Cette exclusion de `.git` n'empeche pas le scan `git log` de signaler un secret dans un commit.
Le secret de `216a4c9` reste visible parce que son chemin est `.env.example`.

La configuration ne contient aucune allowlist de commits, d'expressions ou de mots.
Elle n'ignore pas les trois detections deja trouvees.
Elle n'exclut pas globalement `.env`, `.env.docker` ni `.env.example`.

`.env.example` est suivi par Git. Une ligne `.env.example` existe dans `.gitignore`, mais un fichier deja suivi continue d'etre versionne et analyse. Il ne faut pas compter sur cette ligne pour le masquer.

## Bonnes pratiques

- Placer les secrets reels seulement dans `.env`, `.env.local` ou `.env.docker`, qui sont ignores par Git.
- Laisser dans `.env.example` des placeholders evidents, jamais une cle reelle ni une ancienne cle.
- Ne pas ajouter une allowlist pour faire passer un scan au vert.
- Ne pas desactiver `gcp-api-key` ni `generic-api-key`.
- Ecrire les rapports de scan hors du depot. Ne pas y laisser les valeurs en clair.
- Le code de sortie 1 signifie que Gitleaks a trouve des correspondances. Ce n'est pas un echec de la commande.
- Limiter le scan d'historique a la branche `fyp-devops`, sauf demande explicite contraire.
- Ne pas lancer `git push`, ne pas reecrire les commits, et ne pas modifier la production depuis cette etape.

## Lancer les scans

Depuis la racine du depot d'ingenierie.

Scan des fichiers :

```text
gitleaks detect --no-git --source . --config .gitleaks.toml --redact --no-banner --report-format json --report-path %TEMP%\gitleaks-fyp\dir.json
```

Scan de l'historique de la branche courante :

```text
gitleaks detect --source . --config .gitleaks.toml --log-opts="--full-history fyp-devops" --redact --no-banner --report-format json --report-path %TEMP%\gitleaks-fyp\git.json
```

`--redact` masque les valeurs dans la sortie. Le rapport JSON peut encore contenir des donnees sensibles : ne pas le committer et ne pas le coller dans un ticket.

## Traiter un secret expose

1. Ne pas afficher la valeur dans le chat, un ticket, un commit ou cette documentation.
2. Identifier le service, le fichier et le commit sans recopier la valeur. Pour la detection actuelle : regle `gcp-api-key`, fichier `.env.example`, commit `216a4c9`.
3. Revoquer la cle dans la console du fournisseur, puis en creer une nouvelle.
4. Placer la nouvelle valeur seulement dans un fichier d'environnement ignore par Git.
5. Verifier que le fichier suivi ne contient plus la valeur, avec un scan de fichiers.
6. Considerer la valeur comme compromise tant qu'elle reste dans l'historique, meme si le fichier actuel est propre.
7. Ne pas reecrire l'historique et ne pas forcer un push sans une decision separee. Le nettoyage de l'historique n'efface pas une cle deja copiee : la revocation reste indispensable.

Les secrets locaux de `.env.docker` ne demandent pas de revocation distante tant qu'ils n'ont pas quitte la machine. S'ils ont ete copies depuis un autre environnement, les renouveler dans cet environnement, puis mettre a jour seulement la copie locale.
