import { customerHealth } from "@/lib/ops/customer-health"
import type { OpsActivity, OpsCustomerInsight } from "@prisma/client"
import { activityTitle } from "@/lib/ops/labels"
import { canSeeActivity } from "@/lib/ops/activities"
import { prisma } from "@/lib/prisma"
import { invoicedDeliveryRows } from "@/lib/ops/invoiced"
import { canSeeCustomer, canSeeLocation, customerScope } from "@/lib/ops/access"
import type { OpsContext } from "@/lib/ops/context"
import { monthKey } from "@/lib/ops/service"
import { objectivePace, isOverdue } from "@/lib/ops/objectives"
import { webAvailable } from "@/lib/ops/stock"
import { withDemoMapClients } from "@/lib/ops/map-demo"
import { tnCalendar, tnDayRange, tnMonthKey, tnMonthRange } from "@/lib/ops/live"
import { nextVisit, parseAiAlerts, ruleAlerts, sortAlerts } from "@/lib/ops/customer-alerts"
import { periodRange, type PeriodKey } from "@/lib/ops/periods"
import { valueOf } from "@/lib/ops/packaging"

export function isOpsSchemaMissing(error: unknown) {
  if (!error || typeof error !== "object") return false
  const code = "code" in error ? String((error as { code: string }).code) : ""
  const message = "message" in error ? String((error as { message: string }).message) : ""
  return code === "P2021" || code === "P2022" || message.includes("ops_") || message.includes("does not exist")
}

function monthRange(month = tnMonthKey()) {
  const range = tnMonthRange(month)
  return { from: range.from, to: range.to, month }
}

export type HomeFilters = {
  month?: string
  activity?: string
  teamId?: string
  sellerUserId?: string
}

export async function loadOpsHome(ctx: OpsContext, filters: HomeFilters = {}) {
  const { from, to, month } = monthRange(filters.month || tnMonthKey())
  const now = new Date()
  const [documents, objectives, expenses, payslips, stocks, products, teams, users, employees] = await Promise.all([
    prisma.opsDocument.findMany({
      where: {
        createdAt: { gte: from, lt: to },
        status: { not: "CANCELLED" },
        ...(filters.activity ? { activity: filters.activity as OpsActivity } : {}),
        ...(filters.sellerUserId ? { sellerUserId: filters.sellerUserId } : {}),
      },
      include: { lines: true, customer: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.opsObjective.findMany({
      where: {
        month,
        // Ce tableau suit les objectifs d'argent globaux ; les objectifs par article et en nombre ont leur écran.
        productId: null,
        metric: { in: ["TURNOVER", "MARGIN", "COLLECTION"] },
        ...(filters.activity ? { OR: [{ activity: filters.activity as OpsActivity }, { activity: null }] } : {}),
        ...(filters.teamId ? { teamId: filters.teamId } : {}),
        ...(filters.sellerUserId ? { sellerUserId: filters.sellerUserId } : {}),
      },
      include: { team: true },
    }),
    ctx.seeNet ? prisma.opsExpense.findMany({ where: { month } }) : Promise.resolve([]),
    ctx.seeNet ? prisma.opsPayslip.findMany({ where: { month } }) : Promise.resolve([]),
    prisma.opsStock.findMany({ include: { product: true, location: true } }),
    prisma.opsProduct.findMany({ where: { active: true } }),
    prisma.opsTeam.findMany({ orderBy: { name: "asc" } }),
    prisma.user.findMany({
      where: { role: { in: ["ADMIN", "AGENT"] } },
      select: { id: true, name: true, email: true },
      take: 80,
    }),
    prisma.opsEmployee.findMany({
      where: { active: true, leftAt: null },
      include: { team: true },
      orderBy: { name: "asc" },
    }),
  ])
  const visibleDocs = (ctx.seeAllClients || ctx.canFinance
    ? documents
    : documents.filter((doc) => doc.sellerUserId === ctx.userId)
  ).filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId))
  const sign = (kind: string) => (kind === "AVOIR" ? -1 : 1)

  const byActivity = new Map<string, { ht: number; margin: number; collected: number; count: number; due: number }>()
  for (const doc of visibleDocs) {
    const current = byActivity.get(doc.activity) ?? { ht: 0, margin: 0, collected: 0, count: 0, due: 0 }
    const margin = sign(doc.kind) * doc.lines.reduce((sum, line) => sum + line.qty * (line.unitHtMillimes - line.costMillimes), 0)
    const ratio = doc.kind === "AVOIR" ? 1 : doc.totalMillimes <= 0 ? 0 : Math.min(1, doc.paidMillimes / doc.totalMillimes)
    current.ht += sign(doc.kind) * doc.htMillimes
    current.margin += margin
    current.collected += Math.round(margin * ratio)
    if (doc.kind !== "AVOIR") {
      current.count += 1
      current.due += Math.max(0, doc.totalMillimes - doc.paidMillimes)
    }
    byActivity.set(doc.activity, current)
  }

  const overdue = visibleDocs.filter(
    (doc) => doc.kind !== "AVOIR" && doc.dueDate && isOverdue(doc.dueDate, doc.paidMillimes, doc.totalMillimes, now),
  )

  const daysInMonth = tnMonthRange(month).daysInMonth
  const dayOfMonth = month === tnMonthKey(now) ? tnCalendar(now).day : daysInMonth

  const achieved = (metric: "TURNOVER" | "MARGIN" | "COLLECTION", sellerUserId?: string | null, activity?: string | null) => {
    const rows = visibleDocs.filter((doc) => {
      if (sellerUserId && doc.sellerUserId !== sellerUserId) return false
      if (activity && doc.activity !== activity) return false
      return true
    })
    if (metric === "TURNOVER") return rows.reduce((sum, doc) => sum + sign(doc.kind) * doc.htMillimes, 0)
    if (metric === "COLLECTION") return rows.filter((doc) => doc.kind !== "AVOIR").reduce((sum, doc) => sum + doc.paidMillimes, 0)
    return rows.reduce((sum, doc) => {
      const margin = sign(doc.kind) * doc.lines.reduce((acc, line) => acc + line.qty * (line.unitHtMillimes - line.costMillimes), 0)
      const ratio = doc.kind === "AVOIR" ? 1 : doc.totalMillimes <= 0 ? 0 : Math.min(1, doc.paidMillimes / doc.totalMillimes)
      return sum + Math.round(margin * ratio)
    }, 0)
  }

  const userMap = new Map(users.map((u) => [u.id, u]))
  const paces = objectives
    .filter((goal) => ctx.canObjectives || goal.sellerUserId === ctx.userId || !goal.sellerUserId)
    .map((goal) => {
      const pace = objectivePace(
        goal.targetMillimes,
        achieved(goal.metric as "TURNOVER" | "MARGIN" | "COLLECTION", goal.sellerUserId, goal.activity),
        dayOfMonth,
        daysInMonth,
      )
      const owner = goal.sellerUserId ? userMap.get(goal.sellerUserId) : null
      return {
        ...goal,
        pace,
        ownerName: owner?.name || owner?.email || (goal.team?.name ? `Équipe ${goal.team.name}` : "Société"),
        ownerKind: owner ? "seller" : goal.teamId ? "team" : "company",
      }
    })
    .sort((a, b) => a.pace.progressBp - b.pace.progressBp)

  const sellerProgress = users
    .map((user) => {
      const ht = visibleDocs.filter((d) => d.sellerUserId === user.id).reduce((s, d) => s + sign(d.kind) * d.htMillimes, 0)
      const paid = visibleDocs.filter((d) => d.sellerUserId === user.id && d.kind !== "AVOIR").reduce((s, d) => s + d.paidMillimes, 0)
      const goals = paces.filter((g) => g.sellerUserId === user.id)
      const avgBp = goals.length
        ? Math.round(goals.reduce((s, g) => s + g.pace.progressBp, 0) / goals.length)
        : ht > 0
          ? 5000
          : 0
      return {
        id: user.id,
        name: user.name || user.email,
        ht,
        paid,
        goalCount: goals.length,
        progressBp: avgBp,
        behind: goals.some((g) => g.pace.behind),
      }
    })
    .filter((row) => row.ht > 0 || row.goalCount > 0)
    .sort((a, b) => b.progressBp - a.progressBp)

  const gross = [...byActivity.values()].reduce((sum, row) => sum + row.margin, 0)
  const payroll = payslips.reduce((sum, slip) => sum + slip.grossMillimes + slip.employerMillimes, 0)
  const opex = expenses.reduce((sum, expense) => sum + expense.amountMillimes, 0)
  const depotValue = stocks
    .filter((row) => row.location.kind === "DEPOT" || row.location.kind === "SHOP")
    .reduce((sum, row) => sum + valueOf(webAvailable(row), row.product.costMillimes, row.product), 0)

  return {
    month,
    filters: {
      activity: filters.activity || "",
      teamId: filters.teamId || "",
      sellerUserId: filters.sellerUserId || "",
    },
    teams,
    users: users.map((u) => ({ id: u.id, label: u.name || u.email })),
    employees,
    byActivity: [...byActivity.entries()],
    overdue,
    paces,
    sellerProgress,
    recent: visibleDocs.slice(0, 8),
    net: ctx.canSeeNet ? gross - payroll - opex : null,
    gross,
    depotValue,
    productCount: products.length,
  }
}

export async function loadCatalog(ctx: OpsContext) {
  const [locations, products, zones, customers, suppliers, deals, vehicles, tours] = await Promise.all([
    prisma.opsLocation.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.opsProduct.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.opsZone.findMany({ orderBy: { city: "asc" } }),
    prisma.opsCustomer.findMany({ where: { active: true }, include: { zone: true }, orderBy: { name: "asc" } }),
    prisma.opsSupplier.findMany({ orderBy: { name: "asc" } }),
    prisma.opsSupplierDeal.findMany({ include: { supplier: true }, orderBy: { label: "asc" } }),
    prisma.opsVehicle.findMany({ include: { charges: true }, orderBy: { createdAt: "desc" } }),
    prisma.opsTour.findMany({
      where: ctx.canObjectives ? {} : { sellerUserId: ctx.userId },
      include: { stops: { orderBy: { sort: "asc" } }, location: true },
      orderBy: { date: "desc" },
      take: 20,
    }),
  ])
  const visibleCustomers = customers.filter((customer) =>
    canSeeCustomer({
      seeAll: ctx.seeAllClients,
      sellerUserId: ctx.userId,
      customerSellerUserId: customer.sellerUserId,
      customerZoneId: customer.zoneId,
      zoneIds: ctx.zoneIds,
      categories: ctx.categories,
      customerCategory: customer.category,
    }),
  )
  // Emplacements : tout le stock, ou seulement ceux attribués (+ sa voiture).
  const myLocations = locations.filter((location) => canSeeLocation(ctx, location.id))
  // Fournisseurs et accords de prix : réservés aux achats, au stock et à la finance.
  const seesSuppliers = ctx.canPurchases || ctx.canFinance || ctx.canStock || ctx.role === "ADMIN"
  return {
    locations: myLocations,
    products: products.filter((product) => canSeeActivity(ctx, product.activity)).map((product) => hideCost(ctx, product)),
    zones,
    customers: visibleCustomers,
    suppliers: seesSuppliers ? suppliers : [],
    deals: seesSuppliers ? deals : [],
    vehicles,
    tours,
  }
}

/** Sans le droit « Prix d'achat & marges », le prix de revient n'est jamais envoyé à l'écran. */
export function hideCost<T extends { costMillimes: number }>(ctx: Pick<OpsContext, "canSeeCosts">, product: T): T {
  return ctx.canSeeCosts ? product : { ...product, costMillimes: 0 }
}

/** Stock des emplacements visibles seulement, prix de revient masqué si besoin. */
export async function loadStocks(ctx: OpsContext) {
  const rows = await prisma.opsStock.findMany({
    where: {
      ...(ctx.seeAllStock ? {} : { locationId: { in: ctx.locationIds.length ? ctx.locationIds : ["__none__"] } }),
      ...(ctx.activities.length ? { product: { activity: { in: ctx.activities as OpsActivity[] } } } : {}),
    },
    include: { product: true, location: true },
    orderBy: { product: { name: "asc" } },
  })
  return rows.map((row) => ({ ...row, product: hideCost(ctx, row.product) }))
}

export async function loadHr() {
  const [employees, bonuses, payslips, teams, leaves, settlements] = await Promise.all([
    prisma.opsEmployee.findMany({ include: { team: true }, orderBy: [{ active: "desc" }, { name: "asc" }] }),
    prisma.opsBonusStatement.findMany({ include: { employee: true }, orderBy: { month: "desc" }, take: 60 }),
    prisma.opsPayslip.findMany({ include: { employee: true }, orderBy: { month: "desc" }, take: 60 }),
    prisma.opsTeam.findMany({ orderBy: { name: "asc" } }),
    prisma.opsLeaveRequest.findMany({
      include: { employee: true },
      orderBy: { startDate: "desc" },
      take: 80,
    }),
    prisma.opsExitSettlement.findMany({
      include: { employee: true },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ])
  return { employees, bonuses, payslips, teams, leaves, settlements }
}

export async function loadAnalytics(ctx: OpsContext, filters: HomeFilters = {}) {
  const home = await loadOpsHome(ctx, filters)
  const month = home.month
  const [year, mon] = month.split("-").map(Number)
  const from = new Date(year, mon - 1, 1)
  const to = new Date(year, mon, 1)
  const docs = await prisma.opsDocument.findMany({
    where: {
      createdAt: { gte: from, lt: to },
      status: { not: "CANCELLED" },
      ...(filters.activity ? { activity: filters.activity as OpsActivity } : {}),
      ...(filters.sellerUserId ? { sellerUserId: filters.sellerUserId } : {}),
      ...(ctx.seeAllClients || ctx.canFinance ? {} : { sellerUserId: ctx.userId }),
    },
    select: { createdAt: true, htMillimes: true, paidMillimes: true, totalMillimes: true, activity: true },
  })
  const byDayMap = new Map<string, { ht: number; collected: number }>()
  for (const doc of docs) {
    const day = doc.createdAt.toLocaleDateString("fr-TN", { day: "2-digit", month: "2-digit" })
    const current = byDayMap.get(day) ?? { ht: 0, collected: 0 }
    current.ht += doc.htMillimes
    current.collected += doc.paidMillimes
    byDayMap.set(day, current)
  }
  const byActivity = home.byActivity.map(([key, row]) => ({
    key,
    label: activityTitle(key),
    ht: row.ht,
    margin: row.margin,
    collected: row.collected,
    due: row.due,
    count: row.count,
  }))
  const totalHt = byActivity.reduce((sum, row) => sum + row.ht, 0)
  const totalPaid = docs.reduce((sum, doc) => sum + doc.paidMillimes, 0)
  const totalTtc = docs.reduce((sum, doc) => sum + doc.totalMillimes, 0)
  return {
    month,
    filters: home.filters,
    teams: home.teams,
    users: home.users,
    sellerProgress: home.sellerProgress,
    byActivity,
    byDay: [...byDayMap.entries()].map(([day, row]) => ({ day, ...row })),
    collectionRateBp: totalTtc <= 0 ? 0 : Math.round((totalPaid * 10_000) / totalTtc),
    totalHt,
    totalPaid,
    overdueCount: home.overdue.length,
    net: home.net,
    gross: home.gross,
    paces: home.paces,
  }
}

export async function loadMapData(ctx: OpsContext, period: PeriodKey = "mois") {
  const today = tnDayRange()
  const range = periodRange(period)
  // On charge la période choisie + aujourd'hui (pour le chiffre du jour), quelle que soit la période.
  const loadFrom = range.from && range.from < today.from ? range.from : range.from ? today.from : null
  const loadTo = range.to > today.to ? range.to : today.to
  const inPeriod = (date: Date) => (!range.from || date >= range.from) && date < range.to
  const catalog = await loadCatalog(ctx)
  const [stocks, docs, invoicedBl, checkins, users] = await Promise.all([
    loadStocks(ctx),
    prisma.opsDocument.findMany({
      where: {
        createdAt: loadFrom ? { gte: loadFrom, lt: loadTo } : { lt: loadTo },
        status: { not: "CANCELLED" },
        customerId: { not: null },
      },
      select: {
        customerId: true,
        kind: true,
        sourceDocumentId: true,
        htMillimes: true,
        createdAt: true,
        lines: { select: { qty: true, unitHtMillimes: true, costMillimes: true } },
      },
    }),
    invoicedDeliveryRows(),
    prisma.opsTourStop.findMany({
      where: {
        visitedAt: { gte: today.from, lt: today.to },
        checkInLat: { not: null },
        checkInLng: { not: null },
        ...(ctx.seeAllClients || ctx.canObjectives || ctx.role === "ADMIN" ? {} : { tour: { sellerUserId: ctx.userId } }),
      },
      select: { label: true, visitedAt: true, checkInLat: true, checkInLng: true, tour: { select: { sellerUserId: true } } },
      orderBy: { visitedAt: "desc" },
    }),
    prisma.user.findMany({ where: { role: { in: ["ADMIN", "AGENT"] } }, select: { id: true, name: true, email: true }, take: 200 }),
  ])
  const ids = catalog.customers.map((customer) => customer.id)
  const [openDocs, insights] = await Promise.all([
    prisma.opsDocument.findMany({
      where: { customerId: { in: ids }, status: { in: ["CONFIRMED", "PARTIAL"] }, kind: { not: "AVOIR" } },
      select: { id: true, kind: true, customerId: true, totalMillimes: true, paidMillimes: true, dueDate: true, createdAt: true },
    }),
    // Analyses IA de la nuit ; table absente tant que le schéma n'est pas poussé → pas d'IA, pas d'erreur.
    prisma.opsCustomerInsight.findMany({ where: { customerId: { in: ids } } }).catch((): OpsCustomerInsight[] => []),
  ])
  const insightOf = new Map(insights.map((row) => [row.customerId, row]))
  const showMargin = ctx.canSeeMargins
  const now = new Date()
  const invoiced = new Set(invoicedBl.map((row) => row.sourceDocumentId))
  type Stat = { ht: number; due: number; count: number; todayHt: number; margin: number; todayMargin: number; late: number; oldestLate: number | null }
  const byCustomer = new Map<string, Stat>()
  const get = (id: string) => {
    const current = byCustomer.get(id) ?? { ht: 0, due: 0, count: 0, todayHt: 0, margin: 0, todayMargin: 0, late: 0, oldestLate: null }
    byCustomer.set(id, current)
    return current
  }
  for (const doc of docs) {
    if (!doc.customerId || (doc.kind === "INVOICE" && doc.sourceDocumentId)) continue
    const row = get(doc.customerId)
    const sign = doc.kind === "AVOIR" ? -1 : 1
    const margin = sign * doc.lines.reduce((sum, line) => sum + line.qty * (line.unitHtMillimes - line.costMillimes), 0)
    const isToday = doc.createdAt >= today.from && doc.createdAt < today.to
    if (inPeriod(doc.createdAt)) {
      row.ht += sign * doc.htMillimes
      row.margin += margin
      if (doc.kind !== "AVOIR") row.count += 1
    }
    if (isToday) {
      row.todayHt += sign * doc.htMillimes
      row.todayMargin += margin
    }
  }
  for (const doc of openDocs) {
    if (!doc.customerId || (doc.kind === "DELIVERY" && invoiced.has(doc.id))) continue
    const row = get(doc.customerId)
    const left = Math.max(0, doc.totalMillimes - doc.paidMillimes)
    row.due += left
    if (left > 0 && doc.dueDate && doc.dueDate < now) {
      row.late += left
      const days = Math.floor((now.getTime() - doc.dueDate.getTime()) / 86_400_000)
      row.oldestLate = Math.max(row.oldestLate ?? 0, days)
    }
  }

  // Seules les vraies positions GPS sont placées : pas de position inventée.
  const placed = catalog.customers.filter((customer) => customer.lat != null && customer.lng != null)
  const clients = withDemoMapClients(
    placed.map((customer) => {
      const stats = byCustomer.get(customer.id) ?? { ht: 0, due: 0, count: 0, todayHt: 0, margin: 0, todayMargin: 0, late: 0, oldestLate: null }
      const insight = insightOf.get(customer.id)
      const alerts = sortAlerts([
        ...ruleAlerts({
          dueMillimes: stats.due,
          lateMillimes: stats.late,
          oldestLateDays: stats.oldestLate,
          creditLimitMillimes: customer.creditLimitMillimes,
          lastVisitAt: customer.lastVisitAt,
          visitEveryDays: customer.visitEveryDays,
          monthSales: stats.count,
          now,
        }),
        ...parseAiAlerts(insight?.alerts),
      ])
      const next = nextVisit({
        aiNextVisitAt: insight?.nextVisitAt,
        aiReason: insight?.nextVisitReason,
        lastVisitAt: customer.lastVisitAt,
        visitEveryDays: customer.visitEveryDays,
        now,
      })
      return {
        id: customer.id,
        name: customer.name,
        category: customer.category,
        city: customer.city,
        phone: customer.phone,
        lat: customer.lat as number,
        lng: customer.lng as number,
        turnoverMillimes: stats.ht,
        dueMillimes: stats.due,
        salesCount: stats.count,
        lastVisitAt: customer.lastVisitAt ? customer.lastVisitAt.toISOString() : null,
        visitEveryDays: customer.visitEveryDays,
        todayMillimes: stats.todayHt,
        // Marges masquées côté serveur pour les rôles qui n'y ont pas droit.
        marginMillimes: showMargin ? stats.margin : null,
        todayMarginMillimes: showMargin ? stats.todayMargin : null,
        creditLimitMillimes: customer.creditLimitMillimes,
        alerts,
        nextVisitAt: next.at.toISOString(),
        nextVisitSource: next.source,
        nextVisitReason: next.reason,
        priority: insight?.priority ?? null,
        aiSummary: insight?.summary ?? null,
        aiComputedAt: insight?.computedAt ? insight.computedAt.toISOString() : null,
        health: (() => {
          const state = customerHealth({
            saleStatus: customer.saleStatus,
            alertNote: customer.alertNote,
            creditLimitMillimes: customer.creditLimitMillimes,
            paymentDays: customer.paymentDays,
            debts: openDocs.filter((doc) => doc.customerId === customer.id && !(doc.kind === "DELIVERY" && invoiced.has(doc.id))),
            now: now.getTime(),
          })
          return { level: state.level, title: state.title, lines: state.lines }
        })(),
      }
    }),
  )

  const stockPoints = catalog.locations
    .filter((location) => location.lat != null && location.lng != null)
    .map((location) => {
      const rows = stocks.filter((row) => row.locationId === location.id)
      return {
        id: location.id,
        name: location.name,
        kind: location.kind,
        lat: location.lat as number,
        lng: location.lng as number,
        skuCount: rows.filter((row) => row.onHand > 0).length,
        units: rows.reduce((sum, row) => sum + row.onHand, 0),
        // Valeur au prix de revient avec le droit « Prix d'achat », sinon au prix de vente.
        valueMillimes: rows.reduce((sum, row) => sum + valueOf(row.onHand, ctx.canSeeCosts ? row.product.costMillimes : row.product.sellMillimes, row.product), 0),
      }
    })

  // Dernière position connue de chaque vendeur aujourd'hui (au dernier pointage).
  const userName = new Map(users.map((user) => [user.id, user.name || user.email || "Vendeur"]))
  const sellers: Array<{ id: string; name: string; lat: number; lng: number; at: string; place: string; visits: number }> = []
  for (const stop of checkins) {
    const id = stop.tour.sellerUserId
    const existing = sellers.find((seller) => seller.id === id)
    if (existing) {
      existing.visits += 1
      continue
    }
    sellers.push({
      id,
      name: userName.get(id) || "Vendeur",
      lat: stop.checkInLat as number,
      lng: stop.checkInLng as number,
      at: (stop.visitedAt as Date).toISOString(),
      place: stop.label,
      visits: 1,
    })
  }

  const vanValue = stocks.filter((row) => row.location.kind === "VAN").reduce((sum, row) => sum + valueOf(row.onHand, row.product.costMillimes, row.product), 0)
  return {
    clients,
    stocks: stockPoints,
    sellers,
    showMargin,
    periodLabel: range.label,
    totals: {
      customers: catalog.customers.length,
      missingGps: catalog.customers.length - placed.length,
      turnover: [...byCustomer.values()].reduce((sum, row) => sum + row.ht, 0),
      due: [...byCustomer.values()].reduce((sum, row) => sum + row.due, 0),
      // Valeur au prix de revient : seulement avec le droit « Prix d'achat ».
      vanValue: ctx.canSeeCosts ? vanValue : null,
      vans: catalog.locations.filter((location) => location.kind === "VAN").length,
    },
  }
}

export async function loadPurchases() {
  return prisma.opsPurchase.findMany({
    include: { supplier: true, lines: { include: { product: true } } },
    orderBy: { createdAt: "desc" },
    take: 60,
  })
}

export async function loadExpenses(month = monthKey()) {
  return prisma.opsExpense.findMany({ where: { month }, orderBy: { createdAt: "desc" } })
}

export async function loadSourcingDocs(ctx: OpsContext) {
  return prisma.opsDocument.findMany({
    where: {
      activity: "SOURCING",
      ...(ctx.seeAllClients || ctx.canFinance ? {} : { sellerUserId: ctx.userId }),
    },
    include: { customer: true },
    orderBy: { createdAt: "desc" },
    take: 40,
  })
}

export async function loadLedger(month = monthKey()) {
  return prisma.opsLedgerLine.findMany({ where: { month }, orderBy: { createdAt: "asc" } })
}

export type TourFilters = {
  dateFrom?: string
  dateTo?: string
  sellerUserId?: string
  sellerKind?: string
  status?: string
}

export async function loadTourDesk(ctx: OpsContext, filters: TourFilters = {}) {
  const from = filters.dateFrom ? new Date(filters.dateFrom) : tnDayRange().from
  const to = filters.dateTo
    ? new Date(`${filters.dateTo}T23:59:59`)
    : new Date(from.getTime() + 86_400_000 * 14)

  // Encadrement : toute l'équipe et les filtres. Un vendeur : seulement lui-même, quoi qu'on mette dans l'adresse.
  const isLead = ctx.seeAllClients || ctx.canObjectives || ctx.role === "ADMIN"
  const sellerFilter = isLead ? filters.sellerUserId || undefined : ctx.userId

  let sellerIds: string[] | undefined
  if (filters.sellerKind && isLead) {
    const profiles = await prisma.opsSellerProfile.findMany({
      where: {
        kind: filters.sellerKind as "AMBULANT" | "SHOWROOM" | "SUPERVISEUR" | "AUTRE",
        active: true,
      },
      select: { userId: true },
    })
    sellerIds = profiles.map((p) => p.userId)
    if (sellerFilter) sellerIds = sellerIds.filter((id) => id === sellerFilter)
  }

  const tours = await prisma.opsTour.findMany({
    where: {
      date: { gte: from, lte: to },
      ...(filters.status ? { status: filters.status } : {}),
      ...(sellerIds
        ? { sellerUserId: { in: sellerIds.length ? sellerIds : ["__none__"] } }
        : sellerFilter
          ? { sellerUserId: sellerFilter }
          : {}),
    },
    include: {
      location: true,
      stops: {
        include: { customer: true },
        orderBy: { sort: "asc" },
      },
      documents: { select: { id: true, totalMillimes: true, paidMillimes: true } },
    },
    orderBy: { date: "desc" },
    take: 40,
  })

  const customers = await prisma.opsCustomer.findMany({
    where: {
      active: true,
      ...(ctx.seeAllClients || ctx.role === "ADMIN"
        ? {}
        : {
            ...customerScope(ctx, [{ openedByUserId: ctx.userId }]),
          }),
    },
    include: { zone: true },
    orderBy: { name: "asc" },
  })

  const sellers = await prisma.user.findMany({
    where: isLead ? { role: { in: ["ADMIN", "AGENT"] } } : { id: ctx.userId },
    select: { id: true, name: true, email: true },
    take: 80,
  })
  const profiles = await prisma.opsSellerProfile.findMany({ where: isLead ? {} : { userId: ctx.userId } })
  const profileMap = new Map(profiles.map((p) => [p.userId, p]))

  const today = tnDayRange()
  const todayTours = tours.filter((tour) => tour.date >= today.from && tour.date < today.to)
  const visitedToday = todayTours.reduce(
    (sum, tour) => sum + tour.stops.filter((stop) => stop.status === "VISITED").length,
    0,
  )
  const plannedToday = todayTours.reduce((sum, tour) => sum + tour.stops.length, 0)

  const monthStart = tnMonthRange(tnMonthKey()).from
  const pointsOpenedMonth = customers.filter(
    (c) => c.openedByUserId === ctx.userId && c.openedAt && c.openedAt >= monthStart,
  ).length
  const pointsOpenedTeamMonth = customers.filter((c) => c.openedAt && c.openedAt >= monthStart).length

  const stopsInRange = tours.flatMap((tour) =>
    tour.stops.map((stop) => ({
      ...stop,
      sellerUserId: tour.sellerUserId,
      tourDate: tour.date,
    })),
  )
  const visitedInRange = stopsInRange.filter((stop) => stop.status === "VISITED")
  const saleHits = visitedInRange.filter((stop) =>
    stop.outcome === "SALE" || stop.outcome === "ORDER" || stop.outcome === "COLLECTION",
  ).length
  const hitRateBp =
    visitedInRange.length > 0 ? Math.round((saleHits * 10_000) / visitedInRange.length) : 0

  const sellerStats = sellers.map((seller) => {
    const mine = customers.filter((c) => c.sellerUserId === seller.id || c.openedByUserId === seller.id)
    const ok = mine.filter((c) => {
      if (!c.lastVisitAt) return false
      const days = Math.floor((Date.now() - c.lastVisitAt.getTime()) / 86_400_000)
      return days < (c.visitEveryDays || 7)
    }).length
    const opened = customers.filter(
      (c) => c.openedByUserId === seller.id && c.openedAt && c.openedAt >= monthStart,
    ).length
    const visits = visitedInRange.filter((s) => s.sellerUserId === seller.id).length
    return {
      id: seller.id,
      label: profileMap.get(seller.id)?.label || seller.name || seller.email,
      kind: profileMap.get(seller.id)?.kind || "AMBULANT",
      portfolio: mine.length,
      coverageBp: mine.length ? Math.round((ok * 10_000) / mine.length) : 0,
      visits,
      openedMonth: opened,
    }
  }).filter((row) => row.portfolio > 0 || row.visits > 0 || row.openedMonth > 0)
    .sort((a, b) => b.visits - a.visits)

  return {
    tours,
    customers,
    sellers: sellers.map((seller) => ({
      ...seller,
      kind: profileMap.get(seller.id)?.kind || "AMBULANT",
      label: profileMap.get(seller.id)?.label || seller.name || seller.email,
    })),
    sellerStats,
    // Voitures pour une tournée : toutes pour l'encadrement, sinon celles permises au vendeur.
    locations: await prisma.opsLocation.findMany({
      where: { active: true, kind: "VAN", ...(ctx.seeAllStock || ctx.role === "ADMIN" ? {} : { id: { in: ctx.locationIds } }) },
      orderBy: { name: "asc" },
    }),
    isLead,
    kpis: {
      visitedToday,
      plannedToday,
      pointsOpenedMonth,
      pointsOpenedTeamMonth,
      tourCount: tours.length,
      visitsInRange: visitedInRange.length,
      plannedInRange: stopsInRange.length,
      hitRateBp,
    },
    filters: {
      dateFrom: from.toISOString().slice(0, 10),
      dateTo: to.toISOString().slice(0, 10),
      sellerUserId: filters.sellerUserId || "",
      sellerKind: filters.sellerKind || "",
      status: filters.status || "",
    },
  }
}
