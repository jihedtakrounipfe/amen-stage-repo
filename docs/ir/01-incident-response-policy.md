# Politique de réponse aux incidents — environnement engineering

**Périmètre** : dépôt `tradingcampany-devops-engineering` uniquement (jamais la prod `tradingcampany`).  
**Portée** : application Next.js locale (`127.0.0.1:3000`), MySQL Prisma (`127.0.0.1:3307`), stack monitoring (`tradingcampany-monitoring`), stockage Blob, authentification NextAuth, RBAC `ADMIN` / `AGENT` / `CLIENT`.  
**Version** : Stage 8 — Incident Response Plan  
**Statut** : documentation opérationnelle ; aucune exécution destructive implicite.

---

## 1. Objectifs

1. Détecter rapidement les événements de sécurité et de disponibilité.
2. Contenir la menace **sans détruire les preuves** et **sans recreéer/redémarrer** les conteneurs sans autorisation humaine explicite.
3. Éradiquer la cause, rétablir un état sain, documenter et améliorer.
4. Protéger les secrets, sessions et données (pas de secrets réels dans les tickets/docs).

## 2. Principes non négociables

| Principe | Règle |
|---|---|
| Isolation | Travailler uniquement sur l'environnement engineering / monitoring local. |
| Non-destruction par défaut | Logs, volumes, DB, Blob : **préserver** avant toute action irréversible. |
| Autorisation humaine | Toute action destructive (drop DB, recreate conteneur, rotation forcée massive, wipe Blob) exige un **OK explicite** du propriétaire d'incident + un témoin (voir matrice). |
| Pas de secrets en clair | Remplacer par `***REDACTED***` / hashes (`ip_hash`, `user_ref`). Les événements app utilisent déjà `logger: "security"` avec pseudonymisation HMAC. |
| Pas de deploy / push / commit IR | Ce plan documente ; il ne déclenche pas de pipeline. |
| Chaîne de confiance monitoring | Alertmanager = receivers **locaux** uniquement (pas de notif Internet). Consulter Grafana / Alertmanager UI. |

## 3. Périmètre technique de référence

| Composant | Repère engineering |
|---|---|
| App | Compose `tradingcampany-engineering`, image `tradingcampany-engineering-app:local`, port `127.0.0.1:3000` |
| Auth | NextAuth (`NEXTAUTH_URL`, `NEXTAUTH_SECRET` — jamais journalisés) |
| Données | Prisma → MySQL `127.0.0.1:3307` (mapping hôte → 3306 conteneur) |
| RBAC | Rôles legacy `ADMIN` / `AGENT` / `CLIENT` + permissions granulaires (`lib/rbac.ts`, `lib/api-authz.ts`) |
| Blob | `BLOB_TRADING_READ_WRITE_TOKEN`, `BLOB_PRIVATE_READ_WRITE_TOKEN`, `BLOB_STORE_ACCESS` |
| Security logs | JSON stdout, `logger: "security"` → Alloy → Loki |
| Metrics / alertes | Prometheus `:9090`, Alertmanager `:9093`, Grafana, Loki ruler (`monitoring/loki/rules/fake/security-events.yml`) |
| Santé | Blackbox + règles `AppHealthcheckFailing`, `MySQLTcpProbeFailed`, etc. |

## 4. Cycle de vie d'un incident

```
Detection → Triage → Containment → Eradication → Recovery → Lessons learned
```

| Phase | But | Sortie attendue |
|---|---|---|
| **Detection** | Signal (alerte Loki/Prometheus, anomalie app, revue manuelle) | Horodatage + source + ID incident |
| **Triage** | Sévérité, ownership, playbook | Classification Critical/High/Medium/Low |
| **Containment** | Limiter l'impact **sans détruire** | Sessions/tokens isolés, accès restreints, preuves gelées |
| **Eradication** | Retirer la cause | Correctif, révocation, nettoyage contrôlé |
| **Recovery** | Retrouver un service sain | Vérifs health + dashboards + tests non destructifs |
| **Lessons learned** | Améliorer détection / runbooks | Compte-rendu + actions follow-up |

Détails de classification : [`02-severity-classification.md`](02-severity-classification.md).  
Escalade / ownership : [`03-escalation-matrix.md`](03-escalation-matrix.md).  
Preuves / chronologie : [`templates/`](templates/).  
Scénarios : [`playbooks/`](playbooks/).

## 5. Rôles IR (engineering)

| Rôle | Responsabilité |
|---|---|
| **Incident Owner (IO)** | Conduit le cycle, décide du playbook, valide les actions non destructives. |
| **Security Lead (SL)** | Confirme sévérité Critical/High, autorise containment agressif / éradication destructive. |
| **Ops / Platform** | Stack Docker engineering + monitoring, sondes, volumes — **sans recreate** sauf OK humain. |
| **App / Authz** | NextAuth, RBAC, routes API, Blob, Prisma. |
| **Scribe** | Timeline, preuves, redaction des secrets. |

Sur un poste solo engineering : une même personne peut cumuler IO + Scribe ; les actions destructives restent **gelées** jusqu'à double validation (message explicite).

## 6. Canaux et outils (locaux)

| Usage | Outil |
|---|---|
| Alertes actives | `http://127.0.0.1:9093` (Alertmanager), dashboard Grafana « Alertes » |
| Security events | Grafana « Événements de sécurité » ; LogQL `{service="app", logger="security"} \| json` |
| Santé app / MySQL | Grafana « Santé applicative » ; `curl.exe -i http://127.0.0.1:3000/api/health` |
| Logs conteneur (lecture) | `docker logs --tail N <conteneur>` — **pas** de `compose up --force-recreate` |
| Ticketing | Fichier local / ticket interne ; receivers Alertmanager sans email/Slack sortant |

## 7. Critères de clôture

1. Sévérité revue à la baisse ou cause éliminée.
2. Preuves archivées (template evidence) et timeline complète.
3. Recovery vérifiée (health + absence d'alerte security critique liée).
4. Actions follow-up listées (hardening, règle Loki, test HTTP security, etc.).
5. Aucun secret réel laissé dans la documentation d'incident.

## 8. Actions explicitement hors politique (sans autorisation)

- `docker compose ... up --force-recreate`, `docker rm -f`, wipe volumes.
- `DROP` / truncate tables métier, reset Prisma destructif.
- Rotation / invalidation globale des secrets **en masse** sans plan de recovery.
- Push / deploy / modification du dépôt prod.
- Exposition de ports hors `127.0.0.1` ou webhooks Alertmanager vers Internet.

## 9. Références code / config

- `lib/security-events.ts` — schéma événements `logger: "security"`
- `lib/api-authz.ts` — staff `ADMIN`/`AGENT`, refus CLIENT back-office
- `monitoring/alertmanager/alertmanager.yml` — routage `category="security"`
- `monitoring/loki/rules/fake/security-events.yml` — runbooks embarqués
- `monitoring/prometheus/rules/app-health.yml` — disponibilité app / MySQL
- `docker-compose.yml` / `monitoring/docker-compose.monitoring.yml` — isolation des stacks
