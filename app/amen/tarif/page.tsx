import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import Link from "next/link"
import type { Metadata } from "next"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import {
  Search,
  CheckCircle2,
  ArrowRight,
  BadgePercent,
  Shield,
  Clock,
  Scale,
  Eye,
  Handshake,
  Sparkles,
  Package,
} from "lucide-react"
import {
  AMEN_CONTACT_URL,
  AMEN_SOURCING_OFFERS,
  TRITONIS_CATALOGUE_URL,
} from "@/lib/amen-sourcing"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "amen.tarif" })

  return {
    title: t("meta.title"),
    description: t("meta.description"),
  }
}

function OfferCard({
  featured,
  launchBadge,
  header,
  priceBlock,
  intro,
  features,
  benefit,
  cta,
  ctaHref,
}: {
  featured?: boolean
  launchBadge?: string
  header: ReactNode
  priceBlock: ReactNode
  intro: string
  features: string[]
  benefit: string
  cta: string
  ctaHref: string
}) {
  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-2xl bg-amen-bg-card shadow-lg ${
        featured
          ? "border-2 border-amen-primary shadow-xl lg:scale-[1.02] lg:shadow-2xl"
          : "border border-amen-gray-dark hover:shadow-xl transition-shadow"
      }`}
    >
      {launchBadge && (
        <div className="pointer-events-none absolute right-3 top-3 z-20 sm:right-4 sm:top-4">
          <span className="pointer-events-auto inline-flex items-center rounded-full bg-amber-500 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-md">
            {launchBadge}
          </span>
        </div>
      )}
      {header}
      <div className="border-b border-amen-gray-dark bg-amen-bg px-6 py-6">{priceBlock}</div>
      <div className="flex flex-1 flex-col p-6 md:p-8">
        <p className="mb-6 leading-relaxed text-amen-text-light">{intro}</p>
        <ul className="mb-6 space-y-3">
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amen-primary" />
              <span className="text-sm text-amen-text-dark">{feature}</span>
            </li>
          ))}
        </ul>
        <p className="mb-8 text-sm font-medium leading-relaxed text-amen-primary">
          {benefit}
        </p>
        <div className="mt-auto">
          <Link href={ctaHref}>
            <Button className="w-full bg-amen-primary text-white hover:bg-amen-primary-dark">
              {cta}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    </article>
  )
}

export default async function TarifPage() {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "amen.tarif" })

  const getFeatures = (base: string, max = 12) =>
    Array.from({ length: max }, (_, i) => `${base}.${i}`)
      .filter((key) => t.has(key))
      .map((key) => t(key))

  const partnerFeats = getFeatures("offers.partner.features")
  const thirdPartyFeats = getFeatures("offers.thirdParty.features")

  const partnerOffer = AMEN_SOURCING_OFFERS.PARTNER_NETWORK
  const thirdPartyOffer = AMEN_SOURCING_OFFERS.CLIENT_SUPPLIER

  const trustIcons = [BadgePercent, Eye, Shield, Handshake, Search, Clock, Scale]
  const trustPoints = Array.from({ length: trustIcons.length }, (_, i) => {
    const titleKey = `trust.points.${i}.title`
    const descKey = `trust.points.${i}.description`
    if (!t.has(titleKey) || !t.has(descKey)) return null
    return {
      title: t(titleKey),
      description: t(descKey),
    }
  }).filter((p): p is { title: string; description: string } => p !== null)

  return (
    <main className="min-h-screen pt-24">
      <section className="relative overflow-hidden bg-gradient-to-br from-amen-primary via-amen-primary-dark to-amen-primary-light px-4 py-16 text-white md:py-24">
        <div className="absolute inset-0 opacity-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIyIi8+PC9nPjwvZz48L3N2Zz4=')]" />
        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-2 backdrop-blur-sm">
              <Sparkles className="h-5 w-5 text-white" />
              <span className="text-sm font-semibold uppercase tracking-wide text-white">
                {t("hero.badge")}
              </span>
            </div>
            <h1 className="mb-6 font-serif text-4xl font-bold leading-tight md:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="mb-6 text-xl leading-relaxed text-white/90 md:text-2xl">
              {t("hero.subtitle")}
            </p>
            <p className="mx-auto max-w-2xl text-lg text-white/80">
              {t("hero.description")}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-amen-bg px-4 py-16 md:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="mb-4 font-serif text-3xl font-bold text-amen-primary md:text-4xl">
            {t("intro.title")}
          </h2>
          <p className="text-lg leading-relaxed text-amen-text-light">
            {t("intro.text")}
          </p>
        </div>
      </section>

      <section className="bg-amen-bg-soft px-4 py-16 md:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center md:mb-16">
            <h2 className="mb-4 font-serif text-4xl font-bold text-amen-primary md:text-5xl">
              {t("offers.title")}
            </h2>
            {t("offers.subtitle") ? (
              <p className="mx-auto max-w-2xl text-lg text-amen-text-light">
                {t("offers.subtitle")}
              </p>
            ) : null}
          </div>

          <div className="mx-auto grid max-w-5xl items-stretch gap-8 lg:grid-cols-2">
            <OfferCard
              featured
              launchBadge={t("offers.launchBadge")}
              header={
                <div className="flex min-h-[9.5rem] flex-col justify-end bg-gradient-to-br from-amen-primary-dark via-amen-primary to-amen-primary-light px-6 pb-8 pt-14 text-white sm:min-h-[10rem] sm:pt-12">
                  <div className="mb-3 inline-flex max-w-full items-start gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide">
                    <Search className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 break-words leading-snug">
                      {t("offers.featured")} · {t("offers.partner.tagline")}
                    </span>
                  </div>
                  <h3 className="font-serif text-2xl font-bold md:text-3xl">
                    {t("offers.partner.title")}
                  </h3>
                </div>
              }
              priceBlock={
                <div className="flex flex-wrap items-end gap-3">
                  <span className="font-serif text-5xl font-bold leading-none text-amen-text-dark">
                    {String(partnerOffer.publicPriceTnd ?? 0)}
                  </span>
                  <span className="pb-1 text-lg font-semibold text-amen-text-dark">
                    {t("offers.currency")}
                  </span>
                  {partnerOffer.oldPriceTnd != null && (
                    <span className="pb-1 text-sm text-amen-text-light">
                      {t("offers.insteadOf")}{" "}
                      <span className="line-through">
                        {partnerOffer.oldPriceTnd} {t("offers.currency")}
                      </span>
                    </span>
                  )}
                </div>
              }
              intro={t("offers.partner.intro")}
              features={partnerFeats}
              benefit={t("offers.partner.benefit")}
              cta={t("offers.ctaCatalogue")}
              ctaHref={TRITONIS_CATALOGUE_URL}
            />

            <OfferCard
              header={
                <div className="flex min-h-[9.5rem] flex-col justify-end bg-gradient-to-br from-amen-primary to-amen-primary-dark px-6 pb-8 pt-14 text-white sm:min-h-[10rem] sm:pt-12">
                  <div className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide">
                    <Package className="h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 break-words leading-snug">
                      {t("offers.thirdParty.tagline")}
                    </span>
                  </div>
                  <h3 className="font-serif text-2xl font-bold md:text-3xl">
                    {t("offers.thirdParty.title")}
                  </h3>
                </div>
              }
              priceBlock={
                <div className="flex items-end gap-3">
                  <span className="font-serif text-3xl font-bold leading-none text-amen-text-dark md:text-4xl">
                    {t("offers.thirdParty.priceLabel")}
                  </span>
                  {thirdPartyOffer.publicPriceTnd == null ? null : (
                    <span className="pb-1 text-lg font-semibold text-amen-text-dark">
                      {t("offers.currency")}
                    </span>
                  )}
                </div>
              }
              intro={t("offers.thirdParty.intro")}
              features={thirdPartyFeats}
              benefit={t("offers.thirdParty.benefit")}
              cta={t("offers.ctaContact")}
              ctaHref={AMEN_CONTACT_URL}
            />
          </div>
        </div>
      </section>

      {trustPoints.length > 0 && (
        <section className="bg-amen-bg px-4 py-16 md:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="mb-12 text-center md:mb-16">
              <h2 className="mb-4 font-serif text-4xl font-bold text-amen-primary md:text-5xl">
                {t("trust.title")}
              </h2>
              <p className="mx-auto max-w-2xl text-lg text-amen-text-light">
                {t("trust.subtitle")}
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {trustPoints.map((point, index) => {
                const Icon = trustIcons[index] ?? Shield
                return (
                  <div
                    key={point.title}
                    className="rounded-2xl border border-amen-gray-dark bg-amen-bg-card p-6 transition-all hover:border-amen-primary hover:shadow-lg"
                  >
                    <div className="mb-4 inline-flex rounded-xl bg-amen-primary/10 p-3">
                      <Icon className="h-6 w-6 text-amen-primary" />
                    </div>
                    <h3 className="mb-2 font-serif text-lg font-semibold text-amen-text-dark">
                      {point.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-amen-text-light">
                      {point.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      )}

      <section className="bg-amen-bg-soft px-4 py-12">
        <div className="mx-auto max-w-3xl rounded-2xl border border-amen-gray-dark bg-amen-bg-card p-6 md:p-8">
          <div className="flex gap-4">
            <Shield className="mt-1 h-6 w-6 shrink-0 text-amen-primary" />
            <div>
              <h3 className="mb-2 font-serif text-lg font-semibold text-amen-text-dark">
                {t("disclaimer.title")}
              </h3>
              <p className="text-sm leading-relaxed text-amen-text-light">
                {t("disclaimer.text")}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-br from-amen-primary via-amen-primary-dark to-amen-primary-light px-4 py-16 text-white md:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="mb-4 font-serif text-3xl font-bold md:text-4xl">
            {t.has("cta.title") ? t("cta.title") : t("offers.ctaCatalogue")}
          </h2>
          {t.has("cta.subtitle") && (
            <p className="mb-8 text-lg text-white/85">{t("cta.subtitle")}</p>
          )}
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link href={TRITONIS_CATALOGUE_URL}>
              <Button
                size="lg"
                className="bg-white px-8 py-6 text-base font-semibold text-amen-primary hover:bg-white/90"
              >
                {t("offers.ctaCatalogue")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href={AMEN_CONTACT_URL}>
              <Button
                size="lg"
                variant="outline"
                className="border-white/40 bg-transparent px-8 py-6 text-base font-semibold text-white hover:bg-white/10"
              >
                {t("offers.ctaContact")}
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
