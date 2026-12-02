import { formatUsdAsClientCurrency } from "@/lib/money"
import type { SupportedCurrency } from "@/lib/currency"
import { isPriceRange } from "@/lib/vehicle-helpers"
import { Ship } from "lucide-react"

type Props = {
  showPrices: boolean
  fobMin: number
  fobMax: number
  cifMin: number
  cifMax: number
  fobLabel: string
  cifLabel: string
  locale: string
  effectiveTargetCurrency: SupportedCurrency
  effectiveTndCurrency: SupportedCurrency
  usdToTargetRate: number
  usdToTndRate: number
  versionsHint?: string
}

function formatAmount(opts: {
  amount: number
  targetCurrency: SupportedCurrency
  locale: string
  usdToTargetRate: number
}) {
  return formatUsdAsClientCurrency({
    amountUsd: Math.round(opts.amount),
    targetCurrency: opts.targetCurrency,
    locale: opts.locale,
    usdToTargetRate: opts.usdToTargetRate,
  })
}

function formatMaybeRange(
  min: number,
  max: number,
  opts: Omit<Parameters<typeof formatAmount>[0], "amount">
) {
  if (!isPriceRange(min, max)) {
    return formatAmount({ ...opts, amount: min || max })
  }
  return `${formatAmount({ ...opts, amount: min })} – ${formatAmount({ ...opts, amount: max })}`
}

/** Bloc prix catalogue (FOB + CIF) ou « Prix sur devis » si masqué. */
export function VehiclePublicPriceBlock({
  showPrices,
  fobMin,
  fobMax,
  cifMin,
  cifMax,
  fobLabel,
  cifLabel,
  locale,
  effectiveTargetCurrency,
  effectiveTndCurrency,
  usdToTargetRate,
  usdToTndRate,
  versionsHint,
}: Props) {
  if (!showPrices) {
    return (
      <div className="mb-4 space-y-2">
        <p className="text-2xl font-semibold text-trading-text-dark">Prix sur devis</p>
        <p className="text-sm text-trading-text-light">
          Contactez-nous pour obtenir une offre personnalisée.
        </p>
      </div>
    )
  }

  const fmtOpts = {
    targetCurrency: effectiveTargetCurrency,
    locale,
    usdToTargetRate,
  }

  return (
    <div className="mb-4 space-y-3">
      <div>
        <p className="mb-1 text-sm font-medium text-trading-text-light">{fobLabel}</p>
        <p className="text-2xl text-vehicle-price">
          {formatMaybeRange(fobMin, fobMax, fmtOpts)}
        </p>
        {effectiveTargetCurrency !== "TND" && effectiveTndCurrency === "TND" && (
          <p className="mt-1 text-xs text-trading-text-light">
            ≈{" "}
            {formatMaybeRange(fobMin, fobMax, {
              targetCurrency: "TND",
              locale,
              usdToTargetRate: usdToTndRate,
            })}
          </p>
        )}
        {versionsHint ? (
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-trading-bg-soft px-3 py-1 text-xs font-semibold text-trading-text-dark transition-colors group-hover:border-gold group-hover:bg-gold group-hover:text-[var(--trading-on-primary)]">
            {versionsHint}
          </span>
        ) : null}
      </div>
      <div>
        <div className="flex items-center gap-2 text-sm text-trading-text-light">
          <Ship className="h-4 w-4 shrink-0 text-gold" />
          <span className="font-medium">
            {cifLabel} : {formatMaybeRange(cifMin, cifMax, fmtOpts)}
          </span>
        </div>
        {effectiveTargetCurrency !== "TND" && effectiveTndCurrency === "TND" && (
          <p className="mt-1 text-xs text-trading-text-light">
            ≈{" "}
            {formatMaybeRange(cifMin, cifMax, {
              targetCurrency: "TND",
              locale,
              usdToTargetRate: usdToTndRate,
            })}
          </p>
        )}
      </div>
    </div>
  )
}
