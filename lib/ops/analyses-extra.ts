import { prisma } from "@/lib/prisma"
import { invoicedDeliveryRows } from "@/lib/ops/invoiced"
import { draftPayslip } from "@/lib/ops/payroll"
import { asPayroll, getOpsSettings } from "@/lib/ops/service"
import { valueOf } from "@/lib/ops/packaging"

/**
 * Compléments de la page Analyses : crédits clients, chiffres par voiture, marge nette de la période.
 * Montants en millimes.
 */

const DAY = 86_400_000

/** Tranche d'ancienneté d'une créance (jours depuis la vente). */
export function ageBucket(days: number) {
  if (days <= 30) return "0-30"
  if (days <= 60) return "31-60"
  if (days <= 90) return "61-90"
  return "90+"
}

/** Charges d'une période : salaires au prorata des jours, frais des mois couverts au prorata. */
export function periodShare(monthKey: string, from: Date, to: Date) {
  const [year, month] = monthKey.split("-").map(Number)
  const start = new Date(year, month - 1, 1)
  const end = new Date(year, month, 1)
  const overlap = Math.max(0, Math.min(end.getTime(), to.getTime()) - Math.max(start.getTime(), from.getTime()))
  return overlap / (end.getTime() - start.getTime())
}

export async function creditInsights(options: { sellerUserId?: string | null } = {}) {
  const now = Date.now()
  const [docs, invoiced, customers, payments] = await Promise.all([
    prisma.opsDocument.findMany({
      where: { status: { in: ["CONFIRMED", "PARTIAL"] }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] }, ...(options.sellerUserId ? { sellerUserId: options.sellerUserId } : {}) },
      select: { id: true, kind: true, customerId: true, sellerUserId: true, totalMillimes: true, paidMillimes: true, createdAt: true, dueDate: true },
    }),
    invoicedDeliveryRows(),
    prisma.opsCustomer.findMany({ select: { id: true, name: true, paymentDays: true, creditLimitMillimes: true, delegation: true, city: true } }),
    prisma.opsPayment.findMany({
      where: { paidAt: { gte: new Date(now - 90 * DAY) }, method: { notIn: ["CREDIT"] }, document: { status: { not: "CANCELLED" } } },
      select: { amountMillimes: true, paidAt: true, document: { select: { customerId: true } } },
    }),
  ])
  const billed = new Set(invoiced.map((row) => row.sourceDocumentId))
  const open = docs.filter((doc) => !(doc.kind === "DELIVERY" && billed.has(doc.id)) && doc.totalMillimes > doc.paidMillimes)
  const customerById = new Map(customers.map((row) => [row.id, row]))
  const buckets: Record<string, number> = { "0-30": 0, "31-60": 0, "61-90": 0, "90+": 0 }
  const byCustomer = new Map<string, { open: number; late: number; oldest: number }>()
  const bySeller = new Map<string, { open: number; late: number; customers: Set<string> }>()
  let total = 0
  let late = 0
  for (const doc of open) {
    const rest = doc.totalMillimes - doc.paidMillimes
    const age = Math.floor((now - doc.createdAt.getTime()) / DAY)
    const customer = customerById.get(doc.customerId ?? "")
    const due = doc.dueDate?.getTime() ?? doc.createdAt.getTime() + (customer?.paymentDays ?? 7) * DAY
    const isLate = due < now
    total += rest
    if (isLate) late += rest
    buckets[ageBucket(age)] += rest
    if (doc.customerId) {
      const row = byCustomer.get(doc.customerId) ?? { open: 0, late: 0, oldest: 0 }
      row.open += rest
      if (isLate) row.late += rest
      row.oldest = Math.max(row.oldest, age)
      byCustomer.set(doc.customerId, row)
    }
    const seller = bySeller.get(doc.sellerUserId) ?? { open: 0, late: 0, customers: new Set<string>() }
    seller.open += rest
    if (isLate) seller.late += rest
    if (doc.customerId) seller.customers.add(doc.customerId)
    bySeller.set(doc.sellerUserId, seller)
  }
  const lastPayment = new Map<string, Date>()
  for (const payment of payments) {
    const id = payment.document.customerId
    if (id && (!lastPayment.get(id) || payment.paidAt > (lastPayment.get(id) as Date))) lastPayment.set(id, payment.paidAt)
  }
  // Délai moyen d'encaissement (approché) : encours ÷ ventes TTC moyennes par jour sur 90 jours.
  const sales90 = await prisma.opsDocument.aggregate({
    where: { createdAt: { gte: new Date(now - 90 * DAY) }, status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] }, NOT: { kind: "INVOICE", sourceDocumentId: { not: null } }, ...(options.sellerUserId ? { sellerUserId: options.sellerUserId } : {}) },
    _sum: { totalMillimes: true },
  })
  const daily = (sales90._sum.totalMillimes ?? 0) / 90
  const users = await prisma.user.findMany({ where: { id: { in: [...bySeller.keys()] } }, select: { id: true, name: true, email: true } })
  return {
    total,
    late,
    lateBp: total > 0 ? Math.round((late * 10_000) / total) : 0,
    customers: byCustomer.size,
    dsoDays: daily > 0 ? Math.round(total / daily) : null,
    buckets,
    top: [...byCustomer]
      .sort((a, b) => b[1].late - a[1].late || b[1].open - a[1].open)
      .slice(0, 10)
      .map(([id, row]) => {
        const customer = customerById.get(id)
        return {
          id,
          name: customer?.name ?? "Client",
          place: customer?.delegation || customer?.city || null,
          open: row.open,
          late: row.late,
          oldestDays: row.oldest,
          limit: customer?.creditLimitMillimes ?? 0,
          overLimit: Boolean(customer?.creditLimitMillimes && row.open > customer.creditLimitMillimes),
          lastPaymentDays: lastPayment.get(id) ? Math.floor((now - (lastPayment.get(id) as Date).getTime()) / DAY) : null,
        }
      }),
    sellers: [...bySeller]
      .map(([id, row]) => ({ id, name: users.find((user) => user.id === id)?.name || users.find((user) => user.id === id)?.email || "Vendeur", open: row.open, late: row.late, customers: row.customers.size }))
      .sort((a, b) => b.late - a.late || b.open - a.open),
  }
}

/** Chiffres par voiture sur la période : ventes, marge, clients, kilomètres, stock à bord, manquants. */
export async function vanInsights(from: Date, to: Date) {
  const vans = await prisma.opsLocation.findMany({ where: { kind: "VAN" }, select: { id: true, name: true, plate: true, active: true, sellerUserId: true }, orderBy: { name: "asc" } })
  if (!vans.length) return []
  const ids = vans.map((van) => van.id)
  const months: string[] = []
  for (let cursor = new Date(from.getFullYear(), from.getMonth(), 1); cursor < to; cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)) {
    months.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`)
  }
  const charges = await prisma.opsExpense
    .findMany({ where: { locationId: { in: ids }, month: { in: months } }, select: { locationId: true, month: true, amountMillimes: true } })
    .catch(() => [] as Array<{ locationId: string | null; month: string; amountMillimes: number }>)
  const [docs, tours, stocks, missing, users] = await Promise.all([
    prisma.opsDocument.findMany({
      where: { locationId: { in: ids }, createdAt: { gte: from, lt: to }, status: { not: "CANCELLED" }, NOT: { kind: "INVOICE", sourceDocumentId: { not: null } } },
      select: { locationId: true, kind: true, customerId: true, htMillimes: true, lines: { select: { qty: true, unitHtMillimes: true, costMillimes: true } } },
    }),
    prisma.opsTour.findMany({ where: { locationId: { in: ids }, date: { gte: from, lt: to } }, select: { locationId: true, startKm: true, endKm: true, date: true } }),
    prisma.opsStock.findMany({ where: { locationId: { in: ids } }, select: { locationId: true, onHand: true, product: { select: { costMillimes: true, unitsPerCarton: true, unitPremiumBp: true, unitSale: true } } } }),
    prisma.opsSortieLine.findMany({
      where: { qtyMissing: { gt: 0 }, sortie: { vanId: { in: ids }, closedAt: { gte: from, lt: to } } },
      select: { qtyMissing: true, sortie: { select: { vanId: true } }, product: { select: { costMillimes: true, unitsPerCarton: true } } },
    }),
    prisma.user.findMany({ where: { id: { in: vans.map((van) => van.sellerUserId).filter((id): id is string => Boolean(id)) } }, select: { id: true, name: true, email: true } }),
  ])
  return vans.map((van) => {
    const mine = docs.filter((doc) => doc.locationId === van.id)
    const sign = (kind: string) => (kind === "AVOIR" ? -1 : 1)
    const ht = mine.reduce((sum, doc) => sum + sign(doc.kind) * doc.htMillimes, 0)
    const gross = mine.reduce((sum, doc) => sum + sign(doc.kind) * doc.lines.reduce((s, line) => s + line.qty * (line.unitHtMillimes - line.costMillimes), 0), 0)
    const sales = mine.filter((doc) => doc.kind !== "AVOIR")
    const km = tours.filter((tour) => tour.locationId === van.id && tour.startKm != null && tour.endKm != null).reduce((sum, tour) => sum + Math.max(0, (tour.endKm ?? 0) - (tour.startKm ?? 0)), 0)
    const days = new Set(tours.filter((tour) => tour.locationId === van.id).map((tour) => tour.date.toISOString().slice(0, 10))).size
    const seller = users.find((user) => user.id === van.sellerUserId)
    const vanCharges = charges.filter((row) => row.locationId === van.id).reduce((sum, row) => sum + Math.round(row.amountMillimes * periodShare(row.month, from, to)), 0)
    return {
      id: van.id,
      name: van.name,
      plate: van.plate,
      active: van.active,
      seller: seller?.name || seller?.email || null,
      ht,
      gross,
      marginBp: ht > 0 ? Math.round((gross * 10_000) / ht) : 0,
      /** Carburant, papiers, entretien rattachés à la voiture (au prorata des mois de la période). */
      charges: vanCharges,
      afterCharges: gross - vanCharges,
      sales: sales.length,
      basket: sales.length ? Math.round(ht / sales.length) : 0,
      customers: new Set(sales.map((doc) => doc.customerId).filter(Boolean)).size,
      days,
      km,
      htPer100Km: km > 0 ? Math.round((ht * 100) / km) : null,
      stockValue: stocks.filter((row) => row.locationId === van.id).reduce((sum, row) => sum + valueOf(row.onHand, row.product.costMillimes, row.product), 0),
      missingValue: missing
        .filter((row) => row.sortie.vanId === van.id)
        .reduce((sum, row) => sum + Math.round((row.qtyMissing * row.product.costMillimes) / Math.max(1, row.product.unitsPerCarton)), 0),
    }
  })
}

/** Marge nette de la période : marge brute − salaires (au prorata) − frais saisis (au prorata des mois couverts). */
export async function periodNet(grossMillimes: number, from: Date, to: Date) {
  const months: string[] = []
  for (let cursor = new Date(from.getFullYear(), from.getMonth(), 1); cursor < to; cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)) {
    months.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`)
  }
  const [payslips, employees, expenses, settings] = await Promise.all([
    prisma.opsPayslip.findMany({ where: { month: { in: months } }, select: { month: true, grossMillimes: true, employerMillimes: true } }),
    prisma.opsEmployee.findMany({ where: { active: true }, select: { baseMillimes: true } }),
    prisma.opsExpense.findMany({ where: { month: { in: months } }, select: { month: true, amountMillimes: true } }),
    getOpsSettings(),
  ])
  let payroll = 0
  let estimated = false
  let charges = 0
  for (const month of months) {
    const share = periodShare(month, from, to)
    const slips = payslips.filter((row) => row.month === month)
    let monthPay = slips.reduce((sum, row) => sum + row.grossMillimes + row.employerMillimes, 0)
    if (!slips.length) {
      estimated = true
      monthPay = employees.reduce((sum, employee) => {
        const slip = draftPayslip(employee.baseMillimes, 0, asPayroll(settings.payrollConfig))
        return sum + slip.grossMillimes + slip.employerMillimes
      }, 0)
    }
    payroll += Math.round(monthPay * share)
    charges += Math.round(expenses.filter((row) => row.month === month).reduce((sum, row) => sum + row.amountMillimes, 0) * share)
  }
  return { gross: grossMillimes, payroll, expenses: charges, net: grossMillimes - payroll - charges, payrollEstimated: estimated }
}
