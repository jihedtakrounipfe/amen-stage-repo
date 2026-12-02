"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { Facebook, Mail, Phone } from "lucide-react"
import { CarsLogo } from "./logo"
import { useCarsPath } from "./site-context"
import { AMEN_EMAIL, AMEN_FACEBOOK, AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"
import { getAmenPublicHomeUrl } from "@/lib/amen-cars"

export function CarsFooter() {
  const t = useTranslations("cars.footer")
  const tNav = useTranslations("cars.navigation")
  const carsHref = useCarsPath()
  const year = new Date().getFullYear()

  const navigation = [
    { href: carsHref("/cars"), label: tNav("home") },
    { href: carsHref("/cars/vehicules"), label: tNav("vehicles") },
    { href: carsHref("/cars/contact"), label: tNav("contact") },
  ]

  const discover = [
    { href: carsHref("/cars/marques"), label: tNav("brands") },
  ]

  return (
    <footer className="border-t border-white/10 bg-[#0A0A0A] text-white">
      <div className="mx-auto max-w-6xl px-4 py-16 lg:py-20">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <CarsLogo tone="dark" />
            <p className="mt-6 max-w-sm text-sm font-light leading-7 text-white/60">{t("description")}</p>
          </div>

          <div>
            <h2 className="mb-5 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/40">
              {tNav("home")}
            </h2>
            <ul className="space-y-1">
              {navigation.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex py-1.5 text-sm text-white/75 transition hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="mb-5 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/40">
              {tNav("vehicles")}
            </h2>
            <ul className="space-y-1">
              {discover.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex py-1.5 text-sm text-white/75 transition hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={getAmenPublicHomeUrl()}
                  className="inline-flex py-1.5 text-sm text-white/75 transition hover:text-white"
                >
                  {t("sister")}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="mb-5 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/40">
              {t("contact")}
            </h2>
            <ul className="space-y-4 text-sm text-white/75">
              <li>
                <a
                  href={`tel:${AMEN_PHONE_TEL}`}
                  className="inline-flex items-center gap-3 transition hover:text-white"
                >
                  <Phone className="h-4 w-4 text-[#E31B23]" />
                  {AMEN_PHONE_DISPLAY}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${AMEN_EMAIL}`}
                  className="inline-flex items-center gap-3 transition hover:text-white"
                >
                  <Mail className="h-4 w-4 text-[#E31B23]" />
                  {AMEN_EMAIL}
                </a>
              </li>
              <li>
                <a
                  href={AMEN_FACEBOOK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-3 transition hover:text-white"
                >
                  <Facebook className="h-4 w-4 text-[#E31B23]" />
                  Facebook
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-3 border-t border-white/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <span className="h-px w-10 bg-[#E31B23] sm:hidden" />
          <p className="text-xs tracking-[0.08em] text-white/40">
            © {year} Amen Cars. {t("rights")}.
          </p>
        </div>
      </div>
    </footer>
  )
}
