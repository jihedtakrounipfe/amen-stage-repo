import Link from "next/link"
import Image from "next/image"
import type { Metadata } from "next"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { ArrowRight, MessageCircle } from "lucide-react"
import { CarsVehicleCard } from "@/components/cars/vehicle-card"
import { listAmenCarsFeatured } from "@/lib/amen-cars-catalog"
import { AMEN_WHATSAPP } from "@/lib/amen-contact"
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp-messages"
import { carsPath } from "@/lib/cars-path"

const HERO_IMAGE = "/cars/hero/leo-7.jpg"
const STORY_IMAGE = "/cars/story/jj.jpg"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Accueil",
  description:
    "Amen Cars — voitures d’occasion en Tunisie. Showroom virtuel, contact direct, accompagnement Amen Global Assistance.",
  alternates: { canonical: "/" },
}

export default async function CarsHomePage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "cars" })
  const featured = await listAmenCarsFeatured(8).catch(() => [])
  const featuredCards = featured.slice(0, 3)
  const wa = buildWhatsAppUrl(
    AMEN_WHATSAPP,
    buildWhatsAppMessage({
      site: "cars",
      locale,
      pathname: "/cars",
      pageKind: "home",
    }),
  )

  const why = [
    { title: t("home.why1Title"), text: t("home.why1Text") },
    { title: t("home.why2Title"), text: t("home.why2Text") },
    { title: t("home.why3Title"), text: t("home.why3Text") },
  ]
  const vehiculesHref = await carsPath("/cars/vehicules")
  const contactHref = await carsPath("/cars/contact")

  return (
    <main className="min-h-screen pt-16 sm:pt-20 md:pt-24">
      <section className="relative min-h-[78vh] overflow-hidden px-4 py-28 text-white md:py-36">
        <Image
          src={HERO_IMAGE}
          alt=""
          fill
          className="cars-hero-photo object-cover object-center"
          priority
          sizes="100vw"
          quality={80}
          unoptimized
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/55 to-[#0A0A0A]/25" />
        <div className="relative z-10 mx-auto flex min-h-[52vh] max-w-4xl flex-col items-center justify-end text-center">
          <span className="cars-rule mb-6" />
          <p className="mb-5 text-[11px] font-medium uppercase tracking-[0.32em] text-white/80">
            {t("tagline")}
          </p>
          <h1 className="mb-6 font-serif text-4xl font-medium leading-[1.12] md:text-6xl lg:text-7xl">
            {t("home.heroTitle")}
          </h1>
          <p className="mx-auto mb-12 max-w-xl text-base font-light leading-relaxed text-white/80 md:text-lg">
            {t("home.heroSubtitle")}
          </p>
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href={vehiculesHref}
              className="inline-flex h-12 items-center gap-2 bg-[#E31B23] px-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-[#0A0A0A]"
            >
              {t("home.ctaPrimary")}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href={contactHref}
              className="inline-flex h-12 items-center border border-white/50 px-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-[#0A0A0A]"
            >
              {t("home.ctaSecondary")}
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-white px-4 py-24 dark:bg-amen-bg">
        <div className="mx-auto max-w-6xl">
          <div className="mb-16 max-w-xl">
            <span className="cars-rule mb-6" />
            <h2 className="font-serif text-3xl font-medium text-amen-text-dark md:text-5xl">
              {t("home.whyTitle")}
            </h2>
            <p className="mt-5 text-base leading-relaxed text-amen-text-soft">{t("home.whySubtitle")}</p>
          </div>
          <div className="grid gap-12 md:grid-cols-3 md:gap-16">
            {why.map((item, index) => (
              <div key={item.title} className="border-t border-amen-gray-dark pt-8">
                <p className="text-[11px] tracking-[0.28em] text-[#E31B23]">0{index + 1}</p>
                <h3 className="mt-4 font-serif text-2xl font-medium text-amen-text-dark">{item.title}</h3>
                <p className="mt-4 text-sm leading-7 text-amen-text-soft">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#0A0A0A] px-4 py-24 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-14 md:grid-cols-2">
          <div className="relative h-[420px] overflow-hidden bg-[#111] md:h-[520px]">
            <Image
              src={STORY_IMAGE}
              alt=""
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
              quality={80}
              unoptimized
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/50 to-transparent" />
          </div>
          <div className="md:py-8">
            <span className="cars-rule mb-6" />
            <p className="mb-4 text-[11px] uppercase tracking-[0.32em] text-white/50">
              {t("home.storyBadge")}
            </p>
            <h2 className="font-serif text-3xl font-medium md:text-5xl">{t("home.storyTitle")}</h2>
            <p className="mt-6 text-base font-light leading-8 text-white/70">{t("home.storyText")}</p>
          </div>
        </div>
      </section>

      <section className="bg-white px-4 py-24 dark:bg-amen-bg">
        <div className="mx-auto max-w-6xl">
          <div className="mb-16 max-w-xl">
            <span className="cars-rule mb-6" />
            <h2 className="font-serif text-3xl font-medium text-amen-text-dark md:text-5xl">
              {t("home.howTitle")}
            </h2>
            <p className="mt-5 text-base leading-relaxed text-amen-text-soft">{t("home.howLead")}</p>
          </div>
          <div className="grid gap-0 md:grid-cols-3">
            {[
              { title: t("home.how1Title"), text: t("home.how1Text") },
              { title: t("home.how2Title"), text: t("home.how2Text") },
              { title: t("home.how3Title"), text: t("home.how3Text") },
            ].map((step, index) => (
              <div
                key={step.title}
                className="border-t border-amen-gray-dark py-10 md:border-t-0 md:border-l md:px-10 md:py-0 md:first:border-l-0 md:first:pl-0"
              >
                <span className="font-serif text-4xl font-medium text-[#E31B23]/25">0{index + 1}</span>
                <h3 className="mt-6 font-serif text-2xl font-medium text-amen-text-dark">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-amen-text-soft">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {featuredCards.length ? (
        <section className="bg-[#f7f7f7] px-4 py-24 dark:bg-amen-bg-soft">
          <div className="mx-auto max-w-6xl">
            <div className="mb-14 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
              <div>
                <span className="cars-rule mb-6" />
                <h2 className="font-serif text-3xl font-medium text-amen-text-dark md:text-5xl">
                  {t("home.featuredTitle")}
                </h2>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-amen-text-soft">
                  {t("home.featuredSubtitle")}
                </p>
              </div>
              <Link
                href={vehiculesHref}
                className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-amen-text-dark transition hover:text-[#E31B23]"
              >
                {t("home.seeAll")}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid gap-10 md:grid-cols-3">
              {featuredCards.map((vehicle) => (
                <CarsVehicleCard
                  key={vehicle.id}
                  vehicle={vehicle}
                  locale={locale}
                  kmLabel={t("catalog.km")}
                  soldLabel={t("catalog.sold")}
                  onRequestLabel={t("detail.onRequest")}
                  fuelLabel={fuelLabelFor(t, vehicle.fuelType)}
                  variant="grid"
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="bg-[#0A0A0A] px-4 py-28 text-white">
        <div className="mx-auto max-w-2xl text-center">
          <span className="mx-auto mb-8 cars-rule" />
          <h2 className="font-serif text-4xl font-medium md:text-5xl">{t("home.ctaTitle")}</h2>
          <p className="mx-auto mt-6 max-w-lg text-base font-light leading-8 text-white/65">{t("home.ctaText")}</p>
          <div className="mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href={contactHref}
              className="inline-flex h-12 items-center bg-[#E31B23] px-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-[#0A0A0A]"
            >
              {t("home.ctaSecondary")}
            </Link>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 border border-white/40 px-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-[#0A0A0A]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          </div>
        </div>
      </section>
    </main>
  )
}

function fuelLabelFor(
  t: Awaited<ReturnType<typeof getTranslations>>,
  fuelType: string | null,
) {
  const key = fuelType?.toLowerCase()
  if (key === "essence" || key === "diesel" || key === "hybrid" || key === "electric") {
    return t(`fuel.${key}`)
  }
  return fuelType
}
