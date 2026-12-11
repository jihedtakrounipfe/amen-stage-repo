# Rapport d'incident — template (engineering)

**Périmètre :** `tradingcampany-devops-engineering` uniquement.  
**Confidentialité :** aucun secret réel, jeton, mot de passe ou dump SQL. Utiliser `***REDACTED***`, `ip_hash`, `user_ref`.  
**Annexes :** [`incident-timeline.md`](incident-timeline.md), [`evidence-preservation.md`](evidence-preservation.md), playbooks `docs/ir/playbooks/`, runbooks `docs/ir/runbooks/`.

---

## 1. En-tête

| Champ | Valeur |
|---|---|
| ID incident | `IR-ENG-YYYYMMDD-NN` |
| Titre | |
| Statut | Ouvert / Contained / Resolved / Closed |
| Sévérité initiale | Critical / High / Medium / Low |
| Sévérité finale | |
| Détection (UTC) | |
| Contained (UTC) | |
| Resolved (UTC) | |
| Closed (UTC) | |
| Incident Owner | |
| Security Lead | |
| Scribe | |
| Playbook(s) | |
| Environnement | engineering local (`127.0.0.1`) — **pas prod** |

Réf. classification : [`../02-severity-classification.md`](../02-severity-classification.md)  
Réf. escalade : [`../03-escalation-matrix.md`](../03-escalation-matrix.md)

---

## 2. Résumé exécutif (5–10 lignes)

- Qu'est-ce qui s'est passé ?
- Impact utilisateur / data (engineering) ?
- Contained comment (actions **non destructives** vs autorisées) ?
- État actuel du service (`/api/health`, MySQL, monitoring) ?

---

## 3. Chronologie (synthèse)

| UTC | Phase | Fait | Acteur |
|---|---|---|---|
| | Detection | | |
| | Triage | | |
| | Containment | | |
| | Eradication | | |
| | Recovery | | |
| | Lessons | | |

Détail minute-par-minute → [`incident-timeline.md`](incident-timeline.md).

---

## 4. Détection et alertes

| Source | Détail (sans secrets) |
|---|---|
| Alertmanager | ex. `SecurityCronAuthFailure` → `local-security` |
| Prometheus | |
| Loki / security events | `logger=security`, event=… |
| Humain / autre | |

Dashboards utiles : Grafana `tc-alerts`, `tc-security-events`, `tc-app-health`.

---

## 5. Impact

| Domaine | Impact | Preuve |
|---|---|---|
| Disponibilité app `:3000` | | health / blackbox |
| MySQL `:3307` | | docker status / probe |
| Auth / sessions | | events security (pseudonymisés) |
| Blob / uploads | | |
| Monitoring | | |
| Données | perte ? RPO estimé ? | |

---

## 6. Containment / éradication / recovery

### Actions SAFE réalisées

- [ ] Lecture logs / métriques
- [ ] Timeline + evidence pack
- [ ] Restriction accès local
- [ ] Smoke health / monitoring verify
- [ ] Autre : ________

### Actions destructives (si aucune : écrire « aucune »)

| Action | Autorisation (qui/quand) | Résultat |
|---|---|---|
| | | |

### Vérifs post-recovery

- [ ] `GET /api/health` → ok
- [ ] MySQL healthy
- [ ] `npm run monitoring:verify` (si applicable)
- [ ] Checklist [`recovery-test-checklist.md`](recovery-test-checklist.md) section B
- [ ] DR checklist si scénario large : [`dr-validation-checklist.md`](dr-validation-checklist.md)

---

## 7. Cause racine

- Cause immédiate :
- Cause sous-jacente :
- Facteurs contributifs :
- Ce qui a bien fonctionné (détection, playbook, monitoring) :

---

## 8. Lessons learned et follow-ups

| # | Action | Owner | Échéance | Statut |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

Exemples : règle Loki, hardening RBAC, gap backup (`10-backup-restore-strategy.md` §9), exercice DR différé (`20-disaster-recovery.md` §10).

---

## 9. Preuves et redaction

- Emplacement evidence pack : ________
- Checklist evidence : [`evidence-preservation.md`](evidence-preservation.md)
- Confirmation : [ ] aucun secret en clair dans ce rapport ni annexes partagées

---

## 10. Approbation clôture

| Rôle | Nom | Date | Signature |
|---|---|---|---|
| Incident Owner | | | |
| Security Lead (Critical/High) | | | |

Critères : [`../01-incident-response-policy.md`](../01-incident-response-policy.md) §7.
