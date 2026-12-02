import type { OpsActivity, OpsExpenseCategory } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { monthKey } from "@/lib/ops/service"
import { nextInSeries, withNumberRetry } from "@/lib/ops/numbering"
import { findRule, loadWithholdingRules } from "@/lib/ops/withholding-store"
import { withholdingApplies } from "@/lib/ops/withholding"
import { purchaseDebt } from "@/lib/ops/ras"

/** Nature de retenue proposée par catégorie de charge (modifiable sur la pièce). */
export const CHARGE_RAS_DEFAULT: Partial<Record<OpsExpenseCategory, string>> = {
  RENT: "LOYER",
}

/**
 * Charge avec un fournisseur (loyer, honoraires, carburant sur facture…) : en plus de la charge du mois
 * (marge nette), une facture fournisseur « CHARGE » sans article est créée. Elle se règle comme une facture
 * d'achat (Échéances), la retenue à la source y est déduite et donne un certificat.
 * La TVA reste portée par la charge (déclaration du mois), pas par la facture, pour ne pas la compter deux fois.
 */
export async function createChargeWithSupplier(input: {
  supplierId: string
  month: string
  label: string
  category: OpsExpenseCategory
  activity: OpsActivity | null
  amountMillimes: number
  vatMillimes: number
  locationId: string | null
  rasCode: string | null
  timbre: boolean
  dueDate: Date | null
  invoiceRef: string | null
}) {
  const supplier = await prisma.opsSupplier.findUnique({ where: { id: input.supplierId } })
  if (!supplier) throw new Error("Fournisseur introuvable")
  if (input.amountMillimes <= 0) throw new Error("Montant invalide")
  const rules = await loadWithholdingRules()
  const rule = findRule(rules, input.rasCode || CHARGE_RAS_DEFAULT[input.category] || supplier.withholdingCode || "MARCHANDISES", "ACHAT")
  const timbre = input.timbre ? 1000 : 0
  const debt = purchaseDebt({ htMillimes: input.amountMillimes, vatMillimes: input.vatMillimes, landedMillimes: 0, timbreMillimes: timbre })
  const rasBp = rule && withholdingApplies(rule, debt) ? rule.rateBp : 0
  const year = new Date().getFullYear()
  const activity = input.activity ?? "GROS"
  return withNumberRetry(() =>
    prisma.$transaction(async (tx) => {
      const purchase = await tx.opsPurchase.create({
        data: {
          number: nextInSeries(
            (await tx.opsPurchase.findFirst({ where: { number: { startsWith: `AC-${year}-` } }, orderBy: { number: "desc" }, select: { number: true } }))?.number,
            `AC-${year}-`,
          ),
          supplierId: supplier.id,
          activity,
          currency: "TND",
          fxMillimesPerUnit: 1000,
          feesMillimes: 0,
          // Pas de marchandise : rien en coût des achats ni en stock.
          landedMillimes: 0,
          htMillimes: input.amountMillimes,
          vatMillimes: input.vatMillimes,
          timbreMillimes: timbre,
          docKind: "CHARGE",
          invoiceRef: input.invoiceRef,
          dueDate: input.dueDate ?? new Date(Date.now() + (supplier.paymentDays ?? 30) * 86_400_000),
          category: "FRAIS",
          rasCode: rule?.code ?? null,
          rasBase: rule?.base ?? "TTC",
          rasBp,
          status: "OPEN",
          note: input.label.slice(0, 300),
        },
      })
      const expense = await tx.opsExpense.create({
        data: {
          month: input.month,
          label: input.label,
          category: input.category,
          activity: input.activity,
          amountMillimes: input.amountMillimes,
          vatMillimes: input.vatMillimes,
          locationId: input.locationId,
          purchaseId: purchase.id,
        },
      })
      await tx.opsLedgerLine.createMany({
        data: [
          { account: "6", label: `Charge · ${input.label}`.slice(0, 190), debitMillimes: input.amountMillimes + timbre, creditMillimes: 0 },
          ...(input.vatMillimes > 0 ? [{ account: "4366", label: "TVA déductible", debitMillimes: input.vatMillimes, creditMillimes: 0 }] : []),
          { account: "401", label: "Fournisseur", debitMillimes: 0, creditMillimes: debt },
        ].map((row) => ({ ...row, month: monthKey(), activity, ref: purchase.number })),
      })
      return { purchase, expense }
    }),
  )
}
