"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import { Minus, Plus, Trash2 } from "lucide-react"
import { updateShopCartItem } from "@/app/actions/tritonis-shop-store"
import { formatShopMoney, shippingFeeFor } from "@/lib/tritonis-shop-commerce"

type Line = {
  id: string
  productId: string
  quantity: number
  name: string
  price: number
  currency: string
  imageUrl: string | null
  stockQty: number
}

export function TritonisShopCartView({
  items,
  locale,
  checkoutHref,
  catalogHref,
  productBaseHref,
  loginHref,
  loggedIn = false,
}: {
  items: Line[]
  locale: string
  checkoutHref: string
  catalogHref: string
  productBaseHref: string
  loginHref?: string
  loggedIn?: boolean
}) {
  const router = useRouter()
  const [, start] = useTransition()
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const shipping = shippingFeeFor("Canada", subtotal)
  const currency = items[0]?.currency || "CAD"

  function setQty(id: string, quantity: number) {
    start(async () => {
      await updateShopCartItem(id, quantity)
      router.refresh()
    })
  }

  if (!items.length) {
    return (
      <div className="rounded-2xl border border-[var(--ts-line)] bg-[var(--ts-bg-card)] p-10 text-center">
        <p className="text-lg font-semibold">Votre panier est vide</p>
        <p className="mt-2 text-sm text-[var(--ts-muted)]">Parcourez la boutique et ajoutez des articles à votre panier.</p>
        <Link href={catalogHref} className="ts-btn-accent mt-6 inline-flex">
          Continuer les achats
        </Link>
      </div>
    )
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <ul className="space-y-4">
        {items.map((item) => (
          <li key={item.id} className="flex gap-4 rounded-2xl border border-[var(--ts-line)] bg-[var(--ts-bg-card)] p-4">
            <Link href={`${productBaseHref}/${item.productId}`} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--ts-bg-alt)]">
              {item.imageUrl ? (
                <Image src={item.imageUrl} alt={item.name} fill className="object-contain p-2" sizes="96px" />
              ) : null}
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`${productBaseHref}/${item.productId}`} className="font-semibold hover:text-[var(--ts-brand)]">
                {item.name}
              </Link>
              <p className="mt-1 text-sm text-[var(--ts-muted)]">
                {formatShopMoney(item.price, item.currency, locale)}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center rounded-full border border-[var(--ts-line)]">
                  <button type="button" className="h-9 w-9" onClick={() => setQty(item.id, item.quantity - 1)} aria-label="Moins">
                    <Minus className="mx-auto h-3.5 w-3.5" />
                  </button>
                  <span className="w-7 text-center text-sm">{item.quantity}</span>
                  <button
                    type="button"
                    className="h-9 w-9"
                    onClick={() => setQty(item.id, Math.min(item.stockQty, item.quantity + 1))}
                    aria-label="Plus"
                  >
                    <Plus className="mx-auto h-3.5 w-3.5" />
                  </button>
                </div>
                <button type="button" className="inline-flex items-center gap-1 text-xs text-red-600" onClick={() => setQty(item.id, 0)}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Retirer
                </button>
              </div>
            </div>
            <p className="hidden text-sm font-semibold sm:block">
              {formatShopMoney(item.price * item.quantity, item.currency, locale)}
            </p>
          </li>
        ))}
      </ul>

      <aside className="h-fit rounded-2xl border border-[var(--ts-line)] bg-[var(--ts-bg-card)] p-6">
        <h2 className="text-lg font-semibold">Récapitulatif</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt>Sous-total</dt>
            <dd>{formatShopMoney(subtotal, currency, locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Livraison (Canada)</dt>
            <dd>{shipping === 0 ? "Offerte" : formatShopMoney(shipping, currency, locale)}</dd>
          </div>
          <div className="flex justify-between border-t border-[var(--ts-line)] pt-3 text-base font-semibold">
            <dt>Total estimé</dt>
            <dd>{formatShopMoney(subtotal + shipping, currency, locale)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-[var(--ts-muted)]">Livraison offerte dès 150 $ CAD au Canada.</p>
        <Link
          href={
            loggedIn || !loginHref
              ? checkoutHref
              : `${loginHref}?next=${encodeURIComponent(checkoutHref)}`
          }
          className="ts-btn-accent mt-6 w-full"
        >
          Passer commande
        </Link>
        {!loggedIn ? (
          <p className="mt-3 text-center text-xs text-[var(--ts-muted)]">
            Un compte est requis pour valider la commande. Le panier reste utilisable sans connexion.
          </p>
        ) : null}
      </aside>
    </div>
  )
}
