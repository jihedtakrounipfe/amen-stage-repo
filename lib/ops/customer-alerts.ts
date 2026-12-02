/**
 * Alertes client et prochaine visite.
 * - Les alertes « règles » sont calculées en direct (crédit, retards, visites).
 * - Les alertes « IA » viennent des agents qui écrivent chaque nuit dans OpsCustomerInsight.
 */

export type AlertLevel = "info" | "warn" | "danger"
export type CustomerAlert = { level: AlertLevel; code: string; message: string; source: "regle" | "ia" }

const DAY = 86_400_000

function tnd(millimes: number) {
  return `${Math.round(millimes / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

export function ruleAlerts(input: {
  dueMillimes: number
  lateMillimes: number
  oldestLateDays: number | null
  creditLimitMillimes: number
  lastVisitAt: Date | null
  visitEveryDays: number
  monthSales: number
  now?: Date
}): CustomerAlert[] {
  const now = input.now ?? new Date()
  const alerts: CustomerAlert[] = []
  if (input.lateMillimes > 0) {
    alerts.push({
      level: "danger",
      code: "CREDIT_RETARD",
      message: `Retard de paiement : ${tnd(input.lateMillimes)}${input.oldestLateDays ? ` depuis ${input.oldestLateDays} j` : ""}`,
      source: "regle",
    })
  }
  if (input.creditLimitMillimes > 0) {
    if (input.dueMillimes > input.creditLimitMillimes) {
      alerts.push({ level: "danger", code: "PLAFOND_DEPASSE", message: `Plafond de crédit dépassé (${tnd(input.dueMillimes)} / ${tnd(input.creditLimitMillimes)})`, source: "regle" })
    } else if (input.dueMillimes >= input.creditLimitMillimes * 0.8) {
      alerts.push({ level: "warn", code: "PLAFOND_PROCHE", message: `Crédit proche du plafond (${tnd(input.dueMillimes)} / ${tnd(input.creditLimitMillimes)})`, source: "regle" })
    }
  }
  const every = Math.max(1, input.visitEveryDays || 7)
  if (!input.lastVisitAt) {
    alerts.push({ level: "info", code: "JAMAIS_VISITE", message: "Jamais visité", source: "regle" })
  } else {
    const since = Math.floor((now.getTime() - input.lastVisitAt.getTime()) / DAY)
    if (since > every) {
      alerts.push({ level: since > every * 2 ? "danger" : "warn", code: "VISITE_RETARD", message: `Pas visité depuis ${since} j (rythme ${every} j)`, source: "regle" })
    }
  }
  if (input.monthSales === 0 && input.lastVisitAt) {
    alerts.push({ level: "info", code: "SANS_ACHAT_MOIS", message: "Aucun achat ce mois-ci", source: "regle" })
  }
  return alerts
}

/** Lit les alertes écrites par les agents en ignorant tout ce qui n'a pas la bonne forme. */
export function parseAiAlerts(value: unknown): CustomerAlert[] {
  if (!Array.isArray(value)) return []
  const out: CustomerAlert[] = []
  for (const item of value.slice(0, 10)) {
    if (!item || typeof item !== "object") continue
    const row = item as Record<string, unknown>
    const message = typeof row.message === "string" ? row.message.trim().slice(0, 240) : ""
    if (!message) continue
    const level: AlertLevel = row.level === "danger" || row.level === "warn" ? row.level : "info"
    const code = typeof row.code === "string" ? row.code.slice(0, 40) : "IA"
    out.push({ level, code, message, source: "ia" })
  }
  return out
}

/** Prochaine visite : celle de l'IA si elle existe, sinon dernière visite + rythme (au plus tôt aujourd'hui). */
export function nextVisit(input: {
  aiNextVisitAt: Date | null | undefined
  aiReason?: string | null
  lastVisitAt: Date | null
  visitEveryDays: number
  now?: Date
}): { at: Date; source: "ia" | "rythme"; reason: string | null } {
  const now = input.now ?? new Date()
  if (input.aiNextVisitAt) return { at: input.aiNextVisitAt, source: "ia", reason: input.aiReason ?? null }
  const every = Math.max(1, input.visitEveryDays || 7)
  const planned = input.lastVisitAt ? new Date(input.lastVisitAt.getTime() + every * DAY) : now
  return { at: planned < now ? now : planned, source: "rythme", reason: null }
}

export function sortAlerts(alerts: CustomerAlert[]) {
  const rank: Record<AlertLevel, number> = { danger: 0, warn: 1, info: 2 }
  return [...alerts].sort((a, b) => rank[a.level] - rank[b.level])
}
