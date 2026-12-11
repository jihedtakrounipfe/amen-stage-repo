# Runbook opérationnel — backup & restore (engineering)

**Périmètre :** MySQL local engineering (`127.0.0.1:3307` / `fyp_engineering`) + volume `engineering_mysql_data`.  
**Hors périmètre :** prod, Vercel, MySQL HTTP tmpfs `:3308`, bases entreprise.  
**Version :** Stage 8 — AGENT 5  
**Mode :** validation **SAFE** (dry-run / lecture). Dump live, restore live, stop MySQL, snapshot volume = **DIFFÉRÉS**.

Ancres :
- Stratégie : [`docs/ir/10-backup-restore-strategy.md`](../10-backup-restore-strategy.md) (RPO ≤ 24 h / ≤ 1 h pré-changement ; RTO ≤ 60 min logique)
- Intégrité : [`templates/backup-integrity-checklist.md`](../templates/backup-integrity-checklist.md)
- Scripts garde-fous : `scripts/backup/mysql-logical-backup.ps1`, `restore-preview.ps1`, `verify-backup-integrity.ps1`
- DR associé : [`docs/ir/20-disaster-recovery.md`](../20-disaster-recovery.md)
- IR : [`incident-response-runbook.md`](incident-response-runbook.md)

---

## 0. Décision rapide

| Situation | Action SAFE immédiate | Suite |
|---|---|---|
| Besoin de **prouver** qu'un backup est possible | Dry-run scripts §1 | Ne pas poser `BACKUP_EXECUTE=1` |
| Incident data / corruption suspectée | Preuves + IR runbook ; **ne pas** restore live | Plan restore jetable (§3 DIFFÉRÉ) |
| Avant changement destructif humain | Dump logique autorisé (humain) | Checklist intégrité |
| Volume perdu / `down -v` déjà fait | Escalade DR | Restore depuis artefact OU acceptation RPO volume |

---

## 1. Procédures SAFE exécutables (Stage 8)

### 1.1 Préflight runtime (lecture)

```bat
cd /d C:\githubprojects\tradingcampany-devops-engineering
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
curl.exe -s -i http://127.0.0.1:3000/api/health
```

Contrôles attendus :
- `tradingcampany-engineering-mysql-1` healthy, port `127.0.0.1:3307`
- `tradingcampany-engineering-app-1` healthy si app dans le scope
- Health JSON `{"status":"ok"}` (vivacité process — **pas** preuve DB métier)

### 1.2 Dry-run backup logique (aucune I/O MySQL métier)

```powershell
powershell -File .\scripts\backup\mysql-logical-backup.ps1 -DryRun
```

Attendu : plan affiché, allowlist `127.0.0.1:3307` / `fyp_engineering`, **aucune** commande dump exécutée tant que `BACKUP_EXECUTE` ≠ `1`.

### 1.3 Preview restore (aucune écriture DB)

```powershell
powershell -File .\scripts\backup\restore-preview.ps1 -DryRun
```

Attendu : plan de restore ; port `:3308` **refusé** ; import réel **non implémenté** dans le template Stage 8.

### 1.4 Vérification intégrité fichier (lecture locale)

```powershell
powershell -File .\scripts\backup\verify-backup-integrity.ps1 -DryRun
```

Sans artefact : affiche la procédure. Avec `-BackupPath` (fichier local) : SHA-256 / présence — **sans** connexion MySQL.

### 1.5 Checklist papier

Compléter [`templates/backup-integrity-checklist.md`](../templates/backup-integrity-checklist.md) sections A–D (pré-contrôles + fichier). Sections E–F (restore jetable / live) restent **DIFFÉRÉES**.

---

## 2. Objectifs RPO / RTO (rappel stratégie)

| Objectif | Cible engineering | Notes |
|---|---|---|
| RPO | ≤ 24 h (≤ 1 h avant changement destructif) | Pas de binlog shipping |
| RTO restore logique | ≤ 60 min | Après autorisation + artefact valide |
| RTO validation jetable | ≤ 90 min | Stack allowlistée dédiée (ex. port futur `3317`) |

Sources : `10-backup-restore-strategy.md` §8.

---

## 3. Procédures DIFFÉRÉES (documentées — ne pas exécuter ici)

> Exigent : autorisation humaine explicite + `BACKUP_EXECUTE=1` + `-IUnderstandRisk` + allowlist + checklist intégrité.

### 3.1 Dump logique engineering (live)

1. OK Incident Owner / Ops.
2. Vérifier espace disque + dossier `.backups/` (Git-ignoré).
3. Exécuter `mysql-logical-backup.ps1` avec `BACKUP_EXECUTE=1` (hors agent Stage 8).
4. Chiffrer artefact (âge / équivalent) + SHA-256.
5. Cocher checklist intégrité B–D.

**Risque :** charge I/O MySQL ; pas de recreate conteneur attendu, mais charge live.

### 3.2 Restore validation (jetable) — recommandé avant live

1. Provisionner instance disposable (profil `restore-test-disposable`, port allowlisté distinct — **pas** `:3307`, **pas** `:3308`).
2. Import uniquement sur cette instance.
3. Smoke : `SELECT 1`, comptages tables, app pointant vers jetable **si** prévue.
4. Détruire la jetable après preuve (humain).

### 3.3 Restore live `:3307` — haut risque

1. Double OK (IO + témoin) — matrice escalade.
2. Stopper écritures app (`compose stop app` / recreate — **destructif runtime** → autorisation).
3. Import contrôlé depuis artefact vérifié.
4. Realigner credentials si besoin (piège volume déjà initialisé — voir DR §5).
5. Smoke health + monitoring.
6. Documenter RPO constaté.

### 3.4 Snapshot volume

Stop MySQL contrôlé + copie volume `engineering_mysql_data` — implique interruption service → **DIFFÉRÉ**.

### 3.5 Interdits absolus (même avec autorisation partielle)

- Cible restore `:3308` (MySQL HTTP tmpfs).
- `docker compose down -v` « pour tester ».
- Commit d'artefacts `.sql` / clés de chiffrement.
- Restore prod / copie depuis prod.

---

## 4. Après backup/restore (SAFE)

```bat
curl.exe -s -i http://127.0.0.1:3000/api/health
npm run monitoring:verify
```

Mettre à jour timeline + rapport incident si le backup/restore s'inscrit dans un IR.

---

## 5. Gaps à rappeler (stratégie §9)

- Pas de planification backup automatisée ni alerte Prometheus « backup failed ».
- Pas de PITR / binlog.
- Scripts Stage 8 = dry-run / preview ; exécution réelle hors fenêtre agent.

---

*Stage 8 — AGENT 5. Aucun backup/restore destructif exécuté dans cette livraison.*
