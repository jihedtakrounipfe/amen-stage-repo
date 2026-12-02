import { Badge } from "@/components/ui/badge"
import { vehicleBadgeClass, type VehicleBadgeItem } from "@/lib/trading-badges"
import { cn } from "@/lib/utils"

interface VehicleBadgeProps extends VehicleBadgeItem {
  className?: string
  iconClassName?: string
}

export function VehicleBadge({ label, type, icon: Icon, className, iconClassName }: VehicleBadgeProps) {
  return (
    <Badge
      className={cn(vehicleBadgeClass(type), className)}
      title={label}
    >
      <Icon className={cn("h-3.5 w-3.5 shrink-0", iconClassName)} />
      {label}
    </Badge>
  )
}

interface VehicleBadgeListProps {
  badges: VehicleBadgeItem[]
  className?: string
  iconClassName?: string
}

export function VehicleBadgeList({ badges, className, iconClassName }: VehicleBadgeListProps) {
  if (badges.length === 0) return null

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {badges.map((badge) => (
        <VehicleBadge key={badge.type + badge.label} {...badge} iconClassName={iconClassName} />
      ))}
    </div>
  )
}
