import { splitTritonisShopPrice } from "@/lib/tritonis-shop-catalog"

export function TritonisShopPrice({
  amount,
  currency,
  locale = "fr",
  size = "md",
  className,
}: {
  amount: number
  currency: string
  locale?: string
  size?: "md" | "lg"
  className?: string
}) {
  const parts = splitTritonisShopPrice(amount, currency, locale)
  const classes = ["ts-price", size === "lg" ? "ts-price--lg" : "", className].filter(Boolean).join(" ")

  return (
    <p className={classes} aria-label={parts.formatted}>
      <span className="ts-price__currency">{parts.currency}</span>
      <span className="ts-price__int">{parts.integer}</span>
      <span className="ts-price__frac">{parts.fraction}</span>
    </p>
  )
}
