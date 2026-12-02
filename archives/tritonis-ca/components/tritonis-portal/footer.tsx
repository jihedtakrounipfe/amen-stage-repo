"use client"

import { Mail, Phone } from "lucide-react"
import { useTranslations } from "next-intl"
import { TritonisPortalLogo } from "./logo"
import { GroupPortalAnchor } from "@/components/group/portal-anchor"
import { GroupPreferences } from "@/components/group/group-preferences"
import { ScrollToSection } from "@/components/group/scroll-to-section"
import { TRADING_EMAIL, TRADING_PHONE_DISPLAY, TRADING_PHONE_TEL } from "@/lib/trading-contact"
import { getTritonisPortalHomeHref } from "@/lib/tritonis-portal-host"

type PortalLink = {
  id: string
  href: string
  brand: string
}

export function TritonisPortalFooter({
  portals,
  year,
}: {
  portals: PortalLink[]
  year: number
}) {
  const t = useTranslations("tritonisPortal")

  const portalLabel = (id: string, fallback: string) => {
    if (id === "motors") return t("footer.motors")
    if (id === "shop") return t("footer.shop")
    return fallback
  }

  return (
    <footer className="tritonis-foot">
      <div className="tritonis-foot__row">
        <div className="tritonis-foot__brand">
          <TritonisPortalLogo variant="footer" href={getTritonisPortalHomeHref()} linked />
          <div>
            <p>{t("footer.brand")}</p>
            <span>{t("footer.description")}</span>
          </div>
        </div>
        <div className="tritonis-foot__cols">
          <div>
            <h2>{t("footer.portalTitle")}</h2>
            <ul>
              {portals.map((portal) => (
                <li key={portal.id}>
                  <GroupPortalAnchor href={portal.href}>{portalLabel(portal.id, portal.brand)}</GroupPortalAnchor>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>{t("footer.navTitle")}</h2>
            <ul>
              <li>
                <ScrollToSection id="portails">{t("footer.portals")}</ScrollToSection>
              </li>
              <li>
                <ScrollToSection id="groupe">{t("footer.about")}</ScrollToSection>
              </li>
            </ul>
          </div>
          <div>
            <h2>{t("footer.contactTitle")}</h2>
            <ul>
              <li>
                <a href={`tel:${TRADING_PHONE_TEL}`}>
                  <Phone className="h-3.5 w-3.5" aria-hidden />
                  {TRADING_PHONE_DISPLAY}
                </a>
              </li>
              <li>
                <a href={`mailto:${TRADING_EMAIL}`}>
                  <Mail className="h-3.5 w-3.5" aria-hidden />
                  {TRADING_EMAIL}
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
      <div className="tritonis-foot__base">
        <p>
          © {year} {t("footer.brand")}. {t("footer.rights")}
        </p>
        <p>
          <span>{t("footer.legalNotice")}</span>
          <span>{t("footer.terms")}</span>
          <span>{t("footer.privacy")}</span>
        </p>
        <div className="tritonis-portal__prefs">
          <GroupPreferences variant="on-light" />
        </div>
      </div>
    </footer>
  )
}
