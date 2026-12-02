"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronDown, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { localeNames, localeFlags, type Locale } from "@/i18n/config"
import { cn } from "@/lib/utils"

type Variant = "on-dark" | "on-light"

const prefBase =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border shadow-none ring-0 ring-offset-0 transition-colors focus:outline-none focus:ring-0 focus:ring-offset-0 focus-visible:ring-2 focus-visible:ring-offset-0"

function toneClass(variant: Variant) {
  return variant === "on-dark"
    ? "border-white/25 bg-white/10 text-white hover:bg-white/16 focus-visible:ring-white/30 [&_svg]:text-white/75"
    : "border-[var(--group-line)] bg-[var(--group-surface)] text-[var(--group-ink)] hover:bg-[color-mix(in_srgb,var(--group-primary)_6%,var(--group-surface))] focus-visible:ring-[var(--group-primary)]/35"
}

function GroupLanguageSwitcher({ variant = "on-dark" }: { variant?: Variant }) {
  const router = useRouter()
  const [locale, setLocale] = useState<Locale>("fr")
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const savedLocale = document.cookie
      .split("; ")
      .find((row) => row.startsWith("NEXT_LOCALE="))
      ?.split("=")[1] as Locale | undefined

    if (savedLocale && ["fr", "en", "ar"].includes(savedLocale)) {
      setLocale(savedLocale)
    }
  }, [])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }

    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onEscape)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onEscape)
    }
  }, [open])

  const handleLocaleChange = (newLocale: Locale) => {
    if (newLocale === locale) {
      setOpen(false)
      return
    }
    document.cookie = `NEXT_LOCALE=${newLocale}; path=/; max-age=31536000`
    setLocale(newLocale)
    setOpen(false)
    router.refresh()
    window.location.reload()
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Choisir la langue"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          prefBase,
          "min-w-10 gap-0.5 px-2 text-xs font-semibold tracking-wide",
          toneClass(variant),
        )}
      >
        <span className="leading-none" aria-hidden>{localeFlags[locale]}</span>
        <ChevronDown
          className={cn("h-3 w-3 opacity-70 transition-transform duration-200", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Langues"
          className="group-portal__lang-menu absolute right-0 top-[calc(100%+0.5rem)] z-50 min-w-[11rem] origin-top animate-in fade-in-0 zoom-in-95"
        >
          {(Object.keys(localeNames) as Locale[]).map((loc) => {
            const selected = loc === locale
            return (
              <li key={loc} role="option" aria-selected={selected}>
                <button
                  type="button"
                  className={cn("group-portal__lang-item w-full text-left", selected && "is-selected")}
                  onClick={() => handleLocaleChange(loc)}
                >
                  <span className="flex items-center gap-3">
                    <span className="w-6 text-sm font-semibold tracking-wide leading-none">{localeFlags[loc]}</span>
                    <span className="font-semibold">{localeNames[loc]}</span>
                    {selected && (
                      <span className="ml-auto text-[var(--group-primary)]" aria-hidden>✓</span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function GroupThemeToggle({ variant = "on-dark", className }: { variant?: Variant; className?: string }) {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  if (!mounted) {
    return <div className={cn(prefBase, toneClass(variant), className)} aria-hidden />
  }

  const isDark = (theme === "system" ? resolvedTheme : theme) === "dark"

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={cn(prefBase, toneClass(variant), className)}
      aria-label={isDark ? "Activer le mode clair" : "Activer le mode sombre"}
    >
      {isDark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
    </button>
  )
}

export function GroupPreferences({
  variant = "on-dark",
  className,
}: {
  variant?: Variant
  className?: string
}) {
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <GroupLanguageSwitcher variant={variant} />
      <GroupThemeToggle variant={variant} />
    </div>
  )
}
