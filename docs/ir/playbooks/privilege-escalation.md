# Playbook — élévation de privilèges (RBAC)

**ID** : `PB-PRIVESC`  
**Sévérité par défaut** : **Critical** si passage vers `ADMIN` ou rôle système ; **High** sinon  
**Owners** : SL + App/Authz ; IO  
**Code ancré** : `lib/api-authz.ts`, `lib/rbac.ts`, `app/actions/rbac.ts`, permissions granulaires + business units

---

## 1. Detection

Signaux :

- `SecurityAuthzDeniedSpike` suivi de succès sur routes staff.
- Changement de rôle observé : `CLIENT` → `AGENT`/`ADMIN` non demandé.
- `canManageRole` / assignation de rôles système ou cross-BU (seule Direction `ADMIN` pour rôles `businessUnit=null` / `isSystem`).
- Events `authz.denied` sur `/api/ops/*` puis accès avec même `user_ref`.
- Anomalie `security.anomaly_detected` liée authz.
- Review manuelle : `UserRoleLink` incohérent.

## 2. Triage

| Observation | Sévérité |
|---|---|
| Compte devenu `ADMIN` sans changement autorisé | Critical |
| `AGENT` a assigné un rôle hors BU / système | Critical / High |
| `CLIENT` a obtenu permission back-office effective | Critical (bypass) |
| Pic `authz.denied` sans succès | High → Medium si bug deploy |

Evidence : dumps **SELECT** bornés des liens rôles (pas d'UPDATE), security logs, timeline des actions admin.

## 3. Containment (non destructif)

1. Identifier acteur (`user_ref` source) et cible.
2. Suspendre **l'acteur** et **la cible** (consigne + disable ciblé) — pas de wipe users.
3. Revenir aux permissions connues bonnes **sur ces comptes uniquement** (revert liens rôles) si procédure admin sûre.
4. Surveiller routes staff et `document.download` pendant containment.

**[DESTRUCTIVE — OK SL]**

- Purge large des `UserRoleLink`.
- Rebuild seed RBAC complet (impact tous les agents).
- Rotation sessions globales (`NEXTAUTH_SECRET`).

## 4. Eradication

1. Confirmer bug vs attaque (régression tests `lib/api-authz.test.ts`).
2. Corriger `apiAccessDecision` / `canManageRole` / `assignableRoleIds` si faille logique.
3. Auditer tous les `ADMIN` actifs (liste + justification).
4. Si token session forgé → credential + application playbooks.

## 5. Recovery

- [ ] Matrice accès : ANONYME / CLIENT / AGENT / ADMIN se comporte comme les tests authz
- [ ] Plus de denied spike anormal
- [ ] Comptes légitimes restaurés au least privilege
- [ ] Lessons : ajouter test de non-régression sur le scénario observé

## 6. Rappels modèle de menace local

- Staff = `ADMIN` | `AGENT` ; `CLIENT` exclu du back-office même si permission « offerte ».
- Rôles système / multi-unités : **ADMIN only**.
- Ne pas utiliser de rôle inventé (`SUPER_ADMIN` string libre) — non reconnu.
