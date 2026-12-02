export type DealTier = {
  minQty: number
  freeQty: number
  rebateBp: number
}

/** Palier atteint sur le volume d'achat de la période (gratuités + ristourne). */
export function matchDealTier(periodQty: number, tiers: DealTier[]): DealTier | null {
  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty)
  let matched: DealTier | null = null
  for (const tier of sorted) {
    if (periodQty >= tier.minQty) matched = tier
  }
  return matched
}

export function applyDeal(periodQty: number, tiers: DealTier[]): { freeQty: number; rebateBp: number } {
  const tier = matchDealTier(periodQty, tiers)
  if (!tier) return { freeQty: 0, rebateBp: 0 }
  return { freeQty: Math.max(0, tier.freeQty), rebateBp: Math.max(0, tier.rebateBp) }
}

/** La ristourne réduit la valeur d'achat avant frais. Les gratuités entrent au stock à coût nul via le CMP. */
export function rebateValue(goodsMillimes: number, rebateBp: number): number {
  return Math.round((goodsMillimes * rebateBp) / 10_000)
}
