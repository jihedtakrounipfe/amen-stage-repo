# Justification RPO / RTO — engineering (Stage 8)

> **Périmètre** : `tradingcampany-devops-engineering` uniquement (jamais prod).
> **Mode** : documentation only — aucun dump, restore, recreate/restart, ni exercice destructif exécuté ici.
> **Références (lecture seule, non modifiées par cet agent)** :
> - Stratégie backup : [`10-backup-restore-strategy.md`](10-backup-restore-strategy.md)
> - Monitoring IR : [`30-monitoring-incident-alerting.md`](30-monitoring-incident-alerting.md)
> - DR opérationnel : [`20-disaster-recovery.md`](20-disaster-recovery.md)

---

## 1. Verdict

| Élément | Statut | Motif court |
|---|---|---|
| **RPO ≤ 24 h** (cible proposée backup) | **PROVISIONAL** | Destination hors volume documentée (SPOF architecture RESOLVED) ; **aucun** dump réel ni job planifié → RPO de fait = volume |
| **RPO ≤ 1 h** (pré-changement destructif) | **PROVISIONAL** | Dépend d’un dump ad hoc humain autorisé — procédure doc, **non exécutée / non mesurée** |
| **RTO ≤ 60 min** (restore logique DB) | **PROVISIONAL** | Hypothèse « artefact valide + opérateur + Docker sain » ; **aucun** restore testé |
| **RTO app ≤ 30 / MySQL ≤ 45 / mon. ≤ 20 min** (redémarrage stack) | **PROVISIONAL** | Documentés et plausibles pour lab local ; **aucun** exercice live Stage 8 |

**Verdict global Stage 8 gap closure (AGENT 3)** : **PROVISIONAL** — les cibles RPO ≤ 24 h et RTO ≤ 60 min sont **cohérentes comme objectifs proposés** pour un lab local, mais **non justifiées comme capacités actuelles** faute de copie hors volume et de preuve chronométrée.

Pour passer à **JUSTIFIED**, il faudrait au minimum (hors fenêtre agent / hors Stage 8 auto) :

1. Au moins un dump logique allowlisté réel + checklist intégrité PASS.
2. Un restore sur instance jetable (ou restore contrôlé autorisé) avec **durée mesurée ≤ 60 min**.
3. Un job ou runbook humain prouvant une fraîcheur dump ≤ 24 h (ou dump pré-changement ≤ 1 h quand applicable).
4. Mise à jour de ce document avec horodatages / IDs d’exercice (sans secrets).

---

## 2. Cibles proposées vs capacités testées

| Métrique | Cible **proposée** | Capacité **actuelle documentée** | Capacité **testée** |
|---|---|---|---|
| RPO MySQL métier | ≤ 24 h (jours ouvrés) | **RPO de fait** = état du volume `engineering_mysql_data` uniquement | **Non testée** (pas de dump réel) |
| RPO pré-changement | ≤ 1 h | Runbook dump dry-run disponible ; exécution réelle différée | **Non testée** |
| RTO restore logique | ≤ 60 min si artefact valide | Scripts dry-run + procédure documentée dans `10-backup-*` | **Non testée** |
| RTO validation jetable | ≤ 90 min | Stack jetable **pas** as-code ; port futur typique `3317` | **Non testée** |
| RTO redémarrage app | ≤ 30 min après décision humaine | Compose + préflight `prepare-engineering-image.mjs` | **Non exécuté** (interdit agent) |
| RTO MySQL healthy | ≤ 45 min **hors** restore volume | Healthcheck `SELECT 1` ; volume SPOF | **Non exécuté** |
| RTO monitoring | ≤ 20 min | Stack isolée + `validate-monitoring.mjs` | Préflight doc / SAFE seulement |
| Perte volume (`down -v`) | Couverture via artefact restore | **Non couvert** tant qu’aucun dump hors volume | Scénario **DEFERRED** (`40-recovery-tests`) |

> Règle de lecture : une ligne « cible proposée » **ne doit jamais** être citée comme SLA atteint sans case « capacité testée » remplie.

---

## 3. Support architectural (preuve)

### 3.1 Ce que l’architecture documentée **supporte aujourd’hui**

- Persistance MySQL via volume nommé `engineering_mysql_data` → `/var/lib/mysql`.
- Survie aux `docker compose down` **sans** `-v`.
- Redémarrage logique app/MySQL/monitoring décrit dans [`20-disaster-recovery.md`](20-disaster-recovery.md) (humain).
- Scripts backup en **dry-run** (`scripts/backup/*.ps1`) avec allowlist `127.0.0.1:3307` / `fyp_engineering` — voir [`10-backup-restore-strategy.md`](10-backup-restore-strategy.md).
- Observabilité locale (Prometheus/Grafana/Loki) pour détecter indispo — voir [`30-monitoring-incident-alerting.md`](30-monitoring-incident-alerting.md) ; **pas** d’alerte « âge du dernier dump ».

### 3.2 Ce que l’architecture **ne supporte pas** (gaps bloquant JUSTIFIED)

| Gap | Impact RPO/RTO |
|---|---|
| Aucun artefact dump hors volume (destination documentée mais non peuplée ; SPOF disque/Docker Desktop/WSL2) | Perte volume ⇒ **RPO = totalité des données locales** (≠ ≤ 24 h) |
| Pas de `mysqldump` réel / pas de job planifié | Cible ≤ 24 h **non réalisable** en l’état |
| Pas de chiffrement / checksum appliqués à un artefact | Intégrité restore non prouvée |
| Pas d’instance jetable restore-test | RTO ≤ 60/90 min **non chronométrable** sans risque live |
| Binlog / PITR absents | Pas de RPO fin ; ≤ 1 h seulement via dump ad hoc |
| Exercices DR destructifs **DIFFÉRÉS** | Aucune preuve empirique des RTO redémarrage |

**Conclusion architecturale** : les cibles ≤ 24 h / ≤ 60 min sont **compatibles** avec le design documenté (destination `C:\LabBackups\...` + scripts dry-run), mais **non supportées** par le runtime actuel (**pas de dump réel** ; RPO de fait = volume).

---

## 4. Dépendances

| Dépendance | Requis pour | État |
|---|---|---|
| Volume `engineering_mysql_data` intact | Continuité sans restore | SPOF opérationnel (architecture sortie RESOLVED ; dump absent) |
| Artefact dump chiffré + `.sha256` valide | RPO ≤ 24 h / RTO restore ≤ 60 min | **Absent** |
| `.env.docker` complet (`MYSQL_*`, `DATABASE_URL`, `AUTH_*`, `SECURITY_LOG_SALT`) | Tout RTO app/DB | Hors Git ; présence humaine |
| Image `tradingcampany-engineering-app:local` ou rebuild autorisé | RTO app ≤ 30 min | Préflight script only |
| Docker Desktop / engine sain + espace disque | Tous les RTO | Hypothèse lab |
| Opérateur disponible pendant la fenêtre | Tous les RTO « après décision humaine » | Hypothèse process |
| Stack jetable allowlistée (si restore-test) | Preuve RTO sans toucher live | **Non provisionnée** |
| Monitoring up (optionnel pour restore DB) | Détection / clôture | Stack distincte ; règles IR éventuellement non rechargées live (voir agent 2 / `30-*`) |

---

## 5. Hypothèses (cibles proposées)

Ces hypothèses sont celles de [`10-backup-restore-strategy.md`](10-backup-restore-strategy.md) §8, reprises pour cohérence DR :

1. Environnement **lab local isolé** — pas un engagement production.
2. Opérateur formé disponible dès la décision GO.
3. Docker et disque hôte sains (pas d’incident stockage hôte concurrent).
4. Dump **déjà** produit, chiffré, hors volume live, checklist intégrité OK **avant** de compter le RTO restore ≤ 60 min.
5. Volume MySQL de taille lab (petit) — pas de multi-Go non caractérisé.
6. Pas de HA / réplica / binlog shipping — RPO borné par fréquence de dump uniquement.
7. Aucune confusion de cible avec MySQL HTTP tmpfs `:3308` (allowlist engineering `:3307`).
8. Monitoring peut être hors scope d’un restore DB sans invalider le RTO DB, si déclaré.

Si une hypothèse tombe (ex. pas d’artefact, disque plein, volume déjà détruit sans dump), les cibles proposées **ne s’appliquent plus** ; rester sur le **RPO de fait** (volume) et escalader selon playbook database-availability + runbooks backup/DR.

---

## 6. Cohérence DR ↔ backup ↔ monitoring

| Source | Dit | Alignement AGENT 3 |
|---|---|---|
| `10-backup-*` / `11-*` | SPOF architecture **RESOLVED** ; RPO/RTO restore = **proposés** | Confirmé **PROVISIONAL** (pas de dump) |
| `20-disaster-recovery.md` | RTO redémarrage 30/45/20 ; RPO de fait = volume | Conservé ; distinction renforcée vs cibles backup |
| `30-monitoring-*` | Détection indispo ; pas de preuve RPO dump | Référencé ; ne justifie pas RPO ≤ 24 h |
| `40-recovery-tests.md` | Dump/restore/volume = **DEFERRED** | Confirme absence de capacité testée |
| Index `00-INDEX.md` | Synthèse RPO/RTO | Mis à jour : statut **PROVISIONAL** |

Les RTO DR (redémarrage stack) et le RTO backup (restore logique) **ne sont pas interchangeables** :

- **Sans perte de volume** : viser RTO app/MySQL documentés (redémarrage).
- **Avec perte de volume / corruption** : viser RTO restore ≤ 60 min **seulement si** artefact ; sinon RPO = perte totale locale jusqu’à reconstruction/seed.

---

## 7. Critères de promotion PROVISIONAL → JUSTIFIED

Checklist minimale (humaine, hors agent) — tracer dans [`templates/dr-validation-checklist.md`](templates/dr-validation-checklist.md) section RPO/RTO :

- [ ] Dump réel allowlisté daté ≤ 24 h (ou dump pré-changement ≤ 1 h)
- [ ] Checklist intégrité backup PASS (réf. template backup agent 1)
- [ ] Restore chronométré terminé ≤ 60 min (jetable de préférence)
- [ ] Smoke DB + `/api/health` post-restore
- [ ] Écarts documentés ; ce fichier basculé à **JUSTIFIED** avec date/opérateur

---

*Stage 8 — AGENT 3 (RPO/RTO AND DR CONSISTENCY). Engineering only. Doc only.*
