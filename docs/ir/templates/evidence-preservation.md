# Template — préservation des preuves (evidence pack)

**Incident ID** : `IR-ENG-YYYYMMDD-XX`  
**Sévérité** : Critical / High / Medium / Low  
**IO / Scribe** :  
**Début freeze** (UTC) :  

> Règle : **collecter avant de modifier**. Aucun recreate/restart conteneur, aucun wipe, aucun secret en clair.

---

## 1. Métadonnées

| Champ | Valeur |
|---|---|
| Détecté via | Alertmanager / Grafana / manuel / test |
| Alertes liées | ex. `SecurityAnomalyDetected`, `MySQLTcpProbeFailed` |
| Playbook | |
| Environnement | `tradingcampany-engineering` + `tradingcampany-monitoring` |
| Host ports | app `:3000`, MySQL `:3307`, Prom `:9090`, AM `:9093` |

## 2. Inventaire des preuves (à cocher)

### 2.1 Alertes & métriques

- [ ] Capture / export Alertmanager (`/api/v2/alerts`) — horodatage
- [ ] Screenshot ou note Grafana « Alertes actives » / « Événements de sécurité »
- [ ] Requête Prometheus pertinente (expr + résultat résumé, pas de secret)
- [ ] Fenêtre temporelle retenue : de ______ à ______ (UTC)

### 2.2 Logs security (Loki / stdout)

- [ ] LogQL exécutée (copier la requête, **pas** les secrets) :

```logql
{service="app", logger="security"} | json
```

- [ ] Filtres utilisés : `event=`, `outcome=`, `role=` (ADMIN/AGENT/CLIENT)
- [ ] Identifiants **uniquement** sous forme `ip_hash` / `user_ref` / `account_ref` / `resource_ref`
- [ ] Si Loki indisponible : `docker logs --since <T0> <app-container>` (lecture) + extraction lignes JSON `logger":"security"`

### 2.3 Logs applicatifs / erreurs

- [ ] Extrait erreurs 5xx / stack (redact tokens, cookies, `Authorization`)
- [ ] Corrélation routes (`route` dans security events) avec `lib/api-authz` / downloads / share

### 2.4 État runtime (non destructif)

- [ ] `docker ps --filter name=tradingcampany-engineering`
- [ ] `docker ps --filter name=tradingcampany-monitoring`
- [ ] Health : `curl.exe -i http://127.0.0.1:3000/api/health`
- [ ] Sonde MySQL TCP conceptuelle : alerte `MySQLTcpProbeFailed` ou test connect **sans** dump

### 2.5 Auth / RBAC / sessions

- [ ] Comptes suspects : noter `user_ref` + rôle observé (`ADMIN`/`AGENT`/`CLIENT`)
- [ ] Événements : `auth.login_*`, `auth.session_invalid`, `authz.denied`, `cron.auth_failure`
- [ ] **Ne pas** coller cookies session / `NEXTAUTH_SECRET`

### 2.6 Blob / uploads

- [ ] Liste des `resource_ref` / chemins document (IDs) concernés
- [ ] Visibility (PRIVATE / COMPANY / public trading) si connue
- [ ] **Ne pas** coller `BLOB_*_TOKEN` ni URLs signées complètes (redacter → `[BLOB_URL]`)

### 2.7 Base de données

- [ ] Constater disponibilité uniquement (sauf OK SL+Ops pour lecture forensics ciblée)
- [ ] Toute requête SQL forensics : **SELECT** borné, export hors bande, pas de UPDATE/DELETE
- [ ] **[DESTRUCTIVE — interdit ici]** dump complet / drop / truncate sans autorisation

## 3. Chaîne de custody

| Horodatage UTC | Action | Acteur | Hash/chemin archive locale | Notes |
|---|---|---|---|---|
| | Freeze initial | | | |
| | Export alertes | | | |
| | Export logs security | | | |
| | | | | |

Stockage recommandé : dossier local chiffré / hors git, ex. `evidence/IR-ENG-.../` (**ne pas committer**).

## 4. Redaction checklist

Avant partage du pack :

- [ ] Aucun secret `.env` / token Blob / `OPS_AGENTS_TOKEN` / `SECURITY_LOG_SALT`
- [ ] Aucune IP en clair (utiliser `ip_hash`)
- [ ] Aucun e-mail en clair (utiliser `account_ref`)
- [ ] URLs Blob remplacées par `[BLOB_URL]`
- [ ] Cookies / headers Authorization retirés

## 5. Décision post-freeze

| Question | Oui/Non | Suite |
|---|---|---|
| Preuves suffisantes pour triage ? | | Sinon élargir fenêtre logs |
| Containment possible sans destruction ? | | Suivre playbook |
| Action destructive requise ? | | Escalade SL+Ops — matrice |

## 6. Clôture evidence

- [ ] Pack référencé dans la timeline
- [ ] Retention alignée Loki (~7 j metrics/logs monitoring) — archiver hors stack si besoin légal local
- [ ] IO valide l'intégrité du pack
