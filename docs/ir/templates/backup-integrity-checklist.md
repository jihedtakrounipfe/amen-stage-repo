# Checklist d’intégrité backup MySQL (engineering)

**Usage :** cocher avant de déclarer un dump « fiable ».  
**Périmètre :** `fyp_engineering` / `127.0.0.1:3307` ou instance restore-test allowlistée (`3317`).  
**Interdit sans autorisation :** restore vers une base live ; cible `:3308` (tmpfs HTTP).  
**Destination :** artefacts hors volume Docker — voir [`11-backup-resilience-destination.md`](../11-backup-resilience-destination.md).

Date : _______________  
Opérateur : _______________  
Artefact : `________________________________`  
SHA-256 attendu : `________________________________`  
Chemin destination : `C:\LabBackups\tradingcampany-engineering\mysql\...` / autre : _______________

---

## A. Pré-contrôles

- [ ] Autorisation explicite pour toute action **non** dry-run
- [ ] Cible confirmée (host/port/base) dans l’allowlist documentée
- [ ] Pas de confusion avec `fyp-http-mysql` (`:3308`)
- [ ] Clé de déchiffrement disponible **hors** Git (age/GPG sous ex. `C:\LabBackups\keys\`)
- [ ] Espace disque suffisant pour déchiffrement temporaire
- [ ] Chemin artefact **hors** `tradingcampany-engineering_engineering_mysql_data` / `_data` / `/var/lib/mysql`

## B. Intégrité fichier

- [ ] Fichier présent au chemin résilient (préféré : `C:\LabBackups\tradingcampany-engineering\mysql\...`)
- [ ] Extension cohérente (`.sql`, `.sql.gz`, `.sql.zst`, `.age`, …)
- [ ] Taille > seuil (noter taille réelle : ________ octets)
- [ ] Empreinte SHA-256 recalculée **identique** au fichier `.sha256`
- [ ] Horodatage du nom de fichier cohérent avec le journal opérateur
- [ ] `verify-backup-integrity.ps1` exécuté (lecture locale) — EXIT 0

## C. Chiffrement

- [ ] Déchiffrement test réussi vers un fichier temporaire ACL restreint
- [ ] Aucune clé / passphrase consignée dans le ticket ou le dépôt
- [ ] Fichier clair temporaire prévu pour suppression immédiate après tests
- [ ] Pas de copie claire durable sur partage réseau

## D. Contenu SQL (après déchiffrement, lecture seule)

- [ ] En-tête reconnaissable `mysqldump` / MySQL 8
- [ ] Base / charset attendus mentionnés (utf8mb4)
- [ ] Présence de `CREATE TABLE` / `INSERT` cohérents avec l’état connu
- [ ] Marqueur de fin de dump présent (ex. commentaires fin `mysqldump`)
- [ ] Pas d’erreur de troncature évidente (fichier coupe au milieu d’un INSERT)

## E. Restore de validation (jetable uniquement) — DIFFÉRÉ Stage 8

> À ne cocher que si une instance jetable allowlistée existe **et** que l’exécution a été autorisée.  
> Stage 8 : cette section reste documentaire ; **ne pas** exécuter sans ordre.  
> Procédure : `10-backup-restore-strategy.md` §14.

- [ ] Stack jetable distincte (projet/volume ≠ engineering ; port `3317` ; ≠ `3308`)
- [ ] Artefact lu depuis destination résiliente (pas depuis le volume live)
- [ ] Import terminé sans erreur fatale
- [ ] `SELECT 1` OK
- [ ] Comptages tables clés notés : ________________
- [ ] Application pointée temporairement (si test) ou client SQL smoke OK
- [ ] Stack jetable détruite après compte-rendu (`down -v` **jetable seulement**)
- [ ] Fichier SQL clair effacé

## F. Restore live engineering (`:3307`) — exceptionnel

- [ ] Double validation humaine
- [ ] Dump pré-restore du live effectué vers `C:\LabBackups\...` (si données à préserver)
- [ ] App stoppée / maintenance locale
- [ ] Import + smoke `/api/health` + parcours Prisma critique
- [ ] Compte-rendu IR renseigné

## G. Décision

- [ ] **FIABLE** — rétention / promote OK  
- [ ] **NON FIABLE** — ne pas utiliser pour restore ; investiguer  
- [ ] **REPORTÉ** — dry-run / docs seulement (cas Stage 8)

Commentaires :  
________________________________________________________________  
________________________________________________________________

---

## Référence

- `docs/ir/10-backup-restore-strategy.md` (§0 SPOF, §6–§8 RPO/RTO, §13 dry-run, §14 restore-test)
- `docs/ir/11-backup-resilience-destination.md`
