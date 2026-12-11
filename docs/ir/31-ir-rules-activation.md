# Activation des regles IR Prometheus — procedure autorisee

**Depot** : `tradingcampany-devops-engineering` (jamais prod).  
**Agent** : AGENT 2 (MONITORING RULES) — Stage 8 gap closure.  
**Statut courant** : **VALIDATED BUT NOT LOADED**  
**Prerequis** : autorisation explicite de maintenance monitoring. **Ne pas executer** hors fenetre autorisee.

Document lie : [`30-monitoring-incident-alerting.md`](30-monitoring-incident-alerting.md) §12.

---

## 0. Contexte (pourquoi cette procedure)

| Element | Etat constate 2026-12-04 |
|---------|--------------------------|
| Fichier | `monitoring/prometheus/rules/incident-response.yml` present |
| `rule_files` | `/etc/prometheus/rules/*.yml` — **correct** (pas d'oubli de path) |
| Volume | `./prometheus/rules:/etc/prometheus/rules:ro` — **correct** |
| Visible dans le conteneur | **Oui** (`incident-response.yml` liste) |
| Groupes evalues live | `app-health`, `containers`, `monitoring-stack` — **pas** `incident-response` |
| Cause | Aucun reload depuis l'ajout ; auto-reload 30s ne reagit qu'aux changements de `prometheus.yml` ; `POST /-/reload` → 403 |
| Syntaxe | **OK** (`promtool` via `docker run --rm`) |
| Reload deja execute | **NON** |

Alertes a activer : `ContainerRestartLoop`, `AppDownWithRecentRestart`, `SecurityObservabilityBlind`.

---

## 1. Interdictions (rappel)

- Ne **pas** toucher `tradingcampany-engineering` (app / MySQL).
- Ne **pas** `docker compose down` ni recreer toute la stack monitoring.
- Ne **pas** supprimer de volumes.
- Preferer **SIGHUP** a un recreate ; le recreate Prometheus n'est qu'un fallback.
- Ne **pas** activer `--web.enable-lifecycle` / `--web.enable-admin-api` juste pour ce reload (surface d'attaque inutile en local expose).

---

## 2. Pre-checks (obligatoires avant activation)

Executer depuis la racine du depot devops, PowerShell.

### 2.1 Syntaxe (conteneur ephemere — n'affecte pas le live)

```powershell
$rules = "C:\githubprojects\tradingcampany-devops-engineering\monitoring\prometheus\rules"
$cfg   = "C:\githubprojects\tradingcampany-devops-engineering\monitoring\prometheus\prometheus.yml"

docker run --rm --entrypoint promtool `
  -v "${rules}:/rules:ro" `
  prom/prometheus:v3.5.0 check rules /rules/incident-response.yml

docker run --rm --entrypoint promtool `
  -v "${rules}:/etc/prometheus/rules:ro" `
  -v "${cfg}:/etc/prometheus/prometheus.yml:ro" `
  prom/prometheus:v3.5.0 check config /etc/prometheus/prometheus.yml
```

**Attendu** : `SUCCESS: 3 rules found` puis `SUCCESS: 4 rule files found`.

### 2.2 Fichier present dans le conteneur live

```powershell
docker exec tradingcampany-monitoring-prometheus-1 ls -la /etc/prometheus/rules/incident-response.yml
```

**Attendu** : fichier listable (bind-mount).

### 2.3 Etat avant (baseline)

```powershell
curl.exe -s http://127.0.0.1:9090/api/v1/rules | findstr /i "incident-response ContainerRestartLoop AppDownWithRecentRestart SecurityObservabilityBlind"
curl.exe -s -o NUL -w "ready=%{http_code}`n" http://127.0.0.1:9090/-/ready
```

**Attendu avant activation** : aucune occurrence des noms IR ; `ready=200`.

Optionnel (suite complete) :

```powershell
node scripts/validate-monitoring.mjs --live
```

---

## 3. Methode recommandee — SIGHUP (hot reload)

Prometheus recharge la config (et re-expand le glob `rule_files`) sur **SIGHUP**, **sans** `--web.enable-lifecycle` et **sans** arreter le process.

### 3.1 Envoi du signal

```powershell
docker kill --signal=HUP tradingcampany-monitoring-prometheus-1
```

Equivalent : `docker kill -s HUP tradingcampany-monitoring-prometheus-1`.

### 3.2 Verification immediate

```powershell
# Process toujours up + ready
docker ps --filter name=tradingcampany-monitoring-prometheus-1 --format "{{.Status}}"
curl.exe -s -o NUL -w "ready=%{http_code}`n" http://127.0.0.1:9090/-/ready

# Groupe IR charge
curl.exe -s http://127.0.0.1:9090/api/v1/rules | findstr /i "incident-response"
```

**Critere de succes (LIVE)** :

1. Conteneur `Up` / `healthy` (pas de recreate).
2. `/-/ready` → 200.
3. Groupe `incident-response` present dans `/api/v1/rules`.
4. Les 3 alertes apparaissent : `ContainerRestartLoop`, `AppDownWithRecentRestart`, `SecurityObservabilityBlind`.
5. Pas d'`lastError` sur le groupe (health `ok`).

Verification JSON plus stricte (si Python dispo) :

```powershell
curl.exe -s http://127.0.0.1:9090/api/v1/rules | python -c "import sys,json; g=[x['name'] for x in json.load(sys.stdin)['data']['groups']]; print(g); assert 'incident-response' in g"
```

### 3.3 Si SIGHUP ne charge pas le groupe

1. Re-verifier que le fichier est bien sous `/etc/prometheus/rules/` (bind-mount).
2. Consulter les logs : `docker logs --since 5m tradingcampany-monitoring-prometheus-1` (chercher `Loading configuration file` / erreurs de parse).
3. Passer au **fallback §4** uniquement si autorise.

---

## 4. Fallback — recreate du service Prometheus seul

**Uniquement** si SIGHUP a echoue et si la fenetre maintenance l'autorise. Ne recree **que** Prometheus.

```powershell
cd C:\githubprojects\tradingcampany-devops-engineering\monitoring
docker compose -p tradingcampany-monitoring -f docker-compose.monitoring.yml up -d --no-deps prometheus
```

Puis rejouer les verifications §3.2.

**Impacts** :

- Brief indisponibilite scrape / evaluation (quelques secondes).
- Les series TSDB sur volume `prometheus_data` sont conservees.
- Engineering / Alertmanager / Loki / Grafana **non** recrees.

**A eviter** : `docker compose ... up -d` sans service cible (recreate large) ; `down` ; `--force-recreate` sur toute la stack.

---

## 5. Methodes NON recommandees pour cette activation

| Methode | Pourquoi l'ecarter |
|---------|-------------------|
| `POST http://127.0.0.1:9090/-/reload` | **403** tant que `web.enable-lifecycle=false` |
| `POST .../api/v1/admin/reload` | Admin API desactivee ; meme besoin de recreate + flags |
| Activer lifecycle juste pour reload | Necessite recreate + elargit la surface HTTP |
| Touch / edit cosmétique de `prometheus.yml` pour forcer auto-reload | Fragile (depend du detecteur mtime) ; moins explicite que SIGHUP |
| Recreate engineering | Hors perimetre ; risque app/MySQL |

---

## 6. Post-activation (controle IR)

1. Grafana `tc-alerts` / Alertmanager http://127.0.0.1:9093/#/alerts — confirmer absence de flood inattendu.
2. Si `ContainerRestarted` est deja firing : `ContainerRestartLoop` ne doit **pas** firer pour un seul restart (seuil ≥ 3 / 30m).
3. Mettre a jour le statut dans `30-monitoring-incident-alerting.md` §12 : **LIVE** (avec horodatage).
4. Optionnel : appliquer les `inhibit_rules` proposes (§5 du doc 30) lors de la **meme** fenetre maintenance Alertmanager (reload AM separe).

---

## 7. Rollback

Si les nouvelles alertes sont trop bruyantes ou syntactiquement problematiques apres charge :

1. Renommer / retirer temporairement le fichier hote :  
   `monitoring/prometheus/rules/incident-response.yml` → `incident-response.yml.disabled`
2. Renvoyer **SIGHUP** (meme commande §3.1).
3. Verifier que le groupe `incident-response` a disparu de `/api/v1/rules`.

Ne **pas** recreer engineering pour un rollback de regles.

---

## 8. Checklist operateur (copie rapide)

- [ ] Autorisation maintenance monitoring obtenue
- [ ] `promtool check rules` OK (docker run --rm)
- [ ] `promtool check config` OK (4 rule files)
- [ ] Fichier visible dans le conteneur
- [ ] Baseline `/api/v1/rules` sans `incident-response`
- [ ] `docker kill --signal=HUP tradingcampany-monitoring-prometheus-1`
- [ ] `/-/ready` = 200
- [ ] Groupe `incident-response` + 3 alertes presentes
- [ ] Pas d'erreur d'evaluation / pas de flood Alertmanager
- [ ] Doc 30 mise a jour : statut **LIVE**
- [ ] (Fallback seulement si besoin) recreate **prometheus** seul

---

## 9. Compte-rendu gap closure (cette etape)

| Champ | Valeur |
|-------|--------|
| Cause racine | Bind-mount + glob OK ; **pas de reload** apres ajout du fichier ; auto-reload ignore l'ajout seul sous `rules/` ; HTTP reload 403 |
| Syntaxe | **OK** |
| Reload execute | **NON** |
| Statut | **VALIDATED BUT NOT LOADED** |
| Prochaine action | Executer §3 (SIGHUP) sous autorisation → viser statut **LIVE** |
