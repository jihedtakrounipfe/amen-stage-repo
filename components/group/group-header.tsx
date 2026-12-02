"use client"

import Link from "next/link"
import { Phone } from "lucide-react"
import { useTranslations } from "next-intl"
import { GroupLogoMark } from "./group-logo-mark"
import { GroupPreferences } from "./group-preferences"
import { ScrollToSection } from "./scroll-to-section"
import { AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"

export function GroupHeader() {
  const t = useTranslations("group")

  return (
    <header className="group-portal__topbar">
      <div className="group-portal__topbar-accent" aria-hidden />
      <div className="mx-auto flex h-[4.25rem] max-w-[80rem] items-center gap-3 px-4 sm:h-[4.5rem] sm:px-6">
        <Link href="/" className="inline-flex shrink-0 items-center gap-2.5" aria-label="Amen Global">
          <GroupLogoMark variant="header" linked={false} />
          <span className="text-[0.95rem] font-semibold tracking-tight text-[var(--group-ink)]">
            Amen Global
          </span>
        </Link>

        <nav className="ml-4 hidden items-center md:flex" aria-label={t("footer.navTitle")}>
          <ScrollToSection id="portails" className="group-portal__nav-link">
            {t("footer.portals")}
          </ScrollToSection>
          <ScrollToSection id="groupe" className="group-portal__nav-link">
            {t("footer.about")}
          </ScrollToSection>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <a
            href={`tel:${AMEN_PHONE_TEL}`}
            className="hidden items-center gap-2 px-2 py-2 text-sm font-medium text-[var(--group-muted)] transition hover:text-[var(--group-ink)] lg:inline-flex"
          >
            <Phone className="h-4 w-4 text-[var(--group-primary)]" aria-hidden />
            {AMEN_PHONE_DISPLAY}
          </a>
          <GroupPreferences variant="on-light" />
        </div>
      </div>
    </header>
  )
}
