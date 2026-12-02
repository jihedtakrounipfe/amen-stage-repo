import { prisma } from "@/lib/prisma"
import { assertFlag, getOpsContext } from "@/lib/ops/context"
import { monthKey } from "@/lib/ops/service"
import { lineVatMillimes } from "@/lib/ops/tax"
import { nextInSeries, withNumberRetry } from "@/lib/ops/numbering"
import { findRule, loadWithholdingRules } from "@/lib/ops/withholding-store"
import { withholdingApplies } from "@/lib/ops/withholding"
import { purchaseDebt } from "@/lib/ops/ras"
import { perCarton } from "@/lib/ops/packaging"

/** TVA d'un bon de réception, recalculée au taux de chaque ligne (elle n'est comptée qu'à la facture). */
export function receptionVat(lines: Array<{ qty: number; unitForeignMilli: number; vatBp: number }>, fxMillimesPerUnit = 1000) {
  return lines.reduce((sum, line) => sum + lineVatMillimes(Math.round((Math.max(0, line.qty) * line.unitForeignMilli * fxMillimesPerUnit) / 1000), Math.max(0, line.vatBp)), 0)
}

/**
 * Facture fournisseur qui reprend un ou plusieurs bons de réception (une facture par fournisseur).
 * Pas de nouvelle entrée en stock ni de nouveau prix de revient : c'est fait à la réception.
 * La facture porte la dette, la TVA déductible, le timbre, la retenue (nature choisie) et l'échéance ;
 * l'écriture solde le 408 (factures non parvenues) des réceptions.
 */
export async function invoiceReceptions(input: {
  receptionIds: string[]
  invoiceRef?: string | null
  rasCode?: string | null
  timbre: boolean
  dueDate?: Date | null
  note?: string | null
  /** Prix HT facturé par ligne de réception (millimes, par conditionnement) quand il diffère du bon. */
  prices?: Record<string, number>
}) {
  const ctx = await getOpsContext()
  assertFlag(ctx.canPurchases)
  const ids = [...new Set(input.receptionIds)].filter(Boolean)
  if (!ids.length) throw new Error("Cochez au moins un bon de réception")
  const receptions = await prisma.opsPurchase.findMany({ where: { id: { in: ids } }, include: { lines: true, supplier: true }, orderBy: { createdAt: "asc" } })
  if (receptions.length !== ids.length) throw new Error("Bon de réception introuvable")
  const wrong = receptions.find((row) => row.docKind !== "BR" || row.invoicedById)
  if (wrong) throw new Error(`${wrong.number} n'est pas un bon de réception à facturer`)
  const suppliers = new Set(receptions.map((row) => row.supplierId))
  if (suppliers.size > 1) throw new Error("Une facture reprend les réceptions d'un seul fournisseur")
  const supplier = receptions[0].supplier
  const rules = await loadWithholdingRules()
  const rule = findRule(rules, input.rasCode || supplier.withholdingCode || "MARCHANDISES", "ACHAT")

  // Prix facturés : ceux des bons, sauf correction ligne à ligne. L'écart HT corrige le prix de revient.
  const priced = receptions.map((row) => ({
    ...row,
    lines: row.lines.map((line) => {
      const asked = input.prices?.[line.id]
      const unit = asked != null && Number.isFinite(asked) && asked >= 0 ? Math.round(asked) : line.unitForeignMilli
      return { ...line, unitForeignMilli: unit, gap: Math.round((line.qty * (unit - line.unitForeignMilli) * row.fxMillimesPerUnit) / 1000) }
    }),
  }))
  const gaps = priced.flatMap((row) => row.lines.filter((line) => line.gap !== 0))
  const gap = gaps.reduce((sum, line) => sum + line.gap, 0)
  const ht = receptions.reduce((sum, row) => sum + row.htMillimes, 0) + gap
  const landed = receptions.reduce((sum, row) => sum + row.landedMillimes, 0) + gap
  const vat = priced.reduce((sum, row) => sum + receptionVat(row.lines, row.fxMillimesPerUnit), 0)
  if (ht < 0) throw new Error("Total HT négatif : vérifiez les prix")
  const timbre = input.timbre ? 1000 : 0
  const debt = purchaseDebt({ htMillimes: ht, vatMillimes: vat, landedMillimes: landed, timbreMillimes: timbre })
  const rasBp = rule && withholdingApplies(rule, debt) ? rule.rateBp : 0
  const year = new Date().getFullYear()
  const activity = receptions[0].activity

  return withNumberRetry(() =>
    prisma.$transaction(async (tx) => {
      // Relecture dans la transaction : une réception facturée entre-temps ne l'est pas deux fois.
      const still = await tx.opsPurchase.count({ where: { id: { in: ids }, docKind: "BR", invoicedById: null } })
      if (still !== ids.length) throw new Error("Une de ces réceptions vient d'être facturée : rechargez la page")
      const invoice = await tx.opsPurchase.create({
        data: {
          number: nextInSeries(
            (await tx.opsPurchase.findFirst({ where: { number: { startsWith: `AC-${year}-` } }, orderBy: { number: "desc" }, select: { number: true } }))?.number,
            `AC-${year}-`,
          ),
          supplierId: supplier.id,
          activity,
          currency: "TND",
          fxMillimesPerUnit: 1000,
          feesMillimes: receptions.reduce((sum, row) => sum + row.feesMillimes, 0),
          landedMillimes: landed,
          htMillimes: ht,
          vatMillimes: vat,
          timbreMillimes: timbre,
          docKind: "FACTURE",
          invoiceRef: input.invoiceRef?.trim() || null,
          dueDate: input.dueDate ?? new Date(Date.now() + (supplier.paymentDays ?? 30) * 86_400_000),
          category: receptions[0].category,
          rasCode: rule?.code ?? null,
          rasBase: rule?.base ?? "TTC",
          rasBp,
          status: "OPEN",
          note: [`Reprend ${receptions.map((row) => row.number + (row.invoiceRef ? ` (BL ${row.invoiceRef})` : "")).join(", ")}`, input.note?.trim() || null].filter(Boolean).join(" · ").slice(0, 500),
          lines: {
            create: priced.flatMap((row) =>
              row.lines.map((line) => ({
                productId: line.productId,
                qty: line.qty,
                packSize: line.packSize,
                unitForeignMilli: line.unitForeignMilli,
                vatBp: line.vatBp,
                landedUnitMillimes: Math.max(0, line.landedUnitMillimes + (line.qty > 0 ? Math.round(line.gap / line.qty) : 0)),
                freeQty: line.freeQty,
              })),
            ),
          },
        },
      })
      await tx.opsPurchase.updateMany({ where: { id: { in: ids } }, data: { invoicedById: invoice.id, status: "INVOICED" } })
      // Écart de prix : le prix de revient moyen absorbe l'écart sur le stock restant de l'article.
      for (const line of gaps) {
        const product = await tx.opsProduct.findUnique({ where: { id: line.productId } })
        const onHand = (await tx.opsStock.aggregate({ where: { productId: line.productId }, _sum: { onHand: true } }))._sum.onHand ?? 0
        if (!product || onHand <= 0) continue
        const cartons = onHand / perCarton(product)
        await tx.opsProduct.update({ where: { id: product.id }, data: { costMillimes: Math.max(0, Math.round(product.costMillimes + line.gap / cartons)) } })
      }
      const billed = landed - gap
      const rows = [
        { account: "408", label: "Factures non parvenues soldées", debitMillimes: billed, creditMillimes: 0 },
        ...(gap > 0 ? [{ account: "607", label: "Écart de prix facture / réception", debitMillimes: gap, creditMillimes: 0 }] : []),
        ...(gap < 0 ? [{ account: "607", label: "Écart de prix facture / réception", debitMillimes: 0, creditMillimes: -gap }] : []),
        ...(vat > 0 ? [{ account: "4366", label: "TVA déductible", debitMillimes: vat, creditMillimes: 0 }] : []),
        { account: "401", label: "Fournisseur", debitMillimes: 0, creditMillimes: landed + vat },
      ]
      await tx.opsLedgerLine.createMany({ data: rows.map((row) => ({ ...row, month: monthKey(), activity, ref: invoice.number })) })
      return invoice
    }),
  )
}
