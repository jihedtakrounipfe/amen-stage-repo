import Link from "next/link"
import Image from "next/image"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { Button } from "@/components/ui/button"
import { StepperBankToKey } from "@/components/amen/stepper-bank-to-key"
import { TritonisLogo } from "@/components/trading/logo"
import { AmenLogo } from "@/components/amen/logo"
import { getCompanyName } from "@/lib/brand"
import { TRITONIS_CATALOGUE_URL } from "@/lib/amen-sourcing"
import {
  Shield,
  TrendingUp,
  FileCheck,
  Zap,
  Car,
  CheckCircle2,
  ArrowRight,
  Handshake,
} from "lucide-react"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Accueil",
  description:
    "Amen Global Assistance — gestion complète de l’import automobile en Tunisie : homologation, douane et accompagnement FCR.",
  alternates: { canonical: "/" },
}

export default async function AmenHomePage() {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "amen.home" })
  const tradingBrandName = getCompanyName("trading")
  const vehiclesUrl = TRITONIS_CATALOGUE_URL

  const differentiators = [
    {
      icon: TrendingUp,
      title: t("differentiators.fiscal.title"),
      description: t("differentiators.fiscal.description"),
    },
    {
      icon: Shield,
      title: t("differentiators.securisation.title"),
      description: t("differentiators.securisation.description"),
    },
    {
      icon: FileCheck,
      title: t("differentiators.expertise.title"),
      description: t("differentiators.expertise.description"),
    },
  ]

  const expertisePoints = [
    t("expertise.points.economies"),
    t("expertise.points.exoneration"),
    t("expertise.points.optimisation"),
    t("expertise.points.accompagnement"),
  ]

  return (
    <main className="min-h-screen pt-24">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-amen-primary via-amen-primary-dark to-amen-primary-light px-4 py-20 text-white md:py-32">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1617531653332-bd46c24f2068?w=1600&q=70&auto=format&fit=crop"
            alt=""
            fill
            className="object-cover"
            priority
            fetchPriority="high"
            sizes="100vw"
            quality={70}
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-br from-amen-primary/88 via-amen-primary-dark/90 to-amen-primary-light/88" />

        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="mb-6 font-serif text-4xl font-bold leading-tight md:text-6xl lg:text-7xl">
              {t("hero.title")}
            </h1>
            <p className="mb-8 text-xl leading-relaxed text-white md:text-2xl">
              {t("hero.subtitle")}
            </p>
            <p className="mx-auto mb-12 max-w-2xl text-lg text-white md:text-xl">
              {t("hero.description")}
            </p>
            <div className="flex flex-col justify-center gap-4 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="h-auto min-h-12 bg-white px-8 py-6 text-lg font-semibold text-amen-primary shadow-xl hover:bg-amen-bg-soft"
              >
                <Link href={vehiclesUrl}>
                  {t("hero.cta")}
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-auto min-h-12 border-2 border-white bg-white/15 px-8 py-6 text-lg font-semibold text-white shadow-lg backdrop-blur-sm hover:bg-white hover:text-amen-primary"
              >
                <Link href="/amen/tarif">{t("hero.ctaSecondary")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="bg-amen-bg-soft px-4 py-8">
        <div className="mx-auto max-w-4xl rounded-2xl border border-amen-gray-dark bg-amen-bg-card p-5 md:p-6">
          <div className="flex gap-4">
            <Shield className="mt-0.5 h-6 w-6 shrink-0 text-amen-primary" />
            <div>
              <h2 className="mb-1 font-serif text-base font-semibold text-amen-text-dark">
                {t("disclaimer.title")}
              </h2>
              <p className="text-sm leading-relaxed text-amen-text-light">
                {t("disclaimer.text")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Expertise EV — régime conservé */}
      <section className="bg-amen-bg px-4 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-16 text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-amen-primary/10 px-4 py-2">
              <Zap className="h-5 w-5 text-amen-primary" />
              <span className="text-sm font-semibold uppercase tracking-wide text-amen-primary">
                {t("expertise.badge")}
              </span>
            </div>
            <h2 className="mb-4 font-serif text-4xl font-bold text-amen-primary md:text-5xl">
              {t("expertise.title")}
            </h2>
            <p className="mx-auto max-w-2xl text-lg text-amen-text-light">
              {t("expertise.subtitle")}
            </p>
          </div>

          <div className="mb-12 grid items-center gap-12 md:grid-cols-2">
            <div className="space-y-6">
              <h3 className="text-2xl font-semibold text-amen-text-dark">
                {t("expertise.benefits.title")}
              </h3>
              <ul className="space-y-4">
                {expertisePoints.map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-amen-primary" />
                    <span className="leading-relaxed text-amen-text-light">
                      {point}
                    </span>
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-6 min-h-11 bg-amen-primary font-semibold text-white hover:bg-amen-primary-dark">
                <Link href="/amen/contact">
                  {t("expertise.learnMore")}
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
            <div className="relative h-80 overflow-hidden rounded-2xl shadow-2xl md:h-96">
              <Image
                src="/amen/images/su7.jpg"
                alt="SU7"
                fill
                className="object-cover object-center"
                sizes="(max-width: 768px) 100vw, 50vw"
                quality={75}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Thermique — message simple, sans faux arguments */}
      <section className="bg-amen-bg-card px-4 py-16 md:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 md:grid-cols-2 md:gap-14">
          <div className="relative h-64 overflow-hidden rounded-2xl md:h-80">
            <Image
              src="/amen/images/jetour-t2.png"
              alt="Jetour T2"
              fill
              className="object-cover object-center"
              sizes="(max-width: 768px) 100vw, 50vw"
              quality={75}
            />
          </div>
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-amen-primary/10 px-4 py-2">
              <Car className="h-5 w-5 text-amen-primary" />
              <span className="text-sm font-semibold uppercase tracking-wide text-amen-primary">
                {t("expertiseThermal.badge")}
              </span>
            </div>
            <h2 className="mb-4 font-serif text-3xl font-bold text-amen-primary md:text-4xl">
              {t("expertiseThermal.title")}
            </h2>
            <p className="mb-4 text-lg leading-relaxed text-amen-text-light">
              {t("expertiseThermal.subtitle")}
            </p>
            <p className="mb-8 text-base leading-relaxed text-amen-text-dark">
              {t("expertiseThermal.body")}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild className="min-h-11 bg-amen-primary font-semibold text-white hover:bg-amen-primary-dark">
                <Link href={vehiclesUrl}>
                  {t("expertiseThermal.cta")}
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-11 border-amen-primary font-semibold text-amen-primary hover:bg-amen-primary hover:text-white"
              >
                <Link href="/amen/contact">{t("expertiseThermal.ctaSecondary")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Path note + stepper soft */}
      <section className="bg-amen-bg-soft px-4 pt-12">
        <div className="mx-auto max-w-3xl text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-4 py-2">
            <span className="text-xs font-bold uppercase tracking-wide text-amber-900 dark:text-amber-200">
              {t("path.badge")}
            </span>
          </div>
          <h2 className="mb-3 font-serif text-3xl font-bold text-amen-primary md:text-4xl">
            {t("path.title")}
          </h2>
          <p className="mb-2 text-lg text-amen-text-light">{t("path.subtitle")}</p>
          {t("path.comingSoon") ? (
            <p className="text-sm font-medium text-amen-primary">
              {t("path.comingSoon")}
            </p>
          ) : null}
        </div>
      </section>
      <StepperBankToKey />

      {/* Différenciateurs */}
      <section className="bg-amen-bg-card px-4 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-16 text-center">
            <h2 className="mb-4 font-serif text-4xl font-bold text-amen-primary md:text-5xl">
              {t("differentiators.title")}
            </h2>
            <p className="mx-auto max-w-2xl text-lg text-amen-text-light">
              {t("differentiators.subtitle")}
            </p>
          </div>
          <div className="grid gap-8 md:grid-cols-3">
            {differentiators.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="group rounded-2xl border border-amen-gray-dark bg-amen-bg p-8 transition-all duration-300 hover:border-amen-primary hover:shadow-xl"
                >
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-xl bg-gradient-to-br from-amen-primary to-amen-primary-light transition-transform duration-300 group-hover:scale-110">
                    <Icon className="h-8 w-8 text-white" />
                  </div>
                  <h3 className="mb-4 text-xl font-semibold text-amen-text-dark">
                    {item.title}
                  </h3>
                  <p className="leading-relaxed text-amen-text-light">
                    {item.description}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Partenariat Tritonis */}
      <section className="bg-amen-bg px-4 py-12">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-amen-primary/10 px-3 py-1.5">
              <Handshake className="h-4 w-4 text-amen-primary" />
              <span className="text-xs font-semibold uppercase tracking-wide text-amen-primary">
                {t("partnership.badge")}
              </span>
            </div>
            <h2 className="mb-2 font-serif text-2xl font-bold text-amen-primary md:text-3xl">
              {t("partnership.title")}
            </h2>
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-amen-text-light md:text-base">
              {t("partnership.summary")}
            </p>
          </div>

          <div className="rounded-xl border border-amen-gray-dark bg-amen-bg-card p-5 shadow-sm md:p-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex gap-3 rounded-lg border border-amen-gray-dark bg-amen-bg p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-amen-gray-dark bg-white shadow-sm">
                  <AmenLogo
                    layout="mark"
                    tone="light"
                    className="[&_img]:!h-7 [&_img]:md:!h-7"
                  />
                </div>
                <div>
                  <h3 className="font-serif text-sm font-semibold text-amen-text-dark md:text-base">
                    {t("partnership.roles.amen.title")}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-amen-text-light md:text-sm">
                    {t("partnership.roles.amen.description")}
                  </p>
                </div>
              </div>
              <div className="flex gap-3 rounded-lg border border-amen-gray-dark bg-amen-bg p-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-amen-gray-dark bg-white shadow-sm">
                  <TritonisLogo
                    layout="mark"
                    className="[&_img]:!h-7 [&_img]:md:!h-7"
                  />
                </div>
                <div>
                  <h3 className="font-serif text-sm font-semibold text-amen-text-dark md:text-base">
                    {t("partnership.roles.trading.title", {
                      companyName: tradingBrandName,
                    })}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-amen-text-light md:text-sm">
                    {t("partnership.roles.trading.description")}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-center">
              <Button asChild className="min-h-11 bg-amen-primary font-semibold text-white hover:bg-amen-primary-dark">
                <Link href={vehiclesUrl}>
                  {t("partnership.cta")}
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-br from-amen-primary via-amen-primary-dark to-amen-primary-light px-4 py-20 text-white">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="mb-6 font-serif text-4xl font-bold md:text-5xl">
            {t("cta.title")}
          </h2>
          <p className="mx-auto mb-8 max-w-2xl text-xl text-white">
            {t("cta.description")}
          </p>
          <div className="flex flex-col justify-center gap-4 sm:flex-row">
            <Button
              asChild
              size="lg"
              className="h-auto min-h-12 bg-white px-8 py-6 text-lg font-semibold text-amen-primary shadow-xl hover:bg-amen-bg-soft"
            >
              <Link href={vehiclesUrl}>
                {t("cta.catalogue")}
                <ArrowRight className="ml-2 h-5 w-5" aria-hidden />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-auto min-h-12 border-2 border-white bg-transparent px-8 py-6 text-lg font-semibold text-white hover:bg-white/10"
            >
              <Link href="/amen/contact">{t("cta.contact")}</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  )
}
