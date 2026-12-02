import { prisma } from "@/lib/prisma"
import { purchaseOpen } from "@/lib/ops/ras"

/**
 * « Cerveau commercial » : les calculs sont faits ici, en base, de façon exacte et répétable.
 * L'IA reçoit ce résumé chiffré (pas la base entière) et en tire calendrier, achats et conseils.
 * Montants en dinars (3 décimales au plus), quantités en cartons (décimales = pièces).
 */

const DAY = 86_400_000
const tnd = (millimes: number) => Math.round(millimes) / 1000
const r1 = (value: number) => Math.round(value * 10) / 10
const pct = (now: number, before: number) => (before > 0 ? r1(((now - before) * 100) / before) : now > 0 ? 100 : 0)
const iso = (date: Date) => date.toLocaleDateString("fr-CA", { timeZone: "Africa/Tunis" })
const daysSince = (date: Date | null | undefined, now: number) => (date ? Math.floor((now - date.getTime()) / DAY) : null)

export type BrainSection = "kpis" | "products" | "suppliers" | "vans" | "customers"

export type BrainFacts = Awaited<ReturnType<typeof buildBrainFacts>>

export async function buildBrainFacts(options: { customersPerVan?: number; productLimit?: number } = {}) {
  const now = Date.now()
  const since180 = new Date(now - 180 * DAY)
  const since90 = new Date(now - 90 * DAY)
  const since30 = new Date(now - 30 * DAY)
  const since60 = new Date(now - 60 * DAY)

  const [docs, openDocs, purchases, openPurchases, products, stocks, suppliers, vans, customers, stops] = await Promise.all([
    prisma.opsDocument.findMany({
      where: { createdAt: { gte: since180 }, status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] } },
      select: {
        id: true, kind: true, sourceDocumentId: true, customerId: true, locationId: true, sellerUserId: true, createdAt: true, htMillimes: true,
        lines: { select: { productId: true, qty: true, packSize: true, unitHtMillimes: true, costMillimes: true } },
      },
    }),
    prisma.opsDocument.findMany({
      where: { status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] } },
      select: { id: true, kind: true, sourceDocumentId: true, invoicedById: true, customerId: true, totalMillimes: true, paidMillimes: true, createdAt: true },
    }),
    prisma.opsPurchase.findMany({
      // Réception déjà facturée : comptée par sa facture.
      where: { createdAt: { gte: since180 }, NOT: [{ docKind: "BR", invoicedById: { not: null } }, { docKind: "CHARGE" }] },
      select: { createdAt: true, supplierId: true, htMillimes: true, landedMillimes: true, lines: { select: { productId: true, qty: true, packSize: true, landedUnitMillimes: true } } },
    }),
    prisma.opsPurchase.findMany({
      where: { status: { not: "PAID" }, docKind: { not: "BR" } },
      select: { supplierId: true, htMillimes: true, vatMillimes: true, landedMillimes: true, timbreMillimes: true, paidMillimes: true, rasMillimes: true, rasBp: true, dueDate: true },
    }),
    prisma.opsProduct.findMany({
      where: { active: true },
      select: { id: true, sku: true, name: true, activity: true, unitsPerCarton: true, sellMillimes: true, costMillimes: true, vatBp: true },
    }),
    prisma.opsStock.findMany({ select: { productId: true, onHand: true, location: { select: { kind: true } } } }),
    prisma.opsSupplier.findMany({ where: { active: true }, select: { id: true, name: true, paymentDays: true, taxRegime: true, category: true, rating: true } }),
    prisma.opsLocation.findMany({ where: { active: true, kind: "VAN" }, select: { id: true, name: true, sellerUserId: true } }),
    prisma.opsCustomer.findMany({
      where: { active: true },
      select: {
        id: true, name: true, category: true, delegation: true, city: true, governorate: true, sellerUserId: true, visitEveryDays: true, lastVisitAt: true,
        paymentDays: true, creditLimitMillimes: true, lat: true, zone: { select: { name: true } },
      },
    }),
    prisma.opsTourStop.findMany({ where: { visitedAt: { gte: since60 } }, select: { customerId: true, visitedAt: true, outcome: true, tour: { select: { locationId: true } } } }),
  ])
  const people = await prisma.user.findMany({ where: { id: { in: vans.map((van) => van.sellerUserId).filter((id): id is string => Boolean(id)) } }, select: { id: true, name: true, email: true } })

  // Ventes réelles : une facture tirée d'un BL ne compte pas deux fois.
  const sales = docs.filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId))
  const invoicedBl = new Set([
    ...openDocs.filter((doc) => doc.kind === "INVOICE" && doc.sourceDocumentId).map((doc) => doc.sourceDocumentId as string),
    // BL repris dans une facture (éventuellement regroupée)
    ...openDocs.filter((doc) => doc.kind === "DELIVERY" && doc.invoicedById).map((doc) => doc.id),
  ])
  const productById = new Map(products.map((product) => [product.id, product]))
  const per = (productId: string | null) => Math.max(1, productById.get(productId ?? "")?.unitsPerCarton ?? 1)

  /* ---------- Indicateurs généraux et mois ---------- */
  const window = (from: Date, to = new Date(now)) => sales.filter((doc) => doc.createdAt >= from && doc.createdAt < to)
  const ca = (rows: typeof sales) => rows.reduce((sum, doc) => sum + doc.htMillimes, 0)
  const marginOf = (rows: typeof sales) => rows.reduce((sum, doc) => sum + doc.lines.reduce((s, line) => s + (line.unitHtMillimes - line.costMillimes) * line.qty, 0), 0)
  const last90 = window(since90)
  const prev90 = window(since180, since90)
  const receivable = openDocs.filter((doc) => !(doc.kind === "DELIVERY" && invoicedBl.has(doc.id)) && doc.totalMillimes > doc.paidMillimes)
  const customerById = new Map(customers.map((customer) => [customer.id, customer]))
  const overdue = receivable.filter((doc) => {
    const days = customerById.get(doc.customerId ?? "")?.paymentDays ?? 7
    return now - doc.createdAt.getTime() > days * DAY
  })
  const stockValue = stocks.reduce((sum, row) => sum + Math.round((row.onHand * (productById.get(row.productId)?.costMillimes ?? 0)) / per(row.productId)), 0)
  const months: Array<{ mois: string; ca: number; marge: number; achats: number }> = []
  for (let back = 5; back >= 0; back -= 1) {
    const ref = new Date(now)
    const start = new Date(ref.getFullYear(), ref.getMonth() - back, 1)
    const end = new Date(ref.getFullYear(), ref.getMonth() - back + 1, 1)
    const rows = window(start, end)
    months.push({
      mois: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`,
      ca: tnd(ca(rows)),
      marge: tnd(marginOf(rows)),
      achats: tnd(purchases.filter((row) => row.createdAt >= start && row.createdAt < end).reduce((sum, row) => sum + (row.htMillimes || row.landedMillimes), 0)),
    })
  }
  const kpis = {
    caHt90j: tnd(ca(last90)),
    caHt90jPrecedents: tnd(ca(prev90)),
    evolutionPct: pct(ca(last90), ca(prev90)),
    margeBrute90jPct: ca(last90) > 0 ? r1((marginOf(last90) * 100) / ca(last90)) : 0,
    creancesClients: tnd(receivable.reduce((sum, doc) => sum + doc.totalMillimes - doc.paidMillimes, 0)),
    creancesEchues: tnd(overdue.reduce((sum, doc) => sum + doc.totalMillimes - doc.paidMillimes, 0)),
    detteFournisseurs: tnd(openPurchases.reduce((sum, row) => sum + purchaseOpen(row), 0)),
    stockAuCout: tnd(stockValue),
    clientsActifs90j: new Set(last90.map((doc) => doc.customerId).filter(Boolean)).size,
    clientsFiches: customers.length,
  }

  /* ---------- Articles ---------- */
  type Agg = { ht: number; cost: number; pieces30: number; pieces90: number; piecesPrev: number; customers: Set<string> }
  const agg = new Map<string, Agg>()
  for (const doc of sales) {
    for (const line of doc.lines) {
      if (!line.productId) continue
      const row = agg.get(line.productId) ?? { ht: 0, cost: 0, pieces30: 0, pieces90: 0, piecesPrev: 0, customers: new Set<string>() }
      const pieces = line.qty * line.packSize
      if (doc.createdAt >= since90) {
        row.pieces90 += pieces
        row.ht += line.qty * line.unitHtMillimes
        row.cost += line.qty * line.costMillimes
        if (doc.customerId) row.customers.add(doc.customerId)
        if (doc.createdAt >= since30) row.pieces30 += pieces
      } else row.piecesPrev += pieces
      agg.set(line.productId, row)
    }
  }
  const stockOf = new Map<string, { depot: number; van: number }>()
  for (const row of stocks) {
    const current = stockOf.get(row.productId) ?? { depot: 0, van: 0 }
    if (row.location.kind === "VAN") current.van += row.onHand
    else current.depot += row.onHand
    stockOf.set(row.productId, current)
  }
  const supplierName = new Map(suppliers.map((supplier) => [supplier.id, supplier.name]))
  const buys = new Map<string, Array<{ at: Date; supplierId: string; costCarton: number; pieces: number }>>()
  for (const purchase of purchases) {
    for (const line of purchase.lines) {
      const list = buys.get(line.productId) ?? []
      list.push({ at: purchase.createdAt, supplierId: purchase.supplierId, costCarton: Math.round((line.landedUnitMillimes * per(line.productId)) / Math.max(1, line.packSize)), pieces: line.qty * line.packSize })
      buys.set(line.productId, list)
    }
  }
  const productRows = products.map((product) => {
    const size = Math.max(1, product.unitsPerCarton)
    const sold = agg.get(product.id)
    const stock = stockOf.get(product.id) ?? { depot: 0, van: 0 }
    const history = (buys.get(product.id) ?? []).sort((a, b) => a.at.getTime() - b.at.getTime())
    const last = history.at(-1)
    const first = history[0]
    const daily = (sold?.pieces90 ?? 0) / 90
    return {
      id: product.id,
      sku: product.sku,
      nom: product.name,
      activite: product.activity,
      piecesParCarton: size,
      prixVenteCartonHt: tnd(product.sellMillimes),
      coutCarton: tnd(product.costMillimes),
      margePct: product.sellMillimes > 0 ? r1(((product.sellMillimes - product.costMillimes) * 100) / product.sellMillimes) : 0,
      ventes30jCartons: r1((sold?.pieces30 ?? 0) / size),
      ventes90jCartons: r1((sold?.pieces90 ?? 0) / size),
      ventes90jPrecedentsCartons: r1((sold?.piecesPrev ?? 0) / size),
      tendancePct: pct(sold?.pieces90 ?? 0, sold?.piecesPrev ?? 0),
      caHt90j: tnd(sold?.ht ?? 0),
      margeReelle90jPct: sold && sold.ht > 0 ? r1(((sold.ht - sold.cost) * 100) / sold.ht) : null,
      clients90j: sold?.customers.size ?? 0,
      stockDepotCartons: r1(stock.depot / size),
      stockVoituresCartons: r1(stock.van / size),
      joursDeCouverture: daily > 0 ? Math.round((stock.depot + stock.van) / daily) : null,
      dernierAchat: last ? { date: iso(last.at), fournisseur: supplierName.get(last.supplierId) ?? "?", coutCarton: tnd(last.costCarton) } : null,
      evolutionCoutAchatPct: first && last && first !== last ? pct(last.costCarton, first.costCarton) : null,
      fournisseurs: [...new Set(history.map((row) => supplierName.get(row.supplierId) ?? "?"))],
    }
  })
  const limit = options.productLimit ?? 150
  const ranked = [...productRows].sort((a, b) => b.caHt90j - a.caHt90j)
  const dormant = productRows.filter((row) => row.ventes90jCartons === 0 && row.stockDepotCartons + row.stockVoituresCartons > 0)
  const productList = [...new Map([...ranked.slice(0, limit), ...dormant.slice(0, 50)].map((row) => [row.id, row])).values()]

  /* ---------- Fournisseurs ---------- */
  const bought90 = purchases.filter((row) => row.createdAt >= since90)
  const totalBought = bought90.reduce((sum, row) => sum + (row.htMillimes || row.landedMillimes), 0)
  const supplierRows = suppliers
    .map((supplier) => {
      const mine = bought90.filter((row) => row.supplierId === supplier.id)
      const amount = mine.reduce((sum, row) => sum + (row.htMillimes || row.landedMillimes), 0)
      const items = new Set(purchases.filter((row) => row.supplierId === supplier.id).flatMap((row) => row.lines.map((line) => line.productId)))
      const exclusive = [...items].filter((productId) => (productRows.find((row) => row.id === productId)?.fournisseurs.length ?? 0) <= 1)
      const open = openPurchases.filter((row) => row.supplierId === supplier.id)
      return {
        id: supplier.id,
        nom: supplier.name,
        categorie: supplier.category,
        regime: supplier.taxRegime,
        note: supplier.rating,
        delaiPaiementJours: supplier.paymentDays,
        achats90j: tnd(amount),
        partDesAchatsPct: totalBought > 0 ? r1((amount * 100) / totalBought) : 0,
        articles: items.size,
        articlesSansAutreFournisseur: exclusive.length,
        detteOuverte: tnd(open.reduce((sum, row) => sum + purchaseOpen(row), 0)),
        detteEchue: tnd(open.filter((row) => row.dueDate && row.dueDate.getTime() < now).reduce((sum, row) => sum + purchaseOpen(row), 0)),
      }
    })
    .filter((row) => row.achats90j > 0 || row.detteOuverte > 0 || row.articles > 0)
    .sort((a, b) => b.achats90j - a.achats90j)

  /* ---------- Voitures et clients ---------- */
  const salesByCustomer = new Map<string, typeof sales>()
  for (const doc of sales) {
    if (!doc.customerId) continue
    const list = salesByCustomer.get(doc.customerId) ?? []
    list.push(doc)
    salesByCustomer.set(doc.customerId, list)
  }
  const debtByCustomer = new Map<string, { open: number; late: number }>()
  for (const doc of receivable) {
    if (!doc.customerId) continue
    const row = debtByCustomer.get(doc.customerId) ?? { open: 0, late: 0 }
    row.open += doc.totalMillimes - doc.paidMillimes
    if (overdue.includes(doc)) row.late += doc.totalMillimes - doc.paidMillimes
    debtByCustomer.set(doc.customerId, row)
  }
  const customerRow = (customer: (typeof customers)[number]) => {
    const list = (salesByCustomer.get(customer.id) ?? []).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    const recent = list.filter((doc) => doc.createdAt >= since90)
    const gaps = list.slice(1).map((doc, index) => (doc.createdAt.getTime() - list[index].createdAt.getTime()) / DAY)
    const top = new Map<string, number>()
    for (const doc of recent) for (const line of doc.lines) if (line.productId) top.set(line.productId, (top.get(line.productId) ?? 0) + line.qty * line.unitHtMillimes)
    const debt = debtByCustomer.get(customer.id)
    return {
      id: customer.id,
      nom: customer.name,
      type: customer.category,
      delegation: customer.delegation || customer.city || null,
      secteur: customer.zone?.name ?? null,
      gps: customer.lat != null,
      visiteTousLesJours: customer.visitEveryDays,
      joursDepuisVisite: daysSince(customer.lastVisitAt, now),
      joursDepuisAchat: daysSince(list.at(-1)?.createdAt, now),
      achatTousLesJours: gaps.length ? Math.round(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length) : null,
      caHt90j: tnd(ca(recent)),
      achats90j: recent.length,
      creance: tnd(debt?.open ?? 0),
      creanceEchue: tnd(debt?.late ?? 0),
      plafondCredit: tnd(customer.creditLimitMillimes),
      articlesHabituels: [...top].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([productId]) => productById.get(productId)?.name ?? "?"),
    }
  }
  const perVan = options.customersPerVan ?? 150
  const vanRows = vans.map((van) => {
    const seller = people.find((person) => person.id === van.sellerUserId)
    const vanSales = sales.filter((doc) => doc.locationId === van.id)
    const buyers = new Set(vanSales.filter((doc) => doc.createdAt >= since90).map((doc) => doc.customerId).filter((id): id is string => Boolean(id)))
    const assigned = customers.filter((customer) => (van.sellerUserId && customer.sellerUserId === van.sellerUserId) || buyers.has(customer.id))
    const rows = assigned.map(customerRow).sort((a, b) => b.caHt90j - a.caHt90j || (b.joursDepuisVisite ?? 999) - (a.joursDepuisVisite ?? 999))
    const s30 = vanSales.filter((doc) => doc.createdAt >= since30)
    return {
      id: van.id,
      nom: van.name,
      vendeur: seller?.name || seller?.email?.split("@")[0] || null,
      caHt30j: tnd(ca(s30)),
      caHt90j: tnd(ca(vanSales.filter((doc) => doc.createdAt >= since90))),
      ventes30j: s30.length,
      panierMoyenHt30j: s30.length ? tnd(ca(s30) / s30.length) : 0,
      clientsServis90j: buyers.size,
      visites30j: stops.filter((stop) => stop.tour.locationId === van.id && stop.visitedAt && stop.visitedAt >= since30).length,
      visitesSansVente30j: stops.filter((stop) => stop.tour.locationId === van.id && stop.visitedAt && stop.visitedAt >= since30 && stop.outcome && stop.outcome !== "SALE").length,
      clientsSuivis: rows.length,
      clients: rows.slice(0, perVan),
    }
  })
  const withoutVan = customers.filter((customer) => !vanRows.some((van) => van.clients.some((row) => row.id === customer.id)))

  const today = new Date(now)
  return {
    genereLe: today.toLocaleString("fr-FR", { timeZone: "Africa/Tunis" }),
    aujourdhui: { date: iso(today), jour: today.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis", weekday: "long" }) },
    unites: "Montants en TND HT (3 décimales), quantités en cartons (0,5 = un demi-carton en pièces).",
    kpis,
    mois: months,
    articles: productList,
    articlesTotal: products.length,
    fournisseurs: supplierRows,
    voitures: vanRows,
    clientsSansVoiture: withoutVan.length,
  }
}

/** Ne garde que les parties utiles à une analyse (moins de texte = réponse plus rapide et plus juste). */
export function factsFor(facts: BrainFacts, sections: BrainSection[]) {
  const pick: Record<string, unknown> = { genereLe: facts.genereLe, aujourdhui: facts.aujourdhui, unites: facts.unites }
  if (sections.includes("kpis")) Object.assign(pick, { kpis: facts.kpis, mois: facts.mois })
  if (sections.includes("products")) Object.assign(pick, { articles: facts.articles, articlesTotal: facts.articlesTotal })
  if (sections.includes("suppliers")) pick.fournisseurs = facts.fournisseurs
  if (sections.includes("vans")) {
    pick.voitures = facts.voitures.map((van) =>
      sections.includes("customers")
        ? van
        : {
            ...van,
            clients: undefined,
            clientsAVoir: van.clients
              .filter((row) => (row.joursDepuisVisite ?? 999) > row.visiteTousLesJours || row.creanceEchue > 0)
              .slice(0, 15)
              .map((row) => ({ nom: row.nom, joursDepuisVisite: row.joursDepuisVisite, creanceEchue: row.creanceEchue, caHt90j: row.caHt90j })),
          },
    )
    pick.clientsSansVoiture = facts.clientsSansVoiture
  }
  return pick
}
