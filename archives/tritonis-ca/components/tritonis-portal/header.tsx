"use client"

import { useState } from "react"
import Link from "next/link"
import { Menu, Phone, X } from "lucide-react"
import { useTranslations } from "next-intl"
import { TritonisPortalLogo } from "./logo"
import { GroupPreferences } from "@/components/group/group-preferences"
import { ScrollToSection } from "@/components/group/scroll-to-section"
import { getTritonisPortalHomeHref } from "@/lib/tritonis-portal-host"
import { TRADING_PHONE_DISPLAY, TRADING_PHONE_TEL } from "@/lib/trading-contact"

export function TritonisPortalHeader() {
  const t = useTranslations("tritonisPortal")
  const [open, setOpen] = useState(false)

  const close = () => setOpen(false)

  return (
    <header className="tritonis-portal__bar">
      <div className="tritonis-portal__bar-row">
        <Link href={getTritonisPortalHomeHref()} className="tritonis-portal__brand" aria-label="Tritonis Global Trading">
          <TritonisPortalLogo variant="header" linked={false} />
          <span className="tritonis-portal__word">
            <strong>Tritonis</strong>
            <em>Global Trading</em>
          </span>
        </Link>

        <nav className="tritonis-portal__nav" aria-label={t("nav.label")}>
          <ScrollToSection id="portails" className="tritonis-portal__nav-link">
            {t("nav.services")}
          </ScrollToSection>
          <ScrollToSection id="groupe" className="tritonis-portal__nav-link">
            {t("nav.about")}
          </ScrollToSection>
          <ScrollToSection id="contact" className="tritonis-portal__nav-link">
            {t("nav.contact")}
          </ScrollToSection>
        </nav>

        <div className="tritonis-portal__tools">
          <a href={`tel:${TRADING_PHONE_TEL}`} className="tritonis-portal__call">
            <Phone className="h-3.5 w-3.5" aria-hidden />
            {TRADING_PHONE_DISPLAY}
          </a>
          <div className="tritonis-portal__prefs">
            <GroupPreferences variant="on-light" />
          </div>
          <button
            type="button"
            className="tritonis-portal__menu"
            aria-label={open ? t("nav.close") : t("nav.open")}
            aria-expanded={open}
            aria-controls="tritonis-portal-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </div>

      {open ? (
        <nav id="tritonis-portal-menu" className="tritonis-portal__drawer" aria-label={t("nav.label")}>
          <ScrollToSection id="portails" className="tritonis-portal__drawer-link" onNavigate={close}>
            {t("nav.services")}
          </ScrollToSection>
          <ScrollToSection id="groupe" className="tritonis-portal__drawer-link" onNavigate={close}>
            {t("nav.about")}
          </ScrollToSection>
          <ScrollToSection id="contact" className="tritonis-portal__drawer-link" onNavigate={close}>
            {t("nav.contact")}
          </ScrollToSection>
          <a href={`tel:${TRADING_PHONE_TEL}`} className="tritonis-portal__drawer-call" onClick={close}>
            {TRADING_PHONE_DISPLAY}
          </a>
        </nav>
      ) : null}
    </header>
  )
}
