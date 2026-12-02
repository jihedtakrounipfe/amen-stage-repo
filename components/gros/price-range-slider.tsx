"use client"

import { useCallback, useMemo, useState } from "react"

export function ShopPriceRangeSlider({
  minBound,
  maxBound,
  min,
  max,
  priceLabel,
  currencyLabel,
}: {
  minBound: number
  maxBound: number
  min: string
  max: string
  priceLabel: string
  currencyLabel: string
}) {
  const bounds = useMemo(() => {
    const low = Math.min(minBound, maxBound)
    const high = Math.max(minBound, maxBound)
    return { low, high, span: Math.max(high - low, 1) }
  }, [minBound, maxBound])

  const initialMin = min ? Math.max(bounds.low, Math.min(Number(min), bounds.high)) : bounds.low
  const initialMax = max ? Math.max(bounds.low, Math.min(Number(max), bounds.high)) : bounds.high

  const [minVal, setMinVal] = useState(Math.min(initialMin, initialMax))
  const [maxVal, setMaxVal] = useState(Math.max(initialMin, initialMax))

  const minPercent = ((minVal - bounds.low) / bounds.span) * 100
  const maxPercent = ((maxVal - bounds.low) / bounds.span) * 100

  const onMinChange = useCallback(
    (value: number) => {
      const next = Math.min(value, maxVal)
      setMinVal(next)
    },
    [maxVal],
  )

  const onMaxChange = useCallback(
    (value: number) => {
      const next = Math.max(value, minVal)
      setMaxVal(next)
    },
    [minVal],
  )

  const minHidden = minVal <= bounds.low ? "" : String(minVal)
  const maxHidden = maxVal >= bounds.high ? "" : String(maxVal)

  if (bounds.low === bounds.high) {
    return (
      <fieldset>
        <legend className="text-xs font-semibold text-[color:var(--ink-soft)]">{priceLabel}</legend>
        <p className="mt-2 text-sm tabular-nums text-[color:var(--ink-soft)]">
          {bounds.low} {currencyLabel}
        </p>
      </fieldset>
    )
  }

  return (
    <fieldset>
      <legend className="text-xs font-semibold text-[color:var(--ink-soft)]">{priceLabel}</legend>
      <p className="mt-2 text-sm font-medium tabular-nums text-[color:var(--ink)]">
        {minVal.toLocaleString("fr-TN")} – {maxVal.toLocaleString("fr-TN")} {currencyLabel}
      </p>
      <div className="shop-price-range mt-3">
        <div className="shop-price-range__track" aria-hidden="true">
          <div
            className="shop-price-range__fill"
            style={{ left: `${minPercent}%`, right: `${100 - maxPercent}%` }}
          />
        </div>
        <input
          type="range"
          className="shop-price-range__thumb shop-price-range__thumb--min"
          min={bounds.low}
          max={bounds.high}
          step={1}
          value={minVal}
          onChange={(event) => onMinChange(Number(event.target.value))}
          aria-label={`${priceLabel} minimum`}
        />
        <input
          type="range"
          className="shop-price-range__thumb shop-price-range__thumb--max"
          min={bounds.low}
          max={bounds.high}
          step={1}
          value={maxVal}
          onChange={(event) => onMaxChange(Number(event.target.value))}
          aria-label={`${priceLabel} maximum`}
        />
      </div>
      <input type="hidden" name="min" value={minHidden} />
      <input type="hidden" name="max" value={maxHidden} />
    </fieldset>
  )
}
