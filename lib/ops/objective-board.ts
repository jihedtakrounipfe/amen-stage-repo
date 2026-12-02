import { prisma } from "@/lib/prisma"
import type { OpsContext } from "@/lib/ops/context"
import { documentSign, isCopiedPayment } from "@/lib/ops/live"
import { elapsedDays, goalPace, goalRange, isMoneyMetric, type GoalPace } from "@/lib/ops/objectives"
import { objectiveMetric } from "@/lib/ops/labels"

export type GoalRow = {
  id: string
  key: string
  period: "MONTH" | "YEAR"
  metric: string
  metricLabel: string
  money: boolean
  target: number
  actual: number
  pace: GoalPace
  ownerKind: "seller" | "team" | "company"
  ownerName: string
  sellerUserId: string | null
  teamId: string | null
  productId: string | null
  productName: string | null
  note: string | null
  /** Réalisé cumulé jour par jour (mois) ou mois par mois (année). */
  series: number[]
  /** Cible cumulée attendue au même rythme (pour la courbe « rythme »). */
  expectedSeries: number[]
}

const DAY = 86_400_000

/**
 * Objectifs d'une période (« 2026-11 » ou « 2026 ») avec le réalisé, le rythme attendu,
 * ce qu'il reste à faire par jour et la courbe de progression.
 * Un vendeur sans droit « objectifs » ne voit que les siens et ceux de la société.
 */
export async function loadGoalBoard(ctx: OpsContext, key: string, options: { sellerUserId?: string; now?: Date } = {}) {
  const now = options.now ?? new Date()
  const range = goalRange(key)
  const elapsed = elapsedDays(range, now)
  const finished = now.getTime() >= range.to.getTime()

  const [objectives, employees, teams, users, products] = await Promise.all([
    prisma.opsObjective.findMany({
      where: {
        month: key,
        ...(options.sellerUserId ? { sellerUserId: options.sellerUserId } : {}),
        ...(!ctx.canObjectives && ctx.role !== "ADMIN" && !options.sellerUserId ? { OR: [{ sellerUserId: ctx.userId }, { sellerUserId: null, teamId: null }] } : {}),
      },
      orderBy: [{ sellerUserId: "asc" }, { metric: "asc" }],
    }),
    prisma.opsEmployee.findMany({ where: { active: true, userId: { not: null } }, select: { userId: true, teamId: true } }),
    prisma.opsTeam.findMany({ select: { id: true, name: true } }),
    prisma.user.findMany({ where: { role: { in: ["ADMIN", "AGENT"] } }, select: { id: true, name: true, email: true }, take: 300 }),
    prisma.opsProduct.findMany({ select: { id: true, name: true } }),
  ])
  if (!objectives.length) return { key, range, elapsed, rows: [] as GoalRow[] }

  const [docs, payments, stops, opened] = await Promise.all([
    prisma.opsDocument.findMany({
      where: { createdAt: { gte: range.from, lt: range.to }, status: { not: "CANCELLED" } },
      select: {
        kind: true,
        sellerUserId: true,
        customerId: true,
        sourceDocumentId: true,
        activity: true,
        htMillimes: true,
        createdAt: true,
        lines: { select: { productId: true, qty: true, unitHtMillimes: true, costMillimes: true } },
      },
    }),
    prisma.opsPayment.findMany({
      where: { paidAt: { gte: range.from, lt: range.to }, method: { notIn: ["CREDIT", "WITHHOLDING"] }, document: { status: { not: "CANCELLED" }, kind: { not: "AVOIR" } } },
      select: { amountMillimes: true, paidAt: true, document: { select: { sellerUserId: true, sourceDocumentId: true, createdAt: true, activity: true } } },
    }),
    prisma.opsTourStop.findMany({
      where: { status: "VISITED", visitedAt: { gte: range.from, lt: range.to } },
      select: { visitedAt: true, tour: { select: { sellerUserId: true } } },
    }),
    prisma.opsCustomer.findMany({
      where: { openedAt: { gte: range.from, lt: range.to } },
      select: { openedAt: true, openedByUserId: true, sellerUserId: true },
    }),
  ])

  // Les factures recopiées d'un BL ne comptent pas deux fois.
  const sales = docs.filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId))
  const realPayments = payments.filter((payment) => !isCopiedPayment(payment, payment.document))
  const membersOf = new Map<string, string[]>()
  for (const employee of employees) {
    if (!employee.teamId || !employee.userId) continue
    membersOf.set(employee.teamId, [...(membersOf.get(employee.teamId) ?? []), employee.userId])
  }
  const userName = new Map(users.map((user) => [user.id, user.name || user.email || "Vendeur"]))
  const teamName = new Map(teams.map((team) => [team.id, team.name]))
  const productName = new Map(products.map((product) => [product.id, product.name]))

  // Seaux de la courbe : un par jour (mois) ou par mois (année).
  const buckets = range.period === "YEAR" ? 12 : range.totalDays
  const bucketOf = (date: Date) => {
    if (range.period === "YEAR") return new Date(date.getTime() + 3_600_000).getUTCMonth()
    return Math.min(buckets - 1, Math.max(0, Math.floor((date.getTime() - range.from.getTime()) / DAY)))
  }
  const currentBucket = finished ? buckets - 1 : bucketOf(now)

  const rows: GoalRow[] = objectives.map((goal) => {
    const sellers = goal.sellerUserId ? [goal.sellerUserId] : goal.teamId ? membersOf.get(goal.teamId) ?? [] : null
    const mine = (userId: string | null | undefined) => !sellers || (userId ? sellers.includes(userId) : false)
    const activityOk = (activity: string | null | undefined) => !goal.activity || activity === goal.activity
    const perBucket = new Array<number>(buckets).fill(0)
    const add = (date: Date | null | undefined, value: number) => {
      if (!date) return
      perBucket[bucketOf(date)] += value
    }

    switch (goal.metric) {
      case "TURNOVER":
      case "MARGIN":
      case "QUANTITY":
        for (const doc of sales) {
          if (!mine(doc.sellerUserId) || !activityOk(doc.activity)) continue
          const sign = documentSign(doc.kind)
          if (goal.metric === "TURNOVER" && !goal.productId) {
            add(doc.createdAt, sign * doc.htMillimes)
            continue
          }
          for (const line of doc.lines) {
            if (goal.productId && line.productId !== goal.productId) continue
            const value =
              goal.metric === "QUANTITY"
                ? line.qty
                : goal.metric === "MARGIN"
                  ? line.qty * (line.unitHtMillimes - line.costMillimes)
                  : line.qty * line.unitHtMillimes
            add(doc.createdAt, sign * value)
          }
        }
        break
      case "COLLECTION":
        for (const payment of realPayments) {
          if (mine(payment.document.sellerUserId) && activityOk(payment.document.activity)) add(payment.paidAt, payment.amountMillimes)
        }
        break
      case "VISITS":
        for (const stop of stops) if (mine(stop.tour.sellerUserId)) add(stop.visitedAt, 1)
        break
      case "NEW_CUSTOMERS":
        for (const customer of opened) if (mine(customer.openedByUserId ?? customer.sellerUserId)) add(customer.openedAt, 1)
        break
      case "ACTIVE_CUSTOMERS": {
        const first = new Map<string, Date>()
        for (const doc of sales) {
          if (!doc.customerId || doc.kind === "AVOIR" || !mine(doc.sellerUserId) || !activityOk(doc.activity)) continue
          if (goal.productId && !doc.lines.some((line) => line.productId === goal.productId)) continue
          const seen = first.get(doc.customerId)
          if (!seen || doc.createdAt < seen) first.set(doc.customerId, doc.createdAt)
        }
        for (const date of first.values()) add(date, 1)
        break
      }
    }

    const money = isMoneyMetric(goal.metric)
    const target = money ? goal.targetMillimes : goal.targetCount
    const series: number[] = []
    let running = 0
    for (let index = 0; index <= currentBucket; index += 1) {
      running += perBucket[index]
      series.push(running)
    }
    const actual = perBucket.reduce((sum, value) => sum + value, 0)
    const expectedSeries = Array.from({ length: buckets }, (_, index) => Math.round((target * (index + 1)) / buckets))
    const ownerKind = goal.sellerUserId ? "seller" : goal.teamId ? "team" : "company"
    return {
      id: goal.id,
      key,
      period: range.period,
      metric: goal.metric,
      metricLabel: objectiveMetric(goal.metric),
      money,
      target,
      actual,
      pace: goalPace(target, actual, elapsed, range.totalDays, finished),
      ownerKind,
      ownerName:
        ownerKind === "seller"
          ? userName.get(goal.sellerUserId as string) || "Vendeur"
          : ownerKind === "team"
            ? `Équipe ${teamName.get(goal.teamId as string) || ""}`.trim()
            : "Toute l’équipe commerciale",
      sellerUserId: goal.sellerUserId,
      teamId: goal.teamId,
      productId: goal.productId,
      productName: goal.productId ? productName.get(goal.productId) ?? "Article supprimé" : null,
      note: goal.note,
      series,
      expectedSeries,
    }
  })

  return { key, range, elapsed, rows: ctx.canSeeMargins ? rows : rows.filter((row) => row.metric !== "MARGIN") }
}
