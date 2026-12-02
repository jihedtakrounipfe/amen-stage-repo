import { prisma } from "@/lib/prisma"
import type { OpsContext } from "@/lib/ops/context"
import { getOpsSettings } from "@/lib/ops/service"
import { documentKind, paymentMethod } from "@/lib/ops/labels"
import { loadWithholdingRules, findRule } from "@/lib/ops/withholding-store"
import { saleWithholding } from "@/lib/ops/withholding"
import type { TicketData } from "@/lib/ops/ticket"

const dateOf = (value: Date) => value.toLocaleString("fr-FR", { timeZone: "Africa/Tunis", dateStyle: "short", timeStyle: "short" })
const dayOf = (value: Date) => value.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis" })

/** Quantité lisible : « 3 ct x6 », « 4 pc » ou « 2 ». */
export function qtyLabel(qty: number, packSize: number, unitsPerCarton: number) {
  if (packSize > 1) return `${qty} ct x${packSize}`
  return unitsPerCarton > 1 ? `${qty} pc` : String(qty)
}

/** Contenu du ticket d'une pièce de vente (facture, BL, ticket), d'après la base. */
export async function ticketForDocument(id: string, ctx: OpsContext): Promise<TicketData | null> {
  const [doc, settings] = await Promise.all([
    prisma.opsDocument.findUnique({
      where: { id },
      include: { lines: { include: { product: { select: { unitsPerCarton: true } } } }, customer: true, payments: true, location: { select: { name: true, kind: true } } },
    }),
    getOpsSettings(),
  ])
  if (!doc) return null
  if (!ctx.seeAllClients && !ctx.canFinance && doc.sellerUserId !== ctx.userId) return null
  const seller = await prisma.user.findUnique({ where: { id: doc.sellerUserId }, select: { name: true, email: true } }).catch(() => null)

  const vat = new Map<number, { base: number; vat: number }>()
  const lines = doc.lines.map((line) => {
    const totalHt = line.qty * line.unitHtMillimes
    const lineVat = Math.round((totalHt * line.vatBp) / 10_000)
    const row = vat.get(line.vatBp) ?? { base: 0, vat: 0 }
    row.base += totalHt
    row.vat += lineVat
    vat.set(line.vatBp, row)
    return { label: line.label, qty: qtyLabel(line.qty, line.packSize, line.product?.unitsPerCarton ?? 1), unitHt: line.unitHtMillimes, vatBp: line.vatBp, totalHt, totalTtc: totalHt + lineVat }
  })
  const rule = doc.kind === "INVOICE" ? findRule(await loadWithholdingRules(), "VENTE", "VENTE") : undefined
  const withholding = saleWithholding(rule, doc)
  const rest = Math.max(0, doc.totalMillimes - withholding - doc.paidMillimes)

  return {
    company: {
      name: settings.legalName || "Amen Global Assistance",
      taxId: settings.taxId || "",
      address: settings.legalAddress || "",
      city: settings.legalCity || "",
      phone: settings.phone || "",
      rc: settings.rcNumber || "",
    },
    title: documentKind(doc.kind).toUpperCase(),
    number: doc.number,
    date: dateOf(doc.createdAt),
    seller: seller?.name || seller?.email?.split("@")[0] || undefined,
    van: doc.location?.kind === "VAN" ? doc.location.name : undefined,
    customer: doc.customer
      ? { name: doc.customer.name, taxId: doc.customer.taxId, address: doc.customer.address, city: doc.customer.city, phone: doc.customer.phone }
      : null,
    lines,
    vat: [...vat.entries()].sort((a, b) => b[0] - a[0]).map(([rateBp, row]) => ({ rateBp, ...row })),
    ht: doc.htMillimes,
    vatTotal: doc.vatMillimes,
    timbre: doc.timbreMillimes,
    total: doc.totalMillimes,
    withholding,
    paid: doc.paidMillimes,
    payments: doc.payments.flatMap((payment) => {
      if (payment.amountMillimes > 0) return [{ label: paymentMethod(payment.method), amount: payment.amountMillimes, due: payment.dueDate ? dayOf(payment.dueDate) : null }]
      // Traite, chèque ou crédit sans encaissement : le reste dû, avec son échéance.
      return rest > 0 ? [{ label: `${paymentMethod(payment.method)} (reste)`, amount: rest, due: payment.dueDate ? dayOf(payment.dueDate) : null }] : []
    }),
    note: doc.note,
    footer: doc.kind === "DELIVERY" ? "Marchandise recue conforme" : "Merci de votre confiance",
  }
}
