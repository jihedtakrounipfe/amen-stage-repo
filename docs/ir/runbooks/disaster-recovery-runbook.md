# Runbook opérationnel — disaster recovery (engineering)

**Périmètre :** stacks locales `tradingcampany-engineering` + `tradingcampany-monitoring`.  
**Jamais :** prod `tradingcampany`, Vercel production, wipe non autorisé.  
**Version :** Stage 8 — AGENT 5  
**Mode :** smoke **SAFE** + décisions. Rebuild / recreate / restore / `down -v` = **DIFFÉRÉS**.

Ancres :
- Plan DR : [`docs/ir/20-disaster-recovery.md`](../20-disaster-recovery.md)
- Checklist DR : [`templates/dr-validation-checklist.md`](../templates/dr-validation-checklist.md)
- Backup : [`10-backup-restore-strategy.md`](../10-backup-restore-strategy.md) + [`backup-restore-runbook.md`](backup-restore-runbook.md)
- IR : [`01-incident-response-policy.md`](../01-incident-response-policy.md) + [`incident-response-runbook.md`](incident-response-runbook.md)
- Préflight image : `scripts/prepare-engineering-image.mjs`
- Monitoring : `scripts/validate-monitoring.mjs`

---

## 0. Déclarer un scénario DR

| Scénario | Signes | Runbook lié |
|---|---|---|
| A — App down, MySQL ok | health app KO / blackbox app fail ; mysql healthy | §2 SAFE puis §5 DIFFÉRÉ rebuild/recreate app |
| B — MySQL down | `:3307` KO / `MySQLTcpProbeFailed` | playbook [`database-availability.md`](../playbooks/database-availability.md) + backup runbook |
| C — Monitoring down | Grafana/Prom/Loki KO ; app peut rester ok | §3 SAFE monitoring |
| D — Perte volume / secrets | data absente, auth impossible | §5 DIFFÉRÉ + stratégie backup |
| E — Compromission large | security alerts Critical | IR runbook + playbooks ; DR après containment |

Cibles documentées (`20-disaster-recovery.md`) :
- RTO app ≤ 30 min (après décision humaine)
- RTO MySQL ≤ 45 min (hors restore volume)
- RTO monitoring ≤ 20 min
- RPO MySQL = état volume local (lab) sauf dump disponible

---

## 1. Phase SAFE — diagnostic (toujours en premier)

```bat
cd /d C:\githubprojects\tradingcampany-devops-engineering
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
curl.exe -s -i http://127.0.0.1:3000/api/health
node scripts/prepare-engineering-image.mjs
npm run monitoring:verify
```

Interpréter :
- Conteneurs absents vs unhealthy vs ports manquants.
- `prepare-engineering-image.mjs` → `READY: OUI` = prérequis rebuild **humains** OK (le script **ne build pas**).
- `monitoring:verify` → résumé PASS/WARN/FAIL (30 checks live attendus si stack up).

Compléter sections A–B de [`dr-validation-checklist.md`](../templates/dr-validation-checklist.md) (garde-fous + préflight secrets **présence seulement**, jamais coller les valeurs).

Secrets à vérifier **par nom de variable uniquement** (`.env.docker`) :
- `AUTH_SECRET` / `NEXTAUTH_SECRET`
- `SECURITY_LOG_SALT` (obligatoire hors test)
- `DATABASE_URL` (hôte service `mysql`)
- Tokens Blob si docs PRIVATE requis (`BLOB_*`) — fail-closed documenté dans DR §6

---

## 2. Recovery application — chemin SAFE vs DIFFÉRÉ

### SAFE (agent / opérateur lecture)

1. Confirmer `GET /api/health`.
2. Lire logs : `docker logs --tail 200 tradingcampany-engineering-app-1` (pas de restart).
3. Confirmer blackbox / Prometheus si monitoring up.
4. Si image/sources douteuses : `prepare-engineering-image.mjs` seulement.

### DIFFÉRÉ (humain — liste `20-disaster-recovery.md` §10)

1. `docker compose build app`
2. `docker compose up -d --no-deps app` (évite recreate MySQL)
3. Tag/scan Trivy (checklist prepare-engineering-image)
4. Re-smoke health + headers CSP

**Interdit agent :** recreate/restart `app-1` / `mysql-1`, `down`, `down -v`.

---

## 3. Recovery monitoring — SAFE vs DIFFÉRÉ

### SAFE

```bat
npm run monitoring:verify
curl.exe -s http://127.0.0.1:3005/api/health
curl.exe -s http://127.0.0.1:9090/-/ready
curl.exe -s http://127.0.0.1:9093/-/ready
curl.exe -s http://127.0.0.1:3100/ready
```

Vérifier dashboards provisionnés (`tc-alerts`, `tc-app-health`, `tc-containers`, `tc-security-events`) et anon Grafana = 401.

### DIFFÉRÉ

- `docker compose -f monitoring/docker-compose.monitoring.yml --env-file monitoring/.env.monitoring.local up -d` (recreate monitoring)
- Perte volumes monitoring = perte historique métriques/logs **local** seulement (pas MySQL métier)

Isolation : recovery monitoring **ne doit pas** toucher `engineering_mysql_data`.

---

## 4. Dépendances DB — SAFE vs DIFFÉRÉ

### SAFE

- `docker ps` : `tradingcampany-engineering-mysql-1` healthy
- Sonde TCP blackbox `host.docker.internal:3307` via Prometheus / validate-monitoring
- Ne pas ouvrir un shell SQL « pour tester un DROP »

### DIFFÉRÉ

- Dump / restore : [`backup-restore-runbook.md`](backup-restore-runbook.md)
- Reset credentials sur volume déjà initialisé (souvent incompatible sans recreate data)
- `down -v` / `volume rm engineering_mysql_data`

---

## 5. Critères d'acceptation post-recovery

Minimum « service engineering rétabli » (aligné DR §9) :

- [ ] Préflight `prepare-engineering-image.mjs` READY OUI (si rebuild envisagé)
- [ ] MySQL healthy
- [ ] App `GET /api/health` = ok
- [ ] `SECURITY_LOG_SALT` présent dans `.env.docker` (booléen présence)
- [ ] Blob privé OK **ou** fail-closed vérifié si applicable
- [ ] Monitoring up **ou** hors scope explicite
- [ ] Aucun volume engineering détruit pendant l'opération
- [ ] Checklist [`dr-validation-checklist.md`](../templates/dr-validation-checklist.md) sections G–H
- [ ] Tests recovery : [`40-recovery-tests.md`](../40-recovery-tests.md) + [`recovery-test-checklist.md`](../templates/recovery-test-checklist.md)

---

## 6. Actions DIFFÉRÉES — récapitulatif (ne pas exécuter en Stage 8 agent)

1. Rebuild / tag / recreate app
2. Restart app ou mysql
3. `compose down` / `down -v` / `volume rm`
4. mysqldump / restore SQL / Prisma migrate|db push|seed
5. Reset credentials volume MySQL
6. Rotation forcée secrets + invalidation sessions
7. Chaos (kill conteneur, fill disk, revoke Blob live)
8. Restore volume de secours en écriture sur live

---

*Stage 8 — AGENT 5. Exercice DR live non exécuté ; smoke SAFE seulement.*
