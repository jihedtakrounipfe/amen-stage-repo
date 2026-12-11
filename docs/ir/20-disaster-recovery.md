# Disaster Recovery — environnement engineering (Stage 8)

> **Périmètre exclusif** : dépôt `tradingcampany-devops-engineering`, stacks Compose `tradingcampany-engineering` et `tradingcampany-monitoring`.
> **Jamais production** (ni Vercel prod, ni bases entreprise, ni volumes hors ce workspace).
> **Ce document est documentation only** : aucun restore, aucun recreate/restart de conteneur, aucun `docker compose down`, aucune suppression de volume n'est exécuté ici.

---

## 1. Objectifs et readiness

> **Statut RPO/RTO Stage 8** : **PROVISIONAL** — détail et preuves dans [`12-rpo-rto-justification.md`](12-rpo-rto-justification.md).
> Distinguer toujours **cible proposée** (objectif lab) vs **capacité testée** (preuve chronométrée). Aucun exercice destructif n’a validé ces délais dans cette fenêtre.

### 1.1 Cibles proposées vs capacités

| Objectif | Cible **proposée** (lab) | Capacité **actuelle** | Capacité **testée** | Statut |
|---|---|---|---|---|
| RPO MySQL (backup) | ≤ 24 h ; ≤ 1 h pré-changement destructif | Volume `engineering_mysql_data` (SPOF opérationnel) — destination hors volume documentée ; **pas** de dump réel | Non | **PROVISIONAL** |
| RTO restore logique DB | ≤ 60 min si artefact valide | Procédure + scripts dry-run (`10-backup-*`) | Non | **PROVISIONAL** |
| RTO applicatif (`127.0.0.1:3000`) | ≤ 30 min après décision humaine | Compose + préflight image documentés | Non (interdit agent) | **PROVISIONAL** |
| RTO MySQL healthy (`SELECT 1`) | ≤ 45 min **hors** restore volume | Healthcheck Compose | Non | **PROVISIONAL** |
| RTO monitoring | ≤ 20 min (stack isolée) | Compose monitoring + `validate-monitoring.mjs` | SAFE / doc only | **PROVISIONAL** |
| Secrets / Blob privés | Restauration config sans secrets dans Git | Inventaire clés documenté | N/A (présence fichiers locaux) | Documenté |

**RPO de fait (DR lab, aujourd’hui)** : dernier état du volume `engineering_mysql_data`. Tant qu’aucun dump hors volume n’existe, une perte de volume **n’est pas** bornée à 24 h — voir stratégie backup [`10-backup-restore-strategy.md`](10-backup-restore-strategy.md) (référence, non modifiée ici).

Les RTO « redémarrage stack » (30 / 45 / 20) et le RTO « restore logique ≤ 60 min » **ne sont pas interchangeables** : le second exige un artefact valide (gap actuel).

### 1.2 Readiness DR (synthèse)

| Domaine | Readiness | Commentaire |
|---|---|---|
| Application (Next.js image local) | **PRÊT DOC** | Préalables via `scripts/prepare-engineering-image.mjs` ; exécution rebuild humaine différée |
| Conteneurs / images | **PRÊT DOC** | Image `tradingcampany-engineering-app:local` + `mysql:8.0` ; tag `scan` optionnel Trivy |
| Config / secrets | **PRÊT DOC** | Inventaire des clés ; valeurs hors Git (`.env.docker`, `monitoring/.env.monitoring.local`) |
| Dépendances DB | **PARTIEL** | Volume nommé documenté ; **pas** de procédure dump/restore automatisée — restore exécuté = action différée |
| Blob privé (fail-closed) | **PRÊT DOC** | Comportement documenté ; tokens absents → échec clair PRIVATE |
| Monitoring | **PRÊT DOC** | Stack distincte ; validation via `scripts/validate-monitoring.mjs` |
| Exercice DR live | **NON EXÉCUTÉ** | Interdit dans cette fenêtre agent (Stage 8 documentation) |

**Verdict readiness DR engineering** : documentation opérationnelle **complète pour pilotage humain** ; **aucun exercice destructif validé** dans cette étape.

---

## 2. Inventaire runtime (engineering)

### 2.1 Stack `tradingcampany-engineering` (`docker-compose.yml`)

| Service | Image | Ports (bind local) | Dépendances | Données persistantes |
|---|---|---|---|---|
| `mysql` | `mysql:8.0` | `127.0.0.1:3307→3306` | `.env.docker` (`MYSQL_*`) | Volume Docker `engineering_mysql_data` → `/var/lib/mysql` |
| `app` | `tradingcampany-engineering-app:local` (build Dockerfile) | `127.0.0.1:3000→3000` | MySQL healthy ; `.env.docker` | Aucun volume app (read-only + tmpfs) |

Contrôles de santé :

- **app** : `GET http://127.0.0.1:3000/api/health` → HTTP 200 et `{"status":"ok"}` (vivacité processus uniquement ; **ne teste pas** MySQL ni Blob).
- **mysql** : `SELECT 1` via client dans le conteneur (credentials `MYSQL_USER` / `MYSQL_PASSWORD`).

Durcissement à retrouver après recovery : `user: "1001:1001"`, `read_only: true`, `cap_drop: ALL`, `no-new-privileges`, `SECURITY_HSTS: "false"` (HTTP local), plafonds `mem_limit` / `cpus` / `pids_limit`.

### 2.2 Stack `tradingcampany-monitoring` (`monitoring/docker-compose.monitoring.yml`)

Projet Compose **distinct** ; réseau `tradingcampany-monitoring` ; **ne joint pas** `tradingcampany-engineering_default`. Sondes app/MySQL via `host.docker.internal` sur ports déjà publiés en `127.0.0.1`.

| Service | Rôle recovery | Volume |
|---|---|---|
| `prometheus` | Métriques / règles / remote-write receiver | `prometheus_data` |
| `alertmanager` | Alertes locales (pas d'egress Internet) | `alertmanager_data` |
| `loki` | Logs | `loki_data` |
| `alloy` | Discovery Docker + ingest logs engineering | `alloy_data` (+ socket Docker **:ro**) |
| `cadvisor` | Métriques conteneurs | — (montages host :ro) |
| `grafana` | Dashboards | `grafana_data` |
| `blackbox` | Probes HTTP | — |

Ports locaux typiques : Prometheus `9090`, Alertmanager `9093`, Loki `3100`, Grafana `3005`, Alloy UI `12345`.

Démarrage documenté (humain, hors agent) :

```text
docker compose -p tradingcampany-monitoring -f monitoring/docker-compose.monitoring.yml --env-file monitoring/.env.monitoring.local up -d
```

Arrêt monitoring **ne doit jamais** toucher `tradingcampany-engineering` (voir commentaires du compose monitoring).

---

## 3. Recovery application

Ordre logique **après décision humaine** (non exécuté ici) :

1. **Préflight secrets** — vérifier présence (sans afficher les valeurs) de `.env.docker` à partir de `.env.docker.example` : `AUTH_SECRET` ou `NEXTAUTH_SECRET`, `SECURITY_LOG_SALT`, `DATABASE_URL`, `MYSQL_*`.
2. **Préflight image** — lancer uniquement la **vérification** :
   ```text
   node scripts/prepare-engineering-image.mjs
   ```
   Attendu : `READY: OUI`. Ce script **ne build pas**, **n'arrête pas** les conteneurs live.
3. **MySQL d'abord** — service `mysql` healthy avant Prisma / pages DB.
4. **App ensuite** — image `tradingcampany-engineering-app:local` ; healthcheck `/api/health`.
5. **Smoke fonctionnel minimal** — HTTP local multi-marques (`*.localhost`) selon `docs/DOCKER-ENGINEERING-ENVIRONMENT.md` ; ne pas appeler le cron de production.
6. **Blob PRIVATE** — si docs privés requis, confirmer la config fail-closed (section 6) **avant** tout test d'upload.

### Rebuild image (checklist humaine différée)

Reprise des étapes affichées par `prepare-engineering-image.mjs` (à ne **pas** lancer depuis un agent Docker Stage 8) :

1. Compléter `.env.docker` (`SECURITY_LOG_SALT`, secrets déjà présents).
2. Optionnel : `docker pull node:22-bookworm-slim`.
3. `docker compose build app`.
4. `docker tag tradingcampany-engineering-app:local tradingcampany-engineering-app:scan`.
5. Scan Trivy image (CRITICAL,HIGH) sur `tradingcampany-engineering-app:local`.
6. `docker compose up -d app` — **recreate contrôlée**, hors fenêtre agent.
7. Vérifier en-têtes : CSP / `X-Frame-Options` via `curl` / `findstr`.

**Interdits agent** : recreate/restart `app-1` / `mysql-1`, rebuild destructif live, `docker compose down`, `down -v`.

Pour un redémarrage app **sans** toucher MySQL (humain) : `docker compose up -d --no-deps app` — documenté dans `docs/DOCKER-ENGINEERING-ENVIRONMENT.md`.

---

## 4. Recovery conteneurs et images

| Artefact | Source de vérité | Notes DR |
|---|---|---|
| Dockerfile + context | Dépôt (hors secrets) | `DOCKER_BUILD=1`, `USER` non-root (`1001` / `nextjs`) |
| Compose engineering | `docker-compose.yml` (`name: tradingcampany-engineering`) | Bind `127.0.0.1` uniquement |
| Image app | Build local → `tradingcampany-engineering-app:local` | Tag `scan` pour pipeline vulnérabilités |
| Image MySQL | `mysql:8.0` registry | Ne pas upgrader pendant un incident sans plan |
| Compose monitoring | `monitoring/docker-compose.monitoring.yml` | Images épinglées (versions dans le fichier) |
| SBOM | `sbom.cdx.json` (si généré) | Métadonnée ; pas un artefact de restore runtime |

Vérifications non destructives recommandées (lecture seule) :

- `docker compose -p tradingcampany-engineering ps`
- `docker compose -p tradingcampany-monitoring ps`
- `docker images tradingcampany-engineering-app`
- `node scripts/prepare-engineering-image.mjs`
- `node scripts/validate-monitoring.mjs` (flags selon besoin ; éviter injections synthétiques hors fenêtre prévue)

---

## 5. Config et secrets (sans valeurs)

### 5.1 Engineering — fichier `.env.docker` (Git-ignoré)

Modèle : `.env.docker.example`. **Ne jamais committer** les valeurs. **Ne jamais copier** depuis la production.

| Clé | Criticité DR | Rôle |
|---|---|---|
| `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_ROOT_PASSWORD` | Haute | Bootstrap + healthcheck MySQL |
| `DATABASE_URL` | Haute | Prisma / runtime ; hôte service = `mysql` |
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | Haute | Auth.js + cookies boutique ; pas de fallback |
| `NEXTAUTH_URL` | Moyenne | Doit coller à l'URL locale (`http://127.0.0.1:3000`) |
| `SECURITY_LOG_SALT` | **Haute** | Sel HMAC obligatoire hors `NODE_ENV=test` (`lib/security-events.ts`) ; **distinct** d'`AUTH_SECRET` ; sans lui le runtime applicatif **échoue** |
| `SECURITY_HSTS` | Basse (local) | Compose force `false` pour HTTP local |
| `BLOB_TRADING_READ_WRITE_TOKEN` | Haute si uploads | Store trading / legacy public selon config |
| `BLOB_PRIVATE_READ_WRITE_TOKEN` | Haute si docs PRIVATE | Store privé dédié |
| `BLOB_STORE_ACCESS` | Haute si mode global private | `private` = traiter le token principal comme store privé |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Selon OAuth | Auth Google locale |
| `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` | Optionnelle | IA à la demande ; absente → échec métier explicite, pas au boot |
| `CRON_SECRET` / `OPS_AGENTS_TOKEN` / `OPS_INSIGHTS_TOKEN` | Selon features | APIs ops / cron — **ne pas** pointer vers prod |
| `RESEND_API_KEY` / Turnstile | Selon features | Email / anti-bot |

Variables `NEXT_PUBLIC_*` et domaines (`FCR_DOMAIN`, etc.) : figées au **build** image (args Compose). Les changer uniquement au runtime **ne restaure pas** les liens compilés — rebuild requis (`prepare-engineering-image` + build humain).

### 5.2 Monitoring — `monitoring/.env.monitoring.local`

Modèle : `monitoring/.env.monitoring.example`.

| Clé | Rôle |
|---|---|
| `GRAFANA_ADMIN_USER` | Admin Grafana local |
| `GRAFANA_ADMIN_PASSWORD` | Mot de passe admin (long, aléatoire) |

Pas de notification sortante Internet dans cette stack.

### 5.3 Rotation post-incident (principes)

- Régénérer `SECURITY_LOG_SALT` **casse** la corrélation historique des `ip_hash` / refs HMAC (attendu ; documenter la bascule).
- Régénérer `AUTH_SECRET` / `NEXTAUTH_SECRET` invalide les sessions cookies.
- Aligner `MYSQL_PASSWORD` et le mot de passe dans `DATABASE_URL` ; un volume MySQL **déjà initialisé** ne reprend pas un nouveau mot de passe par simple changement d'env (piège DR — action différée si reset credentials volume).

---

## 6. Blob privé — fail-closed

Références code : `lib/blob-access.ts`, `lib/private-blob.ts`, actions document (`app/actions/document.ts`, `amen-document.ts`).

**Règle** : un upload de document `PRIVATE` **ne doit jamais** basculer silencieusement vers un store public.

- Sans `BLOB_PRIVATE_READ_WRITE_TOKEN` **et** sans `BLOB_STORE_ACCESS=private` → `assertPrivateBlobConfigured` lève / message `PRIVATE_BLOB_UNAVAILABLE_MESSAGE` (« Stockage Blob privé non configuré… »).
- Les contrôles applicatifs (session, rôles) **complètent** mais **ne remplacent pas** le cloisonnement store (`*.private.blob.vercel-storage.com`).
- Legacy public / ops uploads hors migration PRIVATE restent hors de ce fail-closed (voir commentaires `.env.example`).

**Recovery** : restaurer les **noms de variables** et tokens **locaux engineering** dans `.env.docker` ; valider par un upload PRIVATE de test **humain** après up contrôlé. Absence de token = comportement **sécurisé par refus**, pas par dégradation publique.

---

## 7. Dépendances base de données

| Élément | Détail |
|---|---|
| Moteur | MySQL 8.0 (service `mysql`) |
| Base logique | `fyp_engineering` (engineering only) |
| Volume | `engineering_mysql_data` (persiste après `docker compose down` **sans** `-v`) |
| Schéma | Non appliqué au boot Compose ; pages Prisma échouent tant que migrations/push non faits (humain) |
| Santé app vs DB | `/api/health` **indépendant** de MySQL — un 200 app ≠ DB OK |

### Sauvegarde / restore (état actuel)

- **Pas** de job automatisé `mysqldump` / snapshot volume dans ce dépôt pour Stage 8.
- **RPO de fait** = contenu courant du volume nommé Docker Desktop/WSL2 (**SPOF opérationnel** — destination `C:\LabBackups\...` documentée ; **aucun** artefact dump existant).
- **RPO cible proposée ≤ 24 h** (voir `10-backup-*` + `12-rpo-rto-justification.md`) : **non atteinte** tant qu’aucun dump hors volume n’est produit et vérifié → statut **PROVISIONAL**.
- `docker compose down -v` **détruit** `engineering_mysql_data` — **interdit** sans intention explicite et hors agent.

Procédures **différées** (humaines) listées en section 10.

---

## 8. Recovery monitoring

Isolation : redémarrer ou recréer la stack monitoring **ne doit pas** recréer app/MySQL. Inversement, un incident app n'impose pas `down` monitoring.

Séquence logique (humaine) :

1. Vérifier `monitoring/.env.monitoring.local` (user/password Grafana).
2. `up -d` sur le projet `tradingcampany-monitoring` uniquement.
3. Cibles Prometheus (`http://127.0.0.1:9090/targets`) — blackbox vers app/MySQL via host.
4. Grafana `http://127.0.0.1:3005/api/health`.
5. Loki series / LogQL `{compose_project="tradingcampany-engineering"}` (pipeline Alloy).
6. Validation script : `node scripts/validate-monitoring.mjs` (options en tête de script).

Volumes monitoring (`prometheus_data`, `loki_data`, etc.) : perte = historique métriques/logs local uniquement ; **pas** les données métier MySQL engineering.

Alertes / runbooks (référence non destructive) : règles sous `monitoring/prometheus/rules/` — vérifier `docker ps`, logs, `/api/health` ; **ne pas** recréer l'environnement sans validation ; **ne jamais** supprimer le volume MySQL.

---

## 9. Critères d'acceptation post-recovery

Utiliser le template : [`docs/ir/templates/dr-validation-checklist.md`](templates/dr-validation-checklist.md).

Minimum pour déclarer « service engineering rétabli » :

- [ ] `prepare-engineering-image.mjs` → READY OUI (préflight)
- [ ] MySQL healthy + credentials alignés (sans dump des secrets)
- [ ] App healthy sur `/api/health`
- [ ] `.env.docker` contient `SECURITY_LOG_SALT` (présence)
- [ ] Si docs PRIVATE requis : Blob privé configuré **ou** échec fail-closed explicite vérifié
- [ ] Monitoring up **ou** incident monitoring explicitement hors scope
- [ ] Aucun volume engineering supprimé pendant l'opération
- [ ] RTO **mesuré** renseigné (ne pas cocher « ≤ cible » sans chrono) — voir checklist § H / `12-rpo-rto-justification.md`
- [ ] RPO **constaté** : volume seul / dump daté / perte totale — ne pas revendiquer ≤ 24 h sans artefact

---

## 10. Actions différées destructives (hors Stage 8 / hors agent)

Ces actions sont **listées pour le runbook humain** ; **non exécutées** dans cette livraison documentation :

1. `docker compose build app` / rebuild image live.
2. `docker compose up -d` / `up -d app` / `up -d --no-deps app` (recreate/restart conteneurs).
3. `docker compose restart` sur `app` ou `mysql`.
4. `docker compose down` (engineering ou monitoring).
5. `docker compose down -v` / `docker volume rm` sur `engineering_mysql_data` ou volumes monitoring.
6. `mysqldump` / restore SQL / réinit Prisma migrate / db push / seed sur la base locale.
7. Reset credentials MySQL sur volume déjà initialisé (souvent incompatible sans recreate data).
8. Rotation forcée des secrets (`SECURITY_LOG_SALT`, `AUTH_SECRET`, tokens Blob) avec invalidation sessions.
9. Exercice chaos (kill conteneur, fill disk, revoke Blob token en live).
10. Tout restore « dry-run » qui monterait un volume de secours en écriture sur l'instance live.

---

## 11. Références croisées

| Artefact | Usage DR |
|---|---|
| [`12-rpo-rto-justification.md`](12-rpo-rto-justification.md) | Verdict **PROVISIONAL** RPO/RTO ; cibles vs capacités |
| [`10-backup-restore-strategy.md`](10-backup-restore-strategy.md) / [`11-backup-resilience-destination.md`](11-backup-resilience-destination.md) | SPOF architecture **RESOLVED** ; dump réel / RPO-RTO **PROVISIONAL** |
| [`30-monitoring-incident-alerting.md`](30-monitoring-incident-alerting.md) | Détection / alertes IR (agent 2 — référence) |
| [`templates/dr-validation-checklist.md`](templates/dr-validation-checklist.md) | Preuve humaine post-recovery + mesure RPO/RTO |
| `scripts/prepare-engineering-image.mjs` | Gate préflight rebuild sûr |
| `scripts/validate-monitoring.mjs` | Gate stack observabilité |
| `docs/DOCKER-ENGINEERING-ENVIRONMENT.md` | Architecture, santé, pièges volume |
| `lib/security-events.ts` | Obligation `SECURITY_LOG_SALT` |
| `lib/blob-access.ts` | Fail-closed PRIVATE |
| `docker-compose.yml` | Source runtime engineering |
| `monitoring/docker-compose.monitoring.yml` | Source runtime monitoring |

---

*Document Stage 8 — AGENT 3 (RPO/RTO AND DR CONSISTENCY). Engineering only. Documentation only. Verdict RPO/RTO : **PROVISIONAL**.*
