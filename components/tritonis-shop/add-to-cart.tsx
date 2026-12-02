"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Heart, Minus, Plus, ShoppingBag } from "lucide-react"
import { addToShopCart, toggleShopWishlist } from "@/app/actions/tritonis-shop-store"
import { TritonisShopCartAddedPrompt } from "./cart-added-prompt"

export function TritonisShopAddToCart({
  productId,
  stockQty,
  cartHref,
  loginHref,
  inWishlist = false,
  loggedIn = false,
}: {
  productId: string
  stockQty: number
  cartHref: string
  loginHref: string
  inWishlist?: boolean
  loggedIn?: boolean
}) {
  const router = useRouter()
  const [qty, setQty] = useState(1)
  const [saved, setSaved] = useState(inWishlist)
  const [message, setMessage] = useState<string | null>(null)
  const [added, setAdded] = useState(false)
  const [pending, start] = useTransition()
  const out = stockQty <= 0

  function add() {
    setMessage(null)
    start(async () => {
      const result = await addToShopCart(productId, qty)
      if (!result.ok) {
        setMessage(result.error)
        return
      }
      setMessage("Ajouté au panier")
      setAdded(true)
      router.refresh()
    })
  }

  function wish() {
    start(async () => {
      const result = await toggleShopWishlist(productId)
      if (!result.ok) {
        router.push(loginHref)
        return
      }
      setSaved(result.saved)
    })
  }

  return (
    <div className="space-y-4">
      {out ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Rupture de stock — soyez notifié via votre compte ou contactez-nous.
        </p>
      ) : (
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-full border border-[var(--ts-line)]">
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center"
              onClick={() => setQty((n) => Math.max(1, n - 1))}
              aria-label="Moins"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-sm font-semibold">{qty}</span>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center"
              onClick={() => setQty((n) => Math.min(stockQty, n + 1))}
              aria-label="Plus"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-[var(--ts-muted)]">{stockQty} en stock</p>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
        <button type="button" className="ts-btn-accent w-full" disabled={out || pending} onClick={add}>
          <ShoppingBag className="h-4 w-4" />
          {pending ? "Ajout…" : "Ajouter au panier"}
        </button>
        <button type="button" className="ts-btn-outline w-full" onClick={wish} disabled={pending}>
          <Heart className={`h-4 w-4 ${saved ? "fill-[var(--ts-brand)] text-[var(--ts-brand)]" : ""}`} />
          {saved ? "Dans vos favoris" : loggedIn ? "Ajouter aux favoris" : "Favoris (connexion)"}
        </button>
      </div>

      {message && message !== "Ajouté au panier" ? (
        <p className="text-sm text-[var(--ts-brand)]">{message}</p>
      ) : null}
      <TritonisShopCartAddedPrompt open={added} cartHref={cartHref} onClose={() => setAdded(false)} />
    </div>
  )
}
