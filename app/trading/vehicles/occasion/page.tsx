import { prisma } from "@/lib/prisma"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import Link from "next/link"
import { VehicleFilters } from "@/components/trading/vehicle-filters"
import { X } from "lucide-react"
import { getLocalizedText } from "@/lib/i18n"
import { getTranslations } from "next-intl/server"
import { cookies } from 'next/headers'
import { getDisplayCurrencyFromCookies } from "@/lib/currency"
import { safeGetUsdToCurrencyRate } from "@/lib/fx"
import { formatInteger } from "@/lib/money"
import { getVehicleBadges } from "@/lib/trading-badges"
import { VehicleBadgeList } from "@/components/trading/vehicle-badge"
import { VehicleStatusOverlay } from "@/components/trading/vehicle-status-badge"
import { matchesOriginFilter, normalizeOriginCode } from "@/lib/vehicle-origin"
import { publicVehicleStatusOrder, PUBLIC_OCCASION_STATUSES } from "@/lib/vehicle-status"
import { getImageUrls, getDisplayFobCif, normalizeDisplacementCc, fetchShowPricesMap } from "@/lib/vehicle-helpers"
import { VehiclePublicPriceBlock } from "@/components/trading/vehicle-public-price-block"
import { CatalogPaginator } from "@/components/catalog-paginator"
import { catalogPageHref, paginateCatalog, parseCatalogPage } from "@/lib/catalog-paginator"

interface VehiclesPageProps {
  searchParams: Promise<{
    search?: string
    brand?: string
    model?: string
    minPrice?: string
    maxPrice?: string
    minYear?: string
    maxYear?: string
    fuelType?: string
    transmission?: string
    color?: string
    minMileage?: string
    maxMileage?: string
    minPower?: string
    maxPower?: string
    minDisplacement?: string
    eligibleFCR?: string
    eligibleFamilyProgram?: string
    origin?: string
    sortBy?: string
    page?: string
  }>
}

// Force dynamic rendering to prevent build-time data fetching
export const dynamic = 'force-dynamic'

export default async function OccasionVehiclesPage({ searchParams }: VehiclesPageProps) {
  const params = await searchParams
  
  // Get locale from cookie
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  
  const t = await getTranslations({ locale, namespace: 'vehicles' })
  const requestedCurrency = getDisplayCurrencyFromCookies({ cookieStore, locale })
  const { rate: usdToTargetRate, effectiveTargetCurrency } = await safeGetUsdToCurrencyRate(requestedCurrency)
  const { rate: usdToTndRate, effectiveTargetCurrency: effectiveTndCurrency } = await safeGetUsdToCurrencyRate("TND")
  const where: any = {
    status: { in: PUBLIC_OCCASION_STATUSES },
    condition: 'occasion', // Filtrer uniquement les véhicules d'occasion
    businessUnit: 'TRADING',
    channel: 'PUBLIC',
  }

  // Recherche textuelle (brand, model, description)
  // Note: La recherche dans description JSON nécessiterait une requête plus complexe
  // Pour l'instant, on cherche seulement dans brand et model
  // Note: MySQL ne supporte pas mode: "insensitive", on utilise contains qui est sensible à la casse
  if (params.search) {
    where.OR = [
      { brand: { contains: params.search } },
      { model: { contains: params.search } },
      // Description est maintenant JSON, la recherche nécessiterait une requête spéciale
    ]
  }

  // Filtre par marque
  if (params.brand && params.brand !== 'all') {
    where.brand = { contains: params.brand }
  }

  // Filtre par modèle
  if (params.model && params.model !== 'all') {
    where.model = { contains: params.model }
  }

  // Filtre par prix
  if (params.minPrice || params.maxPrice) {
    where.price = {}
    if (params.minPrice) {
      where.price.gte = parseFloat(params.minPrice)
    }
    if (params.maxPrice) {
      where.price.lte = parseFloat(params.maxPrice)
    }
  }

  // Filtre par année
  if (params.minYear || params.maxYear) {
    where.year = {}
    if (params.minYear) {
      where.year.gte = parseInt(params.minYear)
    }
    if (params.maxYear) {
      where.year.lte = parseInt(params.maxYear)
    }
  }

  // Filtre par type de carburant
  if (params.fuelType && params.fuelType !== 'all') {
    where.fuelType = { contains: params.fuelType }
  }

  // Filtre par transmission
  if (params.transmission && params.transmission !== 'all') {
    where.transmission = { contains: params.transmission }
  }

  // Filtre par couleur
  if (params.color && params.color !== 'all') {
    where.color = { contains: params.color }
  }

  // Filtre par kilométrage
  if (params.minMileage || params.maxMileage) {
    where.mileage = {}
    if (params.minMileage) {
      where.mileage.gte = parseInt(params.minMileage)
    }
    if (params.maxMileage) {
      where.mileage.lte = parseInt(params.maxMileage)
    }
  }

  // Tri
  let orderBy: any = { createdAt: 'desc' }
  if (params.sortBy) {
    switch (params.sortBy) {
      case 'price-asc':
        orderBy = { price: 'asc' }
        break
      case 'price-desc':
        orderBy = { price: 'desc' }
        break
      case 'year-asc':
        orderBy = { year: 'asc' }
        break
      case 'year-desc':
        orderBy = { year: 'desc' }
        break
      case 'mileage-asc':
        orderBy = { mileage: 'asc' }
        break
      case 'mileage-desc':
        orderBy = { mileage: 'desc' }
        break
      default:
        orderBy = { createdAt: 'desc' }
    }
  }

  let vehicles: any[] = []
  let brands: any[] = []
  let transmissions: any[] = []
  let colors: any[] = []
  let models: any[] = []

  try {
    vehicles = await prisma.vehicle.findMany({
      where,
      orderBy,
      take: 100,
    })

    vehicles = vehicles.sort((a, b) => {
      const orderA = publicVehicleStatusOrder(a.status)
      const orderB = publicVehicleStatusOrder(b.status)
      if (orderA !== orderB) return orderA - orderB
      return 0
    })

    // Filtrage post-requête pour FCR, Programme Famille et Puissance
    if (params.eligibleFCR === 'true') {
      vehicles = vehicles.filter((v) => {
        const techInfo = v.technicalInfo as any
        return techInfo?.eligibleFCR === true || techInfo?.eligibility?.eligibleFCR === true
      })
    }

    if (params.origin && params.origin !== 'all') {
      vehicles = vehicles.filter((v) => {
        const techInfo = v.technicalInfo as any
        const origin =
          v.countryOfOrigin ||
          techInfo?.general?.countryOfOrigin ||
          techInfo?.countryOfOrigin
        return matchesOriginFilter(origin, params.origin)
      })
    }

    // Filtre par cylindrée (dans technicalInfo)
    if (params.minDisplacement) {
      vehicles = vehicles.filter((v) => {
        const techInfo = v.technicalInfo as any
        const displacementValue = normalizeDisplacementCc(
          techInfo?.engine?.displacement || techInfo?.cylindree
        )
        if (displacementValue == null) return false
        if (params.minDisplacement && displacementValue < parseInt(params.minDisplacement)) return false
        return true
      })
    }

    brands = await prisma.vehicle.findMany({
      select: { brand: true },
      distinct: ['brand'],
      where: { condition: 'occasion', businessUnit: 'TRADING', channel: 'PUBLIC' },
      orderBy: { brand: 'asc' },
    })

    transmissions = await prisma.vehicle.findMany({
      select: { transmission: true },
      distinct: ['transmission'],
      where: {
        transmission: { not: null },
        condition: 'occasion',
        businessUnit: 'TRADING',
        channel: 'PUBLIC',
      },
      orderBy: { transmission: 'asc' },
    })

    colors = await prisma.vehicle.findMany({
      select: { color: true },
      distinct: ['color'],
      where: { color: { not: null }, condition: 'occasion', businessUnit: 'TRADING', channel: 'PUBLIC' },
      orderBy: { color: 'asc' },
    })

    models = await prisma.vehicle.findMany({
      select: { model: true, brand: true },
      distinct: ['model', 'brand'],
      where: { condition: 'occasion', businessUnit: 'TRADING', channel: 'PUBLIC' },
      orderBy: [{ brand: 'asc' }, { model: 'asc' }],
    })
  } catch (error) {
    // Silently fail if database is not available
    if (process.env.NODE_ENV === 'development') {
      console.error('Error fetching vehicles data:', error)
    }
    vehicles = []
    brands = []
    transmissions = []
    colors = []
    models = []
  }

  const showPricesById = await fetchShowPricesMap(vehicles.map((v) => v.id))
  const page = parseCatalogPage(params.page)
  const pagination = paginateCatalog(vehicles, page)
  const listVehicles = pagination.items

  const pageHref = (p: number) =>
    catalogPageHref("/trading/vehicles/occasion", params as Record<string, string | undefined>, p)

  const fuelTypes = [
    { value: "électrique", label: t('fuelTypes.electric') },
    { value: "hybride", label: t('fuelTypes.hybrid') },
    { value: "essence", label: t('fuelTypes.gasoline') },
    { value: "diesel", label: t('fuelTypes.diesel') },
  ]

  const sortOptions = [
    { value: "newest", label: t('sortOptions.newest') },
    { value: "price-asc", label: t('sortOptions.priceAsc') },
    { value: "price-desc", label: t('sortOptions.priceDesc') },
    { value: "year-desc", label: t('sortOptions.yearDesc') },
    { value: "year-asc", label: t('sortOptions.yearAsc') },
    { value: "mileage-asc", label: t('sortOptions.mileageAsc') },
    { value: "mileage-desc", label: t('sortOptions.mileageDesc') },
  ]

  // Préparer les searchParams avec condition=occasion
  const searchParamsWithCondition = {
    ...params,
    condition: 'occasion',
  }

  return (
    <div className="min-h-screen bg-trading-bg pt-20 py-12 px-4">
      <div className="mx-auto max-w-7xl">
        <h1 className=" mb-16 pt-10 text-center text-5xl font-bold text-gold-gradient font-serif">
          {t('used')}
        </h1>

        <VehicleFilters
          brands={brands}
          models={models}
          transmissions={transmissions}
          colors={colors}
          fuelTypes={fuelTypes}
          sortOptions={sortOptions}
          searchParams={searchParamsWithCondition}
          showFcrFilter={false}
        />

        {/* Vehicles Grid */}
        <div className="grid items-stretch gap-8 md:grid-cols-2 lg:grid-cols-3">
          {listVehicles.map((vehicle) => {
            const images = getImageUrls(vehicle.images)
            const techInfo = vehicle.technicalInfo as any
            // FCR = régime neuf uniquement — jamais affiché sur les occasions
            const isEligibleFCR = false
            const isEligibleFamilyProgram =
              techInfo?.eligibleFamilyProgram === true ||
              techInfo?.eligibility?.eligibleFamilyProgram === true
            const originRaw =
              vehicle.countryOfOrigin ||
              techInfo?.general?.countryOfOrigin ||
              techInfo?.countryOfOrigin            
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

            const { fobPrice, cifPrice } = getDisplayFobCif({
              price: vehicle.price,
              pricingInfo: vehicle.pricingInfo as any,
            })
            const showPrices = showPricesById.get(vehicle.id) ?? true

            return (
              <Link
                key={vehicle.id}
                href={`/trading/vehicles/${vehicle.id}`}
                className="block h-full"
              >
              <Card
                className="group luxury-card flex h-full cursor-pointer flex-col overflow-hidden border border-hairline bg-trading-bg-card !shadow-none"
              >
                <div className="relative h-64 w-full overflow-hidden">
                  {images.length > 0 ? (
                    <Image
                      src={images[0] as string}
                      alt={`${vehicle.brand} ${vehicle.model}`}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-110"
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      quality={70}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-gold/5 via-gold/10 to-trading-bg-card">
                      <span className="text-trading-text-light">{t('imagePlaceholder')}</span>
                    </div>
                  )}
                  <VehicleStatusOverlay
                    status={vehicle.status}
                    condition="occasion"
                    soldLabel={t('badges.sold')}
                  />
                  <VehicleBadgeList badges={badges} className="absolute top-4 right-4 z-[2] justify-end" />
                </div>
                <CardHeader>
                  <CardTitle className="text-gold text-xl font-serif">
                    {vehicle.brand} {vehicle.model}
                  </CardTitle>
                  <CardDescription className="text-trading-text-light">
                    {vehicle.year} •{" "}
                    {typeof vehicle.mileage === "number"
                      ? `${formatInteger({ value: vehicle.mileage, locale })} km`
                      : "N/A"}
                    {normalizeOriginCode(originRaw) && (
                      <>
                        {" "}
                        • {t.has(`filters.origin.${normalizeOriginCode(originRaw)}`)
                          ? t(`filters.origin.${normalizeOriginCode(originRaw)}`)
                          : normalizeOriginCode(originRaw)}
                      </>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col">
                  <VehiclePublicPriceBlock
                    showPrices={showPrices}
                    fobMin={fobPrice}
                    fobMax={fobPrice}
                    cifMin={cifPrice}
                    cifMax={cifPrice}
                    fobLabel={t("fobLabel")}
                    cifLabel={t("cifPort")}
                    locale={locale}
                    effectiveTargetCurrency={effectiveTargetCurrency}
                    effectiveTndCurrency={effectiveTndCurrency}
                    usdToTargetRate={usdToTargetRate}
                    usdToTndRate={usdToTndRate}
                  />
                  <div className="min-h-[3.75rem]">
                    {getLocalizedText(vehicle.description, locale) ? (
                      <p className="line-clamp-3 text-sm text-trading-text-light">
                        {getLocalizedText(vehicle.description, locale)}
                      </p>
                    ) : null}
                  </div>
                </CardContent>
                <CardFooter className="mt-auto">
                  {vehicle.status === 'SOLD' ? (
                    <Button variant="luxuryMuted" className="pointer-events-none w-full" tabIndex={-1}>
                      {t('badges.sold')}
                    </Button>
                  ) : (
                    <Button variant="luxury" className="pointer-events-none w-full" tabIndex={-1}>
                      {t('details.contact')}
                    </Button>
                  )}
                </CardFooter>
              </Card>
              </Link>
            )
          })}
        </div>

        {pagination.totalPages > 1 ? (
          <CatalogPaginator
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            from={pagination.from}
            to={pagination.to}
            buildHref={pageHref}
            variant="trading"
            labels={{
              prev: t("pagePrev"),
              next: t("pageNext"),
              summary: t("pageSummary", {
                from: pagination.from,
                to: pagination.to,
                total: pagination.total,
              }),
            }}
          />
        ) : null}

        {vehicles.length === 0 && (
          <div className="py-16 text-center rounded-lg border border-gold/20 bg-trading-bg-card shadow-lg">
            <p className="text-2xl font-semibold text-trading-text-dark mb-4">{t('noResultsTitle.used')}</p>
            <p className="text-trading-text-light mb-6">{t('noResultsMessage')}</p>
            <Link href="/trading/vehicles/occasion">
              <Button variant="luxuryMuted">
                <X className="h-4 w-4 mr-2" />
                {t('resetFilters')}
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

