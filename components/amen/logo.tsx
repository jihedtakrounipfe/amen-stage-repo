"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import { cn } from "@/lib/utils"

type AmenLogoProps = {
  /** Contrast against surrounding background. `auto` follows light/dark theme. */
  tone?: "light" | "dark" | "auto"
  /**
   * full = brand without tagline (icon + AMEN + GLOBAL ASSISTANCE), vertical
   * full-tagline = includes « accompagnement automobile »
   * wordmark = compact vertical (icon + AMEN only)
   * mark = icon only
   */
  layout?: "mark" | "full" | "full-tagline" | "wordmark"
  className?: string
  priority?: boolean
}

const LOGO_FULL_LIGHT = "/amen/logo/logo-full-light.png?v=24"
const LOGO_FULL_DARK = "/amen/logo/logo-full-dark.png?v=21"
const LOGO_FULL_TAGLINE_LIGHT = "/amen/logo/logo-full-tagline-light.png?v=23"
const LOGO_FULL_TAGLINE_DARK = "/amen/logo/logo-full-tagline-dark.png?v=21"
const LOGO_WORDMARK_LIGHT = "/amen/logo/logo-wordmark-light.png?v=6"
const LOGO_MARK_LIGHT = "/amen/logo/logo-mark-light.png?v=6"
const LOGO_MARK_DARK = "/amen/logo/logo-mark-dark.png?v=6"

const DIMENSIONS = {
  mark: { width: 450, height: 337 },
  full: { width: 1279, height: 638 },
  "full-tagline": { light: { width: 1178, height: 754 }, dark: { width: 1178, height: 732 } },
  wordmark: { width: 1000, height: 435 },
} as const

export function AmenLogo({
  tone = "auto",
  layout = "full",
  className,
  priority = false,
}: AmenLogoProps) {
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  const resolvedTone: "light" | "dark" =
    tone === "auto"
      ? mounted && resolvedTheme === "dark"
        ? "dark"
        : "light"
      : tone

  const src =
    layout === "mark"
      ? resolvedTone === "dark"
        ? LOGO_MARK_DARK
        : LOGO_MARK_LIGHT
      : layout === "full-tagline"
        ? resolvedTone === "dark"
          ? LOGO_FULL_TAGLINE_DARK
          : LOGO_FULL_TAGLINE_LIGHT
        : layout === "wordmark"
          ? LOGO_WORDMARK_LIGHT
          : resolvedTone === "dark"
            ? LOGO_FULL_DARK
            : LOGO_FULL_LIGHT

  const size =
    layout === "mark"
      ? DIMENSIONS.mark
      : layout === "full-tagline"
        ? DIMENSIONS["full-tagline"][resolvedTone]
        : layout === "wordmark"
          ? DIMENSIONS.wordmark
          : DIMENSIONS.full

  const defaultImgClass =
    layout === "mark"
      ? "h-10 w-auto object-contain md:h-11"
      : layout === "full-tagline"
        ? "h-52 w-auto max-w-[300px] object-contain md:h-64 md:max-w-[380px]"
        : layout === "wordmark"
          ? "h-16 w-auto max-w-[120px] object-contain md:h-[4.75rem] md:max-w-[140px]"
          : "h-16 w-auto max-w-[120px] object-contain md:h-[4.75rem] md:max-w-[150px]"

  return (
    <span className={cn("relative inline-flex items-center", className)}>
      <img
        src={src}
        alt="Amen Global Assistance — Accompagnement automobile en Tunisie"
        width={size.width}
        height={size.height}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={defaultImgClass}
      />
    </span>
  )
}
