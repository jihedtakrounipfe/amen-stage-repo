# Runbook opérationnel — réponse aux incidents (engineering)

**Périmètre :** dépôt `tradingcampany-devops-engineering` uniquement (jamais prod `tradingcampany`).  
**Stacks :** `tradingcampany-engineering` (app + MySQL) et `tradingcampany-monitoring`.  
**Version :** Stage 8 — AGENT 5  
**Mode :** procédures **SAFE / non destructives** par défaut. Toute action destructive = **DIFFÉRÉE** + autorisation humaine.

Ancres documentaires (agents parallèles) :
- Politique : [`docs/ir/01-incident-response-policy.md`](../01-incident-response-policy.md)
- Sévérité : [`docs/ir/02-severity-classification.md`](../02-severity-classification.md)
- Escalade : [`docs/ir/03-escalation-matrix.md`](../03-escalation-matrix.md)
- Playbooks : [`docs/ir/playbooks/`](../playbooks/)
- Backup : [`docs/ir/10-backup-restore-strategy.md`](../10-backup-restore-strategy.md)
- DR : [`docs/ir/20-disaster-recovery.md`](../20-disaster-recovery.md)
- Templates preuves / timeline : [`evidence-preservation.md`](../templates/evidence-preservation.md), [`incident-timeline.md`](../templates/incident-timeline.md)
- Rapport final : [`incident-report.md`](../templates/incident-report.md)

---

## 0. Garde-fous immédiats

| Règle | Détail |
|---|---|
| Isolation | Ports `127.0.0.1` seulement (3000 app, 3307 MySQL, 9090/9093/3100/3005 monitoring). |
| Lecture d'abord | `docker ps`, logs, Grafana, Alertmanager, health GET — **avant** toute action. |
| Pas de recreate | Interdit sans OK humain : `compose up --force-recreate`, `restart`, `rm -f`, `down`, `down -v`. |
| Pas de wipe data | Interdit sans OK : DROP/truncate, Prisma reset, delete volume `engineering_mysql_data`, wipe Blob. |
| Secrets | Remplacer par `***REDACTED***` dans tickets/rapports. Ne pas coller `.env.docker`. |
| Monitoring local | Receivers Alertmanager = locaux uniquement ; pas de webhook Internet. |

---

## 1. Détection (SAFE)

1. Alertmanager : `http://127.0.0.1:9093/#/alerts`
2. Grafana (Alertes / Sécurité / Santé) : `http://127.0.0.1:3005`
3. Prometheus targets : `http://127.0.0.1:9090/targets`
4. Santé app (vivacité process uniquement) :

```bat
curl.exe -s -i http://127.0.0.1:3000/api/health
```

Attendu : HTTP 200 et `{"status":"ok"}`.

5. Inventaire conteneurs (lecture) :

```bat
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

6. Validation monitoring non destructive :

```bat
npm run monitoring:verify
```

(`node scripts/validate-monitoring.mjs --live`)

Si signal sécurité Loki (`logger="security"`) → playbook correspondant (§3).

---

## 2. Triage

1. Attribuer un **ID incident** (ex. `IR-ENG-YYYYMMDD-NN`).
2. Classer Critical / High / Medium / Low via [`02-severity-classification.md`](../02-severity-classification.md).
3. Désigner Incident Owner (+ Scribe) via [`03-escalation-matrix.md`](../03-escalation-matrix.md).
4. Ouvrir timeline : [`templates/incident-timeline.md`](../templates/incident-timeline.md).
5. Geler les preuves **en lecture** : [`templates/evidence-preservation.md`](../templates/evidence-preservation.md).
   - `docker logs --tail 500 <conteneur>` (pas de truncate).
   - Captures Grafana / Alertmanager locales.
   - **Ne pas** redémarrer pour « nettoyer » les logs.

---

## 3. Orientation playbook

| Symptôme / alerte | Playbook |
|---|---|
| Fuite jeton / secret / `.env` | [`playbooks/credential-exposure.md`](../playbooks/credential-exposure.md) |
| Session / compte compromis | [`playbooks/account-compromise.md`](../playbooks/account-compromise.md) |
| App compromise / anomaly | [`playbooks/application-compromise.md`](../playbooks/application-compromise.md) |
| Uploads suspects / Blob | [`playbooks/suspicious-uploads.md`](../playbooks/suspicious-uploads.md) |
| Élévation RBAC | [`playbooks/privilege-escalation.md`](../playbooks/privilege-escalation.md) |
| MySQL / app down | [`playbooks/database-availability.md`](../playbooks/database-availability.md) |
| Perte large / restore | [`backup-restore-runbook.md`](backup-restore-runbook.md) + [`10-backup-restore-strategy.md`](../10-backup-restore-strategy.md) |
| Indisponibilité multi-composants | [`disaster-recovery-runbook.md`](disaster-recovery-runbook.md) + [`20-disaster-recovery.md`](../20-disaster-recovery.md) |

---

## 4. Containment (non destructif par défaut)

Actions **autorisées sans recreate** :
- Restreindre l'accès local (sessions ops, révocation jetons **uniquement** si playbook + OK).
- Isoler le poste opérateur ; ne pas exposer de ports hors `127.0.0.1`.
- Continuer la collecte de preuves (logs, métriques).
- Documenter hypothèse et impact.

Actions **DIFFÉRÉES** (Security Lead + témoin) :
- Rotation massive secrets (`AUTH_SECRET`, `SECURITY_LOG_SALT`, tokens Blob).
- Kill / recreate conteneurs.
- Invalidation globale des sessions.
- Restore DB live (`:3307`).

---

## 5. Éradication et recovery

1. Suivre le playbook jusqu'à cause identifiée.
2. Recovery app / monitoring : runbook DR (smoke SAFE).
3. Vérifs post-containment **SAFE** :
   - `curl.exe -s http://127.0.0.1:3000/api/health` → ok
   - `npm run monitoring:verify` (si monitoring dans le périmètre)
   - `node scripts/prepare-engineering-image.mjs` (préflight — **ne build pas**)
4. Cocher [`templates/recovery-test-checklist.md`](../templates/recovery-test-checklist.md).

---

## 6. Clôture

1. Remplir [`templates/incident-report.md`](../templates/incident-report.md).
2. Critères de clôture : politique §7 (`01-incident-response-policy.md`).
3. Lister follow-ups (règle Loki, test HTTP security, gap backup, etc.).
4. Aucun secret réel dans le rapport ; pas de commit/push IR.

---

## 7. Commandes SAFE de référence

```bat
cd /d C:\githubprojects\tradingcampany-devops-engineering
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
curl.exe -s -i http://127.0.0.1:3000/api/health
node scripts/prepare-engineering-image.mjs
npm run monitoring:verify
```

**Ne pas exécuter** ici : `docker compose down`, `down -v`, `up --force-recreate`, `mysqldump` live, restore SQL, Prisma migrate/db push/seed, chaos kill.

---

*Stage 8 — AGENT 5 (Recovery Testing & Documentation). Engineering only.*
