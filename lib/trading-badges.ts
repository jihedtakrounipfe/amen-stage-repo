import { Shield, Ship, Users, type LucideIcon } from "lucide-react"

export type VehicleBadgeType = "fcr" | "family" | "electric" | "hybrid"

export interface VehicleBadgeItem {
  type: VehicleBadgeType
  label: string
  icon: LucideIcon
}

const badgeIcons: Record<VehicleBadgeType, LucideIcon> = {
  fcr: Shield,
  family: Users,
  electric: Ship,
  hybrid: Ship,
}

export function vehicleBadgeClass(type: VehicleBadgeType): string {
  return `badge-vehicle badge-vehicle-${type}`
}

export function getVehicleBadges(input: {
  fuelType?: string | null
  eligibleFCR?: boolean
  eligibleFamilyProgram?: boolean
  /** Soft-hide famille badges on public catalogue (default true) */
  hideFamilyBadge?: boolean
  labels: {
    fcr: string
    family: string
    electric: string
    hybrid: string
  }
}): VehicleBadgeItem[] {
  const badges: VehicleBadgeItem[] = []
  const fuelTypeLower = input.fuelType?.toLowerCase() || ""
  const hideFamily = input.hideFamilyBadge !== false

  if (input.eligibleFCR) {
    badges.push({ type: "fcr", label: input.labels.fcr, icon: badgeIcons.fcr })
  }

  if (input.eligibleFamilyProgram && !hideFamily) {
    badges.push({ type: "family", label: input.labels.family, icon: badgeIcons.family })
  }

  if (fuelTypeLower.includes("électrique") || fuelTypeLower.includes("electric")) {
    badges.push({ type: "electric", label: input.labels.electric, icon: badgeIcons.electric })
  } else if (
    fuelTypeLower.includes("hybride") ||
    fuelTypeLower.includes("hybrid") ||
    fuelTypeLower.includes("phev")
  ) {
    badges.push({ type: "hybrid", label: input.labels.hybrid, icon: badgeIcons.hybrid })
  }

  return badges
}
