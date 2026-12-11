# Template — chronologie d'incident (timeline)

**Incident ID** : `IR-ENG-YYYYMMDD-XX`  
**Titre** :  
**Sévérité actuelle** : Critical / High / Medium / Low  
**Sévérité initiale** :  
**Playbook(s)** :  
**IO** :  
**SL / Ops / Scribe** :  
**Statut** : Open / Contained / Recovering / Closed

---

## 1. Résumé exécutif (5 lignes max)

- Détection :
- Impact (app / MySQL `:3307` / Blob / comptes RBAC) :
- Containment appliqué :
- État actuel :
- Prochaine action :

## 2. Chronologie (UTC, ordre croissant)

| Heure UTC | Phase | Événement / action | Acteur | Preuve (lien/ref) | Destructif ? |
|---|---|---|---|---|---|
| | Detection | Alerte `...` firing | | AM/Grafana | Non |
| | Triage | Sévérité = … ; playbook choisi | IO | | Non |
| | Containment | … | | evidence § | Non / **Oui+OK** |
| | Eradication | … | | | |
| | Recovery | Health OK ; alertes resolved | | | Non |
| | Lessons | Follow-ups | | | Non |

> Toute ligne **Oui+OK** doit référencer l'autorisation (qui, quand) — voir matrice d'escalade.

## 3. Indicateurs observés

### Security events (`logger: "security"`)

| event | outcome | count / fenêtre | role | route / reason | ip_hash / user_ref |
|---|---|---|---|---|---|
| | | | | | |

### Alertes monitoring

| alertname | severity label | from → to | service |
|---|---|---|---|
| | | | |

### Disponibilité

| Check | Résultat | Heure |
|---|---|---|
| `GET /api/health` | | |
| MySQL TCP `:3307` (via alerte/sonde) | | |
| Homepage `/` | | |

## 4. Hypothèses et pistes

| # | Hypothèse | Statut (ouverte/confirmée/rejetée) | Preuve |
|---|---|---|---|
| 1 | | | |

## 5. Actions de containment / éradication

| Action | Autorisée par | Exécutée | Résultat | Rollback possible |
|---|---|---|---|---|
| | | | | |

## 6. Recovery checklist

- [ ] App répond `200` sur `/api/health`
- [ ] Pas d'alerte Critical security liée encore firing
- [ ] MySQL joignable (plus de `MySQLTcpProbeFailed` ou justifié)
- [ ] Dashboards Grafana cohérents (Alloy → Loki non stalled)
- [ ] Comptes / tokens révoqués re-testés (sans exposer secrets)
- [ ] Evidence pack à jour

## 7. Lessons learned / follow-ups

| ID | Action | Owner | Échéance | Statut |
|---|---|---|---|---|
| F1 | | | | |

## 8. Clôture

- [ ] Sévérité finale documentée
- [ ] Communication interne faite (si applicable)
- [ ] Aucun secret dans ce fichier
- [ ] IO signe la clôture — date UTC :
