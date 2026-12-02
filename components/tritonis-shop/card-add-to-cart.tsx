"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, ShoppingBag } from "lucide-react"
import { addToShopCart } from "@/app/actions/tritonis-shop-store"
import { TritonisShopCartAddedPrompt } from "./cart-added-prompt"

export function TritonisShopCardAddToCart({
  productId,
  stockQty,
  cartHref,
  label = "Ajouter au panier",
}: {
  productId: string
  stockQty: number
  cartHref: string
  label?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const out = stockQty <= 0

  function add(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (out || pending) return
    setError(null)
    start(async () => {
      const result = await addToShopCart(productId, 1)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setOpen(true)
      router.refresh()
    })
  }

  return (
    <div className="ts-product-cart-wrap">
      <button type="button" className="ts-product-cta" disabled={out || pending} onClick={add} title={error || undefined}>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShoppingBag className="h-3.5 w-3.5" />}
        {out ? "Rupture" : pending ? "Ajout…" : label}
      </button>
      <TritonisShopCartAddedPrompt open={open} cartHref={cartHref} onClose={() => setOpen(false)} />
    </div>
  )
}
