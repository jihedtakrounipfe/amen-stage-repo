import "server-only"

import { SupportedCurrency } from "@/lib/currency"

type FxLatestResponse = {
  base?: string
  rates?: Record<string, number>
  timestamp?: number
  date?: string
}

type FxAltResponse = Record<string, unknown>

function getRequiredEnv(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`Missing required env var: ${name}`)
  return v
}

function buildLatestUrl(params: { base: string; symbols: string[] }): URL {
  const baseUrl = getRequiredEnv("FX_API_BASE_URL")
  const url = new URL(baseUrl)

  // Caller supplies a URL that points to an endpoint returning { rates: {...} }.
  // We standardize on query params widely supported by FX providers.
  url.searchParams.set("base", params.base)
  url.searchParams.set("symbols", params.symbols.join(","))

  const apiKey = process.env.FX_API_KEY
  if (apiKey) {
    // Default to the common `apikey` param name.
    // If your provider needs a different key name (ex: `app_id`), set FX_API_KEY_PARAM.
    const keyParam = process.env.FX_API_KEY_PARAM || "apikey"
    url.searchParams.set(keyParam, apiKey)
  }

  return url
}

export async function getUsdToCurrencyRate(targetCurrency: SupportedCurrency): Promise<number> {
  if (targetCurrency === "USD") return 1

  const url = buildLatestUrl({ base: "USD", symbols: [targetCurrency] })

  const res = await fetch(url, {
    // Cache on the server so pages/components can share it.
    next: { revalidate: 900 },
  })

  if (!res.ok) {
    throw new Error(`FX request failed (${res.status})`)
  }

  const json = (await res.json()) as FxLatestResponse | FxAltResponse

  // Format A (classic): { rates: { TND: 3.1 } }
  const maybeRates = (json as FxLatestResponse)?.rates?.[targetCurrency]
  if (typeof maybeRates === "number" && Number.isFinite(maybeRates) && maybeRates > 0) return maybeRates

  // Format B (cdn currency-api): { usd: { tnd: 3.1, ... }, date: "..." }
  const baseLower = "usd"
  const targetLower = targetCurrency.toLowerCase()
  const baseObj = (json as FxAltResponse)?.[baseLower]
  if (baseObj && typeof baseObj === "object") {
    const rate = (baseObj as Record<string, unknown>)[targetLower]
    if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) return rate
  }

  throw new Error(`FX response missing/invalid rate for ${targetCurrency}`)
}

export async function safeGetUsdToCurrencyRate(
  targetCurrency: SupportedCurrency
): Promise<{ rate: number; source: "live" | "fallback"; effectiveTargetCurrency: SupportedCurrency }> {
  if (targetCurrency === "USD") {
    return { rate: 1, source: "fallback", effectiveTargetCurrency: "USD" }
  }
  try {
    const rate = await getUsdToCurrencyRate(targetCurrency)
    return { rate, source: "live", effectiveTargetCurrency: targetCurrency }
  } catch {
    // Display-only: fallback to USD (rate=1).
    return { rate: 1, source: "fallback", effectiveTargetCurrency: "USD" }
  }
}


