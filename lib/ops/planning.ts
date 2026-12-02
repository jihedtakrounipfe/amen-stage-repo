import { prisma } from "@/lib/prisma"
import { canSeeCustomer } from "@/lib/ops/access"

/**
 * Planning des visites : la direction propose à chaque vendeur les clients à voir tel jour.
 * L'application l'aide : clients en retard de visite, clients qui n'achètent plus, créances échues, gros clients.
 */

const DAY = 86_400_000

/** Jour en heure de Tunis (AAAA-MM-JJ). */
export function tunisDay(date = new Date()) {
  return date.toLocaleDateString("fr-CA", { timeZone: "Africa/Tunis" })
}

/** Lundi → samedi de la semaine qui contient `day`. */
export function weekDays(day: string) {
  const base = new Date(`${day}T12:00:00Z`)
  const monday = new Date(base.getTime() - ((base.getUTCDay() + 6) % 7) * DAY)
  return Array.from({ length: 6 }, (_, index) => new Date(monday.getTime() + index * DAY).toISOString().slice(0, 10))
}

export type Suggestion = { customerId: string; name: string; place: string; reason: string; score: number; priority: "haute" | "normale" }

/** Score d'un client à voir ce jour-là (plus haut = plus urgent) et la raison, en clair. */
export function visitScore(input: { daysSinceVisit: number | null; visitEvery: number; daysSincePurchase: number | null; buyEvery: number | null; overdueDebt: number; revenue90: number }) {
  const reasons: string[] = []
  let score = 0
  const late = input.daysSinceVisit == null ? input.visitEvery : input.daysSinceVisit - input.visitEvery
  if (input.daysSinceVisit == null) {
    score += 30
    reasons.push("jamais visité")
  } else if (late >= 0) {
    score += 20 + Math.min(40, late * 3)
    reasons.push(`visite due depuis ${late} j`)
  }
  if (input.buyEvery && input.daysSincePurchase != null && input.daysSincePurchase > input.buyEvery * 2) {
    score += 25
    reasons.push(`n’achète plus depuis ${input.daysSincePurchase} j`)
  }
  if (input.overdueDebt > 0) {
    score += 20 + Math.min(30, Math.round(input.overdueDebt / 100_000))
    reasons.push(`créance échue ${Math.round(input.overdueDebt / 1000)} TND`)
  }
  if (input.revenue90 > 0) score += Math.min(25, Math.round(input.revenue90 / 200_000))
  return { score, reason: reasons.join(" · ") || "visite de suivi", priority: (score >= 60 ? "haute" : "normale") as "haute" | "normale" }
}

/** Clients que le vendeur peut voir, classés par urgence de visite pour `day`. */
export async function suggestVisits(sellerUserId: string, day: string, limit = 40): Promise<Suggestion[]> {
  const at = new Date(`${day}T12:00:00Z`).getTime()
  const zones = (await prisma.opsSellerZone.findMany({ where: { userId: sellerUserId }, select: { zoneId: true } }).catch(() => [])).map((row) => row.zoneId)
  const categories = (await prisma.opsUserCategory.findMany({ where: { userId: sellerUserId }, select: { category: true } }).catch(() => [])).map((row) => row.category)
  const customers = (
    await prisma.opsCustomer.findMany({
      where: { active: true, OR: [{ sellerUserId }, ...(zones.length ? [{ zoneId: { in: zones } }] : [])] },
      select: { id: true, name: true, sellerUserId: true, zoneId: true, category: true, delegation: true, city: true, visitEveryDays: true, lastVisitAt: true, paymentDays: true, zone: { select: { name: true } } },
    })
  ).filter((customer) => canSeeCustomer({ seeAll: false, sellerUserId, customerSellerUserId: customer.sellerUserId, customerZoneId: customer.zoneId, zoneIds: zones, categories, customerCategory: customer.category }))
  if (!customers.length) return []
  const docs = await prisma.opsDocument.findMany({
    where: { customerId: { in: customers.map((row) => row.id) }, status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] }, createdAt: { gte: new Date(at - 180 * DAY) } },
    select: { customerId: true, kind: true, sourceDocumentId: true, createdAt: true, htMillimes: true, totalMillimes: true, paidMillimes: true },
  })
  const planned = new Set((await prisma.opsVisitPlan.findMany({ where: { sellerUserId, day }, select: { customerId: true } })).map((row) => row.customerId))
  return customers
    .filter((customer) => !planned.has(customer.id))
    .map((customer) => {
      const mine = docs.filter((doc) => doc.customerId === customer.id && !(doc.kind === "INVOICE" && doc.sourceDocumentId)).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      const gaps = mine.slice(1).map((doc, index) => (doc.createdAt.getTime() - mine[index].createdAt.getTime()) / DAY)
      const overdue = mine
        .filter((doc) => doc.totalMillimes > doc.paidMillimes && at - doc.createdAt.getTime() > customer.paymentDays * DAY)
        .reduce((sum, doc) => sum + doc.totalMillimes - doc.paidMillimes, 0)
      const result = visitScore({
        daysSinceVisit: customer.lastVisitAt ? Math.floor((at - customer.lastVisitAt.getTime()) / DAY) : null,
        visitEvery: customer.visitEveryDays,
        daysSincePurchase: mine.length ? Math.floor((at - mine[mine.length - 1].createdAt.getTime()) / DAY) : null,
        buyEvery: gaps.length ? Math.round(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length) : null,
        overdueDebt: overdue,
        revenue90: mine.filter((doc) => doc.createdAt.getTime() >= at - 90 * DAY).reduce((sum, doc) => sum + doc.htMillimes, 0),
      })
      return { customerId: customer.id, name: customer.name, place: [customer.delegation || customer.city, customer.zone?.name].filter(Boolean).join(" · "), ...result }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}
