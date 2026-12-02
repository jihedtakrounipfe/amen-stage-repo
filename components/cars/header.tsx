"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { Menu, Phone, X } from "lucide-react"
import { LanguageSwitcher } from "@/components/amen/language-switcher"
import { AmenThemeToggle } from "@/components/amen/theme-toggle"
import { CarsLogo } from "./logo"
import { useCarsPath } from "./site-context"
import { AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"

export function CarsHeader() {
  const t = useTranslations("cars.navigation")
  const pathname = usePathname()
  const carsHref = useCarsPath()
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 40)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    setIsMobileOpen(false)
  }, [pathname])

  const items = [
    { href: carsHref("/cars"), label: t("home"), exact: true },
    { href: carsHref("/cars/vehicules"), label: t("vehicles") },
    { href: carsHref("/cars/contact"), label: t("contact") },
  ]

  const visiblePath = pathname === "/cars" ? "/" : pathname?.startsWith("/cars/") ? pathname.slice(5) : pathname
  const isActive = (href: string, exact?: boolean) => {
    const visibleHref = href === "/cars" ? "/" : href.startsWith("/cars/") ? href.slice(5) : href
    return exact ? visiblePath === visibleHref : Boolean(visiblePath?.startsWith(visibleHref))
  }

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b bg-white/90 backdrop-blur-md transition-[border-color,box-shadow] duration-500 dark:bg-[#0A0A0A]/90 ${
        isScrolled
          ? "border-amen-gray-dark/80 shadow-[0_8px_30px_rgba(0,0,0,0.04)]"
          : "border-transparent"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-20 md:h-24 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-6">
        <div className="min-w-0 justify-self-start">
          <CarsLogo priority />
        </div>

        <div className="hidden items-center justify-center gap-2 md:flex lg:gap-3">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`relative inline-flex min-h-11 items-center px-2 text-[11px] font-medium uppercase tracking-[0.18em] whitespace-nowrap transition-colors ${
                isActive(item.href, item.exact)
                  ? "text-amen-text-dark after:absolute after:inset-x-2 after:bottom-2 after:h-px after:bg-[#E31B23]"
                  : "text-amen-text-soft hover:text-amen-text-dark"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3">
          <a
            href={`tel:${AMEN_PHONE_TEL}`}
            className="hidden items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-amen-text-soft transition hover:text-[#E31B23] lg:inline-flex"
          >
            <Phone className="h-3.5 w-3.5" />
            {AMEN_PHONE_DISPLAY}
          </a>
          <div className="hidden items-center gap-2 md:flex">
            <LanguageSwitcher />
            <AmenThemeToggle />
          </div>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center text-amen-text-dark hover:bg-amen-gray md:hidden"
            onClick={() => setIsMobileOpen((open) => !open)}
            aria-label={isMobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
          >
            {isMobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </nav>

      {isMobileOpen ? (
        <div className="border-t border-amen-gray-dark bg-amen-bg-card px-4 py-2 md:hidden">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-12 items-center border-b border-amen-gray-dark text-[11px] font-medium uppercase tracking-[0.18em] last:border-b-0 ${
                isActive(item.href, item.exact) ? "text-[#E31B23]" : "text-amen-text-dark"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <a
            href={`tel:${AMEN_PHONE_TEL}`}
            className="flex min-h-12 items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-amen-text-dark"
          >
            <Phone className="h-3.5 w-3.5 text-[#E31B23]" />
            {AMEN_PHONE_DISPLAY}
          </a>
          <div className="flex items-center gap-2 py-3">
            <LanguageSwitcher />
            <AmenThemeToggle />
          </div>
        </div>
      ) : null}
    </header>
  )
}
