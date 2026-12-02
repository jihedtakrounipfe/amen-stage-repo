import { prisma } from "@/lib/prisma"
import type { OpsContext } from "@/lib/ops/context"
import { invoicedDeliveryIds } from "@/lib/ops/invoiced"
import { loadCatalog, loadStocks } from "@/lib/ops/queries"
import { findRule, loadWithholdingRules } from "@/lib/ops/withholding-store"
import type { WithholdingRule } from "@/lib/ops/withholding"
import type { EntryCustomer, EntryLocation, EntryProduct, EntryStock } from "../_components/sale-entry"

/** Données des saisies de bureau (pièce, avoir) : clients visibles avec leur encours, articles, emplacements, stock libre. */
export async function loadEntryData(ctx: OpsContext): Promise<{
  products: EntryProduct[]
  customers: EntryCustomer[]
  locations: EntryLocation[]
  stocks: EntryStock[]
  timbreMillimes: number
  withholdingRule: Pick<WithholdingRule, "rateBp" | "thresholdMillimes" | "base" | "active"> | null
}> {
  const [catalog, stocks, openDocs, invoiced, settings, rules] = await Promise.all([
    loadCatalog(ctx),
    loadStocks(ctx),
    prisma.opsDocument.findMany({
      where: { customerId: { not: null }, status: { in: ["CONFIRMED", "PARTIAL"] }, kind: { not: "AVOIR" } },
      select: { id: true, kind: true, customerId: true, totalMillimes: true, paidMillimes: true },
    }),
    invoicedDeliveryIds(),
    prisma.opsSettings.findUnique({ where: { id: "default" }, select: { timbreMillimes: true } }),
    loadWithholdingRules(),
  ])
  const rule = findRule(rules, "VENTE", "VENTE")
  const open = new Map<string, number>()
  for (const doc of openDocs) {
    if (!doc.customerId || (doc.kind === "DELIVERY" && invoiced.has(doc.id))) continue
    open.set(doc.customerId, (open.get(doc.customerId) ?? 0) + Math.max(0, doc.totalMillimes - doc.paidMillimes))
  }
  const locations = catalog.locations.filter((location) => ["DEPOT", "SHOP", "VAN"].includes(location.kind))
  const locationIds = new Set(locations.map((location) => location.id))
  return {
    timbreMillimes: settings?.timbreMillimes ?? 1000,
    withholdingRule: rule ? { rateBp: rule.rateBp, thresholdMillimes: rule.thresholdMillimes, base: rule.base, active: rule.active } : null,
    locations: locations.map((location) => ({ id: location.id, name: location.name, kind: location.kind })),
    stocks: stocks
      .filter((row) => locationIds.has(row.locationId))
      .map((row) => ({ productId: row.productId, locationId: row.locationId, free: Math.max(0, row.onHand - row.reserved) })),
    products: catalog.products.map((product) => ({
      id: product.id,
      name: product.name,
      sku: product.sku,
      activity: product.activity,
      vatBp: product.vatBp,
      sellMillimes: product.sellMillimes,
      semiMillimes: product.semiMillimes,
      shopMillimes: product.shopMillimes,
      unitsPerCarton: product.unitsPerCarton,
      unitPremiumBp: product.unitPremiumBp,
      unitSale: product.unitSale,
    })),
    customers: catalog.customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      category: customer.category,
      taxId: customer.taxId,
      place: customer.delegation || customer.city || customer.zone?.city || null,
      creditLimitMillimes: customer.creditLimitMillimes,
      paymentDays: customer.paymentDays,
      withholdingApplies: customer.withholdingApplies,
      openMillimes: open.get(customer.id) ?? 0,
    })),
  }
}
