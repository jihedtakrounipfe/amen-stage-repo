# Monitoring, alerting et reponse a incident (IR) — Stage 8

**Depot** : `tradingcampany-devops-engineering` (jamais prod).  
**Agents** : AGENT 4 (baseline) · AGENT 2 MONITORING RULES (gap closure 2026-12-04).  
**Perimetre** : stack `tradingcampany-monitoring` (127.0.0.1 uniquement) + evenements securite emis par l'app engineering.  
**Date de validation live** : 2026-12-04.  
**Statut regles IR** : **VALIDATED BUT NOT LOADED**

---

## 1. Objectif

Documenter la chaine complete **collecte → detection → routage → consultation**, les severites, la reduction de bruit, et les ecarts (gaps) a traiter lors d'un prochain cycle de maintenance monitoring — **sans recreer / redemarrer** les stacks engineering ou monitoring pendant cette etape.

---

## 2. Architecture (lecture seule)

```
App engineering (stdout JSON logger=security)
        │
        ▼
Alloy (discovery.docker projet=tradingcampany-engineering, labels bornes)
        │
        ▼
Loki (+ ruler : monitoring/loki/rules/fake/security-events.yml)
        │  remote-write series ALERTS
        ▼
Prometheus (rules/*.yml + cAdvisor + blackbox)
        │
        ▼
Alertmanager (receivers locaux, AUCUNE notif sortante)
        │
        ▼
Grafana 127.0.0.1:3005 (dashboards tc-security-events, tc-alerts, tc-app-health, tc-containers)
```

### Ports publies (tous `127.0.0.1`)

| Service        | URL locale                         |
|----------------|------------------------------------|
| Prometheus     | http://127.0.0.1:9090              |
| Alertmanager   | http://127.0.0.1:9093              |
| Loki           | http://127.0.0.1:3100              |
| Grafana        | http://127.0.0.1:3005              |
| Alloy UI       | http://127.0.0.1:12345             |
| blackbox/cAdvisor | **non publies** (scrape interne) |

Application sondee via `host.docker.internal` : app `127.0.0.1:3000`, MySQL `127.0.0.1:3307`.

---

## 3. Collecte des evenements de securite

### Pipeline Alloy (`monitoring/alloy/config.alloy`)

- Filtre Docker : `com.docker.compose.project=tradingcampany-engineering` uniquement.
- Socket Docker monte **en lecture seule**.
- Labels de flux **bornes** : `container`, `service`, `compose_project`, `stream`, puis whitelist `logger=security`, `level`, `event`.
- **Jamais** labels : `ip_hash`, `user_ref`, `route` (restent dans le JSON de ligne).
- Masquage defensif : e-mails, secrets, bearer, segments de chemin type jeton.

### Evenements whitelistes (event)

| Event | Role IR |
|-------|---------|
| `auth.login_failure` | Echecs d'authentification / brute force |
| `auth.login_throttled` | Limiteur actif |
| `auth.login_success` / `auth.logout` | Contexte (pas d'alerte dediee) |
| `auth.session_invalid` | Sessions invalides / rotation secret |
| `authz.denied` | Violations RBAC / enumeration |
| `document.download_denied` | Acces documents refuses (IDOR potentiel) |
| `share.token_invalid` / `share.token_expired` | Sondage de liens (expired : collecte seule) |
| `rate_limit.exceeded` | Abus API / scraping |
| `security.anomaly_detected` | Anomalie applicative critique |
| `cron.auth_failure` | Secret cron invalide / sonde externe |
| `monitoring.heartbeat` | Preuve pipeline stdout→Alloy→Loki |

### Observation live (2026-12-04, fenetre 1h LogQL)

- `monitoring.heartbeat` : 65
- `authz.denied` : 1
- `cron.auth_failure` : 1 → alerte **SecurityCronAuthFailure** firing (ruler Loki)
- `document.download_denied` : 1

---

## 4. Matrice detection × severite × receiver

### 4.1 Alertes securite (ruler Loki → Alertmanager `local-security`)

| Alerte | Condition | Severity | Couverture |
|--------|-----------|----------|------------|
| SecurityLoginFailureBurst | >10 `auth.login_failure` / 5m | warning | Failed auth / brute force |
| SecurityLoginFailureFlood | >50 / 5m | critical | Attaque massive |
| SecurityLoginThrottled | >0 `auth.login_throttled` / 5m | warning | Limiteur |
| SecurityAnomalyDetected | >0 `security.anomaly_detected` / 5m | critical | Anomalies auth / logique |
| SecurityAuthzDeniedSpike | >20 `authz.denied` / 10m | warning | RBAC / escalade |
| SecurityShareTokenInvalidSpike | >10 / 10m | warning | Guessing partage |
| SecurityDocumentDownloadDeniedSpike | >10 / 10m | warning | Documents refuses |
| SecurityRateLimitExceededSpike | >50 / 10m | warning | Rate limit |
| SecurityCronAuthFailure | >0 / 15m | critical | Auth cron |
| SecuritySessionInvalidSpike | >30 / 10m | info | Sessions |

### 4.2 Disponibilite applicative (Prometheus `app-health.yml`)

| Alerte | Severity | Receiver |
|--------|----------|----------|
| AppHealthcheckFailing | critical | local-critical |
| AppHttpServerError | critical | local-critical |
| MySQLTcpProbeFailed | critical | local-critical |
| AppHomepageDown | warning | local-warning |
| AppProbeLatencyHigh / AppPageLatencyHigh | warning | local-warning |
| AppAvailabilityBelowSLO | warning | local-warning |

### 4.3 Sante / redemarrages conteneurs (`containers.yml`)

| Alerte | Severity | Notes |
|--------|----------|-------|
| ContainerRestarted | warning | Tout changement `start_time` en 15m (bruyant apres redeploy) |
| ContainerHighCpu / ContainerHighMemory | warning | Seuils 80 % CPU / 90 % mem |
| ContainerMetricsMissing | warning | cAdvisor sans conteneur app |

### 4.4 Escalades IR (`incident-response.yml`) — **VALIDATED BUT NOT LOADED**

Fichier : `monitoring/prometheus/rules/incident-response.yml`.

| Alerte | Severity | But |
|--------|----------|-----|
| ContainerRestartLoop | critical | ≥3 redemarrages / 30m (crash-loop) |
| AppDownWithRecentRestart | critical | Healthcheck KO + restart app recent |
| SecurityObservabilityBlind | critical | Ruler Loki en echec **ou** drops Alloy→Loki |

Voir §12 (cause racine gap closure) et procedure d'activation : [`31-ir-rules-activation.md`](31-ir-rules-activation.md).

### 4.5 Auto-surveillance monitoring (`monitoring-stack.yml`)

Watchdog (blackhole), ScrapeTargetDown, BlackboxProbeTargetDown, echecs de regles Prometheus/Loki, drops Alloy, etc.

---

## 5. Routage Alertmanager & reduction de bruit

Fichier : `monitoring/alertmanager/alertmanager.yml`.

### Routes

1. `Watchdog` → `blackhole`
2. `category="security"` → `local-security` (`group_by: [alertname, event]`, `group_wait: 10s`, `repeat: 1h`)
3. `severity="critical"` → `local-critical` (`group_wait: 10s`, `repeat: 1h`)
4. `severity="warning"` → `local-warning`
5. `severity="info"` → `local-info` (`repeat: 12h`)
6. defaut → `local-default`

`group_by` racine : `[alertname, severity, service]` — dedup / regroupement.

**Aucune integration sortante** (email/Slack/webhook Internet) : consultation UI/API locale uniquement.

### Inhibit rules existantes (anti-bruit)

- `AppHealthcheckFailing` masque symptomes pages/latence/SLO.
- `MySQLTcpProbeFailed` masque pages/5xx/latence page.
- `BlackboxProbeTargetDown` masque sondes app/MySQL/SLO.
- critical masque warning **si meme** `alertname` + `service`.

### Gaps anti-bruit (diffs proposes, non appliques)

```yaml
# A ajouter sous inhibit_rules (prochain reload Alertmanager) :
  - source_matchers: ['alertname="SecurityLoginFailureFlood"']
    target_matchers: ['alertname="SecurityLoginFailureBurst"']
  - source_matchers: ['alertname=~"SecurityLoginFailureBurst|SecurityLoginFailureFlood"']
    target_matchers: ['alertname="SecurityLoginThrottled"']
  - source_matchers: ['alertname="ContainerRestartLoop"']
    target_matchers: ['alertname="ContainerRestarted"']
    equal: [name]
  - source_matchers: ['alertname="AppDownWithRecentRestart"']
    target_matchers: ['alertname=~"AppHealthcheckFailing|ContainerRestarted"']
  - source_matchers: ['alertname="SecurityObservabilityBlind"']
    target_matchers: ['alertname=~"LokiRulerEvaluationFailures|AlloyLokiWriteDropping"']
```

**Pourquoi non applique maintenant** : modification YAML Alertmanager sans restart n'a aucun effet live ; restart interdit pour cette etape.

---

## 6. Couverture vs exigences AGENT 4

| Exigence | Statut | Preuve |
|----------|--------|--------|
| Collecte security events | **OK** | Alloy whitelist + Loki labels + heartbeat |
| Routing / severity | **OK** | Routes AM + labels severity/category |
| Anomalies auth | **OK** | SecurityAnomalyDetected, login burst/flood |
| Violations RBAC | **OK** | SecurityAuthzDeniedSpike (+ dashboard role) |
| Failed auth | **OK** | login_failure / throttled / cron.auth_failure |
| Container health / restarts | **OK** (+ escalade IR sur disque) | ContainerRestarted ; ContainerRestartLoop propose |
| App availability | **OK** | blackbox health/home/page + SLO |
| Dedup / noise | **Partiel** | group_* + inhibits app ; manque inhibits security Burst/Flood/Throttled |
| Ports 127.0.0.1 | **OK** | compose + validate-monitoring politique statique |

---

## 7. Gaps restants (hors diffs AM ci-dessus)

1. **`ContainerRestarted` sans label `service`** : le `group_by` racine AM utilise `service` → regroupement moins efficace pour les conteneurs. Correction future dans `containers.yml` (hors ecriture exclusive de cet agent).
2. **`share.token_expired`** collecte mais **pas d'alerte** ruler (seul `share.token_invalid` alerte).
3. **`SecurityLoginThrottled` a `> 0`** : tres sensible ; souvent redondant avec Burst → inhibit propose.
4. **`SecurityCronAuthFailure` a `> 0`** : une seule occurrence (ex. sonde / secret desync) declenche critical — utile en IR, mais bruit potentiel en labo.
5. **Pas de notification push** : volontaire (local-only) ; webhook local documente en commentaire dans `alertmanager.yml`.
6. **`incident-response.yml` non charge live** — cause racine §12 ; activation separee [`31-ir-rules-activation.md`](31-ir-rules-activation.md).
7. **Playbooks IR** : 6 fichiers presents sous `docs/ir/playbooks/` (credential, account, application, suspicious-uploads, privilege-escalation, database-availability) ; les annotations d'alertes restent un resume operateur, pas un substitut du playbook.
8. **Pas de correlation multi-ip_hash** en alerte (cardinalite) : analyse manuelle via LogQL `| json` sur Grafana Explore.

---

## 8. Consultation IR (runbook operateur local)

1. **Alertes actives** : http://127.0.0.1:9093/#/alerts ou Grafana dashboard `tc-alerts`.
2. **Securite** : Grafana `tc-security-events` — ne jamais afficher IP en clair (utiliser `ip_hash` en Explore si besoin).
3. **Dispo** : `tc-app-health` + curl `http://127.0.0.1:3000/api/health`.
4. **Conteneurs** : `tc-containers` + `docker inspect` / `docker logs --since` (sans recreate).
5. **Chaine logs** : Alloy UI `http://127.0.0.1:12345` — verifier drops = 0.
6. **Validation** : `node scripts/validate-monitoring.mjs --live` (lecture seule OK).

---

## 9. Resultats `validate-monitoring.mjs --live` (exacts)

Commande : `node scripts/validate-monitoring.mjs --live`  
**Resume : 30 PASS, 0 WARN, 0 FAIL**

```
[PASS] Politique statique (images epinglees, ports 127.0.0.1, socket :ro, Grafana durci, aucun secret en clair)
[PASS] monitoring/.env.monitoring.local ignore par git
[PASS] docker compose config --quiet (env : monitoring\.env.monitoring.local)
[PASS] docker compose config --services
[PASS] promtool check config (prom/prometheus:v3.5.0) — SUCCESS: 4 rule files found
[PASS] promtool check rules (4 fichiers)
[PASS] promtool test rules (tests unitaires d'alertes)
[PASS] amtool check-config (prom/alertmanager:v0.28.1)
[PASS] amtool config routes test (routage par severite / categorie)
[PASS] loki -verify-config (grafana/loki:3.5.3)
[PASS] Regles Loki : structure (severity/summary/description/runbook) et cardinalite
[PASS] Loki ephemere grafana/loki:3.5.3 : syntaxe LogQL (format_query) + chargement ruler
[PASS] alloy fmt (grafana/alloy:v1.10.0)
[PASS] alloy validate
[PASS] Pipeline Alloy grafana/alloy:v1.10.0 (rejeu du vrai loki.process sur 5 lignes d'exemple)
[PASS] Dashboards Grafana JSON (4) + datasources [prometheus, loki, alertmanager]
[PASS] Prometheus : cibles UP (11/11)
[PASS] Sondes blackbox (probe_success)
[PASS] Latence des sondes (probe_duration_seconds)
[PASS] cAdvisor : conteneurs nommes visibles
[PASS] Prometheus : series ALERTS (Prometheus + ruler Loki)
[PASS] Loki : labels indexes (cardinalite bornee)
[PASS] Pipeline Loki/Alloy sain (discovery compose_project=tradingcampany-engineering, ingest historique, 0 drop)
[PASS] App logging actif (LogQL {compose_project="tradingcampany-engineering"}, 1h)
[PASS] Loki ruler : regles chargees
[PASS] Alertmanager : alertes recues (/api/v2/alerts)
[PASS] Grafana : /api/health
[PASS] Grafana : acces anonyme refuse (/api/search sans identifiants)
[PASS] Grafana : dashboards provisionnes
[PASS] Grafana : sante des datasources
```

Notes live au moment de la validation :

- Prometheus ALERTS : `Watchdog` firing ; `ContainerRestarted` firing (app redemarree recemment).
- Alertmanager : `ContainerRestarted` → local-warning ; `SecurityCronAuthFailure` → local-security ; `Watchdog` → blackhole.
- cibles blackbox / health app : OK.

**Confirme post-ajout** : validate voit **4** fichiers de regles (dont `incident-response.yml`, 3 alertes). Prometheus live : toujours uniquement `app-health` / `containers` / `monitoring-stack` charges (pas de reload).

---

## 10. Fichiers crees / modifies

| Fichier | Action |
|---------|--------|
| `docs/ir/30-monitoring-incident-alerting.md` | Baseline AGENT 4 + **mise a jour gap closure AGENT 2** (§12) |
| `docs/ir/31-ir-rules-activation.md` | **Cree** (procedure d'activation autorisee separement) |
| `monitoring/prometheus/rules/incident-response.yml` | Cree (escalades IR ; syntaxe OK ; pas chargees live) |
| `monitoring/prometheus/prometheus.yml` | **Non modifie** (`rule_files` deja correct) |
| `monitoring/alertmanager/alertmanager.yml` | **Non modifie** (diffs proposes §5) |

---

## 11. Confirmation operationnelle

- **Aucun** `docker compose up` / `restart` / `recreate` sur `tradingcampany-engineering` ni `tradingcampany-monitoring`.
- **Aucun** reload live execute (SIGHUP / `/-/reload` / recreate) pendant le gap closure.
- **Aucun** commit / push.
- Validation live : **lecture seule** (HTTP APIs + `promtool` via `docker run --rm`).
- Exposition : **aucune** ouverture de ports hors `127.0.0.1` existants.

---

## 12. Gap closure AGENT 2 — regles IR non chargees live (2026-12-04)

### Verdict

| Champ | Valeur |
|-------|--------|
| Cause racine | Fichier present sur disque **et** dans le conteneur (bind-mount), glob `rule_files` correct — mais **aucun reload de config** depuis l'ajout. L'auto-reload Prometheus 3.5 (`--config.auto-reload-interval=30s`) ne se declenche que si **`prometheus.yml` change** ; l'ajout seul d'un fichier sous `rules/` ne suffit pas. HTTP `/-/reload` → **403** (`web.enable-lifecycle=false`). |
| `rule_files` | OK — `/etc/prometheus/rules/*.yml` (pas d'oubli de path) |
| Volume mount | OK — `./prometheus/rules:/etc/prometheus/rules:ro` |
| Fichier dans le conteneur | OK — `ls` montre `incident-response.yml` (mtime ~00:33 UTC) |
| Groupes live charges | `app-health`, `containers`, `monitoring-stack` **seulement** (pas `incident-response`) |
| Syntaxe | **OK** — `promtool check rules` → SUCCESS 3 rules ; `promtool check config` → SUCCESS 4 rule files |
| Reload execute | **NON** (interdit / non sur sans autorisation maintenance) |
| Statut | **VALIDATED BUT NOT LOADED** |

### Preuves (lecture seule)

```text
# Conteneur (bind-mount)
docker exec tradingcampany-monitoring-prometheus-1 ls /etc/prometheus/rules/
→ app-health.yml, containers.yml, incident-response.yml, monitoring-stack.yml

# API rules live
curl.exe -s http://127.0.0.1:9090/api/v1/rules
→ groups: app-health, containers, monitoring-stack
→ ABSENCE du groupe incident-response

# Lifecycle
curl.exe -s -o NUL -w "%{http_code}" -X POST http://127.0.0.1:9090/-/reload
→ 403
flags: web.enable-lifecycle=false, web.enable-admin-api=false

# Syntaxe (conteneur ephemere — stack live intacte)
docker run --rm --entrypoint promtool `
  -v .../monitoring/prometheus/rules:/rules:ro `
  prom/prometheus:v3.5.0 check rules /rules/incident-response.yml
→ SUCCESS: 3 rules found

docker run --rm --entrypoint promtool `
  -v .../rules:/etc/prometheus/rules:ro `
  -v .../prometheus.yml:/etc/prometheus/prometheus.yml:ro `
  prom/prometheus:v3.5.0 check config /etc/prometheus/prometheus.yml
→ SUCCESS: 4 rule files found
```

### Mecanismes de reload (comparatif — aucun execute ici)

| Mecanisme | Dispo actuelle | Impact service | Recommande pour activation ulterieure |
|-----------|----------------|----------------|----------------------------------------|
| `POST /-/reload` | **NON** (403, lifecycle off) | Nul si active | Necessite recreate + flag `--web.enable-lifecycle` |
| `POST /api/v1/admin/reload` | **NON** (admin-api off) | Nul si active | Idem, plus large surface admin |
| **SIGHUP** (`docker kill -s HUP ...`) | **OUI** (sans flag) | Hot-reload, pas d'arret process | **Preferer** — voir doc 31 |
| Recreate / `compose up -d prometheus` | Possible mais lourd | Brief downtime Prometheus | Dernier recours fenetre maintenance |

**Activation** : procedure exacte dans [`31-ir-rules-activation.md`](31-ir-rules-activation.md) — a n'executer que sur **autorisation explicite** de maintenance monitoring.
