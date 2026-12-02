import { preload } from "react-dom"
import { HeroVideo } from "@/components/trading/hero-video"
import { ServicesSection } from "@/components/trading/services-section"
import { FeaturedVehicles } from "@/components/trading/featured-vehicles"
import { TestimonialsSection } from "@/components/trading/testimonials-section"
import { Shield, Users, Award, Clock, ClipboardCheck } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { getTranslations } from "next-intl/server"
import { cookies } from 'next/headers'
import { getCompanyName } from "@/lib/brand"
import type { Metadata } from "next"

// Force dynamic rendering to prevent build-time data fetching
export const dynamic = 'force-dynamic'

const companyName = getCompanyName("trading")

export const metadata: Metadata = {
  title: "Accueil",
  description: `${companyName} — vente et export de véhicules neufs et d’occasion venus d’Asie.`,
  alternates: { canonical: "/" },
}

export default async function TradingHomePage() {
  preload("/videos/byd-atto-hero-poster.webp", {
    as: "image",
    type: "image/webp",
    fetchPriority: "high",
  })

  // Get locale from cookie
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  
  const companyName = getCompanyName("trading")
  const tBase = await getTranslations({ locale, namespace: 'trading' })
  const t = (key: any, values?: Record<string, any>) =>
    tBase(key, { companyName, ...(values || {}) })
  return (
    <main className="min-h-screen">
      <HeroVideo
        videoSrc="/videos/byd-atto-hero.mp4"
        posterSrc="/videos/byd-atto-hero-poster.jpg"
        title={t('hero.title')}
        subtitle={t('hero.subtitle')}
        showFlags
      />

      {/* Why Choose Section */}
      <section className="cv-auto py-16 md:py-20 px-4 bg-trading-bg relative overflow-hidden">
        {/* Subtle texture */}
        <div className="absolute inset-0 opacity-[0.6] bg-noise" />
        <div className="mx-auto max-w-7xl relative z-10">
          <h2 className=" mb-12 text-center text-4xl md:text-5xl font-semibold text-gold-gradient font-serif tracking-tight text-shadow-gold-soft">
            {t('features.title')}
          </h2>
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <div className="text-center p-8 rounded-2xl border border-hairline bg-trading-bg-card transition-all luxury-card shadow-luxe hover:shadow-luxe-hover">
              <div className="flex justify-center mb-6">
                <div className="p-5 rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)]">
                  <Award className="h-10 w-10 text-trading-crimson" />
                </div>
              </div>
              <h3 className="mb-4 text-xl font-semibold text-gold font-serif">{t('features.premiumSelection.title')}</h3>
              <p className="text-trading-text-dark leading-relaxed">{t('features.premiumSelection.description')}</p>
            </div>
            <div className="text-center p-8 rounded-2xl border border-hairline bg-trading-bg-card transition-all luxury-card shadow-luxe hover:shadow-luxe-hover">
              <div className="flex justify-center mb-6">
                <div className="p-5 rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)]">
                  <ClipboardCheck className="h-10 w-10 text-trading-crimson" />
                </div>
              </div>
              <h3 className="mb-4 text-xl font-semibold text-gold font-serif">{t('features.inspection.title')}</h3>
              <p className="text-trading-text-dark leading-relaxed">{t('features.inspection.description')}</p>
            </div>
            <div className="text-center p-8 rounded-2xl border border-hairline bg-trading-bg-card transition-all luxury-card shadow-luxe hover:shadow-luxe-hover">
              <div className="flex justify-center mb-6">
                <div className="p-5 rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)]">
                  <Users className="h-10 w-10 text-trading-crimson" />
                </div>
              </div>
              <h3 className="mb-4 text-xl font-semibold text-gold font-serif">{t('features.expertService.title')}</h3>
              <p className="text-trading-text-dark leading-relaxed">{t('features.expertService.description')}</p>
            </div>
            <div className="text-center p-8 rounded-2xl border border-hairline bg-trading-bg-card transition-all luxury-card shadow-luxe hover:shadow-luxe-hover">
              <div className="flex justify-center mb-6">
                <div className="p-5 rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)]">
                  <Shield className="h-10 w-10 text-trading-crimson" />
                </div>
              </div>
              <h3 className="mb-4 text-xl font-semibold text-gold font-serif">{t('features.trustSecurity.title')}</h3>
              <p className="text-trading-text-dark leading-relaxed">{t('features.trustSecurity.description')}</p>
            </div>
            <div className="text-center p-8 rounded-2xl border border-hairline bg-trading-bg-card transition-all luxury-card shadow-luxe hover:shadow-luxe-hover">
              <div className="flex justify-center mb-6">
                <div className="p-5 rounded-full border border-[var(--trading-crimson)]/25 bg-[var(--trading-accent-soft)]">
                  <Clock className="h-10 w-10 text-trading-crimson" />
                </div>
              </div>
              <h3 className="mb-4 text-xl font-semibold text-gold font-serif">{t('features.speed.title')}</h3>
              <p className="text-trading-text-dark leading-relaxed">{t('features.speed.description')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <ServicesSection />

      {/* Featured Vehicles */}
      <FeaturedVehicles />

      {/* Testimonials Section */}
      <TestimonialsSection />

      {/* CTA Section */}
      <section className="cv-auto py-16 md:py-20 px-4 bg-trading-bg relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.6] bg-noise" />
        <div className="mx-auto max-w-4xl text-center relative z-10">
          <h2 className=" mb-6 text-4xl md:text-5xl font-semibold text-gold-gradient font-serif tracking-tight text-shadow-gold-soft">
            {t('cta.title')}
          </h2>
          <p className="mb-8 text-xl text-trading-text-light max-w-2xl mx-auto font-normal">
            {t('cta.description')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild variant="luxury" size="lg" className="min-h-12 px-8 py-6 text-lg font-semibold h-auto">
              <Link href="/trading/vehicles/neuf">
                {t('cta.viewCollection')}
              </Link>
            </Button>
            <Button asChild size="lg" variant="luxuryOutline" className="min-h-12 px-8 py-6 text-lg font-semibold h-auto">
              <Link href="/trading/contact">
                {t('cta.contactUs')}
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  )
}

