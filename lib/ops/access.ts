/**
 * Client visible par un vendeur : tous (droit « Tous les clients »), ceux qui lui sont attribués,
 * et ceux de ses zones — limités à ses catégories s'il en a (Utilisateurs → Zones & catégories).
 */
export function canSeeCustomer(input: {
  seeAll: boolean
  sellerUserId: string
  customerSellerUserId: string | null
  customerZoneId: string | null
  zoneIds: string[]
  /** Catégories permises au vendeur (vide = toutes). */
  categories?: string[]
  customerCategory?: string | null
}): boolean {
  if (input.seeAll) return true
  if (input.customerSellerUserId && input.customerSellerUserId === input.sellerUserId) return true
  if (input.customerZoneId && input.zoneIds.includes(input.customerZoneId)) {
    return !input.categories?.length || Boolean(input.customerCategory && input.categories.includes(input.customerCategory))
  }
  return false
}

/** Même règle que canSeeCustomer, en filtre de base (clients attribués, ou de ses zones et catégories). */
export function customerScope(
  ctx: { seeAllClients: boolean; userId: string; zoneIds: string[]; categories?: string[] },
  extra: Array<Record<string, unknown>> = [],
) {
  if (ctx.seeAllClients) return {}
  return {
    OR: [
      { sellerUserId: ctx.userId },
      { zoneId: { in: ctx.zoneIds.length ? ctx.zoneIds : ["__none__"] }, ...(ctx.categories?.length ? { category: { in: ctx.categories } } : {}) },
      ...extra,
    ],
  }
}

/** Emplacement de stock visible pour ce contexte (tout le stock, ou emplacements attribués). */
export function canSeeLocation(ctx: { seeAllStock: boolean; locationIds: string[] }, locationId: string | null | undefined) {
  if (ctx.seeAllStock) return true
  return Boolean(locationId && ctx.locationIds.includes(locationId))
}

/**
 * Documents et modes de paiement affichés sur l'écran de vente, selon les droits.
 * Les drapeaux du contexte tiennent déjà compte du statut Direction et des droits retirés.
 */
export function saleAllowances(ctx: {
  role: string
  canDelivery: boolean
  canInvoice: boolean
  canCredit: boolean
  canCheck: boolean
  canTransfer: boolean
  canEditPrice?: boolean
  canCustomerEdit?: boolean
  canTicket?: boolean
}) {
  const kinds: Array<"TICKET" | "DELIVERY" | "INVOICE"> = []
  if (ctx.canDelivery) kinds.push("DELIVERY")
  if (ctx.canInvoice) kinds.push("INVOICE")
  if (ctx.canTicket) kinds.push("TICKET")
  const methods: Array<"CASH" | "CHECK" | "TRAITE" | "TRANSFER" | "CREDIT"> = ["CASH"]
  if (ctx.canCredit) methods.push("CREDIT")
  if (ctx.canCheck) methods.push("CHECK", "TRAITE")
  if (ctx.canTransfer) methods.push("TRANSFER")
  return { allowedKinds: kinds, allowedMethods: methods, allowPriceEdit: Boolean(ctx.canEditPrice), canEditCustomer: Boolean(ctx.canCustomerEdit) }
}

/** La marge nette société n'est visible qu'avec le droit finance. */
export function canSeeNetMargin(permissionKeys: string[]): boolean {
  return permissionKeys.includes("amen:ops:finance")
}
