import { OPS_ACCOUNTS } from "@/lib/ops/config"
import { formatTnd } from "@/lib/ops/money"

export function toCsv(rows: Array<Record<string, string | number | null | undefined>>) {
  if (!rows.length) return "\uFEFF"
  const headers = Object.keys(rows[0])
  const escape = (value: string | number | null | undefined) => {
    const text = value == null ? "" : String(value)
    if (/[;"\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
    return text
  }
  return `\uFEFF${[headers.join(";"), ...rows.map((row) => headers.map((key) => escape(row[key])).join(";"))].join("\n")}`
}

export function ledgerCsvRows(
  lines: Array<{
    month: string
    account: string
    label: string
    activity: string | null
    debitMillimes: number
    creditMillimes: number
    createdAt: Date
  }>,
) {
  return lines.map((line) => ({
    mois: line.month,
    compte: line.account,
    libelle: line.label,
    activite: line.activity || "",
    debit_tnd: (line.debitMillimes / 1000).toFixed(3),
    credit_tnd: (line.creditMillimes / 1000).toFixed(3),
    date: line.createdAt.toISOString().slice(0, 10),
  }))
}

export function payslipCsvRows(
  slips: Array<{
    month: string
    employee: { name: string; poste: string }
    grossMillimes: number
    cnssEmployeeMillimes: number
    irppMillimes: number
    netMillimes: number
    employerMillimes: number
    status: string
  }>,
) {
  return slips.map((slip) => ({
    mois: slip.month,
    salarie: slip.employee.name,
    poste: slip.employee.poste,
    brut_tnd: (slip.grossMillimes / 1000).toFixed(3),
    cnss_salarie_tnd: (slip.cnssEmployeeMillimes / 1000).toFixed(3),
    irpp_tnd: (slip.irppMillimes / 1000).toFixed(3),
    net_tnd: (slip.netMillimes / 1000).toFixed(3),
    charges_patronales_tnd: (slip.employerMillimes / 1000).toFixed(3),
    statut: slip.status,
  }))
}

export function vatDeclarationSummary(
  docs: Array<{ htMillimes: number; vatMillimes: number; timbreMillimes: number; totalMillimes: number; activity: string }>,
) {
  const byActivity = new Map<string, { ht: number; vat: number; timbre: number; ttc: number; count: number }>()
  for (const doc of docs) {
    const row = byActivity.get(doc.activity) ?? { ht: 0, vat: 0, timbre: 0, ttc: 0, count: 0 }
    row.ht += doc.htMillimes
    row.vat += doc.vatMillimes
    row.timbre += doc.timbreMillimes
    row.ttc += doc.totalMillimes
    row.count += 1
    byActivity.set(doc.activity, row)
  }
  return [...byActivity.entries()].map(([activity, row]) => ({
    activite: activity,
    pieces: row.count,
    ht: formatTnd(row.ht),
    tva: formatTnd(row.vat),
    timbre: formatTnd(row.timbre),
    ttc: formatTnd(row.ttc),
    compte_vente: activity === "SOURCING" ? OPS_ACCOUNTS.salesServices : OPS_ACCOUNTS.salesGoods,
    compte_tva: OPS_ACCOUNTS.vatCollected,
  }))
}
