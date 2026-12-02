/**
 * Retenue à la source (RS) tunisienne — calculs purs.
 * Les taux, seuils et bases viennent du barème (table ops_withholding_rules), modifiable dans
 * « TVA & fiscalité » : les lois de finances changent, l'application ne code pas les taux en dur.
 * Valeurs par défaut à faire valider par l'expert-comptable.
 */

export type WithholdingRule = {
  code: string
  label: string
  rateBp: number
  thresholdMillimes: number
  base: string
  scope: string
  active: boolean
  sort?: number
  note?: string | null
}

export const DEFAULT_WITHHOLDING_RULES: WithholdingRule[] = [
  {
    code: "MARCHANDISES",
    label: "Achats de biens, marchandises et services",
    rateBp: 100,
    thresholdMillimes: 1_000_000,
    base: "TTC",
    scope: "ACHAT",
    active: true,
    sort: 1,
    note: "Factures d'au moins 1 000 TND TTC.",
  },
  { code: "LOYER", label: "Loyers", rateBp: 1000, thresholdMillimes: 0, base: "TTC", scope: "ACHAT", active: true, sort: 2, note: null },
  {
    code: "HONORAIRES",
    label: "Honoraires, commissions, courtages",
    rateBp: 1000,
    thresholdMillimes: 0,
    base: "TTC",
    scope: "ACHAT",
    active: true,
    sort: 3,
    note: "Taux réduit possible selon le prestataire : ajustez la pièce.",
  },
  { code: "EXONERE", label: "Sans retenue (exonéré, import, attestation)", rateBp: 0, thresholdMillimes: 0, base: "TTC", scope: "ACHAT", active: true, sort: 9, note: null },
  {
    code: "VENTE",
    label: "Retenue subie sur nos ventes",
    rateBp: 100,
    thresholdMillimes: 1_000_000,
    base: "TTC",
    scope: "VENTE",
    active: true,
    sort: 10,
    note: "Retenue faite par les clients sociétés et administrations.",
  },
]

export const DEFAULT_PURCHASE_CODE = "MARCHANDISES"

export function formatRateBp(rateBp: number) {
  return `${(rateBp / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`
}

/** La retenue s'applique-t-elle à une facture de ce montant ? */
export function withholdingApplies(rule: Pick<WithholdingRule, "rateBp" | "thresholdMillimes" | "active">, invoiceTtcMillimes: number) {
  return rule.active && rule.rateBp > 0 && invoiceTtcMillimes >= Math.max(0, rule.thresholdMillimes)
}

/** Retenue sur une facture entière. */
export function withholdingOn(
  rule: Pick<WithholdingRule, "rateBp" | "thresholdMillimes" | "active" | "base">,
  invoice: { ttcMillimes: number; htMillimes: number },
) {
  if (!withholdingApplies(rule, invoice.ttcMillimes)) return 0
  const base = rule.base === "HT" ? invoice.htMillimes : invoice.ttcMillimes
  return Math.round((Math.max(0, base) * rule.rateBp) / 10_000)
}

/**
 * Retenue sur un règlement partiel (tranche TTC payée) : au prorata de la base.
 * Base TTC : taux × tranche. Base HT : taux × part HT de la tranche.
 */
export function withholdingOnSlice(
  input: { rateBp: number; base: string; invoiceTtcMillimes: number; invoiceHtMillimes: number },
  grossMillimes: number,
) {
  if (input.rateBp <= 0 || grossMillimes <= 0) return 0
  if (input.base === "HT") {
    const htPart = input.invoiceTtcMillimes <= 0 ? 0 : Math.round((input.invoiceHtMillimes * grossMillimes) / input.invoiceTtcMillimes)
    return Math.min(grossMillimes, Math.round((htPart * input.rateBp) / 10_000))
  }
  return Math.min(grossMillimes, Math.round((grossMillimes * input.rateBp) / 10_000))
}

/**
 * Retenue attendue sur une facture : celle décidée à la saisie (taux figé, 0 = décochée),
 * sinon le barème (dès le seuil) — pour ne pas l'oublier sur les factures saisies ailleurs.
 */
export function saleWithholding(
  rule: Pick<WithholdingRule, "rateBp" | "thresholdMillimes" | "active" | "base"> | undefined,
  doc: { withholdingBp?: number | null; totalMillimes: number; htMillimes: number },
) {
  if (!rule) return 0
  const invoice = { ttcMillimes: doc.totalMillimes, htMillimes: doc.htMillimes }
  if (doc.withholdingBp != null) return doc.withholdingBp > 0 ? withholdingOn({ ...rule, active: true, rateBp: doc.withholdingBp }, invoice) : 0
  return withholdingOn(rule, invoice)
}

/** N° de certificat lisible : RS-2026-0042. */
export function certificateNumber(year: number, sequence: number) {
  return `RS-${year}-${String(sequence).padStart(4, "0")}`
}
