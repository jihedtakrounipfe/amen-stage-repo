import { prisma } from "@/lib/prisma"
import { invoicedDeliveryRows } from "@/lib/ops/invoiced"
import type { OpsContext } from "@/lib/ops/context"
import { loadCatalog, loadStocks } from "@/lib/ops/queries"
import { ruleIsDue, cadenceLabel } from "@/lib/ops/visits"
import { tnDayRange } from "@/lib/ops/live"
import { currentVan, vanFirst } from "@/lib/ops/vans"

/**
 * « Pack de tournée » : tout ce dont le vendeur a besoin sur son téléphone pour travailler
 * sans réseau (articles, prix, stock de la voiture, clients, programme du jour, crédits ouverts).
 * Gardé dans le téléphone (IndexedDB) et rafraîchi dès que le réseau revient.
 */
export type TourPack = {
  savedAt: number
  products: Array<{ id: string; name: string; barcode: string | null; sku: string; sellMillimes: number; vatBp: number; activity?: string; shopMillimes?: number | null; semiMillimes?: number | null; imageUrl?: string | null; unitsPerCarton?: number; unitPremiumBp?: number; unitSale?: boolean; unitBarcode?: string | null }>
  customers: Array<{
    id: string
    name: string
    city: string | null
    category: string
    phone?: string | null
    address?: string | null
    lat?: number | null
    lng?: number | null
    lastVisitAt?: string | Date | null
    creditLimitMillimes?: number
    nickname?: string | null
    firstName?: string | null
    lastName?: string | null
    taxId?: string | null
    cin?: string | null
    rne?: string | null
    governorate?: string | null
    delegation?: string | null
    zoneId?: string | null
    profileStatus?: string
    /** Statut commercial (NORMAL, CASH_ONLY, BLOCKED) et conseil de la direction. */
    saleStatus?: string
    alertNote?: string | null
    paymentDays?: number
    /** Client créé hors ligne, pas encore envoyé. */
    local?: boolean
  }>
  /** Secteurs de l'entreprise (gouvernorat → délégation → secteur). */
  zones?: Array<{ id: string; name: string; city: string; governorate: string | null; delegation: string | null }>
  locations: Array<{ id: string; name: string; kind: string }>
  stocks: Array<{ productId: string; locationId: string; onHand: number; reserved: number }>
  /** Ajouts « hors ligne » (facultatifs : un ancien pack n'en a pas). */
  me?: { userId: string; name: string }
  vanLocationId?: string | null
  day?: {
    tourId: string | null
    stops: Array<{ id: string; customerId: string | null; label: string; status: string; outcome: string | null; note: string | null }>
    /** Clients à passer aujourd'hui selon leur rythme, quand il n'y a pas de tournée. */
    due: Array<{ customerId: string; reason: string }>
    /** Visites proposées par la direction pour aujourd'hui (en tête de liste). */
    planned?: Array<{ customerId: string; note: string | null; priority: string }>
  }
  debts?: Array<{
    documentId: string
    customerId: string
    number: string
    kind: string
    totalMillimes: number
    paidMillimes: number
    dueDate: string | null
    createdAt: string
  }>
}

export async function buildTourPack(ctx: OpsContext, now = new Date()): Promise<TourPack> {
  const [catalog, stocks] = await Promise.all([loadCatalog(ctx), loadStocks(ctx)])
  const locationIds = new Set(catalog.locations.map((location) => location.id))
  const customerIds = catalog.customers.map((customer) => customer.id)
  const today = tnDayRange(now)

  const [tour, rules, openDocs, invoicedBl] = await Promise.all([
    prisma.opsTour.findFirst({
      where: { sellerUserId: ctx.userId, date: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" } },
      include: { stops: { orderBy: { sort: "asc" } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.opsVisitRule.findMany({ where: { active: true, customerId: { in: customerIds } }, include: { product: true } }),
    prisma.opsDocument.findMany({
      where: {
        customerId: { in: customerIds },
        status: { in: ["CONFIRMED", "PARTIAL"] },
        kind: { in: ["TICKET", "DELIVERY", "INVOICE"] },
      },
      select: { id: true, customerId: true, number: true, kind: true, totalMillimes: true, paidMillimes: true, dueDate: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 2000,
    }),
    invoicedDeliveryRows(),
  ])

  // Un BL déjà facturé : c'est la facture qui porte la dette.
  const invoiced = new Set(invoicedBl.map((row) => row.sourceDocumentId))
  const debts = openDocs
    .filter((doc) => doc.customerId && doc.totalMillimes > doc.paidMillimes)
    .filter((doc) => !(doc.kind === "DELIVERY" && invoiced.has(doc.id)))

  // Ma voiture : celle liée au vendeur, sinon une voiture partagée.
  const vans = catalog.locations.filter((location) => location.kind === "VAN")
  const van = vans.find((location) => location.sellerUserId === ctx.userId) ?? vans.find((location) => !location.sellerUserId) ?? null

  const due = catalog.customers
    .map((customer) => {
      const own = rules.filter((rule) => rule.customerId === customer.id)
      if (own.length) {
        const hit = own.find((rule) => ruleIsDue(rule, customer.lastVisitAt, now))
        return hit ? { customerId: customer.id, reason: `${cadenceLabel(hit)}${hit.product ? ` · ${hit.product.name}${hit.qty ? ` × ${hit.qty}` : ""}` : ""}` } : null
      }
      if (customer.sellerUserId !== ctx.userId) return null
      if (!customer.lastVisitAt) return { customerId: customer.id, reason: "Jamais visité" }
      const days = Math.floor((now.getTime() - customer.lastVisitAt.getTime()) / 86_400_000)
      return days >= (customer.visitEveryDays || 7) ? { customerId: customer.id, reason: `Pas vu depuis ${days} j` } : null
    })
    .filter((row): row is { customerId: string; reason: string } => Boolean(row))
    .slice(0, 60)

  return {
    savedAt: Date.now(),
    me: { userId: ctx.userId, name: ctx.name },
    vanLocationId: van?.id ?? null,
    products: catalog.products.map((product) => ({
      id: product.id,
      name: product.name,
      barcode: product.barcode,
      sku: product.sku,
      sellMillimes: product.sellMillimes,
      vatBp: product.vatBp,
      activity: product.activity,
      shopMillimes: product.shopMillimes,
      semiMillimes: product.semiMillimes,
      unitsPerCarton: product.unitsPerCarton,
      unitPremiumBp: product.unitPremiumBp,
      unitSale: product.unitSale,
      unitBarcode: product.unitBarcode,
      imageUrl: product.imageUrl,
    })),
    customers: catalog.customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      city: customer.city,
      category: customer.category,
      phone: customer.phone,
      address: customer.address,
      lat: customer.lat,
      lng: customer.lng,
      lastVisitAt: customer.lastVisitAt?.toISOString() ?? null,
      creditLimitMillimes: customer.creditLimitMillimes,
      nickname: customer.nickname,
      firstName: customer.firstName,
      lastName: customer.lastName,
      taxId: customer.taxId,
      cin: customer.cin,
      rne: customer.rne,
      governorate: customer.governorate ?? customer.zone?.governorate ?? null,
      delegation: customer.delegation ?? customer.zone?.delegation ?? null,
      zoneId: customer.zoneId,
      profileStatus: customer.profileStatus,
      saleStatus: customer.saleStatus,
      alertNote: customer.alertNote,
      paymentDays: customer.paymentDays,
    })),
    zones: catalog.zones.map((zone) => ({
      id: zone.id,
      name: zone.name,
      city: zone.city,
      governorate: zone.governorate,
      delegation: zone.delegation,
    })),
    // La voiture du jour d'abord : c'est elle que l'écran de vente choisit.
    locations: vanFirst(catalog.locations, (await currentVan(ctx)).van?.id).map((location) => ({ id: location.id, name: location.name, kind: location.kind })),
    stocks: stocks
      .filter((row) => locationIds.has(row.locationId))
      .map((row) => ({ productId: row.productId, locationId: row.locationId, onHand: row.onHand, reserved: row.reserved })),
    day: {
      planned: await prisma.opsVisitPlan
        .findMany({ where: { sellerUserId: ctx.userId, day: now.toLocaleDateString("fr-CA", { timeZone: "Africa/Tunis" }) }, select: { customerId: true, note: true, priority: true }, orderBy: [{ priority: "asc" }, { createdAt: "asc" }] })
        .catch(() => []),
      tourId: tour?.id ?? null,
      stops: (tour?.stops ?? []).map((stop) => ({
        id: stop.id,
        customerId: stop.customerId,
        label: stop.label,
        status: stop.status,
        outcome: stop.outcome,
        note: stop.note,
      })),
      due,
    },
    debts: debts.map((doc) => ({
      documentId: doc.id,
      customerId: doc.customerId as string,
      number: doc.number,
      kind: doc.kind,
      totalMillimes: doc.totalMillimes,
      paidMillimes: doc.paidMillimes,
      dueDate: doc.dueDate?.toISOString() ?? null,
      createdAt: doc.createdAt.toISOString(),
    })),
  }
}
