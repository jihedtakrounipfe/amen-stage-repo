import { NextResponse } from "next/server"

import { isSupportedCurrency, type SupportedCurrency } from "@/lib/currency"
import { safeGetUsdToCurrencyRate } from "@/lib/fx"

export const runtime = "nodejs"

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const to = searchParams.get("to")?.toUpperCase() ?? "USD"

  const targetCurrency: SupportedCurrency = isSupportedCurrency(to) ? to : "USD"
  const { rate, source, effectiveTargetCurrency } = await safeGetUsdToCurrencyRate(targetCurrency)

  return NextResponse.json(
    {
      base: "USD",
      target: effectiveTargetCurrency,
      rate,
      source,
    },
    {
      // Encourage downstream caching; server fetch is already cached, this helps browsers/CDN too.
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=900, stale-while-revalidate=900",
      },
    }
  )
}


