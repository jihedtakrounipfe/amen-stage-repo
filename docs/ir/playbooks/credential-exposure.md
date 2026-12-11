# Playbook — exposition de credentials / secrets

**ID** : `PB-CRED-EXP`  
**Sévérité par défaut** : **Critical** (secret utilisable) / **High** (fuite partielle ou secret déjà révoqué)  
**Owners** : IO + SL ; Ops si secret dans env conteneur  
**Périmètre** : engineering uniquement (`.env.docker`, variables NextAuth/Blob/ops, logs)

---

## 0. Secrets concernés (noms seulement — jamais les valeurs)

| Variable / artefact | Impact si exposé |
|---|---|
| `NEXTAUTH_SECRET` | Forge de session |
| `BLOB_TRADING_READ_WRITE_TOKEN` / `BLOB_PRIVATE_READ_WRITE_TOKEN` | Lecture/écriture documents |
| `OPS_AGENTS_TOKEN` | API ops agents |
| `SECURITY_LOG_SALT` | Cassage des pseudonymes logs (corrélation) |
| `DATABASE_URL` / mots de passe MySQL | Accès données `:3307` |
| Clés AI / OAuth (`ANTHROPIC_*`, `GEMINI_*`, `GOOGLE_CLIENT_*`) | Abus API tierces |
| Fichiers `.env*` commités / collés dans chat | Multi-secret |

---

## 1. Detection

Signaux :

- Secret visible dans ticket, capture, repo, transcript, log non redacté.
- Gitleaks / revue manuelle (voir aussi `docs/GITLEAKS.md`).
- Événements anormaux après fuite : `auth.login_success` inattendus, downloads Blob, `cron.auth_failure` puis succès.
- LogQL : pics `document.download`, `share.access_granted`, `authz.denied` corrélés temporellement à la fuite.

Actions immédiates (non destructives) :

1. Ouvrir evidence pack + timeline.
2. Noter **quel** secret (nom), **où** exposé, **depuis quand** (UTC).
3. **Ne pas** republier ni « tester » le secret en le collant ailleurs.

## 2. Triage

| Question | Si oui |
|---|---|
| Le secret est-il encore valide sur engineering ? | Critical |
| Permet-il ADMIN / Blob privé / DB ? | Critical + escalade SL+Ops |
| Exposé uniquement dans un doc déjà redacté / exemple `replace-with-...` ? | Low / clôture hygiene |
| Risque de confusion avec prod ? | STOP — escalade hors engineering |

## 3. Containment (défaut non destructif)

1. Restreindre la diffusion (éditer messages locaux, retirer fichiers du partage) — **sans** commit forcé destructif.
2. Identifier les sessions / appels potentiellement signés avec le secret (Grafana security events).
3. Isoler logiquement : désactiver comptes suspects (`user_ref`) via procédures compte — voir `account-compromise.md`.
4. Si token Blob : **geler les opérations d'upload** côté opérateurs humains (consigne) ; ne pas wipe le store.

**[DESTRUCTIVE — autorisation SL+Ops requise]**

- Rotation immédiate de la variable dans `.env.docker` + redémarrage / recreate conteneur app.
- Invalidation globale des sessions NextAuth (changement `NEXTAUTH_SECRET`).
- Révocation token Blob côté provider.

> Sans OK humain : documenter le besoin, rester en containment logique.

## 4. Eradication

1. Plan de rotation **un secret à la fois** avec critère de recovery.
2. Vérifier que les logs / docs IR ne contiennent plus la valeur (redact).
3. Scanner le workspace engineering pour d'autres copies (hors `.git` secrets historisés — traiter à part).
4. Confirmer `lib/log-redaction.ts` couvre le motif si fuite via logs.

## 5. Recovery

- [ ] App healthy : `http://127.0.0.1:3000/api/health`
- [ ] Login NextAuth smoke test (compte test) OK
- [ ] Downloads documents / Blob OK si token rotaté
- [ ] Plus d'usage anormal du secret (fenêtre post-rotation)
- [ ] Alertes security liées resolved ou expliquées

## 6. Lessons learned

- Ajouter / renforcer pattern redaction ; rappel « pas de secrets dans docs/ir ».
- Si secret était dans un exemple : remplacer par placeholder explicite.
- Follow-up Gitleaks / pre-commit si applicable au dépôt engineering.
