/** Périodes de filtre communes à toute l'app, calculées à l'heure de Tunis. */
import { tnCalendar, tnMidnight } from "@/lib/ops/live"

export const PERIODS = [
  { key: "jour", label: "Aujourd’hui" },
  { key: "hier", label: "Hier" },
  { key: "7j", label: "7 jours" },
  { key: "mois", label: "Ce mois" },
  { key: "mois-1", label: "Mois précédent" },
  { key: "trimestre", label: "Ce trimestre" },
  { key: "annee", label: "Cette année" },
  { key: "annee-1", label: "Année précédente" },
  { key: "tout", label: "Tout" },
] as const

export type PeriodKey = (typeof PERIODS)[number]["key"]

export function isPeriodKey(value: string | null | undefined): value is PeriodKey {
  return PERIODS.some((period) => period.key === value)
}

export function periodLabel(key: PeriodKey) {
  return PERIODS.find((period) => period.key === key)?.label ?? key
}

/** Bornes [from, to[ de la période. `from` est null pour « Tout ». */
export function periodRange(key: PeriodKey, now = new Date()): { from: Date | null; to: Date; key: PeriodKey; label: string } {
  const { year, month, day } = tnCalendar(now)
  const today = tnMidnight(year, month, day)
  const tomorrow = new Date(today.getTime() + 86_400_000)
  const label = periodLabel(key)
  switch (key) {
    case "jour":
      return { from: today, to: tomorrow, key, label }
    case "hier":
      return { from: new Date(today.getTime() - 86_400_000), to: today, key, label }
    case "7j":
      return { from: new Date(today.getTime() - 6 * 86_400_000), to: tomorrow, key, label }
    case "mois":
      return { from: tnMidnight(year, month, 1), to: tnMidnight(year, month + 1, 1), key, label }
    case "mois-1":
      return { from: tnMidnight(year, month - 1, 1), to: tnMidnight(year, month, 1), key, label }
    case "trimestre": {
      const first = Math.floor((month - 1) / 3) * 3 + 1
      return { from: tnMidnight(year, first, 1), to: tnMidnight(year, first + 3, 1), key, label }
    }
    case "annee":
      return { from: tnMidnight(year, 1, 1), to: tnMidnight(year + 1, 1, 1), key, label }
    case "annee-1":
      return { from: tnMidnight(year - 1, 1, 1), to: tnMidnight(year, 1, 1), key, label }
    default:
      return { from: null, to: tomorrow, key: "tout", label: periodLabel("tout") }
  }
}

/** Filtre Prisma `createdAt` (ou autre champ date) pour la période. */
export function periodWhere(key: PeriodKey, now = new Date()) {
  const range = periodRange(key, now)
  return range.from ? { gte: range.from, lt: range.to } : { lt: range.to }
}

/** Onglets de période prêts pour OpsTabs, en conservant les autres paramètres d'URL. */
export function periodTabs(baseHref: string, current: PeriodKey, params: Record<string, string | undefined> = {}, param = "periode", defaultKey: PeriodKey = "mois") {
  return PERIODS.map((period) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) if (value && key !== param) query.set(key, value)
    if (period.key !== defaultKey) query.set(param, period.key)
    const qs = query.toString()
    return { href: `${baseHref}${qs ? `?${qs}` : ""}`, label: period.label, active: current === period.key }
  })
}
