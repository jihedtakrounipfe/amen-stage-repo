"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Loader2, ShoppingBag } from "lucide-react"
import { cn } from "@/lib/utils"
import { ShopCartAddedPrompt } from "./cart-added-prompt"
import { useShopCart } from "./cart-context"

export function ShopAddToCartButton({
  productId,
  className,
  compact = false,
}: {
  productId: string
  className?: string
  compact?: boolean
}) {
  const t = useTranslations("gros.cart")
  const { addItem, isReady } = useShopCart()
  const [showPrompt, setShowPrompt] = useState(false)

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!isReady) return

    const ok = await addItem(productId, 1)
    if (!ok) return
    setShowPrompt(true)
  }

  return (
    <>
      <button
        type="button"
        disabled={!isReady}
        onClick={handleClick}
        className={cn(
          compact ? "shop-product-cta shop-product-cta-card" : "shop-btn-accent shop-cart-add-btn",
          "disabled:opacity-60",
          className,
        )}
      >
        {!isReady ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
        {t("add")}
      </button>
      <ShopCartAddedPrompt open={showPrompt} onClose={() => setShowPrompt(false)} />
    </>
  )
}
