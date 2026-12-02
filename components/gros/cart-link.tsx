"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { ShoppingBag } from "lucide-react"
import { useGrosPath } from "./site-context"
import { useShopCart } from "./cart-context"

export function ShopCartLink({ className }: { className?: string }) {
  const t = useTranslations("gros.cart")
  const shopHref = useGrosPath()
  const { itemCount, isReady } = useShopCart()
  const href = shopHref("/gros/panier")

  return (
    <Link
      href={href}
      className={className ?? "relative inline-flex h-11 w-11 items-center justify-center text-[color:var(--ink)] transition hover:text-[color:var(--brand)]"}
      aria-label={t("title")}
    >
      <ShoppingBag className="h-5 w-5" />
      {isReady && itemCount > 0 ? (
        <span className="shop-cart-badge">{itemCount > 99 ? "99+" : itemCount}</span>
      ) : null}
    </Link>
  )
}
