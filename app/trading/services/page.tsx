import { Zap, Globe, CheckCircle2, ArrowRight, Clock, Handshake, Ship, MapPin } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getTranslations } from "next-intl/server"
import { cookies } from 'next/headers'
import { getCompanyName, replaceCompanyName } from "@/lib/brand"
import { ServiceCardCover, type ServiceCoverVariant } from "@/components/trading/service-card-cover"

// Force dynamic rendering
export const dynamic = 'force-dynamic'

const companyName = getCompanyName("trading")

export const metadata = {
  title: `Nos Services - ${companyName}`,
  description: replaceCompanyName(
    "Nos services Tritonis Motors.",
    companyName
  ),
}


const serviceImages: Record<string, string> = {
  fcr: "/trading/service-fcr.jpg",
  electrique: "/trading/service-electric.jpg",
  famille: "/trading/service-famille.jpg",
}

const serviceCoverVariants: Record<string, ServiceCoverVariant> = {
  global: "global",
  mena: "maghreb",
  fcr: "photo",
  electrique: "photo",
}

export default async function ServicesPage() {
  // Get locale from cookie
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  
  const tBase = await getTranslations({ locale, namespace: 'trading.services' })
  const t = Object.assign(
    (key: any, values?: Record<string, any>) =>
      tBase(key, { companyName, ...(values || {}) }),
    { has: (key: any) => tBase.has(key) }
  ) as any
  const tNav = await getTranslations({ locale, namespace: 'navigation' })
  
  // Build services from i18n arrays (lengths may vary — no hard-coded .4 / .5)
  const globalFeatures = (tBase.raw("global.features") as string[]) || []
  const globalProcess =
    (tBase.raw("global.process") as { title: string; description: string }[]) || []
  const globalBenefits = (tBase.raw("global.benefits") as string[]) || []
  const maghrebFeatures = (tBase.raw("maghreb.features") as string[]) || []
  const maghrebProcess =
    (tBase.raw("maghreb.process") as { title: string; description: string }[]) || []
  const maghrebBenefits = (tBase.raw("maghreb.benefits") as string[]) || []
  const fcrFeatures = (tBase.raw("fcr.features") as string[]) || []
  const fcrProcess = (tBase.raw("fcr.process") as { title: string; description: string }[]) || []
  const fcrBenefits = (tBase.raw("fcr.benefits") as string[]) || []
  const electricFeatures = (tBase.raw("electric.features") as string[]) || []
  const electricProcess =
    (tBase.raw("electric.process") as { title: string; description: string }[]) || []
  const electricBenefits = (tBase.raw("electric.benefits") as string[]) || []

  const tunisiaBadge = t.has("tunisiaAudience.badge") ? t("tunisiaAudience.badge") : null
  const tunisiaHint = t.has("tunisiaAudience.hint") ? t("tunisiaAudience.hint") : null

  const servicesData = [
    {
      id: "mena",
      icon: MapPin,
      title: t("maghreb.title"),
      description: t("maghreb.description"),
      partnership: false,
      partnerNote: null as string | null,
      comingSoon: null as string | null,
      forTunisia: false,
      features: maghrebFeatures,
      process: maghrebProcess.map((step, index) => ({
        step: index + 1,
        title: step.title,
        description: step.description,
      })),
      benefits: maghrebBenefits,
    },
    {
      id: "fcr",
      icon: Globe,
      title: t("fcr.title"),
      description: t("fcr.description"),
      partnership: true,
      partnerNote: t("fcr.partnerNote"),
      comingSoon: t.has("fcr.comingSoonBadge") ? t("fcr.comingSoonBadge") : null,
      forTunisia: true,
      features: fcrFeatures,
      process: fcrProcess.map((step, index) => ({
        step: index + 1,
        title: step.title,
        description: step.description,
      })),
      benefits: fcrBenefits,
    },
    {
      id: "electrique",
      icon: Zap,
      title: t("electric.title"),
      description: t("electric.description"),
      partnership: true,
      partnerNote: t("electric.partnerNote"),
      comingSoon: null as string | null,
      forTunisia: true,
      features: electricFeatures,
      process: electricProcess.map((step, index) => ({
        step: index + 1,
        title: step.title,
        description: step.description,
      })),
      benefits: electricBenefits,
    },
    {
      id: "global",
      icon: Ship,
      title: t("global.title"),
      description: t("global.description"),
      partnership: false,
      partnerNote: null as string | null,
      comingSoon: null as string | null,
      forTunisia: false,
      features: globalFeatures,
      process: globalProcess.map((step, index) => ({
        step: index + 1,
        title: step.title,
        description: step.description,
      })),
      benefits: globalBenefits,
    },
  ]
  
  return (
    <div className="min-h-screen bg-gradient-to-b from-trading-bg via-trading-gray-light to-trading-bg pt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 md:py-16">
        {/* Header */}
        <div className="text-center mb-12 md:mb-20">
          <h1 className=" text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-gold-gradient mb-6 md:mb-8 font-serif text-shadow-gold-soft px-2">
            {t('title')}
          </h1>
        </div>

        {/* Services */}
        {servicesData.map((service) => {
          const Icon = service.icon
          return (
            <section
              key={service.id}
              id={service.id}
              className="mb-16 md:mb-32 scroll-mt-20"
            >
              <Card className="overflow-hidden rounded-2xl border border-gold/20 bg-trading-bg-card shadow-sm">
                <div className="relative h-40 sm:h-48 md:h-52 w-full overflow-hidden">
                  <ServiceCardCover
                    variant={serviceCoverVariants[service.id] ?? "photo"}
                    title={service.title}
                    imageSrc={serviceImages[service.id]}
                  />
                </div>

                <div className="border-b border-gold/15 bg-trading-bg-card px-4 py-6 sm:px-6 md:px-8 md:py-7">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-gold/30 bg-trading-bg sm:h-14 sm:w-14">
                      <Icon className="h-6 w-6 text-gold sm:h-7 sm:w-7" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="mb-3 flex flex-wrap items-center gap-2 sm:gap-3">
                        <CardTitle className="font-serif text-2xl text-trading-text-dark sm:text-3xl md:text-[1.75rem]">
                          {service.title}
                        </CardTitle>
                        {service.forTunisia && tunisiaBadge && (
                          <span
                            className="inline-flex items-center gap-2 rounded-md border border-gold/40 bg-trading-bg px-2.5 py-1 text-xs font-semibold text-trading-text-dark"
                            title={tunisiaHint || undefined}
                          >
                            <Image
                              src="/trading/drapeau-tunisie.jpg"
                              alt=""
                              width={18}
                              height={18}
                              className="h-4 w-4 rounded-full object-cover"
                            />
                            {tunisiaBadge}
                          </span>
                        )}
                        {service.comingSoon && (
                          <span className="rounded-md bg-[var(--trading-crimson)] px-2.5 py-1 text-xs font-semibold text-white">
                            {service.comingSoon}
                          </span>
                        )}
                      </div>
                      <CardDescription className="text-base leading-relaxed text-trading-text-dark md:text-[1.05rem]">
                        {service.description}
                      </CardDescription>
                    </div>
                  </div>
                </div>

                <CardContent className="p-4 sm:p-6 md:p-8 lg:p-10">
                  <div className="grid md:grid-cols-2 gap-6 md:gap-8 lg:gap-12">
                    {/* Features */}
                    <div>
                      <h3 className="mb-4 flex items-center text-lg font-semibold text-trading-text-dark sm:mb-5 sm:text-xl">
                        <CheckCircle2 className="mr-2 h-5 w-5 text-trading-crimson" />
                        {t('featuresTitle')}
                      </h3>
                      <ul className="space-y-2 sm:space-y-3">
                        {service.features.map((feature, index) => (
                          <li
                            key={index}
                            className="flex items-start gap-3 rounded-lg border border-gold/10 bg-trading-bg p-3 sm:p-4"
                          >
                            <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-trading-crimson" />
                            <span className="text-sm leading-relaxed text-trading-text-dark sm:text-base">
                              {feature}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Process */}
                    <div>
                      <h3 className="mb-4 flex items-center text-lg font-semibold text-trading-text-dark sm:mb-5 sm:text-xl">
                        <Clock className="mr-2 h-5 w-5 text-gold" />
                        {t('processTitle')}
                      </h3>
                      <div className="space-y-2 sm:space-y-3">
                        {service.process.map((item) => (
                          <div
                            key={item.step}
                            className="flex gap-3 rounded-lg border border-gold/10 bg-trading-bg p-3 sm:p-4"
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-bold text-[var(--trading-on-primary)]">
                              {item.step}
                            </div>
                            <div>
                              <h4 className="mb-1 text-base font-semibold text-trading-text-dark">
                                {item.title}
                              </h4>
                              <p className="text-sm leading-relaxed text-trading-text-dark">
                                {item.description}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                </CardContent>
              </Card>
            </section>
          )
        })}

        {/* Section Partenariat */}
        <section className="relative mt-16 sm:mt-20 rounded-2xl border border-gold/15 bg-trading-bg-card p-6 sm:p-8 md:p-10 mx-4">
          <Image
            src="/trading/drapeau-tunisie.jpg"
            alt=""
            width={48}
            height={48}
            className="absolute top-5 right-5 sm:top-6 sm:right-6 h-11 w-11 sm:h-12 sm:w-12 rounded-full object-cover ring-2 ring-gold/25 shadow-sm"
            title={tunisiaHint || undefined}
          />
          <div className="max-w-4xl mx-auto">
            <div className="flex items-start gap-4 mb-6 pr-14 sm:pr-16">
              <div className="rounded-lg border border-gold/25 bg-trading-bg p-3">
                <Handshake className="h-8 w-8 text-gold" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="mb-2 text-xl sm:text-2xl font-semibold text-trading-text-dark font-serif">
                  {t('partnershipSection.title')}
                </h3>
                <p className="text-sm sm:text-base text-trading-text-dark leading-relaxed">
                  {t('partnershipSection.description')}
                </p>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4 sm:gap-6">
                <Card className="bg-trading-bg-card">
                  <CardHeader>
                    <CardTitle className="text-gold font-serif">{t('partnershipSection.tradingCompany.title')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-sm text-trading-text-light">
                      {((tBase.raw("partnershipSection.tradingCompany.features") as string[]) || []).map((feature) => (
                        <li key={feature} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-trading-crimson mt-0.5 flex-shrink-0" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
                <Link href="/amen" className="group block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60">
                  <Card className="h-full bg-trading-bg-card transition-colors group-hover:border-gold/40">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between gap-3 text-gold font-serif">
                        {t('partnershipSection.amenGlobal.title')}
                        <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2 text-sm text-trading-text-light">
                        {((tBase.raw("partnershipSection.amenGlobal.features") as string[]) || []).map((feature) => (
                          <li key={feature} className="flex items-start gap-2">
                            <CheckCircle2 className="h-4 w-4 text-trading-crimson mt-0.5 flex-shrink-0" />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                      <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold">
                        {t('partnershipSection.amenGlobal.cta')}
                      </span>
                    </CardContent>
                  </Card>
                </Link>
            </div>
          </div>
        </section>

        {/* CTA */}
        <div className="mt-12 sm:mt-16 md:mt-20 text-center px-4">
          <h2 className=" text-2xl sm:text-3xl md:text-4xl font-bold text-gold-gradient mb-4 sm:mb-6 font-serif">
            {t('cta.title')}
          </h2>
          <p className="text-sm sm:text-base md:text-lg text-trading-text-light mb-6 sm:mb-8 md:mb-10">
            {t('cta.description')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/trading/vehicles/neuf">
              <Button variant="luxury" size="lg" className="px-6 sm:px-8 md:px-10 py-4 sm:py-5 md:py-6 text-base sm:text-lg font-semibold h-auto">
                {t.has('cta.catalogue') ? t('cta.catalogue') : tNav('vehicles')}
              </Button>
            </Link>
            <Link href="/trading/contact">
              <Button variant="luxuryOutline" size="lg" className="px-6 sm:px-8 md:px-10 py-4 sm:py-5 md:py-6 text-base sm:text-lg font-semibold h-auto">
                {t.has('cta.contact') ? t('cta.contact') : tNav('requestQuote')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
