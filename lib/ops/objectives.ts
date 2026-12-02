export type ObjectivePace = {
  expectedMillimes: number
  gapMillimes: number
  behind: boolean
  progressBp: number
}

/** Retard prévisionnel : le réalisé est en dessous de 85 % du rythme linéaire du mois. */
export function objectivePace(
  targetMillimes: number,
  achievedMillimes: number,
  day: number,
  daysInMonth: number,
): ObjectivePace {
  const safeDays = Math.max(1, daysInMonth)
  const safeDay = Math.min(Math.max(1, day), safeDays)
  const expected = Math.round((targetMillimes * safeDay) / safeDays)
  const gap = expected - achievedMillimes
  const progressBp = targetMillimes <= 0 ? 10_000 : Math.round((achievedMillimes * 10_000) / targetMillimes)
  const paceBp = expected <= 0 ? 10_000 : Math.round((achievedMillimes * 10_000) / expected)
  return {
    expectedMillimes: expected,
    gapMillimes: gap,
    behind: gap > 0 && paceBp < 8500,
    progressBp,
  }
}

export function isOverdue(dueDate: Date, paidMillimes: number, totalMillimes: number, now = new Date()): boolean {
  if (paidMillimes >= totalMillimes) return false
  return dueDate.getTime() < now.getTime()
}

/* ---------- Objectifs flexibles (mois ou année, article, indicateurs en nombre) ---------- */

export const MONEY_METRICS = ["TURNOVER", "MARGIN", "COLLECTION"] as const
export const COUNT_METRICS = ["QUANTITY", "VISITS", "NEW_CUSTOMERS", "ACTIVE_CUSTOMERS"] as const
export type GoalMetric = (typeof MONEY_METRICS)[number] | (typeof COUNT_METRICS)[number]

export function isMoneyMetric(metric: string) {
  return (MONEY_METRICS as readonly string[]).includes(metric)
}

const TN_OFFSET = 3_600_000
const tnMidnightUtc = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day) - TN_OFFSET)

/** Bornes (heure de Tunis) d'un objectif : « 2026-11 » → le mois, « 2026 » → l'année. */
export function goalRange(key: string) {
  if (/^\d{4}$/.test(key)) {
    const year = Number(key)
    const from = tnMidnightUtc(year, 1, 1)
    const to = tnMidnightUtc(year + 1, 1, 1)
    return { from, to, totalDays: Math.round((to.getTime() - from.getTime()) / 86_400_000), period: "YEAR" as const }
  }
  const [year, month] = key.split("-").map(Number)
  const from = tnMidnightUtc(year, month, 1)
  const to = tnMidnightUtc(year, month + 1, 1)
  return { from, to, totalDays: Math.round((to.getTime() - from.getTime()) / 86_400_000), period: "MONTH" as const }
}

/** Jours écoulés (jour en cours compris) dans la période, bornés à [0, total]. */
export function elapsedDays(range: { from: Date; to: Date; totalDays: number }, now = new Date()) {
  if (now.getTime() < range.from.getTime()) return 0
  if (now.getTime() >= range.to.getTime()) return range.totalDays
  return Math.min(range.totalDays, Math.floor((now.getTime() - range.from.getTime()) / 86_400_000) + 1)
}

export type GoalPace = {
  progressBp: number
  expected: number
  /** Réalisé − attendu au rythme du calendrier (positif = en avance). */
  lead: number
  behind: boolean
  done: boolean
  /** À faire par jour restant pour atteindre la cible. */
  perDayNeeded: number
  /** Projection en fin de période au rythme actuel. */
  projected: number
  daysLeft: number
}

/** `finished` : la période est terminée (plus aucun jour pour rattraper). */
export function goalPace(target: number, actual: number, elapsed: number, totalDays: number, finished = false): GoalPace {
  const total = Math.max(1, totalDays)
  const done = target > 0 && actual >= target
  const expected = Math.round((target * Math.min(elapsed, total)) / total)
  // Le jour en cours compte encore comme un jour pour vendre.
  const daysLeft = finished ? 0 : elapsed <= 0 ? total : Math.max(1, total - elapsed + 1)
  const paceBp = expected <= 0 ? 10_000 : Math.round((actual * 10_000) / expected)
  return {
    progressBp: target <= 0 ? 10_000 : Math.round((actual * 10_000) / target),
    expected,
    lead: actual - expected,
    behind: !done && expected > 0 && paceBp < 8500,
    done,
    perDayNeeded: done || daysLeft <= 0 ? 0 : Math.ceil((target - actual) / daysLeft),
    projected: elapsed > 0 ? Math.round((actual * total) / Math.min(elapsed, total)) : 0,
    daysLeft,
  }
}
