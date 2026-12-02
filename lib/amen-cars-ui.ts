import { formatInteger } from "@/lib/money"

export function formatCarsPrice(amount: number, locale: string) {
  if (!Number.isFinite(amount) || amount <= 0) return null
  const value = Math.round(amount)
  const digits = formatInteger({ value, locale }).replace(/\s/g, "")
  return `${digits} DT`
}

export function formatCarsPostedAt(date: Date, locale: string) {
  const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000))
  if (locale.startsWith("ar")) {
    if (days === 0) return "اليوم"
    if (days === 1) return "أمس"
    return `منذ ${days} أيام`
  }
  if (locale.startsWith("en")) {
    if (days === 0) return "Today"
    if (days === 1) return "Yesterday"
    return `${days} days ago`
  }
  if (days === 0) return "Aujourd’hui"
  if (days === 1) return "Hier"
  return `Il y a ${days} jours`
}

export const CARS_PRICE_PRESETS = [
  20000, 30000, 40000, 50000, 60000, 80000, 100000, 150000, 200000, 300000,
]

export const CARS_MAX_KM_PRESETS = [
  30000, 50000, 75000, 100000, 125000, 150000, 200000, 250000, 300000, 400000,
]

export function buildCarsMinYearOptions(fromYear = 1995) {
  const current = new Date().getFullYear()
  const years: number[] = []
  for (let year = current; year >= fromYear; year -= 1) years.push(year)
  return years
}

/** Parse les modèles depuis query string (?model=208&model=308 ou model=208,308). */
export function parseAmenCarsModels(model?: string | string[]): string[] {
  if (!model) return []
  if (Array.isArray(model)) return model.map((entry) => entry.trim()).filter(Boolean)
  return model
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
}
