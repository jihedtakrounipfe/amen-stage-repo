import { cn } from "@/lib/utils"
import { getPublicVehicleBadgeKind } from "@/lib/vehicle-status"

type VehicleStatusBadgeProps = {
  status: string
  condition?: string | null
  soldLabel: string
  unavailableLabel?: string
  incomingLabel?: string
  className?: string
}

export function VehicleStatusBadge({
  status,
  condition,
  soldLabel,
  unavailableLabel = "Indisponible",
  incomingLabel = "En arrivage",
  className,
}: VehicleStatusBadgeProps) {
  const kind = getPublicVehicleBadgeKind(status, condition)
  if (!kind) return null

  const label =
    kind === "sold"
      ? soldLabel
      : kind === "unavailable"
        ? unavailableLabel
        : incomingLabel

  const tone =
    kind === "sold"
      ? "border-white bg-red-600 text-white"
      : kind === "unavailable"
        ? "border-white bg-slate-700 text-white"
        : "border-white bg-amber-600 text-white"

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-lg border-2 px-5 py-2 text-sm font-extrabold uppercase tracking-[0.14em] shadow-xl",
        tone,
        className
      )}
    >
      {label}
    </span>
  )
}

type VehicleStatusOverlayProps = {
  status: string
  condition?: string | null
  soldLabel: string
  unavailableLabel?: string
  incomingLabel?: string
}

/** Assombrit la photo et affiche le badge public. */
export function VehicleStatusOverlay({
  status,
  condition,
  soldLabel,
  unavailableLabel,
  incomingLabel,
}: VehicleStatusOverlayProps) {
  if (!getPublicVehicleBadgeKind(status, condition)) return null

  return (
    <>
      <div className="absolute inset-0 z-[1] bg-black/45" aria-hidden />
      <VehicleStatusBadge
        status={status}
        condition={condition}
        soldLabel={soldLabel}
        unavailableLabel={unavailableLabel}
        incomingLabel={incomingLabel}
        className="absolute left-1/2 top-1/2 z-[2] -translate-x-1/2 -translate-y-1/2"
      />
    </>
  )
}
