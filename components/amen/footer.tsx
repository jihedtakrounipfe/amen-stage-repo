"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { Mail, Phone, MapPin, Facebook } from "lucide-react"
import { AmenLogo } from "./logo"
import {
  AMEN_EMAIL,
  AMEN_FACEBOOK,
  AMEN_PHONE_DISPLAY,
  AMEN_PHONE_TEL,
} from "@/lib/amen-contact"

export function Footer() {
  const t = useTranslations("amen.footer")
  const tNav = useTranslations("amen.navigation")
  const currentYear = new Date().getFullYear()

  const footerLinks = {
    navigation: [
      { href: "/amen", label: tNav("home") },
      { href: "/amen/tarif", label: tNav("tarif") },
      { href: "/amen/domaines", label: tNav("domaines") },
      { href: "/amen/pourquoi-nous", label: tNav("pourquoiNous") },
      { href: "/amen/veille-legale", label: tNav("veilleLegale") },
      { href: "/amen/contact", label: tNav("contact") },
    ],
    services: [
      { href: "/amen/domaines#fcr", label: t("services.fcr") },
      { href: "/amen/domaines#sourcing", label: t("services.sourcing") },
      { href: "/amen/domaines#risques", label: t("services.risques") },
      { href: "/amen/domaines#administratif", label: t("services.administratif") },
    ],
  }

  return (
    <footer className="relative overflow-hidden text-white border-t border-slate-700/60 bg-gradient-to-br from-slate-950 via-slate-900 to-[#0B1220]">
      <div className="absolute inset-0 opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PGNpcmNsZSBjeD0iMzAiIGN5PSIzMCIgcj0iMiIvPjwvZz48L2c+PC9zdmc+')]"></div>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          <div className="space-y-6">
            <AmenLogo tone="dark" layout="full" className="[&_img]:h-16 [&_img]:md:h-20 [&_img]:max-w-[280px]" />
            <p className="text-white text-sm leading-relaxed">
              {t("companyDescription")}
            </p>
            <a
              href={AMEN_FACEBOOK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-sm text-white/95 transition-colors hover:border-white/40 hover:bg-white/10 hover:text-white"
              aria-label="Facebook Amen Global"
            >
              <Facebook className="h-5 w-5 shrink-0" aria-hidden />
              Facebook
            </a>
          </div>

          <div>
            <h2 className="text-white font-semibold mb-5 text-base tracking-wide uppercase relative after:content-[''] after:block after:mt-2 after:h-px after:w-10 after:bg-white/50">
              {t("navigation")}
            </h2>
            <ul className="space-y-3">
              {footerLinks.navigation.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center text-white/95 hover:text-white transition-colors duration-300 text-sm group relative"
                  >
                    <span className="relative z-10">{link.label}</span>
                    <span className="absolute -bottom-1 left-0 w-0 h-px bg-white transition-all duration-300 group-hover:w-full" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-white font-semibold mb-5 text-base tracking-wide uppercase relative after:content-[''] after:block after:mt-2 after:h-px after:w-10 after:bg-white/50">
              {t("services.title")}
            </h2>
            <ul className="space-y-3">
              {footerLinks.services.map((link) => (
                <li key={`${link.href}-${link.label}`}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center text-white/95 hover:text-white transition-colors duration-300 text-sm group relative"
                  >
                    <span className="relative z-10">{link.label}</span>
                    <span className="absolute -bottom-1 left-0 w-0 h-px bg-white transition-all duration-300 group-hover:w-full" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-white font-semibold mb-5 text-base tracking-wide uppercase relative after:content-[''] after:block after:mt-2 after:h-px after:w-10 after:bg-white/50">
              {t("contact")}
            </h2>
            <ul className="space-y-3">
              <li className="flex min-h-11 items-center gap-3 group">
                <Phone className="h-5 w-5 text-white shrink-0" aria-hidden />
                <a
                  href={`tel:${AMEN_PHONE_TEL}`}
                  className="text-white/95 text-sm hover:text-white transition-colors"
                >
                  {AMEN_PHONE_DISPLAY}
                </a>
              </li>
              <li className="flex min-h-11 items-center gap-3 group">
                <Mail className="h-5 w-5 text-white shrink-0" aria-hidden />
                <a
                  href={`mailto:${AMEN_EMAIL}`}
                  className="text-white/95 hover:text-white transition-colors text-sm break-all"
                >
                  {AMEN_EMAIL}
                </a>
              </li>
              <li className="flex min-h-11 items-center gap-3 group">
                <MapPin className="h-5 w-5 text-white shrink-0" aria-hidden />
                <span className="text-white/95 text-sm">Tunisie</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-16 pt-8 border-t border-white/20 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-white/95 text-sm">
            © {currentYear} Amen Global Assistance. {t("allRightsReserved")}.
          </p>
          <div className="flex flex-wrap gap-4 md:gap-8 justify-center md:justify-end">
            <Link
              href="/amen/contact#mentions-legales"
              className="inline-flex min-h-11 items-center text-white/95 hover:text-white transition-colors text-sm"
            >
              {t("legalNotice")}
            </Link>
            <Link
              href="/amen/contact#cgv"
              className="inline-flex min-h-11 items-center text-white/95 hover:text-white transition-colors text-sm"
            >
              {t("terms")}
            </Link>
            <Link
              href="/amen/contact#confidentialite"
              className="inline-flex min-h-11 items-center text-white/95 hover:text-white transition-colors text-sm"
            >
              {t("privacy")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
