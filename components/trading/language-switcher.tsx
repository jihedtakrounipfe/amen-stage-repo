"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { localeNames, localeFlags, type Locale } from "@/i18n/config"
import { cn } from "@/lib/utils"

function readLocaleCookie(): Locale | undefined {
  if (typeof document === "undefined") return undefined
  const saved = document.cookie
    .split("; ")
    .find((row) => row.startsWith("NEXT_LOCALE="))
    ?.split("=")[1] as Locale | undefined
  return saved && ["fr", "en", "ar"].includes(saved) ? saved : undefined
}

type LanguageSwitcherProps = {
  initialLocale?: Locale
}

export function LanguageSwitcher({ initialLocale = "fr" }: LanguageSwitcherProps) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [locale, setLocale] = useState<Locale>(initialLocale)

  useEffect(() => {
    setMounted(true)
    const savedLocale = readLocaleCookie()
    if (savedLocale) {
      setLocale(savedLocale)
    }
  }, [])

  const handleLocaleChange = (newLocale: string) => {
    document.cookie = `NEXT_LOCALE=${newLocale}; path=/; max-age=31536000`
    setLocale(newLocale as Locale)
    router.refresh()
    window.location.reload()
  }

  if (!mounted) {
    return (
      <div
        className={cn(
          "trading-select-trigger flex h-10 w-[4.5rem] items-center justify-center rounded-lg border shadow-luxe"
        )}
        aria-hidden
      />
    )
  }

  return (
    <Select value={locale} onValueChange={handleLocaleChange}>
      <SelectTrigger
        aria-label="Choisir la langue"
        className="trading-select-trigger w-auto min-h-10 min-w-[4.5rem] px-3 py-2 border shadow-luxe rounded-lg focus:ring-2 focus:ring-gold/15"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-wide leading-none" aria-hidden>
            {localeFlags[locale]}
          </span>
          <span className="sr-only">{localeNames[locale]}</span>
        </div>
      </SelectTrigger>
      <SelectContent className="trading-select-content min-w-[200px] shadow-luxe rounded-xl overflow-hidden">
        <div className="p-1">
          {(Object.keys(localeNames) as Locale[]).map((loc) => (
            <SelectItem
              key={loc}
              value={loc}
              className="trading-select-item cursor-pointer rounded-lg my-1 transition-colors duration-200"
            >
              <div className="flex items-center gap-3 py-2 px-2">
                <span className="text-sm font-semibold tracking-wide leading-none w-8">{localeFlags[loc]}</span>
                <span className="font-semibold text-trading-text-dark">{localeNames[loc]}</span>
                {loc === locale && (
                  <span className="ml-auto text-[var(--trading-metallic)]">✓</span>
                )}
              </div>
            </SelectItem>
          ))}
        </div>
      </SelectContent>
    </Select>
  )
}
