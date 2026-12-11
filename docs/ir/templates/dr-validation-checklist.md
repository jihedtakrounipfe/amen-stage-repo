# Checklist validation DR — engineering (template)

> **Usage** : cocher pendant un exercice ou une recovery **humaine** sur `tradingcampany-engineering` + `tradingcampany-monitoring`.
> **Jamais prod.** Ne pas coller de secrets / tokens / mots de passe dans ce fichier rempli.
> Stage 8 AGENT 3 : template livré ; **aucune case n'a été exécutée** par l'agent.
> **RPO/RTO** : cibles proposées ≠ capacités testées — voir [`../12-rpo-rto-justification.md`](../12-rpo-rto-justification.md) (statut Stage 8 : **PROVISIONAL**).

| Champ | Valeur |
|---|---|
| Date / heure (UTC) | |
| Opérateur | |
| Incident / exercice (ID ou titre) | |
| Fenêtre de maintenance déclarée | oui / non |
| Décision GO recovery | |

---

## A. Garde-fous (avant toute action)

- [ ] Périmètre confirmé : dépôt `tradingcampany-devops-engineering` uniquement
- [ ] Pas de cible Vercel prod / base entreprise
- [ ] Pas de `docker compose down -v` prévu sans approbation écrite
- [ ] Pas de `docker volume rm` sur `engineering_mysql_data`
- [ ] Snapshot / export DB prévu **si** risque data (sinon **RPO de fait = volume SPOF** accepté explicitement — cible ≤ 24 h alors N/A)
- [ ] Communication : monitoring peut alerter pendant la fenêtre (attendu)

---

## B. Préflight config / secrets (présence seulement)

### Engineering (`.env.docker`)

- [ ] Fichier présent (copié depuis `.env.docker.example` si besoin)
- [ ] `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_ROOT_PASSWORD` présents
- [ ] `DATABASE_URL` présent ; hôte = `mysql`
- [ ] `AUTH_SECRET` **ou** `NEXTAUTH_SECRET` présent
- [ ] `SECURITY_LOG_SALT` présent (≥ 32 caractères côté opérateur ; **ne pas coller la valeur ici**)
- [ ] `SECURITY_HSTS` cohérent avec HTTP local (`false` attendu)
- [ ] Tokens Blob : `BLOB_TRADING_READ_WRITE_TOKEN` / `BLOB_PRIVATE_READ_WRITE_TOKEN` / `BLOB_STORE_ACCESS` selon besoin PRIVATE
- [ ] Aucune valeur collée dans Git / ticket / cette checklist

### Monitoring (`monitoring/.env.monitoring.local`)

- [ ] Fichier présent
- [ ] `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD` présents

### Image / sources

- [ ] `node scripts/prepare-engineering-image.mjs` → `READY: OUI`
- [ ] Échecs éventuels notés : _______________________

---

## C. Conteneurs / images (exécution humaine différée)

> Ne cocher « fait » que si l'action a réellement été menée hors agent.

- [ ] État initial noté : `docker compose -p tradingcampany-engineering ps`
- [ ] Image `tradingcampany-engineering-app:local` disponible **ou** rebuild planifié
- [ ] (Option) tag `tradingcampany-engineering-app:scan` + scan Trivy CRITICAL/HIGH OK
- [ ] MySQL healthy (healthcheck Compose)
- [ ] App healthy (healthcheck Compose)
- [ ] Ports bind : `127.0.0.1:3000`, `127.0.0.1:3307`
- [ ] Durcissement app intact : user 1001, read_only, cap_drop, no-new-privileges

**Commandes destructives éventuelles (cocher seulement si autorisées et faites)** :

- [ ] `docker compose build app`
- [ ] `docker compose up -d --no-deps app`
- [ ] `docker compose up -d` (engineering)
- [ ] Autre : _______________________

---

## D. Dépendances DB

- [ ] Volume `engineering_mysql_data` toujours présent (`docker volume ls` filtré)
- [ ] MySQL accepte session applicative (alignement `MYSQL_PASSWORD` ↔ `DATABASE_URL`)
- [ ] `GET /api/health` = 200 **et** (séparé) sonde DB métier OK si schema présent
- [ ] Si schema absent : limitation connue documentée (pas de faux positif « full recover »)
- [ ] **Non fait** : `down -v` / delete volume / restore écrasant

---

## E. Blob privé fail-closed

- [ ] Si PRIVATE requis : store privé configuré (`BLOB_PRIVATE_READ_WRITE_TOKEN` ou `BLOB_STORE_ACCESS=private`)
- [ ] Test upload PRIVATE : succès **ou** message explicite « Stockage Blob privé non configuré… » (pas d'upload public silencieux)
- [ ] URL objet PRIVATE sur hôte private-store si upload OK
- [ ] Legacy public / ops hors scope noté si applicable

---

## F. Monitoring recovery

- [ ] Stack `tradingcampany-monitoring` up (sans toucher engineering)
- [ ] Prometheus ready `http://127.0.0.1:9090`
- [ ] Alertmanager ready `http://127.0.0.1:9093`
- [ ] Grafana health `http://127.0.0.1:3005/api/health`
- [ ] Loki ready `http://127.0.0.1:3100`
- [ ] Cibles scrape / blackbox app+MySQL OK ou écart justifié
- [ ] LogQL / series `compose_project="tradingcampany-engineering"` OK ou silence app justifié
- [ ] `node scripts/validate-monitoring.mjs` résultat : _______________________
- [ ] Volumes monitoring non supprimés (sauf exercice dédié approuvé)

---

## G. Smoke applicatif minimal

- [ ] `curl` / navigateur `http://127.0.0.1:3000/api/health` → `{"status":"ok"}`
- [ ] En-têtes sécurité présents (CSP, X-Frame-Options) si rebuild headers dans le scope
- [ ] Au moins un hôte marque local (`shop.localhost` / `fcr.localhost` / etc.) selon besoin
- [ ] Pas d'appel cron / APIs prod

---

## H. Clôture — mesure RPO / RTO (obligatoire)

> Ne pas cocher « conforme à la cible » sans chrono / artefact. Les cibles ci-dessous sont **proposées** ; Stage 8 les traite comme **PROVISIONAL** jusqu’à preuve.

| Mesure | Valeur constatée | Cible proposée | Conforme ? |
|---|---|---|---|
| RTO redémarrage app (min) | _____ | ≤ 30 | oui / non / N/A |
| RTO MySQL healthy hors restore volume (min) | _____ | ≤ 45 | oui / non / N/A |
| RTO monitoring (min) | _____ | ≤ 20 | oui / non / N/A |
| RTO restore logique DB (min) | _____ / non fait | ≤ 60 (si artefact) | oui / non / N/A |
| RPO constaté | volume seul / dump daté `________` / perte totale | ≤ 24 h (backup) ; ≤ 1 h pré-changement | oui / non / N/A |

- [ ] Nature de la recovery : redémarrage stack **seulement** / restore depuis dump / reconstruction / autre : __________
- [ ] Artefact dump utilisé ? oui / non — âge approximatif : __________ (ne pas coller chemins secrets)
- [ ] Si perte volume sans dump : RPO = **totalité locale** notée explicitement (cible ≤ 24 h **non applicable**)
- [ ] Secrets rotés ? oui / non — impact sessions / HMAC noté
- [ ] Actions différées restantes listées : _______________________
- [ ] Post-mortem / ticket IR ouvert si incident réel
- [ ] Checklist archivée **sans secrets**
- [ ] Si toutes les lignes « Conforme = oui » avec preuves : candidate promotion [`12-rpo-rto-justification.md`](../12-rpo-rto-justification.md) → **JUSTIFIED** (humain)

### Verdict recovery

- [ ] **PASS** — engineering rétabli selon critères section 9 de `docs/ir/20-disaster-recovery.md`
- [ ] **PASS PARTIEL** — préciser écarts : _______________________
- [ ] **FAIL** — rollback / escalation : _______________________

### Verdict RPO/RTO (exercice)

- [ ] **PROVISIONAL** — recovery OK mais cibles non prouvées / non chronométrées / pas d’artefact
- [ ] **JUSTIFIED** — mesures ≤ cibles avec artefact et chrono (joindre IDs/dates, sans secrets)
- [ ] **NON APPLICABLE** — scénario hors restore/backup (ex. smoke config only)

---

*Template Stage 8 — AGENT 3 (RPO/RTO AND DR CONSISTENCY). Engineering only.*
