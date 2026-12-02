import { customerType } from "@/lib/ops/customer-types"
export const ACTIVITY_COPY: Record<string, { title: string; text: string }> = {
  GROS: {
    title: "Gros alimentaire",
    text: "Produits alimentaires vendus aux détaillants, depuis le dépôt ou la voiture du vendeur.",
  },
  GROS_AUTRES: {
    title: "Gros autres produits",
    text: "Hygiène, entretien et autres produits non alimentaires vendus en gros.",
  },
  VOITURES: {
    title: "Voitures",
    text: "Chaque véhicule est une pièce. La marge retire l'achat et les charges (assurance, retouches, réparations).",
  },
  DETAIL: {
    title: "Détail",
    text: "Commandes du site. Seul le dépôt est vendable en ligne, pas le stock déjà dans la voiture.",
  },
  SOURCING: {
    title: "Importation / négoce",
    text: "Prestation d'honoraires, sans marchandise et sans mouvement de stock.",
  },
}

export function activityTitle(key: string | null | undefined) {
  if (!key) return "Toute la société"
  return ACTIVITY_COPY[key]?.title ?? key
}

export function documentKind(kind: string) {
  return (
    {
      TICKET: "Ticket de caisse",
      DELIVERY: "Bon de livraison",
      INVOICE: "Facture",
      SERVICE: "Facture de prestation",
      AVOIR: "Avoir client",
    }[kind] ?? kind
  )
}

export function documentStatus(status: string) {
  return (
    {
      DRAFT: "Brouillon",
      CONFIRMED: "Non payée",
      PARTIAL: "Payée en partie",
      PAID: "Payée",
      CANCELLED: "Annulée",
    }[status] ?? status
  )
}

export function paymentMethod(method: string) {
  return (
    {
      CASH: "Espèces",
      CHECK: "Chèque",
      TRAITE: "Traite",
      TRANSFER: "Virement",
      CREDIT: "Crédit client",
      WITHHOLDING: "Retenue à la source",
    }[method] ?? method
  )
}

export function objectiveMetric(metric: string) {
  return (
    {
      TURNOVER: "Chiffre d'affaires HT",
      MARGIN: "Marge brute encaissée",
      COLLECTION: "Argent encaissé",
      QUANTITY: "Quantité vendue",
      VISITS: "Visites pointées",
      NEW_CUSTOMERS: "Nouveaux clients",
      ACTIVE_CUSTOMERS: "Clients actifs (ayant acheté)",
    }[metric] ?? metric
  )
}

export function customerCategory(category: string) {
  return customerType(category).label
}

export function saleChannel(channel: string) {
  return (
    {
      TERRAIN: "Terrain / van",
      MAGASIN: "Magasin",
      DROP: "Dropshipping",
      WEB: "Web",
      BUREAU: "Bureau",
    }[channel] ?? channel
  )
}

export function purchaseDocKind(kind: string) {
  return (
    {
      RECEPTION: "Réception import",
      BR: "Bon de réception",
      CHARGE: "Facture de charge",
      FACTURE: "Facture d'achat",
      AVOIR: "Avoir fournisseur",
    }[kind] ?? kind
  )
}

export function expenseCategory(category: string) {
  return (
    {
      RENT: "Loyer",
      MARKETING: "Marketing",
      PAYROLL_EXTRA: "Paie complémentaire",
      FUEL: "Carburant",
      TOLL: "Péage",
      MAINTENANCE: "Entretien véhicule",
      VEHICLE_PAPERS: "Papiers voiture (assurance, visite, vignette)",
      TELECOM: "Téléphone",
      TRANSPORT: "Transport",
      SUPPLIES: "Fournitures",
      OTHER: "Autre",
    }[category] ?? category
  )
}

export function formatWhen(value: Date | string | null | undefined) {
  if (!value) return "Sans échéance"
  return new Date(value).toLocaleString("fr-TN", { dateStyle: "medium", timeStyle: "short" })
}

export function tourStatus(status: string) {
  return (
    {
      PLANNED: "Planifiée",
      IN_PROGRESS: "En cours",
      DONE: "Terminée",
      CANCELLED: "Annulée",
    }[status] ?? status
  )
}

export function visitOutcome(outcome: string | null | undefined) {
  if (!outcome) return ""
  return (
    {
      SALE: "Vente",
      ORDER: "Commande",
      NOSALE: "Sans vente",
      SKIPPED: "Sauté",
      CLOSED: "Fermé",
      COLLECTION: "Encaissement",
    }[outcome] ?? outcome
  )
}
