# Tests de recovery — Stage 8 (engineering)

**Agent :** 5 — Recovery Testing & Documentation  
**Dépôt :** `C:\githubprojects\tradingcampany-devops-engineering` (jamais prod)  
**Date d'exécution SAFE :** 2026-12-04 (UTC)  
**Règle :** seuls les tests **non destructifs** sont exécutés. Tout test nécessitant destruction, modif DB, recreate container ou interruption service est **DIFFÉRÉ** (documenté, non exécuté).

Ancres parallèles :
- IR : `docs/ir/01*`, playbooks `docs/ir/playbooks/`
- Backup : `docs/ir/10-backup-restore-strategy.md`, `templates/backup-integrity-checklist.md`, `scripts/backup/*`
- DR : `docs/ir/20-disaster-recovery.md`, `templates/dr-validation-checklist.md`
- Runbooks : `docs/ir/runbooks/*`
- Checklist exercice : `docs/ir/templates/recovery-test-checklist.md`

---

## 1. Matrice tests

| ID | Test | Type | Statut Stage 8 | Résultat |
|---|---|---|---|---|
| T-SAFE-01 | `docker ps` inventaire engineering + monitoring | SAFE | **PERFORMED** | Conteneurs up — voir §2 |
| T-SAFE-02 | `GET http://127.0.0.1:3000/api/health` | SAFE | **PERFORMED** | HTTP 200, `{"status":"ok"}` |
| T-SAFE-03 | `node scripts/prepare-engineering-image.mjs` | SAFE (lecture) | **PERFORMED** | READY: OUI |
| T-SAFE-04 | `node scripts/validate-monitoring.mjs --live` | SAFE | **PERFORMED** | 30 PASS / 0 WARN / 0 FAIL |
| T-SAFE-05 | Lecture présence docs IR 01/10/20 + playbooks | SAFE | **PERFORMED** | Fichiers présents (agents 1–3) |
| T-SAFE-06 | Dry-run scripts backup (`-DryRun`) | SAFE | **PERFORMED** | 3 scripts EXIT=0 ; aucune I/O DB |
| T-DEF-01 | `docker compose build app` | DESTRUCTIF runtime | **DEFERRED** | Rebuild humain |
| T-DEF-02 | `up -d` / restart / recreate app ou mysql | Interruption | **DEFERRED** | |
| T-DEF-03 | `compose down` / `down -v` / `volume rm` | Destruction possible | **DEFERRED** | |
| T-DEF-04 | mysqldump live `BACKUP_EXECUTE=1` | I/O DB | **DEFERRED** | |
| T-DEF-05 | Restore SQL live `:3307` ou jetable | Modif DB | **DEFERRED** | |
| T-DEF-06 | Snapshot volume (stop MySQL) | Downtime | **DEFERRED** | |
| T-DEF-07 | Prisma migrate / db push / seed | Modif schéma/data | **DEFERRED** | |
| T-DEF-08 | Rotation secrets + invalidation sessions | Impact auth | **DEFERRED** | |
| T-DEF-09 | Chaos kill conteneur / fill disk | Indispo volontaire | **DEFERRED** | |
| T-DEF-10 | Inject synthetic Loki (`--inject-synthetic`) | Écriture Loki lab | **DEFERRED** | Non requis Stage 8 agent 5 |

---

## 2. Résultats PERFORMED (détail)

### T-SAFE-01 — `docker ps`

Conteneurs observés (extrait) :

| Nom | Statut observé | Ports |
|---|---|---|
| `tradingcampany-engineering-app-1` | Up (healthy) | `127.0.0.1:3000->3000` |
| `tradingcampany-engineering-mysql-1` | Up (healthy) | `127.0.0.1:3307->3306` |
| `tradingcampany-monitoring-prometheus-1` | Up (healthy) | `127.0.0.1:9090` |
| `tradingcampany-monitoring-alertmanager-1` | Up (healthy) | `127.0.0.1:9093` |
| `tradingcampany-monitoring-loki-1` | Up (healthy) | `127.0.0.1:3100` |
| `tradingcampany-monitoring-grafana-1` | Up (healthy) | `127.0.0.1:3005` |
| `tradingcampany-monitoring-alloy-1` | Up | `127.0.0.1:12345` |
| `tradingcampany-monitoring-cadvisor-1` | Up (healthy) | (interne) |
| `tradingcampany-monitoring-blackbox-1` | Up | (interne) |

Note : `fyp-http-mysql` (`:3308`) visible sur l'hôte — **hors** allowlist backup/restore engineering.

### T-SAFE-02 — Health app

```text
HTTP/1.1 200 OK
cache-control: no-store
{"status":"ok"}
```

### T-SAFE-03 — prepare-engineering-image

- Sources Dockerfile/compose/security-headers/next.config/package* : OK
- Contexte build (pas d'exclusion critique `.dockerignore`) : OK
- Compose : ports `127.0.0.1`, `no-new-privileges`, `cap_drop`, `read_only`, `user 1001:1001`, `SECURITY_HSTS=false` : OK
- Présence `AUTH_SECRET`/`NEXTAUTH_SECRET`/`SECURITY_LOG_SALT` dans `.env.docker` : OK (valeurs non journalisées)
- **READY: OUI** — préalables rebuild local satisfaits (**exécution rebuild humaine différée**)

### T-SAFE-04 — validate-monitoring --live

Résumé : **30 PASS, 0 WARN, 0 FAIL**.

Points saillants :
- 11/11 cibles Prometheus UP (dont blackbox app health/home/page + MySQL TCP `:3307`)
- Pipeline Alloy → Loki sain (`compose_project=tradingcampany-engineering`, 0 drop)
- Heartbeats app `monitoring.heartbeat` visibles
- Grafana health OK ; anonyme refusé (401) ; dashboards `tc-*` provisionnés
- Alertes actives observées (état lab, **pas** un exercice chaos) : `Watchdog`, `ContainerRestarted`, `SecurityCronAuthFailure` — à traiter via playbooks IR si pertinentes, **sans** recreate

### T-SAFE-05 — Ancrage documentation

Présents au moment du test : `01-incident-response-policy.md`, `02-severity-classification.md`, `03-escalation-matrix.md`, `10-backup-restore-strategy.md`, `20-disaster-recovery.md`, playbooks (credential/account/application/suspicious-uploads/privilege-escalation/database-availability), templates evidence/timeline/backup-integrity/dr-validation, scripts `scripts/backup/*.ps1`.

### T-SAFE-06 — Dry-run backup scripts

| Script | Exit | Observation |
|---|---|---|
| `mysql-logical-backup.ps1 -DryRun` | 0 | Plan dump affiché ; `BACKUP_EXECUTE` non posé ; aucune action DB |
| `restore-preview.ps1 -DryRun` | 0 | Plan restore ; aucun import ; aucun conteneur modifié |
| `verify-backup-integrity.ps1 -DryRun` | 0 | Procédure affichée ; pas de connexion MySQL |

---

## 3. Procédures DIFFÉRÉES (ne pas exécuter sans autorisation)

Voir aussi `20-disaster-recovery.md` §10 et `10-backup-restore-strategy.md` §7/§11.

1. Rebuild / recreate / restart conteneurs engineering.
2. Toute destruction de volume (`down -v`, `volume rm`).
3. Backup/restore MySQL réel (même allowlist `:3307`) — nécessite `BACKUP_EXECUTE=1` + OK humain.
4. Restore jetable (provision port dédié) puis destroy jetable.
5. Exercices chaos et rotation massive de secrets.
6. Modifications Prisma/schema sur la DB live.

Pour rejouer un exercice complet : utiliser [`templates/recovery-test-checklist.md`](templates/recovery-test-checklist.md).

---

## 4. Verdict Stage 8 — AGENT 5

| Critère | Statut |
|---|---|
| Runbooks IR / backup / DR rédigés | OUI |
| Templates checklist recovery + rapport incident | OUI |
| Tests SAFE exécutés | OUI (T-SAFE-01…06) |
| Tests destructifs exécutés | **NON** (0) |
| Commit / push | **NON** |
| Secrets exposés dans docs | **NON** |

**Conclusion :** readiness de **validation non destructive** confirmée (app healthy, monitoring 30/30, préflight image READY). Capacité backup/restore/DR **documentée** ; exécution live **différée** selon autorisation humaine.

---

*Stage 8 — AGENT 5. Engineering only.*
