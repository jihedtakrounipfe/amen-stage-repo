# Playbook — uploads / documents suspects

**ID** : `PB-UPL-SUS`  
**Sévérité par défaut** : **High** (malware / exfiltration via Blob) ; **Medium** (échec accès / brute share token)  
**Owners** : App/Authz + SL ; IO  
**Périmètre** : Vercel Blob (`BLOB_*`), routes documents / share / downloads, events `document.*` / `share.*`

---

## 1. Detection

Signaux :

- `SecurityDocumentDownloadDeniedSpike` / `SecurityShareTokenInvalidSpike`.
- Volume anormal de `document.download` / `share.access_granted` pour un `user_ref` ou `ip_hash`.
- Fichiers aux extensions inhabituelles, double extensions, contenus HTML/JS dans store documents.
- Erreurs Blob / messages `PRIVATE_BLOB_UNAVAILABLE` soudains après config douteuse.
- Utilisateur signale un document non déposé par lui.

LogQL :

```logql
{service="app", logger="security"} | json | event=~"document\\..*|share\\..*"
```

## 2. Triage

1. Classer : **upload malveillant**, **énumération de liens share**, **téléchargement non autorisé**, **mauvaise config store privé**.
2. Noter visibility : PRIVATE / COMPANY / trading public.
3. ADMIN qui lit un doc PRIVATE d'autrui = anomaly authz (tests `document-download-access`) → dériver vers privilege/account playbooks si confirmé.
4. Sévérité Critical si fuite massive de docs CLIENT ou token Blob privé exposé.

## 3. Containment (non destructif)

1. Evidence : IDs document (`resource_ref`), horodatages, rôles, outcomes.
2. **Consigner** aux opérateurs : pause uploads / partages nouveaux.
3. Révoquer **liens share** suspects (invalidation token share) — action ciblée préférable.
4. Restreindre le compte uploader (voir `account-compromise.md`) si compte compromis.
5. Ne pas télécharger le malware sur le poste admin sans bac à sable ; préférer métadonnées.

**[DESTRUCTIVE — OK SL (+ App)]**

- Suppression définitive d'objets Blob.
- Purge en masse de documents en DB + Blob.
- Rotation tokens `BLOB_*` (impact lecture/écriture global).

## 4. Eradication

1. Confirmer si le fichier a été servi (downloads success).
2. Corriger validation côté `app/actions/document.ts` / amen-document (types MIME, taille) en follow-up code.
3. Vérifier `blob-access` / store privé correctement configuré (`BLOB_STORE_ACCESS`, token privé).
4. Si token Blob fuité → `credential-exposure.md`.

## 5. Recovery

- [ ] Downloads légitimes OK pour un compte test
- [ ] Denied toujours denied pour CLIENT cross-tenant
- [ ] Spikes share/document redescendus
- [ ] Pas de secret Blob dans la timeline (utiliser `[BLOB_URL]`)

## 6. Notes

- Redaction logs déjà prévue pour URLs `blob.vercel-storage.com` → `[BLOB_URL]`.
- Ne jamais coller `BLOB_TRADING_READ_WRITE_TOKEN` dans l'evidence pack.
