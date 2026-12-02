import { tnMonthKey, tnMonthRange } from "@/lib/ops/live"
import { prisma } from "@/lib/prisma"
import { monthKey } from "@/lib/ops/service"
import { carryForward, collectedVat, countsForVat, monthsBetween, vatSign } from "@/lib/ops/vat"

/**
 * TVA du mois, prête pour la déclaration :
 * collectée par taux (BL à la livraison, avoirs déduits), droit de timbre,
 * déductible (achats locaux, importations, charges), crédit reporté du mois précédent.
 */
export async function loadVatBalance(month = monthKey()) {
  const range = tnMonthRange(month)
  const [sales, purchases, expenses, settings] = await Promise.all([
    prisma.opsDocument.findMany({
      where: { createdAt: { gte: range.from, lt: range.to }, status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE", "SERVICE", "AVOIR"] } },
      select: {
        id: true,
        number: true,
        kind: true,
        channel: true,
        createdAt: true,
        sourceDocumentId: true,
        htMillimes: true,
        vatMillimes: true,
        timbreMillimes: true,
        totalMillimes: true,
        customer: { select: { name: true, taxId: true } },
        lines: { select: { qty: true, unitHtMillimes: true, vatBp: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.opsPurchase.findMany({
      // Bon de réception : ni TVA ni achat déclaré tant que la facture n'est pas reçue.
      where: { createdAt: { gte: range.from, lt: range.to }, docKind: { notIn: ["BR", "CHARGE"] } },
      select: {
        id: true,
        number: true,
        invoiceRef: true,
        createdAt: true,
        currency: true,
        htMillimes: true,
        vatMillimes: true,
        landedMillimes: true,
        docKind: true,
        supplier: { select: { name: true, taxId: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.opsExpense.findMany({ where: { month }, select: { id: true, label: true, category: true, amountMillimes: true, vatMillimes: true, createdAt: true } }),
    prisma.opsSettings.findUnique({ where: { id: "default" }, select: { vatCreditOpeningMillimes: true, vatCreditOpeningMonth: true } }).catch(() => null),
  ])

  const out = collectedVat(sales)
  const salesHt = sales.filter(countsForVat).reduce((sum, doc) => sum + vatSign(doc.kind) * doc.htMillimes, 0)
  const purchasesLocal = purchases.filter((row) => row.currency === "TND").reduce((sum, row) => sum + row.vatMillimes, 0)
  const imports = purchases.filter((row) => row.currency !== "TND").reduce((sum, row) => sum + row.vatMillimes, 0)
  const onExpenses = expenses.reduce((sum, row) => sum + (row.vatMillimes ?? 0), 0)
  const deductible = purchasesLocal + imports + onExpenses
  const purchaseHt = purchases.reduce((sum, row) => sum + (row.htMillimes || row.landedMillimes), 0)

  // Report du crédit : de l'ouverture (ou de la première pièce) jusqu'au mois demandé.
  const credit = await carriedCredit(month, settings?.vatCreditOpeningMonth ?? null, settings?.vatCreditOpeningMillimes ?? 0)
  const balance = out.collected - deductible - credit
  const byChannel = new Map<string, { ht: number; vat: number; count: number }>()
  for (const doc of sales) {
    if (!countsForVat(doc)) continue
    const key = doc.kind === "AVOIR" ? "AVOIR" : doc.channel || "TERRAIN"
    const row = byChannel.get(key) ?? { ht: 0, vat: 0, count: 0 }
    row.ht += vatSign(doc.kind) * doc.htMillimes
    row.vat += vatSign(doc.kind) * doc.vatMillimes
    row.count += 1
    byChannel.set(key, row)
  }

  return {
    month,
    salesHt,
    purchaseHt,
    collected: out.collected,
    byRate: out.byRate,
    timbre: out.timbre,
    deductible,
    deductibleDetail: { purchasesLocal, imports, expenses: onExpenses },
    creditIn: credit,
    due: Math.max(0, balance),
    creditOut: Math.max(0, -balance),
    /** Ancien champ : solde brut du mois (sans report). */
    net: out.collected - deductible,
    salesCount: out.pieces,
    purchaseCount: purchases.length,
    byChannel: [...byChannel.entries()].map(([channel, row]) => ({ channel, ...row })),
    salesRegister: sales,
    purchaseRegister: purchases,
    expenseRegister: expenses,
  }
}

export type VatBalance = Awaited<ReturnType<typeof loadVatBalance>>

/** Crédit de TVA reporté à l'entrée du mois `month`. */
async function carriedCredit(month: string, openingMonth: string | null, openingMillimes: number) {
  const first = await prisma.opsDocument.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } })
  const start = openingMonth ?? (first ? tnMonthKey(first.createdAt) : month)
  if (start >= month) return start === month ? Math.max(0, openingMillimes) : 0
  const months = monthsBetween(start, month).slice(0, -1)
  if (!months.length) return Math.max(0, openingMillimes)
  const from = tnMonthRange(months[0]).from
  const to = tnMonthRange(month).from
  const [docs, purchases, expenses] = await Promise.all([
    prisma.opsDocument.findMany({
      where: { createdAt: { gte: from, lt: to }, status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE", "SERVICE", "AVOIR"] } },
      select: { kind: true, sourceDocumentId: true, vatMillimes: true, createdAt: true },
    }),
    prisma.opsPurchase.findMany({ where: { createdAt: { gte: from, lt: to }, docKind: { notIn: ["BR", "CHARGE"] } }, select: { vatMillimes: true, createdAt: true } }),
    prisma.opsExpense.findMany({ where: { month: { in: months } }, select: { month: true, vatMillimes: true } }),
  ])
  const rows = months.map((key) => {
    const r = tnMonthRange(key)
    const inMonth = (date: Date) => date >= r.from && date < r.to
    return {
      month: key,
      collected: docs.filter((doc) => inMonth(doc.createdAt) && countsForVat(doc)).reduce((sum, doc) => sum + vatSign(doc.kind) * doc.vatMillimes, 0),
      deductible:
        purchases.filter((row) => inMonth(row.createdAt)).reduce((sum, row) => sum + row.vatMillimes, 0) +
        expenses.filter((row) => row.month === key).reduce((sum, row) => sum + row.vatMillimes, 0),
    }
  })
  const result = carryForward(rows, openingMillimes)
  return result.at(-1)?.creditOut ?? 0
}
