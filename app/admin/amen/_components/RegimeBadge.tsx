import { Badge } from "@/components/ui/badge"
import { RegimeType } from "@prisma/client"
import { cn } from "@/lib/utils"

interface RegimeBadgeProps {
  regime: RegimeType | null | undefined
  className?: string
}

const regimeConfig: Record<RegimeType, { label: string; className: string }> = {
  [RegimeType.FCR]: {
    label: "FCR",
    className: "bg-amen-primary/10 text-amen-primary border-amen-primary/30",
  },
  [RegimeType.ELECTRIC_HYBRID]: {
    label: "Électrique/Hybride",
    className: "bg-amen-accent/10 text-amen-accent border-amen-accent/30",
  },
  [RegimeType.FAMILLE]: {
    label: "Voiture FAMILLE",
    className: "bg-amen-primary-light/10 text-amen-primary-light border-amen-primary-light/30",
  },
  [RegimeType.STANDARD]: {
    label: "Standard",
    className: "bg-amen-gray-dark/50 text-amen-text-light border-amen-gray-dark",
  },
}

export function RegimeBadge({ regime, className }: RegimeBadgeProps) {
  if (!regime) {
    return (
      <Badge variant="outline" className={cn("border-amen-gray-dark text-amen-text-soft", className)}>
        Standard
      </Badge>
    )
  }

  const config = regimeConfig[regime]
  return (
    <Badge className={cn(config.className, className)}>
      {config.label}
    </Badge>
  )
}


