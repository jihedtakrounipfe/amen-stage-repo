# Classification de sévérité des incidents

**Environnement** : `tradingcampany-devops-engineering` (Next.js + NextAuth + Prisma/MySQL `:3307` + monitoring Prometheus/Loki/Grafana/Alloy/Alertmanager).  
**Niveaux** : Critical · High · Medium · Low  
**Usage** : appliquer au **triage** (≤ 15 min après détection) puis réévaluer à chaque phase.

---

## 1. Grille décisionnelle

| Sévérité | Impact business / data | Exemples engineering | SLA de réaction | Escalade |
|---|---|---|---|---|
| **Critical** | Compromission confirmée, fuite de secret actif, prise de contrôle ADMIN, indisponibilité totale app+DB, anomalie security critique non expliquée | `SecurityAnomalyDetected` + preuves d'abus ; `SecurityLoginFailureFlood` ; exposition `NEXTAUTH_SECRET` / token Blob valide ; MySQL down + app down prolongé | **Immédiat** (IO + SL) | Security Lead + Ops |
| **High** | Compromission probable, élévation de privilèges tentée/réussie limitée, fuite partielle, dégradation sévère | Pic `authz.denied` ciblant routes ADMIN ; compte AGENT/ADMIN suspect ; upload malveillant confirmé sur Blob ; `AppHealthcheckFailing` prolongé | **≤ 30 min** | IO → SL si non contenu |
| **Medium** | Tentative détectée, bruit d'attaque contenu, dysfonction partielle | `SecurityLoginFailureBurst`, `SecurityLoginThrottled`, spike `share.token_invalid`, latence élevée, un service monitoring dégradé | **≤ 4 h** | IO ; SL en info |
| **Low** | Signal faible, faux positif probable, hygiene | Watchdog OK / alerte info isolée, 1–2 `auth.login_failure` légitimes, doc runbook manquante | **Best effort / prochain jour ouvré** | IO seul |

## 2. Mapping alertes → sévérité initiale

### Sécurité (Loki ruler → Alertmanager `category="security"`)

| Alerte | Sévérité IR initiale | Notes |
|---|---|---|
| `SecurityAnomalyDetected` | **Critical** (jusqu'à disculpation) | Lire `reason`, `route`, corréler `user_ref` / `ip_hash` |
| `SecurityLoginFailureFlood` (>50 / 5 min) | **Critical** | Credential stuffing / brute force massif |
| `SecurityLoginFailureBurst` (>10 / 5 min) | **High** → Medium si throttling efficace | Vérifier `auth.login_throttled` |
| `SecurityAuthzDeniedSpike` | **High** | Enumeration / privilege probing |
| `SecurityShareTokenInvalidSpike` | **Medium**–**High** | Deviner liens de partage |
| `SecurityDocumentDownloadDeniedSpike` | **Medium**–**High** | Accès documents non autorisé |
| `SecurityLoginThrottled` | **Medium** | Contrôle déjà actif — corréler |
| `cron.auth_failure` (événement) | **High** | Jeton cron / ops agents suspect |

Les labels Alertmanager `severity=critical|warning|info` **alimentent** le triage mais ne remplacent pas la grille IR (ex. warning security peut être High IR).

### Disponibilité (Prometheus `app-health` / containers)

| Alerte | Sévérité IR initiale |
|---|---|
| `MySQLTcpProbeFailed` + `AppHealthcheckFailing` | **Critical** (disponibilité) |
| `AppHealthcheckFailing` seul | **High** |
| `AppHomepageDown` / `AppHttpServerError` | **High** |
| `AppAvailabilityBelowSLO` | **High**–**Medium** |
| `AppProbeLatencyHigh` / `AppPageLatencyHigh` | **Medium** |
| `ContainerHighMemory` / `ContainerHighCpu` | **Medium** |
| `ContainerRestarted` | **High** (investiguer cause — **ne pas** recreate) |
| `AlloyLogPipelineStalled` / `AlloyLokiWriteDropping` | **High** (aveuglement security) |
| `Watchdog` | Hors IR (sentinelle blackhole) |

## 3. Facteurs d'aggravation (+1 niveau)

- Compte touché = `ADMIN` (ou permission système / multi-BU).
- Secret Blob **privé** ou token ops agents impliqué.
- Preuves d'écriture DB / modification RBAC (`UserRoleLink`, permissions).
- Pipeline de logs security coupé (Loki/Alloy) pendant l'attaque.
- Incident qui chevauche **prod** (hors périmètre — escalade immédiate hors engineering).

## 4. Facteurs d'atténuation (−1 niveau, plancher Low)

- Throttling / rate limit déjà effectif (`auth.login_throttled`, `rate_limit.exceeded`).
- Source unique `ip_hash` déjà isolée logiquement (pas besoin d'action destructive).
- Faux positif confirmé (bug permissions post-déploiement local, sonde blackbox down).
- Impact lecture seule, aucune donnée client exposée.

## 5. Événements `logger: "security"` — guide rapide

| `event` | Outcome typique | Sévérité si anormal |
|---|---|---|
| `auth.login_failure` / `auth.login_throttled` | failure / blocked | Medium → Critical selon volume |
| `auth.login_success` anormal (nouveau device / rôle ADMIN) | success | High si compte sensible |
| `auth.session_invalid` | failure | Medium–High |
| `authz.denied` | denied | Medium–High |
| `document.download` / `document.download_denied` | success / denied | Medium–High |
| `share.token_*` | — | Medium–High |
| `rate_limit.exceeded` | blocked | Medium |
| `security.anomaly_detected` | — | **Critical** jusqu'à triage |
| `cron.auth_failure` | failure | High |

## 6. Décision de downgrade / upgrade

1. IO propose ; pour Critical/High, SL confirme dans les 30 min.
2. Documenter dans la timeline (`templates/incident-timeline.md`) : ancienne sévérité → nouvelle + justification.
3. Ne jamais clôturer un Critical sans recovery vérifiée et evidence pack.

## 7. Lien playbooks

| Scénario | Sévérité par défaut | Playbook |
|---|---|---|
| Exposition de credentials | Critical / High | [`playbooks/credential-exposure.md`](playbooks/credential-exposure.md) |
| Compte compromis | Critical / High | [`playbooks/account-compromise.md`](playbooks/account-compromise.md) |
| Compromission applicative | Critical | [`playbooks/application-compromise.md`](playbooks/application-compromise.md) |
| Uploads suspects | High / Medium | [`playbooks/suspicious-uploads.md`](playbooks/suspicious-uploads.md) |
| Élévation de privilèges | Critical / High | [`playbooks/privilege-escalation.md`](playbooks/privilege-escalation.md) |
| Disponibilité DB | Critical / High | [`playbooks/database-availability.md`](playbooks/database-availability.md) |
