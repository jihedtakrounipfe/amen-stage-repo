"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { ChevronDown, Menu, X } from "lucide-react"
import { LanguageSwitcher } from "./language-switcher"
import { CurrencySwitcher } from "./currency-switcher"
import { ThemeToggle } from "./theme-toggle"
import { TritonisLogo } from "./logo"
import { cn } from "@/lib/utils"
import type { Locale } from "@/i18n/config"
import type { SupportedCurrency } from "@/lib/currency"

type HeaderProps = {
  initialLocale?: Locale
  initialCurrency?: SupportedCurrency
}

export function Header({ initialLocale = "fr", initialCurrency = "USD" }: HeaderProps) {
  const t = useTranslations("navigation")
  const pathname = usePathname()
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isVehiclesOpen, setIsVehiclesOpen] = useState(false)
  const [isMobileVehiclesOpen, setIsMobileVehiclesOpen] = useState(false)
  const vehiclesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50)
    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (vehiclesRef.current && !vehiclesRef.current.contains(event.target as Node)) {
        setIsVehiclesOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    setIsVehiclesOpen(false)
    setIsMobileVehiclesOpen(false)
    setIsMobileMenuOpen(false)
  }, [pathname])

  const overHero = !isScrolled
  const vehiclesActive =
    pathname?.startsWith("/trading/vehicles/neuf") ||
    pathname?.startsWith("/trading/vehicles/occasion")

  const navLinkClass = overHero
    ? "text-trading-text-dark hover:text-trading-crimson"
    : "text-trading-text-light hover:text-trading-crimson"

  const navItems = [
    { href: "/trading", label: t("home") },
    { href: "/trading/services", label: t("services") },
    { href: "/trading/actualites", label: t("news") },
    { href: "/trading/about", label: t("about") },
    { href: "/trading/contact", label: t("contact") },
  ]

  const vehicleLinks = [
    { href: "/trading/vehicles/neuf", label: t("vehiclesNew") },
    { href: "/trading/vehicles/occasion", label: t("vehiclesUsed") },
  ]

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 overflow-visible transition-all duration-500",
        isScrolled
          ? "bg-trading-header backdrop-blur-xl border-b border-hairline shadow-luxe"
          : "bg-transparent"
      )}
    >
      <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-24 items-center justify-between overflow-visible">
          <Link
            href="/trading"
            className="group shrink-0 transition-opacity duration-300 hover:opacity-90"
            aria-label="Tritonis Motors"
          >
            <TritonisLogo layout="wordmark" />
          </Link>

          <div className="hidden md:flex md:items-center md:space-x-6 md:ml-8 lg:space-x-8 lg:ml-12">
            <Link
              href="/trading"
              className={cn(
                "relative text-sm font-medium tracking-[0.14em] uppercase group whitespace-nowrap transition-all duration-300",
                navLinkClass
              )}
            >
              <span className="relative z-10">{t("home")}</span>
              <span className="absolute -bottom-2 left-0 w-0 h-px bg-[var(--trading-crimson)] transition-all duration-300 group-hover:w-full" />
            </Link>

            <div
              ref={vehiclesRef}
              className="relative"
              onMouseEnter={() => setIsVehiclesOpen(true)}
              onMouseLeave={() => setIsVehiclesOpen(false)}
            >
              <button
                type="button"
                onClick={() => setIsVehiclesOpen((open) => !open)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 text-sm font-medium tracking-[0.14em] uppercase whitespace-nowrap transition-all duration-300",
                  navLinkClass,
                  vehiclesActive && "text-trading-crimson"
                )}
                aria-expanded={isVehiclesOpen}
                aria-haspopup="true"
              >
                <span>{t("vehicles")}</span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    isVehiclesOpen && "rotate-180"
                  )}
                />
              </button>

              {isVehiclesOpen && (
                <div className="absolute left-0 top-full pt-3">
                  <div className="min-w-[180px] rounded-xl border border-gold/20 bg-trading-bg-card py-2 shadow-luxe">
                    {vehicleLinks.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "block px-4 py-2.5 text-sm font-medium tracking-[0.08em] uppercase transition-colors",
                          pathname?.startsWith(item.href)
                            ? "bg-[var(--trading-accent-soft)] text-trading-crimson"
                            : "text-trading-text-dark hover:bg-trading-gray-light hover:text-trading-crimson"
                        )}
                        onClick={() => setIsVehiclesOpen(false)}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {navItems.slice(1).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative text-sm font-medium tracking-[0.14em] uppercase group whitespace-nowrap transition-all duration-300",
                  navLinkClass
                )}
              >
                <span className="relative z-10">{item.label}</span>
                <span className="absolute -bottom-2 left-0 w-0 h-px bg-[var(--trading-crimson)] transition-all duration-300 group-hover:w-full" />
              </Link>
            ))}

            <div className="flex items-center gap-3">
              <ThemeToggle />
              <CurrencySwitcher
                initialCurrency={initialCurrency}
                initialLocale={initialLocale}
              />
              <LanguageSwitcher initialLocale={initialLocale} />
            </div>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              className={cn(
                "transition-all duration-300 p-2 rounded-lg text-trading-text-dark hover:bg-trading-gray-light"
              )}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden pb-6 space-y-2 border-t border-hairline mt-4 pt-6 bg-trading-header backdrop-blur-sm rounded-b-xl shadow-luxe">
            <Link
              href="/trading"
              className="block text-trading-text-dark hover:text-trading-crimson transition-all duration-300 text-sm font-medium tracking-[0.14em] uppercase py-3 px-4 rounded-lg hover:bg-trading-gray-light"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              {t("home")}
            </Link>

            <div>
              <button
                type="button"
                className="flex w-full items-center justify-between text-trading-text-dark hover:text-trading-crimson transition-all duration-300 text-sm font-medium tracking-[0.14em] uppercase py-3 px-4 rounded-lg hover:bg-trading-gray-light"
                onClick={() => setIsMobileVehiclesOpen((open) => !open)}
                aria-expanded={isMobileVehiclesOpen}
              >
                <span>{t("vehicles")}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform duration-200",
                    isMobileVehiclesOpen && "rotate-180"
                  )}
                />
              </button>
              {isMobileVehiclesOpen && (
                <div className="ml-3 mt-1 space-y-1 border-l border-[var(--trading-crimson)]/30 pl-3">
                  {vehicleLinks.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "block rounded-lg py-2.5 px-3 text-sm font-medium tracking-[0.08em] uppercase transition-colors",
                        pathname?.startsWith(item.href)
                          ? "bg-[var(--trading-accent-soft)] text-trading-crimson"
                          : "text-trading-text-dark hover:bg-trading-gray-light hover:text-trading-crimson"
                      )}
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {navItems.slice(1).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="block text-trading-text-dark hover:text-trading-crimson transition-all duration-300 text-sm font-medium tracking-[0.14em] uppercase py-3 px-4 rounded-lg hover:bg-trading-gray-light"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}

            <div className="px-4 mb-4 flex items-center gap-3 pt-2">
              <CurrencySwitcher
                initialCurrency={initialCurrency}
                initialLocale={initialLocale}
              />
              <LanguageSwitcher initialLocale={initialLocale} />
            </div>
          </div>
        )}
      </nav>
    </header>
  )
}
