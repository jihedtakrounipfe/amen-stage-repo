import Link from "next/link"
import { CreditCard, Facebook, Instagram, Linkedin, Mail, MapPin, Phone, ShieldCheck, Truck } from "lucide-react"
import { TritonisShopLogo } from "./logo"
import { TRITONIS_SHOP_NAME } from "@/lib/tritonis-shop"
import {
  TRADING_ADDRESS,
  TRADING_EMAIL,
  TRADING_PHONE_DISPLAY,
  TRADING_PHONE_TEL,
} from "@/lib/trading-contact"

type FooterProps = {
  homeHref?: string
  catalogHref?: string
  categoriesHref?: string
  aboutHref?: string
  contactHref?: string
  reportHref?: string
  cartHref?: string
  accountHref?: string
  trackHref?: string
}

export function TritonisShopFooter({
  homeHref = "/",
  catalogHref = "/produits",
  categoriesHref = "/categories",
  aboutHref = "/about",
  contactHref = "/contact",
  reportHref = "/signaler",
  cartHref = "/panier",
  accountHref = "/compte",
  trackHref = "/suivi",
}: FooterProps) {
  const year = new Date().getFullYear()

  const shopLinks = [
    { href: homeHref, label: "Accueil" },
    { href: catalogHref, label: "Boutique" },
    { href: categoriesHref, label: "Catégories" },
    { href: cartHref, label: "Panier" },
    { href: accountHref, label: "Mon compte" },
  ]

  const helpLinks = [
    { href: trackHref, label: "Suivi de colis" },
    { href: aboutHref, label: "À propos" },
    { href: contactHref, label: "Contact" },
    { href: reportHref, label: "Signaler un problème" },
  ]

  const trust = [
    { icon: Truck, text: "Livraison internationale" },
    { icon: ShieldCheck, text: "Paiement sécurisé" },
    { icon: CreditCard, text: "Commande en ligne" },
  ]

  return (
    <footer className="relative shrink-0 border-t border-[var(--ts-line)] ts-section-dark">
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-30 ts-grid-lines" aria-hidden />
      <div className="ts-container relative z-10 py-10 md:py-12">
        <div className="flex flex-wrap justify-center gap-5 border-b border-white/10 pb-6 md:gap-8">
          {trust.map((item) => (
            <div key={item.text} className="flex items-center gap-2 text-sm font-medium text-white/80">
              <item.icon className="h-4 w-4 text-[var(--ts-brand)]" />
              {item.text}
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-8 md:grid-cols-2 lg:grid-cols-4 lg:items-start">
          <div className="min-w-0 space-y-3">
            <TritonisShopLogo variant="footer" />
            <p className="text-xs leading-5 text-white/50">
              Commerce international par Tritonis Global Trading Inc.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--ts-brand)]">Boutique</h3>
            <ul className="mt-3 space-y-2">
              {shopLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-white/80 transition hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--ts-brand)]">Aide</h3>
            <ul className="mt-3 space-y-2">
              {helpLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm text-white/80 transition hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href="https://www.tritonismotors.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-white/80 transition hover:text-white"
                >
                  Tritonis Trading
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--ts-brand)]">Contact</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-white/80">
              {TRADING_PHONE_TEL ? (
                <li className="flex items-start gap-2">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ts-brand)]" />
                  <a href={`tel:${TRADING_PHONE_TEL}`} className="hover:text-white">
                    {TRADING_PHONE_DISPLAY}
                  </a>
                </li>
              ) : null}
              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ts-brand)]" />
                <a href={`mailto:${TRADING_EMAIL}`} className="break-all hover:text-white">
                  {TRADING_EMAIL}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ts-brand)]" />
                <span>{TRADING_ADDRESS}</span>
              </li>
            </ul>
            <div className="mt-4 flex gap-2">
              {[Facebook, Instagram, Linkedin].map((Icon, i) => (
                <a
                  key={i}
                  href="#"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition hover:border-[var(--ts-brand)] hover:bg-[var(--ts-brand)]/20"
                  aria-label="Social"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-8 border-t border-white/10 pt-6 text-center text-xs text-white/50">
          © {year} {TRITONIS_SHOP_NAME}
        </p>
      </div>
    </footer>
  )
}
