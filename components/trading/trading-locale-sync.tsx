"use client"

import { useEffect } from "react"
import type { Locale } from "@/i18n/config"

type TradingLocaleSyncProps = {
  locale: Locale
}

/** Sync <html lang/dir> with the trading cookie locale (root layout defaults to fr). */
export function TradingLocaleSync({ locale }: TradingLocaleSyncProps) {
  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr"
  }, [locale])

  return null
}
