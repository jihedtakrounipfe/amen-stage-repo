"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { Check, ShoppingBag, X } from "lucide-react"
import { useGrosPath } from "./site-context"
import { useShopCart } from "./cart-context"

export function ShopCartAddedPrompt({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const t = useTranslations("gros.cart")
  const shopHref = useGrosPath()
  const { itemCount } = useShopCart()
  const panierHref = shopHref("/gros/panier")

  if (!open) return null

  return (
    <div className="shop-cart-added-overlay" role="dialog" aria-modal="true" aria-labelledby="cart-added-title">
      <button type="button" className="shop-cart-added-backdrop" onClick={onClose} aria-label={t("continueShopping")} />
      <div className="shop-cart-added-dialog">
        <button type="button" className="shop-cart-added-close" onClick={onClose} aria-label={t("continueShopping")}>
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-start gap-3">
          <span className="shop-cart-added-icon">
            <Check className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1 pr-6">
            <h2 id="cart-added-title" className="text-base font-semibold text-[color:var(--ink)]">
              {t("addedTitle")}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[color:var(--muted)]">{t("addedMessage")}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Link href={panierHref} className="shop-btn-accent sm:flex-1" onClick={onClose}>
            <ShoppingBag className="h-4 w-4" />
            {t("viewCart", { count: itemCount })}
          </Link>
          <button type="button" className="shop-btn-outline sm:flex-1" onClick={onClose}>
            {t("continueShopping")}
          </button>
        </div>
      </div>
    </div>
  )
}
