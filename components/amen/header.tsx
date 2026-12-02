"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Menu, X, LogIn } from "lucide-react"
import { LanguageSwitcher } from "./language-switcher"
import { AmenThemeToggle } from "./theme-toggle"
import { AmenLogo } from "./logo"

export function Header() {
  const t = useTranslations('amen.navigation')
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50)
    }
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const navItems = [
    { href: "/amen", label: t('home') },
    { href: "/amen/tarif", label: t('tarif') },
    { href: "/amen/domaines", label: t('domaines') },
    { href: "/amen/pourquoi-nous", label: t('pourquoiNous') },
    { href: "/amen/veille-legale", label: t('veilleLegale') },
    { href: "/amen/contact", label: t('contact') },
  ]

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 bg-amen-bg-card border-b border-amen-gray-dark ${
        isScrolled ? "shadow-lg" : "shadow-sm"
      }`}
    >
      <nav className="mx-auto max-w-6xl px-4 sm:px-10 lg:px-14">
        <div className="relative flex h-16 items-center justify-between gap-3 sm:h-20 md:h-24 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-6">
          {/* Logo */}
          <div className="min-w-0 shrink justify-self-start pl-0 md:pl-2">
            <Link
              href="/amen"
              className="group inline-flex max-w-full shrink-0 items-center transition-opacity duration-300 hover:opacity-90"
              aria-label="Amen Global Assistance"
            >
              <AmenLogo
                tone="light"
                layout="full"
                priority
                className="dark:hidden [&_img]:h-12 [&_img]:w-auto [&_img]:max-w-[88px] [&_img]:object-contain sm:[&_img]:h-14 sm:[&_img]:max-w-[100px] md:[&_img]:h-[4.75rem] md:[&_img]:max-w-[130px]"
              />
              <AmenLogo
                tone="dark"
                layout="full"
                priority
                className="hidden dark:inline-flex [&_img]:h-12 [&_img]:w-auto [&_img]:max-w-[88px] [&_img]:object-contain sm:[&_img]:h-14 sm:[&_img]:max-w-[100px] md:[&_img]:h-[4.75rem] md:[&_img]:max-w-[130px]"
              />
            </Link>
          </div>

          {/* Desktop Navigation — centrée */}
          <div className="hidden md:flex items-center justify-center gap-2 lg:gap-3">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="relative inline-flex min-h-11 items-center px-2 text-amen-text-light hover:text-amen-primary transition-colors text-sm font-medium whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </div>

          {/* Actions droite */}
          <div className="flex shrink-0 items-center justify-self-end gap-1 sm:gap-2 pr-0 md:pr-2">
            <div className="hidden md:flex items-center gap-2">
              <LanguageSwitcher />
              <AmenThemeToggle />
              <Link
                href="/amen/access"
                className="inline-flex h-11 w-11 items-center justify-center text-amen-text-light hover:text-amen-primary transition-colors rounded-lg hover:bg-amen-gray/50"
                title="Connexion"
                aria-label="Connexion"
              >
                <LogIn className="h-5 w-5" aria-hidden />
              </Link>
            </div>

            <button
              type="button"
              className="md:hidden inline-flex h-11 w-11 items-center justify-center text-amen-text-dark hover:text-amen-primary transition-all duration-300 rounded-lg hover:bg-amen-gray"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="h-6 w-6" aria-hidden />
              ) : (
                <Menu className="h-6 w-6" aria-hidden />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="md:hidden pb-4 space-y-2 border-t border-amen-gray-dark dark:border-[#2D3550] mt-4 pt-4 bg-amen-bg-card dark:bg-[#1B2238] rounded-b-xl shadow-lg">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex min-h-11 items-center text-amen-text-dark hover:text-amen-primary transition-colors text-sm font-medium px-4 rounded-lg hover:bg-amen-gray"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <div className="px-4 pt-2 border-t border-amen-gray-dark mt-2 flex items-center justify-between gap-3">
              <LanguageSwitcher />
              <div className="flex items-center gap-2">
                <AmenThemeToggle />
                <Link
                  href="/amen/access"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="inline-flex h-11 w-11 items-center justify-center text-amen-text-dark hover:text-amen-primary transition-colors rounded-lg hover:bg-amen-gray"
                  title="Connexion"
                  aria-label="Connexion"
                >
                  <LogIn className="h-5 w-5" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  )
}


