import Link from "next/link"
import { Heart, MapPin, Package, UserRound } from "lucide-react"

export function TritonisShopAccountNav({
  accountHref,
  ordersHref,
  addressesHref,
  wishlistHref,
  active,
}: {
  accountHref: string
  ordersHref: string
  addressesHref: string
  wishlistHref: string
  active: "profile" | "orders" | "addresses" | "wishlist"
}) {
  const items = [
    { href: accountHref, id: "profile" as const, label: "Profil", icon: UserRound },
    { href: ordersHref, id: "orders" as const, label: "Commandes", icon: Package },
    { href: addressesHref, id: "addresses" as const, label: "Adresses", icon: MapPin },
    { href: wishlistHref, id: "wishlist" as const, label: "Favoris", icon: Heart },
  ]

  return (
    <nav className="flex flex-wrap gap-2">
      {items.map((item) => {
        const Icon = item.icon
        const on = item.id === active
        return (
          <Link
            key={item.id}
            href={item.href}
            className={on ? "ts-btn-accent !h-10 text-sm" : "ts-btn-outline !h-10 text-sm"}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
