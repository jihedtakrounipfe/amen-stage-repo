/**
 * Activités de la société. Chaque article appartient à une activité ; chaque utilisateur peut
 * être limité à certaines activités (sinon il les voit toutes). Les chiffres se lisent par activité.
 */
export const ACTIVITIES = [
  { value: "GROS", label: "Gros alimentaire", short: "Alimentaire", color: "#16a34a" },
  { value: "GROS_AUTRES", label: "Gros autres produits", short: "Autres produits", color: "#0284c7" },
  { value: "VOITURES", label: "Commerce de voitures", short: "Voitures", color: "#7c3aed" },
  { value: "SOURCING", label: "Importation / négoce", short: "Import", color: "#ea580c" },
  { value: "DETAIL", label: "Détail (boutique, web)", short: "Détail", color: "#db2777" },
] as const

export type ActivityKey = (typeof ACTIVITIES)[number]["value"]

export function isActivity(value: unknown): value is ActivityKey {
  return ACTIVITIES.some((item) => item.value === value)
}

export function activityInfo(value: string | null | undefined) {
  return ACTIVITIES.find((item) => item.value === value)
}

/** Activités d'articles vendus en stock (les voitures se gèrent au numéro de châssis). */
export const STOCK_ACTIVITIES = ACTIVITIES.filter((item) => item.value !== "VOITURES")

/** Un utilisateur sans activité attribuée les voit toutes. */
export function canSeeActivity(ctx: { activities: string[] }, activity: string | null | undefined) {
  if (!ctx.activities.length) return true
  return Boolean(activity && ctx.activities.includes(activity))
}

/** Activité d'une vente : celle de ses articles s'ils sont tous de la même, sinon la première. */
export function saleActivity(activities: Array<string | null | undefined>, fallback: ActivityKey = "GROS"): ActivityKey {
  const known = activities.filter(isActivity)
  if (!known.length) return fallback
  const counts = new Map<ActivityKey, number>()
  for (const value of known) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
}
