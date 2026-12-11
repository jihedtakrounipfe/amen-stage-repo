# Stratégie backup & restore — Stage 8 (engineering local)

**Périmètre :** dépôt `tradingcampany-devops-engineering` uniquement.  
**Hors périmètre :** production, Vercel, bases entreprise, MySQL HTTP jetable (`127.0.0.1:3308` / tmpfs).  
**Statut de ce document :** conception + procédures + **gap closure AGENT 1 (BACKUP RESILIENCE)**.  
**Aucun backup ni restore réel n’a été exécuté** (pas de `mysqldump` / `mysql` contre `:3307` / `:3308`).

**Document complémentaire destination :** [`11-backup-resilience-destination.md`](11-backup-resilience-destination.md)

---

## 0. Verdict SPOF (Stage 8 gap closure)

| Élément | Détail |
|---|---|
| **SPOF** | Volume Docker unique des données MySQL |
| Nom Compose | `engineering_mysql_data` |
| Nom Docker | `tradingcampany-engineering_engineering_mysql_data` |
| Mount conteneur | `/var/lib/mysql` |
| Mountpoint (VM Docker) | `/var/lib/docker/volumes/tradingcampany-engineering_engineering_mysql_data/_data` |
| Risque | `docker compose down -v` **supprime** ce volume → perte totale si aucune copie hors volume |
| Destination résiliente | `C:\LabBackups\tradingcampany-engineering\mysql\` (hôte, hors volume Docker + hors repo) |
| Secondaire | `D:\LabBackups\...` si lecteur séparé ; tertiaire object storage lab (MinIO/S3) chiffré |
| Dry-run scripts | EXIT 0 capturés (§13) |
| Restore-test | **DIFFÉRÉ** (§14) — non exécuté |
| **Statut SPOF** | **RESOLVED** (architecture documentée + dry-run OK + destination hors volume claire ; **sans** dump réel) |

Critère RESOLVED Stage 8 : documentation + dry-run + chemin hors volume — **pas** un dump réel.

---

## 1. État des lieux (mécanismes existants)

| Élément | Constat |
|---|---|
| Compose applicatif | `docker-compose.yml`, projet `tradingcampany-engineering` |
| MySQL | Image `mysql:8.0`, base `fyp_engineering`, port hôte `127.0.0.1:3307` → `3306` |
| Persistance | Volume nommé Docker `engineering_mysql_data` → `/var/lib/mysql` |
| Arrêt sans perte | `docker compose down` **conserve** le volume |
| Destruction locale | `docker compose down -v` **efface** uniquement ce volume local |
| Secrets | `.env.docker` (gitignored) ; modèle `.env.docker.example` sans secrets réels |
| MySQL tests HTTP | `http-security/mysql-compose.yml` : **tmpfs**, port `3308`, **aucune** rétention — **ne pas** cibler pour backup métier |
| Automatisation backup | Scripts **dry-run** présents ; exécution réelle **non implémentée** |
| Chiffrement des dumps | Politique documentée (`age` / GPG) ; pas d’artefact réel |
| Vérification d’intégrité | Checklist + script lecture locale ; pas d’artefact réel |
| Rejeu catalogue | Fichiers sous `data/*.json` + scripts d’import : reconstitution partielle, **pas** un backup DB complet |
| Monitoring | Alerte `MySQLTcpProbeFailed` ; runbook : ne jamais supprimer le volume sans validation |

**Conclusion historique :** la seule « protection » de fait était la longévité du volume Docker. **Gap closure :** destination hors volume + garde-fous scripts documentés ; copie réelle encore **DIFFÉRÉE**.

---

## 2. Objectifs adaptés à l’engineering isolé

1. Pouvoir **récupérer** l’état MySQL local après erreur humaine (`down -v`), corruption, ou experiment raté.
2. Garder les dumps **hors du volume live**, chiffrés au repos, **sans** secrets en clair dans Git.
3. **Ne jamais** toucher une base non allowlistée ; dry-run par défaut.
4. Mesurer et viser des **RPO / RTO** réalistes pour un lab local (pas un SLA prod).

---

## 3. Stratégie MySQL proposée

### 3.1 Méthode primaire — dump logique (`mysqldump`)

- Cible allowlistée unique (engineering) :
  - hôte : `127.0.0.1`
  - port : `3307`
  - base : `fyp_engineering`
  - conteneur attendu : projet Compose `tradingcampany-engineering` / service `mysql`
- Outil : `mysqldump` **via** `docker compose exec` — **uniquement** après autorisation explicite et `BACKUP_EXECUTE=1` (chemin réel encore non branché).
- Options recommandées (exécution réelle future) :
  - `--single-transaction` (InnoDB)
  - `--routines --triggers --events`
  - `--hex-blob`
  - `--default-character-set=utf8mb4`
  - sortie `zstd` puis chiffrement `age`
- **Destination résiliente (primaire)** :  
  `C:\LabBackups\tradingcampany-engineering\mysql\`  
  Variable : `BACKUP_DEST_ROOT=C:\LabBackups\tradingcampany-engineering`  
  Détail : [`11-backup-resilience-destination.md`](11-backup-resilience-destination.md)
- **Secondaire :** `D:\LabBackups\tradingcampany-engineering\mysql\` (lecteur séparé)
- **Secours workspace (non préféré) :** `.backups\mysql\` sous le repo — mitige `down -v` mais **pas** le SPOF disque unique
- **Interdit :** écrire sous `tradingcampany-engineering_engineering_mysql_data` / mountpoint `_data` / `/var/lib/mysql`

### 3.2 Méthode secondaire — snapshot volume (urgence)

- Copie cohérente du volume Docker `engineering_mysql_data` **après** arrêt contrôlé de MySQL **uniquement** avec autorisation (implique stop conteneur — hors scope Stage 8 auto).
- Réservée aux cas où le dump logique échoue ou pour forensics locaux.
- Plus lourde, moins portable, dépendante de la version MySQL/FS Docker.

### 3.3 Hors stratégie backup DB

| Source | Rôle |
|---|---|
| `data/*.json` + imports | Reconstitution de catalogues ; complément, pas substitut |
| MySQL `fyp-http-mysql` / `:3308` | Jetable ; **interdiction** d’allowlist backup |
| Image app / build cache | Non pertinent pour données métier |

---

## 4. Chiffrement et contrôle d’accès

### 4.1 Au repos

- Dumps chiffrés avec **âge** (`age`) ou **GPG** (clé symétrique / destinataire local).
- Clé / passphrase : **uniquement** hors dépôt (ex. `C:\LabBackups\keys\` ACL restreint — **pas** dans le volume MySQL).
- Nom de fichier type : `fyp_engineering_YYYYMMDD_HHMMSS.sql.zst.age` (placeholders — pas de dump réel ici).
- Interdit : commit de `.sql`, `.sql.gz`, `.age` contenant des données, ou de clés.

### 4.2 En transit / accès

- MySQL déjà publié sur `127.0.0.1` seulement — ne pas ouvrir `0.0.0.0`.
- Credentials via `.env.docker` ; scripts ne doivent **jamais** echo le mot de passe.
- Préférer `--defaults-extra-file` temporaire (umask 077) comme le healthcheck Compose, puis suppression.
- ACL Windows : dossier `C:\LabBackups\...` limité au compte opérateur local (pas de partage Everyone).

### 4.3 Allowlist stricte (scripts)

Cibles autorisées pour une exécution future :

1. `127.0.0.1:3307` / base `fyp_engineering` (engineering live) — **autorisation humaine requise**
2. Instance **jetable dédiée restore-test** (port `3317` prévu, volume dédié, nom Compose distinct) — **uniquement** si créée et autorisée explicitement

Tout autre host/port/base → **refus**. Port `:3308` → **refus**.

---

## 5. Rétention (proposition engineering)

| Classe | Fréquence | Conservation | Remarque |
|---|---|---|---|
| Quotidienne | 1× / jour ouvrable (manuel ou planifié plus tard) | 7 jours | Suffisant pour lab |
| Hebdomadaire | 1× / semaine | 4 semaines | Avant grosses expériences |
| Pré-changement | Ad hoc avant `down -v`, seed massif, reset schema | 14 jours | Tag `pre-change` |
| Volume snapshot | Exceptionnel | 2 max | Coût disque |
| Object storage lab | Optionnel | 1–2 récents + 1 hebdo | Après chiffrement local |

Purge : supprimer les fichiers chiffrés expirés **après** vérification qu’au moins 1 dump récent a passé la checklist d’intégrité.

Espace disque : surveiller le volume Docker **et** `C:\LabBackups\...` (pas d’alerte Prometheus backup aujourd’hui — gap).

---

## 6. Vérification d’intégrité

Procédure documentée dans `docs/ir/templates/backup-integrity-checklist.md`.

Contrôles minimum :

1. Fichier présent **hors** volume Docker, taille > seuil minimal.
2. Empreinte **SHA-256** enregistrée à côté du dump (fichier `.sha256`).
3. Déchiffrement test (dry) sans écrire en base.
4. En-tête / fin de dump SQL reconnaissables après déchiffrement (markers `mysqldump`).
5. **Restore de validation** : uniquement vers instance jetable allowlistée (`3317`), **jamais** vers `:3307` sans ordre écrit ; puis smoke SQL.
6. Consigne : un backup non vérifié = backup **non fiable**.

Scripts fournis : mode **dry-run uniquement** par défaut (voir §10 / §13).

---

## 7. Procédures restore (documentées — non exécutées)

### 7.1 Prérequis communs

- Autorisation explicite de l’opérateur.
- Confirmation de la cible (port, nom volume, Compose project).
- Artefact depuis destination résiliente (`C:\LabBackups\...`), pas depuis le volume live.
- Arrêt applicatif ou mode maintenance locale si restore sur engineering live.
- Dump d’avant-restore (si la cible live contient encore des données à préserver).

### 7.2 Restore logique vers engineering (`:3307`) — **haut risque**

1. Vérifier intégrité du dump (checklist).
2. Stopper `app` (évite écritures concurrentes) — **nécessite autorisation** (pas fait ici).
3. Déchiffrer dump vers fichier temporaire ACL restreint.
4. Client `mysql` vers `127.0.0.1:3307` / `fyp_engineering` (ou recreate schema selon scénario).
5. Smoke tests app (`/api/health`, login local, page dépendante Prisma).
6. Effacer le fichier déchiffré temporaire.

### 7.3 Restore de validation (recommandé avant tout restore live) — DIFFÉRÉ

Voir §14 pour la procédure future complète.

### 7.4 Restore via snapshot volume

1. Stop MySQL engineering.
2. Remplacer le contenu du volume par l’archive (procédure Docker volume — hors automatisation actuelle).
3. Start MySQL ; vérifier healthcheck + app.

---

## 8. RPO / RTO proposés (engineering local isolé)

Ces valeurs **ne sont pas** des engagements de production. Elles cadrent le lab.

| Métrique | Cible proposée | Justification |
|---|---|---|
| **RPO** (perte de données acceptable) | **≤ 24 h** (jours ouvrés) ; **≤ 1 h** avant changement destructif | Pas de binlog shipping ; dump quotidien + dump pré-changement |
| **RTO** (délai de retour service DB utilisable) | **≤ 60 min** restore logique testé ; **≤ 30 min** si snapshot volume prêt | Machine locale, petit volume attendu, pas de HA |
| **RTO validation** (preuve sur jetable) | **≤ 90 min** incluant spin-up jetable | Inclut création stack test + smoke |
| **Objectif maturité** | RPO **≤ 4 h** si planification automatisée + alerte échec backup | Phase ultérieure, hors Stage 8 |

> **Cohérence avec DR** ([20-disaster-recovery.md](20-disaster-recovery.md)) : les RTO DR couvrent le **redémarrage de stack**. Le RTO backup **≤ 60 min** couvre le **restore logique** une fois un artefact valide disponible. Tant qu’aucun dump réel n’existe, le RPO de fait reste « état du volume ».

**Hypothèses :** opérateur disponible, Docker sain, dump déjà chiffré hors volume, pas d’incident disque hôte.

---

## 9. Gaps actuels (liste mise à jour)

1. **Aucun dump réel** hors volume (exécution `mysqldump` DIFFÉRÉE / non autorisée Stage 8).
2. ~~Aucune destination hors volume documentée~~ → **fermé** (primaire `C:\LabBackups\...`, doc `11-...`).
3. **`docker compose down -v`** reste destructif ; mitigation = procédure + destination documentée (copie réelle encore absente).
4. **Pas de clé `age` générée** / pas d’artefact chiffré réel.
5. **Pas de checksums** appliqués à un artefact réel.
6. **Pas d’instance jetable** as-code pour restore-test (port `3317` placeholder seulement).
7. **Pas d’alerte** « backup manquant / checksum fail » dans Prometheus/Alertmanager.
8. **Schéma Prisma** : un dump d’une base vide n’aide pas — besoin de dumps **après** schéma utile.
9. **MySQL HTTP tmpfs** pourrait être confondu — mitigué par allowlist scripts.
10. **`.backups/`** workspace = secours seulement ; gitignore activation opérationnelle reportée.
11. **Binlog / PITR** non configurés (accepté pour lab).
12. **Catalogue JSON** ≠ backup DB.
13. **Secrets** : tout dump futur = donnée sensible même en local.
14. **Object storage lab** : documenté, non provisionné.

---

## 10. Scripts fournis (dry-run / garde-fous)

Répertoire : `scripts/backup/`

| Script | Rôle |
|---|---|
| `mysql-logical-backup.ps1` | Planifie un dump logique ; défaut `C:\LabBackups\...` ; refuse chemin volume Docker ; **refuse** exec réelle |
| `verify-backup-integrity.ps1` | Vérifie présence / SHA-256 ; refuse path volume Docker ; pas de restore DB |
| `restore-preview.ps1` | Affiche le plan de restore ; refuse `:3308` et path volume Docker ; import **non implémenté** |

**Comportement commun :**

- Par défaut : **dry-run** (affiche les commandes, **n’exécute pas** `mysqldump` / `mysql`).
- Exécution réelle : exige `BACKUP_EXECUTE=1` **et** `-IUnderstandRisk`, cible allowlist — et **reste non implémentée** (EXIT 3).
- Classification destination : `RESILIENT_HOST_PATH` / `OFF_VOLUME_*` / `FORBIDDEN_DOCKER_VOLUME`.

---

## 11. Activation ultérieure (hors Stage 8 — nécessite autorisation)

1. Créer `C:\LabBackups\tradingcampany-engineering\mysql` + ACL opérateur ; optionnellement `D:\LabBackups\...`.
2. Générer une clé `age` locale sous `C:\LabBackups\keys\` (hors Git).
3. Premier dump engineering **autorisé** + checklist intégrité.
4. Documenter / créer une stack Compose « restore-test » jetable (port `3317`).
5. Optionnel : copie ciphertext vers object storage lab.
6. Optionnel : tâche planifiée Windows ; alerte « âge du dernier dump ».

---

## 12. Confirmation d’exécution (Stage 8)

| Action | Réalisée ? |
|---|---|
| Backup contre MySQL `:3307` | **Non** |
| Backup / restore contre MySQL jetable / `:3308` | **Non** |
| `mysqldump` / `mysql` import réel | **Non** |
| Recreate / restart conteneurs | **Non** |
| Commit / push | **Non** |
| Secrets réels écrits dans les docs/scripts | **Non** |
| Dry-run scripts backup | **Oui** (§13) |

---

## 13. Résultats dry-run (AGENT 1 — gap closure)

Session : 2026-12-04 — dépôt `C:\githubprojects\tradingcampany-devops-engineering`.  
**Aucune** I/O MySQL ; **aucun** recreate/restart conteneur ; **aucun** dump réel.

| Script / cas | Commande | EXIT |
|---|---|---|
| `mysql-logical-backup.ps1` | `powershell -NoProfile -File .\scripts\backup\mysql-logical-backup.ps1 -DryRun` | **0** |
| `verify-backup-integrity.ps1` | `powershell -NoProfile -File .\scripts\backup\verify-backup-integrity.ps1 -DryRun` | **0** |
| `restore-preview.ps1` | `powershell -NoProfile -File .\scripts\backup\restore-preview.ps1 -DryRun` | **0** |
| Garde-fou path volume | `-DryRun -OutputDir` contenant `tradingcampany-engineering_engineering_mysql_data` | **2** |
| Garde-fou port HTTP | `restore-preview.ps1 -DryRun -TargetPort 3308` | **2** |

Observations dry-run backup : `DestClass: RESILIENT_HOST_PATH`, sortie planifiée sous `C:\LabBackups\tradingcampany-engineering\mysql\`, SPOF volume nommé explicitement.

---

## 14. Procédure restore-test future (DIFFÉRÉE — ne pas exécuter)

**Statut :** DIFFÉRÉ Stage 8. Aucune stack jetable créée ici.

### Objectif

Prouver qu’un artefact chiffré hors volume restaure une base utilisable **sans** toucher `:3307` ni `:3308`.

### Prérequis (futurs)

1. Autorisation humaine écrite.
2. Artefact valide sous `C:\LabBackups\tradingcampany-engineering\mysql\` + checklist B–D OK.
3. Fichier Compose dédié (ex. `docker-compose.restore-test.yml`) :
   - `name:` / `-p` ≠ `tradingcampany-engineering`
   - volume nommé ≠ `engineering_mysql_data` (ex. `restore_test_mysql_data`)
   - bind `127.0.0.1:3317:3306`
   - image `mysql:8.0`, base jetable (ex. `fyp_restore_test`)
4. `BACKUP_EXECUTE=1` + `-IUnderstandRisk` + profil `restore-test-disposable` (quand l’import sera implémenté).

### Étapes (documentaires)

1. `docker compose -p tradingcampany-restore-test -f docker-compose.restore-test.yml up -d` (**non exécuté Stage 8**).
2. Attendre healthcheck MySQL jetable.
3. Déchiffrer artefact → temp ACL restreint.
4. Import `mysql` **uniquement** vers `127.0.0.1:3317`.
5. Smoke : `SELECT 1`, comptages tables clés, migrations Prisma attendues.
6. Compléter checklist section E.
7. `docker compose -p tradingcampany-restore-test down -v` (détruit **uniquement** le volume jetable).
8. Effacer SQL clair ; consigner RTO mesuré vs cible ≤ 90 min.

### Interdits

- Pas de restore-test vers `:3307` « pour aller plus vite ».
- Pas de cible `:3308` (tmpfs HTTP).
- Pas de lecture/écriture dans `tradingcampany-engineering_engineering_mysql_data` pour stocker l’artefact.

---

## Références internes

- [`11-backup-resilience-destination.md`](11-backup-resilience-destination.md) — SPOF + destinations
- `docs/DOCKER-ENGINEERING-ENVIRONMENT.md` — volume, ports, `down -v`
- `docker-compose.yml` — service `mysql`, volume `engineering_mysql_data`
- `http-security/mysql-compose.yml` — MySQL tmpfs non persisté
- `docs/ir/templates/backup-integrity-checklist.md` — checklist opératoire
- `scripts/backup/*.ps1` — templates dry-run
