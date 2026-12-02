"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { Facebook, Mail, Phone } from "lucide-react"
import { GrosLogo } from "./logo"
import { useGrosPath } from "./site-context"
import { AMEN_EMAIL, AMEN_FACEBOOK, AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"
import { getAmenAssistanceHomeUrl } from "@/lib/amen-gros"

const FOOTER_CATEGORY_CAP = 6

export function GrosFooter({
  categories,
}: {
  categories: Array<{ slug: string; label: string }>
}) {
  const t = useTranslations("gros.footer")
  const tNav = useTranslations("gros.nav")
  const shopHref = useGrosPath()
  const year = new Date().getFullYear()
  const catalogLinks = categories.slice(0, FOOTER_CATEGORY_CAP)

  return (
    <footer className="shop-footer on-dark relative shrink-0 overflow-hidden bg-[color:var(--navy)] text-white">
      <div className="h-px w-full bg-[color:var(--brand)]" aria-hidden />

      <div className="relative mx-auto max-w-[80rem] px-4 py-12 lg:py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:items-start">
          <div className="min-w-0">
            <GrosLogo tone="dark" size="footer" />
            <p className="mt-4 max-w-sm text-sm leading-6 text-white/70">{t("text")}</p>
            <a
              href={AMEN_FACEBOOK}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 transition hover:border-[color:var(--brand)] hover:text-[color:var(--brand)]"
              aria-label="Facebook"
            >
              <Facebook className="h-4 w-4" />
            </a>
          </div>

          <div className="min-w-0">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/35">
              {t("catalogTitle")}
            </h3>
            <ul className="shop-footer__catalog-list space-y-2">
              {catalogLinks.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={shopHref(`/gros/categories/${category.slug}`)}
                    className="text-sm text-white/70 transition hover:text-white"
                  >
                    {category.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href={shopHref("/gros/categories")}
                  className="text-sm font-medium text-[color:var(--brand)] transition hover:text-white"
                >
                  {t("allCategories")}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/35">
              {t("companyTitle")}
            </h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href={shopHref("/gros/detail")}
                  className="text-sm text-white/70 transition hover:text-white"
                >
                  {tNav("retail")}
                </Link>
              </li>
              <li>
                <Link
                  href={shopHref("/gros/categories")}
                  className="text-sm text-white/70 transition hover:text-white"
                >
                  {tNav("wholesale")}
                </Link>
              </li>
              <li>
                <Link
                  href={shopHref("/gros/politique")}
                  className="text-sm text-white/70 transition hover:text-white"
                >
                  {tNav("policy")}
                </Link>
              </li>
              <li>
                <Link
                  href={shopHref("/gros/demande")}
                  className="text-sm text-white/70 transition hover:text-white"
                >
                  {tNav("request")}
                </Link>
              </li>
              <li>
                <Link
                  href={shopHref("/gros/contact")}
                  className="text-sm text-white/70 transition hover:text-white"
                >
                  {tNav("contact")}
                </Link>
              </li>
              <li>
                <a
                  href={getAmenAssistanceHomeUrl()}
                  className="text-sm text-white/70 transition hover:text-white"
                >
                  {t("sister")}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/35">
              {t("contactTitle")}
            </h3>
            <ul className="space-y-3 text-sm">
              <li>
                <a
                  href={`tel:${AMEN_PHONE_TEL}`}
                  className="inline-flex items-center gap-2 text-white/70 transition hover:text-white"
                >
                  <Phone className="h-4 w-4 text-[color:var(--brand)]" />
                  {AMEN_PHONE_DISPLAY}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${AMEN_EMAIL}`}
                  className="inline-flex items-center gap-2 break-all text-white/70 transition hover:text-white"
                >
                  <Mail className="h-4 w-4 shrink-0 text-[color:var(--brand)]" />
                  {AMEN_EMAIL}
                </a>
              </li>
              <li className="pt-1 text-white/40">{t("hours")}</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="relative border-t border-white/10 px-4 py-5">
        <div className="mx-auto flex max-w-[80rem] flex-col items-center justify-between gap-3 text-xs text-white/35 sm:flex-row">
          <p>
            © {year} Amen Shop. {t("rights")}
          </p>
          <p>{t("legal")}</p>
        </div>
      </div>
    </footer>
  )
}
