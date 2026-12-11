# Playbook — compromission de compte

**ID** : `PB-ACCT-COMP`  
**Sévérité par défaut** : **Critical** si `ADMIN` ; **High** si `AGENT` ; **High/Medium** si `CLIENT` avec accès docs sensibles  
**Owners** : IO + SL ; App/Authz  
**Auth** : NextAuth ; events `auth.*` ; RBAC `ADMIN`/`AGENT`/`CLIENT`

---

## 1. Detection

Signaux typiques :

- `SecurityLoginFailureBurst` / `Flood` puis `auth.login_success` sur même `account_ref` / `ip_hash` inhabituel.
- `security.anomaly_detected` avec `reason` auth.
- `auth.session_invalid` en rafale ou sessions parallèles incohérentes.
- Activité `authz.denied` puis succès sur routes staff (`STAFF_ROLES` = ADMIN/AGENT).
- `document.download` massifs pour un `user_ref`.
- Signal humain : utilisateur ne reconnaît pas une session / action.

Requêtes utiles (Loki) :

```logql
{service="app", logger="security"} | json | event=~"auth\\..*"
```

Corréler `user_ref`, `ip_hash`, `role`, `route`.

## 2. Triage

1. Identifier rôle effectif (`role` dans l'événement / session).
2. Lister actions post-login suspectes (downloads, share, mutations RBAC).
3. Sévérité : ADMIN → Critical ; preuve d'écriture → Critical ; tentative seule → High/Medium.
4. Démarrer evidence pack **avant** toute révocation large.

## 3. Containment (non destructif d'abord)

1. Contacter le titulaire légitime du compte (canal hors bande) si disponible.
2. **Consignes opératoires** : l'utilisateur cesse d'utiliser le compte compromis.
3. Révoquer **la session concernée** / forcer re-login **sur ce compte uniquement** (préférable à un invalidate global).
4. Réduire temporairement les permissions granulaires du compte si l'UI/admin le permet **sans** toucher aux autres users.
5. Surveiller en live le dashboard « Événements de sécurité ».

**[DESTRUCTIVE — OK SL requis]**

- Reset mot de passe forcé + invalidation **toutes** sessions du compte.
- Désactivation complète du compte en DB.
- Rotation `NEXTAUTH_SECRET` (impact **tous** les users) — uniquement si forge de session prouvée.

**Interdit sans double OK** : delete user, wipe tables sessions globales, recreate conteneur « pour couper les sessions ».

## 4. Eradication

1. Confirmer vecteur : credential stuffing, phishing, token volé, partage de session.
2. Si credential exposé → enchaîner `credential-exposure.md`.
3. Revoir `UserRoleLink` / permissions pour ce `userId` (lecture forensics SELECT).
4. Vérifier qu'aucun second compte n'a été créé par l'attaquant (ADMIN only review).

## 5. Recovery

- [ ] Compte légitime récupéré (nouveau secret / MFA process local si existant)
- [ ] Plus de `auth.login_success` depuis `ip_hash` attaquant
- [ ] Permissions restaurées au minimum nécessaire
- [ ] Smoke : login + une action métier autorisée + une action refusée (preuve authz)
- [ ] Timeline + evidence complétés

## 6. Points d'attention RBAC

- Un `CLIENT` ne doit **jamais** obtenir d'accès staff même avec permission back-office (`apiAccessDecision` / tests `lib/api-authz.test.ts`).
- Toute élévation vers `ADMIN` → playbook `privilege-escalation.md`.
