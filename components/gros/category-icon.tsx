import type { LucideIcon } from "lucide-react"
import { Boxes, Gamepad2, Headphones, Laptop, Plug, Smartphone, Wifi } from "lucide-react"
import type { ShopCategoryIcon } from "@/lib/amen-shop-catalog"

const ICONS: Record<ShopCategoryIcon, LucideIcon> = {
  phone: Smartphone,
  computer: Laptop,
  audio: Headphones,
  appliance: Plug,
  network: Wifi,
  power: Gamepad2,
}

export function ShopCategoryIconMark({
  icon,
  className,
}: {
  icon: ShopCategoryIcon
  className?: string
}) {
  const Icon = ICONS[icon] ?? Boxes
  return <Icon className={className} aria-hidden />
}
