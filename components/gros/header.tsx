"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { ArrowRight, Menu, Phone, UserRound, X } from "lucide-react"
import { LanguageSwitcher } from "@/components/amen/language-switcher"
import { AmenThemeToggle } from "@/components/amen/theme-toggle"
import { GrosLogo } from "./logo"
import { ShopCartLink } from "./cart-link"
import { useGrosPath } from "./site-context"
import { AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"

function visibleOf(path: string) {
  if (path === "/gros" || path === "/shop") return "/"
  if (path.startsWith("/gros/")) return path.slice("/gros".length)
  if (path.startsWith("/shop/")) return path.slice("/shop".length)
  return path
}

export function GrosHeader({
  customerName = null,
  unreadNotifications = 0,
}: {
  customerName?: string | null
  unreadNotifications?: number
}) {
  const t = useTranslations("gros.nav")
  const pathname = usePathname()
  const shopHref = useGrosPath()
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    setIsMobileOpen(false)
  }, [pathname])

  const items = [
    { href: shopHref("/gros"), label: t("home"), exact: true },
    { href: shopHref("/gros/detail"), label: t("retail") },
    { href: shopHref("/gros/categories"), label: t("wholesale") },
    { href: shopHref("/gros/politique"), label: t("policy") },
    { href: shopHref("/gros/contact"), label: t("contact") },
  ]
  const requestHref = shopHref("/gros/demande")
  const accountHref = customerName
    ? shopHref("/gros/compte")
    : `${shopHref("/gros/compte/connexion")}?next=${encodeURIComponent(shopHref("/gros/compte"))}`

  const visiblePath = visibleOf(pathname || "/")
  const isActive = (href: string, exact?: boolean) => {
    const visibleHref = visibleOf(href)
    return exact ? visiblePath === visibleHref : Boolean(visiblePath?.startsWith(visibleHref))
  }

  return (
    <header className={`shop-topbar sticky top-0 z-50 ${isScrolled ? "is-stuck" : ""}`}>
      <div className="shop-topbar__accent" aria-hidden />
      <div className="mx-auto flex h-[4.25rem] max-w-[80rem] items-center gap-3 px-4 sm:h-[4.6rem] sm:gap-4 sm:px-6">
        <GrosLogo priority size="header" className="shrink-0" />

        <nav className="shop-header-nav ml-2 hidden min-w-0 flex-1 items-center justify-center gap-0.5 lg:flex">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`shop-nav-link ${isActive(item.href, item.exact) ? "shop-nav-link-active" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <ShopCartLink className="md:hidden" />
          <a
            href={`tel:${AMEN_PHONE_TEL}`}
            className="hidden items-center gap-2 px-2 py-2 text-sm font-medium text-[color:var(--muted)] transition hover:text-[color:var(--ink)] xl:inline-flex"
          >
            <Phone className="h-4 w-4 text-[color:var(--brand)]" />
            {AMEN_PHONE_DISPLAY}
          </a>
          <div className="hidden items-center gap-1.5 md:flex">
            <ShopCartLink />
            <Link
              href={accountHref}
              className="shop-account-link relative"
              title={customerName || t("account")}
            >
              <UserRound className="h-4 w-4" />
              <span className="hidden max-w-[7rem] truncate lg:inline">
                {customerName || t("account")}
              </span>
              {unreadNotifications > 0 ? (
                <span className="shop-account-badge">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>
              ) : null}
            </Link>
            <LanguageSwitcher />
            <AmenThemeToggle />
          </div>
          <Link href={requestHref} className="shop-btn-accent hidden !h-10 !px-4 !text-sm md:inline-flex">
            {t("cta")}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[color:var(--ink)] transition hover:bg-[color:var(--bg-alt)] lg:hidden"
            onClick={() => setIsMobileOpen((open) => !open)}
            aria-label={isMobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
          >
            {isMobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {isMobileOpen ? (
        <div className="border-t border-[color:var(--line)] bg-white px-4 py-3 lg:hidden dark:bg-[color:var(--bg)]">
          <div className="mx-auto max-w-[80rem]">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-12 items-center px-2 text-sm font-medium ${
                  isActive(item.href, item.exact)
                    ? "text-[color:var(--brand)]"
                    : "text-[color:var(--ink-soft)]"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href={accountHref}
              className="mt-1 flex min-h-12 items-center gap-2 px-2 text-sm font-medium text-[color:var(--ink-soft)]"
            >
              <UserRound className="h-4 w-4 text-[color:var(--brand)]" />
              {customerName || t("account")}
            </Link>
            <Link href={requestHref} className="shop-btn-accent mt-3 w-full">
              {t("cta")}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div className="mt-3 flex items-center justify-between border-t border-[color:var(--line)] pt-3">
              <ShopCartLink className="inline-flex h-10 w-10 items-center justify-center" />
              <a
                href={`tel:${AMEN_PHONE_TEL}`}
                className="inline-flex items-center gap-2 text-sm font-medium text-[color:var(--ink-soft)]"
              >
                <Phone className="h-4 w-4 text-[color:var(--brand)]" />
                {AMEN_PHONE_DISPLAY}
              </a>
              <div className="flex items-center gap-1.5 md:hidden">
                <LanguageSwitcher />
                <AmenThemeToggle />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  )
}
