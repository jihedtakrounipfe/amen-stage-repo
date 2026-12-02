import Link from "next/link"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { Facebook, Instagram, Linkedin, Mail, Phone, MapPin } from "lucide-react"
import { getBrandNames } from "@/lib/brand"
import { TritonisLogo } from "./logo"
import {
  TRADING_ADDRESS,
  TRADING_EMAIL,
  TRADING_PHONE_DISPLAY,
  TRADING_PHONE_TEL,
} from "@/lib/trading-contact"

export async function Footer() {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "footer" })
  const tNav = await getTranslations({ locale, namespace: "navigation" })
  const tServices = await getTranslations({ locale, namespace: "trading.services" })
  const { displayName, legalName } = getBrandNames("trading")
  const currentYear = new Date().getFullYear()

  const footerLinks = {
    navigation: [
      { href: "/trading", label: tNav('home') },
      { href: "/trading/vehicles/neuf", label: tNav('vehiclesNew') },
      { href: "/trading/vehicles/occasion", label: tNav('vehiclesUsed') },
      { href: "/trading/services", label: tNav('services') },
      { href: "/trading/actualites", label: tNav('news') },
      { href: "/trading/about", label: tNav('about') },
      { href: "/trading/contact", label: tNav('contact') },
      { href: "/trading/faq", label: tNav('faq') },
    ],
    services: [
      { href: "/trading/services#mena", label: tServices('maghreb.title') },
      { href: "/trading/services#fcr", label: tServices('fcr.title') },
      { href: "/trading/services#electrique", label: tServices('electric.title') },
      { href: "/trading/services#global", label: tServices('global.title') },
    ],
    legal: [
      { href: "/trading/about", label: t('legalNotice') },
      { href: "/trading/contact", label: t('terms') },
      { href: "/trading/contact", label: t('privacy') },
    ],
  }

  return (
    <footer className="relative overflow-x-hidden overflow-y-visible text-white border-t border-[var(--trading-metallic)]/25 bg-[var(--trading-footer-bg)] transition-colors duration-300">
      <div className="absolute inset-0 opacity-[0.10] bg-noise" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          {/* Company Info */}
          <div className="flex flex-col items-center space-y-6 text-center">
            <TritonisLogo
              layout="wordmark"
              className="[&_img]:h-auto [&_img]:w-auto [&_img]:max-h-24 [&_img]:object-contain md:[&_img]:max-h-28"
            />
            <p className="text-white/90 text-sm leading-relaxed">
              {t('companyDescription')}
            </p>
            <p className="text-white/60 text-xs leading-relaxed">
              {t('brandLegalNote', { displayName, legalName })}
            </p>
            <div className="flex justify-center space-x-4">
              <a
                href="#"
                className="text-white hover:text-white bg-[var(--trading-crimson)]/20 hover:bg-[var(--trading-crimson)]/40 border border-[var(--trading-crimson)]/45 hover:border-[var(--trading-crimson)] transition-all duration-300 p-3 rounded-lg"
                aria-label="Facebook"
              >
                <Facebook className="h-6 w-6" />
              </a>
              <a
                href="#"
                className="text-white hover:text-white bg-[var(--trading-crimson)]/20 hover:bg-[var(--trading-crimson)]/40 border border-[var(--trading-crimson)]/45 hover:border-[var(--trading-crimson)] transition-all duration-300 p-3 rounded-lg"
                aria-label="Instagram"
              >
                <Instagram className="h-6 w-6" />
              </a>
              <a
                href="#"
                className="text-white hover:text-white bg-[var(--trading-crimson)]/20 hover:bg-[var(--trading-crimson)]/40 border border-[var(--trading-crimson)]/45 hover:border-[var(--trading-crimson)] transition-all duration-300 p-3 rounded-lg"
                aria-label="LinkedIn"
              >
                <Linkedin className="h-6 w-6" />
              </a>
            </div>
          </div>

          {/* Navigation */}
          <div>
            <h2 className="text-white font-semibold mb-5 text-base tracking-[0.16em] uppercase relative after:content-[''] after:block after:mt-2 after:h-px after:w-10 after:bg-[var(--trading-crimson)]">
              {t('navigation')}
            </h2>
            <ul className="space-y-3">
              {footerLinks.navigation.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-white/85 hover:text-white transition-colors duration-300 text-sm group relative inline-block"
                  >
                    <span className="relative z-10">{link.label}</span>
                    <span className="absolute -bottom-2 left-0 w-0 h-px bg-[var(--trading-crimson)] transition-all duration-300 group-hover:w-full" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Services */}
          <div>
            <h2 className="text-white font-semibold mb-5 text-base tracking-[0.16em] uppercase relative after:content-[''] after:block after:mt-2 after:h-px after:w-10 after:bg-[var(--trading-crimson)]">
              {t('services')}
            </h2>
            <ul className="space-y-3">
              {footerLinks.services.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-white/85 hover:text-white transition-colors duration-300 text-sm group relative inline-block"
                  >
                    <span className="relative z-10">{link.label}</span>
                    <span className="absolute -bottom-2 left-0 w-0 h-px bg-[var(--trading-crimson)] transition-all duration-300 group-hover:w-full" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h2 className="text-white font-semibold mb-5 text-base tracking-[0.16em] uppercase relative after:content-[''] after:block after:mt-2 after:h-px after:w-10 after:bg-[var(--trading-crimson)]">
              {t('contact')}
            </h2>
            <ul className="space-y-4">
              <li className="flex items-start space-x-3 group">
                <Phone className="h-5 w-5 text-[var(--trading-crimson)] mt-0.5 flex-shrink-0" />
                {TRADING_PHONE_TEL ? (
                  <a
                    href={`tel:${TRADING_PHONE_TEL}`}
                    className="text-white/85 text-sm hover:text-white transition-colors"
                  >
                    {TRADING_PHONE_DISPLAY}
                  </a>
                ) : (
                  <span className="text-white/85 text-sm">{TRADING_PHONE_DISPLAY}</span>
                )}
              </li>
              <li className="flex items-start space-x-3 group">
                <Mail className="h-5 w-5 text-[var(--trading-crimson)] mt-0.5 flex-shrink-0" />
                <a
                  href={`mailto:${TRADING_EMAIL}`}
                  className="text-white/85 hover:text-white transition-colors text-sm break-all"
                >
                  {TRADING_EMAIL}
                </a>
              </li>
              <li className="flex items-start space-x-3 group">
                <MapPin className="h-5 w-5 text-[var(--trading-crimson)] mt-0.5 flex-shrink-0" />
                <span className="text-white/85 text-sm hover:text-white transition-colors">
                  {TRADING_ADDRESS}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-16 pt-8 border-t border-[var(--trading-metallic)]/20 flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
          <p className="text-white/80 text-sm">
            © {currentYear} {displayName}. {t('allRightsReserved')}.
          </p>
          <div className="flex flex-wrap gap-4 md:gap-8 justify-center md:justify-end">
            {footerLinks.legal.map((link, index) => (
              <Link
                key={index}
                href={link.href}
                className="text-white/80 hover:text-white transition-colors text-sm"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}

