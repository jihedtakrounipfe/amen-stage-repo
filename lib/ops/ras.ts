/**
 * Retenue à la source sur achats. Le taux, la base (TTC ou HT) et le seuil viennent du barème
 * (lib/ops/withholding.ts) et sont figés sur la pièce à la saisie (rasBp, rasBase).
 * Les anciennes pièces gardent leur base HT.
 */

export const DEFAULT_RAS_BP = 150

export function rasMillimes(baseHtMillimes: number, rasBp: number) {
  if (rasBp <= 0 || baseHtMillimes <= 0) return 0
  return Math.round((baseHtMillimes * rasBp) / 10_000)
}

export type PurchaseMoney = {
  htMillimes: number
  vatMillimes: number
  landedMillimes: number
  paidMillimes: number
  rasMillimes: number
  rasBp: number
  rasBase?: string
  timbreMillimes?: number
  /** Bon de réception (BR) : rien à payer tant qu'il n'est pas facturé. */
  docKind?: string
}

export function purchaseDebt(row: Pick<PurchaseMoney, "htMillimes" | "vatMillimes" | "landedMillimes" | "timbreMillimes">) {
  const timbre = row.timbreMillimes ?? 0
  if (row.htMillimes > 0) return row.htMillimes + row.vatMillimes + timbre
  return row.landedMillimes + row.vatMillimes + timbre
}

export function purchaseOpen(row: PurchaseMoney) {
  if (row.docKind === "BR") return 0
  return Math.max(0, purchaseDebt(row) - row.paidMillimes - row.rasMillimes)
}

/** Règle une tranche TTC. La RAS est calculée sur la part de HT correspondante. */
export function settleSlice(row: PurchaseMoney, grossMillimes: number, applyRas: boolean) {
  const open = purchaseOpen(row)
  const gross = Math.min(open, Math.max(0, Math.round(grossMillimes)))
  const debt = purchaseDebt(row)
  const htBase = row.htMillimes > 0 ? row.htMillimes : row.landedMillimes
  const htPart = debt <= 0 ? 0 : Math.round((htBase * gross) / debt)
  const ras = !applyRas
    ? 0
    : row.rasBase === "TTC"
      ? // Le droit de timbre n'entre pas dans la base de la retenue.
        Math.min(gross, rasMillimes(debt <= 0 ? 0 : Math.round((gross * (debt - (row.timbreMillimes ?? 0))) / debt), row.rasBp))
      : Math.min(gross, rasMillimes(htPart, row.rasBp))
  return { gross, ras, net: gross - ras, htPart }
}

export function purchaseStatus(openMillimes: number, debtMillimes: number) {
  if (openMillimes <= 0) return "PAID"
  if (openMillimes < debtMillimes) return "PARTIAL"
  return "OPEN"
}
