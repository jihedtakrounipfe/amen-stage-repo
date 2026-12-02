import { customerScope } from "@/lib/ops/access"
import { prisma } from "@/lib/prisma"
import { invoicedDeliveryRows } from "@/lib/ops/invoiced"
import { periodRange, type PeriodKey } from "@/lib/ops/periods"
import type { OpsContext } from "@/lib/ops/context"
import { coverageSummary } from "@/lib/ops/coverage"
import { objectivePace } from "@/lib/ops/objectives"
import { draftPayslip } from "@/lib/ops/payroll"
import { asPayroll, getOpsSettings } from "@/lib/ops/service"
import {
  dailyFixedCost,
  documentMargin,
  documentSign,
  isCopiedPayment,
  liveNet,
  rateBp,
  tnCalendar,
  tnDayLabel,
  tnDayRange,
  tnMonthKey,
  tnMonthRange,
} from "@/lib/ops/live"
import { valueOf } from "@/lib/ops/packaging"

type Metric = "TURNOVER" | "MARGIN" | "COLLECTION"

/**
 * Tableau de bord du gérant : chiffres du jour et du mois, marges, stock (dépôt et voitures),
 * argent chez les vendeurs, crédits clients, couverture et activité de chaque vendeur.
 * Un vendeur sans droit « tous clients » / finance ne voit que ses propres chiffres.
 */
export async function loadLiveDashboard(ctx: OpsContext, options: { sellerUserId?: string; period?: PeriodKey } = {}) {
  const now = new Date()
  const today = tnDayRange(now)
  const month = tnMonthKey(now)
  const { from: monthFrom, to: monthTo, daysInMonth } = tnMonthRange(month)
  const dayOfMonth = tnCalendar(now).day

  const seeAll = ctx.seeAllClients || ctx.canFinance || ctx.role === "ADMIN"
  const sellerScope = seeAll ? options.sellerUserId || null : ctx.userId
  const docSeller = sellerScope ? { sellerUserId: sellerScope } : {}
  const showNet = ctx.canSeeNet

  const [monthDocs, todayPayments, cashMoves, openDocs, invoicedBl, stocks, tours, customers, objectives, users, settings, payslips, employees, expenses] =
    await Promise.all([
      prisma.opsDocument.findMany({
        where: { createdAt: { gte: monthFrom, lt: monthTo }, status: { not: "CANCELLED" }, ...docSeller },
        select: {
          id: true,
          kind: true,
          sellerUserId: true,
          sourceDocumentId: true,
          createdAt: true,
          htMillimes: true,
          lines: { select: { qty: true, unitHtMillimes: true, costMillimes: true } },
        },
      }),
      prisma.opsPayment.findMany({
        where: {
          paidAt: { gte: today.from, lt: today.to },
          method: { notIn: ["CREDIT", "WITHHOLDING"] },
          document: { status: { not: "CANCELLED" }, kind: { not: "AVOIR" }, ...docSeller },
        },
        select: {
          method: true,
          amountMillimes: true,
          paidAt: true,
          document: { select: { sellerUserId: true, sourceDocumentId: true, createdAt: true } },
        },
      }),
      prisma.opsCashMove.findMany({
        where: { createdAt: { gte: today.from, lt: today.to }, cancelledAt: null, ...(sellerScope ? { sellerUserId: sellerScope } : {}) },
        select: { kind: true, amountMillimes: true, sellerUserId: true },
      }),
      prisma.opsDocument.findMany({
        where: {
          status: { in: ["CONFIRMED", "PARTIAL"] },
          kind: { not: "AVOIR" },
          ...docSeller,
        },
        select: { id: true, kind: true, totalMillimes: true, paidMillimes: true, dueDate: true },
      }),
      invoicedDeliveryRows(),
      prisma.opsStock.findMany({
        where: { onHand: { gt: 0 }, location: { active: true }, ...(ctx.seeAllStock ? {} : { locationId: { in: ctx.locationIds.length ? ctx.locationIds : ["__none__"] } }) },
        select: {
          onHand: true,
          product: { select: { costMillimes: true, sellMillimes: true, unitsPerCarton: true } },
          location: { select: { id: true, name: true, kind: true, plate: true, sellerUserId: true } },
        },
      }),
      prisma.opsTour.findMany({
        where: { date: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" }, ...(sellerScope ? { sellerUserId: sellerScope } : {}) },
        select: {
          sellerUserId: true,
          status: true,
          startedAt: true,
          stops: { select: { status: true, visitedAt: true } },
        },
      }),
      prisma.opsCustomer.findMany({
        where: {
          active: true,
          ...(sellerScope
            ? seeAll
              ? { sellerUserId: sellerScope }
              : customerScope(ctx)
            : {}),
        },
        select: {
          id: true,
          name: true,
          city: true,
          category: true,
          visitEveryDays: true,
          lastVisitAt: true,
          sellerUserId: true,
          openedAt: true,
          openedByUserId: true,
        },
      }),
      prisma.opsObjective.findMany({ where: { month, productId: null, metric: { in: ["TURNOVER", "MARGIN", "COLLECTION"] } } }),
      prisma.user.findMany({
        where: { role: { in: ["ADMIN", "AGENT"] } },
        select: { id: true, name: true, email: true },
        take: 200,
      }),
      showNet ? getOpsSettings() : Promise.resolve(null),
      showNet ? prisma.opsPayslip.findMany({ where: { month }, select: { grossMillimes: true, employerMillimes: true } }) : Promise.resolve([]),
      showNet
        ? prisma.opsEmployee.findMany({ where: { active: true, leftAt: null, contract: { not: "EXTRA" } }, select: { baseMillimes: true } })
        : Promise.resolve([]),
      showNet ? prisma.opsExpense.findMany({ where: { month }, select: { amountMillimes: true } }) : Promise.resolve([]),
    ])

  // Une facture établie depuis un BL reprend une vente déjà comptée sur le BL.
  const sales = monthDocs.filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId))
  const isToday = (date: Date) => date >= today.from && date < today.to

  const totals = (rows: typeof sales) =>
    rows.reduce(
      (acc, doc) => {
        acc.ht += documentSign(doc.kind) * doc.htMillimes
        acc.gross += documentMargin(doc)
        if (doc.kind !== "AVOIR") acc.count += 1
        return acc
      },
      { ht: 0, gross: 0, count: 0 },
    )
  const monthTotals = totals(sales)
  const todayTotals = totals(sales.filter((doc) => isToday(doc.createdAt)))

  // Encaissements du jour (hors paiements recopiés lors de la facturation d'un BL).
  const realPayments = todayPayments.filter((payment) => !isCopiedPayment(payment, payment.document))
  const collectedToday = realPayments.reduce((sum, payment) => sum + payment.amountMillimes, 0)

  // Argent liquide détenu par chaque vendeur aujourd'hui : fonds de caisse + ventes en espèces − versements.
  const pocket = new Map<string, number>()
  const addPocket = (sellerId: string | null, amount: number) => {
    if (!sellerId) return
    pocket.set(sellerId, (pocket.get(sellerId) ?? 0) + amount)
  }
  for (const payment of realPayments) {
    if (payment.method === "CASH") addPocket(payment.document.sellerUserId, payment.amountMillimes)
  }
  for (const move of cashMoves) {
    if (move.kind === "FLOAT") addPocket(move.sellerUserId, move.amountMillimes)
    if (move.kind === "REMITTANCE" || move.kind === "PETTY" || move.kind === "SHORTAGE") addPocket(move.sellerUserId, -move.amountMillimes)
    if (move.kind === "SURPLUS") addPocket(move.sellerUserId, move.amountMillimes)
  }
  const cashWithSellers = [...pocket.values()].reduce((sum, value) => sum + Math.max(0, value), 0)

  // Crédits clients : on suit la facture plutôt que le BL quand le BL a été facturé.
  const invoicedIds = new Set(invoicedBl.map((row) => row.sourceDocumentId))
  const debts = openDocs.filter((doc) => !(doc.kind === "DELIVERY" && invoicedIds.has(doc.id)))
  let outstanding = 0
  let overdue = 0
  let overdueCount = 0
  for (const doc of debts) {
    const left = Math.max(0, doc.totalMillimes - doc.paidMillimes)
    outstanding += left
    if (left > 0 && doc.dueDate && doc.dueDate < now) {
      overdue += left
      overdueCount += 1
    }
  }

  // Stock valorisé au coût moyen (et au prix de vente pour la valeur potentielle).
  const byLocation = new Map<
    string,
    { id: string; name: string; kind: string; plate: string | null; sellerUserId: string | null; cost: number; sale: number; units: number }
  >()
  for (const row of stocks) {
    const loc = row.location
    const current =
      byLocation.get(loc.id) ??
      { id: loc.id, name: loc.name, kind: loc.kind, plate: loc.plate, sellerUserId: loc.sellerUserId, cost: 0, sale: 0, units: 0 }
    current.cost += valueOf(row.onHand, ctx.canSeeCosts ? row.product.costMillimes : row.product.sellMillimes, row.product)
    current.sale += valueOf(row.onHand, row.product.sellMillimes, row.product)
    current.units += row.onHand
    byLocation.set(loc.id, current)
  }
  const locations = [...byLocation.values()]
  const depots = locations.filter((loc) => loc.kind !== "VAN")
  const vans = locations.filter((loc) => loc.kind === "VAN").sort((a, b) => b.cost - a.cost)
  const sumOf = (rows: typeof locations, key: "cost" | "sale") => rows.reduce((sum, row) => sum + row[key], 0)
  const stock = {
    depotCost: sumOf(depots, "cost"),
    depotSale: sumOf(depots, "sale"),
    vanCost: sumOf(vans, "cost"),
    vanSale: sumOf(vans, "sale"),
    depots: depots.sort((a, b) => b.cost - a.cost),
    vans,
  }

  // Marge nette au fil du mois.
  let net: null | ReturnType<typeof liveNet> & { payrollMonth: number; expenses: number; dailyFixed: number; payrollEstimated: boolean } = null
  if (showNet && settings) {
    const payrollEstimated = payslips.length === 0
    const payrollMonth = payrollEstimated
      ? employees.reduce((sum, employee) => {
          const slip = draftPayslip(employee.baseMillimes, 0, asPayroll(settings.payrollConfig))
          return sum + slip.grossMillimes + slip.employerMillimes
        }, 0)
      : payslips.reduce((sum, slip) => sum + slip.grossMillimes + slip.employerMillimes, 0)
    const expenseTotal = expenses.reduce((sum, row) => sum + row.amountMillimes, 0)
    net = {
      ...liveNet({ grossMillimes: monthTotals.gross, payrollMonthMillimes: payrollMonth, expensesMillimes: expenseTotal, dayOfMonth, daysInMonth }),
      payrollMonth,
      expenses: expenseTotal,
      dailyFixed: dailyFixedCost(payrollMonth, expenseTotal, daysInMonth),
      payrollEstimated,
    }
  }

  // Objectifs : société (ou somme des objectifs vendeurs si aucun objectif société).
  const achieved: Record<Metric, number> = {
    TURNOVER: monthTotals.ht,
    MARGIN: monthTotals.gross,
    COLLECTION: 0,
  }
  const scopedGoals = sellerScope
    ? objectives.filter((goal) => goal.sellerUserId === sellerScope)
    : objectives.filter((goal) => !goal.activity)
  const goalFor = (metric: Metric) => {
    const company = scopedGoals.filter((goal) => goal.metric === metric && !goal.sellerUserId && !goal.teamId)
    const rows = company.length ? company : scopedGoals.filter((goal) => goal.metric === metric && (sellerScope || goal.sellerUserId))
    const target = rows.reduce((sum, goal) => sum + goal.targetMillimes, 0)
    if (target <= 0) return null
    const pace = objectivePace(target, achieved[metric], dayOfMonth, daysInMonth)
    const remainingDays = Math.max(1, daysInMonth - dayOfMonth + 1)
    return {
      target,
      achieved: achieved[metric],
      ...pace,
      perDayNeeded: Math.max(0, Math.round((target - achieved[metric]) / remainingDays)),
    }
  }
  const goals = { turnover: goalFor("TURNOVER"), margin: goalFor("MARGIN") }

  // Courbe du mois : CA et marge brute par jour (heure de Tunis).
  const byDayMap = new Map<string, { ht: number; gross: number }>()
  for (let day = 1; day <= dayOfMonth; day += 1) byDayMap.set(String(day).padStart(2, "0"), { ht: 0, gross: 0 })
  for (const doc of sales) {
    const key = tnDayLabel(doc.createdAt)
    const current = byDayMap.get(key) ?? { ht: 0, gross: 0 }
    current.ht += documentSign(doc.kind) * doc.htMillimes
    current.gross += documentMargin(doc)
    byDayMap.set(key, current)
  }
  const byDay = [...byDayMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, row]) => ({ day, ...row }))

  // Activité de chaque vendeur aujourd'hui.
  const userName = new Map(users.map((user) => [user.id, user.name || user.email || "Vendeur"]))
  const sellerIds = new Set<string>()
  for (const doc of sales) if (isToday(doc.createdAt)) sellerIds.add(doc.sellerUserId)
  for (const tour of tours) sellerIds.add(tour.sellerUserId)
  for (const id of pocket.keys()) sellerIds.add(id)
  for (const van of vans) if (van.sellerUserId) sellerIds.add(van.sellerUserId)
  if (sellerScope) {
    for (const id of [...sellerIds]) if (id !== sellerScope) sellerIds.delete(id)
  }
  const sellers = [...sellerIds]
    .map((id) => {
      const docs = sales.filter((doc) => doc.sellerUserId === id && isToday(doc.createdAt))
      const own = totals(docs)
      const sellerTours = tours.filter((tour) => tour.sellerUserId === id)
      const stops = sellerTours.flatMap((tour) => tour.stops)
      const visited = stops.filter((stop) => stop.status === "VISITED").length
      const lastTimes = [
        ...docs.map((doc) => doc.createdAt.getTime()),
        ...stops.map((stop) => stop.visitedAt?.getTime() ?? 0),
      ].filter(Boolean)
      const van = vans.find((row) => row.sellerUserId === id)
      const monthHt = sales.filter((doc) => doc.sellerUserId === id).reduce((sum, doc) => sum + documentSign(doc.kind) * doc.htMillimes, 0)
      const sellerGoal = objectives
        .filter((goal) => goal.sellerUserId === id && goal.metric === "TURNOVER")
        .reduce((sum, goal) => sum + goal.targetMillimes, 0)
      return {
        id,
        name: userName.get(id) || "Vendeur",
        ht: own.ht,
        gross: own.gross,
        sales: own.count,
        visited,
        planned: stops.length,
        tourStatus: sellerTours[0]?.status ?? null,
        cash: Math.max(0, pocket.get(id) ?? 0),
        vanName: van ? `${van.name}${van.plate ? ` · ${van.plate}` : ""}` : null,
        vanCost: van?.cost ?? 0,
        lastActivity: lastTimes.length ? new Date(Math.max(...lastTimes)) : null,
        monthHt,
        monthGoalBp: sellerGoal > 0 ? rateBp(monthHt, sellerGoal) : null,
      }
    })
    .sort((a, b) => b.ht - a.ht || b.monthHt - a.monthHt)

  // Couverture de la clientèle.
  const coverage = coverageSummary(customers, now)
  const boughtThisMonth = new Set(
    (
      await prisma.opsDocument.findMany({
        where: {
          createdAt: { gte: monthFrom, lt: monthTo },
          status: { not: "CANCELLED" },
          kind: { not: "AVOIR" },
          customerId: { in: customers.map((customer) => customer.id) },
        },
        select: { customerId: true },
        distinct: ["customerId"],
      })
    ).map((row) => row.customerId),
  )

  // Période choisie en haut du tableau de bord (aujourd'hui par défaut).
  const periodKey: PeriodKey = options.period ?? "jour"
  const chosen = periodRange(periodKey, now)
  let periodTotals = todayTotals
  let periodCollected = collectedToday
  if (periodKey !== "jour") {
    const createdAt = chosen.from ? { gte: chosen.from, lt: chosen.to } : { lt: chosen.to }
    const [periodDocs, periodPayments] = await Promise.all([
      periodKey === "mois"
        ? Promise.resolve(monthDocs)
        : prisma.opsDocument.findMany({
            where: { createdAt, status: { not: "CANCELLED" }, ...docSeller },
            select: { kind: true, sourceDocumentId: true, htMillimes: true, lines: { select: { qty: true, unitHtMillimes: true, costMillimes: true } } },
          }),
      prisma.opsPayment.findMany({
        where: {
          paidAt: chosen.from ? { gte: chosen.from, lt: chosen.to } : { lt: chosen.to },
          method: { notIn: ["CREDIT", "WITHHOLDING"] },
          document: { status: { not: "CANCELLED" }, kind: { not: "AVOIR" }, ...docSeller },
        },
        select: { amountMillimes: true, paidAt: true, document: { select: { sourceDocumentId: true, createdAt: true } } },
      }),
    ])
    periodTotals = totals(periodDocs.filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId)) as typeof sales)
    periodCollected = periodPayments.filter((payment) => !isCopiedPayment(payment, payment.document)).reduce((sum, payment) => sum + payment.amountMillimes, 0)
  }
  const periodNet = !net ? null : periodKey === "jour" ? todayTotals.gross - net.dailyFixed : periodKey === "mois" ? net.netMillimes : null

  return {
    now,
    month,
    period: {
      key: periodKey,
      label: chosen.label,
      ht: periodTotals.ht,
      gross: periodTotals.gross,
      grossRateBp: rateBp(periodTotals.gross, periodTotals.ht),
      count: periodTotals.count,
      collected: periodCollected,
      net: periodNet,
    },
    dayOfMonth,
    daysInMonth,
    scope: { seeAll, sellerUserId: sellerScope },
    sellerOptions: seeAll ? users.map((user) => ({ id: user.id, label: user.name || user.email || user.id })) : [],
    today: {
      ht: todayTotals.ht,
      gross: todayTotals.gross,
      grossRateBp: rateBp(todayTotals.gross, todayTotals.ht),
      count: todayTotals.count,
      collected: collectedToday,
      net: net ? todayTotals.gross - net.dailyFixed : null,
    },
    monthTotals: {
      ht: monthTotals.ht,
      gross: monthTotals.gross,
      grossRateBp: rateBp(monthTotals.gross, monthTotals.ht),
      count: monthTotals.count,
    },
    net,
    goals,
    stock,
    cashWithSellers,
    credit: { outstanding, overdue, overdueCount },
    coverage: {
      ...coverage,
      buyers: boughtThisMonth.size,
      numericBp: rateBp(boughtThisMonth.size, customers.length),
    },
    sellers,
    byDay,
  }
}

export type LiveDashboard = Awaited<ReturnType<typeof loadLiveDashboard>>
