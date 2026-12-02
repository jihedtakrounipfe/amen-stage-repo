import { cache } from "react"
import { prisma } from "@/lib/prisma"
import { getSessionUser, getUserPermissionKeys } from "@/lib/rbac"
import { ensureOpsPermissions } from "@/lib/ops/permissions"
import { OWNER_ONLY_KEYS } from "@/lib/ops/permission-catalog"
import { applyGrants } from "@/lib/ops/grants"

export type OpsContext = {
  userId: string
  name: string
  role: string
  keys: string[]
  seeAllClients: boolean
  /** Catégories de clients permises (vide = toutes), pour les clients de ses zones. */
  categories: string[]
  seeNet: boolean
  canSell: boolean
  canStock: boolean
  canFinance: boolean
  canHr: boolean
  canSettings: boolean
  canPurchases: boolean
  canCash: boolean
  canInsights: boolean
  canObjectives: boolean
  canValidateBonus: boolean
  canUsers: boolean
  /** Documents et modes de paiement autorisés à la vente. */
  canDelivery: boolean
  canInvoice: boolean
  canCredit: boolean
  canCheck: boolean
  canTransfer: boolean
  canShop: boolean
  canEditPrice: boolean
  /** Prix d'achat, prix de revient et valeur du stock au coût. */
  canSeeCosts: boolean
  /** Marges brutes (ventes − prix de revient). */
  canSeeMargins: boolean
  /** Marge nette, après salaires, charges et frais de voitures. */
  canSeeNet: boolean
  /** Tous les dépôts et toutes les voitures. */
  seeAllStock: boolean
  /** Charger / décharger / arrêter sa voiture soi-même (sinon c'est le magasin). */
  canVanLoad: boolean
  /** Vendre sur le terrain sans tournée démarrée. */
  canSellWithoutTour: boolean
  /** Lancer un inventaire et saisir le comptage (sans toucher au stock). */
  canInventory: boolean
  /** Ajuster le stock après inventaire et décider des écarts. */
  canInventoryAdjust: boolean
  /** Emplacements visibles quand seeAllStock est faux (dépôts / magasins attribués ou tous, plus ses voitures). */
  locationIds: string[]
  zoneIds: string[]
  /** Activités autorisées (vide = toutes). */
  activities: string[]
  canCustomerEdit: boolean
  canTicket: boolean
  canCustomerCredit: boolean
  canCancel: boolean
  canExport: boolean
  canPlanning: boolean
  canAudit: boolean
  /** Espace associés (propriétaires) : jamais donné d'office par le statut Direction. */
  canPartnership: boolean
  /** Droits retirés à ce compte en ce moment (droits particuliers « retirer »). */
  denied: string[]
}

function allow(ctx: { role: string; keys: string[]; denied?: string[] }, key: string) {
  // Un retrait explicite l'emporte sur tout, même sur le statut Direction.
  if (ctx.denied?.includes(key)) return false
  if (OWNER_ONLY_KEYS.includes(key)) return ctx.keys.includes(key)
  return ctx.role === "ADMIN" || ctx.keys.includes(key)
}

export const getOpsContext = cache(async (): Promise<OpsContext> => {
  const user = await getSessionUser()
  await ensureOpsPermissions()
  // Droits des rôles, puis droits particuliers en cours (accordés ou retirés, avec date de fin).
  const { keys, denied } = await applyGrants(user.id, await getUserPermissionKeys(user.id))
  const base = { role: user.role, keys, denied }
  const seeAllClients = allow(base, "amen:ops:clients")
  let zoneIds: string[] = []
  if (!seeAllClients) {
    try {
      const zones = await prisma.opsSellerZone.findMany({
        where: { userId: user.id },
        select: { zoneId: true },
      })
      zoneIds = zones.map((zone) => zone.zoneId)
    } catch {
      zoneIds = []
    }
  }
  const categories = seeAllClients
    ? []
    : await prisma.opsUserCategory
        .findMany({ where: { userId: user.id }, select: { category: true } })
        .then((rows) => rows.map((row) => row.category))
        .catch(() => [] as string[])
  const seeAllStock = allow(base, "amen:ops:stock-all")
  // Les dépôts et magasins ne sont visibles qu'à qui y travaille : stock, caisse magasin ou chargement de sa voiture.
  const seesSites = allow(base, "amen:ops:stock") || allow(base, "amen:ops:shop") || allow(base, "amen:ops:van-load")
  const activities =
    user.role === "ADMIN"
      ? []
      : await prisma.opsUserActivity
          .findMany({ where: { userId: user.id }, select: { activity: true } })
          .then((rows) => rows.map((row) => row.activity as string))
          .catch(() => [] as string[])
  let locationIds: string[] = []
  if (!seeAllStock) {
    try {
      const [assigned, own, sites] = await Promise.all([
        prisma.opsUserLocation.findMany({ where: { userId: user.id }, select: { locationId: true, location: { select: { kind: true } } } }),
        prisma.opsLocation.findMany({ where: { kind: "VAN", sellerUserId: user.id }, select: { id: true } }),
        prisma.opsLocation.findMany({ where: { kind: { in: ["DEPOT", "SHOP"] } }, select: { id: true } }),
      ])
      // Aucun emplacement attribué : ses voitures, plus les dépôts et magasins s'il y travaille (stock, caisse, chargement).
      // Des emplacements attribués (même une seule voiture) : il ne voit que ceux-là, plus ses propres voitures.
      locationIds = [
        ...new Set([
          ...assigned.map((row) => row.locationId),
          ...own.map((row) => row.id),
          ...(assigned.length || !seesSites ? [] : sites.map((row) => row.id)),
        ]),
      ]
    } catch {
      // Table pas encore créée : comportement d'avant (dépôts + sa voiture).
      const [own, sites] = await Promise.all([
        prisma.opsLocation.findMany({ where: { kind: "VAN", sellerUserId: user.id }, select: { id: true } }),
        prisma.opsLocation.findMany({ where: { kind: { in: ["DEPOT", "SHOP"] } }, select: { id: true } }),
      ])
      locationIds = [...own.map((row) => row.id), ...(seesSites ? sites.map((row) => row.id) : [])]
    }
  }
  return {
    userId: user.id,
    name: user.name || user.email,
    role: user.role,
    keys,
    seeAllClients,
    categories,
    seeNet: allow(base, "amen:ops:net-margin"),
    canSell: allow(base, "amen:ops:sell"),
    canStock: allow(base, "amen:ops:stock"),
    canFinance: allow(base, "amen:ops:finance"),
    canHr: allow(base, "amen:ops:hr"),
    canSettings: allow(base, "amen:ops:settings"),
    canPurchases: allow(base, "amen:ops:purchases"),
    canCash: allow(base, "amen:ops:cash") || allow(base, "amen:ops:finance"),
    canInsights: allow(base, "amen:ops:insights") || allow(base, "amen:ops:finance") || allow(base, "amen:ops:objectives"),
    canObjectives: allow(base, "amen:ops:objectives"),
    canValidateBonus: allow(base, "amen:ops:validate-bonus"),
    canUsers: allow(base, "amen:ops:users") || allow(base, "amen:ops:settings"),
    canSeeCosts: allow(base, "amen:ops:costs"),
    canSeeMargins: allow(base, "amen:ops:margins"),
    canSeeNet: allow(base, "amen:ops:net-margin"),
    canDelivery: allow(base, "amen:ops:sell-delivery"),
    canInvoice: allow(base, "amen:ops:sell-invoice") || allow(base, "amen:ops:finance"),
    canCredit: allow(base, "amen:ops:sell-credit"),
    canCheck: allow(base, "amen:ops:sell-check"),
    canTransfer: allow(base, "amen:ops:sell-transfer"),
    canShop: allow(base, "amen:ops:shop"),
    canEditPrice: allow(base, "amen:ops:sell-price"),
    canCustomerEdit: allow(base, "amen:ops:customer-edit"),
    canTicket: allow(base, "amen:ops:sell-ticket"),
    canCustomerCredit: allow(base, "amen:ops:customer-credit"),
    canCancel: allow(base, "amen:ops:cancel"),
    canExport: allow(base, "amen:ops:export"),
    canPlanning: allow(base, "amen:ops:planning"),
    canAudit: allow(base, "amen:ops:audit"),
    canPartnership: allow(base, "amen:ops:partnership"),
    denied,
    seeAllStock,
    canVanLoad: allow(base, "amen:ops:stock") || allow(base, "amen:ops:van-load"),
    canSellWithoutTour: allow(base, "amen:ops:sell-no-tour"),
    canInventory: allow(base, "amen:ops:inventory"),
    canInventoryAdjust: allow(base, "amen:ops:inventory-adjust"),
    locationIds,
    zoneIds,
    activities,
  }
})

export function assertFlag(ok: boolean, message = "Droit insuffisant") {
  if (!ok) throw new Error(message)
}
