import type { VehicleStatus } from "@prisma/client"

export function isVehicleSold(status: VehicleStatus | string | null | undefined): boolean {
  return status === "SOLD"
}

/** Neuf : indisponible. */
export function isVehicleUnavailable(
  status: VehicleStatus | string | null | undefined
): boolean {
  return status === "SOLD_OUT"
}

/** Neuf : en arrivage. */
export function isVehicleIncoming(
  status: VehicleStatus | string | null | undefined
): boolean {
  return status === "INCOMING"
}

/** Masqué = invisible côté client. */
export function isVehicleHidden(
  status: VehicleStatus | string | null | undefined
): boolean {
  return status === "HIDDEN"
}

const NEUF_STATUSES = new Set<string>([
  "AVAILABLE",
  "SOLD_OUT",
  "INCOMING",
  "HIDDEN",
])

/**
 * Occasion = AVAILABLE | SOLD | HIDDEN
 * Neuf = AVAILABLE | SOLD_OUT | INCOMING | HIDDEN
 */
export function normalizeVehicleStatusForCondition(
  status: string | null | undefined,
  condition: string | null | undefined
): VehicleStatus {
  if (condition === "occasion") {
    if (status === "SOLD" || status === "HIDDEN") return status
    return "AVAILABLE"
  }
  if (status && NEUF_STATUSES.has(status)) {
    return status as VehicleStatus
  }
  return "AVAILABLE"
}

export type PublicVehicleBadgeKind = "sold" | "unavailable" | "incoming" | null

/** Badge / overlay public selon le type de véhicule. */
export function getPublicVehicleBadgeKind(
  status: VehicleStatus | string | null | undefined,
  condition?: string | null
): PublicVehicleBadgeKind {
  if (isVehicleHidden(status)) return null
  if (condition === "occasion" && isVehicleSold(status)) return "sold"
  if (condition === "neuf" && isVehicleUnavailable(status)) return "unavailable"
  if (condition === "neuf" && isVehicleIncoming(status)) return "incoming"
  if (!condition && isVehicleSold(status)) return "sold"
  if (!condition && isVehicleUnavailable(status)) return "unavailable"
  if (!condition && isVehicleIncoming(status)) return "incoming"
  return null
}

/** Empêche devis / WhatsApp (vendu, indisponible — pas en arrivage). */
export function isVehicleOffMarket(
  status: VehicleStatus | string | null | undefined,
  condition?: string | null
): boolean {
  const kind = getPublicVehicleBadgeKind(status, condition)
  return kind === "sold" || kind === "unavailable"
}

/** Catalogue occasion : disponibles + vendues (badge). */
export const PUBLIC_OCCASION_STATUSES: VehicleStatus[] = ["AVAILABLE", "SOLD"]

/**
 * Catalogue neuf : visibles côté client.
 * HIDDEN est volontairement exclu.
 */
export const PUBLIC_NEUF_STATUSES: VehicleStatus[] = [
  "AVAILABLE",
  "SOLD_OUT",
  "INCOMING",
]

/** @deprecated Prefer PUBLIC_OCCASION_STATUSES / PUBLIC_NEUF_STATUSES */
export const PUBLIC_VEHICLE_STATUSES: VehicleStatus[] = [
  "AVAILABLE",
  "SOLD",
  "SOLD_OUT",
  "INCOMING",
]

export function publicVehicleStatusOrder(status: VehicleStatus | string): number {
  if (status === "AVAILABLE") return 0
  if (status === "INCOMING") return 1
  if (status === "SOLD" || status === "SOLD_OUT") return 2
  return 3
}

export function adminStatusLabel(
  status: VehicleStatus | string,
  condition?: string | null
): string {
  if (status === "AVAILABLE") return "Disponible"
  if (status === "SOLD") return "Vendu"
  if (status === "SOLD_OUT") return "Indisponible"
  if (status === "INCOMING") return "En arrivage"
  if (status === "HIDDEN") return "Masqué"
  if (status === "RESERVED") return condition === "neuf" ? "En arrivage" : "Réservé"
  return String(status)
}
