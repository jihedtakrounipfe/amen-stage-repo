import type { PermissionAction } from "@prisma/client"
import { PAGE_PERMISSIONS } from "@/lib/ops/pages"

export const OPS_PERMISSIONS: Array<{
  key: string
  label: string
  description: string
  group: string
  action: PermissionAction
}> = [
  {
    key: "amen:ops:access",
    label: "Accès application",
    description: "Ouvrir l'application de travail Amen Ops.",
    group: "Base",
    action: "READ",
  },
  {
    key: "amen:ops:sell",
    label: "Ventes & encaissement",
    description: "Créer tickets/BL/factures, encaisser, terrain hors-ligne.",
    group: "Commercial",
    action: "CREATE",
  },
  {
    key: "amen:ops:sell-ticket",
    label: "Émettre des tickets de caisse",
    description: "Vente au comptant à un client anonyme (comptoir, magasin). En tournée, on fait un BL ou une facture au nom du client.",
    group: "Commercial",
    action: "CREATE",
  },
  {
    key: "amen:ops:sell-delivery",
    label: "Émettre des BL",
    description: "Bon de livraison au client (facturé plus tard).",
    group: "Commercial",
    action: "CREATE",
  },
  {
    key: "amen:ops:sell-invoice",
    label: "Émettre des factures",
    description: "Facture directe ou facture d'un BL.",
    group: "Commercial",
    action: "CREATE",
  },
  {
    key: "amen:ops:sell-credit",
    label: "Vendre à crédit",
    description: "Laisser un reste à payer au client (sinon : paiement complet obligatoire).",
    group: "Commercial",
    action: "CREATE",
  },
  {
    key: "amen:ops:sell-check",
    label: "Accepter chèques et traites",
    description: "Encaisser par chèque ou par traite.",
    group: "Commercial",
    action: "CREATE",
  },
  {
    key: "amen:ops:sell-transfer",
    label: "Accepter les virements",
    description: "Encaisser par virement bancaire.",
    group: "Commercial",
    action: "CREATE",
  },
  {
    key: "amen:ops:sell-price",
    label: "Modifier le prix de vente",
    description: "Changer le prix d'un article au moment de la vente (jamais sous le prix de revient).",
    group: "Commercial",
    action: "UPDATE",
  },
  {
    key: "amen:ops:sell-no-tour",
    label: "Vendre sans tournée démarrée",
    description: "Ouvrir l'écran Vendre sans avoir démarré sa tournée (compteur relevé). Sans ce droit, le vendeur ambulant démarre d'abord sa tournée.",
    group: "Commercial",
    action: "CREATE",
  },
  {
    key: "amen:ops:van-load",
    label: "Charger sa voiture lui-même",
    description: "Le vendeur fait lui-même le bon de chargement, le retour au dépôt et l'arrêté de sa voiture, et voit le stock des dépôts. Sans ce droit, c'est le magasin qui charge la voiture.",
    group: "Logistique",
    action: "CREATE",
  },
  {
    key: "amen:ops:inventory",
    label: "Faire un inventaire",
    description: "Lancer un contrôle de stock (complet ou par échantillon) d'un dépôt, d'un magasin ou d'une voiture et saisir ce qui est compté. Ne change pas le stock.",
    group: "Logistique",
    action: "CREATE",
  },
  {
    key: "amen:ops:inventory-adjust",
    label: "Valider les ajustements de stock",
    description: "Après un inventaire, ajuster le stock selon le comptage (ou garder un simple constat) et décider qui supporte l'écart. Inscrit au Journal sensible et en comptabilité.",
    group: "Logistique",
    action: "UPDATE",
  },
  {
    key: "amen:ops:shop",
    label: "Caisse magasin",
    description: "Vendre au comptoir du magasin (écran Caisse magasin).",
    group: "Commercial",
    action: "CREATE",
  },
  {
    key: "amen:ops:clients",
    label: "Tous les clients",
    description: "Voir et gérer le portefeuille hors de sa seule zone.",
    group: "Commercial",
    action: "READ",
  },
  {
    key: "amen:ops:costs",
    label: "Prix d'achat & prix de revient",
    description: "Voir les prix d'achat fournisseurs, les prix de revient et la valeur du stock au coût. Sans ce droit, seuls les prix de vente sont visibles.",
    group: "Chiffres sensibles",
    action: "READ",
  },
  {
    key: "amen:ops:margins",
    label: "Marges brutes",
    description: "Voir les marges (ventes − prix de revient) : tableau de bord, ventes, vendeurs, clients, articles, carte.",
    group: "Chiffres sensibles",
    action: "READ",
  },
  {
    key: "amen:ops:net-margin",
    label: "Marge nette & résultat",
    description: "Voir la marge après salaires, charges et frais de voitures (société, vendeurs, voitures).",
    group: "Chiffres sensibles",
    action: "READ",
  },
  {
    key: "amen:ops:stock-all",
    label: "Tout le stock",
    description: "Voir et mouvementer tous les dépôts et toutes les voitures. Sans ce droit : seulement les emplacements attribués (Utilisateurs → Emplacements) et sa propre voiture.",
    group: "Logistique",
    action: "READ",
  },
  {
    key: "amen:ops:stock",
    label: "Stock & transferts",
    description: "Articles, dépôt, voitures, réservations web.",
    group: "Logistique",
    action: "UPDATE",
  },
  {
    key: "amen:ops:purchases",
    label: "Achats & import",
    description: "Fournisseurs, réceptions, accords de volume.",
    group: "Logistique",
    action: "CREATE",
  },
  {
    key: "amen:ops:finance",
    label: "Compta & fiscal",
    description: "Journal, frais, marge nette, exports, El Fatoora/TEJ.",
    group: "Admin",
    action: "READ",
  },
  {
    key: "amen:ops:cash",
    label: "Caisse & banque",
    description: "Versements vendeurs et dépôts en banque.",
    group: "Finance",
    action: "UPDATE",
  },
  {
    key: "amen:ops:insights",
    label: "Analyses",
    description: "Indicateurs et lecture pour les agents d'analyse.",
    group: "Pilotage",
    action: "READ",
  },
  {
    key: "amen:ops:hr",
    label: "RH & paie",
    description: "Salariés, bulletins, barèmes CNSS/IRPP.",
    group: "Admin",
    action: "UPDATE",
  },
  {
    key: "amen:ops:objectives",
    label: "Objectifs & analytique",
    description: "Cibles mensuelles, dashboard, rythme de vente.",
    group: "Pilotage",
    action: "READ",
  },
  {
    key: "amen:ops:validate-bonus",
    label: "Valider les primes",
    description: "Approuver la vanne avant paie.",
    group: "Admin",
    action: "UPDATE",
  },
  {
    key: "amen:ops:users",
    label: "Utilisateurs",
    description: "Créer, modifier, désactiver les comptes équipe Ops.",
    group: "Admin",
    action: "UPDATE",
  },
  {
    key: "amen:ops:settings",
    label: "Rôles & paramètres",
    description: "Profils dynamiques, zones vendeurs, identité légale.",
    group: "Admin",
    action: "UPDATE",
  },
  {
    key: "amen:ops:customer-edit",
    label: "Modifier les fiches clients",
    description: "Corriger nom, téléphone, lieu, GPS, pièces d'un client qu'on voit (depuis le terrain aussi). Ne donne pas le crédit.",
    group: "Commercial",
    action: "UPDATE",
  },
  {
    key: "amen:ops:customer-credit",
    label: "Plafond et délai de crédit client",
    description: "Point sensible : fixer le plafond de crédit, le délai de paiement et la retenue à la source d'un client.",
    group: "Commercial",
    action: "UPDATE",
  },
  {
    key: "amen:ops:cancel",
    label: "Annuler une vente",
    description: "Point sensible : annuler un ticket ou un BL (retour du stock) et solder une facture par un avoir.",
    group: "Commercial",
    action: "DELETE",
  },
  {
    key: "amen:ops:export",
    label: "Exporter les données",
    description: "Point sensible : télécharger les fichiers clients, ventes ou comptables (Excel, CSV). Un fichier clients exporté peut partir chez un concurrent.",
    group: "Admin",
    action: "READ",
  },
  {
    key: "amen:ops:planning",
    label: "Planifier les visites",
    description: "Proposer aux vendeurs les clients à visiter par jour ou par tournée (Planning).",
    group: "Pilotage",
    action: "UPDATE",
  },
  {
    key: "amen:ops:audit",
    label: "Journal des actions sensibles",
    description: "Lire qui a changé un droit, annulé une pièce, modifié une fiche ou réglé un écart.",
    group: "Admin",
    action: "READ",
  },
  {
    key: "amen:ops:partnership",
    label: "Espace associés",
    description: "Réservé aux propriétaires : écrans du partenariat (répartition, apports, comptes associés). Jamais accordé automatiquement, même à la Direction.",
    group: "Propriétaires",
    action: "READ",
  },
  // Une page = un droit « Voir la page » : il commande le menu et l'accès à l'adresse.
  ...PAGE_PERMISSIONS.map((page) => ({
    key: page.key,
    label: `Page : ${page.label}`,
    description: page.description,
    group: "Pages et menu",
    action: "READ" as PermissionAction,
  })),
]

/**
 * Droits que le statut « Direction » (ADMIN) ne donne pas d'office : il faut les recevoir explicitement
 * (rôle Propriétaire ou droit particulier).
 */
export const OWNER_ONLY_KEYS = ["amen:ops:partnership"]

/** Droits sensibles : signalés dans les écrans de droits et journalisés quand on les accorde ou les retire. */
export const SENSITIVE_KEYS = [
  "amen:ops:costs",
  "amen:ops:margins",
  "amen:ops:net-margin",
  "amen:ops:sell-credit",
  "amen:ops:sell-price",
  "amen:ops:customer-credit",
  "amen:ops:cancel",
  "amen:ops:export",
  "amen:ops:cash",
  "amen:ops:finance",
  "amen:ops:hr",
  "amen:ops:users",
  "amen:ops:settings",
  "amen:ops:clients",
  "amen:ops:stock-all",
  "amen:ops:van-load",
  "amen:ops:inventory-adjust",
  "amen:ops:partnership",
]

/** Droits « Page : … » par nom court (voir lib/ops/pages.ts). */
const page = (...slugs: string[]) => slugs.map((slug) => `amen:ops:page-${slug}`)
const ALL = OPS_PERMISSIONS.map((item) => item.key)

export const OPS_ROLE_TEMPLATES: Record<
  string,
  { name: string; description: string; keys: string[] }
> = {
  proprietaire: {
    name: "Propriétaire",
    description: "Associés : tout, y compris l'espace associés (partenariat). À réserver aux deux propriétaires.",
    keys: ALL,
  },
  direction: {
    name: "Direction",
    description: "Tout sauf l'espace associés : ventes, stock, achats, finance, RH, droits, utilisateurs, journal.",
    keys: ALL.filter((key) => key !== "amen:ops:partnership"),
  },
  "directeur-commercial": {
    name: "Directeur commercial",
    description: "Pilotage des ventes, clients, vendeurs, tournées, objectifs, planning et primes. Voit les marges, pas la marge nette ni la paie.",
    keys: [
      "amen:ops:access", "amen:ops:sell", "amen:ops:sell-delivery", "amen:ops:sell-invoice", "amen:ops:sell-credit", "amen:ops:sell-check", "amen:ops:sell-transfer", "amen:ops:sell-price",
      "amen:ops:clients", "amen:ops:customer-edit", "amen:ops:customer-credit", "amen:ops:objectives", "amen:ops:insights", "amen:ops:planning", "amen:ops:validate-bonus",
      "amen:ops:stock", "amen:ops:stock-all", "amen:ops:costs", "amen:ops:margins", "amen:ops:cancel", "amen:ops:audit", "amen:ops:sell-no-tour", "amen:ops:inventory",
      ...page("dashboard", "map", "objectives", "performance", "planning", "advisor", "analyses", "office-sale", "credit-note", "tours", "clients", "credits", "sales", "stock", "loading", "inventory"),
    ],
  },
  "assistant-direction": {
    name: "Assistant de direction",
    description: "Suivi commercial, planning, clients, analyses et journal. Ni paie, ni droits, ni banque, ni prix d'achat.",
    keys: [
      "amen:ops:access", "amen:ops:clients", "amen:ops:customer-edit", "amen:ops:objectives", "amen:ops:insights", "amen:ops:planning", "amen:ops:audit", "amen:ops:stock", "amen:ops:stock-all", "amen:ops:inventory",
      ...page("dashboard", "map", "objectives", "performance", "planning", "analyses", "tours", "clients", "credits", "sales", "stock", "audit", "inventory"),
    ],
  },
  comptable: {
    name: "Comptable",
    description: "Factures, encaissements, achats, échéances, caisse & banque, comptabilité, TVA et retenues, marges et résultat. Ni RH ni droits.",
    keys: [
      "amen:ops:access", "amen:ops:finance", "amen:ops:cash", "amen:ops:insights", "amen:ops:purchases", "amen:ops:clients", "amen:ops:stock-all", "amen:ops:costs", "amen:ops:margins", "amen:ops:net-margin",
      "amen:ops:sell", "amen:ops:sell-delivery", "amen:ops:sell-invoice", "amen:ops:sell-credit", "amen:ops:sell-check", "amen:ops:sell-transfer", "amen:ops:cancel", "amen:ops:export", "amen:ops:inventory-adjust",
      ...page("dashboard", "analyses", "office-sale", "credit-note", "clients", "credits", "sales", "purchases", "treasury", "accounting", "tax", "import", "inventory"),
    ],
  },
  caissier: {
    name: "Caissier",
    description: "Caisse magasin (tickets, BL, factures), versements des vendeurs et dépôt banque. Pas la paie ni les prix d'achat.",
    keys: [
      "amen:ops:access", "amen:ops:sell", "amen:ops:cash", "amen:ops:shop", "amen:ops:sell-ticket", "amen:ops:sell-delivery", "amen:ops:sell-invoice", "amen:ops:sell-check", "amen:ops:sell-transfer",
      ...page("shop", "clients", "sales", "credit-note", "treasury", "credits"),
    ],
  },
  magasinier: {
    name: "Magasinier",
    description: "Stock des dépôts, transferts, chargement des voitures, réceptions et factures d'achat.",
    keys: [
      "amen:ops:access", "amen:ops:stock", "amen:ops:stock-all", "amen:ops:purchases", "amen:ops:costs",
      ...page("stock", "loading", "purchases", "web", "import"),
    ],
  },
  "vendeur-ambulant": {
    name: "Vendeur ambulant",
    description: "Sa journée guidée : démarrer la tournée (compteur), vendre depuis sa voiture (BL, facture, crédit, chèque), ses clients et ses crédits, terminer la tournée. Ne charge pas la voiture (c'est le magasin), ne voit ni les autres stocks, ni les prix d'achat, ni les marges.",
    keys: [
      "amen:ops:access", "amen:ops:sell", "amen:ops:sell-delivery", "amen:ops:sell-invoice", "amen:ops:sell-credit", "amen:ops:sell-check", "amen:ops:customer-edit",
      ...page("day", "sell", "credit-note", "tours", "clients", "credits", "map", "performance", "objectives"),
    ],
  },
  "superviseur-terrain": {
    name: "Superviseur terrain",
    description: "Tournées, couverture, stock des voitures, objectifs et performance de l'équipe. Pas la banque ni la paie.",
    keys: [
      "amen:ops:access", "amen:ops:sell", "amen:ops:clients", "amen:ops:stock", "amen:ops:stock-all", "amen:ops:objectives", "amen:ops:insights", "amen:ops:sell-no-tour", "amen:ops:inventory",
      ...page("dashboard", "map", "objectives", "performance", "analyses", "tours", "clients", "credits", "sales", "stock", "loading", "inventory"),
    ],
  },
  "vendeur-showroom": {
    name: "Vendeur showroom",
    description: "Vente au comptoir (tickets, BL, factures) et clients.",
    keys: [
      "amen:ops:access", "amen:ops:sell", "amen:ops:clients", "amen:ops:shop", "amen:ops:sell-ticket", "amen:ops:sell-invoice", "amen:ops:sell-delivery", "amen:ops:sell-check", "amen:ops:sell-transfer",
      ...page("shop", "clients", "sales", "credit-note"),
    ],
  },
  rh: {
    name: "RH",
    description: "Salariés, congés, primes et bulletins.",
    keys: ["amen:ops:access", "amen:ops:hr", "amen:ops:validate-bonus", ...page("hr")],
  },
  "admin-ops": {
    name: "Admin Ops",
    description: "Utilisateurs, rôles, paramètres et journal, sans caisse ni chiffres sensibles.",
    keys: ["amen:ops:access", "amen:ops:users", "amen:ops:settings", "amen:ops:audit", ...page("users", "roles", "audit", "tax")],
  },
}
