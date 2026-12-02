"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DollarSign } from "lucide-react"

import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { resolveDisplayCurrency, type SupportedCurrency } from "@/lib/currency"
import { cn } from "@/lib/utils"

const currencyLabels: Record<SupportedCurrency, string> = {
  USD: "USD ($)",
  EUR: "EUR (€)",
  CAD: "CAD ($CA)",
  TND: "TND (DT)",
}

const selectableCurrencies: SupportedCurrency[] = ["USD", "EUR", "CAD"]

function getCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined
  return document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`))
    ?.split("=")[1]
}

type CurrencySwitcherProps = {
  initialCurrency?: SupportedCurrency
  initialLocale?: string
}

export function CurrencySwitcher({
  initialCurrency = "USD",
  initialLocale = "fr",
}: CurrencySwitcherProps) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [currency, setCurrency] = useState<SupportedCurrency>(initialCurrency)

  useEffect(() => {
    setMounted(true)
    const locale = getCookie("NEXT_LOCALE") || initialLocale
    const cookieCurrency = getCookie("DISPLAY_CURRENCY")
    const resolved = resolveDisplayCurrency({
      locale,
      cookieCurrency: cookieCurrency?.toUpperCase() || null,
    })
    setCurrency(resolved === "TND" ? "EUR" : resolved)
  }, [initialLocale])

  const handleCurrencyChange = (newCurrency: string) => {
    document.cookie = `DISPLAY_CURRENCY=${newCurrency}; path=/; max-age=31536000`
    setCurrency(newCurrency as SupportedCurrency)
    router.refresh()
    window.location.reload()
  }

  if (!mounted) {
    return (
      <div
        className={cn(
          "trading-select-trigger flex h-10 w-[5.5rem] items-center justify-center rounded-lg border shadow-luxe"
        )}
        aria-hidden
      />
    )
  }

  return (
    <Select value={currency} onValueChange={handleCurrencyChange}>
      <SelectTrigger
        aria-label="Devise d'affichage"
        className="trading-select-trigger w-auto min-h-10 min-w-[5.5rem] px-3 py-2 border shadow-luxe rounded-lg focus:ring-2 focus:ring-gold/15"
      >
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-trading-text-light" aria-hidden />
          <span className="text-sm font-semibold text-trading-text-dark">{currency}</span>
        </div>
      </SelectTrigger>
      <SelectContent className="trading-select-content min-w-[180px] shadow-luxe rounded-xl overflow-hidden">
        <div className="p-1">
          {selectableCurrencies.map((c) => (
            <SelectItem
              key={c}
              value={c}
              className="trading-select-item cursor-pointer rounded-lg my-1 transition-colors duration-200"
            >
              <div className="flex items-center gap-3 py-2 px-2">
                <span className="font-semibold text-trading-text-dark">{currencyLabels[c]}</span>
              </div>
            </SelectItem>
          ))}
        </div>
      </SelectContent>
    </Select>
  )
}
