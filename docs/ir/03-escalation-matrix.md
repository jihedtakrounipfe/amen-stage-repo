# Matrice d'escalade et d'ownership

**Environnement** : engineering local (`tradingcampany-engineering` + `tradingcampany-monitoring`).  
**Objectif** : savoir **qui** décide, **quand** escalader, et **quelles actions** restent gelées sans OK humain.

---

## 1. Ownership par domaine

| Domaine | Owner primaire | Backup | Périmètre concret |
|---|---|---|---|
| Incident global | **Incident Owner (IO)** | Security Lead | Sévérité, playbook, clôture |
| Sécurité / authz | **Security Lead (SL)** | IO | NextAuth, RBAC ADMIN/AGENT/CLIENT, security events |
| Plateforme / Docker | **Ops / Platform** | IO | Compose app+MySQL, volumes, ports `127.0.0.1` |
| Monitoring | **Ops / Platform** | SL | Prometheus, Loki, Grafana, Alloy, Alertmanager, blackbox |
| Données / Prisma | **App / Data** | Ops | MySQL `:3307`, schémas, intégrité |
| Blob / documents | **App / Authz** | SL | Tokens Blob, visibility PRIVATE/COMPANY, downloads |
| Communication / preuves | **Scribe** | IO | Timeline, evidence pack, redaction |

## 2. Matrice sévérité → escalade

| Sévérité | Qui est notifié | Délai max 1ʳᵉ réponse | Qui autorise containment non destructif | Qui autorise action **destructive** |
|---|---|---|---|---|
| **Critical** | IO + SL + Ops | Immédiat | IO (puis ratification SL) | **SL + Ops** (double OK écrit) |
| **High** | IO + SL | ≤ 30 min | IO | SL (Ops si infra/DB/conteneur) |
| **Medium** | IO | ≤ 4 h | IO | SL si destructif nécessaire |
| **Low** | IO | Best effort | IO | Rare — SL |

« Destructif » = recreate/restart conteneur, wipe volume, DROP/truncate, suppression Blob en masse, rotation globale secrets, invalidation sessions **tous** utilisateurs.

## 3. Chemins d'escalade

```
Détecteur (alerte / humain)
        │
        ▼
   Incident Owner ── triage sévérité ──► playbook
        │
        ├── Medium/Low : IO conduit, SL en copie si security
        │
        ├── High : IO + SL ; Ops si dispo / stack
        │
        └── Critical : war-room locale (IO+SL+Ops)
                 │
                 └── Hors périmètre (prod / Internet) :
                     STOP engineering-only → escalade organisationnelle
```

### Triggers d'escalade automatique (High → Critical)

- Confirmation d'écriture non autorisée en DB ou modification RBAC.
- Token Blob / `NEXTAUTH_SECRET` / `OPS_AGENTS_TOKEN` / `SECURITY_LOG_SALT` exposé et **utilisable**.
- Compte `ADMIN` avec activité impossible à expliquer.
- Perte simultanée des logs security (Alloy/Loki down) + alerte auth.

### Triggers d'escalade hors engineering

- Indices que l'attaque touche ou vise la prod `tradingcampany` / domaines publics.
- Demande de notification Internet depuis Alertmanager.
- Besoin légal / RGPD (fuite données clients réelles).

## 4. RACI synthétique (phases)

| Activité | IO | SL | Ops | App | Scribe |
|---|---|---|---|---|---|
| Détection / ack alerte | A | C | C | I | I |
| Triage sévérité | A | C (R si Critical) | C | C | R (doc) |
| Freeze preuves | A | C | R (logs/volumes) | C | R |
| Containment non destructif | A | C | R | R | I |
| Action destructive | C | **A** | **A** (infra) | C | R (consigner OK) |
| Recovery / vérifs | A | C | R | R | I |
| Lessons learned | A | R | C | C | R |

R = Responsible, A = Accountable, C = Consulted, I = Informed.

## 5. Contacts / canaux (placeholders — pas de secrets)

| Rôle | Canal engineering | Notes |
|---|---|---|
| IO | Présentiel / chat interne équipe | Remplir nom localement |
| SL | Idem | Remplir nom localement |
| Ops | Idem | Accès Docker Desktop / compose |
| Alertes | UI Alertmanager `http://127.0.0.1:9093` | Receivers `local-*` uniquement |
| Security dashboard | Grafana local | Dashboard « Événements de sécurité » |

> Ne pas coller d'e-mails personnels, tokens webhook ou secrets dans ce fichier.

## 6. Autorisations explicites (checklist)

Avant toute action marquée **[DESTRUCTIVE]** dans un playbook :

1. [ ] Sévérité ≥ High documentée
2. [ ] Evidence pack démarré (`templates/evidence-preservation.md`)
3. [ ] Impact recovery estimé (downtime, perte data)
4. [ ] OK écrit SL (et Ops si conteneur/DB/volume)
5. [ ] Horodatage + auteurs dans la timeline

Sans cette checklist : **ne pas exécuter** ; rester en containment lecture / isolation logique.

## 7. Handoff et astreinte engineering

- Handoff : timeline à jour + sévérité + prochaines 3 actions + liens dashboards.
- Si IO indisponible > 30 min sur Critical : SL devient IO par interim.
- Monitoring stack down ≠ « ignorer security » : basculer sur `docker logs` app (stdout JSON `logger=security`) en lecture seule.
