"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { ArrowRight } from "lucide-react"
import {
  formatTritonisShopProductName,
  tritonisShopProductImageUrl,
  type TritonisShopProductRow,
} from "@/lib/tritonis-shop-catalog"
import { getLocalizedText } from "@/lib/i18n"
import { TritonisShopCardAddToCart } from "./card-add-to-cart"
import { TritonisShopPrice } from "./price"
import type { Prisma } from "@prisma/client"

export function TritonisShopProductCard({
  product,
  href,
  locale = "fr",
}: {
  product: TritonisShopProductRow
  href: string
  locale?: string
  buyLabel?: string
  detailsLabel?: string
}) {
  const name = formatTritonisShopProductName(product, locale)
  const imageSrc = tritonisShopProductImageUrl(product)
  const [imgFailed, setImgFailed] = useState(false)
  const showImage = Boolean(imageSrc) && !imgFailed
  const inStock = (product.stockQty ?? 25) > 0
  const category =
    getLocalizedText(product.category?.name as Prisma.JsonValue, locale) ||
    product.categorySlug.replace(/-/g, " ")
  const cartHref = href.startsWith("/tritonis-shop") ? "/tritonis-shop/panier" : "/panier"

  return (
    <article className="ts-product-card group">
      <Link href={href} className="ts-product-card__link">
        <div className="ts-product-media">
          {showImage ? (
            <Image
              src={imageSrc!}
              alt={name}
              fill
              unoptimized={
                imageSrc!.includes("blob.vercel-storage.com") ||
                imageSrc!.includes("images.unsplash.com")
              }
              className="ts-product-media__img"
              sizes="(max-width: 1024px) 50vw, 25vw"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <div className="ts-product-media__placeholder">{name}</div>
          )}
          <span className="ts-product-media__veil" aria-hidden />
          <span className="ts-product-peek">
            Voir le produit
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
          {inStock ? null : (
            <span className="ts-badge ts-badge-stock is-out">
              <span className="ts-badge-dot" aria-hidden />
              Rupture
            </span>
          )}
        </div>
        <div className="ts-product-body">
          <p className="ts-product-spec">{category}</p>
          <h3 className="ts-product-name">{name}</h3>
        </div>
      </Link>
      <div className="ts-product-foot">
        <TritonisShopPrice amount={product.price} currency={product.currency} locale={locale} />
        <div className="ts-product-actions">
          <Link href={href} className="ts-product-cta ts-product-cta-view">
            Voir
          </Link>
          <TritonisShopCardAddToCart
            productId={product.id}
            stockQty={product.stockQty ?? 25}
            cartHref={cartHref}
            label="Panier"
          />
        </div>
      </div>
    </article>
  )
}
