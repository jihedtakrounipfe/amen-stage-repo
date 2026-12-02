/** Couverture terrain & fréquences de visite (Tunisie — gros / ambulants). */

export type CoverageCustomer = {
  id: string
  name: string
  city: string | null
  category: string
  visitEveryDays: number
  lastVisitAt: Date | null
  sellerUserId: string | null
  openedAt: Date | null
  openedByUserId: string | null
}

export function daysSince(date: Date | null, now = new Date()) {
  if (!date) return null
  return Math.floor((now.getTime() - date.getTime()) / 86_400_000)
}

export function visitStatus(customer: CoverageCustomer, now = new Date()) {
  const every = Math.max(1, customer.visitEveryDays || 7)
  const since = daysSince(customer.lastVisitAt, now)
  if (since == null) {
    return { label: "Jamais visité", tone: "danger" as const, overdueDays: every, due: true, progressBp: 0 }
  }
  const overdueDays = since - every
  if (overdueDays > 0) {
    return {
      label: `En retard ${overdueDays} j`,
      tone: "danger" as const,
      overdueDays,
      due: true,
      progressBp: Math.min(20_000, Math.round((since * 10_000) / every)),
    }
  }
  const remaining = every - since
  return {
    label: remaining <= 1 ? "À faire demain" : `OK · dans ${remaining} j`,
    tone: remaining <= 1 ? ("warn" as const) : ("good" as const),
    overdueDays: 0,
    due: remaining <= 0,
    progressBp: Math.round((since * 10_000) / every),
  }
}

export function coverageSummary(customers: CoverageCustomer[], now = new Date()) {
  let due = 0
  let overdue = 0
  let never = 0
  let ok = 0
  for (const customer of customers) {
    const status = visitStatus(customer, now)
    if (!customer.lastVisitAt) never += 1
    else if (status.overdueDays > 0) overdue += 1
    else if (status.due) due += 1
    else ok += 1
  }
  const total = customers.length || 1
  return {
    total: customers.length,
    due,
    overdue,
    never,
    ok,
    coverageBp: Math.round((ok * 10_000) / total),
    pressureBp: Math.round(((due + overdue + never) * 10_000) / total),
  }
}

export function monthPointsOpened(
  customers: Array<{ openedAt: Date | null; openedByUserId: string | null }>,
  userId: string,
  month = new Date(),
) {
  const y = month.getFullYear()
  const m = month.getMonth()
  return customers.filter((customer) => {
    if (customer.openedByUserId !== userId || !customer.openedAt) return false
    return customer.openedAt.getFullYear() === y && customer.openedAt.getMonth() === m
  }).length
}
