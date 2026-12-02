import { prisma } from "@/lib/prisma"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import Link from "next/link"
import { BusinessUnit, type Vehicle } from "@prisma/client"
import { getLocalizedText } from "@/lib/i18n"
import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { getDisplayCurrencyFromCookies } from "@/lib/currency"
import { safeGetUsdToCurrencyRate } from "@/lib/fx"
import { formatInteger } from "@/lib/money"
import { getVehicleBadges } from "@/lib/trading-badges"
import { VehicleBadgeList } from "@/components/trading/vehicle-badge"
import { getImageUrls, getVehicleCatalogCoverUrl, getDisplayFobCif, fetchShowPricesMap } from "@/lib/vehicle-helpers"
import { VehiclePublicPriceBlock } from "@/components/trading/vehicle-public-price-block"

async function listTritonisFeaturedVehicles() {
  const rows = await prisma.vehicle.findMany({
    where: {
      businessUnit: BusinessUnit.TRADING,
      channel: "PUBLIC",
      status: "AVAILABLE",
    },
    orderBy: { createdAt: "desc" },
    take: 12,
    include: {
      versionRef: {
        select: { id: true, images: true, version: true },
      },
    },
  })
  return rows
    .filter((vehicle) => vehicle.businessUnit === BusinessUnit.TRADING)
    .slice(0, 6)
}

export async function FeaturedVehicles() {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"

  const t = await getTranslations({ locale, namespace: "vehicles" })
  const requestedCurrency = getDisplayCurrencyFromCookies({ cookieStore, locale })
  const { rate: usdToTargetRate, effectiveTargetCurrency } = await safeGetUsdToCurrencyRate(requestedCurrency)
  const { rate: usdToTndRate, effectiveTargetCurrency: effectiveTndCurrency } = await safeGetUsdToCurrencyRate("TND")
  let vehicles: Vehicle[] = []

  try {
    if (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith("mysql://")) {
      vehicles = await listTritonisFeaturedVehicles()
    }
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("Error fetching featured vehicles:", error)
    }
    vehicles = []
  }

  if (vehicles.length === 0) {
    return null
  }

  const showPricesById = await fetchShowPricesMap(vehicles.map((v) => v.id))


  return (
    <section className="cv-auto py-16 md:py-20 px-4 bg-gradient-to-b from-trading-bg via-trading-gray-light to-trading-bg">
      <div className="mx-auto max-w-7xl">
        <div className="text-center mb-12 md:mb-16">
          <h2 className=" text-5xl md:text-6xl font-bold text-gold-gradient font-serif text-shadow-gold-soft">
            {t('featuredTitle')}
          </h2>
        </div>

        <div className="grid items-stretch gap-10 md:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((vehicle) => {
            const coverUrl = getVehicleCatalogCoverUrl(vehicle)
            const images = coverUrl
              ? [coverUrl]
              : getImageUrls(vehicle.images)
            
            // Check FCR and Family Program eligibility from technicalInfo
            const techInfo = vehicle.technicalInfo as any
            const isEligibleFCR = techInfo?.eligibleFCR === true
            const isEligibleFamilyProgram = techInfo?.eligibleFamilyProgram === true
            const descriptionText = getLocalizedText(vehicle.description, locale)
            const { fobPrice, cifPrice } = getDisplayFobCif({
              price: vehicle.price,
              pricingInfo: vehicle.pricingInfo as any,
            })
            const showPrices = showPricesById.get(vehicle.id) ?? true
            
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

            return (
              <Card
                key={vehicle.id}
                className="group luxury-card flex h-full flex-col overflow-hidden border border-hairline bg-trading-bg-card rounded-2xl !shadow-none"
              >
                <div className="relative h-72 w-full shrink-0 overflow-hidden">
                  {images.length > 0 ? (
                    <>
                      <Image
                        src={images[0] as string}
                        alt={`${vehicle.brand} ${vehicle.model}`}
                        fill
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        quality={65}
                        loading="lazy"
                        fetchPriority="low"
                      />
                    </>
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-trading-bg-soft via-trading-gray-light to-trading-bg-soft">
                      <div className="text-center">
                        <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gold/20 flex items-center justify-center">
                          <span className="text-4xl">🚗</span>
                        </div>
                      <span className="text-trading-text-light text-sm">{t('imagePlaceholder')}</span>
                      </div>
                    </div>
                  )}
                  <VehicleBadgeList badges={badges} className="absolute top-4 right-4 justify-end" />
                  <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/55 via-black/15 to-transparent">
                    <h3 className="text-2xl font-bold text-white font-serif mb-1">
                      {vehicle.brand} {vehicle.model}
                    </h3>
                    <p className="text-sm text-white/80">
                      {vehicle.year}
                      {vehicle.condition !== "neuf" && typeof vehicle.mileage === "number"
                        ? ` • ${formatInteger({ value: vehicle.mileage, locale })} km`
                        : ""}
                    </p>
                  </div>
                </div>
                <CardContent className="flex flex-1 flex-col p-6 pb-0">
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
                  <div className="min-h-[2.75rem]">
                    {descriptionText ? (
                      <p className="line-clamp-2 text-sm text-trading-text-light leading-relaxed">
                        {descriptionText}
                      </p>
                    ) : null}
                  </div>
                </CardContent>
                <CardFooter className="mt-auto p-6">
                  <Link href={`/trading/vehicles/${vehicle.id}`} className="w-full">
                    <Button variant="luxury" className="w-full font-semibold">
                      {t('details.contact')}
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
            )
          })}
        </div>

        <div className="text-center mt-10 md:mt-12">
          <Link href="/trading/vehicles/neuf">
            <Button size="lg" variant="luxury" className="px-10 py-6 text-lg font-semibold">
              {t('details.viewCollection')}
            </Button>
          </Link>
        </div>
      </div>
    </section>
  )
}

