export type SaleLineInput = {
  qty: number
  unitHtMillimes: number
  vatBp: number
  costMillimes: number
}

export type SaleTotals = {
  htMillimes: number
  vatMillimes: number
  timbreMillimes: number
  totalMillimes: number
  grossMarginMillimes: number
}

/** TVA par ligne, arrondi au millime. Le timbre n'entre pas dans l'assiette TVA. */
export function lineVatMillimes(htMillimes: number, vatBp: number): number {
  return Math.round((htMillimes * vatBp) / 10_000)
}

export function priceSale(lines: SaleLineInput[], timbreMillimes: number, applyStamp: boolean): SaleTotals {
  let ht = 0
  let vat = 0
  let cost = 0
  for (const line of lines) {
    const qty = Math.max(0, Math.round(line.qty))
    const lineHt = qty * Math.round(line.unitHtMillimes)
    ht += lineHt
    vat += lineVatMillimes(lineHt, line.vatBp)
    cost += qty * Math.round(line.costMillimes)
  }
  const timbre = applyStamp ? Math.max(0, Math.round(timbreMillimes)) : 0
  return {
    htMillimes: ht,
    vatMillimes: vat,
    timbreMillimes: timbre,
    totalMillimes: ht + vat + timbre,
    grossMarginMillimes: ht - cost,
  }
}

export function amountDue(totalMillimes: number, paidMillimes: number): number {
  return Math.max(0, totalMillimes - paidMillimes)
}

export type DocPaymentStatus = "PAID" | "PARTIAL" | "CONFIRMED"

export function paymentStatus(totalMillimes: number, paidMillimes: number): DocPaymentStatus {
  if (paidMillimes <= 0) return "CONFIRMED"
  if (paidMillimes >= totalMillimes) return "PAID"
  return "PARTIAL"
}
