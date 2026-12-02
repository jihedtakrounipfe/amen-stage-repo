import {
  Boxes,
  Building2,
  Coffee,
  Croissant,
  Hotel,
  Newspaper,
  Pill,
  ShoppingBasket,
  ShoppingCart,
  Store,
  User,
  UtensilsCrossed,
  Warehouse,
  type LucideIcon,
} from "lucide-react"
import { CUSTOMER_TYPES, customerType, type CustomerTypeIcon } from "@/lib/ops/customer-types"

export const CUSTOMER_TYPE_ICONS: Record<CustomerTypeIcon, LucideIcon> = {
  warehouse: Warehouse,
  boxes: Boxes,
  store: Store,
  "shopping-basket": ShoppingBasket,
  "shopping-cart": ShoppingCart,
  newspaper: Newspaper,
  hotel: Hotel,
  utensils: UtensilsCrossed,
  coffee: Coffee,
  croissant: Croissant,
  pill: Pill,
  building: Building2,
  user: User,
}

/** Pastille colorée avec icône : le type du client se reconnaît d'un coup d'œil. */
export function CustomerTypeBadge({ value, compact }: { value: string; compact?: boolean }) {
  const type = customerType(value)
  const Icon = CUSTOMER_TYPE_ICONS[type.icon]
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full py-0.5 pl-1 pr-2.5 text-[11px] font-semibold"
      style={{ backgroundColor: `${type.color}14`, color: type.color }}
      title={type.label}
    >
      <span className="flex h-4 w-4 items-center justify-center rounded-full text-white" style={{ backgroundColor: type.color }}>
        <Icon className="h-2.5 w-2.5" strokeWidth={2.5} />
      </span>
      {compact ? type.label.split(" ")[0] : type.label}
    </span>
  )
}

/** Liste déroulante des types : épicerie, superette, grossiste d'abord, puis les autres. */
export function CustomerTypeOptions() {
  return (
    <>
      {CUSTOMER_TYPES.map((type) => (
        <option key={type.value} value={type.value}>
          {type.label}
        </option>
      ))}
    </>
  )
}
