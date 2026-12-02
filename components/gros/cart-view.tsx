"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { Minus, Plus, Trash2 } from "lucide-react"
import {
  formatShopPrice,
  pickShopText,
  shopProductInternalPath,
} from "@/lib/amen-shop-catalog"
import { lookupShopCartProducts, type ShopCartProduct } from "@/lib/shop-cart-api"
import { useGrosPath } from "./site-context"
import { useShopCart } from "./cart-context"
import { ShopCartOrderForm } from "./cart-order-form"

export function ShopCartView({
  locale,
  currencyLabel,
  customerDefaults,
}: {
  locale: string
  currencyLabel: string
  customerDefaults?: { name?: string; email?: string; phone?: string | null }
}) {
  const t = useTranslations("gros.cart")
  const shopHref = useGrosPath()
  const { lines, isReady, setQuantity, removeItem } = useShopCart()
  const [productMap, setProductMap] = useState<Record<string, ShopCartProduct>>({})

  const productsHref = shopHref("/gros/detail")

  useEffect(() => {
    if (!lines.length) {
      setProductMap({})
      return
    }
    let cancelled = false
    lookupShopCartProducts(lines.map((line) => line.productId)).then((lookups) => {
      if (cancelled) return
      const map = Object.fromEntries(
        lookups
          .filter((row): row is Extract<typeof row, { status: "ok" }> => row.status === "ok")
          .map((row) => [row.id, row.product]),
      )
      setProductMap(map)
      for (const row of lookups) {
        if (row.status === "missing") removeItem(row.id)
      }
    })
    return () => {
      cancelled = true
    }
  }, [lines, removeItem])

  const resolvedLines = useMemo(
    () =>
      lines
        .map((line) => {
          const product = productMap[line.productId]
          if (!product || product.channel !== "retail") return null
          return {
            line,
            product,
            name: pickShopText(product.name, locale),
            spec: pickShopText(product.spec, locale),
            price: formatShopPrice(product.priceTnd, locale),
            lineTotal: formatShopPrice(product.priceTnd * line.quantity, locale),
            href: shopHref(shopProductInternalPath(product.id)),
          }
        })
        .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry)),
    [lines, locale, productMap, shopHref],
  )

  const totalTnd = resolvedLines.reduce(
    (sum, entry) => sum + entry.product.priceTnd * entry.line.quantity,
    0,
  )
  const totalFormatted = formatShopPrice(totalTnd, locale)

  if (!isReady) {
    return <p className="text-sm text-[color:var(--muted)]">{t("loading")}</p>
  }

  if (!resolvedLines.length) {
    return (
      <div className="shop-card p-8 text-center md:p-12">
        <p className="text-lg font-semibold">{t("emptyTitle")}</p>
        <p className="mt-2 text-sm text-[color:var(--muted)]">{t("empty")}</p>
        <Link href={productsHref} className="shop-btn-accent mt-6 inline-flex">
          {t("emptyCta")}
        </Link>
      </div>
    )
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-start">
      <div className="space-y-4">
        {resolvedLines.map((entry) => (
          <article key={entry.product.id} className="shop-card flex gap-4 p-4 md:p-5">
            <Link href={entry.href} className="shop-cart-thumb shop-cart-thumb-lg shrink-0">
              <Image
                src={entry.product.image}
                alt={entry.name}
                width={160}
                height={160}
                className="h-full w-full object-contain p-2"
              />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={entry.href} className="font-semibold text-[color:var(--ink)] hover:underline">
                {entry.name}
              </Link>
              <p className="mt-1 text-sm text-[color:var(--muted)]">{entry.spec}</p>
              <p className="mt-2 text-sm font-medium text-[color:var(--ink)]">
                {entry.price} {currencyLabel}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center rounded-lg border border-[color:var(--line)]">
                  <button
                    type="button"
                    className="p-2"
                    onClick={() => setQuantity(entry.product.id, entry.line.quantity - 1)}
                    aria-label="Diminuer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-8 text-center text-sm font-medium">{entry.line.quantity}</span>
                  <button
                    type="button"
                    className="p-2"
                    onClick={() => setQuantity(entry.product.id, entry.line.quantity + 1)}
                    aria-label="Augmenter"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-sm text-red-600"
                  onClick={() => removeItem(entry.product.id)}
                >
                  <Trash2 className="h-4 w-4" />
                  {t("remove")}
                </button>
              </div>
            </div>
            <p className="text-sm font-semibold text-[color:var(--ink)]">{entry.lineTotal}</p>
          </article>
        ))}
        <p className="text-right text-sm text-[color:var(--muted)]">
          {t("total")}: <span className="font-semibold text-[color:var(--ink)]">{totalFormatted}</span>{" "}
          {currencyLabel}
        </p>
      </div>
      <ShopCartOrderForm locale={locale} currencyLabel={currencyLabel} defaults={customerDefaults} />
    </div>
  )
}
