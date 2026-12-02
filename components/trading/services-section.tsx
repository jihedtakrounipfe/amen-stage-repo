import { Zap, Globe, CheckCircle2, Ship, MapPin } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { ServiceCardCover } from "@/components/trading/service-card-cover"
import { getTranslations } from "next-intl/server"
import { cookies } from 'next/headers'
import { getCompanyName } from "@/lib/brand"

export async function ServicesSection() {
  // Get locale from cookie
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  
  const companyName = getCompanyName("trading")
  const tBase = await getTranslations({ locale, namespace: 'trading.services' })
  const t = Object.assign(
    (key: any, values?: Record<string, any>) =>
      tBase(key, { companyName, ...(values || {}) }),
    { has: (key: any) => tBase.has(key) }
  ) as any
  
  const tunisiaBadge = t.has('tunisiaAudience.badge') ? t('tunisiaAudience.badge') : null
  const tunisiaHint = t.has('tunisiaAudience.hint') ? t('tunisiaAudience.hint') : null

  const services = [
    {
      id: "mena",
      icon: MapPin,
      title: t('maghreb.title'),
      subtitle: t('maghreb.subtitle'),
      description: t('maghreb.description'),
      features: ((tBase.raw("maghreb.features") as string[]) || []).slice(0, 3),
      image: "",
      coverVariant: "maghreb" as const,
      link: "/trading/services#mena",
      comingSoon: null as string | null,
      forTunisia: false,
    },
    {
      id: "fcr",
      icon: Globe,
      title: t('fcr.title'),
      subtitle: t('fcr.subtitle'),
      description: t('fcr.description'),
      features: ((tBase.raw("fcr.features") as string[]) || []).slice(0, 3),
      image: "/trading/service-fcr.jpg",
      coverVariant: "photo" as const,
      link: "/trading/services#fcr",
      comingSoon: t.has('fcr.comingSoonBadge') ? t('fcr.comingSoonBadge') : null,
      forTunisia: true,
    },
    {
      id: "electrique",
      icon: Zap,
      title: t('electric.title'),
      subtitle: t('electric.subtitle'),
      description: t('electric.description'),
      features: ((tBase.raw("electric.features") as string[]) || []).slice(0, 3),
      image: "/trading/service-electric.jpg",
      coverVariant: "photo" as const,
      link: "/trading/services#electrique",
      comingSoon: null as string | null,
      forTunisia: true,
    },
    {
      id: "global",
      icon: Ship,
      title: t('global.title'),
      subtitle: t('global.subtitle'),
      description: t('global.description'),
      features: ((tBase.raw("global.features") as string[]) || []).slice(0, 3),
      image: "/trading/service-global.jpg",
      coverVariant: "global" as const,
      link: "/trading/services#global",
      comingSoon: null as string | null,
      forTunisia: false,
    },
  ]
  return (
    <section id="services" className="cv-auto py-16 md:py-20 px-4 bg-gradient-to-b from-trading-bg via-trading-gray-light to-trading-bg">
      <div className="mx-auto max-w-7xl">
        <div className="text-center mb-12 md:mb-16">
          <h2 className=" text-5xl md:text-6xl font-bold text-gold-gradient font-serif text-shadow-gold-soft">
            {t('title')}
          </h2>
        </div>

        <div className="grid gap-10 md:grid-cols-2 mb-10 md:mb-12 items-stretch">
          {services.map((service) => {
            const Icon = service.icon
            return (
              <div
                key={service.id}
                className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-gold/20 bg-trading-bg-card shadow-sm transition-colors hover:border-gold/35"
              >
                <div className="relative h-48 w-full overflow-hidden">
                  <ServiceCardCover
                    variant={service.coverVariant ?? "photo"}
                    title={service.title}
                    imageSrc={service.image}
                    imageClassName="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 right-3 rounded-lg border border-gold/25 bg-trading-bg-card p-2.5">
                    <Icon className="h-6 w-6 text-gold" />
                  </div>
                  {service.forTunisia && tunisiaBadge && (
                    <div
                      className="absolute top-3 left-3 flex items-center gap-2 rounded-md border border-gold/30 bg-trading-bg-card px-2.5 py-1"
                      title={tunisiaHint || undefined}
                    >
                      <Image
                        src="/trading/drapeau-tunisie.jpg"
                        alt=""
                        width={20}
                        height={20}
                        sizes="20px"
                        unoptimized
                        fetchPriority="low"
                        className="h-5 w-5 rounded-full object-cover"
                      />
                      <span className="text-xs font-semibold text-trading-text-dark">
                        {tunisiaBadge}
                      </span>
                    </div>
                  )}
                  {service.comingSoon && (
                    <div
                      className={`absolute ${service.forTunisia ? "top-12 left-3" : "top-3 left-3"} rounded-md bg-[var(--trading-crimson)] px-2.5 py-1 text-xs font-semibold text-white`}
                    >
                      {service.comingSoon}
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col border-t border-gold/10 p-6 md:p-7">
                  <div className="mb-3">
                    <h3 className="mb-1 font-serif text-xl font-semibold text-trading-text-dark md:text-2xl">
                      {service.title}
                    </h3>
                    <p className="text-sm font-medium text-gold">{service.subtitle}</p>
                  </div>

                  <p className="mb-5 text-sm leading-relaxed text-trading-text-dark md:text-base">
                    {service.description}
                  </p>

                  <ul className="mb-6 space-y-2">
                    {service.features.map((feature, index) => (
                      <li key={index} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-trading-crimson" />
                        <span className="text-sm leading-relaxed text-trading-text-dark">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <Link href={service.link} className="mt-auto">
                    <Button className="w-full bg-gold text-[var(--trading-on-primary)] hover:bg-gold-light font-semibold btn-luxury">
                      {t('learnMore')}
                    </Button>
                  </Link>
                </div>
              </div>
            )
          })}
        </div>

      </div>
    </section>
  )
}

