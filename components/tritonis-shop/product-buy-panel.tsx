import { BadgeCheck, ShieldCheck, Truck } from "lucide-react"
import { TritonisShopAddToCart } from "./add-to-cart"
import { TritonisShopPrice } from "./price"

export function TritonisShopProductBuyPanel({
  price,
  productId,
  stockQty,
  cartHref,
  loginHref,
  inWishlist = false,
  loggedIn = false,
  currency,
  locale = "fr",
}: {
  price: number
  productId: string
  stockQty: number
  cartHref: string
  loginHref: string
  inWishlist?: boolean
  loggedIn?: boolean
  currency: string
  locale?: string
}) {
  const trust = [
    { icon: Truck, text: "Livraison internationale" },
    { icon: ShieldCheck, text: "Paiement sécurisé" },
    { icon: BadgeCheck, text: "Suivi de colis dès l’expédition" },
  ]

  return (
    <div className="ts-buy-panel">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={
            stockQty > 0
              ? "ts-badge !bg-emerald-500/15 !text-emerald-700 dark:!text-emerald-300"
              : "ts-badge !bg-amber-500/15 !text-amber-800 dark:!text-amber-200"
          }
        >
          {stockQty > 0 ? "En stock" : "Rupture"}
        </span>
      </div>

      <p className="mt-6 text-sm font-semibold uppercase tracking-wider text-[var(--ts-muted)]">Prix unitaire</p>
      <TritonisShopPrice amount={price} currency={currency} locale={locale} size="lg" />

      <div className="mt-8">
        <TritonisShopAddToCart
          productId={productId}
          stockQty={stockQty}
          cartHref={cartHref}
          loginHref={loginHref}
          inWishlist={inWishlist}
          loggedIn={loggedIn}
        />
      </div>

      <ul className="mt-8 space-y-3 border-t border-[var(--ts-line)] pt-6">
        {trust.map((item) => (
          <li key={item.text} className="flex items-center gap-3 text-sm text-[var(--ts-ink-soft)]">
            <item.icon className="h-4 w-4 shrink-0 text-[var(--ts-brand)]" />
            {item.text}
          </li>
        ))}
      </ul>

      <dl className="mt-6 space-y-2 rounded-xl border border-[var(--ts-line)] bg-[var(--ts-bg-alt)] p-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-[var(--ts-muted)]">Référence</dt>
          <dd className="font-mono text-xs font-medium">{productId}</dd>
        </div>
      </dl>
    </div>
  )
}
