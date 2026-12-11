# Destination backup résiliente — hors volume MySQL (Stage 8 gap closure)

**Agent :** AGENT 1 (BACKUP RESILIENCE)  
**Dépôt :** `tradingcampany-devops-engineering` (jamais prod)  
**Mode :** documentation + dry-run uniquement. **Aucun** dump / restore / recreate conteneur.

---

## 1. SPOF single-volume (précis)

| Champ | Valeur |
|---|---|
| Nom Compose (clé `volumes:`) | `engineering_mysql_data` |
| Nom Docker réel | `tradingcampany-engineering_engineering_mysql_data` |
| Mount conteneur | `/var/lib/mysql` (service `mysql`, `docker-compose.yml`) |
| Mountpoint hôte (Docker Desktop / Linux VM) | `/var/lib/docker/volumes/tradingcampany-engineering_engineering_mysql_data/_data` |
| Projet Compose | `tradingcampany-engineering` |
| Base / port | `fyp_engineering` @ `127.0.0.1:3307` |

### Risque `down -v`

- `docker compose down` → **conserve** le volume.
- `docker compose down -v` → **supprime** `tradingcampany-engineering_engineering_mysql_data` → perte totale des données MySQL engineering si aucune copie hors volume.
- Même disque hôte / même VM Docker : panne disque ou reset WSL/Docker Desktop peut aussi détruire ce mountpoint **et** un dossier `.backups` resté sur le même volume Windows/WSL.

**Statut SPOF :** architecture de sortie documentée + scripts dry-run OK → **RESOLVED** (documentaire). Un dump réel n’est **pas** requis ni autorisé pour ce statut Stage 8.

---

## 2. Destination résiliente proposée (hors volume app/MySQL)

Principe : l’artefact backup **ne doit jamais** vivre dans le volume nommé Docker ci-dessus, ni sous son mountpoint `_data`.

### 2.1 Destination primaire lab (hôte Windows, hors Docker volume)

```
C:\LabBackups\tradingcampany-engineering\mysql\
```

| Propriété | Détail |
|---|---|
| Indépendance volume Docker | Oui — chemin hôte NTFS, hors `docker\volumes\...` |
| Indépendance repo Git | Oui — hors `C:\githubprojects\...` (évite commit accidentel + wipe workspace) |
| ACL | Compte opérateur local uniquement (NTFS : pas de partage Everyone) |
| Variable d’environnement | `BACKUP_DEST_ROOT=C:\LabBackups\tradingcampany-engineering` |
| Création dossier | Manuelle / script futur — **pas** créée automatiquement en Stage 8 dry-run |

### 2.2 Destination secondaire (lecteur séparé)

Si un second lecteur existe (ex. `D:\` ou stockage USB lab) :

```
D:\LabBackups\tradingcampany-engineering\mysql\
```

Réduit le SPOF « même disque C: + Docker Desktop ». Préférer ce chemin dès qu’un second volume physique/logique est disponible.

### 2.3 Destination tertiaire (object storage lab — optionnel)

| Option | Usage | Notes |
|---|---|---|
| MinIO / S3-compatible lab | Copie **après** chiffrement local | Clés API hors Git ; bucket privé ; pas de dump clair |
| Azure Blob / équivalent lab | Idem | Uniquement si compte lab isolé |

Flux : dump → zstd → age → SHA-256 local → client object storage **(DIFFÉRÉ, non exécuté Stage 8)**.

### 2.4 Destination de secours (workspace — non préférée)

```
C:\githubprojects\tradingcampany-devops-engineering\.backups\mysql\
```

- **Hors** volume Docker `engineering_mysql_data` → mitige `down -v`.
- **Reste** sur le même hôte/disque que Docker Desktop dans beaucoup de setups → **ne clôt pas** le SPOF disque unique.
- À gitignorer lors de l’activation opérationnelle.

**Politique scripts :** défaut = `BACKUP_DEST_ROOT` ou `C:\LabBackups\tradingcampany-engineering\mysql` ; refus explicite si `OutputDir` pointe vers un chemin volume Docker détectable.

---

## 3. Chiffrement, rétention, intégrité, accès

Aligné sur [`10-backup-restore-strategy.md`](10-backup-restore-strategy.md) ; synthèse opératoire :

### Chiffrement

- Format artefact : `fyp_engineering_YYYYMMDD_HHMMSS.sql.zst.age`
- Outil : `age` (destinataire local) ou GPG symétrique lab
- Clé / identity : **hors** dépôt (ex. `C:\LabBackups\keys\` ACL restreint — **ne pas** stocker dans le volume MySQL ni dans Git)
- Interdit : SQL clair durable sur disque partagé ; echo password ; commit `.age` métier

### Rétention (engineering)

| Classe | Conservation |
|---|---|
| Quotidienne | 7 jours |
| Hebdomadaire | 4 semaines |
| Pré-changement (`pre-change`) | 14 jours |
| Copie object storage lab | 1–2 plus récents + 1 hebdo (si activé) |

Purge seulement après checklist intégrité OK sur au moins un artefact récent.

### Intégrité

- Fichier `.sha256` voisin de l’artefact
- Checklist : [`templates/backup-integrity-checklist.md`](templates/backup-integrity-checklist.md)
- Script : `scripts/backup/verify-backup-integrity.ps1` (lecture locale ; dry-run sans artefact)

### Restrictions d’accès

- MySQL bind `127.0.0.1:3307` uniquement
- Allowlist scripts : `127.0.0.1:3307/fyp_engineering` ; `:3308` **interdit**
- Dossier destination : ACL opérateur ; pas de partage réseau ouvert
- `BACKUP_EXECUTE=1` + `-IUnderstandRisk` obligatoires pour tout chemin réel futur (encore **non implémenté** dans les templates)

---

## 4. Validation dry-run (Stage 8) — résultats attendus

Commandes (depuis la racine du dépôt) :

```powershell
powershell -NoProfile -File .\scripts\backup\mysql-logical-backup.ps1 -DryRun
powershell -NoProfile -File .\scripts\backup\verify-backup-integrity.ps1 -DryRun
powershell -NoProfile -File .\scripts\backup\restore-preview.ps1 -DryRun
```

**Résultats capturés (2026-12-04) :** dry-run backup/verify/restore = **EXIT 0** ; path volume Docker interdit = **EXIT 2** ; port `:3308` = **EXIT 2**. Aucune I/O MySQL ; `DestClass: RESILIENT_HOST_PATH`.

Les codes sont aussi consignés dans [`10-backup-restore-strategy.md`](10-backup-restore-strategy.md) §13 (gap closure).

---

## 5. Restore-test futur (DIFFÉRÉ — non exécuté)

Voir procédure détaillée dans `10-backup-restore-strategy.md` §7.3 / §14.

Résumé :

1. Stack Compose **jetable** distincte (projet ≠ `tradingcampany-engineering`, volume ≠ `engineering_mysql_data`, port ex. `3317`).
2. Artefact depuis `C:\LabBackups\...` (ou secondaire/tertiaire), intégrité OK.
3. Import uniquement vers le jetable ; smoke SQL ; destruction volume jetable.
4. **Jamais** `:3308` ; **jamais** `:3307` sans double validation humaine.

**Statut :** DIFFÉRÉ Stage 8.

---

## Références

- `docker-compose.yml` — volume `engineering_mysql_data`
- `docs/ir/10-backup-restore-strategy.md`
- `docs/ir/runbooks/backup-restore-runbook.md`
- `scripts/backup/*.ps1`
