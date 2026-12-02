# API des agents IA — Amen Global Opérations

Les agents (projet séparé) lisent les données de terrain chaque nuit, calculent pour chaque client
une **prochaine visite proposée**, une **priorité** et des **alertes**, puis les renvoient à l'app.
L'app les affiche sur la carte (survol et fiche client), avec les alertes calculées en direct
(crédit en retard, plafond, visite en retard…).

## Authentification

Variable d'environnement côté app (Vercel) : `OPS_AGENTS_TOKEN` (au moins 24 caractères, aléatoire).

Chaque appel envoie :

```
Authorization: Bearer <OPS_AGENTS_TOKEN>
```

Sans jeton valide : `401`.

## Lire les données — `GET /api/ops/agents/customer-insights`

Réponse (fenêtre des 90 derniers jours) :

```json
{
  "generatedAt": "2026-11-24T02:00:00.000Z",
  "windowDays": 90,
  "customers": [
    {
      "id": "clx…", "name": "Épicerie Ben Salah", "city": "Gafsa", "category": "EPICERIE",
      "lat": 34.42, "lng": 8.78, "sellerUserId": "…", "zoneId": "…",
      "visitEveryDays": 7, "lastVisitAt": "2026-11-20T09:12:00.000Z",
      "creditLimitMillimes": 500000, "paymentDays": 7, "rating": 3,
      "insight": { "nextVisitAt": "…", "priority": 70, "computedAt": "…" }
    }
  ],
  "documents": [
    {
      "customerId": "clx…", "kind": "DELIVERY", "createdAt": "…",
      "htMillimes": 120000, "totalMillimes": 142800, "paidMillimes": 0, "dueDate": "…",
      "lines": [{ "productId": "…", "qty": 6, "unitHtMillimes": 20000, "costMillimes": 16500 }]
    }
  ],
  "visits": [{ "customerId": "clx…", "visitedAt": "…", "outcome": "SALE", "saleMillimes": 120000 }]
}
```

- Montants en **millimes** (1 TND = 1 000 millimes).
- Les factures recopiées d'un BL sont déjà retirées (pas de double comptage).
- `kind = AVOIR` vient en déduction des ventes.

## Écrire les analyses — `POST /api/ops/agents/customer-insights`

```json
{
  "insights": [
    {
      "customerId": "clx…",
      "nextVisitAt": "2026-11-26T08:00:00+01:00",
      "nextVisitReason": "Rupture probable de l'eau 1,5 L d'ici jeudi",
      "priority": 80,
      "alerts": [
        { "level": "danger", "code": "RISQUE_PERTE", "message": "Achats en baisse de 40 % sur 4 semaines" },
        { "level": "warn", "code": "RELANCE_CREDIT", "message": "Relancer le chèque du 15/11" }
      ],
      "summary": "Client régulier, panier moyen 140 TND, achète le lundi.",
      "source": "agent-tournees-v1"
    }
  ]
}
```

| Champ | Type | Règle |
|---|---|---|
| `customerId` | texte | obligatoire, client existant |
| `nextVisitAt` | date ISO 8601 | facultatif |
| `nextVisitReason` | texte | 500 caractères max |
| `priority` | nombre | 0 à 100 |
| `alerts` | liste | 10 max ; `level` = `info` \| `warn` \| `danger`, `message` obligatoire (240 car.) |
| `summary` | texte | 2 000 caractères max |
| `source` | texte | nom de l'agent / du modèle |

- 500 clients maximum par appel ; écriture par client (remplace l'analyse précédente).
- Réponse : `{ "saved": 42, "rejected": [{ "customerId": "…", "error": "Client inconnu" }] }`.

## Ce que voit l'utilisateur

- **Survol d'un client sur la carte** : ventes du jour et de la période, marge (seulement pour les rôles
  qui ont le droit de la voir), ce que le client doit, prochaine visite (« proposée par l'IA » ou
  « selon le rythme »), les 3 alertes les plus graves.
- **Fiche client sur la carte** : toutes les alertes (celles de l'IA marquées « IA »), la raison de la
  prochaine visite, le résumé IA et sa date de calcul.
- **Filtres de la carte** : « Avec alerte », « À visiter aujourd'hui ».

Sans analyse IA, la prochaine visite est calculée avec le rythme du client (dernière visite + N jours).

## Mise en service

1. Créer les tables : `npx prisma db push` (ajoute `ops_customer_insights` et `ops_purchase_dues`).
2. Définir `OPS_AGENTS_TOKEN` dans Vercel (Production) et dans le projet des agents.
3. Planifier les agents chaque nuit : `GET` → calcul → `POST`.
