# Index Stage 8 — Incident Response, Backup & DR

**Dépôt :** `tradingcampany-devops-engineering` (jamais prod `tradingcampany`).  
**Statut :** documentation opérationnelle + scripts dry-run ; validations SAFE uniquement.

## Cartographie

| Zone | Fichiers |
|---|---|
| Politique IR | [`01-incident-response-policy.md`](01-incident-response-policy.md), [`02-severity-classification.md`](02-severity-classification.md), [`03-escalation-matrix.md`](03-escalation-matrix.md) |
| Backup | [`10-backup-restore-strategy.md`](10-backup-restore-strategy.md) · [`11-backup-resilience-destination.md`](11-backup-resilience-destination.md) (**SPOF architecture RESOLVED** ; dump réel DIFFÉRÉ) · scripts `scripts/backup/*.ps1` · [`templates/backup-integrity-checklist.md`](templates/backup-integrity-checklist.md) |
| DR | [`20-disaster-recovery.md`](20-disaster-recovery.md) · [`templates/dr-validation-checklist.md`](templates/dr-validation-checklist.md) · [`12-rpo-rto-justification.md`](12-rpo-rto-justification.md) (**PROVISIONAL**) |
| Monitoring / alerting IR | [`30-monitoring-incident-alerting.md`](30-monitoring-incident-alerting.md) · [`31-ir-rules-activation.md`](31-ir-rules-activation.md) · règles `incident-response.yml` (**VALIDATED BUT NOT LOADED**) |
| Tests recovery | [`40-recovery-tests.md`](40-recovery-tests.md) · [`templates/recovery-test-checklist.md`](templates/recovery-test-checklist.md) |
| Playbooks (6) | [`playbooks/`](playbooks/) — credential, account, application, suspicious-uploads, privilege-escalation, database-availability |
| Runbooks | [`runbooks/incident-response-runbook.md`](runbooks/incident-response-runbook.md), [`runbooks/backup-restore-runbook.md`](runbooks/backup-restore-runbook.md), [`runbooks/disaster-recovery-runbook.md`](runbooks/disaster-recovery-runbook.md) |
| Templates IR | [`templates/evidence-preservation.md`](templates/evidence-preservation.md), [`templates/incident-timeline.md`](templates/incident-timeline.md), [`templates/incident-report.md`](templates/incident-report.md) |

## Sévérités IR (alignées)

**Critical · High · Medium · Low** — grille [`02-severity-classification.md`](02-severity-classification.md) ; SLA réaction dans [`03-escalation-matrix.md`](03-escalation-matrix.md). Les labels Alertmanager `critical|warning|info` alimentent le triage mais ne remplacent pas la grille IR.

## RPO / RTO (synthèse)

**Statut Stage 8 :** **PROVISIONAL** — preuve détaillée : [`12-rpo-rto-justification.md`](12-rpo-rto-justification.md).  
Cibles **proposées** ≠ capacités **testées** (destination hors volume documentée ; **aucun dump réel** ; exercices DEFERRED).

| Métrique | Cible proposée | État actuel |
|---|---|---|
| RPO cible (backup) | ≤ 24 h ; ≤ 1 h avant changement destructif | **PROVISIONAL** — pas de dump hors volume |
| RTO restore logique | ≤ 60 min (si artefact valide) | **PROVISIONAL** — non chronométré |
| RPO de fait (DR lab) | — | État du volume `engineering_mysql_data` (SPOF opérationnel tant qu'aucun artefact hors volume) |
| RTO DR app / MySQL / monitoring | ≤ 30 / ≤ 45 (hors restore volume) / ≤ 20 min | **PROVISIONAL** — doc only, pas d'exercice live |

## Gaps connus (non bloquants ops engineering)

1. Architecture SPOF **RESOLVED** (docs 10/11 + dry-run) mais **aucun dump réel** hors volume → RPO ≤ 24 h / RTO restore ≤ 60 min restent **PROVISIONAL**.
2. Règles `incident-response.yml` : **VALIDATED BUT NOT LOADED** (promtool OK ; pas de SIGHUP/reload) — voir `30` / `31`.
3. Exercices DR / restore destructifs **DIFFÉRÉS** → pas de capacité RTO testée.

## Scripts backup (dry-run only)

- `scripts/backup/mysql-logical-backup.ps1`
- `scripts/backup/restore-preview.ps1`
- `scripts/backup/verify-backup-integrity.ps1`
