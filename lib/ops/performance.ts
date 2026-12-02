import { prisma } from "@/lib/prisma"
import { invoicedDeliveryRows } from "@/lib/ops/invoiced"
import { periodShare } from "@/lib/ops/analyses-extra"
import type { OpsContext } from "@/lib/ops/context"
import { CHECKIN_RADIUS_M, distanceMeters, documentSign, isCopiedPayment } from "@/lib/ops/live"
import { periodRange, type PeriodKey } from "@/lib/ops/periods"

/** Rendement pour 100 km : montant × 100 / km (null sans kilométrage). */
export function per100Km(amount: number, km: number) {
  return km > 0 ? Math.round((amount * 100) / km) : null
}

export type VanPerf = { id: string; name: string; plate: string | null; km: number; tours: number; ht: number; ttc: number; gross: number; htPer100: number | null; grossPer100: number | null }

export type SellerPerf = {
  km: number
  htPer100: number | null
  grossPer100: number | null
  id: string
  name: string
  ht: number
  /** Ventes TTC (avoirs déduits). */
  ttc: number
  gross: number
  marginBp: number
  /** Marge brute − salaire au prorata − part des frais de ses voitures. Null si non autorisé. */
  net: number | null
  cost: number | null
  /** Part des frais des voitures utilisées (carburant, papiers, entretien), au prorata de ses ventes avec chaque voiture. */
  vanCost: number | null
  collected: number
  sales: number
  basket: number
  portfolio: number
  activeCustomers: number
  activationBp: number
  visitedCustomers: number
  coverageBp: number
  visits: number
  visitDays: number
  visitsPerDay: number
  conversionBp: number
  newCustomers: number
  /** Qualité des clients créés sur la période (par ce compte). */
  newDetail: { complete: number; gps: number; phone: number; docs: number; fiscal: number; buyers: number }
  newList: Array<{ id: string; name: string; category: string; place: string | null; openedAt: string; complete: boolean; gps: boolean; phone: boolean; docs: number; boughtHt: number }>
  /** Clients différents touchés sur la période, par type de pièce et par visite. */
  touched: { invoice: number; delivery: number; ticket: number; visited: number; visitedNoSale: number; any: number }
  gpsCheckedBp: number | null
  debt: number
  lateDebt: number
  riskyCustomers: number
  topProducts: Array<{ name: string; ht: number; qty: number }>
  topCustomers: Array<{ name: string; ht: number }>
}

const bp = (part: number, total: number) => (total > 0 ? Math.round((part * 10_000) / total) : 0)

/**
 * Performance des vendeurs et de l'équipe commerciale sur une période :
 * ventes, marges brute et nette, encaissements, clients actifs, couverture, visites,
 * conversion, ouverture de points, pointages GPS fiables et qualité du crédit.
 */
export async function loadSellerPerformance(ctx: OpsContext, period: PeriodKey, now = new Date()) {
  const range = periodRange(period, now)
  const from = range.from ?? new Date(0)
  const showNet = ctx.canSeeNet
  const showGross = ctx.canSeeMargins
  const seeAll = ctx.role === "ADMIN" || ctx.canInsights || ctx.canObjectives
  const onlyMe = seeAll ? null : ctx.userId

  const [users, employees, docs, payments, stops, customers, openDocs, invoicedBl] = await Promise.all([
    prisma.user.findMany({ where: { role: { in: ["ADMIN", "AGENT"] } }, select: { id: true, name: true, email: true }, take: 300 }),
    prisma.opsEmployee.findMany({ where: { userId: { not: null } }, select: { userId: true, baseMillimes: true, contract: true, dailyMillimes: true, active: true } }),
    prisma.opsDocument.findMany({
      where: { createdAt: { gte: from, lt: range.to }, status: { not: "CANCELLED" }, ...(onlyMe ? { sellerUserId: onlyMe } : {}) },
      select: {
        kind: true,
        sellerUserId: true,
        customerId: true,
        locationId: true,
        sourceDocumentId: true,
        htMillimes: true,
        totalMillimes: true,
        customer: { select: { name: true } },
        lines: { select: { qty: true, unitHtMillimes: true, costMillimes: true, label: true, productId: true } },
      },
    }),
    prisma.opsPayment.findMany({
      where: {
        paidAt: { gte: from, lt: range.to },
        method: { notIn: ["CREDIT", "WITHHOLDING"] },
        document: { status: { not: "CANCELLED" }, kind: { not: "AVOIR" }, ...(onlyMe ? { sellerUserId: onlyMe } : {}) },
      },
      select: { amountMillimes: true, paidAt: true, document: { select: { sellerUserId: true, sourceDocumentId: true, createdAt: true } } },
    }),
    prisma.opsTourStop.findMany({
      where: { status: "VISITED", visitedAt: { gte: from, lt: range.to }, ...(onlyMe ? { tour: { sellerUserId: onlyMe } } : {}) },
      select: {
        customerId: true,
        outcome: true,
        visitedAt: true,
        checkInLat: true,
        checkInLng: true,
        customer: { select: { lat: true, lng: true } },
        tour: { select: { sellerUserId: true } },
      },
    }),
    prisma.opsCustomer.findMany({
      where: { active: true, ...(onlyMe ? { OR: [{ sellerUserId: onlyMe }, { openedByUserId: onlyMe }] } : {}) },
      select: {
        id: true, sellerUserId: true, openedByUserId: true, openedAt: true, name: true, category: true, delegation: true, city: true,
        profileStatus: true, lat: true, phone: true, taxId: true, cin: true, _count: { select: { partyDocuments: true } },
      },
    }),
    prisma.opsDocument.findMany({
      where: { status: { in: ["CONFIRMED", "PARTIAL"] }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] }, ...(onlyMe ? { sellerUserId: onlyMe } : {}) },
      select: { id: true, kind: true, customerId: true, sellerUserId: true, totalMillimes: true, paidMillimes: true, dueDate: true },
    }),
    invoicedDeliveryRows(),
  ])

  // Kilométrage des tournées de la période (relevé départ / retour).
  const tours = await prisma.opsTour.findMany({
    where: { date: { gte: from, lt: range.to }, startKm: { not: null }, endKm: { not: null }, ...(onlyMe ? { sellerUserId: onlyMe } : {}) },
    select: { sellerUserId: true, locationId: true, startKm: true, endKm: true, location: { select: { name: true, plate: true } } },
  })
  const kmOf = (tour: (typeof tours)[number]) => Math.max(0, (tour.endKm ?? 0) - (tour.startKm ?? 0))
  // Frais des voitures sur la période (au prorata des mois couverts), répartis entre vendeurs selon leurs ventes avec chaque voiture.
  const vanCharges = new Map<string, number>()
  if (showNet) {
    const months: string[] = []
    for (let cursor = new Date(from.getFullYear(), from.getMonth(), 1); cursor < range.to; cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)) {
      months.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`)
    }
    const charges = await prisma.opsExpense
      .findMany({ where: { locationId: { not: null }, month: { in: months } }, select: { locationId: true, month: true, amountMillimes: true } })
      .catch(() => [] as Array<{ locationId: string | null; month: string; amountMillimes: number }>)
    for (const row of charges) {
      const share = periodShare(row.month, from, range.to)
      vanCharges.set(row.locationId as string, (vanCharges.get(row.locationId as string) ?? 0) + Math.round(row.amountMillimes * share))
    }
  }
  const sales = docs.filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId))
  const realPayments = payments.filter((payment) => !isCopiedPayment(payment, payment.document))
  const invoiced = new Set(invoicedBl.map((row) => row.sourceDocumentId))
  const debts = openDocs.filter((doc) => !(doc.kind === "DELIVERY" && invoiced.has(doc.id)))
  const userName = new Map(users.map((user) => [user.id, user.name || user.email || "Vendeur"]))
  const days = Math.max(1, Math.round((range.to.getTime() - from.getTime()) / 86_400_000))

  const ids = new Set<string>()
  for (const doc of sales) if (doc.sellerUserId) ids.add(doc.sellerUserId)
  for (const stop of stops) if (stop.tour.sellerUserId) ids.add(stop.tour.sellerUserId)
  for (const customer of customers) if (customer.sellerUserId) ids.add(customer.sellerUserId)
  // Tout compte qui a ouvert des clients sur la période (vendeur ou non) a sa ligne.
  for (const customer of customers) {
    if (customer.openedByUserId && customer.openedAt && customer.openedAt >= from && customer.openedAt < range.to) ids.add(customer.openedByUserId)
  }
  if (onlyMe) {
    ids.clear()
    ids.add(onlyMe)
  }

  // Ventes HT par voiture et par vendeur (base de la répartition des frais de voiture).
  const vanSales = new Map<string, Map<string, number>>()
  for (const doc of sales) {
    if (!doc.locationId || !vanCharges.has(doc.locationId) || doc.kind === "AVOIR") continue
    const bySellerHt = vanSales.get(doc.locationId) ?? new Map<string, number>()
    bySellerHt.set(doc.sellerUserId, (bySellerHt.get(doc.sellerUserId) ?? 0) + doc.htMillimes)
    vanSales.set(doc.locationId, bySellerHt)
  }
  const vanShareOf = (sellerId: string) => {
    let total = 0
    for (const [vanId, charge] of vanCharges) {
      const bySellerHt = vanSales.get(vanId)
      if (!bySellerHt) continue
      const all = [...bySellerHt.values()].reduce((sum, value) => sum + value, 0)
      if (all > 0) total += Math.round((charge * (bySellerHt.get(sellerId) ?? 0)) / all)
    }
    return total
  }

  const rows: SellerPerf[] = [...ids].map((id) => {
    const own = sales.filter((doc) => doc.sellerUserId === id)
    let ht = 0
    let gross = 0
    const byProduct = new Map<string, { name: string; ht: number; qty: number }>()
    const byCustomer = new Map<string, { name: string; ht: number }>()
    for (const doc of own) {
      const sign = documentSign(doc.kind)
      ht += sign * doc.htMillimes
      for (const line of doc.lines) {
        gross += sign * line.qty * (line.unitHtMillimes - line.costMillimes)
        const keyName = line.productId || line.label
        const product = byProduct.get(keyName) ?? { name: line.label, ht: 0, qty: 0 }
        product.ht += sign * line.qty * line.unitHtMillimes
        product.qty += sign * line.qty
        byProduct.set(keyName, product)
      }
      if (doc.customerId) {
        const customer = byCustomer.get(doc.customerId) ?? { name: doc.customer?.name || "Client", ht: 0 }
        customer.ht += sign * doc.htMillimes
        byCustomer.set(doc.customerId, customer)
      }
    }
    const ttc = own.reduce((sum, doc) => sum + documentSign(doc.kind) * doc.totalMillimes, 0)
    const saleCount = own.filter((doc) => doc.kind !== "AVOIR").length
    const activeCustomers = new Set(own.filter((doc) => doc.kind !== "AVOIR" && doc.customerId).map((doc) => doc.customerId)).size
    const portfolio = customers.filter((customer) => customer.sellerUserId === id)
    const portfolioIds = new Set(portfolio.map((customer) => customer.id))
    const myStops = stops.filter((stop) => stop.tour.sellerUserId === id)
    const visitedCustomers = new Set(myStops.map((stop) => stop.customerId).filter((cid): cid is string => Boolean(cid && portfolioIds.has(cid)))).size
    const visitDays = new Set(myStops.map((stop) => (stop.visitedAt ? new Date(stop.visitedAt.getTime() + 3_600_000).toISOString().slice(0, 10) : ""))).size
    const withSale = myStops.filter((stop) => stop.outcome === "SALE" || stop.outcome === "ORDER").length
    const gpsChecked = myStops.filter((stop) => stop.customer?.lat != null && stop.customer?.lng != null)
    const gpsOk = gpsChecked.filter(
      (stop) =>
        stop.checkInLat != null &&
        stop.checkInLng != null &&
        distanceMeters({ lat: stop.checkInLat, lng: stop.checkInLng }, { lat: stop.customer!.lat as number, lng: stop.customer!.lng as number }) <= CHECKIN_RADIUS_M,
    ).length
    const myDebts = debts.filter((doc) => doc.sellerUserId === id)
    const debt = myDebts.reduce((sum, doc) => sum + Math.max(0, doc.totalMillimes - doc.paidMillimes), 0)
    const lateDocs = myDebts.filter((doc) => doc.dueDate && doc.dueDate < now)
    const lateDebt = lateDocs.reduce((sum, doc) => sum + Math.max(0, doc.totalMillimes - doc.paidMillimes), 0)
    // Clients ouverts par ce compte sur la période, et leur qualité.
    const opened = customers.filter((customer) => customer.openedByUserId === id && customer.openedAt && customer.openedAt >= from && customer.openedAt < range.to)
    const boughtBy = new Map<string, number>()
    for (const doc of sales) if (doc.customerId && doc.kind !== "AVOIR") boughtBy.set(doc.customerId, (boughtBy.get(doc.customerId) ?? 0) + doc.htMillimes)
    const newList = opened
      .sort((a, b) => (b.openedAt?.getTime() ?? 0) - (a.openedAt?.getTime() ?? 0))
      .map((customer) => ({
        id: customer.id,
        name: customer.name,
        category: customer.category,
        place: customer.delegation || customer.city,
        openedAt: (customer.openedAt as Date).toISOString(),
        complete: customer.profileStatus === "COMPLET",
        gps: customer.lat != null,
        phone: Boolean(customer.phone),
        docs: customer._count.partyDocuments,
        boughtHt: boughtBy.get(customer.id) ?? 0,
      }))
    // Clients touchés : par pièce émise par ce vendeur (les factures tirées d'un BL comptent comme factures) et par visite.
    const mineAll = docs.filter((doc) => doc.sellerUserId === id && doc.customerId)
    const touch = (kind: string) => new Set(mineAll.filter((doc) => doc.kind === kind).map((doc) => doc.customerId as string))
    const visitedAll = new Set(myStops.map((stop) => stop.customerId).filter((cid): cid is string => Boolean(cid)))
    const buyers = new Set(own.filter((doc) => doc.kind !== "AVOIR" && doc.customerId).map((doc) => doc.customerId as string))
    const employee = employees.find((row) => row.userId === id)
    // Coût du vendeur sur la période : salaire de base au prorata des jours (extras : tarif × jours de visite).
    const cost = !showNet
      ? null
      : employee
        ? employee.contract === "EXTRA"
          ? employee.dailyMillimes * visitDays
          : Math.round((employee.baseMillimes * Math.min(days, 366)) / 30.4)
        : 0
    const vanCost = showNet ? vanShareOf(id) : null
    return {
      id,
      name: userName.get(id) || "Vendeur",
      ht,
      ttc,
      gross,
      marginBp: bp(gross, ht),
      net: showNet && cost !== null ? gross - cost - (vanCost ?? 0) : null,
      cost,
      vanCost,
      collected: realPayments.filter((payment) => payment.document.sellerUserId === id).reduce((sum, payment) => sum + payment.amountMillimes, 0),
      sales: saleCount,
      basket: saleCount ? Math.round(ht / saleCount) : 0,
      portfolio: portfolio.length,
      activeCustomers,
      activationBp: bp(activeCustomers, portfolio.length),
      visitedCustomers,
      coverageBp: bp(visitedCustomers, portfolio.length),
      visits: myStops.length,
      visitDays,
      visitsPerDay: visitDays ? Math.round((myStops.length / visitDays) * 10) / 10 : 0,
      conversionBp: bp(withSale, myStops.length),
      newCustomers: opened.length,
      newDetail: {
        complete: newList.filter((row) => row.complete).length,
        gps: newList.filter((row) => row.gps).length,
        phone: newList.filter((row) => row.phone).length,
        docs: newList.filter((row) => row.docs > 0).length,
        fiscal: opened.filter((customer) => customer.taxId || customer.cin).length,
        buyers: newList.filter((row) => row.boughtHt > 0).length,
      },
      newList,
      touched: {
        invoice: touch("INVOICE").size,
        delivery: touch("DELIVERY").size,
        ticket: touch("TICKET").size,
        visited: visitedAll.size,
        visitedNoSale: [...visitedAll].filter((cid) => !buyers.has(cid)).length,
        any: new Set([...buyers, ...visitedAll]).size,
      },
      gpsCheckedBp: gpsChecked.length ? bp(gpsOk, gpsChecked.length) : null,
      debt,
      lateDebt,
      riskyCustomers: new Set(lateDocs.map((doc) => doc.customerId).filter(Boolean)).size,
      topProducts: [...byProduct.values()].sort((a, b) => b.ht - a.ht).slice(0, 5),
      topCustomers: [...byCustomer.values()].sort((a, b) => b.ht - a.ht).slice(0, 5),
      km: tours.filter((tour) => tour.sellerUserId === id).reduce((total, tour) => total + kmOf(tour), 0),
      htPer100: null,
      grossPer100: null,
    }
  })
  for (const row of rows) {
    row.htPer100 = per100Km(row.ht, row.km)
    row.grossPer100 = per100Km(row.gross, row.km)
  }

  // Par voiture : ventes faites depuis la voiture et kilomètres de ses tournées.
  const vanMap = new Map<string, VanPerf>()
  for (const tour of tours) {
    const van = vanMap.get(tour.locationId) ?? { id: tour.locationId, name: tour.location.name, plate: tour.location.plate, km: 0, tours: 0, ht: 0, ttc: 0, gross: 0, htPer100: null, grossPer100: null }
    van.km += kmOf(tour)
    van.tours += 1
    vanMap.set(tour.locationId, van)
  }
  for (const doc of sales) {
    const van = doc.locationId ? vanMap.get(doc.locationId) : undefined
    if (!van) continue
    const sign = documentSign(doc.kind)
    van.ht += sign * doc.htMillimes
    van.ttc += sign * doc.totalMillimes
    van.gross += doc.lines.reduce((total, line) => total + sign * line.qty * (line.unitHtMillimes - line.costMillimes), 0)
  }
  const vans = [...vanMap.values()]
    .map((van) => ({ ...van, htPer100: per100Km(van.ht, van.km), grossPer100: per100Km(van.gross, van.km) }))
    .sort((a, b) => (b.htPer100 ?? 0) - (a.htPer100 ?? 0))

  rows.sort((a, b) => b.ht - a.ht)
  const sum = (pick: (row: SellerPerf) => number) => rows.reduce((total, row) => total + pick(row), 0)
  const portfolio = sum((row) => row.portfolio)
  const visits = sum((row) => row.visits)
  const team = {
    ht: sum((row) => row.ht),
    ttc: sum((row) => row.ttc),
    gross: sum((row) => row.gross),
    vanCost: showNet ? sum((row) => row.vanCost ?? 0) : null,
    /** Frais de voitures sans vente sur la période : non répartis entre vendeurs. */
    vanCostUnassigned: showNet ? [...vanCharges].filter(([vanId]) => !vanSales.has(vanId)).reduce((total, [, value]) => total + value, 0) : null,
    marginBp: bp(sum((row) => row.gross), sum((row) => row.ht)),
    // Les frais d'une voiture sans vente sur la période restent à la charge de l'équipe.
    net: showNet ? sum((row) => row.net ?? 0) - [...vanCharges].filter(([vanId]) => !vanSales.has(vanId)).reduce((total, [, value]) => total + value, 0) : null,
    collected: sum((row) => row.collected),
    sales: sum((row) => row.sales),
    portfolio,
    activeCustomers: sum((row) => row.activeCustomers),
    activationBp: bp(sum((row) => row.activeCustomers), portfolio),
    coverageBp: bp(sum((row) => row.visitedCustomers), portfolio),
    visits,
    conversionBp: bp(
      rows.reduce((total, row) => total + Math.round((row.conversionBp * row.visits) / 10_000), 0),
      visits,
    ),
    newCustomers: sum((row) => row.newCustomers),
    newComplete: sum((row) => row.newDetail.complete),
    newBuyers: sum((row) => row.newDetail.buyers),
    invoicedCustomers: sum((row) => row.touched.invoice),
    visitedCustomers: sum((row) => row.touched.visited),
    debt: sum((row) => row.debt),
    lateDebt: sum((row) => row.lateDebt),
    sellers: rows.length,
    km: sum((row) => row.km),
    htPer100: per100Km(sum((row) => row.ht), sum((row) => row.km)),
  }
  // Sans le droit « Prix d'achat & marges », aucune marge ne quitte le serveur.
  if (!showGross) {
    for (const row of rows) {
      row.gross = 0
      row.marginBp = 0
      row.net = null
      row.cost = null
      row.vanCost = null
      row.grossPer100 = null
    }
    for (const van of vans) {
      van.gross = 0
      van.grossPer100 = null
    }
    team.gross = 0
    team.marginBp = 0
    team.net = null
  }
  return { range, rows, team, vans, showNet: showNet && showGross, showGross, seeAll }
}
