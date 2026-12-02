import { valueOf } from "@/lib/ops/packaging"

/** Façons de choisir les articles à compter. */
export const INVENTORY_SCOPES = [
  { value: "FULL", label: "Complet", hint: "Tous les articles en stock à cet emplacement." },
  { value: "RANDOM", label: "Tirage au hasard", hint: "L’application tire les articles : la liste ne peut pas être arrangée à l’avance." },
  { value: "TOP_VALUE", label: "Les plus chers en stock", hint: "Les articles qui pèsent le plus en valeur à cet emplacement." },
  { value: "TOP_SOLD", label: "Les plus vendus (30 jours)", hint: "Les articles qui sortent le plus de cet emplacement." },
  { value: "ACTIVITY", label: "Une activité", hint: "Tous les articles en stock d’une activité." },
  { value: "PICK", label: "Articles choisis", hint: "Vous cochez les articles à compter." },
] as const

export type InventoryScope = (typeof INVENTORY_SCOPES)[number]["value"]

export const INVENTORY_STATUS: Record<string, { label: string; tone: "accent" | "warn" | "good" | "neutral" }> = {
  COUNTING: { label: "Comptage en cours", tone: "accent" },
  COUNTED: { label: "Écarts à décider", tone: "warn" },
  CLOSED: { label: "Terminé", tone: "good" },
  CANCELLED: { label: "Annulé", tone: "neutral" },
}

export function scopeLabel(scope: string) {
  return INVENTORY_SCOPES.find((item) => item.value === scope)?.label ?? scope
}

export type InventoryCandidate = {
  productId: string
  /** Stock en pièces à l'emplacement. */
  onHand: number
  sellMillimes: number
  unitsPerCarton: number
  /** Pièces sorties (ventes) sur 30 jours à l'emplacement. */
  sold30: number
  activity: string
}

/** Mélange de Fisher-Yates (le hasard est injecté pour les tests). */
function shuffle<T>(items: T[], random: () => number) {
  const next = [...items]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1))
    ;[next[index], next[other]] = [next[other], next[index]]
  }
  return next
}

/** Articles à compter selon le type d'inventaire. */
export function pickSample(
  candidates: InventoryCandidate[],
  scope: string,
  options: { count?: number; productIds?: string[]; activity?: string | null; random?: () => number } = {},
): string[] {
  const count = Math.max(1, Math.min(200, Math.round(options.count ?? 10)))
  const inStock = candidates.filter((row) => row.onHand > 0)
  switch (scope) {
    case "FULL":
      return inStock.map((row) => row.productId)
    case "RANDOM":
      return shuffle(inStock, options.random ?? Math.random)
        .slice(0, count)
        .map((row) => row.productId)
    case "TOP_VALUE":
      return [...inStock]
        .sort((a, b) => valueOf(b.onHand, b.sellMillimes, b) - valueOf(a.onHand, a.sellMillimes, a))
        .slice(0, count)
        .map((row) => row.productId)
    case "TOP_SOLD":
      return candidates
        .filter((row) => row.sold30 > 0)
        .sort((a, b) => b.sold30 - a.sold30)
        .slice(0, count)
        .map((row) => row.productId)
    case "ACTIVITY":
      return inStock.filter((row) => row.activity === options.activity).map((row) => row.productId)
    case "PICK": {
      const known = new Set(candidates.map((row) => row.productId))
      return [...new Set(options.productIds ?? [])].filter((id) => known.has(id))
    }
    default:
      throw new Error("Type d’inventaire inconnu")
  }
}

export type InventoryLineFigures = {
  expectedQty: number | null
  countedQty: number | null
  unitsPerCarton: number
  costMillimes: number
  sellMillimes: number
}

/** Écart d'une ligne en pièces (compté − attendu), null tant qu'elle n'est pas comptée. */
export function lineGap(line: Pick<InventoryLineFigures, "expectedQty" | "countedQty">) {
  if (line.countedQty == null || line.expectedQty == null) return null
  return line.countedQty - line.expectedQty
}

/** Résumé d'un inventaire : justesse, manquants et surplus en pièces et en valeur. */
export function inventorySummary(lines: InventoryLineFigures[]) {
  const summary = { total: lines.length, counted: 0, exact: 0, shortUnits: 0, overUnits: 0, shortSell: 0, overSell: 0, shortCost: 0, overCost: 0, accuracy: 100 }
  for (const line of lines) {
    const gap = lineGap(line)
    if (gap == null) continue
    summary.counted += 1
    if (gap === 0) summary.exact += 1
    const pack = { unitsPerCarton: line.unitsPerCarton }
    if (gap < 0) {
      summary.shortUnits -= gap
      summary.shortSell += valueOf(-gap, line.sellMillimes, pack)
      summary.shortCost += valueOf(-gap, line.costMillimes, pack)
    } else if (gap > 0) {
      summary.overUnits += gap
      summary.overSell += valueOf(gap, line.sellMillimes, pack)
      summary.overCost += valueOf(gap, line.costMillimes, pack)
    }
  }
  summary.accuracy = summary.counted ? Math.round((summary.exact / summary.counted) * 100) : 100
  return summary
}

export const INVENTORY_DECISIONS = {
  SELLER: { label: "Ajuster · à la charge du vendeur", hint: "Le stock est corrigé ; la valeur au prix de revient est retenue au vendeur." },
  COMPANY: { label: "Ajuster · pour la société", hint: "Le stock est corrigé ; manquant passé en perte, surplus en produit." },
  NONE: { label: "Constat seulement", hint: "Le stock n’est pas touché (ex. erreur de comptage, à recompter)." },
} as const

export type InventoryDecision = keyof typeof INVENTORY_DECISIONS

/** Décisions possibles pour un écart : « à la charge du vendeur » seulement pour un manquant dans une voiture. */
export function decisionsFor(gap: number, hasSeller: boolean): InventoryDecision[] {
  if (gap === 0) return []
  return gap < 0 && hasSeller ? ["SELLER", "COMPANY", "NONE"] : ["COMPANY", "NONE"]
}

/** Le compteur ne valide pas son propre ajustement, sauf la Direction. */
export function canDecideOwn(input: { userId: string; role: string; counters: Array<string | null> }) {
  return input.role === "ADMIN" || !input.counters.includes(input.userId)
}
