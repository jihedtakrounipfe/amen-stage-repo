import { prisma } from "@/lib/prisma"
import { notFound } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { ArrowLeft, CheckCircle2 } from "lucide-react"
import { VehicleGalleryWrapper } from "@/components/trading/vehicle-gallery-wrapper"
import { VehicleDetailClient } from "@/components/trading/vehicle-detail-client"
import { TechnicalSpecsWrapper } from "@/components/trading/technical-specs-wrapper"
import { VehicleVersionProvider } from "@/components/trading/vehicle-version-context"
import { VehicleQuoteRequest } from "@/components/trading/vehicle-quote-request"
import { getLocalizedText } from "@/lib/i18n"
import { getLocale, getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { getDisplayCurrencyFromCookies } from "@/lib/currency"
import { safeGetUsdToCurrencyRate } from "@/lib/fx"
import { formatInteger, formatUsdAsClientCurrency } from "@/lib/money"
import { PricingInfo, parseMediaItems, MediaItem, TechnicalInfo, getVersionsByModel, getMinPriceFromVersions, VehicleVersionData, getVehicleWithVersion, calculatePricing, getImageUrls, getDisplayFobCif, getVehicleShowPrices, stripVersionPrices } from "@/lib/vehicle-helpers"
import { getVehicleBadges } from "@/lib/trading-badges"
import { VehicleBadgeList } from "@/components/trading/vehicle-badge"
import { VehicleStatusBadge } from "@/components/trading/vehicle-status-badge"
import { isVehicleOffMarket, getPublicVehicleBadgeKind, isVehicleHidden } from "@/lib/vehicle-status"
import type { Metadata } from "next"
import { getCompanyName } from "@/lib/brand"
import { WhatsAppPageContext } from "@/components/contact/whatsapp-page-context"

interface VehicleDetailPageProps {
  params: Promise<{
    id: string
  }>
}

// Force dynamic rendering to prevent build-time data fetching
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: VehicleDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const vehicle = await prisma.vehicle.findFirst({
    where: { id, businessUnit: "TRADING", channel: "PUBLIC" },
  })

  if (!vehicle) {
    return {
      title: 'Véhicule introuvable',
    }
  }

  const companyName = getCompanyName("trading")
  const title = `${vehicle.brand} ${vehicle.model} ${vehicle.year} | ${companyName}`
  const description = `Découvrez le ${vehicle.brand} ${vehicle.model} ${vehicle.year}. ${getLocalizedText(vehicle.description, 'fr')?.substring(0, 150)}...`
  const images = getImageUrls(vehicle.images)
  const imageUrl = images[0] || '/trading/default-vehicle.jpg'
  const baseUrl = process.env.NEXT_PUBLIC_TRADING_URL || 'https://www.tritonismotors.com'

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [imageUrl],
      url: `${baseUrl}/trading/vehicles/${id}`,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
    alternates: {
      canonical: `${baseUrl}/trading/vehicles/${id}`,
    },
  }
}

export default async function VehicleDetailPage({ params }: VehicleDetailPageProps) {
  const { id } = await params
  const locale = await getLocale()
  const t = await getTranslations('vehicles')
  const cookieStore = await cookies()
  const requestedCurrency = getDisplayCurrencyFromCookies({ cookieStore, locale })
  const { rate: usdToTargetRate, effectiveTargetCurrency } = await safeGetUsdToCurrencyRate(requestedCurrency)
  const { rate: usdToTndRate, effectiveTargetCurrency: effectiveTndCurrency } = await safeGetUsdToCurrencyRate("TND")
  
  let vehicle = null
  try {
    vehicle = await prisma.vehicle.findFirst({
      // Restrict to the public Trading catalog
      where: { id, businessUnit: "TRADING", channel: "PUBLIC" },
      include: { versionRef: true },
    })
  } catch (error) {
    // Silently fail if database is not available
    if (process.env.NODE_ENV === 'development') {
      console.error('Error fetching vehicle:', error)
    }
  }

  if (!vehicle) {
    notFound()
  }

  // Fiche masquée : invisible côté client (accès direct inclus).
  if (isVehicleHidden(vehicle.status)) {
    notFound()
  }

  // Récupérer les données fusionnées (version + surcharges)
  const vehicleWithVersion = await getVehicleWithVersion(id)
  const effectiveTechnicalInfo = vehicleWithVersion?.effectiveTechnicalInfo || (vehicle.technicalInfo as any) as TechnicalInfo | undefined
  const effectivePricingInfo = vehicleWithVersion?.effectivePricingInfo || (vehicle.pricingInfo as any) as PricingInfo | undefined
  const effectivePrice = vehicleWithVersion?.effectivePrice || vehicle.price

  // Pour les véhicules neufs, récupérer toutes les versions disponibles
  let availableVersions: VehicleVersionData[] = []
  let minPrice = effectivePrice
  if (vehicle.condition === 'neuf') {
    // Ne pas filtrer par année pour afficher toutes les versions du modèle
    availableVersions = await getVersionsByModel(vehicle.brand, vehicle.model, null)
    if (availableVersions.length > 0) {
      minPrice = getMinPriceFromVersions(availableVersions)
    }
  }

  const TRADING_SITE_URL = (process.env.NEXT_PUBLIC_TRADING_URL || "https://www.tritonismotors.com").replace(
    /\/$/,
    "",
  )
  const pageUrl = `${TRADING_SITE_URL}/trading/vehicles/${vehicle.id}`

  const images = getImageUrls(vehicle.images)
  
  // Parser les nouvelles structures
  const pricingInfo = effectivePricingInfo
  const mediaItems = parseMediaItems(vehicle.images)
  const technicalInfo = effectiveTechnicalInfo

  // Check FCR and Family Program eligibility from technicalInfo (fusionné)
  const techInfo = effectiveTechnicalInfo || technicalInfo || (vehicle.technicalInfo as any)
  const isEligibleFCR = techInfo?.eligibility?.eligibleFCR === true || techInfo?.eligibleFCR === true
  const isEligibleFamilyProgram = techInfo?.eligibility?.eligibleFamilyProgram === true || techInfo?.eligibleFamilyProgram === true
  
  const badges = getVehicleBadges({
    fuelType: vehicle.fuelType,
    eligibleFCR: isEligibleFCR,
    eligibleFamilyProgram: isEligibleFamilyProgram,
    hideFamilyBadge: true,
    labels: {
      fcr: t('badges.fcr'),
      family: t('badges.family'),
      electric: t('badges.electric'),
      hybrid: t('badges.hybrid'),
    },
  })

  // Calculer prix FOB et CIF depuis pricingInfo ou fallback
  const { fobPrice, cifPrice } = getDisplayFobCif({
    price: effectivePrice,
    pricingInfo,
  })

  const showPrices = await getVehicleShowPrices(vehicle.id)
  const publicVersions = showPrices
    ? availableVersions
    : stripVersionPrices(availableVersions)

  // Déterminer la page de retour selon la condition du véhicule
  const returnPath = vehicle.condition === 'occasion' ? '/trading/vehicles/occasion' : '/trading/vehicles/neuf'

  const vehicleTitle = `${vehicle.brand} ${vehicle.model} ${vehicle.year}`

  return (
    <VehicleVersionProvider
      versions={publicVersions}
      defaultTechnicalInfo={effectiveTechnicalInfo || {} as TechnicalInfo}
      primaryVersionId={vehicle.versionId}
    >
    <div className="min-h-screen bg-trading-bg pt-20 pb-12">
      <WhatsAppPageContext
        itemId={vehicle.id}
        pageUrl={pageUrl}
        subject={vehicleTitle}
        site="trading"
      />
      <div className="mx-auto max-w-7xl px-4">
        {/* Header avec retour */}
        <Link 
          href={returnPath} 
          className="inline-flex items-center gap-2 text-gold hover:text-gold-dark mb-6 transition-colors group"
        >
          <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
          <span>{t('details.back')}</span>
        </Link>
        
        {/* Titre et badges */}
        <div className="mb-8">
          <div className="flex flex-wrap items-center gap-4 mb-4">
            <h1 className=" text-4xl md:text-5xl lg:text-6xl font-bold text-gold font-serif">
              {vehicle.brand} {vehicle.model}
            </h1>
            <VehicleStatusBadge
              status={vehicle.status}
              condition={vehicle.condition}
              soldLabel={t('badges.sold')}
              unavailableLabel={t('badges.unavailable')}
              incomingLabel={t('badges.incoming')}
            />
            <VehicleBadgeList badges={badges} iconClassName="h-4 w-4" />
          </div>
          <p className="text-2xl text-trading-text-dark font-medium">
            {vehicle.year}
            {vehicle.condition === 'occasion' && vehicle.versionRef && (
              <span className="ml-3 text-lg text-trading-text-light font-normal">
                • Version: {vehicle.versionRef.version}
              </span>
            )}
          </p>
          {getPublicVehicleBadgeKind(vehicle.status, vehicle.condition) === "sold" && (
            <p className="mt-4 max-w-3xl rounded-xl border border-trading-text-dark/20 bg-trading-bg-card px-4 py-3 text-sm font-medium text-trading-text-dark">
              {t('status.soldMessage')}
            </p>
          )}
          {getPublicVehicleBadgeKind(vehicle.status, vehicle.condition) === "unavailable" && (
            <p className="mt-4 max-w-3xl rounded-xl border border-trading-text-dark/20 bg-trading-bg-card px-4 py-3 text-sm font-medium text-trading-text-dark">
              {t('status.unavailableMessage')}
            </p>
          )}
          {getPublicVehicleBadgeKind(vehicle.status, vehicle.condition) === "incoming" && (
            <p className="mt-4 max-w-3xl rounded-xl border border-trading-text-dark/20 bg-trading-bg-card px-4 py-3 text-sm font-medium text-trading-text-dark">
              {t('status.incomingMessage')}
            </p>
          )}
        </div>

        {/* Section principale : Images + Prix + CTA */}
        <div className="grid gap-8 lg:grid-cols-3 mb-12">
          {/* Galerie + description + fiche technique */}
          <div className="lg:col-span-2 space-y-8">
            <div className="relative">
              <VehicleGalleryWrapper
                fallbackImages={mediaItems.length > 0 ? mediaItems.map(m => m.url) : images}
                vehicleName={`${vehicle.brand} ${vehicle.model}`}
              />
              {getPublicVehicleBadgeKind(vehicle.status, vehicle.condition) === "sold" && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-black/35">
                  <span className="rounded-lg border-2 border-white bg-red-600 px-6 py-3 text-base font-extrabold uppercase tracking-[0.14em] text-white shadow-xl">
                    {t('badges.sold')}
                  </span>
                </div>
              )}
              {getPublicVehicleBadgeKind(vehicle.status, vehicle.condition) === "unavailable" && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-black/35">
                  <span className="rounded-lg border-2 border-white bg-slate-700 px-6 py-3 text-base font-extrabold uppercase tracking-[0.14em] text-white shadow-xl">
                    {t('badges.unavailable')}
                  </span>
                </div>
              )}
              {getPublicVehicleBadgeKind(vehicle.status, vehicle.condition) === "incoming" && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-black/35">
                  <span className="rounded-lg border-2 border-white bg-amber-600 px-6 py-3 text-base font-extrabold uppercase tracking-[0.14em] text-white shadow-xl">
                    {t('badges.incoming')}
                  </span>
                </div>
              )}
            </div>

            {getLocalizedText(vehicle.description, locale) && (
              <Card className="border-gold/20 bg-trading-bg-card shadow-lg">
                <CardHeader>
                  <CardTitle className="text-2xl text-gold font-serif">{t('details.description')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-trading-text-light leading-relaxed whitespace-pre-wrap text-lg">
                    {getLocalizedText(vehicle.description, locale)}
                  </p>
                </CardContent>
              </Card>
            )}

            <TechnicalSpecsWrapper
              vehicleBrand={vehicle.brand}
              vehicleModel={vehicle.model}
              vehicleYear={vehicle.year}
              vehicleMileage={vehicle.condition === 'neuf' ? null : vehicle.mileage}
              vehicleColor={vehicle.color}
              vehicleFuelType={vehicle.fuelType}
              vehicleTransmission={vehicle.transmission}
              locale={locale}
              isEligibleFCR={isEligibleFCR}
              isEligibleFamilyProgram={isEligibleFamilyProgram}
            />
          </div>

          {/* Prix et CTA - 1 colonne */}
          <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <VehicleDetailClient
              versions={publicVersions}
              vehicleBrand={vehicle.brand}
              vehicleModel={vehicle.model}
              vehicleCondition={vehicle.condition || 'neuf'}
              defaultPrice={showPrices ? (vehicle.condition === 'neuf' ? minPrice : effectivePrice) : 0}
              defaultFobPrice={showPrices ? fobPrice : 0}
              defaultCifPrice={showPrices ? cifPrice : 0}
              locale={locale}
              effectiveTargetCurrency={effectiveTargetCurrency}
              effectiveTndCurrency={effectiveTndCurrency}
              usdToTargetRate={usdToTargetRate}
              usdToTndRate={usdToTndRate}
              vehicleId={vehicle.id}
              pageUrl={pageUrl}
              pricingInfo={showPrices ? pricingInfo : undefined}
              sold={isVehicleOffMarket(vehicle.status, vehicle.condition)}
              showPrices={showPrices}
            />

            {/* Informations essentielles rapides */}
            <Card className="border-gold/20 bg-trading-bg-card shadow-lg">
              <CardHeader>
                <CardTitle className="text-xl text-gold font-serif">Caractéristiques principales</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {vehicle.condition !== 'neuf' && vehicle.mileage != null && vehicle.mileage > 0 && (
                  <div className="flex justify-between items-center py-2 border-b border-gold/10">
                    <span className="text-trading-text-light">Kilométrage</span>
                    <span className="text-trading-text-dark font-semibold">
                      {formatInteger({ value: vehicle.mileage, locale })} km
                    </span>
                  </div>
                )}
                {vehicle.fuelType &&
                  (() => {
                    const fuel = vehicle.fuelType.toLowerCase()
                    const showFuel =
                      fuel.includes("hybride") ||
                      fuel.includes("hybrid") ||
                      fuel.includes("électri") ||
                      fuel.includes("electri")
                    return showFuel ? (
                      <div className="flex justify-between items-center py-2 border-b border-gold/10">
                        <span className="text-trading-text-light">Carburant</span>
                        <span className="text-trading-text-dark font-semibold">{vehicle.fuelType}</span>
                      </div>
                    ) : null
                  })()}
                {vehicle.transmission && (
                  <div className="flex justify-between items-center py-2 border-b border-gold/10">
                    <span className="text-trading-text-light">Transmission</span>
                    <span className="text-trading-text-dark font-semibold">{vehicle.transmission}</span>
                  </div>
                )}
                {vehicle.color && (
                  <div className="flex justify-between items-center py-2 border-b border-gold/10">
                    <span className="text-trading-text-light">Couleur</span>
                    <span className="text-trading-text-dark font-semibold">{vehicle.color}</span>
                  </div>
                )}
                {techInfo?.puissance && (
                  <div className="flex justify-between items-center py-2 border-b border-gold/10">
                    <span className="text-trading-text-light">Puissance</span>
                    <span className="text-trading-text-dark font-semibold">{techInfo.puissance}</span>
                  </div>
                )}
                {techInfo?.nbPlaces && (
                  <div className="flex justify-between items-center py-2">
                    <span className="text-trading-text-light">Places</span>
                    <span className="text-trading-text-dark font-semibold">{techInfo.nbPlaces}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Formulaire demande de devis */}
            {!isVehicleOffMarket(vehicle.status, vehicle.condition) && (
              <VehicleQuoteRequest
                vehicleId={vehicle.id}
                vehicleName={`${vehicle.brand} ${vehicle.model} ${vehicle.year}`}
              />
            )}
          </div>
        </div>
        </div>
      </div>
    </VehicleVersionProvider>
  )
}
