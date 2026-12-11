# Playbook — compromission applicative

**ID** : `PB-APP-COMP`  
**Sévérité par défaut** : **Critical**  
**Owners** : IO + SL + Ops + App  
**Périmètre** : process Next.js (`tradingcampany-engineering-app`), middleware Host, API routes, RCE/webshell suspect, dépendance malveillante

---

## 1. Detection

Signaux :

- `security.anomaly_detected` + comportements non expliqués (routes inconnues, methods anormales).
- `AppHttpServerError` / stacks inhabituelles dans `docker logs` (lecture).
- Fichiers ou process inattendus dans le conteneur (**inspection read-only** uniquement).
- Pic `authz.denied` + succès d'écriture ; appels `/api/ops/*` avec `cron.auth_failure` contourné.
- Intégrité : image locale altérée vs build connu ; SBOM (`sbom.cdx.json`) pour inventaire — pas une preuve d'innocence seule.
- Monitoring : `ContainerRestarted`, CPU/mem anormaux **sans** cause deploy connue.

## 2. Triage

| Indice | Orientation |
|---|---|
| Code/route backdoor | Critical — containment réseau logique |
| Seulement erreur 500 bug | Downgrade High/Medium → dispo |
| Secret + app compromise | Enchaîner aussi `credential-exposure.md` |
| Conteneur read-only déjà en place (`read_only: true`, user `1001`) | Aide containment ; ne prouve pas l'absence d'abus app-level |

Freeze evidence **avant** tout restart.

## 3. Containment (non destructif)

1. Evidence pack : logs app, security JSON, alertes, `docker ps`, health.
2. **Consignes** : arrêter les tests d'intrusion / writes humains non essentiels.
3. Bloquer les tokens ops (`OPS_AGENTS_TOKEN`) **côté opérateurs** (ne plus les utiliser) ; ne pas les coller dans la timeline.
4. Révoquer sessions ADMIN suspectes (voir `account-compromise.md`).
5. Si trafic externe inattendu vers `:3000` : rappeler que le bind doit rester `127.0.0.1` — corriger **config** seulement avec OK Ops (pas de expose `0.0.0.0`).

**[DESTRUCTIVE — OK SL+Ops]**

- Stop contrôlé du service app (compose `stop`) pour isoler — **après** collecte logs.
- Recreate conteneur depuis image saine connue.
- Rollback image / rebuild clean.

> Ne **jamais** `docker rm -f` + wipe volume MySQL « au cas où » sans plan DB séparé.

## 4. Eradication

1. Identifier vecteur : vuln dep, upload exécutable, confusion authz, fuite token cron.
2. Patch / revert code **dans le dépôt engineering** (hors scope : pas de push imposé par ce playbook).
3. Rotation secrets potentiellement lus en mémoire (NextAuth, Blob, DB) — planifié.
4. Rejouer smoke HTTP security locaux (`http-security/`, scripts de test) **non destructifs**.

## 5. Recovery

- [ ] Conteneur app healthy, `/api/health` OK
- [ ] Login + parcours métier critique OK
- [ ] Security events « normaux » (baseline) sur 30–60 min
- [ ] Alloy/Loki reçoivent toujours `logger=security` (heartbeat si présent)
- [ ] MySQL intact (pas de recreate collatéral)

## 6. Lessons learned

- Renforcer règles Loki / tests authz.
- Documenter CVE / dep dans follow-up.
- Vérifier que `read_only`, `no-new-privileges`, caps restent alignés compose.
