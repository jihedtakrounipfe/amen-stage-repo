/**
 * Santé commerciale d'un client, pour guider le vendeur au moment de vendre (et colorer la carte) :
 * statut décidé par la direction, retards de paiement, plafond de crédit, conseil écrit.
 * Calcul pur : utilisé sur le serveur, sur le téléphone (hors ligne) et sur la carte.
 */

export const SALE_STATUSES = [
  { value: "NORMAL", label: "Normal", hint: "Vente et crédit selon le plafond." },
  { value: "CASH_ONLY", label: "Comptant seulement", hint: "Ni crédit, ni chèque, ni traite : le client paie tout en espèces ou par virement." },
  { value: "BLOCKED", label: "Vente bloquée", hint: "Aucune vente : le vendeur passe seulement encaisser." },
] as const

export type SaleStatus = (typeof SALE_STATUSES)[number]["value"]

export function saleStatusOf(value: string | null | undefined): SaleStatus {
  return value === "CASH_ONLY" || value === "BLOCKED" ? value : "NORMAL"
}

export function saleStatusLabel(value: string | null | undefined) {
  return SALE_STATUSES.find((item) => item.value === saleStatusOf(value))?.label ?? "Normal"
}

/** ok = vert, warn = orange, danger = rouge, blocked = gris foncé. */
export type HealthLevel = "ok" | "warn" | "danger" | "blocked"

export type CustomerHealth = {
  level: HealthLevel
  /** Titre court (« Retard de 45 j »). */
  title: string
  /** Phrases simples pour le vendeur. */
  lines: string[]
  /** Ventes permises : NONE (bloqué), CASH (comptant seulement), ANY. */
  allowed: "NONE" | "CASH" | "ANY"
}

/** Retard à partir duquel le client passe au rouge (jours après l'échéance). */
export const DANGER_OVERDUE_DAYS = 30

const DAY = 86_400_000

function tnd(millimes: number) {
  return `${Math.round(millimes / 1000).toLocaleString("fr-FR")} TND`
}

export function customerHealth(input: {
  saleStatus?: string | null
  alertNote?: string | null
  creditLimitMillimes?: number | null
  /** Pièces encore dues (BL déjà facturés exclus). */
  debts?: Array<{ totalMillimes: number; paidMillimes: number; dueDate?: string | Date | null; createdAt?: string | Date | null }>
  /** Délai de paiement par défaut (jours) quand une pièce n'a pas d'échéance. */
  paymentDays?: number | null
  now?: number
}): CustomerHealth {
  const now = input.now ?? Date.now()
  const status = saleStatusOf(input.saleStatus)
  const note = input.alertNote?.trim() || null
  let owed = 0
  let overdue = 0
  let oldest = 0
  for (const debt of input.debts ?? []) {
    const left = Math.max(0, debt.totalMillimes - debt.paidMillimes)
    if (!left) continue
    owed += left
    const due = debt.dueDate
      ? new Date(debt.dueDate).getTime()
      : debt.createdAt
        ? new Date(debt.createdAt).getTime() + (input.paymentDays ?? 7) * DAY
        : null
    if (due != null && due < now) {
      overdue += left
      oldest = Math.max(oldest, Math.floor((now - due) / DAY))
    }
  }
  const limit = input.creditLimitMillimes ?? 0
  const overLimit = limit > 0 && owed >= limit

  const lines: string[] = []
  if (status === "BLOCKED") lines.push("Vente bloquée par la direction : passez seulement encaisser.")
  if (status === "CASH_ONLY") lines.push("Comptant seulement : ni crédit, ni chèque, ni traite.")
  if (overdue > 0) lines.push(`${tnd(overdue)} en retard depuis ${oldest} j : encaissez avant de vendre.`)
  else if (owed > 0) lines.push(`Doit ${tnd(owed)} (pas encore échu).`)
  if (overLimit) lines.push(`Plafond de crédit atteint (${tnd(limit)}) : plus de crédit.`)
  if (note) lines.push(note)

  if (status === "BLOCKED") return { level: "blocked", title: "Vente bloquée", lines, allowed: "NONE" }
  if (overdue > 0 && oldest >= DANGER_OVERDUE_DAYS) return { level: "danger", title: `Retard de ${oldest} j`, lines, allowed: status === "CASH_ONLY" ? "CASH" : "ANY" }
  if (status === "CASH_ONLY") return { level: "danger", title: "Comptant seulement", lines, allowed: "CASH" }
  if (overLimit) return { level: "danger", title: "Plafond atteint", lines, allowed: "ANY" }
  if (overdue > 0) return { level: "warn", title: `Retard de ${oldest} j`, lines, allowed: "ANY" }
  if (note) return { level: "warn", title: "À lire avant de vendre", lines, allowed: "ANY" }
  return { level: "ok", title: owed > 0 ? `Doit ${tnd(owed)}` : "Client à jour", lines, allowed: "ANY" }
}

/** Moyens de paiement permis par le statut du client (le reste des droits du vendeur s'applique en plus). */
export function methodAllowedFor(status: string | null | undefined, method: string) {
  const value = saleStatusOf(status)
  if (value === "BLOCKED") return false
  if (value === "CASH_ONLY") return method === "CASH" || method === "TRANSFER" || method === "WITHHOLDING"
  return true
}

export const HEALTH_COLORS: Record<HealthLevel, string> = {
  ok: "#10b981",
  warn: "#f59e0b",
  danger: "#e11d48",
  blocked: "#475569",
}
