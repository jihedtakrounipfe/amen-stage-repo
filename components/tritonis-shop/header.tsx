"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowRight, Menu, Phone, Search, ShoppingBag, UserRound, X } from "lucide-react"
import { TritonisShopLogo } from "./logo"
import { LanguageSwitcher } from "@/components/trading/language-switcher"
import { ThemeToggle } from "@/components/trading/theme-toggle"
import { cn } from "@/lib/utils"
import { TRADING_PHONE_DISPLAY, TRADING_PHONE_TEL } from "@/lib/trading-contact"
import type { Locale } from "@/i18n/config"

type HeaderProps = {
  initialLocale?: Locale
  homeHref?: string
  catalogHref?: string
  categoriesHref?: string
  aboutHref?: string
  contactHref?: string
  cartHref?: string
  accountHref?: string
  trackHref?: string
  cartCount?: number
  customerName?: string | null
  labels?: {
    home: string
    categories: string
    catalog: string
    about: string
    contact: string
    trading: string
    orderCta: string
  }
}

export function TritonisShopHeader({
  initialLocale = "fr",
  homeHref = "/",
  catalogHref = "/produits",
  categoriesHref = "/categories",
  aboutHref = "/about",
  contactHref = "/contact",
  cartHref = "/panier",
  accountHref = "/compte",
  trackHref = "/suivi",
  cartCount = 0,
  customerName = null,
  labels = {
    home: "Accueil",
    categories: "Catégories",
    catalog: "Boutique",
    about: "À propos",
    contact: "Contact",
    trading: "Tritonis Trading",
    orderCta: "Panier",
  },
}: HeaderProps) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  const nav = [
    { href: homeHref, label: labels.home, exact: true },
    { href: categoriesHref, label: labels.categories },
    { href: catalogHref, label: labels.catalog },
    { href: trackHref, label: "Suivi" },
    { href: aboutHref, label: labels.about },
    { href: contactHref, label: labels.contact },
  ]

  const isActive = (href: string, exact?: boolean) => {
    const path = pathname || "/"
    if (exact) return path === href || (href !== "/" && path === href)
    return path === href || path.startsWith(`${href}/`)
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b border-[var(--ts-line)] bg-[var(--ts-bg)]",
        scrolled && "shadow-[0_10px_30px_-22px_rgba(240,90,40,0.2)]",
      )}
    >
      <div className="ts-header-bar" aria-hidden />
      <div className="ts-container flex h-[4.75rem] items-center gap-3 sm:h-[5.25rem]">
        <Link href={homeHref} className="shrink-0" aria-label="Tritonis Shop">
          <TritonisShopLogo variant="header" animated={false} priority />
        </Link>

        <nav className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 lg:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn("ts-nav-link shrink-0 whitespace-nowrap", isActive(item.href, item.exact) && "ts-nav-link-active")}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Link
            href={catalogHref}
            className="hidden h-10 w-10 items-center justify-center rounded-full border border-[var(--ts-line)] text-[var(--ts-muted)] hover:border-[var(--ts-brand)] hover:text-[var(--ts-brand)] md:inline-flex"
            aria-label="Rechercher"
          >
            <Search className="h-4 w-4" />
          </Link>
          {TRADING_PHONE_TEL ? (
            <a
              href={`tel:${TRADING_PHONE_TEL}`}
              className="hidden items-center gap-2 text-sm font-medium text-[var(--ts-muted)] hover:text-[var(--ts-ink)] xl:inline-flex"
            >
              <Phone className="h-4 w-4 text-[var(--ts-brand)]" />
              {TRADING_PHONE_DISPLAY}
            </a>
          ) : null}
          <div className="hidden items-center gap-1 md:flex">
            <LanguageSwitcher initialLocale={initialLocale} />
            <ThemeToggle />
          </div>
          <Link
            href={accountHref}
            className="hidden h-10 w-10 items-center justify-center rounded-full border border-[var(--ts-line)] text-[var(--ts-muted)] hover:border-[var(--ts-brand)] hover:text-[var(--ts-brand)] md:inline-flex"
            aria-label={customerName || "Compte"}
            title={customerName || "Compte"}
          >
            <UserRound className="h-4 w-4" />
          </Link>
          <Link
            href={cartHref}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--ts-line)] text-[var(--ts-muted)] hover:border-[var(--ts-brand)] hover:text-[var(--ts-brand)]"
            aria-label="Panier"
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ts-brand)] px-1 text-[10px] font-bold text-white">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            ) : null}
          </Link>
          <Link href={cartHref} className="ts-btn-accent hidden !h-11 md:inline-flex">
            {labels.orderCta}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--ts-line)] lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-[var(--ts-line)] bg-[var(--ts-bg)] px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-2">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-lg px-3 py-2.5 text-base font-medium">
                {item.label}
              </Link>
            ))}
            <Link href={accountHref} className="rounded-lg px-3 py-2.5 text-base font-medium">
              {customerName ? `Compte · ${customerName}` : "Créer un compte / Connexion"}
            </Link>
            <Link href={cartHref} className="ts-btn-accent mt-2 w-full">
              Panier{cartCount ? ` (${cartCount})` : ""}
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  )
}
