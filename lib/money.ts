import type { SupportedCurrency } from "@/lib/currency"

function withLatnDigitsIfArabic(locale: string): string {
  // Ensure Arabic UI uses Latin digits (123456789) instead of Arabic-Indic digits.
  // Works via Unicode extension key `nu` (numbering system).
  if (locale.toLowerCase().startsWith("ar")) {
    return `${locale}-u-nu-latn`
  }
  return locale
}

export function convertUsd(amountUsd: number, usdToTargetRate: number): number {
  if (!Number.isFinite(amountUsd)) return NaN
  if (!Number.isFinite(usdToTargetRate) || usdToTargetRate <= 0) return NaN
  return amountUsd * usdToTargetRate
}

export function formatMoney(params: { amount: number; currency: SupportedCurrency; locale: string }): string {
  const { amount, currency, locale } = params
  if (!Number.isFinite(amount)) return "-"

  return new Intl.NumberFormat(withLatnDigitsIfArabic(locale), {
    style: "currency",
    currency,
    // Typical for car prices; tweak if you need cents.
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatInteger(params: { value: number; locale: string }): string {
  const { value, locale } = params
  if (!Number.isFinite(value)) return "-"
  return new Intl.NumberFormat(withLatnDigitsIfArabic(locale), {
    maximumFractionDigits: 0,
  }).format(value)
}

export function formatUsdAsClientCurrency(params: {
  amountUsd: number
  targetCurrency: SupportedCurrency
  locale: string
  usdToTargetRate: number
}): string {
  const { amountUsd, targetCurrency, locale, usdToTargetRate } = params

  if (targetCurrency === "USD") {
    return formatMoney({ amount: amountUsd, currency: "USD", locale })
  }

  const converted = convertUsd(amountUsd, usdToTargetRate)
  return formatMoney({ amount: converted, currency: targetCurrency, locale })
}



