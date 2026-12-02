import { OPS_ACCOUNTS } from "@/lib/ops/config"

export type JournalLine = {
  account: string
  label: string
  debitMillimes: number
  creditMillimes: number
}

export function assertBalanced(lines: JournalLine[]): void {
  const debit = lines.reduce((sum, line) => sum + line.debitMillimes, 0)
  const credit = lines.reduce((sum, line) => sum + line.creditMillimes, 0)
  if (debit !== credit) {
    throw new Error(`Journal déséquilibré (${debit} / ${credit})`)
  }
}

export function saleJournal(input: {
  activity: "GROS" | "GROS_AUTRES" | "VOITURES" | "DETAIL" | "SOURCING"
  htMillimes: number
  vatMillimes: number
  timbreMillimes: number
  totalMillimes: number
  paidMillimes: number
  paidByBank: boolean
  cashAccount?: string
  /** Règlement mixte : part reçue par virement (banque) et retenue à la source subie, le reste en caisse. */
  bankMillimes?: number
  withheldMillimes?: number
}): JournalLine[] {
  const sales = input.activity === "SOURCING" ? OPS_ACCOUNTS.salesServices : OPS_ACCOUNTS.salesGoods
  const split = input.bankMillimes != null || input.withheldMillimes != null
  const cashAccount = input.cashAccount ?? (input.paidByBank && !split ? OPS_ACCOUNTS.bank : OPS_ACCOUNTS.cash)
  const paid = Math.min(input.totalMillimes, Math.max(0, input.paidMillimes))
  const rest = input.totalMillimes - paid
  const lines: JournalLine[] = []
  const withheld = Math.min(paid, Math.max(0, input.withheldMillimes ?? 0))
  const bank = Math.min(paid - withheld, Math.max(0, input.bankMillimes ?? 0))
  const cash = paid - withheld - bank
  if (withheld > 0) lines.push({ account: OPS_ACCOUNTS.withholdingSuffered, label: "Retenue à la source subie", debitMillimes: withheld, creditMillimes: 0 })
  if (split && bank > 0) lines.push({ account: OPS_ACCOUNTS.bank, label: "Encaissement (virement)", debitMillimes: bank, creditMillimes: 0 })
  if (cash > 0) lines.push({ account: split && bank > 0 && !input.cashAccount ? OPS_ACCOUNTS.cash : cashAccount, label: "Encaissement", debitMillimes: cash, creditMillimes: 0 })
  if (rest > 0) lines.push({ account: OPS_ACCOUNTS.customers, label: "Client", debitMillimes: rest, creditMillimes: 0 })
  lines.push({ account: sales, label: "Vente HT", debitMillimes: 0, creditMillimes: input.htMillimes })
  if (input.vatMillimes > 0) {
    lines.push({ account: OPS_ACCOUNTS.vatCollected, label: "TVA collectée", debitMillimes: 0, creditMillimes: input.vatMillimes })
  }
  if (input.timbreMillimes > 0) {
    lines.push({ account: OPS_ACCOUNTS.stamp, label: "Droit de timbre", debitMillimes: 0, creditMillimes: input.timbreMillimes })
  }
  assertBalanced(lines)
  return lines
}

export function avoirJournal(input: {
  htMillimes: number
  vatMillimes: number
  totalMillimes: number
  cashRefund: boolean
}): JournalLine[] {
  const lines: JournalLine[] = [
    { account: OPS_ACCOUNTS.salesGoods, label: "Avoir client HT", debitMillimes: input.htMillimes, creditMillimes: 0 },
  ]
  if (input.vatMillimes > 0) {
    lines.push({
      account: OPS_ACCOUNTS.vatCollected,
      label: "TVA sur avoir",
      debitMillimes: input.vatMillimes,
      creditMillimes: 0,
    })
  }
  lines.push({
    account: input.cashRefund ? OPS_ACCOUNTS.cash : OPS_ACCOUNTS.customers,
    label: input.cashRefund ? "Remboursement espèces" : "Avoir imputé au client",
    debitMillimes: 0,
    creditMillimes: input.totalMillimes,
  })
  assertBalanced(lines)
  return lines
}

export function payslipJournal(input: {
  grossMillimes: number
  employerMillimes: number
  cnssEmployeeMillimes: number
  cnssEmployerMillimes: number
  irppMillimes: number
  netMillimes: number
}): JournalLine[] {
  const lines: JournalLine[] = [
    { account: OPS_ACCOUNTS.wages, label: "Salaires", debitMillimes: input.grossMillimes, creditMillimes: 0 },
    { account: OPS_ACCOUNTS.employerCharges, label: "Charges patronales", debitMillimes: input.employerMillimes, creditMillimes: 0 },
    {
      account: OPS_ACCOUNTS.cnss,
      label: "CNSS",
      debitMillimes: 0,
      creditMillimes: input.cnssEmployeeMillimes + input.cnssEmployerMillimes,
    },
    { account: OPS_ACCOUNTS.irpp, label: "IRPP", debitMillimes: 0, creditMillimes: input.irppMillimes },
    { account: OPS_ACCOUNTS.staff, label: "Personnel", debitMillimes: 0, creditMillimes: input.netMillimes },
  ]
  const tfpAndFop = input.employerMillimes - input.cnssEmployerMillimes
  if (tfpAndFop !== 0) {
    lines.push({
      account: "438",
      label: "TFP et FOPROLOS",
      debitMillimes: tfpAndFop < 0 ? -tfpAndFop : 0,
      creditMillimes: tfpAndFop > 0 ? tfpAndFop : 0,
    })
  }
  assertBalanced(lines)
  return lines
}
