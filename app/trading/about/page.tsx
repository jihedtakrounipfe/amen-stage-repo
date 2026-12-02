import { Award, Users, Target, Shield, TrendingUp, Heart, Sparkles, Handshake, Rocket, Globe } from "lucide-react"
import Image from "next/image"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { getTranslations } from "next-intl/server"
import { cookies } from 'next/headers'
import { getCompanyName, getLegalName, replaceCompanyName } from "@/lib/brand"
import { TestimonialSubmitForm } from "@/components/trading/testimonial-submit-form"

// Force dynamic rendering
export const dynamic = 'force-dynamic'

const companyName = getCompanyName("trading")
const legalName = getLegalName("trading")

export const metadata = {
  title: `À Propos - ${companyName}`,
  description: replaceCompanyName(
    `${companyName} est la marque spécialisée des véhicules de ${legalName}. Véhicules neufs et d'occasion venus d'Asie.`,
    companyName,
  ),
}

export default async function AboutPage() {
  // Get locale from cookie
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  
  const tBase = await getTranslations({ locale, namespace: 'trading.about' })
  const t = Object.assign(
    (key: any, values?: Record<string, any>) =>
      tBase(key, { companyName, legalName, ...(values || {}) }),
    { raw: (key: any) => (tBase as any).raw(key) },
  ) as any
  const tCommon = await getTranslations({ locale, namespace: 'common' })
  const tServices = await getTranslations({ locale, namespace: 'trading.services' })
  const tunisiaHint = tServices.has('tunisiaAudience.hint')
    ? tServices('tunisiaAudience.hint')
    : undefined
  const currentYear = new Date().getFullYear()
  const launchYear = 2026
  
  const values = [
    {
      icon: Shield,
      title: t('values.trust.title'),
      description: t('values.trust.description'),
    },
    {
      icon: Target,
      title: t('values.excellence.title'),
      description: t('values.excellence.description'),
    },
    {
      icon: Users,
      title: t('values.service.title'),
      description: t('values.service.description'),
    },
    {
      icon: TrendingUp,
      title: t('values.innovation.title'),
      description: t('values.innovation.description'),
    },
  ]

  const strengths = [
    {
      icon: Handshake,
      title: t('strengths.partnerships.title'),
      description: t('strengths.partnerships.description'),
      forTunisia: true,
    },
    {
      icon: Globe,
      title: t('strengths.network.title'),
      description: t('strengths.network.description'),
      forTunisia: false,
    },
    {
      icon: Sparkles,
      title: t('strengths.vision.title'),
      description: t('strengths.vision.description'),
      forTunisia: false,
    },
    {
      icon: Rocket,
      title: t('strengths.ambition.title'),
      description: t('strengths.ambition.description'),
      forTunisia: false,
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-trading-bg via-trading-gray-light to-trading-bg pt-20">
      <div className="mx-auto max-w-7xl px-4 py-16">
        {/* Hero Section */}
        <div className="text-center mb-20">
          <h1 className=" text-5xl md:text-6xl font-bold text-gold-gradient mb-8 font-serif text-shadow-gold-soft">
            {t('title')}
          </h1>
          <p className="text-xl text-trading-text-light max-w-3xl mx-auto leading-relaxed">
            {t('subtitle')}
          </p>
        </div>

        {/* Vision & Launch Section */}
        <section className="mb-20">
          <Card className="border-2 border-gold/30 bg-gradient-to-br from-gold/10 via-trading-bg-card to-gold/5 overflow-hidden luxury-card rounded-2xl shadow-xl">
            <CardHeader className="bg-gradient-to-r from-gold/20 via-gold/10 to-transparent p-10">
              <div className="flex items-center gap-4 mb-4">
                <div className="rounded-xl border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)] p-4">
                  <Rocket className="h-10 w-10 text-trading-crimson" />
                </div>
                <div>
                  <CardTitle className="text-4xl text-gold font-serif">
                    {t('vision.title')}
                  </CardTitle>
                  <p className="text-trading-text-light text-sm font-medium mt-2">{t('vision.launchYear', { year: launchYear })}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-10">
              <p className="text-trading-text-light leading-relaxed text-lg">
                {t("vision.paragraph1")}
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Partnership Section */}
        <section className="mb-20">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <div className="flex items-center gap-4 mb-6">
                <div className="rounded-xl border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)] p-4">
                  <Handshake className="h-10 w-10 text-trading-crimson" />
                </div>
                <h2 className="text-4xl font-bold text-gold font-serif">
                  {t('partnership.title')}
                </h2>
                <Image
                  src="/trading/drapeau-tunisie.jpg"
                  alt=""
                  width={48}
                  height={48}
                  className="ml-auto h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-gold/25 shadow-sm"
                  title={tunisiaHint}
                />
              </div>
              <p className="text-trading-text-light leading-relaxed">
                {t('partnership.paragraph1')}
              </p>
            </div>
            <div className="relative h-96 rounded-2xl overflow-hidden border-2 border-gold/30 luxury-card shadow-xl">
              <Image
                src="https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=1200&q=80&auto=format&fit=crop"
                alt={`Partenariat ${companyName}`}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 50vw"
                quality={70}
              />
              <div className="absolute inset-0 bg-gradient-to-br from-black/60 via-gold/10 to-black/80" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Handshake className="h-32 w-32 text-[var(--trading-crimson)]/50" />
              </div>
            </div>
          </div>
        </section>

        {/* Mission Section */}
        <section className="mb-24">
          <Card className="border-gold/30 bg-trading-bg-card luxury-card rounded-2xl shadow-lg">
            <CardHeader className="bg-gradient-to-r from-gold/15 via-gold/10 to-transparent p-10">
              <CardTitle className="text-4xl text-gold flex items-center font-serif">
                <Target className="mr-4 h-10 w-10 text-trading-crimson" />
                {t('mission.title')}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-10">
              <p className="text-lg text-trading-text-light leading-relaxed mb-6">
                {t('mission.description')}
              </p>
              <ul className="space-y-4">
                {t.raw('mission.points').map((point: string, index: number) => (
                  <li key={index} className="flex items-start space-x-3">
                    <Heart className="h-6 w-6 text-trading-crimson flex-shrink-0 mt-0.5" />
                    <span className="text-trading-text-light">
                      {point}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        {/* Our Strengths */}
        <section className="mb-24">
          <h2 className=" text-5xl font-bold text-gold-gradient mb-16 text-center font-serif text-shadow-gold-soft">
            {t('strengths.title')}
          </h2>
          <div className="grid md:grid-cols-2 gap-10">
            {strengths.map((strength) => {
              const Icon = strength.icon
              return (
                <Card
                  key={strength.title}
                  className="relative border-gold/30 bg-trading-bg-card hover:border-gold transition-all luxury-card rounded-2xl shadow-lg"
                >
                  {strength.forTunisia && (
                    <Image
                      src="/trading/drapeau-tunisie.jpg"
                      alt=""
                      width={44}
                      height={44}
                      className="absolute top-6 right-6 h-11 w-11 rounded-full object-cover ring-2 ring-gold/25 shadow-sm"
                      title={tunisiaHint}
                    />
                  )}
                  <CardHeader className="p-8">
                    <div className="mb-6 w-fit rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)] p-6">
                      <Icon className="h-10 w-10 text-trading-crimson" />
                    </div>
                    <CardTitle className="text-gold text-2xl font-serif mb-4">
                      {strength.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-8 pt-0">
                    <p className="text-trading-text-light leading-relaxed">{strength.description}</p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>

        {/* Values Section */}
        <section className="mb-24">
          <h2 className=" text-5xl font-bold text-gold-gradient mb-16 text-center font-serif text-shadow-gold-soft">
            {t('values.title')}
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-10">
            {values.map((value) => {
              const Icon = value.icon
              return (
                <Card
                  key={value.title}
                  className="border-gold/30 bg-trading-bg-card hover:border-gold transition-all luxury-card rounded-2xl shadow-lg"
                >
                  <CardHeader className="p-8">
                    <div className="mb-6 w-fit rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)] p-6">
                      <Icon className="h-10 w-10 text-trading-crimson" />
                    </div>
                    <CardTitle className="text-gold text-2xl font-serif mb-4">
                      {value.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-8 pt-0">
                    <p className="text-trading-text-light leading-relaxed">{value.description}</p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>

        {/* Formulaire d'avis client */}
        <section className="mb-24">
          <TestimonialSubmitForm />
        </section>

        {/* Why Choose Us - Focus on Future */}
        <section className="bg-gradient-to-br from-gold/10 via-gold/5 to-trading-bg-card rounded-2xl p-12 border-2 border-gold/30 luxury-card shadow-xl">
          <h2 className=" text-4xl font-bold text-gold-gradient mb-10 text-center font-serif">
            {t('whyChoose.title')}
          </h2>
          <div className="grid md:grid-cols-3 gap-10 mb-10">
            <div className="text-center p-6 rounded-xl bg-trading-bg-card border-2 border-gold/20 shadow-md">
              <div className="mx-auto mb-4 w-fit rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)] p-4">
                <Sparkles className="h-12 w-12 text-trading-crimson" />
              </div>
              <h3 className="text-xl font-bold text-gold mb-3 font-serif">{t('whyChoose.modernVision.title')}</h3>
              <p className="text-trading-text-light">
                {t('whyChoose.modernVision.description')}
              </p>
            </div>
            <div className="relative text-center p-6 rounded-xl bg-trading-bg-card border-2 border-gold/20 shadow-md">
              <Image
                src="/trading/drapeau-tunisie.jpg"
                alt=""
                width={36}
                height={36}
                className="absolute top-4 right-4 h-9 w-9 rounded-full object-cover ring-2 ring-gold/25 shadow-sm"
                title={tunisiaHint}
              />
              <div className="mx-auto mb-4 w-fit rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)] p-4">
                <Handshake className="h-12 w-12 text-trading-crimson" />
              </div>
              <h3 className="text-xl font-bold text-gold mb-3 font-serif">{t('whyChoose.solidPartnerships.title')}</h3>
              <p className="text-trading-text-light">
                {t('whyChoose.solidPartnerships.description')}
              </p>
            </div>
            <div className="text-center p-6 rounded-xl bg-trading-bg-card border-2 border-gold/20 shadow-md">
              <div className="mx-auto mb-4 w-fit rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)] p-4">
                <Award className="h-12 w-12 text-trading-crimson" />
              </div>
              <h3 className="text-xl font-bold text-gold mb-3 font-serif">{t('whyChoose.experiencedTeam.title')}</h3>
              <p className="text-trading-text-light">
                {t('whyChoose.experiencedTeam.description')}
              </p>
            </div>
          </div>
          
          <div className="text-center mt-12">
            <p className="text-lg text-trading-text-light mb-6 max-w-2xl mx-auto">
              {t('whyChoose.closing', { year: launchYear })}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/trading/vehicles/neuf">
                <Button size="lg" variant="luxury" className="px-10 py-6 text-lg font-semibold">
                  Voir le catalogue
                </Button>
              </Link>
              <Link href="/trading/contact">
                <Button size="lg" variant="luxuryOutline" className="px-10 py-6 text-lg font-semibold">
                  {tCommon('contact')}
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
