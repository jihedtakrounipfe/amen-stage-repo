/** Rythme de passage demandé par le client. 1 = lundi … 7 = dimanche. */

export type VisitCadence = "EVERY_N_DAYS" | "WEEKDAY" | "BIWEEKLY"

export type VisitRuleInput = {
  cadence: string
  everyDays: number
  weekday: number | null
}

export function isoWeekday(date: Date) {
  const day = date.getDay()
  return day === 0 ? 7 : day
}

export function daysSince(date: Date | null, now = new Date()) {
  if (!date) return null
  return Math.floor((now.getTime() - date.getTime()) / 86_400_000)
}

export function ruleIsDue(rule: VisitRuleInput, lastVisitAt: Date | null, now = new Date()) {
  const weekday = isoWeekday(now)
  if (rule.cadence === "WEEKDAY") {
    if (rule.weekday && rule.weekday !== weekday) return false
    if (!lastVisitAt) return true
    return lastVisitAt.toDateString() !== now.toDateString()
  }
  if (rule.cadence === "BIWEEKLY") {
    if (rule.weekday && rule.weekday !== weekday) return false
    if (!lastVisitAt) return true
    return (daysSince(lastVisitAt, now) ?? 0) >= 14
  }
  const every = Math.max(1, rule.everyDays || 7)
  if (!lastVisitAt) return true
  return (daysSince(lastVisitAt, now) ?? 0) >= every
}

export function cadenceLabel(rule: VisitRuleInput) {
  const days = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
  if (rule.cadence === "WEEKDAY") return `Chaque ${days[rule.weekday || 1] || "semaine"}`
  if (rule.cadence === "BIWEEKLY") {
    return rule.weekday ? `Un ${days[rule.weekday]} sur deux` : "Tous les 14 jours"
  }
  return `Tous les ${Math.max(1, rule.everyDays || 7)} jours`
}
