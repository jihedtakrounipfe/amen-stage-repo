# Playbook — disponibilité base de données (MySQL / Prisma)

**ID** : `PB-DB-AVAIL`  
**Sévérité par défaut** : **Critical** si MySQL down + app down ; **High** si MySQL TCP fail isolé ou erreurs Prisma massives  
**Owners** : Ops + App/Data ; IO  
**Périmètre** : MySQL `127.0.0.1:3307` (compose `tradingcampany-engineering` service `mysql`), Prisma, alertes `MySQLTcpProbeFailed`, `AppHealthcheckFailing`

---

## 1. Detection

Signaux :

- Alertmanager / Prometheus : `MySQLTcpProbeFailed` (sonde TCP via blackbox / host.docker.internal:3307).
- `AppHealthcheckFailing`, `AppHomepageDown`, `AppHttpServerError` (souvent dépendants DB) — inhibit rules Alertmanager lient MySQL → symptômes app.
- Logs app : erreurs Prisma / `DATABASE_URL` / timeouts.
- `ContainerHighMemory` / restart sur conteneur mysql (**ne pas** recreate automatiquement).
- Heartbeat / health JSON dégradé.

Vérifications **lecture seule** :

```text
docker ps --filter name=tradingcampany-engineering
curl.exe -i http://127.0.0.1:3000/api/health
```

Consulter Grafana « Santé applicative » et Alertmanager `http://127.0.0.1:9093`.

## 2. Triage

| Symptoôme | Orientation |
|---|---|
| TCP 3307 KO + app KO | Critical — DB d'abord |
| TCP OK mais erreurs SQL / disque plein | High — perf/intégrité |
| Blackbox down (`BlackboxProbeTargetDown`) | High monitoring — sondes non fiables (pas forcément DB down) |
| Maintenance locale connue | Medium — documenter fenêtre |

Différencier **indisponibilité** vs **compromission DB** (si SELECT montrent dumps anormaux / user MySQL inconnu → escalade SL + playbooks cred/app).

## 3. Containment (non destructif)

1. Evidence : alertes, `docker logs` mysql **et** app (tail borné), timeline.
2. **Ne pas** lancer `compose up --force-recreate`, `docker rm`, delete volume `engineering_mysql_data`.
3. Réduire charge : pause jobs/cron/ops agents, éviter migrations.
4. Si suspicion saturation connexions : noter ; tuning seulement avec OK Ops.
5. Isoler cause monitoring vs réelle : si Prometheus/blackbox malades, valider TCP depuis l'hôte sans credentials en clair dans la timeline.

**[DESTRUCTIVE — OK Ops + SL/IO]**

- `docker compose ... restart` / recreate du service `mysql` ou `app`.
- Restore depuis backup / wipe volume.
- `DROP` / truncate / `prisma migrate reset`.

> Par défaut engineering : **préférer le diagnostic** au recreate. Les runbooks Prometheus le rappellent explicitement.

## 4. Eradication

1. Cause typique : conteneur stopped, OOM (`mem_limit`), credentials env, disque hôte, corruption InnoDB.
2. Corriger la cause racine (config, ressources) **sans** perdre le volume.
3. Si corruption confirmée : plan restore **écrit** + OK humain avant exécution.
4. Vérifier healthcheck MySQL compose (script client) repasse healthy.

## 5. Recovery

- [ ] `MySQLTcpProbeFailed` resolved
- [ ] `/api/health` OK
- [ ] Page d'accueil / parcours Prisma OK
- [ ] Pas de storm 5xx résiduel
- [ ] Alertes app dérivées cleared (tenir compte des `inhibit_rules`)
- [ ] Aucune perte data non autorisée ; si doute → freeze volume (snapshot hôte) **avant** recreate

## 6. Coordination monitoring

- Stack monitoring est un **projet compose séparé** (`tradingcampany-monitoring`) : un `down` monitoring ne doit **pas** toucher MySQL engineering.
- Si Alloy/Loki stalled pendant l'incident dispo : continuer avec `docker logs` ; escalader aussi la chaîne de logs (aveuglement security).


## 7. Lessons learned

- Ajuster seuils / runbooks `monitoring/prometheus/rules/app-health.yml` si faux positifs.
- Documenter la capacité disque / `mem_limit` mysql (2g) si OOM récurrents.
- Rappeler : sonde TCP ≠ validation SQL métier complète.
## 8. Perte de volume / restore (orientation)

Si le volume `engineering_mysql_data` est suspecté perdu, corrompu, ou qu’un `down -v` a déjà eu lieu :

1. Geler toute nouvelle écriture destructive ; timeline + evidence.
2. Suivre [`../runbooks/backup-restore-runbook.md`](../runbooks/backup-restore-runbook.md) et [`../10-backup-restore-strategy.md`](../10-backup-restore-strategy.md) (RPO cible ≤ 24 h / RTO restore logique ≤ 60 min — **si** artefact disponible).
3. Escalade multi-composants : [`../runbooks/disaster-recovery-runbook.md`](../runbooks/disaster-recovery-runbook.md) + [`../20-disaster-recovery.md`](../20-disaster-recovery.md).
4. **Sans dump hors volume**, le RPO de fait = contenu restant du volume (souvent **perte totale** après `down -v`) — gap SPOF documenté Stage 8.
