"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { ShopAddToCartButton } from "./add-to-cart-button"

export function ShopProductCard({
  href,
  image,
  name,
  spec,
  moqLabel,
  moq,
  priceLabel,
  price,
  currency,
  cta,
  detailsCta,
  variant = "wholesale",
  productId,
  showAddToCart,
  showProductId = false,
}: {
  href: string
  image: string
  name: string
  spec: string
  moqLabel: string
  moq: string
  priceLabel: string
  price: string
  currency: string
  cta: string
  detailsCta?: string
  variant?: "retail" | "wholesale"
  productId?: string
  /** Retail : ajout au panier sur la carte (défaut true si productId présent). */
  showAddToCart?: boolean
  showProductId?: boolean
}) {
  const isRetail = variant === "retail"
  const viewLabel = detailsCta ?? cta
  const canAddToCart = isRetail && productId && showAddToCart !== false
  const showRef = isRetail && productId && showProductId

  return (
    <article className="shop-product-card group">
      <Link href={href} className="block">
        <div className="shop-product-media">
          {image ? (
            <Image
              src={image}
              alt={name}
              fill
              unoptimized
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="object-contain p-6 transition duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="shop-product-media__placeholder" aria-hidden>
              {name}
            </div>
          )}
        </div>
      </Link>
      <div className="shop-product-body">
        <Link href={href} className="group/title block">
          <h3 className="text-[0.9375rem] font-semibold leading-snug text-[color:var(--ink)] transition group-hover/title:text-[color:var(--brand)]">
            {name}
          </h3>
        </Link>
        <p className="mt-1 text-xs leading-5 text-[color:var(--muted)]">{spec}</p>
        {showRef ? (
          <p className="mt-1 font-mono text-[0.65rem] text-[color:var(--muted)]">{productId}</p>
        ) : null}

        <div className="mt-4 border-t border-[color:var(--line)] pt-4">
          {!isRetail ? (
            <div className="mb-3 flex items-baseline justify-between gap-2 text-sm">
              <span className="text-xs text-[color:var(--muted)]">{moqLabel}</span>
              <span className="font-medium text-[color:var(--ink-soft)]">{moq}</span>
            </div>
          ) : null}
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[0.6875rem] font-medium uppercase tracking-wider text-[color:var(--muted)]">
                {priceLabel}
              </p>
              <p className="mt-0.5 text-xl font-bold tracking-tight text-[color:var(--ink)]">
                {price}
                <span className="ml-1 text-xs font-medium text-[color:var(--muted)]">{currency}</span>
              </p>
            </div>
            {!canAddToCart ? (
              <Link
                href={href}
                className={cn("shop-product-cta", isRetail && "shop-product-cta-retail")}
              >
                {viewLabel}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>

          {canAddToCart ? (
            <div className="shop-product-actions">
              <ShopAddToCartButton
                productId={productId}
                compact
                className="shop-product-actions__cart"
              />
              <Link href={href} className="shop-product-actions__details">
                {viewLabel}
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  )
}
