/** Paramètres métier. Le barème paie est indicatif : le comptable le valide avant la première paie. */

export type BonusBand = {
  minMarginBp: number
  maxMarginBp: number
  /** Points × 10 par tranche (15 = 1,5 point). */
  pointsPerSliceX10: number
}

export type BonusTier = {
  minPointsX10: number
  amountMillimes: number
}

export type BonusConfig = {
  sliceMillimes: number
  bands: BonusBand[]
  monthlyTiers: BonusTier[]
  monthlyCapMillimes: number
  annualPointThresholdX10: number
  annualAmountMillimes: number
  annualCapMillimes: number
  teamRateBp: number
  teamCollectionMinBp: number
  teamCapMillimes: number
}

export type IrppBracket = {
  upToMillimes: number | null
  rateBp: number
}

export type PayrollConfig = {
  cnssEmployeeBp: number
  cnssEmployerBp: number
  tfpBp: number
  foprolosBp: number
  /** null = pas de plafond. */
  cnssCeilingMillimes: number | null
  brackets: IrppBracket[]
  familyDeductionAnnualMillimes: number
}

export const DEFAULT_BONUS: BonusConfig = {
  sliceMillimes: 10_000,
  bands: [
    { minMarginBp: 0, maxMarginBp: 1000, pointsPerSliceX10: 0 },
    { minMarginBp: 1000, maxMarginBp: 2000, pointsPerSliceX10: 10 },
    { minMarginBp: 2000, maxMarginBp: 3500, pointsPerSliceX10: 15 },
    { minMarginBp: 3500, maxMarginBp: 100000, pointsPerSliceX10: 20 },
  ],
  monthlyTiers: [
    { minPointsX10: 0, amountMillimes: 0 },
    { minPointsX10: 1000, amountMillimes: 80_000 },
    { minPointsX10: 2500, amountMillimes: 200_000 },
    { minPointsX10: 5000, amountMillimes: 350_000 },
  ],
  monthlyCapMillimes: 400_000,
  annualPointThresholdX10: 40_000,
  annualAmountMillimes: 1_200_000,
  annualCapMillimes: 2_000_000,
  teamRateBp: 200,
  teamCollectionMinBp: 9000,
  teamCapMillimes: 300_000,
}

/** Barème progressif indicatif, à confirmer chaque loi de finances. */
export const DEFAULT_PAYROLL: PayrollConfig = {
  cnssEmployeeBp: 918,
  cnssEmployerBp: 1657,
  tfpBp: 200,
  foprolosBp: 100,
  cnssCeilingMillimes: null,
  familyDeductionAnnualMillimes: 0,
  brackets: [
    { upToMillimes: 5_000_000, rateBp: 0 },
    { upToMillimes: 20_000_000, rateBp: 2600 },
    { upToMillimes: 30_000_000, rateBp: 2800 },
    { upToMillimes: 50_000_000, rateBp: 3200 },
    { upToMillimes: null, rateBp: 3500 },
  ],
}

export const VAT_PRESETS = [
  { bp: 1900, label: "19 %" },
  { bp: 1300, label: "13 %" },
  { bp: 700, label: "7 %" },
  { bp: 0, label: "Exonéré" },
] as const

export const OPS_ACCOUNTS = {
  salesGoods: "707",
  salesServices: "706",
  vatCollected: "43671",
  vatDeductible: "4366",
  stamp: "4341",
  customers: "411",
  cash: "541",
  sellerCash: "5421",
  bank: "532",
  withholding: "4325",
  /** Retenues à la source subies (créance sur l'État, imputable sur l'impôt) — compte à valider par le comptable. */
  withholdingSuffered: "4353",
  purchases: "607",
  freight: "624",
  customs: "635",
  suppliers: "401",
  wages: "641",
  employerCharges: "645",
  cnss: "453",
  irpp: "432",
  staff: "425",
} as const

export type SaleChannel = "TERRAIN" | "MAGASIN" | "DROP" | "WEB"

export const SALE_CHANNELS: Array<{ value: SaleChannel; label: string; hint: string }> = [
  { value: "MAGASIN", label: "Magasin / comptoir", hint: "Stock dépôt ou showroom" },
  { value: "TERRAIN", label: "Terrain / van", hint: "Stock voiture ambulant" },
  { value: "DROP", label: "Dropshipping", hint: "Sans sortie stock dépôt (fournisseur livre)" },
  { value: "WEB", label: "Web / détail", hint: "Commande site ou réservation" },
]
