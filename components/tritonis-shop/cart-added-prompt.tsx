"use client"

import Link from "next/link"
import { Check, ShoppingBag, X } from "lucide-react"

export function TritonisShopCartAddedPrompt({
  open,
  cartHref,
  onClose,
}: {
  open: boolean
  cartHref: string
  onClose: () => void
}) {
  if (!open) return null

  return (
    <div className="ts-cart-added-overlay" role="dialog" aria-modal="true" aria-labelledby="ts-cart-added-title">
      <button type="button" className="ts-cart-added-backdrop" onClick={onClose} aria-label="Continuer les achats" />
      <div className="ts-cart-added-dialog">
        <button type="button" className="ts-cart-added-close" onClick={onClose} aria-label="Fermer">
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-start gap-3">
          <span className="ts-cart-added-icon">
            <Check className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1 pr-6">
            <h2 id="ts-cart-added-title" className="text-base font-semibold">
              Ajouté au panier
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--ts-muted)]">
              L’article est dans votre panier. Vous pouvez continuer ou passer à la commande.
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Link href={cartHref} className="ts-btn-accent sm:flex-1" onClick={onClose}>
            <ShoppingBag className="h-4 w-4" />
            Voir le panier
          </Link>
          <button type="button" className="ts-btn-outline sm:flex-1" onClick={onClose}>
            Continuer
          </button>
        </div>
      </div>
    </div>
  )
}
