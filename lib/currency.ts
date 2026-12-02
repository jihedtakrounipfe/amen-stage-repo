import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies"

export const DISPLAY_CURRENCY_COOKIE = "DISPLAY_CURRENCY" as const

export type SupportedCurrency = "USD" | "EUR" | "TND" | "CAD"

export function isSupportedCurrency(value: string | undefined | null): value is SupportedCurrency {
  return value === "USD" || value === "EUR" || value === "TND" || value === "CAD"
}

export function resolveDisplayCurrency(params: {
  locale?: string | null
  cookieCurrency?: string | null
}): SupportedCurrency {
  const { locale, cookieCurrency } = params

  if (isSupportedCurrency(cookieCurrency)) return cookieCurrency

  // Locale-based fallback when cookie is not set.
  switch (locale) {
    case "fr":
      return "EUR"
    case "ar":
      // TND is shown as a secondary reference line; keep a stable primary currency.
      return "EUR"
    case "en":
    default:
      return "USD"
  }
}

export function getDisplayCurrencyFromCookies(params: {
  cookieStore: ReadonlyRequestCookies
  locale?: string | null
}): SupportedCurrency {
  const { cookieStore, locale } = params
  const cookieCurrency = cookieStore.get(DISPLAY_CURRENCY_COOKIE)?.value ?? null
  return resolveDisplayCurrency({ locale, cookieCurrency })
}



