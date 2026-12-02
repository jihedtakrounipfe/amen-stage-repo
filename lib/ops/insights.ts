import { prisma } from "@/lib/prisma"
import { coverageRateBp, productCoverage } from "@/lib/ops/coverage-products"
import { purchaseOpen } from "@/lib/ops/ras"
import { isPeriodKey, periodRange as sharedRange, type PeriodKey } from "@/lib/ops/periods"
import { valueOf } from "@/lib/ops/packaging"

export function periodRange(period: string, now = new Date()) {
  const key: PeriodKey = isPeriodKey(period) ? period : LEGACY[period] ?? "mois"
  const range = sharedRange(key, now)
  return { from: range.from ?? new Date(Date.UTC(2020, 0, 1)), to: new Date(range.to.getTime() - 1), period: key }
}

/** Anciennes clés de l'API (day, week, month, all). */
const LEGACY: Record<string, PeriodKey> = { day: "jour", week: "7j", month: "mois", all: "tout" }

/** `ctx` absent = accès par jeton (agents d'analyse) : tout le stock. */
export async function loadInsights(period: string, ctx?: { seeAllStock: boolean; locationIds: string[] }) {
  const range = periodRange(period)
  const [documents, products, customers, purchases, stops, locations, stocks] = await Promise.all([
    prisma.opsDocument.findMany({
      where: { createdAt: { gte: range.from, lte: range.to }, status: { not: "CANCELLED" }, kind: { not: "AVOIR" } },
      include: { lines: true, customer: true, payments: true },
    }),
    prisma.opsProduct.findMany({ where: { active: true }, select: { id: true, name: true, sku: true } }),
    prisma.opsCustomer.findMany({
      where: { active: true },
      select: { id: true, name: true, city: true, category: true, rating: true, sellerUserId: true, zoneId: true },
    }),
    prisma.opsPurchase.findMany({
      where: { createdAt: { gte: range.from, lte: range.to }, NOT: [{ docKind: "BR", invoicedById: { not: null } }, { docKind: "CHARGE" }] },
      include: { supplier: true },
    }),
    prisma.opsTourStop.findMany({
      where: { visitedAt: { gte: range.from, lte: range.to } },
      include: { tour: true, customer: true },
    }),
    prisma.opsLocation.findMany({ where: { active: true } }),
    prisma.opsStock.findMany({
      where: !ctx || ctx.seeAllStock ? {} : { locationId: { in: ctx.locationIds.length ? ctx.locationIds : ["__none__"] } },
      include: { product: true },
    }),
  ])

  const sales = documents.filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId))
  const ht = sales.reduce((sum, doc) => sum + doc.htMillimes, 0)
  const margin = sales.reduce(
    (sum, doc) => sum + doc.lines.reduce((lineSum, line) => lineSum + (line.unitHtMillimes - line.costMillimes) * line.qty, 0),
    0,
  )
  const paid = sales.reduce((sum, doc) => sum + doc.paidMillimes, 0)
  const ttc = sales.reduce((sum, doc) => sum + doc.totalMillimes, 0)
  const buyers = new Set(sales.map((doc) => doc.customerId).filter(Boolean))
  const visited = new Set(stops.map((stop) => stop.customerId).filter(Boolean))

  const lines = sales.flatMap((doc) =>
    doc.lines.map((line) => ({
      productId: line.productId,
      customerId: doc.customerId,
      qty: line.qty,
      htMillimes: line.unitHtMillimes * line.qty,
      marginMillimes: (line.unitHtMillimes - line.costMillimes) * line.qty,
    })),
  )

  const bySeller = new Map<string, { ht: number; margin: number; paid: number; docs: number }>()
  for (const doc of sales) {
    const row = bySeller.get(doc.sellerUserId) ?? { ht: 0, margin: 0, paid: 0, docs: 0 }
    row.ht += doc.htMillimes
    row.paid += doc.paidMillimes
    row.docs += 1
    row.margin += doc.lines.reduce((sum, line) => sum + (line.unitHtMillimes - line.costMillimes) * line.qty, 0)
    bySeller.set(doc.sellerUserId, row)
  }

  const supplierMap = new Map<string, { name: string; ht: number; open: number; rating: number }>()
  for (const purchase of purchases) {
    const row = supplierMap.get(purchase.supplierId) ?? {
      name: purchase.supplier.name,
      ht: 0,
      open: 0,
      rating: purchase.supplier.rating,
    }
    row.ht += purchase.htMillimes || purchase.landedMillimes
    row.open += purchaseOpen(purchase)
    supplierMap.set(purchase.supplierId, row)
  }

  const byCustomer = new Map<string, { ht: number; margin: number; docs: number }>()
  for (const doc of sales) {
    if (!doc.customerId) continue
    const row = byCustomer.get(doc.customerId) ?? { ht: 0, margin: 0, docs: 0 }
    row.ht += doc.htMillimes
    row.docs += 1
    row.margin += doc.lines.reduce((sum, line) => sum + (line.unitHtMillimes - line.costMillimes) * line.qty, 0)
    byCustomer.set(doc.customerId, row)
  }
  const customerName = new Map(customers.map((customer) => [customer.id, customer]))
  const topCustomers = [...byCustomer.entries()]
    .map(([id, row]) => ({ id, name: customerName.get(id)?.name || "Client", city: customerName.get(id)?.city || null, ...row }))
    .sort((a, b) => b.ht - a.ht)
    .slice(0, 10)

  const vanValue = locations
    .filter((location) => location.kind === "VAN")
    .map((location) => {
      const rows = stocks.filter((stock) => stock.locationId === location.id)
      return {
        id: location.id,
        name: location.name,
        plate: location.plate,
        units: rows.reduce((sum, row) => sum + row.onHand, 0),
        valueMillimes: rows.reduce((sum, row) => sum + valueOf(row.onHand, row.product.costMillimes, row.product), 0),
      }
    })

  return {
    period: range.period,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    sales: {
      pieces: sales.length,
      htMillimes: ht,
      marginMillimes: margin,
      marginBp: ht > 0 ? Math.round((margin * 10_000) / ht) : 0,
      paidMillimes: paid,
      collectionBp: ttc > 0 ? Math.round((paid * 10_000) / ttc) : 0,
    },
    coverage: {
      customers: customers.length,
      buyers: buyers.size,
      visited: visited.size,
      buyerRateBp: coverageRateBp(buyers.size, customers.length),
      visitRateBp: coverageRateBp(visited.size, customers.length),
    },
    products: productCoverage(products, lines, customers.length).slice(0, 40),
    sellers: [...bySeller.entries()].map(([sellerUserId, row]) => ({
      sellerUserId,
      ...row,
      marginBp: row.ht > 0 ? Math.round((row.margin * 10_000) / row.ht) : 0,
    })),
    customers: customers.slice(0, 80).map((customer) => ({
      id: customer.id,
      name: customer.name,
      city: customer.city,
      category: customer.category,
      rating: customer.rating,
      bought: buyers.has(customer.id),
      visited: visited.has(customer.id),
    })),
    suppliers: [...supplierMap.entries()].map(([id, row]) => ({ id, ...row })),
    routes: stops.slice(0, 80).map((stop) => ({
      label: stop.label,
      outcome: stop.outcome,
      sellerUserId: stop.tour.sellerUserId,
      customer: stop.customer?.name || null,
      city: stop.customer?.city || null,
      saleMillimes: stop.saleMillimes,
    })),
    vans: vanValue,
    topCustomers,
  }
}
