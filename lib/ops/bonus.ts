import type { BonusConfig } from "@/lib/ops/config"
import { clamp } from "@/lib/ops/money"

export type MarginSlice = {
  collectedMarginMillimes: number
  marginBp: number
}

export function pointsForSlices(slices: MarginSlice[], config: BonusConfig, carryPointsX10: number): number {
  let points = carryPointsX10
  for (const slice of slices) {
    const band = config.bands.find(
      (item) => slice.marginBp >= item.minMarginBp && slice.marginBp < item.maxMarginBp,
    )
    if (!band || config.sliceMillimes <= 0) continue
    const slicesCount = Math.floor(slice.collectedMarginMillimes / config.sliceMillimes)
    points += slicesCount * band.pointsPerSliceX10
  }
  return points
}

export function tierAmount(pointsX10: number, config: BonusConfig): number {
  const tiers = [...config.monthlyTiers].sort((a, b) => a.minPointsX10 - b.minPointsX10)
  let amount = 0
  for (const tier of tiers) {
    if (pointsX10 >= tier.minPointsX10) amount = tier.amountMillimes
  }
  return amount
}

/**
 * Prime mensuelle plafonnée. Jamais négative : les retours réduisent les points,
 * le plancher de paiement reste 0. Le reliquat de points négatifs est reporté.
 */
export function monthlyBonus(
  slices: MarginSlice[],
  config: BonusConfig,
  carryPointsX10 = 0,
): { pointsX10: number; amountMillimes: number; nextCarryPointsX10: number } {
  const raw = pointsForSlices(slices, config, carryPointsX10)
  const payablePoints = Math.max(0, raw)
  const uncapped = tierAmount(payablePoints, config)
  return {
    pointsX10: raw,
    amountMillimes: clamp(uncapped, 0, config.monthlyCapMillimes),
    nextCarryPointsX10: Math.min(0, raw),
  }
}

/** Complément annuel = formule annuelle − primes déjà payées, plafonné, jamais négatif. */
export function annualComplement(yearlyPointsX10: number, alreadyPaidMillimes: number, config: BonusConfig): number {
  if (yearlyPointsX10 < config.annualPointThresholdX10) return 0
  const gap = config.annualAmountMillimes - alreadyPaidMillimes
  return clamp(gap, 0, config.annualCapMillimes)
}

export function teamBonus(
  collectedMarginMillimes: number,
  objectiveMarginMillimes: number,
  collectionBp: number,
  config: BonusConfig,
): number {
  if (collectionBp < config.teamCollectionMinBp) return 0
  const above = collectedMarginMillimes - objectiveMarginMillimes
  if (above <= 0) return 0
  const raw = Math.round((above * config.teamRateBp) / 10_000)
  return clamp(raw, 0, config.teamCapMillimes)
}
