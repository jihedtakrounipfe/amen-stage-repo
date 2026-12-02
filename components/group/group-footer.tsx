"use client"

import { Mail, Phone } from "lucide-react"
import { useTranslations } from "next-intl"
import { GroupLogoMark } from "./group-logo-mark"
import { GroupPortalAnchor } from "./portal-anchor"
import { GroupPreferences } from "./group-preferences"
import { ScrollToSection } from "./scroll-to-section"
import { AMEN_EMAIL, AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"

type PortalLink = {
  id: string
  href: string
  brand: string
}

export function GroupFooter({
  portals,
  year,
}: {
  portals: PortalLink[]
  year: number
}) {
  const t = useTranslations("group")

  const portalLabel = (id: string, fallback: string) => {
    if (id === "fcr") return t("footer.assistance")
    if (id === "shop") return t("footer.shop")
    if (id === "cars") return t("footer.cars")
    return fallback
  }

  const linkClass = "group-portal__footer-link inline-flex min-h-7 items-center text-sm"

  return (
    <footer className="group-portal__footer">
      <div className="mx-auto max-w-[80rem] px-4 py-8 sm:px-6 md:py-10">
        <div className="group-portal__footer-main">
          <div className="group-portal__footer-brand">
            <GroupLogoMark variant="footer-large" href="/" linked />
          </div>

          <div className="group-portal__footer-columns">
            <div>
              <h2 className="group-portal__footer-heading">{t("footer.navTitle")}</h2>
              <ul className="mt-3 space-y-1">
                <li>
                  <ScrollToSection id="groupe" className={linkClass}>
                    {t("footer.about")}
                  </ScrollToSection>
                </li>
                <li>
                  <ScrollToSection id="portails" className={linkClass}>
                    {t("footer.portals")}
                  </ScrollToSection>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="group-portal__footer-heading">{t("footer.portalTitle")}</h2>
              <ul className="mt-3 space-y-1">
                {portals.map((portal) => (
                  <li key={portal.id}>
                    <GroupPortalAnchor href={portal.href} className={linkClass}>
                      {portalLabel(portal.id, portal.brand)}
                    </GroupPortalAnchor>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="group-portal__footer-heading">{t("footer.contactTitle")}</h2>
              <ul className="mt-3 space-y-1.5 text-sm">
                <li>
                  <a href={`tel:${AMEN_PHONE_TEL}`} className={`${linkClass} gap-2`}>
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--group-primary)]" aria-hidden />
                    {AMEN_PHONE_DISPLAY}
                  </a>
                </li>
                <li>
                  <a href={`mailto:${AMEN_EMAIL}`} className={`${linkClass} gap-2 break-all`}>
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--group-primary)]" aria-hidden />
                    {AMEN_EMAIL}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-center text-xs text-white/40 sm:text-left">
            © {year} {t("footer.brand")}. {t("footer.rights")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs sm:justify-end">
            <span className="group-portal__footer-link cursor-default select-none">
              {t("footer.legalNotice")}
            </span>
            <span className="group-portal__footer-link cursor-default select-none">
              {t("footer.terms")}
            </span>
            <span className="group-portal__footer-link cursor-default select-none">
              {t("footer.privacy")}
            </span>
            <GroupPreferences variant="on-dark" />
          </div>
        </div>
      </div>
    </footer>
  )
}
