/**
 * TVA du mois — calculs purs.
 * - Fait générateur des marchandises : la livraison. Un BL compte à sa date ; la facture établie
 *   depuis ce BL ne recompte pas la TVA (seulement son droit de timbre).
 * - Les avoirs viennent en déduction de la TVA collectée.
 * - Le crédit de TVA d'un mois est reporté sur le mois suivant.
 */
import { lineVatMillimes } from "@/lib/ops/tax"

export type VatDoc = {
  kind: string
  sourceDocumentId: string | null
  vatMillimes: number
  timbreMillimes: number
  lines: Array<{ qty: number; unitHtMillimes: number; vatBp: number }>
}

export type VatRateRow = { rateBp: number; baseMillimes: number; vatMillimes: number }

const SALE_KINDS = new Set(["TICKET", "DELIVERY", "INVOICE", "SERVICE", "AVOIR"])

/** La TVA de cette pièce entre-t-elle dans la TVA collectée ? (facture d'un BL : non, déjà comptée sur le BL) */
export function countsForVat(doc: Pick<VatDoc, "kind" | "sourceDocumentId">) {
  if (!SALE_KINDS.has(doc.kind)) return false
  return !(doc.kind === "INVOICE" && doc.sourceDocumentId)
}

export function vatSign(kind: string) {
  return kind === "AVOIR" ? -1 : 1
}

/** TVA collectée du mois, par taux, avec le droit de timbre. */
export function collectedVat(docs: VatDoc[]) {
  const byRate = new Map<number, VatRateRow>()
  let collected = 0
  let timbre = 0
  let pieces = 0
  for (const doc of docs) {
    if (!SALE_KINDS.has(doc.kind)) continue
    // Le timbre est dû sur chaque facture, y compris celle établie depuis un BL.
    timbre += vatSign(doc.kind) * doc.timbreMillimes
    if (!countsForVat(doc)) continue
    pieces += 1
    const sign = vatSign(doc.kind)
    for (const line of doc.lines) {
      const base = Math.max(0, Math.round(line.qty)) * Math.round(line.unitHtMillimes)
      const row = byRate.get(line.vatBp) ?? { rateBp: line.vatBp, baseMillimes: 0, vatMillimes: 0 }
      row.baseMillimes += sign * base
      row.vatMillimes += sign * lineVatMillimes(base, line.vatBp)
      byRate.set(line.vatBp, row)
    }
    collected += sign * doc.vatMillimes
  }
  return {
    collected,
    timbre,
    pieces,
    byRate: [...byRate.values()].sort((a, b) => b.rateBp - a.rateBp),
  }
}

export type VatMonth = { month: string; collected: number; deductible: number }

/**
 * Report du crédit de TVA : chaque mois, TVA due = collectée − déductible − crédit reporté.
 * Si le résultat est négatif, il devient le crédit du mois suivant.
 */
export function carryForward(months: VatMonth[], opening = 0) {
  let credit = Math.max(0, opening)
  return months.map((row) => {
    const creditIn = credit
    const balance = row.collected - row.deductible - creditIn
    const due = Math.max(0, balance)
    credit = Math.max(0, -balance)
    return { ...row, creditIn, due, creditOut: credit }
  })
}

/** Liste des mois « AAAA-MM » de `from` à `to` inclus. */
export function monthsBetween(from: string, to: string) {
  const out: string[] = []
  let [year, month] = from.split("-").map(Number)
  const [endYear, endMonth] = to.split("-").map(Number)
  let guard = 0
  while ((year < endYear || (year === endYear && month <= endMonth)) && guard < 240) {
    out.push(`${year}-${String(month).padStart(2, "0")}`)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
    guard += 1
  }
  return out
}
