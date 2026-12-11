# Checklist — tests de recovery (engineering)

**Usage :** exercice périodique ou post-incident.  
**Règle :** cocher d'abord les tests **SAFE**. Les tests destructifs restent **DIFFÉRÉS** jusqu'à autorisation écrite.  
**Réf. :** [`docs/ir/40-recovery-tests.md`](../40-recovery-tests.md), runbooks `docs/ir/runbooks/`, [`10-backup-restore-strategy.md`](../10-backup-restore-strategy.md), [`20-disaster-recovery.md`](../20-disaster-recovery.md).

| Champ | Valeur |
|---|---|
| Date / heure (UTC) | |
| Opérateur | |
| ID exercice / incident | |
| Autorisation destructive ? | Non (défaut) / Oui — qui : ________ |

---

## A. Garde-fous

- [ ] Périmètre = `tradingcampany-devops-engineering` uniquement
- [ ] Aucun ciblage prod / Vercel production
- [ ] Pas de commit/push requis pour l'exercice
- [ ] Secrets non collés dans ce formulaire (`***REDACTED***`)

---

## B. Tests SAFE (exécutables)

| # | Test | Commande / méthode | Pass | Notes |
|---|---|---|---|---|
| B1 | Inventaire conteneurs | `docker ps` | [ ] | |
| B2 | Health app | `curl.exe -s -i http://127.0.0.1:3000/api/health` | [ ] | Attendu 200 + `status=ok` |
| B3 | Préflight image | `node scripts/prepare-engineering-image.mjs` | [ ] | READY OUI/NON |
| B4 | Monitoring live | `npm run monitoring:verify` | [ ] | Compteur PASS/WARN/FAIL |
| B5 | Grafana health | `curl.exe -s http://127.0.0.1:3005/api/health` | [ ] | |
| B6 | Prometheus ready | `curl.exe -s http://127.0.0.1:9090/-/ready` | [ ] | |
| B7 | Alertmanager ready | `curl.exe -s http://127.0.0.1:9093/-/ready` | [ ] | |
| B8 | Loki ready | `curl.exe -s http://127.0.0.1:3100/ready` | [ ] | |
| B9 | Backup dry-run | `mysql-logical-backup.ps1 -DryRun` | [ ] | Aucune I/O dump |
| B10 | Restore preview | `restore-preview.ps1 -DryRun` | [ ] | Aucun import |
| B11 | Intégrité backup (procédure) | `verify-backup-integrity.ps1 -DryRun` | [ ] | |
| B12 | Mapping playbooks IR | Liens `docs/ir/playbooks/*` accessibles | [ ] | |

---

## C. Tests DIFFÉRÉS (documenter seulement si non autorisés)

| # | Test | Pourquoi différé | Autorisé ? | Fait ? |
|---|---|---|---|---|
| C1 | `docker compose build app` | recreate image live | [ ] | [ ] |
| C2 | `up -d --no-deps app` / restart app | interruption service | [ ] | [ ] |
| C3 | restart / recreate mysql | risque data + downtime | [ ] | [ ] |
| C4 | `compose down` | interruption stacks | [ ] | [ ] |
| C5 | `compose down -v` / `volume rm` | **destruction data** | [ ] | [ ] |
| C6 | mysqldump live (`BACKUP_EXECUTE=1`) | I/O DB + artefact sensible | [ ] | [ ] |
| C7 | Restore jetable (port allowlisté) | provision + import | [ ] | [ ] |
| C8 | Restore live `:3307` | écrasement data | [ ] | [ ] |
| C9 | Snapshot volume (stop MySQL) | downtime | [ ] | [ ] |
| C10 | Rotation secrets + invalidation sessions | impact auth | [ ] | [ ] |
| C11 | Chaos kill conteneur | indisponibilité volontaire | [ ] | [ ] |
| C12 | Prisma migrate / db push / seed | modif schéma/data | [ ] | [ ] |

---

## D. Mesures

| Métrique | Cible doc | Mesuré |
|---|---|---|
| Durée smoke SAFE (B1–B12) | ≤ 15 min | _____ min |
| RTO app (si exercice DIFFÉRÉ) | ≤ 30 min | _____ / N/A |
| RTO MySQL | ≤ 45 min | _____ / N/A |
| RTO monitoring | ≤ 20 min | _____ / N/A |
| RPO constaté | volume / dump / N/A | __________ |

---

## E. Verdict

- [ ] **PASS SAFE** — tous les B cochés ; aucun C exécuté sans autorisation
- [ ] **PASS ÉTENDU** — C autorisés exécutés + critères DR/checklist backup OK
- [ ] **FAIL** — détail : _________________________________

Follow-ups :
1. _________________________________
2. _________________________________

Signatures : Opérateur ________  Témoin (si destructif) ________
